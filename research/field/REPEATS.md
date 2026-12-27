# How much did the clean Gemini runs vary?

**Post hoc check for Study 05.** The suitcase was the only product whose Quiet result scored below all three clean runs on both measures. Its edge F1 dropped by 0.06044 and its median tile correlation by 0.43591 relative to the latest clean run. Those drops were 4.17 and 13.66 times the respective observed clean ranges. A single Quiet draw cannot establish whether the change repeats.

## Comparison

For each product we used the clean Gemini outputs from [Study 03](../prevention/PLAN.md), [Study 04](../prevention/PINPOINT.md) and [Study 05](PLAN.md), plus the single Study 05 Quiet output. Quiet alters 512 small regions with a maximum per-channel change of 12 on the source’s 0–255 scale. The archived 640 × 640 clean screenshots have matching SHA-256 hashes across the three runs for each product. The recorded prompts match. We verified the 16 distinct 2048 × 2048 JPEG files and all 16 passed the [frozen alignment rule](FIDELITY.md).

Each score compares the generated product interior with the same clean source. Higher values mean a closer match. Edge F1 combines precision and recall at a tolerance of three source pixels. Tile NCC is the median normalized correlation across textured 32 × 32 tiles. The clean range is the highest clean score minus the lowest. Δ is Quiet minus the Study 05 clean score. Calculations precede rounding.

| Product | Clean IDs in order | Quiet ID | Measure | Clean 03 | Clean 04 | Clean 05 | Clean range | Quiet 05 | Δ |
|---|---|---|---|---:|---:|---:|---:|---:|---:|
| Radio | P02, P14, G02 | G01 | Edge F1 | 0.97867 | 0.98049 | 0.98191 | 0.00324 | 0.99089 | +0.00899 |
| Radio | P02, P14, G02 | G01 | Tile NCC | 0.98555 | 0.98568 | 0.98600 | 0.00046 | 0.98590 | −0.00010 |
| Suitcase | P04, P15, G03 | G04 | Edge F1 | 0.93594 | 0.93366 | 0.94816 | 0.01450 | 0.88772 | −0.06044 |
| Suitcase | P04, P15, G03 | G04 | Tile NCC | 0.79619 | 0.80042 | 0.76851 | 0.03190 | 0.33260 | −0.43591 |
| Trainer | P08, P18, G06 | G05 | Edge F1 | 0.95197 | 0.94649 | 0.94907 | 0.00548 | 0.94803 | −0.00104 |
| Trainer | P08, P18, G06 | G05 | Tile NCC | 0.86285 | 0.86406 | 0.86438 | 0.00153 | 0.85986 | −0.00453 |
| Espresso | P09, P20, G07 | G08 | Edge F1 | 0.98232 | 0.98143 | 0.98540 | 0.00397 | 0.98239 | −0.00301 |
| Espresso | P09, P20, G07 | G08 | Tile NCC | 0.96753 | 0.91723 | 0.96754 | 0.05031 | 0.96808 | +0.00054 |

The trainer’s small decline in tile correlation also exceeded its narrow clean range. The radio moved in the opposite direction on edge F1. For espresso, both absolute differences were smaller than the observed clean ranges. Its Quiet tile correlation still slightly exceeded the highest clean score because the most recent clean run was already at that maximum.

## Why the suitcase needs another look

The fitted scale changed from 0.727 in [clean G03](outputs/G03.jpg) to 0.914 in [Quiet G04](outputs/G04.jpg). The median positional error among accepted matches increased from 0.61 to 2.01 pixels on the normalized output grid. One global transform cannot compensate for every change in local geometry, and small offsets can strongly reduce tile correlation. A difference in framing or surface detail may contribute to this result. A new randomized series with repeated clean and Quiet draws would help separate those possibilities.

We chose this comparison after inspecting the field results. Three clean runs give a limited picture of generation variability and include the same clean draw used in Δ. Service builds and seeds are unknown. The ranges are descriptive and have no statistical calibration. This check covers Gemini only and leaves the original study criteria unchanged.

## Reproduce

From the repository root, use the [same Python packages](../feature_lab/trace-requirements.txt) and run

```sh
.venv/bin/python -B research/field/repeats.py | cmp - research/field/repeats.json
```

The [script](repeats.py) verifies the archived inputs and outputs, runs the frozen analyzer on all 16 files and checks the eight field measurements against [metrics.json](metrics.json) within 0.00000001. It uses those recorded field values in the [full report](repeats.json). Add `--out` with a fresh file path to write a separate report. No new image requests or network access are needed.
