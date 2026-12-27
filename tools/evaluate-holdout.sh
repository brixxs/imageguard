#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
P="${PYTHON:-python3}"
shasum -c research/holdout/locked.sha256
OUT="${1:-.lab/evaluate}"
mkdir -p "$OUT"
"$P" research/feature_lab/trace.py --source assets/case.png --clean research/holdout/clean-960.png --subtle research/holdout/subtle-960.png --seal research/holdout/seal-960.png --out "$OUT/trace.json" research/outputs/[KLMN].png
node tools/score.cjs "$OUT/trace.json" "$OUT/classification.json"
