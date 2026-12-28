"""Study 09. Read perpendicular strokes without a direction key or an edited template."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys

import cv2 as cv
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "field"))
import fidelity as f

SIDE = 640
SEARCH = 6
AXES = {"rack": "LR", "console": "UD"}
LIMITS = dict(panel_ncc=.45, shaft_ncc=.72, shaft_contrast=70, arm=4, margin=4,
              support=.67, dominance=.50, noise_factor=2.5)


def canonical(spec, obj):
    """Transpose horizontal shafts into vertical ones. The downward tip is the mark end."""
    x, y, w, h, reach, t = (spec[k] for k in ("x", "y", "w", "h", "reach", "thickness"))
    if not all(type(v) is int for v in (x, y, w, h, reach, t)):
        raise ValueError("Integer geometry required")
    if obj == "console":
        x, y, w, h = y, x, h, w
    if not (3 <= w <= 7 and 16 <= h <= 36 and 3 <= t <= 6 and 9 <= reach <= 20
            and min(x-reach, SIDE-x-w-reach, y, SIDE-y-h) >= 16):
        raise ValueError("Unsupported shaft geometry")
    return x, y, w, h, reach, t


def view(image, obj):
    return image if obj == "rack" else np.ascontiguousarray(255-image.T)


def fit_shaft(a, x, y, w, h, reach, t):
    """Find a common bright shaft. Exclude both possible arms from the template."""
    pad = 7
    span = pad + SEARCH
    crop = a[y-span:y+h+span, x-span:x+w+span]
    template = np.zeros((h+2*pad, w+2*pad), np.uint8)
    template[pad:pad+h, pad:pad+w] = 255
    mask = np.ones_like(template)
    # The distal flanks contain the test marks. Only fit the bright center here.
    mask[pad+h-t-3:, :pad] = 0
    mask[pad+h-t-3:, pad+w:] = 0
    ncc = cv.matchTemplate(crop, template, cv.TM_CCOEFF_NORMED, mask=mask)
    ncc[~np.isfinite(ncc) | (np.abs(ncc) > 1.001)] = -1
    _, peak, _, (i, j) = cv.minMaxLoc(ncc)
    patch = crop[j:j+template.shape[0], i:i+template.shape[1]].astype(float)
    stem = float(np.median(patch[template > 0]) - np.median(patch[(mask > 0) & (template == 0)]))
    return dict(dx=i-SEARCH, dy=j-SEARCH, shaft_ncc=min(1., peak), shaft_contrast=stem)


def arm(a, start, end, y, t):
    """Measure contrast on an arm's inner rows relative to the two outer strips."""
    columns = a[:, start:end].astype(float)
    center = columns[y+1:y+t-1].mean(axis=0)
    upper = columns[y-5:y-2].mean(axis=0)
    lower = columns[y+t+2:y+t+5].mean(axis=0)
    contrast = center - (upper+lower)*.5
    noise = float(1.4826 * np.median(np.abs(contrast - np.median(contrast))))
    return dict(signal=float(np.median(contrast)), mad_sigma=noise,
                support=float(np.mean(contrast >= LIMITS["arm"] * .75)))


def measure(a, valid, spec, obj):
    x, y, w, h, reach, t = spec
    m = max(reach+SEARCH, 7+SEARCH)
    if not valid[y-13:y+h+13, x-m:x+w+m].all():
        return dict(call="?", reasons=["coverage"])
    fit = fit_shaft(a, *spec)
    bad = [k for k in ("shaft_ncc", "shaft_contrast") if fit[k] < LIMITS[k]]
    if max(abs(fit["dx"]), abs(fit["dy"])) >= SEARCH:
        bad.append("limit")
    if bad:
        return dict(call="?", reasons=bad, **fit)
    # dx and dy are on the canonical grid. No optimization on either arm.
    x += fit["dx"]
    row = y + fit["dy"] + h - t
    sides = [arm(a, x-reach+1, x-2, row, t), arm(a, x+w+2, x+w+reach-1, row, t)]
    i = int(sides[1]["signal"] > sides[0]["signal"])
    winner, other = sides[i], sides[1-i]
    strongest = winner["signal"]
    gap = strongest - other["signal"]
    if strongest < LIMITS["arm"]:
        bad.append("weak")
    if winner["support"] < LIMITS["support"]:
        bad.append("support")
    if other["signal"] > strongest * LIMITS["dominance"]:
        bad.append("two_sided")
    floor = max(LIMITS["margin"], LIMITS["noise_factor"] * max(s["mad_sigma"] for s in sides))
    if gap < floor:
        bad.append("margin")
    return dict(call="?" if bad else AXES[obj][i], reasons=bad, margin=gap,
                required_margin=floor, arms=dict(zip(AXES[obj], sides)), **fit)


