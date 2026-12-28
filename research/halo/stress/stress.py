"""Measure exterior differences when the processing history is misspecified."""
import argparse
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
from PIL import Image, features, __version__ as pillow_version

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "reader"))
import run as reader

ALIGNED = {"type": "jpeg", "grid": "aligned"}
UNKNOWN = {"type": "jpeg", "grid": "unknown"}
RESIZE = {"type": "resize", "width": 192, "height": 192}
CASES = {
    "jpeg/tight": [],
    "jpeg/aligned": [ALIGNED],
    "crop/aligned": [ALIGNED],
    "crop/unknown": [UNKNOWN],
    "bilinear/aligned-resize": [ALIGNED, RESIZE],
    "lanczos/aligned-resize": [ALIGNED, RESIZE],
    "twice/aligned": [ALIGNED],
    "twice/unknown": [UNKNOWN],
    "twice/unknown-aligned": [UNKNOWN, ALIGNED],
}


def masks():
    """Ask the JavaScript planner for all test geometries in a single call."""
    requests = {}
    for case, steps in CASES.items():
        history = case.split("/")[0]
        cropped = history in ("crop", "twice")
        source = 80 if cropped else 96
        side = 192 if history in ("bilinear", "lanczos") else source
        requests[case] = []
        for dx, dy in reader.PHASES:
            box = dict(x=32+dx-(5 if cropped else 0), y=32+dy-(9 if cropped else 0),
                       width=16, height=16)
            requests[case].append([side, side, dict(sourceWidth=source, sourceHeight=source,
                                                    steps=steps, boxes=[box])])
    js = """
    global.window = {};
    require('./src/halo.js');
    const requests = JSON.parse(require('node:fs').readFileSync(0,'utf8'));
    for (const [k,v] of Object.entries(requests))
      requests[k] = v.map(args => window.IGHalo.plan(...args)[0]);
    console.log(JSON.stringify(requests));
    """
    return json.loads(subprocess.check_output(["node", "-e", js], cwd=HERE.parents[2],
                                              input=json.dumps(requests).encode()))


def disagreement(frames):
    # Every unequal pair includes at least one member unequal to the first.
    return np.any(frames[1:] != frames[0], axis=(0, 3))


def variations(bg, dx, dy, arrows):
    frames = np.repeat(bg[None], 4, axis=0)
    frames[:, 32+dy:48+dy, 32+dx:48+dx] = arrows
    decoded = np.stack([reader.jpeg(frame, 80) for frame in frames])
    crop = decoded[:, 9:89, 5:85]
    def upscale(kernel):
        return disagreement(np.stack([
            np.asarray(Image.fromarray(frame).resize((192, 192), kernel)) for frame in decoded]))
    return {"jpeg": disagreement(decoded), "crop": disagreement(crop),
            "bilinear": upscale(Image.Resampling.BILINEAR),
            "lanczos": upscale(Image.Resampling.LANCZOS),
            "twice": disagreement(np.stack([reader.jpeg(frame, 95) for frame in crop]))}


def measure():
    plans = masks()
    arrows = reader.arrows()
    summary = {k: {"quartets": 0, "nonidentical": 0, "exterior_pixels_total": 0,
                   "exterior_pixels_max": 0, "first_difference": None} for k in CASES}
    for idx, (origin, bg) in enumerate(reader.backgrounds()):
        for j, (dx, dy) in enumerate(reader.PHASES):
            changed = variations(bg, dx, dy, arrows)
            for k, stats in summary.items():
                diff = changed[k.split("/")[0]]
                box = plans[k][j]
                x, y = box["x"], box["y"]
                w, h = box["width"], box["height"]
                assert 0 <= x < x+w <= diff.shape[1] and 0 <= y < y+h <= diff.shape[0]
                n = int(np.count_nonzero(diff) - np.count_nonzero(diff[y:y+h, x:x+w]))
                stats["quartets"] += 1
                stats["nonidentical"] += int(n > 0)
                stats["exterior_pixels_total"] += n
                stats["exterior_pixels_max"] = max(n, stats["exterior_pixels_max"])
                if n and stats["first_difference"] is None:
                    stats["first_difference"] = dict(product=reader.PRODUCTS[idx // 12],
                                                     origin=origin, phase=[dx, dy], box=box,
                                                     exterior_pixels=n)
    return {"environment": {"Pillow": pillow_version, "numpy": np.__version__,
                            "libjpeg_turbo": features.version_feature("libjpeg_turbo")},
            "cases": summary}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    output = json.dumps(measure(), indent=2)
    if args.check:
        expected = json.loads((HERE / "results.json").read_text())
        if json.loads(output)["cases"] != expected["cases"]:
            raise SystemExit("Counts or examples differ. Compare the output without --check.")
        print("Reproduced all stress cases.")
    else:
        print(output)
