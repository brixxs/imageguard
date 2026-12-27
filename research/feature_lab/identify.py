"""Identify a registered rendering from a fixed set of sixteen luminance traces."""
from __future__ import annotations

import argparse
import json
import math
from pathlib import Path
import tempfile

import cv2 as cv
import numpy as np
from PIL import Image, __version__ as pillow_version

# The command is run by filename. The sibling trace.py supplies the exact pilot method.
if __package__:
    from . import trace
else:
    import trace


IDS = tuple(f"t{i:02d}" for i in range(16))
THRESHOLDS = {"top1": 0.06, "margin": 0.025, "ncc_after": 0.7}
PROTOCOL = Path(__file__).with_name("IDENTIFY.md")


def decide(scores, ncc_after):
    """Apply strict thresholds to the reported precision. Never guess on missing data."""
    if set(scores) != set(IDS):
        raise ValueError("Expected exactly sixteen release IDs.")
    available = [k for k in IDS if scores[k] is not None and math.isfinite(scores[k])]
    order = sorted(available, key=lambda k: (-scores[k], k))
    leaders = [dict(id=k, score=scores[k]) for k in order[:2]] + [None, None]
    gap = round(scores[order[0]] - scores[order[1]], 8) if len(order) >= 2 else None
    reasons = []
    if len(available) != len(IDS):
        reasons.append("incomplete_scores")
    if not order or scores[order[0]] <= THRESHOLDS["top1"]:
        reasons.append("weak_top_score")
    if gap is None or gap <= THRESHOLDS["margin"]:
        reasons.append("insufficient_margin")
    if not math.isfinite(ncc_after) or ncc_after <= THRESHOLDS["ncc_after"]:
        reasons.append("weak_alignment")
    return dict(status="inconclusive" if reasons else "matched",
                release=None if reasons else order[0], reasons=reasons,
                top1=leaders[0], top2=leaders[1], margin=gap, ncc_after=ncc_after,
                ranking=order, correlations=scores)


def check_image(path, *, template=False):
    """Accept opaque, upright inputs only. Never silently flatten a transparent layer."""
    if not path.is_file() or path.stat().st_size > 64 * 1024**2:
        raise ValueError(f"{path.name}: missing file or file larger than 64 MiB.")
    with Image.open(path) as im:
        if template and im.format != "PNG":
            raise ValueError(f"{path.name}: expected PNG.")
        if im.width != im.height or not 1 <= im.width <= 5656:
            raise ValueError(f"{path.name}: expected a square image up to 32 megapixels.")
        if (im.mode not in ("L", "RGB", "RGBA") or getattr(im, "is_animated", False)
                or im.getexif().get(274, 1) != 1 or "transparency" in im.info
                or (im.mode == "RGBA" and im.getextrema()[3] != (255, 255))):
            raise ValueError(f"{path.name}: expected an upright opaque RGB or grayscale image.")
        return im.size


def identify_candidate(path, original, base_gray, basis, region, patterns, signs):
    check_image(path)
    candidate = trace.read(path)
    mx, my, valid, info = trace.geometry(base_gray, trace.gray(candidate), region)
    aligned = cv.remap(candidate, mx, my, cv.INTER_LINEAR, borderMode=cv.BORDER_REFLECT_101)
    residue = np.clip(trace.band(aligned - original, "seal"), -6.0, 6.0)
    scores = {}
    for key in IDS:
        stats = trace.orthogonal_scores(basis, patterns[key], residue, valid, signs)
        scores[key] = None if stats is None else stats["correlation"]
    return dict(name=path.name, sha256=trace.sha(path), geometry=info,
                **decide(scores, info["ncc_after"]))


def run(args):
    cv.setNumThreads(1)
    paths = {k: args.templates / f"{k}.png" for k in IDS}
    if args.out.suffix.lower() != ".json":
        raise ValueError("Specify a .json report file.")
    if args.out.resolve() in {p.resolve() for p in (args.source, args.clean, *paths.values(), *args.candidates)}:
        raise ValueError("Keep the report separate from the input files.")
    check_image(args.source)
    size = check_image(args.clean)
    for path in paths.values():
        if check_image(path, template=True) != size:
            raise ValueError(f"{path.name}: dimensions differ from the unmarked rendering.")

    original, clean = trace.read(args.source), trace.read(args.clean)
    base_gray = trace.gray(original)
    basis = trace.band(original, "seal")
    region = np.zeros((trace.N, trace.N), np.uint8)
    cv.fillPoly(region, [np.int32(trace.DEFAULT)], 1)
    region = region.astype(bool)
    patterns = {key: trace.band(trace.read(path) - clean, "seal") for key, path in paths.items()}
    signs = np.random.default_rng(trace.SEED).choice([-1., 1.], size=(4095, 256))
    report = dict(protocol_sha256=trace.sha(PROTOCOL), script_sha256=trace.sha(Path(__file__)),
                  trace_sha256=trace.sha(Path(trace.__file__)), opencv=cv.__version__,
                  numpy=np.__version__, pillow=pillow_version, polygon=trace.DEFAULT,
                  thresholds_strictly_greater_than=THRESHOLDS,
                  reference_sha256={"source": trace.sha(args.source), "clean": trace.sha(args.clean)},
                  template_sha256={k: trace.sha(p) for k, p in paths.items()}, files=[])
    for path in args.candidates:
        row = identify_candidate(path, original, base_gray, basis, region, patterns, signs)
        report["files"].append(row)
    data = json.dumps(report, indent=2, allow_nan=False) + "\n"
    args.out.parent.mkdir(parents=True, exist_ok=True)
    # Private report permissions. Replace the exact requested path only after successful scoring.
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=args.out.parent,
                                     delete=False) as tmp:
        pending = Path(tmp.name)
        try:
            tmp.write(data)
            tmp.close()
            pending.replace(args.out)
        finally:
            pending.unlink(missing_ok=True)
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, required=True, help="Original image for registration")
    parser.add_argument("--clean", type=Path, required=True, help="Unmarked rendering matching the templates")
    parser.add_argument("--templates", type=Path, required=True, help="Directory containing t00.png through t15.png")
    parser.add_argument("--out", type=Path, required=True, help="Local output report (.json)")
    parser.add_argument("candidates", type=Path, nargs="+")
    try:
        report = run(parser.parse_args())
    except (ValueError, OSError, cv.error) as error:
        parser.error(str(error))
    print(f"Scored {len(report['files'])} candidate(s). See the local JSON report.")


if __name__ == "__main__":
    main()