class Reader:
    def __init__(self, obj, layout, rgb):
        if obj not in AXES or len(layout) != 8 or rgb.shape != (SIDE, SIDE, 3):
            raise ValueError("Expected 8 indicators and a 640 px reference")
        self.obj = obj
        self.specs = [canonical(s, obj) for s in layout]
        self.gray = f.gray(rgb)
        # Work only on the common central panel of the two test products.
        mask = np.zeros_like(self.gray)
        mask[148:492, 66:574] = 1
        local = mask if obj == "rack" else mask.T
        for x, y, w, h, reach, t in self.specs:
            local[y-6:y+h+8, x-reach-8:x+w+reach+8] = 0
        self.mask = mask.astype(bool)
        self.region = cv.resize(mask, (f.N, f.N), interpolation=cv.INTER_NEAREST).astype(bool)
        self.features = f.features(f.normalize(rgb), self.region)

    def register(self, rgb):
        frame = f.normalize(rgb)
        info, pose, overlap = f.register(self.region, self.features, f.features(frame), frame.shape)
        if info["reasons"]:
            return info, None, None
        # The SIFT transform maps normalized reference -> normalized candidate.
        # Compose the 640 px center convention and sample once from that candidate.
        ratio = f.N / SIDE
        matrix = pose.copy()
        matrix[:, 2] += pose[:, :2] @ np.full(2, (ratio-1)/2)
        matrix[:, :2] *= ratio
        def warp(a):
            return cv.warpAffine(a, matrix, (SIDE, SIDE),
                                 flags=cv.INTER_LINEAR | cv.WARP_INVERSE_MAP)
        aligned = warp(f.gray(frame))
        valid = warp(np.full(frame.shape[:2], 255, np.uint8)) == 255
        keep = valid & self.mask
        a, b = [v[keep].astype(float) for v in (self.gray, aligned)]
        a -= a.mean()
        b -= b.mean()
        corr = float((a*b).sum() / max(np.sqrt((a*a).sum() * (b*b).sum()), 1e-8))
        info["panel_ncc"] = corr
        if corr < LIMITS["panel_ncc"]:
            info["reasons"].append("panel_ncc")
            return info, None, None
        return info, aligned, valid

    def classify(self, rgb):
        pose, warped, valid = self.register(rgb)
        if warped is None:
            return dict(status="registration_failed", reading="?"*8,
                        registration=pose, details=[])
        a = view(warped, self.obj)
        if self.obj == "console":
            valid = valid.T
        details = [dict(index=i+1, **measure(a, valid, spec, self.obj))
                   for i, spec in enumerate(self.specs)]
        return dict(status="ok", registration=pose, details=details,
                    reading="".join(d["call"] for d in details))


def run(root, manifest):
    cv.setNumThreads(1)
    geometry = (root / "layout.json").read_bytes()
    source = manifest.read_bytes()
    entries, layout = json.loads(source), json.loads(geometry)
    if not isinstance(entries, list) or not entries:
        raise ValueError("Expected a nonempty array")
    rows, readers, refs, seen = [], {}, {}, set()
    for item in entries:
        row = {key:item[key] for key in ("id", "object", "output")}
        obj = row["object"]
        if (not all(isinstance(s, str) and s for s in row.values()) or obj not in AXES
                or row["id"] in seen):
            raise ValueError("Invalid id, product, path or duplicate id")
        seen.add(row["id"])
        if obj not in readers:
            rgb, refs[obj] = f.read_image(root / "captures" / (obj+"-neutral.png"))
            readers[obj] = Reader(obj, layout[obj], rgb)
        try:
            image, checksum = f.read_image(manifest.parent / row["output"])
        except (OSError, ValueError, Image.DecompressionBombError) as error:
            row.update(status="input_error", error=type(error).__name__, registration=None,
                       details=[], reading="?"*8)
        else:
            row.update(sha256=checksum, **readers[obj].classify(image))
        rows.append(row)
    return dict(protocol="ends-v1", limits=LIMITS, side=SIDE, search=SEARCH,
                script_sha256=f.digest(Path(__file__).read_bytes()),
                registration_sha256=f.digest(Path(f.__file__).read_bytes()),
                references=refs, layout_sha256=f.digest(geometry), manifest_sha256=f.digest(source),
                opencv=cv.__version__, pillow=f.pillow_version, numpy=np.__version__, rows=rows)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--root", type=Path, default=HERE)
    cli.add_argument("--manifest", type=Path)
    cli.add_argument("--out", type=Path, required=True)
    args = cli.parse_args()
    if args.out.suffix.lower() != ".json" or args.out.exists():
        cli.error("Choose a fresh .json output path")
    try:
        result = run(args.root, args.manifest or args.root / "manifest.json")
        payload = json.dumps(result, indent=2, allow_nan=False) + "\n"
        with args.out.open("x", encoding="utf-8") as file:
            file.write(payload)
        for row in result["rows"]:
            print(row["id"], row["object"], row["status"], row["reading"])
    except (OSError, TypeError, KeyError, ValueError, cv.error) as error:
        cli.error(str(error))
