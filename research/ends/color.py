"""Measure edited versus original controls using real, hash-checked Chrome captures."""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import sys

import cv2 as cv
import numpy as np
from PIL import __version__ as pillow_version

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "auto"))
import evaluate as e
import visibility as v


def measure(original, shared, geometry):
    """Report worst patches and changed pixels as well as whole-frame averages."""
    delta = np.max(np.abs(original.astype(np.int16)-shared), axis=2)
    mask = delta > 0
    if not mask.any():
        raise ValueError("Unexpected empty edit")
    de = np.zeros(mask.shape)
    vals = v.ciede2000(v.rgb_to_lab(original[mask]), v.rgb_to_lab(shared[mask]))
    de[mask] = vals
    x, y = v.most_changed(de)
    roi = np.s_[y:y+v.PATCH, x:x+v.PATCH]
    # A maximum-mean patch may put the mark at its very edge. Also evaluate
    # every pre-existing endpoint in a centered, scale-adjusted square.
    radius = v.PATCH * len(mask) // 1280
    tips = []
    for i, shaft in enumerate(geometry):
        u, z, w, h, t = (shaft[k] for k in ("x", "y", "w", "h", "thickness"))
        a, b = (u+w/2, z+h-t/2) if h > w else (u+w-t/2, z+h/2)
        left, top = [int(q*len(mask)/640+.5)-radius for q in (a, b)]
        win = np.s_[top:top+radius*2, left:left+radius*2]
        tips.append(dict(index=i+1, x=left, y=top, size=radius*2, changed=int(mask[win].sum()),
                         ssim=v.ssim(original[win], shared[win]), de00_mean=float(de[win].mean())))
    if sum(tip["changed"] for tip in tips) != mask.sum():
        raise ValueError("Edit outside endpoint coverage or overlapping supports")
    return dict(tips=tips, pixels=int(mask.size), changed=int(mask.sum()), max_channel=int(delta.max()),
                changed_pct=100*float(mask.mean()), changed_de00_mean=float(vals.mean()),
                changed_de00_p99=float(np.percentile(vals, 99)), de00_max=float(vals.max()),
                above_1=int(np.sum(vals > 1)), above_2=int(np.sum(vals > 2)),
                frame=v.metrics(original, shared, de),
                patch=dict(x=x, y=y, size=v.PATCH, **v.metrics(original[roi], shared[roi], de[roi])))


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def run(root, sizes):
    cv.setNumThreads(1)
    v.self_test()
    frozen = dict((name, value) for value, name in
                  (line.split() for line in (HERE/"frozen.sha256").read_text().splitlines()))
    if sha(HERE/"capture.json") != frozen["capture.json"]:
        raise ValueError("Unrecognized capture table")
    if sha(HERE/"layout.json") != frozen["layout.json"]:
        raise ValueError("Unrecognized endpoint locations")
    geometry = json.loads((HERE/"layout.json").read_bytes())
    data = json.loads((HERE/"capture.json").read_bytes())
    rows, summary = [], []
    for side in sizes:
        folder = root / str(side)
        if side == 640 and not folder.exists():
            folder = root / "captures"
        block = []
        for source in data["rows"]:
            obj, screens = source["object"], source["screens"]
            def fetch(name):
                expected = screens[name][str(side)]
                filename = obj+"-"+name+".png"
                if side == 640 and expected != frozen["captures/"+filename]:
                    raise ValueError("Unexpected native hash")
                return e.read(folder / filename, side, expected), expected
            shared, public_sha = fetch("shared")
            if public_sha != screens["reverse"][str(side)]:
                raise ValueError("Mismatched paired renders")
            for pattern in ("A", "B"):
                original, original_sha = fetch(pattern)
                m = measure(original, shared, geometry[obj])
                if side == 640 and (m["changed"] != 896 or m["max_channel"] != 12):
                    raise ValueError("Unexpected native support or maximum delta")
                block.append(dict(object=obj, pattern=pattern, width=side, original_sha256=original_sha,
                                  shared_sha256=public_sha, **m))
        rows.extend(block)
        summary.append(dict(width=side, pairs=len(block), pixels=sum(r["pixels"] for r in block),
                            changed=sum(r["changed"] for r in block),
                            changed_pct=100*sum(r["changed"] for r in block)/sum(r["pixels"] for r in block),
                            above_1=sum(r["above_1"] for r in block), above_2=sum(r["above_2"] for r in block),
                            max_channel=max(r["max_channel"] for r in block),
                            min_ssim=min(r["frame"]["ssim"] for r in block),
                            max_de00_mean=max(r["frame"]["de00_mean"] for r in block),
                            max_changed_de00_mean=max(r["changed_de00_mean"] for r in block),
                            max_de00=max(r["de00_max"] for r in block),
                            max_patch_mean=max(r["patch"]["de00_mean"] for r in block),
                            min_tip_ssim=min(t["ssim"] for r in block for t in r["tips"]),
                            max_tip_mean=max(t["de00_mean"] for r in block for t in r["tips"]),
                            min_patch_ssim=min(r["patch"]["ssim"] for r in block)))
    return dict(protocol="ends-color-1", script_sha256=sha(Path(__file__)),
                visibility_sha256=sha(Path(v.__file__)), decoder_sha256=sha(Path(e.__file__)),
                capture_sha256=frozen["capture.json"], layout_sha256=frozen["layout.json"], chrome=data["chrome"],
                deviceScaleFactor=data["deviceScaleFactor"],
                versions=dict(numpy=np.__version__, opencv=cv.__version__, pillow=pillow_version),
                rows=rows, summary=summary)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--root", type=Path, required=True, help="directory with the screenshot subfolders")
    cli.add_argument("--out", type=Path, required=True)
    cli.add_argument("--only-640", action="store_true", help="use only the archived native screenshots")
    args = cli.parse_args()
    if args.out.suffix != ".json" or args.out.exists():
        cli.error("Choose a fresh .json output file")
    try:
        report = run(args.root, (640,) if args.only_640 else (320, 640, 960))
        raw = json.dumps(report, indent=2, allow_nan=False)+"\n"
        with args.out.open("x", encoding="utf-8") as file:
            file.write(raw)
        print(json.dumps(report["summary"], indent=2))
    except (OSError, KeyError, ValueError, cv.error) as error:
        cli.error(str(error))
