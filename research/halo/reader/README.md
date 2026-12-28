# Which way did the covered arrow point?

[Local plan](PLAN.md) · [Reader](run.py) · [All counts](results.json) · [Editor verification](editor.cjs)

A simple reader identified **7,408 of 9,216 directions (80.4%)** from the border of a tightly covered arrow in JPEG crops. Extending the cover to the 16-pixel grid plus one pixel reduced that count to **2,304 (25%)**. In each of the 2,304 comparisons, **all four directions produced the same complete RGB image** after the larger cover. The reader always picked up in a tie, getting one direction per quartet right.

This is a local four-way recognition test. The square, possible arrows, image quality and cover geometry are known to the reader. A generator could still copy the rest of the product, infer details from another photo or draw a plausible arrow.

## How much information remained?

Each entry through the first four numeric columns counts correct choices out of 3,072. The last column counts sets in which **all four** covered JPEG outputs were byte-identical after decoding and masking.

| Cover | Lossless | JPEG 55 | JPEG 80 | JPEG 95 | Pooled JPEG accuracy | Identical JPEG quartets |
|---|---:|---:|---:|---:|---:|---:|
| None | 3,072 | 3,072 | 3,072 | 3,072 | 100% | 0 / 2,304 |
| Exact square | 768 | 2,574 | 2,343 | 2,491 | 80.4% | 0 / 2,304 |
| Round out to 16 px | 768 | 1,156 | 931 | 1,148 | 35.1% | 0 / 2,304 |
| Round out to 16 px, add 1 px | 768 | 768 | 768 | 768 | 25% | 2,304 / 2,304 |
| Add 16 px per side | 768 | 768 | 768 | 768 | 25% | 2,304 / 2,304 |

Even after rounding to the grid alone, **all four rasters differed in every JPEG quartet**. One more pixel on each side removed those remaining differences in this pipeline. Without JPEG compression the exact square sufficed in all 768 lossless quartets. The quality setting had a non-monotone effect on the reader.

**Area cost.** The tight square covers 256 pixels. Grid plus one covered 324 to 1,156 pixels, averaging 1,036 across the 16 tested offsets. A fixed 16-pixel margin covered 2,304 pixels. Using grid alignment requires knowing the applicable grid. The fixed margin accommodates an unknown alignment for the single JPEG stage considered here. Repeated encodes, resampling, other codecs and different colour filters may spread information farther.

## What the reader saw

We put a 16 × 16 navy-on-yellow arrow pointing up, right, down or left on each of 12 disjoint 96 × 96 crops per product. The crops came from four existing synthetic product photos. We placed the arrow at 16 positions relative to the JPEG grid, encoded the **whole crop** once in baseline 4:2:0 JPEG and decoded before masking. Each quartet uses the same crop, position and quality. Only the direction changes. Solid gray covered the specified rectangle for each treatment.

For each hidden arrow, the reader used two strips of exterior RGB pixels on each side, subtracting more distant pixels to estimate the local colour change. The reader used the actual 16 × 16 square for the open control. We computed a template for each direction by averaging training observations, then chose the nearest template. For each prediction we excluded the entire test product **and** the exact test offset from training. Every fit used the remaining three products, fifteen offsets and twelve backgrounds per product at the same quality and treatment. No arrow orientation or label entered a test observation.

**Failures.** The tight-cover reader missed 1,808 JPEG directions. It was correct on 1,570 of 2,304 espresso observations (68.1%) and 2,035 of 2,304 trainer observations (88.3%). Results also varied by position. For instance, the grid-only reader got 109 of 576 right at offset (8, 8), below the balanced guessing baseline despite four distinct outputs in every quartet. Reader accuracy alone cannot establish that the pixels are identical. These are repeated measurements on four backgrounds with synthetically added arrows. There is no independent population sample, human visibility assessment or claim about arbitrary logos.

## Does changing the fill change the conclusion?

After the primary experiment we ran [the actual repair engine](../../../src/halo.js) on the same JPEG inputs. We tested the tight selection, aligned grid plus one and fixed 16-pixel margin. All **27,648** repairs changed pixels inside the intended cover and preserved **every** exterior RGBA value. Thus all the covered reader's inputs and fitted templates for those methods are unchanged. Each tight-cover quartet still produced four distinct repairs. Both larger selections again yielded a single common RGBA raster per quartet. The grid-only ablation used the gray cover alone.

## Reproduce

From the repository root with Pillow, NumPy and Node.js installed, run the following command. The reader uses Python only when the optional editor flag is omitted. The reference used Pillow 13.0.0, libjpeg-turbo 3.2.0 and NumPy 2.3.5. Codec changes can affect results.

```sh
.venv/bin/python -B research/halo/reader/run.py --check --editor
```

Omit `--check` to print the full JSON record. Add `--csv /path/to/new-file.csv` for all 61,440 individual predictions across input formats and treatments. The JSON includes sampling coordinates, confusion matrices and counts for each product and offset.
