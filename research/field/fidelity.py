"""Measure registered product interiors against four fixed clean references, offline."""
from __future__ import annotations

import argparse
import hashlib
import io
import json
from pathlib import Path

import cv2 as cv
import numpy as np
from PIL import Image, ImageOps, __version__ as pillow_version

ROOT = Path(__file__).resolve().parents[2]
N = 1024
SEED = 271226
TOLERANCE = 3
# Source coordinates only. These deliberately exclude handles, gaps and shadows.
POLYGONS = {
    "radio": [(79, 535), (113, 438), (173, 362), (251, 305), (330, 263),
              (770, 246), (854, 297), (916, 360), (938, 426), (925, 615),
              (895, 735), (841, 803), (778, 837), (235, 840), (167, 797),
              (105, 727), (78, 643)],
    "case": [(60, 275), (85, 214), (160, 177), (866, 177), (941, 211),
             (964, 275), (964, 830), (933, 900), (868, 936), (158, 936),
             (86, 901), (60, 830)],
    "trainer": [(47, 636), (65, 593), (110, 572), (247, 536), (300, 503),
                (399, 442), (485, 382), (615, 285), (661, 338), (669, 394),
                (726, 434), (802, 452), (876, 430), (928, 375), (953, 492),
                (967, 596), (970, 706), (929, 724), (253, 726), (130, 715),
                (66, 684)],
    "espresso": [(60, 255), (90, 187), (147, 147), (878, 147), (936, 184),
                 (964, 247), (929, 745), (959, 836), (949, 887), (891, 918),
                 (125, 918), (78, 894), (61, 833), (92, 750)],
}
LIMITS = dict(min_inliers=12, min_inlier_fraction=0.25, min_hull_fraction=0.10,
              min_scale=0.35, max_scale=2.0, min_coverage=0.95)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read_image(path):
    if path.stat().st_size > 64 * 1024**2:
        raise ValueError("File exceeds 64 MiB")
    data = path.read_bytes()
    with Image.open(io.BytesIO(data), formats=["JPEG", "PNG", "WEBP"]) as im:
        if im.width * im.height > 32_000_000 or min(im.size) < 128:
            raise ValueError("Expected 128 pixels per side or larger, up to 32 MP")
        if im.mode not in ("L", "RGB", "RGBA") or getattr(im, "is_animated", False) or "transparency" in im.info:
            raise ValueError("Expected one opaque RGB or grayscale image")
        if im.mode == "RGBA" and im.getextrema()[3] != (255, 255):
            raise ValueError("Transparent image")
        rgb = np.asarray(ImageOps.exif_transpose(im).convert("RGB"))
    return rgb, digest(data)


def normalize(rgb):
    scale = N / max(rgb.shape[:2])
    if scale == 1:
        return rgb
    return cv.resize(rgb, None, fx=scale, fy=scale,
                     interpolation=cv.INTER_AREA if scale < 1 else cv.INTER_LINEAR)


def mask_for(name):
    mask = np.zeros((N, N), np.uint8)
    cv.fillPoly(mask, [np.int32(POLYGONS[name])], 1)
    return mask.astype(bool)


def gray(rgb):
    return cv.cvtColor(rgb, cv.COLOR_RGB2GRAY)


def features(rgb, region=None):
    sift = cv.SIFT_create(nfeatures=3200, contrastThreshold=0.02)
    mask = None if region is None else region.astype(np.uint8) * 255
    keypoints, descriptors = sift.detectAndCompute(gray(rgb), mask)
    return np.float32([k.pt for k in keypoints]), descriptors


