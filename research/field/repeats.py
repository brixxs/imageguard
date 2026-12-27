"""Post hoc comparison of three Gemini clean runs to the one quiet run per object."""
from __future__ import annotations

import argparse
import json
import math
from pathlib import Path

import fidelity as f

HERE = Path(__file__).resolve().parent
OLD = HERE.parent / "prevention"
GROUPS = {
    # Two historical clean draws, field clean, field quiet
    "radio": ("P02", "P14", "G02", "G01"),
    "case": ("P04", "P15", "G03", "G04"),
    "trainer": ("P08", "P18", "G06", "G05"),
    "espresso": ("P09", "P20", "G07", "G08"),
}
MEASURES = ("edge_f1", "tile_ncc_median")


def require(ok, message):
    if not ok:
        raise ValueError(message)


def by_id(rows):
    index = {row["id"]: row for row in rows}
    require(len(index) == len(rows), "Duplicate output ID")
    return index


def prompt(folder):
    lines = (folder / "PLAN.md").read_text(encoding="utf-8").splitlines()
    quoted = [line[2:] for line in lines if line.startswith("> ")]
    require(len(quoted) == 1, "Expected exactly one quoted prompt")
    return quoted[0]


def describe(values):
    clean, quiet = values[:3], values[3]
    lo, hi = min(clean), max(clean)
    difference = quiet - clean[2]
    return dict(clean_min=lo, clean_max=hi, clean_range=hi - lo,
                quiet_minus_field_clean=difference,
                absolute_difference_exceeds_range=abs(difference) > hi - lo,
                quiet_position="below" if quiet < lo else "above" if quiet > hi else "within")


def run():
    f.cv.setNumThreads(1)
    frozen = {name: checksum for checksum, name in
              (s.split(maxsplit=1) for s in (HERE / "frozen.sha256").read_text().splitlines())}

    def checked(path):
        actual = f.digest(path.read_bytes())
        require(actual == frozen[str(path.relative_to(f.ROOT))], f"Freeze mismatch for {path.name}")
        return actual

    analyzer = checked(Path(f.__file__).resolve())
    checked(HERE / "PLAN.md")
    checked(HERE / "assignment.json")
    assignment = json.loads((HERE / "assignment.json").read_bytes())
    text = prompt(HERE)
    require(text == prompt(OLD), "Study prompts differ")
    archived = by_id(json.loads((OLD / "scores.json").read_bytes())["rows"])
    field = json.loads((HERE / "metrics.json").read_bytes())
    manifest = (HERE / "manifest.json").read_bytes()
    require(f.digest(manifest) == field["manifest_sha256"], "Stale field metrics")
    require(analyzer == field["script_sha256"], "Wrong field analyzer")
    trials = by_id(json.loads(manifest))
    measured = by_id(field["rows"])
    groups, seen = [], set()
    for name, ids in GROUPS.items():
        ref = f.Reference(name)
        require(ref.sha256 == field["references"][name], f"{name} source mismatch")
        screens = {mode: checked(HERE / "captures" / f"{name}-{mode}.png")
                   for mode in ("clean", "quiet")}
        require(screens["clean"] != screens["quiet"], f"{name} treatments identical")
        draws = []
        for i, key in enumerate(ids):
            mode = "quiet" if i == 3 else "clean"
            if i < 2:
                old = archived[key]
                require(old["input"] == f"{name}-clean", f"{key} wrong condition")
                screen = f.digest((OLD / old["screen"]).read_bytes())
                require(screen == old["screenSHA256"] == screens["clean"], f"{key} screenshot mismatch")
                path, expected = OLD / old["output"], old["outputSHA256"]
            else:
                record, spec = measured[key], trials[key]
                require(spec["service"] == "gemini" and not spec["capture"] and
                        spec["mode"] == mode and spec["object"] == record["object"] == name and
                        spec["output"] == record["output"] and
                        assignment["F" + key[1:]] == f"{name}-{mode}", f"{key} trial mismatch")
                path, expected = HERE / record["output"], record["sha256"]
            image, checksum = f.read_image(path)
            require(checksum == expected and checksum not in seen, f"{key} changed or duplicate output")
            require(image.shape == (2048, 2048, 3), f"{key} unexpected raster size")
            seen.add(checksum)
            result = ref.evaluate(image)
            require(result["status"] == "ok", f"{key} alignment failed")
            metrics = {m: result["metrics"][m] for m in MEASURES}
            if i >= 2:
                require(record["status"] == "ok" and all(
                    math.isclose(record["metrics"][m], metrics[m], abs_tol=1e-8, rel_tol=0)
                    for m in MEASURES), f"{key} disagreement with field report")
                metrics = {m: record["metrics"][m] for m in MEASURES}
            reg = result["registration"]
            draws.append(dict(id=key, mode=mode, output_sha256=checksum, scale=reg["scale"],
                              median_error_px=reg["median_error_px"], **metrics))
        groups.append(dict(object=name, screenshot_sha256=screens, draws=draws,
                           comparisons={m: describe([d[m] for d in draws]) for m in MEASURES}))
    return dict(scope="Post hoc, Gemini only, Studies 03 to 05", script_sha256=analyzer,
                prompt_sha256=f.digest(text.encode()), opencv=f.cv.__version__, numpy=f.np.__version__,
                pillow=f.pillow_version, verified_outputs=len(seen), groups=groups)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, help="Fresh output path. Defaults to stdout.")
    args = parser.parse_args()
    output = json.dumps(run(), indent=2, allow_nan=False)
    if args.out:
        with args.out.open("x", encoding="utf-8") as file:
            print(output, file=file)
    else:
        print(output)
