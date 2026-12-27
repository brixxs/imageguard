"""Measure registered clean and modified 640 px sRGB screenshots. See VISIBILITY.md."""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import math
from pathlib import Path
import re
import sys

import cv2 as cv
import numpy as np
from PIL import Image, __version__ as pillow_version

OBJECTS = ("radio", "case", "espresso", "trainer")
SIDE = 640
PATCH = 48
# Linear-light sRGB to XYZ with the sRGB D65 white (CSS Color 4, section 11.3).
MATRIX = np.array([
    [506752 / 1228815, 87881 / 245763, 12673 / 70218],
    [87098 / 409605, 175762 / 245763, 12673 / 175545],
    [7918 / 409605, 87881 / 737289, 1001167 / 1053270],
])
WHITE = MATRIX.sum(axis=1)
CODES = np.arange(256, dtype=np.float64) / 255
LINEAR = np.where(CODES <= 0.04045, CODES / 12.92, ((CODES + 0.055) / 1.055) ** 2.4)


def read_png(path):
    if path.stat().st_size > 16 * 1024**2:
        raise ValueError(f"{path.name} exceeds 16 MiB")
    data = path.read_bytes()
    with Image.open(io.BytesIO(data)) as im:
        if (im.format != "PNG" or im.size != (SIDE, SIDE) or im.mode not in ("RGB", "RGBA")
                or data[24] != 8 or getattr(im, "is_animated", False)):
            raise ValueError(f"{path.name} must be a static 640 x 640 RGB or RGBA 8-bit PNG")
        if (im.info.get("icc_profile") or abs(im.info.get("gamma", 0.45455) - 0.45455) > 0.0001
                or not np.allclose(im.info.get("chromaticity", (0.3127, 0.329, 0.64, 0.33, 0.3, 0.6, 0.15, 0.06)),
                                   (0.3127, 0.329, 0.64, 0.33, 0.3, 0.6, 0.15, 0.06), atol=0.0001)):
            raise ValueError(f"{path.name} must be an sRGB screenshot without an embedded ICC profile")
        if (im.getexif().get(274, 1) != 1 or "transparency" in im.info
                or (im.mode == "RGBA" and im.getextrema()[3] != (255, 255))):
            raise ValueError(f"{path.name} must be upright and opaque")
        return np.asarray(im.convert("RGB")), hashlib.sha256(data).hexdigest()


def rgb_to_lab(rgb):
    """8-bit sRGB to CIELAB with its native D65 white, no D50 adaptation."""
    relative = (LINEAR[rgb] @ MATRIX.T) / WHITE
    delta = 6 / 29
    f = np.where(relative > delta**3, np.cbrt(relative), relative / (3*delta**2) + 4/29)
    x, y, z = np.moveaxis(f, -1, 0)
    return np.stack((116*y - 16, 500*(x-y), 200*(y-z)), axis=-1)


def ciede2000(reference, sample):
    """Vectorized CIEDE2000 for (..., 3) Lab pairs, all parametric factors 1."""
    l1, a1, b1 = np.moveaxis(np.asarray(reference, dtype=np.float64), -1, 0)
    l2, a2, b2 = np.moveaxis(np.asarray(sample, dtype=np.float64), -1, 0)

    def chroma_factor(c):
        return np.sqrt(c**7 / (c**7 + 25**7))

    def cos_deg(angle):
        return np.cos(np.deg2rad(angle))

    def adjusted(a, b, gain):
        u = a * gain
        c = np.hypot(u, b)
        h = np.where(c == 0, 0, np.rad2deg(np.arctan2(b, u)) % 360)
        return c, h

    avg_c = (np.hypot(a1, b1) + np.hypot(a2, b2)) / 2
    gain = 1 + 0.5 * (1 - chroma_factor(avg_c))
    c1, h1 = adjusted(a1, b1, gain)
    c2, h2 = adjusted(a2, b2, gain)
    neutral = (c1 == 0) | (c2 == 0)
    dh = h2 - h1
    # Round-off in atan2 must not switch the branch for exactly opposite hues.
    wrap = np.abs(dh) > 180 + 1e-12
    dh = np.where(neutral, 0, np.where(wrap, dh - 360*np.sign(dh), dh))
    hsum = h1 + h2
    mean_h = np.where(neutral, hsum, (hsum + np.where(wrap, np.where(hsum < 360, 360, -360), 0)) / 2)
    mean_c = (c1 + c2) / 2
    mean_l = (l1 + l2) / 2

    t = (1 - 0.17*cos_deg(mean_h - 30) + 0.24*cos_deg(2*mean_h)
         + 0.32*cos_deg(3*mean_h + 6) - 0.20*cos_deg(4*mean_h - 63))
    dtheta = 30 * np.exp(-((mean_h - 275) / 25)**2)
    rt = -2 * chroma_factor(mean_c) * np.sin(np.deg2rad(2*dtheta))
    q = (mean_l - 50)**2
    dl = (l2 - l1) / (1 + 0.015*q / np.sqrt(20 + q))
    dc = (c2 - c1) / (1 + 0.045*mean_c)
    dH = 2*np.sqrt(c1*c2)*np.sin(np.deg2rad(dh/2)) / (1 + 0.015*mean_c*t)
    return np.sqrt(np.maximum(0, dl**2 + dc**2 + dH**2 + rt*dc*dH))


