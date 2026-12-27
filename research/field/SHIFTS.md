# How sensitive was the suitcase result to local alignment?

**Post hoc diagnostic.** Allowing each tile to move independently by up to eight pixels per axis reduced the Gemini clean–Quiet gap in median tile correlation from **0.43591 to 0.00896** (97.9%). The low [G04](outputs/G04.jpg) score is highly sensitive to where the comparison samples each detail. The [original scores](REPEATS.md) stand.

| Gemini output | Global only | ±2 px | ±4 px | ±8 px | Median shift at ±8 | Tiles with NCC ≥ 0.80, global → ±8 |
|---|---:|---:|---:|---:|---:|---:|
| P04 clean | 0.79619 | 0.79619 | 0.79619 | 0.79619 | 0.00 px | 273 → 273 |
| P15 clean | 0.80042 | 0.80042 | 0.80042 | 0.80042 | 0.00 px | 277 → 277 |
| G03 clean | 0.76851 | 0.78215 | 0.78215 | 0.78215 | 1.00 px | 220 → 240 |
| G04 Quiet | 0.33260 | 0.63931 | 0.75248 | 0.77319 | 2.83 px | 45 → 250 |

The [frozen method](FIDELITY.md) first aligns the entire product. We then used the same 552 textured, 32 × 32 source tiles for every output. For each tile we chose the highest grayscale normalized cross-correlation (NCC) across integer translations within the stated bounds on the 1024-pixel source grid. Each shifted patch had to stay inside the product mask. Exact ties favor shorter shifts. The table gives median NCC and Euclidean displacement. The 0.80 threshold is descriptive. All four global medians reproduce the original results.

These penalty-free maxima give **optimistic upper bounds** for this search. At ±8 px, 541 of 552 G04 tiles shifted. Neighboring tiles can move in conflicting directions or overlap. Repeated textures can match by chance. The gap reduction cannot distinguish camera framing, registration error, actual local distortions or which input caused them. This check leaves edge F1 and visual judgments unchanged.

Reproduce the [numbers](shifts.json) with the [script](shifts.py) from the project root using the existing Python environment.

```sh
.venv/bin/python -B research/field/shifts.py | cmp - research/field/shifts.json
```
