"""Measure registered Chrome screenshots and audit ordered contour sites offline."""
from __future__ import annotations

import argparse
from collections import Counter
import hashlib
import io
import json
from math import comb
from pathlib import Path
import sys

import cv2 as cv
import numpy as np
from PIL import Image, __version__ as pillow_version

HERE = Path(__file__).resolve().parent
STUDY = HERE.parent / "contour"
sys.path.insert(0, str(HERE.parent / "prevention"))
import visibility as v

SIDES = (320, 640, 960)
CAPS = dict(soft=3, shape=5, random=5, strong=9)
COUNT = 256
EARLY = 64


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read(path, side, expected):
    data = path.read_bytes()
    if digest(data) != expected:
        raise ValueError(f"{path.name} failed SHA-256 verification")
    with Image.open(io.BytesIO(data)) as im:
        if (im.format != "PNG" or im.size != (side, side) or im.mode not in ("RGB", "RGBA")
                or data[24] != 8 or im.is_animated or im.getexif().get(274, 1) != 1
                or "transparency" in im.info or im.info.get("icc_profile")
                or abs(im.info.get("gamma", 0.45455) - 0.45455) > 0.0001
                or (im.mode == "RGBA" and im.getextrema()[3] != (255, 255))):
            raise ValueError(f"Unexpected screenshot format or dimensions for {path.name}")
        return np.asarray(im.convert("RGB"))


