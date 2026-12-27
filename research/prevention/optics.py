"""Experimental, bounded local contrast shaping for four synthetic product photographs."""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import math
from pathlib import Path

import cv2 as cv
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
# Ellipse (cx, cy, rx, ry) in each original 1024 x 1024 source. No learned localization.
REGIONS = {
    "radio": (347, 567, 143, 143),        # four-point star
    "case": (510, 523, 112, 106),         # flying bird
    "trainer": (603, 528, 232, 87),       # stitched wave pair
    "espresso": (514, 262, 99, 97),       # gauge needle and graduations
}
MAX_CHANNEL = 5
MAX_DE76 = 2.4
LUMA = np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)


def blur(x, sigma):
    return cv.GaussianBlur(x, (0, 0), sigma, borderType=cv.BORDER_REFLECT_101)


def radius(shape, ellipse):
    cx, cy, rx, ry = ellipse
    y, x = np.indices(shape[:2], dtype=np.float32)
    return np.hypot((x - cx) / rx, (y - cy) / ry)


def lab(rgb):
    return cv.cvtColor(rgb.astype(np.float32) / 255, cv.COLOR_RGB2LAB)


def color_dist(src, dst):
    return np.linalg.norm(lab(dst) - lab(src), axis=-1)


def candidate_field(rgb, ellipse):
    """Redistribute contrast only where features occupy the chosen local bands."""
    y = rgb.astype(np.float32) @ LUMA
    fine = blur(y, .85)
    mid = blur(y, 3.0)
    broad = blur(y, 8.0)
    gy, gx = np.gradient(fine)
    xx, yy, xy = blur(gx * gx, 2.5), blur(gy * gy, 2.5), blur(gx * gy, 2.5)
    energy = xx + yy
    coherence = (np.hypot(xx - yy, 2 * xy) / (energy + 1e-6)).clip(0, 1)
    strength = np.sqrt(energy / (energy + 12.0))
    taper = ((1 - radius(rgb.shape, ellipse)) / .25).clip(0, 1)
    taper = taper * taper * (3 - 2 * taper)
    # Opposite polarity on the two sides of an edge. Avoid a one-sided lightening
    # or darkening of a broad feature by subtracting a local average.
    bands = (fine - mid) + .66 * (mid - broad)
    texture = -(np.tanh(bands / 6.0)) * strength * (.62 + .38 * coherence)
    texture -= .75 * blur(texture, 6)
    return np.rint(MAX_CHANNEL * taper * texture.clip(-1, 1)).astype(np.int16)


def protect(rgb, ellipse):
    """Use symmetric limits so a sign control has the same power and colour bound."""
    if rgb.dtype != np.uint8 or rgb.ndim != 3 or rgb.shape[2] != 3:
        raise ValueError("An 8-bit RGB array is required.")
    cx, cy, rx, ry = ellipse
    if rx <= 0 or ry <= 0:
        raise ValueError("The region must have positive radii.")
    h, w = rgb.shape[:2]
    region = np.s_[max(0, cy - ry - 40):min(h, cy + ry + 41),
                   max(0, cx - rx - 40):min(w, cx + rx + 41)]
    crop = rgb[region]
    if not crop.size or not (0 <= cx < w and 0 <= cy < h):
        raise ValueError("The region centre must be in the photograph.")
    relative = (cx - region[1].start, cy - region[0].start, rx, ry)
    field = candidate_field(crop, relative)
    room = np.minimum(crop.min(axis=2), 255 - crop.max(axis=2)).astype(np.int16)
    field = np.clip(field, -room, room)
    base = lab(crop)
    for _ in range(MAX_CHANNEL):
        bad = np.zeros(field.shape, dtype=bool)
        for sign in (-1, 1):
            shifted = (crop + sign * field[..., None]).astype(np.uint8)
            bad |= np.linalg.norm(lab(shifted) - base, axis=2) > MAX_DE76
        if not bad.any():
            break
        field[bad] -= np.sign(field[bad])
    delta = np.zeros((h, w), np.int16)
    delta[region] = field
    return (rgb + delta[..., None]).astype(np.uint8), delta


