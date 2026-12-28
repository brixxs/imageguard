# Can the reader recover a digit on an unfamiliar photograph?

[Plan](PLAN.md) · [Reader](digits.py) · [Editor bridge](render.cjs) · [All confusion matrices](results.json) · [Input checksums](SHA256SUMS)

A ten-way reader identified **11,666 of 17,280 digits (67.5%)** after we repaired exactly the rectangle of a small number badge. Accounting for the prior JPEG grid reduced that to **1,728 (10%)**. In each of 1,728 groups, all ten possible digits produced exactly the same complete RGB image after the aligned repair. When every digit gives the same evidence, a forced choice is correct once per group.

We used six new photographic backgrounds, including three texture samples. The digits were added digitally. At each turn the reader trained on five source images and classified badges on the sixth. These are repeated experiments on six backgrounds, with known digit shapes and locations.

## Size and contrast matter

Each cell gives the number of correct predictions out of 4,320. The same decoded JPEG went into each treatment.

| Badge | Contrast | Before repair | Tight repair | Aligned repair |
|---|---|---:|---:|---:|
| 6 × 10 | High | 4,320 | 3,565 (82.5%) | 432 (10%) |
| 6 × 10 | Low | 4,317 | 1,254 (29.0%) | 432 (10%) |
| 12 × 20 | High | 4,320 | 4,095 (94.8%) | 432 (10%) |
| 12 × 20 | Low | 4,320 | 2,752 (63.7%) | 432 (10%) |

The weakest tight-repair result was **139/720 (19.3%)** on the rocket photograph for the small, low-contrast badge. For that same combination of size and contrast, the reader identified a zero only 17 times in 432 opportunities across the photographs. It recognized a seven 312 times. In the unedited controls there were only three errors, all on the small, low-contrast badge.

Across the four badge settings the tight-repair result ranged from 1,605/2,880 (55.7%) on the rocket to 2,214/2,880 (76.9%) on the cat. Every group still had ten different RGB images after a tight repair. A poor reader score can coexist with differences between **all** the images.

## What was held out?

We reused the feature representation and regularization from the [arrow study](../learned/README.md). We trained new classifiers for the ten numerals. Each source provided nine disjoint 96 × 96 crops. Each crop received a badge at eight offsets. We filled the whole badge with the same background and drew a single 3 × 5 bitmap digit at scale two or four. The low-contrast colors retain about one fifth the original channel differences. We then encoded and decoded each whole crop once as a baseline 4:2:0 JPEG at quality 80. Any compression already present in the photographic sample predates the addition of the digit.

The [JavaScript editor](../../../src/halo.js) processed each decoded image individually. The tight treatment declared an empty processing history. The aligned treatment declared a single JPEG operation. The only model input was the 24 × 24 RGB patch centered on the known badge, including the repair. A linear ridge regression with penalty 0.01 learned separately for each size, contrast, treatment and held-out photograph. The fit used 3,600 examples per fold. We excluded all crops and digit variants of the held-out photograph. The ten bitmaps and eight offsets recur across folds.

We chose this extension after reviewing the arrow results and specified the [plan](PLAN.md) before training the digit models. The task measures recovery of a known digit alphabet on unfamiliar backgrounds. It cannot establish performance on text originally present in a photograph, unknown fonts, generative image reconstruction or arbitrary social-media pipelines. We did not measure whether people notice the repaired area.

## Sources and offline reproduction

We used files from the [scikit-image 0.25.2 data directory](https://github.com/scikit-image/scikit-image/tree/v0.25.2/skimage/data). The project records CC0 for [the brick, grass and gravel textures](https://github.com/scikit-image/scikit-image/blob/v0.25.2/skimage/data/_fetchers.py#L376-L529) and [Stefan van der Walt’s cat and Rachel Michetti’s coffee photograph](https://github.com/scikit-image/scikit-image/blob/v0.25.2/skimage/data/_fetchers.py#L827-L862). It describes the [SpaceX launch photograph](https://github.com/scikit-image/scikit-image/blob/v0.25.2/skimage/data/_fetchers.py#L959-L978) as released into the public domain. The [project registry](https://github.com/scikit-image/scikit-image/blob/v0.25.2/skimage/data/_registry.py#L87-L114) supplies the six SHA-256 digests.

No sample or derived photographs are bundled here. If you have those files, set `samples` to their folder and skip the download. Otherwise run this one-time step from the repository root to obtain only the six named files from upstream.

```sh
samples=$(mktemp -d)
base=https://raw.githubusercontent.com/scikit-image/scikit-image/v0.25.2/skimage/data
while read -r digest file
do
  curl -fsS -o "$samples/$file" "$base/$file" || break
done < research/halo/holdout/SHA256SUMS
```

The test itself runs offline with Node.js, Pillow and NumPy. It verifies all six digests before using the samples. Omit `--check` to print the full JSON record. The reference environment used Pillow 13.0.0, libjpeg-turbo 3.2.0 and NumPy 2.3.5. Other library versions may yield different counts.

```sh
.venv/bin/python -B research/halo/holdout/digits.py "$samples" --check
```
