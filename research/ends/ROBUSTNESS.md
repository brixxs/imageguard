# The order of operations changes the result

**Study 09 · Supplementary checks** · [Main study](REPORT.md) · [Order measurements](robustness.json) · [Color measurements](color.json)

**Edit the native artwork before resizing or compressing.** Each of the two test instruments has eight indicators. The two versions differ only in which way their faint extensions turn. Applied to each native PNG in isolation, the editor produced identical public pixels for opposite patterns. A JPEG round trip at quality 0.98 **before editing** was enough to break exact equality on both instruments. All four earlier product photographs passed through this editor unchanged.

## Same transformation, two orders

We decoded the archived 640 px Chrome screenshots for each opposite pattern at contrast 24. The editor used its default limit of 12 per RGB channel. The [order test](robustness.cjs) checked all combinations of three intermediate sizes and four compression settings. On a smaller intermediate canvas we drew the source, optionally encoded and decoded a JPEG there, then drew it back to 640 px. Both draws used Chrome canvas smoothing at `low`. At native size we skipped resizing. All steps used Chrome 159.0.8154.113. These local operations made no calls to an image generator.

**Edit first.** We applied the editor separately to A and B. We compared each render with the archived shared screenshot before independently processing both public rasters. All 24 product/setting combinations produced the same final PNG bytes between A and B. All 18 JPEG intermediates were likewise pairwise identical. Applying the same deterministic transformation to identical inputs should give the same answer. This checks the pipeline. It cannot establish protection on other inputs.

**Transform first.** The table shows how many pixel positions differed between the final A and B renders, out of 409,600 per product. A difference in any RGB channel counts once. The last column asks a separate question. Can the [frozen local reader](METRIC.md) recover both opposite directions at a given control? All 16 positions were tracked on the transformed originals **before** the edit in every row. Each occurrence of an unreadable side makes the pair uncertain.

| Intermediate width | JPEG quality | Rack differences | Console differences | Positions tracked after editing |
|---:|---:|---:|---:|---:|
| 640 | None | 0 | 0 | 0/16 |
| 640 | 0.98 | 1,211 | 1,124 | 2/16 |
| 640 | 0.90 | 2,104 | 2,236 | 14/16 |
| 640 | 0.75 | 2,300 | 2,252 | 16/16 |
| 512 | None | 1,526 | 1,576 | 16/16 |
| 512 | 0.98 | 2,681 | 3,462 | 16/16 |
| 512 | 0.90 | 3,187 | 5,429 | 16/16 |
| 512 | 0.75 | 3,352 | 5,324 | 16/16 |
| 320 | None | 1,984 | 1,632 | 16/16 |
| 320 | 0.98 | 4,493 | 4,275 | 16/16 |
| 320 | 0.90 | 5,892 | 5,771 | 16/16 |
| 320 | 0.75 | 6,312 | 6,350 | 16/16 |

Only the two untransformed controls retained exact equality. All 22 other product/setting pairs differed within **every** indicator's extension area and also outside those areas. At JPEG 0.98, 625 of the rack's 1,211 differences and 548 of the console's 1,124 differences were outside the original extensions. Counting changed positions measures neither direction readability nor human visibility. Even a single difference rules out exact equality.

Several mechanisms matter. Resizing can remove the straight runs and sharp end boundaries required for detection. Across all down/up tests, the editor found zero qualifying shafts in either pattern. At native JPEG 0.98, it found all eight shafts on both products but skipped 191–217 mirror pairs per input because their channel gaps exceeded the budget. At JPEG 0.75 on the console, the editor still found all eight shafts and changed 2,090 pixels on A and 2,098 on B. Yet the reader recovered both alternatives at all eight positions.

The JSON records independent input-to-output changes in `A.edit` and `B.edit`, alongside between-pattern differences in `transformedInputs`, `transformFirst` and `publishFirst`. The two possible extension rectangles together span 112 pixels per indicator. We count those pixels as inside in either pattern. The cap bounds the edit relative to its immediate input. It places no limit on differences between two distinct inputs or on subsequent compression.

We scored one public raster per identical pair after downstream processing. Every such reading was unresolved at all eight positions. The same two products recur throughout. No statistical inference about new products, other JPEG implementations, human perception or commercial models follows from these counts.

## What would a viewer notice?

We compared each original A and B with the shared public view using real [Chrome screenshot pairs](capture.json) at three CSS widths and device scale factor 1. The [measurement code](color.py) verifies the archived SHA-256 values and uses the existing [CIEDE2000 and SSIM implementation](../prevention/visibility.py). Percent changed pools four comparisons per width. The other columns give extrema across the frames or the 32 endpoint regions at that width.

| Width | Changed | Lowest frame SSIM | Lowest endpoint SSIM | Highest frame mean ΔE₀₀ | Highest changed-only mean ΔE₀₀ | Peak ΔE₀₀ |
|---:|---:|---:|---:|---:|---:|---:|
| 320 | 0.2734% | 0.998958 | 0.964053 | 0.00841 | 2.710 | 3.877 |
| 640 | 0.2188% | 0.999038 | 0.967065 | 0.00840 | 3.839 | 3.877 |
| 960 | 0.2986% | 0.999353 | 0.980874 | 0.00840 | 2.931 | 3.877 |

At 640 px all 896 changed pixels per comparison exceeded ΔE₀₀ 2. An average over the full frame dilutes those differences. The endpoint squares are centered on the last four rows or columns of the original shafts and measure 24, 48 or 72 px, respectively. We also archive the 48 px patch of greatest mean ΔE₀₀. That patch can place the mark on its border, where full-window SSIM has little support. Hence the separate centered measurement. No human observer threshold was validated.

## Limits on photographs

On the original 640 px [suitcase, espresso machine, radio and trainer screenshots](../auto/captures/), the method found zero qualifying shafts and changed zero pixels in all four cases. The examples lack the precise geometry and tonal conditions this editor looks for. A successfully exported PNG by itself gives no evidence that the photograph has been protected. Check the detected sites, actual changes and any residual differences before publishing a preview.

## Reproduce

From the repository root, use desktop Chrome, installed Playwright and the project's Python environment. The order test uses `.venv/bin/python` by default. Override with `PYTHON` if needed. The color test requires a fresh output file. Recreating the captures and encoded files exactly can depend on browser and library versions.

```sh
node research/ends/robustness.cjs --check
out=$(mktemp -d)
.venv/bin/python -B research/ends/color.py --root research/ends --only-640 --out "$out/native.json"
node research/ends/capture.cjs "$out/screens"
.venv/bin/python -B research/ends/color.py --root "$out/screens" --out "$out/color.json"
cmp "$out/color.json" research/ends/color.json
```
