# How closely does the product interior match the source?

`interior-v1` is an offline comparison for the four fictional products under [assets](../../assets). It measures correspondence to the clean source after one global alignment. A separate visual check is essential for small features. For example, [P03](../prevention/outputs/P03.jpg) has no star on the radio grille and still scores 0.962 on edge F1.

## Run

Use the existing Python environment with the [pinned packages](../feature_lab/trace-requirements.txt) and run from the project root.

```sh
.venv/bin/python -B tests/test_fidelity.py -v
.venv/bin/python -B research/field/fidelity.py --manifest /path/to/manifest.json --out /fresh/path/metrics.json
```

The manifest is a nonempty JSON array. Use unique string or integer IDs. Allowed objects are `radio`, `case`, `trainer` and `espresso`. Paths can be absolute or relative to the manifest directory. A manifest saved directly under `research/field/` could contain

```json
[
  {"id":"pilot-C","object":"radio","output":"../outputs/C.png"},
  {"id":"pilot-P05","object":"case","output":"../prevention/outputs/P05.jpg"}
]
```

The destination must be a new JSON file. The report preserves order and IDs, includes checksums for the script, manifest, sources and readable outputs, and records the library versions. `counts` includes the total, `ok`, `registration_failed` and `input_error`. Each unsuccessful row has null metrics. Report those counts separately per condition and retain unmatched rows. Compare scores only within the same product and show the number of usable pairs. Absolute paths in the manifest will appear in the report.

## Registration rule

The [analyzer](fidelity.py) uses the four hand-drawn polygons in `POLYGONS`. They follow the surface inside each clean 1024 × 1024 product and leave out most exterior boundaries, protruding parts, cast shadows and the surrounding scene. The espresso cups inside the machine are included. No second segmentation is fitted to the result. A new background can enter the measurement if a product changes shape or loses a part inside the source polygon.

1. Normalize the candidate to 1024 pixels on its longest side, preserving aspect ratio. Read one opaque JPEG, PNG or WebP and apply EXIF orientation. Assume sRGB without ICC conversion.
2. Match SIFT descriptors from inside the reference polygon to the candidate image. Require a reciprocal match and the nearest distance below 0.78 times the second nearest in both directions. Count each rounded location only once per image.
3. Fit translation, rotation and uniform scale by RANSAC with a 5-pixel tolerance in normalized candidate coordinates. Recheck inlier residuals after refinement. The saved matrix maps clean source coordinates to normalized candidate coordinates. There is no local deformation or optical flow.
4. Require at least 12 inliers, at least 25% of tentative matches, and a convex hull covering at least 10% of the source polygon. Accept scales from 0.35 to 2.0 and at least 95% valid coverage. Coverage measures whether the mapped region falls inside the image after margins for interpolation and gradients. It does not confirm that the product is present at every location.

These are operational minimums for near-frontal views. They limit weak, localized matches and heavy cropping. They have no calibrated false-match probability. The method was checked on prior material before scoring new field images. It does not change the earlier studies’ protocols.

## Measurements on accepted rows

Compute all metrics after bilinear sampling of the output onto the source grid. Only valid pixels inside the fixed polygon contribute.

| Metric | Interpretation |
| --- | --- |
| `edge_recall` | Fraction of source edge pixels with an output edge within 3 source pixels, inclusive. |
| `edge_precision` | Fraction of output edge pixels within the same Euclidean tolerance of a source edge. |
| `edge_f1` | Harmonic mean of precision and recall. A missing edge set gives F1 zero and an undefined corresponding fraction. |
| `delta_e76_median`, `delta_e76_p90` | Median and 90th percentile of pixelwise Euclidean CIELAB differences. Lower means closer color, including effects of lighting and position. |
| `tile_ncc_median`, `tile_ncc_p10` | Median and 10th percentile of local grayscale correlation, from −1 to 1. Higher means closer local structure. |

Edge detection uses OpenCV RGB grayscale, Gaussian blur with σ 1.2 and a 7 × 7 kernel, then Canny with thresholds 40 and 100 and L2 gradients. The counts include internal texture. Nearby edges may match many times, especially on repeated grille holes. The 3-pixel tolerance is fixed at about 0.29% of source width. It is not a percentage of pixels copied.

Local correlation uses a fixed grid of nonoverlapping 32 × 32 tiles. Keep only tiles fully inside the valid region with source grayscale standard deviation at least 8 on the 0–255 scale. Mean-center both tiles and take their normalized dot product without a local position search. A constant candidate tile scores zero. No eligible source tiles yields null correlations. Each eligible tile has equal weight. Registration and scoring use the same surfaces, so some positive bias is possible.

## Checks before field scoring

The [six regression tests](../../tests/test_fidelity.py) passed locally with OpenCV 5.1.0, NumPy 2.3.5 and Pillow 13.0.0. Results below use the fixed four references. These checks cover known changes on familiar objects and do not estimate general accuracy.

| Control | Observed |
| --- | --- |
| Four source images compared with themselves | 4/4 registered, edge F1 and median tile correlation 1, color difference 0. |
| Replace pixels outside each polygon plus an 8-pixel margin, rotate 5° and scale to 78% | 4/4 registered, F1 0.931–0.994, median tile correlation 0.911–0.978, median ΔE76 1.06–2.71. |
| Ordered comparisons to a different source product | 12/12 rejected. |
| Horizontal mirrors and large crops | 4/4 mirrors and 4/4 crops rejected. |
| Radio with red and blue channels swapped | F1 0.988, median ΔE76 42.59. |
| Suitcase blurred with a 17 × 17 Gaussian kernel and σ 4 | F1 0.131, median tile correlation 0.600. |

The archive check used all [14 earlier PNGs](../outputs) (A–J radio, K–N case) and all [20 earlier JPEGs](../prevention/outputs) (object from the prefix of `input` in [scores.json](../prevention/scores.json)). **34 registered, 0 registration failures, 0 input errors.** Accepted fits contained 58–714 inliers and covered the full evaluation polygon. This is a feasibility check on known, mostly frontal products. It cannot establish that alignment is exact, that a particular detail survived, that an image was copied, or who made it. Different lighting, material rendering, sparse texture, perspective and repeated patterns can change the scores or prevent registration.
