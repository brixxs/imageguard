"""Local border reader. Run with --check to compare to the recorded counts."""
import argparse
from contextlib import nullcontext
import csv
import io
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
from PIL import Image, features, __version__ as pillow_version

HERE = Path(__file__).resolve().parent
PRODUCTS = ("case", "espresso", "radio", "trainer")
PHASES = ((0, 0), (0, 8), (8, 0), (8, 8), (1, 1), (15, 15), (1, 15), (15, 1),
          (3, 5), (5, 3), (11, 13), (13, 11), (4, 12), (12, 4), (7, 9), (9, 7))
METHODS = ("open", "tight", "grid", "grid+1", "margin16")
SHAPE = (len(PRODUCTS), len(PHASES), 12)
SEED = 10373


def backgrounds():
    rng = np.random.Generator(np.random.PCG64(SEED))
    for name in PRODUCTS:
        with Image.open(HERE.parents[2] / "assets" / (name + ".png")) as im:
            source = np.asarray(im.convert("RGB"))
        centers = [(x, y) for y in (16, 32, 48) for x in (11, 25, 39, 53)]
        for center in centers:
            x, y = 16 * (center + rng.integers(-3, 4, size=2) - 3)
            yield (int(x), int(y)), source[y:y + 96, x:x + 96]


def arrows():
    row, col = np.indices((16, 16))
    distance = np.abs(2 * col - 15)
    ink = np.where(row < 8, distance <= 2 * row + 1, distance <= 3)
    patch = np.where(ink[..., None], (10, 32, 63), (255, 205, 45)).astype(np.uint8)
    return np.stack([np.rot90(patch, -i) for i in range(4)])


def jpeg(rgb, quality):
    encoded = io.BytesIO()
    Image.fromarray(rgb).save(encoded, format="JPEG", quality=quality, subsampling=2,
                              progressive=False, optimize=False)
    encoded.seek(0)
    with Image.open(encoded) as image:
        return np.asarray(image.convert("RGB"))


def masked_reader(frames, x, y, method):
    """Return one feature vector per frame and count distinct whole RGB rasters."""
    if method == "open":
        observations = frames[:, y:y + 16, x:x + 16]
    else:
        if method in ("grid", "grid+1"):
            pad = int(method == "grid+1")
            left, top = x // 16 * 16 - pad, y // 16 * 16 - pad
            right, bottom = (x + 31) // 16 * 16 + pad, (y + 31) // 16 * 16 + pad
        else:
            pad = 16 if method == "margin16" else 0
            left, top = x - pad, y - pad
            right, bottom = x + 16 + pad, y + 16 + pad
        assert 6 <= left <= x and x + 16 <= right <= 90
        assert 6 <= top <= y and y + 16 <= bottom <= 90
        frames = frames.copy()
        frames[:, top:bottom, left:right] = 128
        # Each strip has shape [direction, distance, position, RGB].
        strips = np.stack([
            frames[:, top-6:top, x:x+16][:, ::-1],
            frames[:, bottom:bottom+6, x:x+16],
            frames[:, y:y+16, left-6:left].swapaxes(1, 2)[:, ::-1],
            frames[:, y:y+16, right:right+6].swapaxes(1, 2)
        ], axis=1)
        observations = strips[:, :, :2] - strips[:, :, 4:].mean(axis=2, keepdims=True)
    return observations.reshape(4, -1), len({frame.tobytes() for frame in frames})


def classify(samples):
    # Train only on the intersection of other products and other phases.
    decisions = np.empty((*SHAPE, 4), np.uint8)
    for i, j in np.ndindex(SHAPE[:2]):
        training = samples[np.arange(SHAPE[0]) != i][:, np.arange(SHAPE[1]) != j]
        # Scale the centroid distances by the common class size. The input
        # coordinates are integers or half-integers, so this avoids roundoff.
        total = np.prod(training.shape[:3])
        sums = training.sum(axis=(0, 1, 2), dtype=np.float64)
        diffs = samples[i, j, :, :, None] * total - sums
        decisions[i, j] = np.argmin(np.sum(diffs * diffs, axis=-1), axis=-1)
    return decisions


