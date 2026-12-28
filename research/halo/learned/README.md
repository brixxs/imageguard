# A trained reader can still recognize a repaired arrow

[Study plan](PLAN.md) · [Real editor bridge](render.cjs) · [Learning code](learn.py) · [Every confusion matrix](results.json)

**After a tight repair, a linear classifier recovered 2,898 of 3,072 arrow directions (94.3%)** on products excluded from training. After the repair accounted for the JPEG grid, it got 768 right (25%). The second figure is exactly one right per four equally frequent alternatives. All four directions of each example produced identical repaired pixels in that condition.

## What survives another edit?

The first training set uses the local editor output directly. We evaluated each fitted reader on its held-out product before and after additional processing. The last column shows what happened when the tight-repair reader was trained from scratch on the same delivery path used for evaluation.

| Delivery after repair | No repair, direct training | Aligned repair, direct training | Tight repair, direct training | Tight repair, matched training |
|---|---:|---:|---:|---:|
| Direct RGB | 100% | 25% | 2,898 (94.3%) | Same fit |
| JPEG 70 | 100% | 25% | 2,140 (69.7%) | 2,233 (72.7%) |
| Half width and height | 100% | 25% | 2,628 (85.5%) | 2,570 (83.7%) |
| Half size, then JPEG 70 | 100% | 25% | 1,062 (34.6%) | 1,209 (39.4%) |

Each cell uses 3,072 predictions. Matched training gave the same 100% and 25% on the no-repair and aligned controls. Retraining helped on both JPEG paths and lost 58 correct decisions on the half-size path. On the direct tight repair, the model missed 80 of 768 directions on the espresso machine but only 13 of 768 on the trainer. The raw counts vary substantially by product.

We also compared **entire RGB rasters** before cropping for classification. Each delivery path had 768 of 768 identical quartets after the aligned repair and zero of 768 after the tight repair or on the unedited control. Even on the hardest path, a low direction score alone cannot establish that all signal has gone.

## Setup and limits

We reused four synthetic product photographs and the [previously studied arrow](../reader/README.md). Each product supplied twelve disjoint 96 × 96 crops. Each crop received an arrow at sixteen grid offsets, with four equally frequent directions. We encoded and decoded each whole crop once as a baseline 4:2:0 JPEG at quality 80 **before** editing.

For each orientation the [actual engine](../../../src/halo.js) received a single decoded image. The tight repair declared no history. The aligned repair declared one JPEG stage on the original grid. Both used the same 16 × 16 selection. Only RGB data went to the reader. Any extra delivery steps were applied **after** repair, to the entire image. We used Pillow bilinear scaling and baseline 4:2:0 JPEG.

Each fold held out one complete product. The fit used all 2,304 examples from the other three products. A four-output ridge regression learned from the full 24 × 24 RGB patch centered at the known selection. The classifier saw both the repaired interior and its surroundings. We enlarged half-size deliveries back to 96 × 96 with bilinear interpolation before extracting that patch. For each channel, we subtracted the patch mean after scaling by 255. We fixed the regularization weight at 0.01 and used an analytic solution. Identical training patches across the four labels give equal scores, with ties resolved as up.

This is an exploratory follow-up. We knew the earlier results on these products when we wrote the [plan](PLAN.md). The reader knows the glyph family, location, repair type and original scale. The same offsets occur across training and evaluation. The [border experiment](../reader/README.md) instead held out both a product and a grid offset, used a different reader and pooled three JPEG qualities. Its percentages answer a different question. These 3,072 observations come from four images. This experiment provides no estimate for arbitrary logos, human visibility, browser screenshots or generative image reconstruction.

## Reproduce locally

From the repository root with Node.js, Pillow and NumPy installed, run the following command. The experiment retains no rendered images or model weights. Omit `--check` to print the JSON. The recorded run used Pillow 13.0.0, libjpeg-turbo 3.2.0 and NumPy 2.3.5. Codec and numerical library differences may affect results.

```sh
.venv/bin/python -B research/halo/learned/learn.py --check
```
