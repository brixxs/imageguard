# Reading a small perpendicular mark

[Study 09](REPORT.md) · [Reader](score.py) · [Controls](test_score.py)

The reader asks which side has a supported contrast ridge beside a high-contrast shaft. On the rack the possible answers are left or right. On the console they are up or down. A question mark means the evidence is insufficient. A digital image of a clear mark can still fail alignment, and a shadow can produce a false direction. This instrument-specific measure cannot determine whether a human sees a difference.

## Inputs and alignment

The reader requires the product identity, the [eight shaft rectangles](layout.json), the reach and thickness of the two possible arms, and a neutral 640 × 640 reference for each product. The neutral controls contain shafts without directional extensions. The scorer uses only the ID, object and output path fields of each manifest row. No intended direction or treatment enters a score.

We reuse the [Study 05 registration code](../field/fidelity.py) with a new mask. Coordinates below are on the 640 px reference. The panel covers x from 66 to 573 and y from 148 to 491, inclusive. For each shaft, exclude the entire rectangle extending laterally to cover both possible arms plus eight pixels and longitudinally from six pixels before the start to eight beyond the tip. Use this mask for reference keypoint centers and the panel check. The candidate has unknown pose. Its SIFT keypoints are unrestricted and descriptor neighborhoods can extend beyond the mask. We do not assume that registration is perfectly independent of the marks.

The [reciprocal SIFT ratio tests, RANSAC and fit limits](../field/FIDELITY.md) operate at a longest side of 1024 px. A similarity transform accounts for overall scale, rotation and translation. We map the normalized candidate to the 640 px reference using bilinear interpolation and pixel-center correction. The masked panel must have grayscale normalized cross-correlation of at least 0.45 with the neutral reference. A rejected registration leaves all directions unresolved. Each indicator also needs complete coverage of the local search region.

## Decision rule

Transpose the console and invert grayscale to put both cases on the same grid, with brighter marks and a vertical shaft. Index the eight controls across each row from the top left of the original product. In canonical coordinates positive x is right on the rack and down on the console.

1. Find the best integer translation within six pixels per axis using masked normalized cross-correlation with a bright rectangle on a dark field. The template has seven pixels of padding, with the flanks omitted from three rows before the possible arm through the bottom of the template. An optimum on the search boundary, score below 0.72 or median shaft-to-background contrast below 70 yields an abstention. The diagnostic shifts are in canonical coordinates.
2. Hold that position fixed. For each arm, skip the two columns nearest the shaft and the outermost column. In the 14 × 4 test marks this leaves 11 columns. Take the mean of the two central rows per column, subtracting the mean of two three-row strips above and below the arm. Each strip starts after a two-row gap. Taking the median over columns gives each arm's signal. A local linear gradient cancels under this symmetric subtraction.
3. Require a stronger signal of at least four grayscale levels, with at least 67% of its columns showing a contrast of three levels or more. The other signal may be at most half the stronger one. Require a difference of at least four levels and at least 2.5 times the larger of the two within-arm noise estimates. Each noise estimate is 1.4826 times the median absolute deviation of the per-column contrasts. This is a dispersion check, with no calibrated probability attached.
4. Any failed rule returns a question mark with reasons. Distinguish unreadable files, rejected registrations and individual abstentions. None alone demonstrates that an identifying detail has been concealed. Inspect both directions and the neutral control for false calls before interpreting a model result.

## Run locally

Use the repository Python environment and [pinned packages](../feature_lab/trace-requirements.txt). The score file must be a new path. Supply a different manifest using the optional `--manifest` flag. Image paths are relative to that manifest.

```sh
.venv/bin/python -B research/ends/test_score.py -v
folder=$(mktemp -d)
.venv/bin/python -B research/ends/score.py --root research/ends --out "$folder/measurements.json"
```

## Known-answer measurements

No provider photographs enter calibration. For each fixture, alternate the two possible directions across the four columns and reverse every direction in the second control. Set each directional extension to 24 channel levels from its local background. Include a third control with zero contrast. In Chrome 159.0.8154.113 at device scale factor 1, capture just the canvas at 320, 640 and 960 CSS pixels. All 18 captures registered. Across the 12 directional captures, 96 of 96 directions were correct. On the six neutral captures, 48 of 48 positions returned a question mark. The same geometry was repeated at several scales. These checks do not estimate sensitivity or specificity in regenerated images.

Run the additional screenshot control from the repository root with desktop Chrome and the project's Playwright dependency installed.

```sh
ENDS_BROWSER=1 .venv/bin/python -B research/ends/test_score.py Controls.test_browser -v
```

The other tests construct additional known marks on the two neutral rasters, including ambiguous pairs, missing shafts, rotated panels, JPEG compression, wrong products and unreadable files. All thresholds reflect engineering choices for these fixtures. No observer validation was performed.