def placebo(rgb, delta, seed=271226):
    """One sign per 8-pixel square, preserving the per-pixel amplitude."""
    h, w = delta.shape
    signs = np.random.default_rng(seed).choice([-1, 1], size=((h+7)//8, (w+7)//8))
    field = signs.repeat(8, axis=0).repeat(8, axis=1)[:h, :w] * delta
    return (rgb + field[..., None]).astype(np.uint8)


def resize(x, side):
    return cv.resize(x, (side, side), interpolation=cv.INTER_AREA)


def jpeg(x):
    buffer = io.BytesIO()
    Image.fromarray(x).save(buffer, "JPEG", quality=71)
    buffer.seek(0)
    with Image.open(buffer) as decoded:
        return np.array(decoded.convert("RGB"))


def detail_rms(x, ellipse):
    # Independent readout: spatial derivatives after slight optical smoothing.
    scale = x.shape[0] / 1024
    local = radius(x.shape, tuple(t * scale for t in ellipse)) <= .85
    mono = blur(x.astype(np.float32) @ LUMA, .95)
    gy, gx = np.gradient(mono)
    return float(np.sqrt(np.mean((gx * gx + gy * gy)[local])))


def audit(rgb, dst, delta, ellipse):
    control = placebo(rgb, delta)
    inside = radius(rgb.shape, ellipse) < 1
    change = dst.astype(np.float32) - rgb
    de = color_dist(rgb, dst)
    if np.any(change[~inside]) or de.max() > MAX_DE76 or np.abs(change).max() > MAX_CHANNEL:
        raise ValueError("Outside declared local limits.")
    if not np.array_equal(np.abs(change), np.abs(control.astype(np.int16) - rgb)):
        raise ValueError("Control energy does not match.")
    def psnr(d):
        rmse = float(np.sqrt(np.mean(d ** 2)))
        return 20 * math.log10(255 / rmse) if rmse else None
    tests = {
        "full": lambda x: x,
        "area_640": lambda x: resize(x, 640),
        "area_640_jpeg71": lambda x: jpeg(resize(x, 640)),
        "area_320": lambda x: resize(x, 320),
    }
    energies = {}
    for key, transform in tests.items():
        a, b, c = [detail_rms(transform(x), ellipse) for x in (rgb, dst, control)]
        energies[key] = dict(clean=a, optics=b, control=c,
                             percent_drop=100 * (1 - b / a) if a else None,
                             control_percent_drop=100 * (1 - c / a) if a else None)
    return dict(ellipse=ellipse, pixel_count=int(inside.sum()), changed_pixels=int((delta != 0).sum()),
                max_channel_change=int(np.abs(change).max()), max_de76=float(de.max()),
                mean_de76_in_ellipse=float(de[inside].mean()), psnr_whole=psnr(change),
                psnr_ellipse=psnr(change[inside]), detail_gradient_rms=energies)


def build(out):
    cv.setNumThreads(1)
    paths = {name: out / f"{name}.png" for name in REGIONS}
    summary = out / "optics.json"
    if any(p.exists() for p in [summary, *paths.values()]):
        raise FileExistsError("Choose a fresh output directory to avoid replacing an existing experiment.")
    out.mkdir(exist_ok=True, parents=True)
    records = {}
    for name, ellipse in REGIONS.items():
        source = ROOT / "assets" / f"{name}.png"
        with Image.open(source) as im:
            if im.mode != "RGB" or im.size != (1024, 1024):
                raise ValueError("Expected the original RGB study asset.")
            rgb = np.array(im)
        dst, delta = protect(rgb, ellipse)
        row = audit(rgb, dst, delta, ellipse)
        with paths[name].open("xb") as f:
            Image.fromarray(dst).save(f, "PNG")
        row["source_sha256"] = hashlib.sha256(source.read_bytes()).hexdigest()
        row["output_sha256"] = hashlib.sha256(paths[name].read_bytes()).hexdigest()
        records[name] = row
        print(name, "ready", flush=True)
    with summary.open("x") as f:
        json.dump({"method":"optics-v1", "opencv":cv.__version__, "numpy":np.__version__,
                   "results":records}, f, indent=2, allow_nan=False)
        f.write("\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    build(parser.parse_args().out)
