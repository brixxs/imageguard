"""Read paired left/right knob markers without fitting the pointer direction."""
from __future__ import annotations

import argparse
import hashlib
import io
import json
from pathlib import Path

import cv2 as cv
import numpy as np
from PIL import Image, ImageOps, __version__ as pillow_version

HERE = Path(__file__).resolve().parent
SIDE = 640
CATEGORIES = ("tracked", "constant_L", "constant_R", "inverted", "uncertain")
LIMITS = dict(panel_ncc=.45, rim_ncc=.45, min_rims=6, shape_ncc=.55,
              margin=.16, stem=28, foot=24, signed_contrast=20)
RADIUS = 52
SEARCH = 9


def digest(b):
    return hashlib.sha256(b).hexdigest()


def read(path):
    if path.stat().st_size > 64 * 1024**2:
        raise ValueError("File exceeds 64 MiB")
    raw = path.read_bytes()
    with Image.open(io.BytesIO(raw), formats=["PNG", "JPEG", "WEBP"]) as im:
        if im.width * im.height > 32_000_000 or min(im.size) < 128 or getattr(im, 'is_animated', False):
            raise ValueError("Expected one still image, 128 px minimum, at most 32 MP")
        if "transparency" in im.info or im.mode not in {"L", "RGB", "RGBA"}:
            raise ValueError("Expected opaque sRGB or grayscale")
        if im.mode == "RGBA" and im.getextrema()[3] != (255, 255):
            raise ValueError("Transparent image")
        return cv.cvtColor(np.array(ImageOps.exif_transpose(im).convert("RGB")),
                           cv.COLOR_RGB2GRAY), digest(raw)


def normalized(gray):
    h, w = gray.shape
    scale = SIDE / max(h, w)
    shape = (round(w * scale), round(h * scale))
    image = cv.resize(gray, shape, interpolation=cv.INTER_AREA if scale < 1 else cv.INTER_LINEAR)
    a, b = image.shape
    canvas = np.zeros((SIDE, SIDE), np.uint8)
    y, x = (SIDE - a) // 2, (SIDE - b) // 2
    canvas[y:y+a, x:x+b] = image
    valid = np.zeros_like(canvas)
    valid[y:y+a, x:x+b] = 255
    return canvas, valid


def match(image, template, mask):
    scores = cv.matchTemplate(image, template, cv.TM_CCOEFF_NORMED, mask=mask)
    scores[~np.isfinite(scores) | (np.abs(scores) > 1.001)] = -1
    return np.clip(scores, -1, 1)


def coarse_grid(reference, body, centers):
    """Fixed panel texture, with all eight marker areas blanked before filtering."""
    x, y, w, h = body
    mask = np.zeros_like(reference)
    mask[y+8:y+h-8, x+8:x+w-8] = 255
    panel = reference.copy()
    for cx, cy in centers:
        cv.circle(panel, (cx, cy), 27, 0, -1)
        cv.circle(mask, (cx, cy), 34, 0, -1)
    smooth = cv.GaussianBlur(panel, (9, 9), 1.6)
    for k in range(22, 46):
        for angle in (0, -2, 2, -4, 4):
            mat = cv.getRotationMatrix2D((0, 0), angle, k / 160)
            mat[:, 2] = 100 - mat[:, :2] @ [x + w/2, y + h/2]
            keep = cv.warpAffine(mask, mat, (200, 200), flags=cv.INTER_NEAREST)
            u, v, a, b = cv.boundingRect(keep)
            if a > 160 or b > 160:
                continue
            patch = cv.warpAffine(smooth, mat, (200, 200))[v:v+b, u:u+a]
            mat[:, 2] -= [u, v]
            yield mat, patch.copy(), keep[v:v+b, u:u+a].copy()


def subpixel(left, center, right):
    den = 2 * (2 * center - left - right)
    return float(np.clip((right - left) / den, -.5, .5)) if den > 1e-6 else 0.


def region(a, xy, r):
    x, y = xy
    return a[y-r:y+r, x-r:x+r]


def rim_fit(reference, warped, valid, center, mask):
    # The window is fixed on the metal rim and outside the inner face.
    radius = RADIUS + SEARCH
    ref = region(reference, center, RADIUS)
    area = region(warped, center, radius)
    if region(valid, center, radius).min() != 255:
        return dict(ncc=None, dx=None, dy=None, valid=False)
    score = match(area, ref, mask)
    _, peak, _, (x, y) = cv.minMaxLoc(score)
    inside = 0 < min(x, y) and max(x, y) < 2 * SEARCH
    dx, dy = float(x-SEARCH), float(y-SEARCH)
    if inside:
        dx += subpixel(*map(float, score[y, x-1:x+2]))
        dy += subpixel(*map(float, score[y-1:y+2, x]))
    return dict(ncc=peak, dx=dx, dy=dy, valid=inside and peak >= LIMITS["rim_ncc"])


