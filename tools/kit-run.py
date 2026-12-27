"""Local verification and scoring in the distributed screenshot kit."""
import argparse
import hashlib
import json
from pathlib import Path
import tempfile

ROOT = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--score", metavar="NEW.json", type=Path,
                        help="Measure the T series in results/ and write a fresh report")
    args = parser.parse_args()
    trials = json.loads((ROOT / "assignment.json").read_text())
    rows, missing = [], []
    for trial in trials:
        code = trial["id"]
        data = (ROOT / "screens" / (code + ".png")).read_bytes()
        if hashlib.sha256(data).hexdigest() != trial["inputSHA"]:
            raise ValueError(f"{code}: the screenshot has changed")
        if trial["mode"] == "clean":
            ref = f'{trial["scale"]}-{trial["variant"]}-clean.png'
            if (ROOT / "inputs" / ref).read_bytes() != data:
                raise ValueError(f"{code}: reference mismatch")
        if trial["mode"] == "faint":
            continue
        hits = [f for f in (ROOT / "results").glob(code+".*")
                if f.is_file() and f.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}]
        if len(hits) > 1:
            raise ValueError(f"{code}: ambiguous duplicate results")
        if not hits:
            missing.append(code)
            continue
        rows.append(dict(trial, output="results/"+hits[0].name, service="replication", repeat=1))
    print(len(trials), "screenshots verified. Missing T outputs:", ", ".join(missing) or "none")
    if not args.score:
        return
    if not rows:
        parser.error("No T outputs. No measurements were made.")
    if args.score.suffix.lower() != ".json" or args.score.exists():
        parser.error("Supply a fresh .json output path.")
    import score
    with tempfile.TemporaryDirectory() as work:
        manifest = Path(work)/"trials.json"
        manifest.write_text(json.dumps([dict(r, output=str(ROOT/r['output'])) for r in rows]))
        report = score.run(manifest, ROOT/"templates.json")
    # Keep local paths out of portable reports and record the portable manifest.
    for r, entry in zip(report["rows"], rows, strict=True):
        r["output"] = entry["output"]
    report["manifest"] = rows
    report["manifest_sha256"] = hashlib.sha256(json.dumps(rows).encode()).hexdigest()
    report["missing"] = missing
    with args.score.open("x") as f:
        json.dump(report, f, indent=2, allow_nan=False)
        f.write("\n")
    for pair in report["pairs"]:
        print(pair["scale"], pair["mode"], pair["status"], pair["counts"])


if __name__ == "__main__":
    main()
