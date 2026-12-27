"""Measure detail and interior edge fidelity against the clean 640 px captures."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys

import cv2 as cv
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
FIELD = HERE.parent / "field"
sys.path.insert(0, str(FIELD))
import fidelity as f

SIDE = 640
RADIUS = 4
CROSS = cv.getStructuringElement(cv.MORPH_CROSS, (3, 3))
OFFSETS = sorted(((x, y) for y in range(-RADIUS, RADIUS + 1)
                  for x in range(-RADIUS, RADIUS + 1)),
                 key=lambda t: t[0]**2 + t[1]**2)


def edges(luma):
    return cv.Canny(cv.GaussianBlur(luma, (5, 5), 0.9), 40, 100, L2gradient=True) > 0


def near(e):
    return cv.dilate(e.astype(np.uint8), CROSS, borderType=cv.BORDER_CONSTANT,
                     borderValue=0).astype(bool)


def score(a, b):
    """Correspondence on identical supports. Only edges inside each support match."""
    na, nb = int(a.sum()), int(b.sum())
    r = np.count_nonzero(a & near(b)) / na if na else None
    p = np.count_nonzero(b & near(a)) / nb if nb else None
    value = 2 * p * r / (p + r) if p and r else 0.0
    return dict(reference_edges=na, output_edges=nb, edge_precision=p,
                edge_recall=r, edge_f1=value if na else None)


def correlation(a, b):
    x, y = a.astype(np.float64) - a.mean(), b.astype(np.float64) - b.mean()
    den = np.sqrt((x * x).sum() * (y * y).sum())
    return float(np.clip((x * y).sum() / den, -1, 1)) if den else None


def detail(target, a, b, ea, eb, valid):
    x, y, w, h = target["box"]
    result = dict(id=target["id"], box=target["box"], global_fit=None,
                  local_fit=None, dx=None, dy=None, gain=None, at_limit=None)
    r = RADIUS
    if (x < r or y < r or x + w + r > SIDE or y + h + r > SIDE
            or not valid[y-r:y+h+r, x-r:x+w+r].all()):
        return dict(result, status="insufficient_coverage")
    left = np.s_[y:y+h, x:x+w]
    if not ea[left].any():
        return dict(result, status="no_reference_edges")
    best = None
    for dx, dy in OFFSETS:
        right = np.s_[y+dy:y+h+dy, x+dx:x+w+dx]
        current = score(ea[left], eb[right])
        if best is None or current["edge_f1"] > best["edge_f1"]:
            current["ncc"] = correlation(a[left], b[right])
            if best is None:
                result["global_fit"] = current
            best, bx, by = current, dx, dy
    return dict(result, status="ok", dx=bx, dy=by, local_fit=best,
                gain=best["edge_f1"] - result["global_fit"]["edge_f1"],
                at_limit=max(abs(bx), abs(by)) == r)


def fit_grid(image, matrix):
    """Change both pixel-center conventions from normalized 1024 to 640 longest side."""
    ratio = SIDE / max(image.shape[:2])
    if ratio != 1:
        image = cv.resize(image, None, fx=ratio, fy=ratio,
                          interpolation=cv.INTER_AREA if ratio < 1 else cv.INTER_LINEAR)
    scale = SIDE / f.N
    transform = matrix.copy()
    transform[:, 2] = scale * matrix[:, 2] + (scale - 1) * (1 - matrix[:, :2].sum(axis=1)) / 2

    def warp(plane):
        return cv.warpAffine(plane, transform, (SIDE, SIDE),
                             flags=cv.INTER_LINEAR | cv.WARP_INVERSE_MAP)

    filled = warp(np.full(image.shape[:2], 255, np.uint8)) == 255
    valid = cv.erode(filled.astype(np.uint8), np.ones((9, 9), np.uint8),
                     borderType=cv.BORDER_CONSTANT, borderValue=0).astype(bool)
    return f.gray(warp(image)), valid


class Reference:
    def __init__(self, name):
        image, self.sha256 = f.read_image(FIELD / "captures" / f"{name}-clean.png")
        if image.shape[:2] != (SIDE, SIDE):
            raise ValueError("Unexpected clean reference size")
        self.region = f.mask_for(name)
        self.inside = cv.resize(self.region.astype(np.uint8), (SIDE, SIDE),
                                interpolation=cv.INTER_NEAREST_EXACT).astype(bool)
        self.keypoints = f.features(f.normalize(image), self.region)
        self.a = f.gray(image)
        self.ea = edges(self.a)

    def evaluate(self, image, targets):
        frame = f.normalize(image)
        info, matrix, _ = f.register(self.region, self.keypoints, f.features(frame), frame.shape)
        if info["reasons"]:
            return dict(status="registration_failed", registration=info, whole=None, targets=None)
        b, valid = fit_grid(image, matrix)
        eb = edges(b)
        mask = self.inside & valid
        whole = score(self.ea & mask, eb & mask)
        whole.update(pixels=int(mask.sum()), ncc=correlation(self.a[mask], b[mask]))
        details = [detail(t, self.a, b, self.ea, eb, valid) for t in targets]
        return dict(status="ok", registration=info, whole=whole, targets=details)


def validate_ids(rows):
    if not isinstance(rows, list) or not rows:
        raise ValueError("Expected a nonempty JSON array")
    seen = set()
    for row in rows:
        if (not isinstance(row, dict) or type(row.get("id")) not in (str, int)
                or row["id"] == "" or row["id"] in seen):
            raise ValueError("IDs must be unique nonempty strings or integers")
        seen.add(row["id"])


def validate_targets(targets):
    validate_ids(targets)
    for t in targets:
        box = t.get("box")
        if (not isinstance(box, list) or len(box) != 4
                or any(type(v) is not int or v < 0 for v in box)):
            raise ValueError("Expected integer [x,y,width,height]")
        x, y, w, h = box
        if w < 1 or h < 1 or x + w > SIDE or y + h > SIDE:
            raise ValueError("Empty box or box outside the clean screenshot")


def run(manifest, targets):
    cv.setNumThreads(1)
    data, target_bytes = manifest.read_bytes(), targets.read_bytes()
    entries, boxes = json.loads(data), json.loads(target_bytes)
    validate_ids(entries)
    if not isinstance(boxes, dict):
        raise ValueError("Expected a mapping from object to target list")
    refs, rows = {}, []
    for item in entries:
        name, path = item.get("object"), item.get("output")
        if not isinstance(name, str) or name not in f.POLYGONS or name not in boxes:
            raise ValueError("Unknown object or missing targets")
        if not isinstance(path, str) or not path:
            raise ValueError("Expected an output path")
        if name not in refs:
            validate_targets(boxes[name])
            refs[name] = Reference(name)
        row = dict(id=item["id"], object=name, output=path)
        try:
            image, checksum = f.read_image(manifest.parent / path)
        except (OSError, ValueError, Image.DecompressionBombError) as error:
            row.update(status="input_error", error=type(error).__name__,
                       registration=None, whole=None, targets=None)
        else:
            row.update(sha256=checksum, **refs[name].evaluate(image, boxes[name]))
        rows.append(row)
    counts = {k: sum(row["status"] == k for row in rows)
              for k in ("ok", "registration_failed", "input_error")}
    details = [t for row in rows for t in row["targets"] or []]
    counts.update(scored_targets=sum(t["status"] == "ok" for t in details),
                  invalid_targets=sum(t["status"] != "ok" for t in details))
    return dict(protocol="detail-v1", side=SIDE, tolerance_px=1, radius_per_axis_px=RADIUS,
                script_sha256=f.digest(Path(__file__).read_bytes()),
                registration_sha256=f.digest(Path(f.__file__).read_bytes()),
                manifest_sha256=f.digest(data), targets_sha256=f.digest(target_bytes),
                references={k: v.sha256 for k, v in refs.items()},
                opencv=cv.__version__, numpy=np.__version__, pillow=f.pillow_version,
                counts=dict(total=len(rows), **counts), rows=rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", type=Path, required=True)
    parser.add_argument("--targets", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    try:
        if args.out.suffix.lower() != ".json" or args.out.exists():
            raise ValueError("Choose a fresh .json output path")
        report = run(args.manifest, args.targets)
        payload = json.dumps(report, indent=2, allow_nan=False) + "\n"
        args.out.parent.mkdir(parents=True, exist_ok=True)
        with args.out.open("x", encoding="utf-8") as file:
            file.write(payload)
        print(json.dumps(report["counts"]))
    except (ValueError, OSError, cv.error) as error:
        parser.error(str(error))