def similarity(a, b):
    x, y = a-a.mean(), b-b.mean()
    den = np.linalg.norm(x)*np.linalg.norm(y)
    return float(x.ravel()@y.ravel()/den) if den > 1e-8 else 0.


class Marker:
    def __init__(self, left, right, box):
        x, y, w, h = box
        self.box = box
        self.left, self.right = [im[y:y+h, x:x+w].astype(float) for im in (left, right)]
        lo = np.minimum(self.left, self.right)
        hi = np.maximum(self.left, self.right)
        low, high = np.percentile(lo, 20), np.percentile(hi, 95)
        if high-low < 60:
            raise ValueError("Insufficient reference contrast")
        self.bg = hi < low+.15*(high-low)
        self.stem = lo > low+.65*(high-low)
        self.l = self.left - self.right > .5*(high-low)
        self.r = self.right - self.left > .5*(high-low)
        if any(m.sum() < 4 for m in (self.bg, self.stem, self.l, self.r)):
            raise ValueError("Insufficient template support")

    def measure(self, warped, fit):
        x, y, w, h = self.box
        center = (x+(w-1)/2+fit["dx"], y+(h-1)/2+fit["dy"])
        a = cv.getRectSubPix(warped, (w, h), center).astype(float)
        base = np.median(a[self.bg])
        stem, left, right = [float(a[m].mean()-base) for m in (self.stem, self.l, self.r)]
        nl, nr = similarity(a, self.left), similarity(a, self.right)
        direction = "L" if nl > nr else "R"
        foot, reverse = (left, right) if nl > nr else (right, left)
        evidence = dict(shape_ncc=max(nl, nr), margin=abs(nl-nr), stem=stem,
                        foot=foot, signed_contrast=foot-reverse)
        reasons = [name for name, value in evidence.items() if value < LIMITS[name]]
        return dict(call="?" if reasons else direction, reasons=reasons, ncc_L=nl, ncc_R=nr,
                    left=left, right=right, **evidence)


class Reader:
    def __init__(self, templates):
        cv.setNumThreads(1)
        data = templates.read_bytes()
        self.spec = json.loads(data)
        self.centers = self.spec["centers"]
        self.hashes = {"templates": digest(data)}
        self.models = {}
        if len(self.centers) != 8 or self.spec["radius"] != 42:
            raise ValueError("Expected the Study 07 geometry")
        for scale in ("large", "fine"):
            spec = self.spec[scale]
            images = {}
            for v in ("A", "B"):
                name = f"{scale}-{v}-clean.png"
                images[v], self.hashes[name] = read(templates.parent/"inputs"/name)
                if images[v].shape != (SIDE, SIDE):
                    raise ValueError("Expected a 640 square reference")
            markers = []
            if not all(len(spec[key]) == 8 for key in ("A", "B", "boxes")):
                raise ValueError("Expected eight left/right labels and boxes")
            for i, box in enumerate(spec["boxes"]):
                labels = {spec[v][i]: images[v] for v in ("A", "B")}
                if set(labels) != {"L","R"}:
                    raise ValueError("Both directions required at every position")
                markers.append(Marker(labels["L"], labels["R"], box))
            self.models[scale] = markers
        # The same registration reference is used for every condition and scale.
        self.ref = images["A"]
        grid = np.arange(-RADIUS, RADIUS) + .5
        r = np.hypot(grid[:,None], grid[None,:])
        self.rim = ((r >= 34) & (r <= RADIUS)).astype(np.uint8)
        self.grid = list(coarse_grid(self.ref, self.spec["body"], self.centers))

    def register(self, gray):
        frame, valid = normalized(gray)
        small = cv.resize(frame, (160,160), interpolation=cv.INTER_AREA)
        best = -2
        for mat, ref, mask in self.grid:
            _, score, _, (x, y) = cv.minMaxLoc(match(small, ref, mask))
            if score > best:
                best = score
                affine = mat * 4
                affine[:, 2] += [4*x+1.5, 4*y+1.5]
        info = dict(panel_ncc=best, affine=affine.tolist(), reasons=[])
        if best < LIMITS["panel_ncc"]:
            info["reasons"].append("panel_ncc")
            return info, None
        def warp(a):
            return cv.warpAffine(a, affine, (SIDE, SIDE), flags=cv.WARP_INVERSE_MAP | cv.INTER_LINEAR)
        aligned, overlap = warp(frame), warp(valid)
        fits = [rim_fit(self.ref, aligned, overlap, c, self.rim) for c in self.centers]
        info["rims"] = fits
        if sum(f["valid"] for f in fits) < LIMITS["min_rims"]:
            info["reasons"].append("min_rims")
            return info, None
        return info, aligned

    def classify(self, gray, scale):
        pose, warped = self.register(gray)
        readings = []
        for i, marker in enumerate(self.models[scale]):
            if warped is None:
                result = dict(call="?", reasons=["registration"])
            elif not pose["rims"][i]["valid"]:
                result = dict(call="?", reasons=["rim"])
            else:
                result = marker.measure(warped, pose["rims"][i])
            readings.append(dict(index=i+1, **result))
        return dict(status="ok" if warped is not None else "registration_failed",
                    registration=pose, marks=readings)


