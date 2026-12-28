"""Measure four-way decoding from actual repaired outputs on held-out products."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import sys

for env in ("VECLIB_MAXIMUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS", "OMP_NUM_THREADS"):
    os.environ[env] = "2"
import numpy as np
from PIL import Image, features, __version__ as pillow_version

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "reader"))
import run as reader

MODES = ("open", "tight", "aligned")
PATHS = ("direct", "jpeg70", "half", "half_jpeg70")
RIDGE = 0.01


def render(process, original, x, y):
    process.stdin.write(bytes([x, y]) + original.tobytes())
    process.stdin.flush()
    reply = process.stdout.read(2 * original.nbytes)
    repaired = np.frombuffer(reply, dtype=np.uint8).reshape((2, *original.shape))
    return original, repaired[0], repaired[1]


def resize(frames, size):
    return np.stack([np.asarray(Image.fromarray(frame).resize(
        (size, size), Image.Resampling.BILINEAR)) for frame in frames])


def compress(frames):
    return np.stack([reader.jpeg(frame, 70) for frame in frames])


def dataset():
    # Axes within each delivery mode: product, crop, grid offset, direction, row, column, RGB.
    patches = np.empty((3, 4, 4, 12, 16, 4, 24, 24, 3), dtype=np.uint8)
    identical = np.zeros((3, 4), dtype=int)
    arrows = reader.arrows()
    with subprocess.Popen(["node", str(HERE / "render.cjs")],
                          stdin=subprocess.PIPE, stdout=subprocess.PIPE) as process:
        for i, (_, bg) in enumerate(reader.backgrounds()):
            for j, (dx, dy) in enumerate(reader.PHASES):
                x, y = 32 + dx, 32 + dy
                frames = np.repeat(bg[None], 4, axis=0)
                frames[:, y:y+16, x:x+16] = arrows
                original = np.stack([reader.jpeg(frame, 80) for frame in frames])
                for m, raw in enumerate(render(process, original, x, y)):
                    half = resize(raw, 48)
                    for stage, delivered in enumerate((raw, compress(raw), half, compress(half))):
                        identical[m, stage] += int(np.all(delivered[1:] == delivered[0]))
                        restored = resize(delivered, 96) if stage >= 2 else delivered
                        patches[m, stage, i//12, i%12, j] = restored[:, y-4:y+20, x-4:x+20]
    if process.returncode:
        raise SystemExit("Local editor failed")
    return patches, identical


def transform(patches):
    rgb = patches.astype(np.float64).reshape(-1, 24*24, 3) / 255.0
    rgb -= rgb.mean(axis=1, keepdims=True)
    return rgb.reshape(-1, 24*24*3)


def fit(training):
    # All four rotations occur consecutively in every training quartet.
    x = transform(training)
    center = x.mean(axis=0)
    x -= center
    gram = x.T @ x
    gram.flat[::gram.shape[0]+1] += x.shape[0] * RIDGE
    # X-transpose times centered one-hot targets, with identical classes
    # giving an exactly zero right-hand side even at floating point precision.
    cross = x.reshape(-1, 4, x.shape[-1]).sum(axis=0)
    cross -= cross.mean(axis=0)
    return center, np.linalg.solve(gram, cross.T)


def predict(model, test):
    center, weights = model
    scores = (transform(test) - center) @ weights + 0.25
    if not np.all(np.isfinite(scores)):
        raise ValueError("Non-finite model scores")
    return np.argmax(scores, axis=1)


def summarize(guesses):
    predicted = np.stack(guesses)
    actual = np.tile(np.arange(4), predicted.size // 4).reshape(predicted.shape)
    correct = predicted == actual
    return {"correct": int(correct.sum()), "predictions": predicted.size,
            "correct_by_product": correct.sum(axis=1).tolist(),
            "confusion_true_by_read_URDL": np.bincount(
                (4*actual + predicted).ravel(), minlength=16).reshape(4, 4).tolist()}


def measure():
    patches, identical = dataset()
    report = {"environment": {"Pillow": pillow_version, "numpy": np.__version__,
                              "libjpeg_turbo": features.version_feature("libjpeg_turbo")},
              "products": reader.PRODUCTS, "seed": reader.SEED, "ridge": RIDGE, "quartets": 768}
    for m, mode in enumerate(MODES):
        report[mode] = {}
        folds = [(np.arange(4) != test, test) for test in range(4)]
        direct_models = [fit(patches[m, 0, train]) for train, _ in folds]
        for stage, path in enumerate(PATHS):
            transfer, matched = [], []
            for train, holdout in folds:
                test = patches[m, stage, holdout]
                transfer.append(predict(direct_models[holdout], test))
                if stage:
                    matched.append(predict(fit(patches[m, stage, train]), test))
            row = {"identical_quartets": int(identical[m, stage]),
                   "direct_training": summarize(transfer)}
            if stage:
                row["matched_training"] = summarize(matched)
            report[mode][path] = row
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    output = json.dumps(measure(), indent=2)
    if args.check:
        expected = json.loads((HERE / "results.json").read_text())
        actual = json.loads(output)
        for obj in (expected, actual):
            print(obj.pop("environment"))
        if actual != expected:
            raise SystemExit("Counts differ. Run without --check and compare the JSON.")
        print("Reproduced all held-out direction counts and confusion matrices.")
    else:
        print(output)