def windows(targets, side):
    """Round both ends of each half-open interval to the nearest pixel edge."""
    def project(p):
        return (p * side + v.SIDE // 2) // v.SIDE

    for t in targets:
        x, y, w, h = t["box"]
        x0, y0, x1, y1 = map(project, (x, y, x + w, y + h))
        yield t["id"], (x0, y0, x1 - x0, y1 - y0), np.s_[y0:y1, x0:x1]


def near_edge(clean):
    """Study 06 Canny settings, then a Euclidean disk of radius two on this screen."""
    gray = cv.cvtColor(clean, cv.COLOR_RGB2GRAY)
    edges = cv.Canny(cv.GaussianBlur(gray, (5, 5), 0.9), 40, 100, L2gradient=True)
    y, x = np.ogrid[-2:3, -2:3]
    return cv.dilate(edges, (x*x + y*y <= 4).astype(np.uint8)) > 0


def concentration(pixels, changed, area, inside):
    return dict(pixels=area, changed=inside, area_pct=100 * area / pixels,
                share_of_changes_pct=100 * inside / changed if changed else None,
                enrichment=inside * pixels / (area * changed) if area and changed else None)


def measure(clean, sample, targets):
    """Only screenshot pixels and historical rectangles enter the image metrics."""
    delta = np.max(np.abs(clean.astype(np.int16) - sample), axis=2)
    changed = delta != 0
    count = int(changed.sum())
    # Identical RGB pairs have zero color distance by definition.
    de = np.zeros(changed.shape)
    de[changed] = v.ciede2000(v.rgb_to_lab(clean[changed]), v.rgb_to_lab(sample[changed]))

    def stats(win):
        values = de[win]
        edited = values[changed[win]]
        return dict(pixels=values.size, changed=edited.size, max_channel=int(delta[win].max()),
                    de00_max=float(values.max()), de00_p999=float(np.percentile(values, 99.9)),
                    changed_de00_mean=float(edited.mean()) if edited.size else None,
                    changed_de00_p95=float(np.percentile(edited, 95)) if edited.size else None,
                    changed_de00_p99=float(np.percentile(edited, 99)) if edited.size else None,
                    **v.metrics(clean[win], sample[win], values))

    union = np.zeros_like(changed)
    details = []
    for name, box, win in windows(targets, len(clean)):
        union[win] = True
        details.append(dict(id=name, box=box, **stats(win)))
    x, y = v.most_changed(de)
    patch = dict(x=x, y=y, size=v.PATCH, **stats(np.s_[y:y+v.PATCH, x:x+v.PATCH]))

    def coverage(mask):
        return concentration(changed.size, count, int(mask.sum()), int(changed[mask].sum()))

    return dict(frame=stats(np.s_[:, :]), patch=patch, targets=details,
                union=coverage(union), near_edge=coverage(near_edge(clean)))


def memberships(sites, targets):
    """Each bit indicates membership in one box, including overlapping boxes."""
    boxes = [t["box"] for t in targets]
    return [sum(1 << i for i, (x, y, w, h) in enumerate(boxes)
                if x <= a < x+w and y <= b < y+h)
            for a, b in sites]


def reach(masks, targets):
    hits = {t["id"]: sum(bool(m & (1 << i)) for m in masks) for i, t in enumerate(targets)}
    return dict(centers_inside=sum(map(bool, masks)), boxes=sum(map(bool, hits.values())),
                hits=hits)


def distributions(masks, take, nboxes):
    """Exact random-subset probabilities conditional on the observed candidate pool."""
    n = len(masks)
    by_mask = Counter(masks)
    total = comb(n, take)
    # Count subsets whose union of box bits is contained in m. Subtract the
    # already counted proper submasks to obtain the count for the exact union.
    exact = []
    boxes = [0] * (nboxes + 1)
    for m in range(1 << nboxes):
        eligible = sum(k for bits, k in by_mask.items() if not bits & ~m)
        proper = sum(k for bits, k in enumerate(exact) if not bits & ~m)
        exact.append(comb(eligible, take) - proper)
        boxes[m.bit_count()] += exact[-1]
    outside = by_mask[0]
    inside = [comb(n - outside, k) * comb(outside, take-k) for k in range(take+1)]
    return dict(boxes=[k/total for k in boxes], centers_inside=[k/total for k in inside])


def random_reference(samples):
    """Independent, fixed-size draws per product. No independence of boxes assumed."""
    result = {}
    for key in ("boxes", "centers_inside"):
        pmf = [1.]
        for sample in samples:
            pmf = np.convolve(pmf, sample[key])
        lo, hi = np.searchsorted(np.cumsum(pmf), [.025, .975])
        result[key] = dict(mean=float(pmf @ np.arange(len(pmf))), q025=int(lo), q975=int(hi),
                           probabilities=pmf.tolist())
    return result


def coordinates(sites):
    points = []
    for site in sites:
        xy = site["x"], site["y"]
        if any(type(p) is not int or not 0 <= p < v.SIDE for p in xy) or site["r"] != 4:
            raise ValueError("Invalid site coordinates or radius")
        points.append(xy)
    if len(set(points)) != len(points):
        raise ValueError("Repeated center")
    return points


def audit_native(clean, sample, sites, cap):
    """Verify support, anchors and channel limits directly on the 640 px pair."""
    shifts = sample.astype(np.int16) - clean
    if np.max(np.abs(shifts)) > cap or np.any(shifts != shifts[:, :, :1]):
        raise ValueError("RGB cap or equal-channel condition violated")
    centers = np.zeros(clean.shape[:2], np.uint8)
    for x, y in coordinates(sites):
        centers[y, x] = 1
    y, x = np.ogrid[-4:5, -4:5]
    allowed = cv.dilate(centers, (x*x + y*y <= 16).astype(np.uint8))
    allowed[::2, ::2] = 0
    if np.any(shifts[:, :, 0][allowed == 0]):
        raise ValueError("A protected anchor or a pixel outside the selected disks changed")


def selection(index, pools, targets):
    records, samples = [], {EARLY: [], COUNT: []}
    for obj in v.OBJECTS:
        boxes = targets[obj]
        pool = coordinates(pools[obj])
        if pools[obj] != sorted(pools[obj], key=lambda s: (-s["score"], s["y"], s["x"])):
            raise ValueError(f"Unsorted candidate pool for {obj}")
        members = set(pool)
        chosen = {}
        for mode, cap in CAPS.items():
            row = index[obj, mode]
            points = coordinates(row["sites"])
            if len(points) != COUNT or row["cap"] != cap or not members.issuperset(points):
                raise ValueError(f"Unmatched control for {obj} {mode}")
            chosen[mode] = points
        if not (chosen["soft"] == chosen["shape"] == chosen["strong"] == pool[:COUNT]):
            raise ValueError(f"Site order mismatch for {obj}")
        record = dict(object=obj, candidates=len(pool))
        for take in samples:
            sample = distributions(memberships(pool, boxes), take, len(boxes))
            samples[take].append(sample)
            record[f"uniform{take}"] = random_reference([sample])
        for mode in ("shape", "random"):
            masks = memberships(chosen[mode], boxes)
            record[mode] = dict(first64=reach(masks[:EARLY], boxes), all256=reach(masks, boxes))
        records.append(record)
    totals = {}
    for mode in ("shape", "random"):
        totals[mode] = {limit: {key: sum(r[mode][limit][key] for r in records)
                                for key in ("boxes", "centers_inside")}
                        for limit in ("first64", "all256")}
    return dict(products=records, totals=totals, uniform64=random_reference(samples[EARLY]),
                uniform256=random_reference(samples[COUNT]))


def summarize(rows):
    frames = [r["frame"] for r in rows]
    details = [t for r in rows for t in r["targets"]]
    pixels = sum(f["pixels"] for f in frames)
    changed = sum(f["changed"] for f in frames)

    def coverage(key):
        return concentration(pixels, changed, sum(r[key]["pixels"] for r in rows),
                             sum(r[key]["changed"] for r in rows))

    return dict(pixels=pixels, changed=changed, changed_pct=100 * changed / pixels,
                union=coverage("union"), boxes_changed=sum(t["changed"] > 0 for t in details),
                near_edge=coverage("near_edge"), max_channel=max(f["max_channel"] for f in frames),
                min_ssim=min(f["ssim"] for f in frames),
                max_de00_mean=max(f["de00_mean"] for f in frames),
                max_de00_p999=max(f["de00_p999"] for f in frames),
                max_de00=max(f["de00_max"] for f in frames),
                max_pct_gt_1=max(f["pct_gt_1"] for f in frames),
                max_patch_de00_mean=max(r["patch"]["de00_mean"] for r in rows),
                min_patch_ssim=min(r["patch"]["ssim"] for r in rows),
                max_box_de00_mean=max(t["de00_mean"] for t in details),
                min_box_ssim=min(t["ssim"] for t in details))


def run(root, sides=SIDES):
    cv.setNumThreads(1)
    data = (root / "capture.json").read_bytes()
    candidates = (root / "candidates.json").read_bytes()
    historical = (STUDY / "targets.json").read_bytes()
    frozen = {name: sha for sha, name in (line.split() for line in
              (STUDY / "frozen.sha256").read_text().splitlines())}
    if digest(historical) != frozen["targets.json"]:
        raise ValueError("The fixed evaluation boxes have changed")
    targets = json.loads(historical)
    manifest = json.loads(data)
    if manifest["candidatesSHA"] != digest(candidates) or manifest["deviceScaleFactor"] != 1:
        raise ValueError("Mismatched candidate pool or display scale")
    entries = manifest["rows"]
    index = {(r["object"], r["mode"]): r for r in entries}
    expected = {(obj, m) for obj in v.OBJECTS for m in ("clean", *CAPS)}
    if len(entries) != len(expected) or set(index) != expected:
        raise ValueError("Missing, duplicate or unexpected captures")
    sites = selection(index, json.loads(candidates), targets)
    rows, summary = [], []
    for side in sides:
        folder = root / str(side)
        if side == 640 and not folder.exists():
            folder = root / "captures"
        for obj in v.OBJECTS:
            name = obj + "-clean.png"
            sha = index[obj, "clean"]["screens"][str(side)]
            if side == 640 and sha != frozen["captures/" + name]:
                raise ValueError(f"{name} differs from the earlier study")
            clean = read(folder / name, side, sha)
            for mode, cap in CAPS.items():
                sample_sha = index[obj, mode]["screens"][str(side)]
                sample = read(folder / f"{obj}-{mode}.png", side, sample_sha)
                if side == 640:
                    audit_native(clean, sample, index[obj, mode]["sites"], cap)
                result = measure(clean, sample, targets[obj])
                rows.append(dict(object=obj, mode=mode, width=side, cap=cap,
                                 clean_sha256=sha, sample_sha256=sample_sha, **result))
        for mode in CAPS:
            group = [r for r in rows if r["width"] == side and r["mode"] == mode]
            summary.append(dict(width=side, mode=mode, **summarize(group)))
    return dict(method="auto-v1", script_sha256=digest(Path(__file__).read_bytes()),
                visibility_sha256=digest(Path(v.__file__).read_bytes()), targets_sha256=digest(historical),
                candidates_sha256=digest(candidates), capture_sha256=digest(data),
                versions=dict(numpy=np.__version__, opencv=cv.__version__, pillow=pillow_version),
                selection=sites, summary=summary, rows=rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", required=True, type=Path, help="directory with capture.json and candidates.json")
    parser.add_argument("--only-640", action="store_true", help="use only the archived 640 px pairs")
    parser.add_argument("--out", type=Path, default=HERE / "metrics.json", help="new .json report")
    args = parser.parse_args()
    try:
        if args.out.suffix != ".json" or args.out.exists():
            raise ValueError("Choose a fresh .json output path")
        report = run(args.root, (640,) if args.only_640 else SIDES)
        payload = json.dumps(report, indent=2, allow_nan=False) + "\n"
        with args.out.open("x", encoding="utf-8") as file:
            file.write(payload)
        print(f"Measured {len(report['rows'])} screenshot pairs. Saved {args.out.name}.")
    except (ValueError, KeyError, OSError, cv.error) as error:
        parser.error(str(error))