def outcome(a, b):
    """Both calls must be confident before any claim of consistency or error."""
    if a["call"] == "?" or b["call"] == "?":
        return "uncertain"
    if a["call"] == b["call"]:
        return "constant_" + a["call"]
    return "tracked" if a["call"] == a["expected"] else "inverted"


def aggregate(rows):
    groups = {}
    for r in rows:
        key = (r["service"], r["scale"], r["mode"], r["repeat"])
        if r["variant"] in groups.setdefault(key, {}):
            raise ValueError("Duplicate arm, use distinct repeat indices")
        groups[key][r["variant"]] = r
    pairs = []
    for (service, scale, mode, repeat), g in groups.items():
        pair = dict(service=service, scale=scale, mode=mode, repeat=repeat,
                    A=g.get("A", {}).get("id"), B=g.get("B", {}).get("id"),
                    status="incomplete", counts=None, outcomes=None)
        if len(g) == 2:
            if all(x["status"] == "ok" for x in g.values()):
                results = [outcome(a,b) for a,b in zip(g["A"]["marks"], g["B"]["marks"], strict=True)]
                pair.update(status="ok", counts={k:results.count(k) for k in CATEGORIES}, outcomes=results,
                            same_file=g["A"]["sha256"] == g["B"]["sha256"])
            else:
                pair.update(status="unscored")
        pairs.append(pair)
    return pairs


def run(manifest, templates):
    data = manifest.read_bytes()
    inputs = json.loads(data)
    if not isinstance(inputs, list) or not inputs:
        raise ValueError("Expected a nonempty manifest array")
    reader = Reader(templates)
    rows, seen = [], set()
    for entry in inputs:
        row = {k: entry[k] for k in ("id","service","scale","mode","variant","output")}
        row["repeat"] = entry.get("repeat", 1)
        if (row["scale"] not in reader.models or row["variant"] not in ("A","B") or
                row["mode"] not in ("clean","medium") or
                type(row["repeat"]) is not int or row["repeat"] < 1 or
                any(not isinstance(row[k],str) or not row[k] for k in ("service","id","output")) or
                row["id"] in seen):
            raise ValueError("Invalid metadata or duplicate ID")
        seen.add(row["id"])
        try:
            gray, checksum = read(manifest.parent / row["output"])
        except (OSError, ValueError, Image.DecompressionBombError) as error:
            row.update(status="input_error", error=type(error).__name__, registration=None, marks=None)
        else:
            row.update(sha256=checksum, **reader.classify(gray, row["scale"]))
            # The assignment never enters the registration or classification routines.
            truth = reader.spec[row["scale"]][row["variant"]]
            for m, target in zip(row["marks"], truth, strict=True):
                m["expected"] = target
            row["calls"] = "".join(m["call"] for m in row["marks"])
            row["correct"] = sum(m["call"] == m["expected"] for m in row["marks"])
            row["unknown"] = row["calls"].count("?")
        rows.append(row)
    return dict(protocol="knob-pairs-1", limits=LIMITS, side=SIDE,
                script_sha256=digest(Path(__file__).read_bytes()), manifest_sha256=digest(data),
                reference_sha256=reader.hashes, opencv=cv.__version__, pillow=pillow_version,
                numpy=np.__version__, rows=rows, pairs=aggregate(rows))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--templates", type=Path, default=HERE / "templates.json")
    cli.add_argument("--manifest", type=Path, required=True)
    cli.add_argument("--out", type=Path, required=True)
    args = cli.parse_args()
    if args.out.suffix.lower() != ".json" or args.out.exists():
        cli.error("Choose a fresh .json output path")
    try:
        report = run(args.manifest, args.templates)
        raw = json.dumps(report, indent=2, allow_nan=False)
        args.out.parent.mkdir(parents=True, exist_ok=True)
        with args.out.open("x") as f:
            f.write(raw + "\n")
        for pair in report["pairs"]:
            print(pair["service"], pair["scale"], pair["mode"], pair["repeat"],
                  pair["status"], pair["counts"])
    except (OSError, KeyError, ValueError, TypeError) as error:
        cli.error(str(error))
