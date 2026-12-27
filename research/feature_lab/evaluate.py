"""Measure browser captures or evaluate the fixed procedure on held-out photos."""
from pathlib import Path
import argparse
import json
import math
from statistics import median

import numpy as np
from PIL import Image
import torch

import lab

SAMPLES = ("astronaut.png", "camera.png", "chelsea.png", "coffee.png",
           "hubble_deep_field.jpg", "rocket.jpg")


def networks():
    return {
        "squeezenet1_1": lab.squeezenet1_1(
            weights=lab.SqueezeNet1_1_Weights.IMAGENET1K_V1).features.eval().requires_grad_(False),
        "mobilenet_v3_small": lab.mobilenet_v3_small(
            weights=lab.MobileNet_V3_Small_Weights.IMAGENET1K_V1).features.eval().requires_grad_(False),
    }


def signal_quality(a, b):
    change = b - a
    rms = change.square().mean().sqrt().item()
    return {
        "max_change": float(change.abs().max()), "rms_change": rms,
        "psnr_db": 20 * math.log10(255 / rms) if rms else None,
    }


def summarize(rows, column):
    output = {}
    for model in sorted(set(r["model"] for r in rows)):
        by_subject = {}
        for r in rows:
            if r["model"] != model:
                continue
            by_subject.setdefault(r[column], []).append(r)
        # Repeated transformations belong to the same observation.
        per_image = []
        for group in by_subject.values():
            per_image.append([sum(row[key] for row in group) / len(group)
                              for key in ("signal", "control")])
        output[model] = dict(
            n=len(per_image),
            larger_than_control=sum(s > c for s, c in per_image),
            median_signal=round(median(s for s, c in per_image), 7),
            median_control=round(median(c for s, c in per_image), 7),
            median_paired_difference=round(median(s - c for s, c in per_image), 7),
        )
    return output


def replicate(folder, models):
    reference, results = [], []
    for name in SAMPLES:
        path = folder / name
        with Image.open(path) as im:
            side = min(im.size)
            x, y = (im.width - side) // 2, (im.height - side) // 2
            # Fixed central square, no external assets leave the local run.
            im = im.convert("RGB").crop((x, y, x + side, y + side))
            source = lab.tensor(np.array(im))
        signal, _ = lab.fit(source, cap=9, steps=32, seed=271226, model=models["squeezenet1_1"])
        assert (signal.abs() <= 9).all()
        reference.append(dict(image=name, source_sha256=lab.digest(path.read_bytes()),
                              side=side, **signal_quality(source, source + signal)))
        grouped = {}
        for k in range(8):
            control = lab.matched_control(signal, 271226 + k)
            assert torch.equal(control.abs(), signal.abs())
            for row in lab.audit(source, signal, control, models):
                key = (row["model"], row["view"])
                cell = grouped.setdefault(key, dict(
                    image=name, model=key[0], view=key[1], signal=row["signal"], signed_controls=[]))
                cell["signed_controls"].append(row["control"])
        for cell in grouped.values():
            cell["control"] = round(median(cell["signed_controls"]), 7)
            results.append(cell)
        print(name, "done", flush=True)
    return dict(
        dataset="scikit-image 0.26.0, fixed center squares, no files redistributed",
        cap=9, steps=32, seed=271226, sign_control_seeds=list(range(271227, 271235)),
        metric="1 - cosine similarity to equally transformed clean image",
        control="Median of eight 64x64 random-sign grids per image and view, same RGB power before resampling",
        aggregation="Per model, average four views within an image. Report median across images.",
        inputs=reference, summary=summarize(results, "image"), results=results,
    )


@torch.no_grad()
def browser(folder, models):
    files, values, distances = [], [], []
    for side in [640, 960]:
        batch = []
        for variant in ["clean", "subtle", "control"]:
            path = folder / f"{variant}-{side}.png"
            x = lab.rgb(path)
            if x.shape[-1] != side:
                raise ValueError(f"{path.name}: size mismatch.")
            files.append(dict(file=path.name, file_sha256=lab.digest(path.read_bytes()),
                              pixel_sha256=lab.digest(lab.array(x).tobytes())))
            batch.append(x)
            if variant != "clean":
                values.append(dict(width=side, variant=variant, **signal_quality(batch[0], x)))
        prepared = lab.resize(torch.cat(batch), 224)
        for key, model in models.items():
            ds = lab.distance(model, prepared)
            distances.append(dict(width=side, model=key, signal=round(ds[0].item(), 7),
                                  control=round(ds[1].item(), 7)))
    return dict(metric="1 - cosine similarity to matched clean capture, all reduced to 224 square",
                captures=files, quality=values, distances=distances)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("experiment", choices=("browser", "replicate"))
    parser.add_argument("folder", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    torch.set_num_threads(4)
    torch.manual_seed(271226)
    fn = browser if args.experiment == "browser" else replicate
    report = fn(args.folder, networks())
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(report, indent=2, allow_nan=False) + "\n")
    print(json.dumps(report.get("summary", report.get("distances")), indent=2))