def correspondences(reference, candidate):
    """Reciprocal Lowe-ratio matches, one per rounded location in each image."""
    left, a = reference
    right, b = candidate
    if a is None or b is None or min(len(a), len(b)) < 2:
        return []
    matcher = cv.BFMatcher(cv.NORM_L2)

    def reliable(q, t):
        return {one.queryIdx: one.trainIdx for one, two in matcher.knnMatch(q, t, k=2)
                if one.distance < 0.78 * two.distance}

    reverse = reliable(b, a)
    used_left, used_right, pairs = set(), set(), []
    for i, j in reliable(a, b).items():
        if reverse.get(j) != i:
            continue
        x, y = tuple(np.rint(left[i])), tuple(np.rint(right[j]))
        if x not in used_left and y not in used_right:
            pairs.append((left[i], right[j]))
            used_left.add(x)
            used_right.add(y)
    return pairs


def warp(array, matrix):
    return cv.warpAffine(array, matrix, (N, N), flags=cv.INTER_LINEAR | cv.WARP_INVERSE_MAP)


def register(region, reference, candidate, shape):
    pairs = correspondences(reference, candidate)
    info = dict(matches=len(pairs), reasons=[])
    if len(pairs) < LIMITS["min_inliers"]:
        info["reasons"].append("insufficient_matches")
        return info, None, None
    src, dst = np.float32(pairs).transpose(1, 0, 2).copy()
    cv.setRNGSeed(SEED)
    matrix, flags = cv.estimateAffinePartial2D(src, dst, method=cv.RANSAC,
                                               ransacReprojThreshold=5, maxIters=4000,
                                               confidence=0.999, refineIters=10)
    if matrix is None or not np.isfinite(matrix).all():
        info["reasons"].append("no_transform")
        return info, None, None
    scale = float(np.linalg.norm(matrix[0, :2]))
    residual = np.linalg.norm(src @ matrix[:, :2].T + matrix[:, 2] - dst, axis=1)
    keep = flags.ravel().astype(bool) & (residual <= 5)
    count = int(keep.sum())
    hull = np.zeros_like(region, dtype=np.uint8)
    if count >= 3:
        cv.fillConvexPoly(hull, np.rint(cv.convexHull(src[keep])).astype(np.int32), 1)
    area = np.count_nonzero(hull[region])
    # Stay away from interpolated borders when calculating gradients and colour.
    canvas = np.zeros(shape[:2], np.uint8)
    canvas[2:-2, 2:-2] = 255
    overlap = cv.erode(warp(canvas, matrix), np.ones((9, 9), np.uint8)) == 255
    valid = region & overlap
    info.update(inliers=count, inlier_fraction=count / len(pairs),
                hull_fraction=float(area / region.sum()), scale=scale,
                coverage=float(valid.sum() / region.sum()), affine=matrix.tolist(),
                median_error_px=float(np.median(residual[keep])) if count else None)
    for rule, value in LIMITS.items():
        direction, key = rule.split("_", 1)
        if (direction == "min" and info[key] < value) or (direction == "max" and info[key] > value):
            info["reasons"].append(rule)
    return info, matrix, valid


def nearby(edges):
    return cv.distanceTransform((~edges).astype(np.uint8), cv.DIST_L2,
                                cv.DIST_MASK_PRECISE) <= TOLERANCE


def texture_scores(a, b, valid):
    def tiles(x):
        return x.reshape(32, 32, 32, 32).transpose(0, 2, 1, 3).reshape(-1, 1024)

    take = tiles(valid).all(axis=1)
    x, y = (tiles(frame)[take].astype(np.float64) for frame in (a, b))
    selected = x.std(axis=1) >= 8
    if not selected.any():
        return dict(tile_count=0, tile_ncc_median=None, tile_ncc_p10=None)
    x, y = (z[selected] - z[selected].mean(axis=1, keepdims=True) for z in (x, y))
    denom = np.linalg.norm(x, axis=1) * np.linalg.norm(y, axis=1)
    scores = (x * y).sum(axis=1) / np.maximum(denom, 1e-12)
    return dict(tile_count=len(scores), tile_ncc_median=float(np.median(scores)),
                tile_ncc_p10=float(np.percentile(scores, 10)))