def ssim(reference, sample):
    """Single-scale SSIM over complete 11 x 11 windows on encoded luma."""
    def blur(a):
        return cv.GaussianBlur(a, (11, 11), 1.5)[5:-5, 5:-5]

    if np.array_equal(reference, sample):
        return 1.0
    x = reference @ np.array([0.299, 0.587, 0.114])
    y = sample @ np.array([0.299, 0.587, 0.114])
    mx, my = blur(x), blur(y)
    vx = np.maximum(0, blur(x*x) - mx*mx)
    vy = np.maximum(0, blur(y*y) - my*my)
    cov = blur(x*y) - mx*my
    c1, c2 = (0.01 * 255)**2, (0.03 * 255)**2
    similarity = ((2*mx*my + c1) * (2*cov + c2)) / ((mx*mx + my*my + c1) * (vx + vy + c2))
    return float(similarity.mean())


def most_changed(de):
    """Exhaustive search by mean Delta E, including the bottom and right edges."""
    integral = cv.integral(de, sdepth=cv.CV_64F)
    means = (integral[PATCH:, PATCH:] - integral[PATCH:, :-PATCH]
             - integral[:-PATCH, PATCH:] + integral[:-PATCH, :-PATCH]) / PATCH**2
    # Row-major tie break, allowing for cancellation in the summed-area table.
    i = np.argmax(means >= means.max() - 1e-10)
    y, x = divmod(int(i), means.shape[1])
    return x, y


def metrics(reference, sample, de):
    p95, p99 = np.percentile(de, [95, 99], method="linear")
    mse = float(np.mean((reference.astype(np.float64) - sample)**2))
    return {
        "de00_mean": float(de.mean()), "de00_p95": float(p95), "de00_p99": float(p99),
        "pct_gt_1": float(100 * np.mean(de > 1)), "pct_gt_2": float(100 * np.mean(de > 2)),
        "rgb_mse": mse, "psnr_db": 10*math.log10(255**2 / mse) if mse else None,
        "ssim": ssim(reference, sample)
    }


def compare(reference, sample):
    de = ciede2000(rgb_to_lab(reference), rgb_to_lab(sample))
    x, y = most_changed(de)
    window = np.s_[y:y+PATCH, x:x+PATCH]
    return {
        "global": metrics(reference, sample, de),
        "patch": {"x": x, "y": y, "size": PATCH, **metrics(reference[window], sample[window], de[window])}
    }


def run(directory, objects, variants):
    if (len(set(variants)) != len(variants) or len(set(objects)) != len(objects)
            or any(v == "clean" or not re.fullmatch(r"[a-z0-9][a-z0-9_-]*", v) for v in variants)):
        raise ValueError("Supply unique objects and distinct lowercase variant names other than clean")
    rows = []
    for obj in objects:
        original = directory / f"{obj}-clean.png"
        reference, clean_hash = read_png(original)
        for variant in variants:
            path = directory / f"{obj}-{variant}.png"
            candidate, candidate_hash = read_png(path)
            rows.append({"object": obj, "variant": variant, "clean": original.name, "candidate": path.name,
                         "clean_sha256": clean_hash, "candidate_sha256": candidate_hash,
                         **compare(reference, candidate)})
    return {
        "method": "sRGB D65 CIEDE2000, RGB PSNR, single-scale luma SSIM",
        "dimensions": [SIDE, SIDE], "patch_rule": "maximum mean CIEDE2000 in 48 x 48 pixels",
        "script_sha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
        "versions": {"numpy": np.__version__, "opencv": cv.__version__, "pillow": pillow_version},
        "rows": rows
    }


