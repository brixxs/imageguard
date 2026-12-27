"""Post hoc local displacement sensitivity on four registered suitcase outputs."""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
from numpy.lib.stride_tricks import sliding_window_view

import fidelity as f

HERE = Path(__file__).resolve().parent
TILE = 32
RADII = (0, 2, 4, 8)
R = max(RADII)


def offsets():
    points = [(dy, dx) for dy in range(-R, R + 1) for dx in range(-R, R + 1)]
    points.sort(key=lambda p: p[0]**2 + p[1]**2)
    return np.array(points).T


def search(template, frame, inside, y, x):
    """Integer translations, grayscale Pearson correlation, constant target scores zero."""
    windows = sliding_window_view(
        frame[y - R:y + TILE + R, x - R:x + TILE + R].astype(np.float64), (TILE, TILE))
    ref = template.astype(np.float64) - template.mean()
    centered = windows - windows.mean(axis=(2, 3), keepdims=True)
    numer = np.einsum("abij,ij->ab", centered, ref)
    denom = np.sqrt(np.einsum("abij,abij->ab", centered, centered)) * np.linalg.norm(ref)
    ncc = np.clip(numer / np.maximum(denom, 1e-12), -1, 1)
    dy, dx = offsets()
    scores = ncc[R + dy, R + dx]
    allowed = inside[y + dy, x + dx]
    distance = np.maximum(abs(dy), abs(dx))
    best = []
    for radius in RADII:
        eligible = allowed & (distance <= radius)
        k = np.argmax(np.where(eligible, scores, -np.inf))
        best.append((scores[k], dx[k], dy[k]))
    return best


def summary(data, radius):
    scores, dx, dy = data.T
    lengths = np.hypot(dx, dy)
    return dict(radius=radius, median_ncc=float(np.median(scores)),
                ncc_ge_080=int(np.sum(scores >= .8)),
                median_shift_px=float(np.median(lengths)),
                p90_shift_px=float(np.percentile(lengths, 90)),
                nonzero=int(np.sum(lengths > 0)),
                at_search_limit=int(np.sum(np.maximum(abs(dx), abs(dy)) == radius)) if radius else 0)


def run():
    f.cv.setNumThreads(1)
    report = json.loads((HERE / "repeats.json").read_bytes())
    analyzer = f.digest(Path(f.__file__).read_bytes())
    if report["script_sha256"] != analyzer:
        raise ValueError("Unexpected analyzer")
    cases = next(g for g in report["groups"] if g["object"] == "case")
    if [d["id"] for d in cases["draws"]] != ["P04", "P15", "G03", "G04"]:
        raise ValueError("Unexpected draw order")
    ref = f.Reference("case")
    if ref.sha256 != json.loads((HERE / "metrics.json").read_bytes())["references"]["case"]:
        raise ValueError("Unexpected reference")
    a = f.gray(ref.rgb)
    valid = ref.region
    inside = f.cv.erode(valid.astype(np.uint8), np.ones((TILE, TILE), np.uint8),
                        anchor=(0, 0), borderType=f.cv.BORDER_CONSTANT, borderValue=0).astype(bool)
    positions = [(y, x) for y in range(0, f.N, TILE) for x in range(0, f.N, TILE)
                 if inside[y, x] and a[y:y+TILE, x:x+TILE].std() >= 8]
    rows = []
    for d in cases["draws"]:
        key = d["id"]
        folder = HERE if key.startswith("G") else HERE.parent / "prevention"
        img, sha = f.read_image(folder / "outputs" / (key + ".jpg"))
        if sha != d["output_sha256"]:
            raise ValueError(f"{key} output mismatch")
        frame = f.normalize(img)
        reg, matrix, overlap = f.register(valid, ref.features, f.features(frame), frame.shape)
        if reg["reasons"] or not np.array_equal(overlap, valid):
            raise ValueError(f"{key} does not cover the same region")
        b = f.gray(f.warp(frame, matrix))
        scores = np.asarray([search(a[y:y+TILE, x:x+TILE], b, inside, y, x)
                             for y, x in positions])
        stats = [summary(scores[:, i], radius) for i, radius in enumerate(RADII)]
        if abs(stats[0]["median_ncc"] - d["tile_ncc_median"]) > 1e-8:
            raise ValueError(f"{key} global score mismatch")
        if np.any(np.diff(scores[:, :, 0], axis=1) < 0):
            raise ValueError("Unexpected decrease under nested search")
        rows.append(dict(id=key, mode=d["mode"], output_sha256=sha, tests=stats))
    gaps = [rows[2]["tests"][i]["median_ncc"] - rows[3]["tests"][i]["median_ncc"]
            for i in range(len(RADII))]
    return dict(scope="Post hoc suitcase translation sensitivity only", analyzer_sha256=analyzer,
                source_sha256=ref.sha256, tile_size=TILE, shared_tiles=len(positions),
                radius_per_axis_px=RADII, rows=rows, G03_minus_G04=gaps,
                fractional_gap_reduction_at_max_radius=1 - gaps[-1] / gaps[0])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, help="New file path, defaults to stdout")
    args = parser.parse_args()
    output = json.dumps(run(), indent=2, allow_nan=False)
    if args.out:
        with args.out.open("x", encoding="utf-8") as file:
            print(output, file=file)
    else:
        print(output)
