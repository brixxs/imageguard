"""Offline digit experiment on pinned public scikit-image samples."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import subprocess
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "learned"))
import learn  # sets a small CPU thread budget before importing NumPy
from run import jpeg
import numpy as np
from PIL import Image, features, __version__ as pillow_version

PHASES = ((0, 0), (1, 15), (3, 5), (5, 9), (7, 3), (8, 8), (12, 13), (15, 1))
MASKS = ("open", "tight", "aligned")
# Each octal number specifies three bits per row, top to bottom.
GLYPHS = ("75557", "26227", "71747", "71717", "55711",
          "74717", "74757", "71111", "75757", "75717")


def read_sources(folder):
    photos = {}
    for line in (HERE / "SHA256SUMS").read_text().splitlines():
        sha, name = line.split()
        raw = (folder / name).read_bytes()
        if hashlib.sha256(raw).hexdigest() != sha:
            raise ValueError(f"{name} does not match the published digest.")
        with Image.open(io.BytesIO(raw)) as im:
            rgb = np.asarray(im.convert("RGB"))
        h, w, _ = rgb.shape
        assert h >= 288 and w >= 288
        photos[name] = [rgb[y:y+96, x:x+96] for y in (0, (h-96)//2, h-96)
                        for x in (0, (w-96)//2, w-96)]
    return photos


def glyphs(scale, contrast):
    rows = np.array([[int(row) for row in digit] for digit in GLYPHS])
    ink = rows[:, :, None] & np.array([4, 2, 1])
    bitmap = np.where(ink[..., None], (10, 32, 63), (255, 205, 45))
    if contrast == "low":
        bitmap = np.rint(128 + (bitmap - 128) / 5)
    return bitmap.astype(np.uint8).repeat(scale, 1).repeat(scale, 2)


def frames(process, bg, marks, x, y):
    _, h, w, _ = marks.shape
    full = np.repeat(bg[None], 10, axis=0)
    full[:, y:y+h, x:x+w] = marks
    control = np.stack([jpeg(frame, 80) for frame in full])
    process.stdin.write(bytes([x, y, w, h]) + control.tobytes())
    process.stdin.flush()
    reply = process.stdout.read(2 * control.nbytes)
    repaired = np.frombuffer(reply, dtype=np.uint8).reshape((2, *control.shape))
    return control, repaired[0], repaired[1]


def dataset(process, photos, marks):
    patches = np.empty((3, 6, 9, 8, 10, 24, 24, 3), dtype=np.uint8)
    counts = np.zeros((3, 10), dtype=int)
    for i, crops in enumerate(photos.values()):
        for j, bg in enumerate(crops):
            for k, (dx, dy) in enumerate(PHASES):
                x, y = 32 + dx, 32 + dy
                cx, cy = x + marks.shape[2] // 2, y + marks.shape[1] // 2
                for m, batch in enumerate(frames(process, bg, marks, x, y)):
                    counts[m, len({frame.tobytes() for frame in batch}) - 1] += 1
                    patches[m, i, j, k] = batch[:, cy-12:cy+12, cx-12:cx+12]
    return patches, counts


def classify(patches, counts):
    correct, confusion = [], np.zeros((10, 10), dtype=int)
    for held in range(6):
        x = learn.transform(patches[np.arange(6) != held])
        center = x.mean(axis=0)
        x -= center
        gram = x.T @ x
        gram.flat[::gram.shape[0]+1] += len(x) * learn.RIDGE
        # The ten labels of every group are in ascending order.
        cross = x.reshape(-1, 10, x.shape[-1]).sum(axis=0)
        cross -= cross.mean(axis=0)
        weights = np.linalg.solve(gram, cross.T)
        test = learn.transform(patches[held]) - center
        scores = test @ weights + 0.1
        assert np.all(np.isfinite(scores))
        guessed = scores.argmax(axis=1)
        actual = np.tile(np.arange(10), 9*8)
        correct.append(int(np.count_nonzero(guessed == actual)))
        np.add.at(confusion, (actual, guessed), 1)
    return {"correct": sum(correct), "predictions": int(confusion.sum()),
            "correct_by_source": correct, "distinct_rasters_per_group_1_to_10": counts.tolist(),
            "confusion_true_by_read": confusion.tolist()}


def measure(folder):
    photos = read_sources(folder)
    report = {"environment": {"Pillow": pillow_version, "numpy": np.__version__,
                              "libjpeg_turbo": features.version_feature("libjpeg_turbo")},
              "sources": list(photos), "ridge": learn.RIDGE, "phases": PHASES}
    with subprocess.Popen(["node", str(HERE / "render.cjs")],
                          stdin=subprocess.PIPE, stdout=subprocess.PIPE) as process:
        for scale in (2, 4):
            for contrast in ("high", "low"):
                key = f"{3*scale}x{5*scale}_{contrast}"
                patches, counts = dataset(process, photos, glyphs(scale, contrast))
                report[key] = {mask: classify(patches[i], counts[i])
                               for i, mask in enumerate(MASKS)}
    if process.returncode:
        raise SystemExit("Local editor failed")
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source_folder", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    output = json.dumps(measure(args.source_folder), indent=2)
    if args.check:
        expected = json.loads((HERE / "results.json").read_text())
        actual = json.loads(output)
        for obj in (expected, actual):
            print(obj.pop("environment"))
        if actual != expected:
            raise SystemExit("Counts differ. Run without --check and compare the JSON.")
        print("Reproduced all digit decisions by class and all raster counts.")
    else:
        print(output)
