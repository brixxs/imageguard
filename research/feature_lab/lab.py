"""Generate and validate a bounded, image-specific texture signal in a local lab."""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import math
from pathlib import Path
import random
import time

import numpy as np
from PIL import Image, __version__ as pillow_version
import torch
import torch.nn.functional as F
import torchvision
from torchvision.models import (
    SqueezeNet1_1_Weights,
    MobileNet_V3_Small_Weights,
    mobilenet_v3_small,
    squeezenet1_1,
)


def rgb(path: Path) -> torch.Tensor:
    with Image.open(path) as im:
        if im.width != im.height or not 224 <= im.width <= 2048:
            raise ValueError("Expected a square image with side length 224–2048.")
        if im.mode != "RGB" and not (im.mode == "RGBA" and im.getextrema()[3] == (255, 255)):
            raise ValueError("Supply an opaque RGB or RGBA image.")
        if im.getexif().get(274, 1) != 1:
            raise ValueError("Bake EXIF orientation into the RGB pixels first.")
        return tensor(np.array(im.convert("RGB")))


def tensor(arr: np.ndarray) -> torch.Tensor:
    return torch.from_numpy(arr).permute(2, 0, 1).unsqueeze(0).float()


def array(x: torch.Tensor, dtype=np.uint8) -> np.ndarray:
    return x[0].detach().round().permute(1, 2, 0).contiguous().numpy().astype(dtype)


def resize(x, n):
    return F.interpolate(x, size=(n, n), mode="bilinear", align_corners=False, antialias=True)


def bound(x, cap):
    # Local luminance variation allows more change near detail than in broad, flat areas.
    gray = (x * x.new_tensor([0.2126, 0.7152, 0.0722]).view(1, 3, 1, 1)).sum(1, keepdim=True)
    lo = resize(gray, min(320, x.shape[-1]))
    def mean(z):
        return F.avg_pool2d(z, 9, stride=1, padding=4, count_include_pad=False)
    sigma = (mean(lo.square()) - mean(lo).square()).clamp_min(0).sqrt()
    budget = cap * (0.20 + 0.80 * (sigma / 24).clamp(max=1))
    # Symmetric bounds keep the spatial sign control exactly energy-matched, even at extremes.
    return torch.minimum(resize(budget, x.shape[-1]).round(), torch.minimum(x, 255 - x))


def embedding(model, x):
    mean = x.new_tensor([0.485, 0.456, 0.406]).view(1, 3, 1, 1)
    std = x.new_tensor([0.229, 0.224, 0.225]).view(1, 3, 1, 1)
    f = model((x / 255 - mean) / std)
    # Spatially pooled and quadrant features receive equal weight.
    return torch.cat([F.normalize(F.adaptive_avg_pool2d(f, s).flatten(1), dim=1)
                      for s in (1, 2)], dim=1) / math.sqrt(2)


def distance(model, batch):
    feats = embedding(model, batch)
    return 1 - (feats[1:] * feats[0:1]).sum(1)


def fit(x, cap, steps, seed, model):
    # One low-dimensional RGB field at image-relative spatial frequency, not per-pixel noise.
    side = x.shape[-1]
    fine = min(side, 256)
    rng = random.Random(seed)
    budget = bound(x, cap)
    # Resize once to make iterative runs practical on a CPU.
    base = resize(x, min(512, side))
    mask = resize(budget, base.shape[-1])
    z = torch.nn.Parameter(torch.randn(1, 3, fine, fine, generator=torch.Generator().manual_seed(seed)) * .2)
    optimizer = torch.optim.Adam([z], lr=.24)
    history = []
    for i in range(steps):
        optimizer.zero_grad(set_to_none=True)
        perturb = mask * resize(torch.tanh(z), base.shape[-1])
        paired = torch.cat((base, base + perturb), dim=0)
        views = []
        for n in (192, 224):
            # Paired transform. Neither the unprotected nor the protected crop gets privileged alignment.
            trim = rng.randrange(0, max(1, int(base.shape[-1] * .10)))
            width = base.shape[-1] - trim
            top, left = rng.randint(0, trim), rng.randint(0, trim)
            cut = paired[..., top:top+width, left:left+width]
            views.append(distance(model, resize(cut, n))[0])
        score = torch.stack(views).mean()
        (-score).backward()
        optimizer.step()
        if not math.isfinite(score.item()):
            raise FloatingPointError("Nonfinite descriptor shift.")
        history.append(round(score.item(), 7))
    with torch.no_grad():
        signal = (budget * resize(torch.tanh(z), side)).round().clamp(-budget, budget)
    return signal, history