def self_test(test_data=None):
    # Sharma, Wu & Dalal (2005), Table 1, cases 1, 7, 10, 11, 14 and 15.
    # Includes zero chroma and both sides of the hue-wrap discontinuity.
    data = np.array([
        [50, 2.6772, -79.7751, 50, 0, -82.7485, 2.0425],
        [50, 0, 0, 50, -1, 2, 2.3669],
        [50, 2.49, -.001, 50, -2.49, .001, 7.1792],
        [50, 2.49, -.001, 50, -2.49, .0011, 7.2195],
        [50, -.001, 2.49, 50, .001, -2.49, 4.8045],
        [50, -.001, 2.49, 50, .0011, -2.49, 4.7461],
    ]) if test_data is None else np.loadtxt(test_data)
    if test_data is not None and data.shape != (34, 7):
        raise ValueError("Expected the 34 x 7 Sharma, Wu & Dalal test table")
    first, second = data[:, :3], data[:, 3:6]
    observed = ciede2000(first, second)
    np.testing.assert_allclose(observed, data[:, 6], rtol=0, atol=0.00005001)
    np.testing.assert_allclose(ciede2000(second, first), observed, rtol=0, atol=1e-12)
    np.testing.assert_allclose(ciede2000(first, first), 0, rtol=0, atol=1e-12)

    black = np.zeros((64, 64, 3), dtype=np.uint8)
    np.testing.assert_allclose(rgb_to_lab(np.array([[0, 0, 0], [255, 255, 255], [255, 0, 0]], dtype=np.uint8)),
                               [[0, 0, 0], [100, 0, 0], [53.23712, 80.09011, 67.20326]], atol=1e-5, rtol=0)
    identical = compare(black, black)
    np.testing.assert_equal(identical["global"]["psnr_db"], None)
    np.testing.assert_equal(identical["global"]["ssim"], 1.0)
    np.testing.assert_equal((identical["patch"]["x"], identical["patch"]["y"]), (0, 0))
    one = compare(black, black + 1)["global"]
    np.testing.assert_allclose(one["psnr_db"], 48.13080361, atol=1e-8, rtol=0)
    np.testing.assert_allclose(one["ssim"], 6.5025 / 7.5025, atol=1e-12, rtol=0)
    changed = black.copy()
    changed[-PATCH:, -PATCH:] = 255
    patch = compare(black, changed)["patch"]
    np.testing.assert_equal((patch["x"], patch["y"]), (16, 16))
    np.testing.assert_allclose([patch["de00_mean"], patch["de00_p99"], patch["psnr_db"]], [100, 100, 0])
    diffs = np.tile(np.array([0., 1., 2., 3.]), (64, 16))
    stats = metrics(black, black, diffs)
    np.testing.assert_equal([stats["pct_gt_1"], stats["pct_gt_2"]], [50, 25])
    print(f"PASS: {len(data)} CIEDE2000 pairs (max absolute error {np.max(abs(observed-data[:, 6])):.8f}), "
          "Lab conversion, thresholds, PSNR, SSIM and patch selection")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", nargs="?", type=Path, help="PNG screenshot directory")
    parser.add_argument("--variants", nargs="+", default=["guard"], help="Suffixes without hyphens, e.g. guard optics control")
    parser.add_argument("--objects", nargs="+", choices=OBJECTS, default=OBJECTS)
    parser.add_argument("--out", type=Path, help="New .json report, defaults to stdout")
    parser.add_argument("--self-test", action="store_true", help="Run validation without using screenshots")
    parser.add_argument("--test-data", type=Path, help="Optional 34-row ciede2000testdata.txt for --self-test")
    args = parser.parse_args()
    cv.setNumThreads(1)
    try:
        if args.self_test:
            if args.directory or args.out:
                parser.error("Use --self-test without an image directory or report path")
            self_test(args.test_data)
            return
        if not args.directory or args.test_data:
            parser.error("Supply a screenshot directory or use --self-test")
        if args.out and (args.out.suffix.lower() != ".json" or args.out.exists()):
            parser.error("Choose a new .json file for the report")
        result = run(args.directory, args.objects, args.variants)
        text = json.dumps(result, indent=2, allow_nan=False) + "\n"
        if args.out:
            args.out.parent.mkdir(parents=True, exist_ok=True)
            with args.out.open("x", encoding="utf-8") as file:
                file.write(text)
            print(f"Measured {len(result['rows'])} screenshot pairs. Report saved to {args.out.name}.")
        else:
            sys.stdout.write(text)
    except (ValueError, OSError, cv.error) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
