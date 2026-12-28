"""Link the Gemini downloads to the Study 08 screenshots and score each image offline."""
import argparse
import hashlib
import json
from pathlib import Path
import sys

from PIL import Image

HERE = Path(__file__).resolve().parent
STUDY = HERE.parent
CONTOUR = STUDY.parent / "contour"
sys.path.insert(0, str(CONTOUR))
import local


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def emit(name, obj, check):
    path = HERE / name
    data = (json.dumps(obj, indent=2, allow_nan=False) + "\n").encode()
    if check:
        if path.read_bytes() != data:
            raise ValueError(f"{name} differs from the archived result")
    else:
        path.write_bytes(data)


def collect(directory):
    planned = json.loads((STUDY / "assignment.json").read_bytes())
    followup = json.loads((STUDY / "followup.json").read_bytes())
    ids = [f"A{i:02}" for i in range(1, 13)] + [f"B{i:02}" for i in range(1, 5)]
    if [*planned, *followup] != ids:
        raise ValueError("Unexpected Study 08 assignment list")
    availability = json.loads((HERE / "availability.json").read_bytes())
    if availability["downloaded"] + availability["downloadError"] + availability["notSent"] != ids:
        raise ValueError("Check availability against assignments")
    downloads = HERE / "outputs"
    entries = []
    for key in availability["downloaded"]:
        label = planned[key]
        obj, mode = label.split("-")
        source = STUDY / "captures" / f"{label}.png"
        dest = downloads / f"{key}.jpg"
        if directory and (directory / dest.name).is_file():
            original = directory / dest.name
            if dest.exists():
                if sha(original) != sha(dest):
                    raise ValueError(f"Refusing to replace {dest.name}")
            else:
                downloads.mkdir(exist_ok=True)
                with dest.open("xb") as file:
                    file.write(original.read_bytes())
        with Image.open(dest, formats=["JPEG"]) as image:
            if image.mode != "RGB" or image.width != image.height or image.getexif():
                raise ValueError(f"Check file and metadata for {dest.name}")
            image.load()
            width, height = image.size
        entries.append(dict(id=key, object=obj, service="gemini", model="Nano Banana 3",
                            mode=mode, capture=f"../captures/{source.name}", inputSHA=sha(source),
                            output=f"outputs/{dest.name}", outputSHA=sha(dest), width=width, height=height))
    if not entries or len({e["outputSHA"] for e in entries}) != len(entries):
        raise ValueError("Expected distinct original downloads")
    return entries


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--import-dir", type=Path, help="copy only assigned original JPEGs, never replace")
    mode.add_argument("--check", action="store_true", help="compare against archived files without writing")
    args = parser.parse_args()
    emit("manifest.json", collect(args.import_dir), args.check)
    report = local.run(HERE / "manifest.json", CONTOUR / "targets.json")
    emit("local.json", report, args.check)
    print(report["counts"])
    for row in report["rows"]:
        print(row["id"], row["object"], row["status"],
              row["registration"]["inliers"] if row["status"] == "ok" else "—",
              round(row["whole"]["edge_f1"], 4) if row["whole"] else "—")
