# Can the outline survive when the detail is gone?

A missing detail can have almost no effect on a large image score. In four calibration examples, a flat grey rectangle over a design feature reduced the edge F1 in that patch to zero. The same images scored 0.944–0.972 across the product interior. This diagnostic separates those two scales and tests how much of a difference disappears when a detail can move slightly.

## Run locally

Use the [pinned packages](../feature_lab/trace-requirements.txt) in the project virtual environment. From the project root, choose a fresh JSON destination.

```sh
.venv/bin/python -B research/contour/test_local.py -v
.venv/bin/python -B research/contour/local.py --manifest research/contour/manifest.json --targets research/contour/targets.json --out .lab/detail-check.json
```

The [script](local.py) accepts a JSON array of records with a unique string or integer `id`, a product name in `object` and an opaque image path in `output` relative to the manifest. The [targets](targets.json) specify integer boxes in the clean 640 × 640 browser capture. Each box starts at the top left and uses [x, y, width, height], excluding its right and bottom endpoints. The report preserves order and records file hashes and package versions. Use relative paths for public manifests.

## What is compared

**Global fit.** Compare every output to the same clean [screenshot](../field/captures/) of that product. Both images are normalized to 1024 px along the long side for registration. Use the existing [reciprocal SIFT matches and RANSAC rules](../field/FIDELITY.md) on the reference interior. Fit one rotation, uniform scale and translation. Registration residuals use the 1024 px grid. A rejected fit yields no scores.

**Scoring grid.** Resize the output to 640 px on the long side using area downsampling or bilinear upsampling. Convert the fitted transform to this grid with pixel-center correction, then sample the output onto the clean grid by bilinear interpolation. Exclude pixels without full image coverage and an additional four-pixel margin. Compute luminance-like OpenCV grayscale, a 5 × 5 Gaussian blur with σ 0.9 and Canny edges with thresholds 40 and 100 using L2 gradients. Detect edges before restricting to individual boxes.

**Edge match.** Within each support, recall counts the fraction of clean edges with a generated edge at the same pixel or one axial neighbor. Precision reverses the roles. The Euclidean radius is one pixel, so a diagonal neighbor is outside tolerance. F1 is the harmonic mean. An empty generated edge set gives zero F1 and null precision when the source has edges. A source box without edges is unscored. Several pixels may match one neighbor. This metric describes local edge correspondence, with no test of identity, meaning or color. The additional `ncc` is the Pearson correlation of unblurred grayscale intensities within the support, with null for constant arrays.

**Two scales.** The `whole` score pools pixels over the fixed [product interior](../field/fidelity.py) intersected with valid coverage. Handles and exterior contours can lie outside this polygon. Each detail box instead uses its entire rectangle, including any visible background. The detail `global_fit` keeps the same global alignment. Boxes require full coverage at every allowed local offset, otherwise their status is `insufficient_coverage`. Report unreadable files, rejected registrations and unscored boxes separately. None constitutes a successful protection.

**Translation sensitivity.** For each detail independently, `local_fit` takes the largest F1 over all 81 integer offsets from −4 to +4 along each axis. A positive dx samples farther right in the globally aligned output. Ties prefer shorter Euclidean offsets, then smaller dy and dx. NCC uses the selected F1 offset. Report `gain` over the zero-offset F1 and `at_limit` when either offset reaches four pixels. This search favors high scores by construction. Repeated grille holes or ticks can match unrelated edges. Even a perfect fit may correspond to several offsets.

Compare like-for-like details on the same product and service. Show paired values both before and after the search. If reporting means, weight comparable details equally within each product and retain the denominator. The espresso dial and screws overlap. Multiple boxes, offsets or repeated generations from one object do not supply independent products. A loss of correspondence can reflect lighting, viewpoint, rendering, registration error or ordinary run variability. Conversely, a high score can survive a semantic change such as an absent eye. Keep the visual assessment separate.

## Calibration on known changes

The [six tests](test_local.py) use four calibration boxes selected separately from the study boxes. The observations below used OpenCV 5.1.0 and NumPy 2.3.5. They check implementation behavior on these examples only.

| Known change | Observation |
| --- | --- |
| Identity | All four registered. Interior and patch F1 were 1 at zero shift. |
| Shift the whole image by (+9, −6) px | Global registration yielded interior F1 0.994–1.000 and patch F1 0.988–1.000 after rounding. |
| Hold registration fixed and inject (−3, +2) or (+4, −4) px | The local search restored all eight patch F1 scores to 1. Gains ranged from 0.245 to 0.746. |
| Replace one calibration box plus a 9 px margin by grey | All four patch F1 scores remained zero after local search. Interior scores stayed above 0.94. |
| Compare each object against the other three | All 12 ordered mismatches failed registration. |

An initial exact-offset test exposed a tie on the trainer. The search returned (−2, +2) for the injected (−3, +2) because both score 1 under the one-pixel tolerance. The test now checks recovery within that tolerance. The scoring rule was unchanged.