def measure(clean, aligned, valid):
    a, b = gray(clean), gray(aligned)
    ea, eb = ((cv.Canny(cv.GaussianBlur(x, (7, 7), 1.2), 40, 100,
                        L2gradient=True) > 0) & valid for x in (a, b))
    recall = float(nearby(eb)[ea].mean()) if ea.any() else None
    precision = float(nearby(ea)[eb].mean()) if eb.any() else None
    f1 = 2 * precision * recall / (precision + recall) if precision and recall else 0.0

    def lab(im):
        return cv.cvtColor(im.astype(np.float32) / 255, cv.COLOR_RGB2Lab)[valid]

    delta = np.linalg.norm(lab(clean) - lab(aligned), axis=1)
    return dict(pixels=int(valid.sum()), reference_edges=int(ea.sum()), output_edges=int(eb.sum()),
                edge_recall=recall, edge_precision=precision, edge_f1=f1,
                delta_e76_median=float(np.median(delta)), delta_e76_p90=float(np.percentile(delta, 90)),
                **texture_scores(a, b, valid))


class Reference:
    def __init__(self, name):
        self.rgb, self.sha256 = read_image(ROOT / "assets" / f"{name}.png")
        if self.rgb.shape[:2] != (N, N):
            raise ValueError("Unexpected source size")
        self.region = mask_for(name)
        self.features = features(self.rgb, self.region)

    def evaluate(self, image):
        frame = normalize(image)
        info, matrix, valid = register(self.region, self.features, features(frame), frame.shape)
        if info["reasons"]:
            return dict(status="registration_failed", registration=info, metrics=None)
        return dict(status="ok", registration=info, metrics=measure(self.rgb, warp(frame, matrix), valid))


def evaluate_manifest(manifest):
    cv.setNumThreads(1)
    data = manifest.read_bytes()
    entries = json.loads(data)
    if not isinstance(entries, list) or not entries:
        raise ValueError("Expected a nonempty JSON array")
    ids, references, rows = set(), {}, []
    for item in entries:
        if not isinstance(item, dict) or type(item.get("id")) not in (str, int) or item["id"] == "":
            raise ValueError("Expected a string or integer id")
        if item["id"] in ids:
            raise ValueError("Duplicate id")
        ids.add(item["id"])
        name = item.get("object")
        if not isinstance(name, str) or name not in POLYGONS:
            raise ValueError("Unknown object")
        if not isinstance(item.get("output"), str) or not item["output"]:
            raise ValueError("Expected an output path")
        if name not in references:
            references[name] = Reference(name)
        row = dict(id=item["id"], object=name, output=item["output"])
        try:
            image, checksum = read_image(manifest.parent / item["output"])
        except (OSError, ValueError, Image.DecompressionBombError) as error:
            row.update(status="input_error", registration=None, metrics=None, error=str(error))
        else:
            row.update(sha256=checksum, size=[image.shape[1], image.shape[0]],
                       **references[name].evaluate(image))
        rows.append(row)
    counts = {key: sum(r["status"] == key for r in rows)
              for key in ("ok", "registration_failed", "input_error")}
    return dict(protocol="interior-v1", script_sha256=digest(Path(__file__).read_bytes()),
                manifest_sha256=digest(data), numpy=np.__version__, opencv=cv.__version__,
                pillow=pillow_version, references={k: v.sha256 for k, v in references.items()},
                limits=LIMITS, tolerance_px=TOLERANCE, counts=dict(total=len(rows), **counts), rows=rows)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    try:
        if args.out.suffix.lower() != ".json" or args.out.exists():
            raise ValueError("Choose a fresh .json output path")
        report = evaluate_manifest(args.manifest)
        payload = json.dumps(report, indent=2, allow_nan=False) + "\n"
        args.out.parent.mkdir(parents=True, exist_ok=True)
        with args.out.open("x", encoding="utf-8") as file:
            file.write(payload)
        print(json.dumps(report["counts"]))
    except (ValueError, OSError, cv.error) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
