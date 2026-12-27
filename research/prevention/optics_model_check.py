"""Optional local descriptor readout. The trusted model file must already exist."""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image
import torch
import torch.nn.functional as F
import torchvision

if __package__:
    from . import optics
else:
    import optics


CHECKSUM = "047dcff4addef86ea5bc2eff13c9614dc11f47ab1160d0a71a25e7db994f4e1f"


@torch.no_grad()
def measure(network, views, ellipse):
    x, y, rx, ry = ellipse
    # Each 640 px rendering supplies a central square around its chosen feature.
    half = int(round(1.05 * max(rx, ry) * 640 / 1024))
    x, y = round(x * 640 / 1024), round(y * 640 / 1024)
    crops = np.stack([image[y-half:y+half, x-half:x+half] for image in views])
    rgb = torch.from_numpy(crops).float().permute(0, 3, 1, 2) / 255
    rgb = F.interpolate(rgb, size=(224, 224), mode="bilinear", antialias=True, align_corners=False)
    mean = torch.tensor([.485, .456, .406])[None, :, None, None]
    std = torch.tensor([.229, .224, .225])[None, :, None, None]
    features = network((rgb - mean) / std)
    descriptor = F.normalize(features.mean((2, 3)), dim=1)
    distance = 1 - descriptor[0] @ descriptor[1:].T
    return dict(optics=float(distance[0]), control=float(distance[1]))


def check(weights, folder):
    if hashlib.sha256(weights.read_bytes()).hexdigest() != CHECKSUM:
        raise ValueError("This check requires the original TorchVision MobileNet V3 Small 047dcff4 checkpoint.")
    torch.set_num_threads(4)
    network = torchvision.models.mobilenet_v3_small(weights=None)
    network.load_state_dict(torch.load(weights, map_location="cpu", weights_only=True))
    network = network.features.eval()
    report = {"checkpoint_sha256": CHECKSUM, "torch": torch.__version__,
              "torchvision": torchvision.__version__, "distance": "1 - cosine", "results": {}}
    for name, ellipse in optics.REGIONS.items():
        with Image.open(optics.ROOT / "assets" / f"{name}.png") as im:
            original = np.array(im)
        with Image.open(folder / f"{name}.png") as im:
            transformed = np.array(im)
        delta = transformed[..., 0].astype(np.int16) - original[..., 0]
        if not np.all(transformed.astype(np.int16) - original == delta[..., None]):
            raise ValueError("Expected the same local differences on every channel.")
        control = optics.placebo(original, delta)
        resized = [optics.resize(im, 640) for im in [original, transformed, control]]
        report["results"][name] = {
            "area_640": measure(network, resized, ellipse),
            "area_640_jpeg71": measure(network, [optics.jpeg(im) for im in resized], ellipse),
        }
    return report


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--weights", type=Path, required=True)
    ap.add_argument("--images", type=Path, required=True)
    args = ap.parse_args()
    print(json.dumps(check(args.weights, args.images), indent=2, allow_nan=False))