def matched_control(signal, seed):
    # Shared random signs across RGB in small blocks preserve local colour covariance and power.
    n = signal.shape[-1]
    signs = torch.randint(0, 2, (1, 1, 64, 64), generator=torch.Generator().manual_seed(seed + 1))
    return signal * F.interpolate(signs.float() * 2 - 1, (n, n), mode="nearest")


def jpeg(x):
    out = []
    for image in x:
        buffer = io.BytesIO()
        Image.fromarray(array(image.unsqueeze(0))).save(buffer, format="JPEG", quality=78)
        buffer.seek(0)
        with Image.open(buffer) as decoded:
            out.append(tensor(np.array(decoded)))
    return torch.cat(out)


@torch.no_grad()
def audit(x, delta, control, models):
    batch = torch.cat((x, x + delta, x + control))
    w = x.shape[-1]
    views = {
        "full_224": lambda t: resize(t, 224),
        "resize_411_217": lambda t: resize(resize(t, 411).round(), 217),
        "offset_crop_83pct_211": lambda t: resize(t[..., w*5//100:w*88//100, w*11//100:w*94//100], 211),
        "jpeg78_385_224": lambda t: resize(jpeg(resize(t, 385).round()), 224),
    }
    rows = []
    for name, transform in views.items():
        rendered = transform(batch)
        for key, model in models.items():
            ds = distance(model, rendered)
            rows.append(dict(model=key, view=name, signal=round(ds[0].item(), 7),
                             control=round(ds[1].item(), 7)))
    return rows


def digest(b):
    return hashlib.sha256(b).hexdigest()


def generate(args):
    torch.set_num_threads(4)
    torch.manual_seed(args.seed)
    x = rgb(args.input)
    fitnet = squeezenet1_1(weights=SqueezeNet1_1_Weights.IMAGENET1K_V1).features.eval().requires_grad_(False)
    started = time.monotonic()
    signal, history = fit(x, args.cap, args.steps, args.seed, fitnet)
    fitted = time.monotonic() - started
    control = matched_control(signal, args.seed)
    if not torch.equal(control.abs(), signal.abs()) or not torch.all(signal.abs() <= bound(x, args.cap)):
        raise ValueError("Integrity check failed.")
    data = {"rgb": array(signal, np.int8).tobytes(), "control.rgb": array(control, np.int8).tobytes()}
    args.out.parent.mkdir(parents=True, exist_ok=True)
    for ext, raw in data.items():
        Path(f"{args.out}.{ext}").write_bytes(raw)
    print(f"Saved signed RGB signals at {args.out} after {fitted:.2f}s of fitting.", flush=True)
    # The second network is never fed to the optimizer.
    independent = mobilenet_v3_small(weights=MobileNet_V3_Small_Weights.IMAGENET1K_V1).features.eval().requires_grad_(False)
    rows = audit(x, signal, control, {"squeezenet1_1": fitnet, "mobilenet_v3_small": independent})
    rms = signal.square().mean().sqrt().item()
    meta = {
        "version": 1, "width": x.shape[-1], "height": x.shape[-2],
        "format": "int8 RGB, top-left row-major, add to decoded 8-bit RGB before rendering",
        "source_file_sha256": digest(args.input.read_bytes()),
        "decoded_rgb_sha256": digest(array(x).tobytes()),
        "sha256": {k: digest(raw) for k, raw in data.items()},
        "seed": args.seed, "steps": args.steps, "cap": args.cap,
        "max_change": signal.abs().max().item(), "rms_change": rms,
        "psnr_db": 20 * math.log10(255 / rms) if rms else None,
        "fit_seconds": round(fitted, 3), "training_distances": history,
        "cpu_threads": torch.get_num_threads(),
        "torch": torch.__version__, "torchvision": torchvision.__version__,
        "numpy": np.__version__, "pillow": pillow_version,
        "training_model": "squeezenet1_1", "holdout_model": "mobilenet_v3_small",
        "weights": "IMAGENET1K_V1", "metric": "1 - cosine similarity to equally transformed clean image",
        "audit": rows,
    }
    Path(f"{args.out}.json").write_text(json.dumps(meta, indent=2, allow_nan=False) + "\n")
    print(json.dumps({k: meta[k] for k in ("max_change", "psnr_db", "audit")}, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("--out", type=Path, required=True, help="Output stem, excluding extensions")
    parser.add_argument("--steps", type=int, default=32, choices=range(1, 101), metavar="1..100")
    parser.add_argument("--cap", type=int, default=9, choices=range(1, 13), metavar="1..12")
    parser.add_argument("--seed", type=int, default=271226)
    generate(parser.parse_args())