def measure(crops, quality, editor):
    marks = arrows()
    counts = np.empty((len(METHODS), *SHAPE), np.uint8)
    samples = [np.empty((*SHAPE, 4, n), np.float32) for n in (768, 384, 384, 384, 384)]
    for i, j, k in np.ndindex(SHAPE):
        x, y = (32 + d for d in PHASES[j])
        frames = np.repeat(crops[12*i + k][1][None], 4, axis=0)
        frames[:, y:y+16, x:x+16] = marks
        if quality:
            frames = np.stack([jpeg(frame, quality) for frame in frames])
            if editor:
                editor.stdin.write(bytes([x, y]) + frames.tobytes())
        for m, method in enumerate(METHODS):
            samples[m][i, j, k], counts[m, i, j, k] = masked_reader(frames, x, y, method)
    return np.stack([classify(data) for data in samples]), counts


def summarize(decisions, distinct):
    # Axes within one method are format, product, phase, patch, direction.
    actual = np.broadcast_to(np.arange(4), decisions.shape)
    correct = decisions == actual
    return {
        "correct": int(correct.sum()), "predictions": decisions.size,
        "distinct_rasters_per_quartet_1_to_4": np.bincount(distinct.ravel(), minlength=5)[1:].tolist(),
        "confusion_true_by_read_URDL": np.bincount(
            (4 * actual + decisions).ravel(), minlength=16).reshape(4, 4).tolist(),
        "correct_by_product": correct.sum(axis=(0, 2, 3, 4)).tolist(),
        "correct_by_phase": correct.sum(axis=(0, 1, 3, 4)).tolist(),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--editor", action="store_true", help="also check actual JS repair on JPEGs")
    parser.add_argument("--csv", type=Path, help="new file for individual decisions")
    args = parser.parse_args()
    crops = list(backgrounds())
    records = {"environment": {"Pillow": pillow_version, "numpy": np.__version__,
                               "libjpeg_turbo": features.version_feature("libjpeg_turbo")},
               "seed": SEED, "products": PRODUCTS, "phases": PHASES,
               "origins": [pos for pos, _ in crops]}
    qualities = (0, 55, 80, 95)
    process = (subprocess.Popen(["node", str(HERE / "editor.cjs")],
                               stdin=subprocess.PIPE, stdout=sys.stderr)
               if args.editor else nullcontext())
    with process as editor:
        decisions, counts = (np.stack(group, axis=1) for group in zip(
            *(measure(crops, q, editor) for q in qualities)))
    if editor and editor.returncode:
        raise SystemExit("Editor verification failed")
    for label, selection in [("lossless", [0]), ("q55", [1]), ("q80", [2]), ("q95", [3]),
                             ("jpeg", [1, 2, 3])]:
        records[label] = {name: summarize(decisions[m, selection], counts[m, selection])
                          for m, name in enumerate(METHODS)}
    if args.csv:
        with args.csv.open("x", newline="") as stream:
            out = csv.writer(stream)
            out.writerow(["method", "input", "product", "crop_x", "crop_y", "dx", "dy",
                          "true", "read", "distinct_in_quartet"])
            for m, q, i, j, k, d in np.ndindex(decisions.shape):
                out.writerow([METHODS[m], qualities[q] or "lossless", PRODUCTS[i],
                              *crops[12*i + k][0], *PHASES[j], "URDL"[d],
                              "URDL"[decisions[m, q, i, j, k, d]], counts[m, q, i, j, k]])
    serialized = json.dumps(records, indent=2)
    if args.check:
        expected = json.loads((HERE / "results.json").read_text())
        actual = json.loads(serialized)
        for obj in (expected, actual):
            print(obj.pop("environment"))
        if actual != expected:
            raise SystemExit("Counts or inputs changed. Run without --check and compare the JSON.")
        print("Border reader reproduced all counts.")
    else:
        print(serialized)


if __name__ == "__main__":
    main()
