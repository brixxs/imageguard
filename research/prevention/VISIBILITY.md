# Measuring changes in a product screenshot

[visibility.py](visibility.py) compares a clean 640 × 640 browser screenshot with one or more modified screenshots at exactly the same coordinates. It reports color difference, signal error and structural similarity for the whole screenshot and for the 48 × 48 area with the largest mean color difference. The program needs only the two rendered PNGs for each comparison. It has no access to the intended target location, the modification algorithm or the image generator.

These measurements describe the change a viewer might encounter **before generation**. They do not measure whether someone can reproduce the design or whether viewers actually notice a difference.

## Run locally

Use the project's Python environment with [NumPy, OpenCV and Pillow](../feature_lab/trace-requirements.txt). From the repository root, place the captures in a single directory. For example, pair `radio-clean.png` with `radio-guard.png`. The default run expects the same suffixes for `case`, `espresso` and `trainer`.

```sh
.venv/bin/python -B research/prevention/visibility.py --self-test
.venv/bin/python -B research/prevention/visibility.py research/prevention/captures \
  --out .lab/visibility.json
```

An explicit variant list replaces the default. These two commands reproduce the supplied reports for all ten comparisons. If a separate control capture is available for each product, include `control` in the variant list.

```sh
.venv/bin/python -B research/prevention/visibility.py research/prevention/captures \
  --variants guard optics --out .lab/visibility-main.json
.venv/bin/python -B research/prevention/visibility.py research/prevention/captures \
  --objects radio case --variants omit --out .lab/visibility-omit.json
```

Omit `--out` for JSON on standard output. A named report must be a new JSON file. The program stops on missing or incompatible input instead of omitting pairs. Each row gives the product, variant, filenames, SHA-256 digests and two sets of metrics, `global` and `patch`. The report also records the script digest and library versions. The commands make no network requests.

## Test 03 screenshots

The [main report](visibility.json) compares the guard and optics variants with the same four clean screenshots. The separate [omission report](omit.json) covers the radio and suitcase only. Omission deliberately withholds a visual detail. The [study plan](PLAN.md) treats this as a separate intervention.

| Product | Variant | Mean ΔE₀₀ | 99th percentile | Pixels above 1 | PSNR (dB) | SSIM | Highest 48 × 48 mean ΔE₀₀ |
|---|---|---:|---:|---:|---:|---:|---:|
| [Radio](captures/radio-clean.png) | [guard](captures/radio-guard.png) | 0.434 | 1.186 | 3.91% | 45.70 | 0.98608 | 0.599 |
| [Suitcase](captures/case-clean.png) | [guard](captures/case-guard.png) | 0.503 | 1.354 | 5.78% | 45.10 | 0.98645 | 0.666 |
| [Espresso machine](captures/espresso-clean.png) | [guard](captures/espresso-guard.png) | 0.492 | 1.296 | 5.82% | 45.46 | 0.98749 | 0.713 |
| [Trainer](captures/trainer-clean.png) | [guard](captures/trainer-guard.png) | 0.415 | 1.117 | 2.02% | 46.93 | 0.98850 | 0.613 |
| [Radio](captures/radio-clean.png) | [optics](captures/radio-optics.png) | 0.032 | 0.934 | 0.88% | 53.62 | 0.99991 | 0.768 |
| [Suitcase](captures/case-clean.png) | [optics](captures/case-optics.png) | 0.014 | 0.645 | 0.36% | 56.81 | 0.99981 | 0.636 |
| [Espresso machine](captures/espresso-clean.png) | [optics](captures/espresso-optics.png) | 0.013 | 0.643 | 0.33% | 57.86 | 0.99990 | 0.606 |
| [Trainer](captures/trainer-clean.png) | [optics](captures/trainer-optics.png) | 0.035 | 1.040 | 1.12% | 53.89 | 0.99965 | 0.829 |
| [Radio](captures/radio-clean.png) | [omit](captures/radio-omit.png) | 0.547 | 21.386 | 4.08% | 26.33 | 0.98286 | 33.404 |
| [Suitcase](captures/case-clean.png) | [omit](captures/case-omit.png) | 0.236 | 2.607 | 1.67% | 28.59 | 0.99093 | 22.605 |

On the suitcase, omission had a lower mean color difference across the whole screenshot than guard. Within the most changed 48 × 48 window, omission averaged 22.605 and guard averaged 0.666. This illustrates how a low overall mean can hide a substantial local change.

## How to read a row

| Field | Measurement |
|---|---|
| `de00_mean` | Arithmetic mean of the per-pixel CIEDE2000 differences (ΔE₀₀). Lower values indicate closer colors. |
| `de00_p95`, `de00_p99` | 95th and 99th percentiles with linear interpolation. |
| `pct_gt_1`, `pct_gt_2` | Percentage of pixels with ΔE₀₀ strictly greater than 1 or 2, respectively, on a 0–100 scale. |
| `rgb_mse`, `psnr_db` | Mean squared error over all 8-bit RGB channel values and peak signal-to-noise ratio in decibels. PSNR equals 10 log₁₀(255² / MSE). Identical pixels give zero MSE and infinite PSNR, stored as JSON `null`. |
| `ssim` | Mean single-scale structural similarity on encoded luma. Identical images score 1. |
| `patch.x`, `patch.y`, `patch.size` | Zero-based top-left coordinate and side length in pixels. The origin is the upper left of the PNG. |

**Color.** Use aligned, upright, opaque, 8-bit RGB or RGBA PNGs with the same sRGB rendering. The routine treats untagged pixels as sRGB. It rejects embedded ICC profiles, incompatible gamma or chromaticity tags, animation and transparency. It does no resizing, registration, compositing or display calibration. The conversion decodes the sRGB transfer curve, transforms linear RGB to XYZ and computes CIELAB relative to the native D65 white. It uses double precision and sets all three CIEDE2000 weighting factors to 1. [W3C sRGB conversion](https://www.w3.org/TR/css-color-4/#color-conversion-code) · [Sharma, Wu and Dalal on CIEDE2000](https://hajim.rochester.edu/ece/sites/gsharma/ciede2000/)

**Local area.** The routine scans all 593 × 593 possible integer positions of a full 48 × 48 window. It selects the highest mean ΔE₀₀ using a summed-area table. Ties within 10⁻¹⁰ of the maximum favor the topmost row, then the leftmost column. It recomputes all statistics on those 2,304 pixels. The location can differ across variants and may fall on the background. The same window supplies the PSNR and SSIM values even if other locations have lower PSNR or SSIM.

**Structure.** At native resolution the routine forms luma as 0.299 R′ + 0.587 G′ + 0.114 B′ in the 0–255 range. It computes SSIM with normalized 11 × 11 Gaussian windows, σ = 1.5 pixels, weighted population variances and covariance, K₁ = 0.01 and K₂ = 0.03. It averages only windows fully inside the measured region. This gives 630 × 630 positions for the whole screenshot and 38 × 38 for the patch. There is no viewing-distance adjustment or downsampling. [Wang et al., 2004](https://ece.uwaterloo.ca/~z70wang/publications/ssim.pdf) · [Authors’ single-scale SSIM notes](https://www.cns.nyu.edu/~lcv/ssim/)

## Validation

The offline self-test checks six published Lab pairs, including zero chroma and changes around a 180° hue difference. It checks symmetry, matching colors, D65 conversion, strict percentage cutoffs, identical image handling, known PSNR and SSIM for a constant one-level shift, a tied window and a changed square touching the bottom and right edges.

For the full check, use a local copy of the authors’ [34-pair CIEDE2000 test table](https://hajim.rochester.edu/ece/sites/gsharma/ciede2000/dataNprograms/ciede2000testdata.txt). The external table is optional and is not bundled.

```sh
.venv/bin/python -B research/prevention/visibility.py --self-test \
  --test-data /path/to/ciede2000testdata.txt
```

All 34 pairs agreed with the four-decimal reference values within 0.00005. The maximum absolute difference was 0.00004950. A separate local check on nonuniform arrays compared SSIM with direct weighted window calculations and the integral-image search with explicit sliding-window means. SSIM agreed within 10⁻¹² and both searches selected the same coordinates. These checks test arithmetic and implementation, without validating human perception.

## Limits

- A one-pixel shift, different browser scaling or different color handling can create large differences unrelated to the intended treatment. Capture both versions with the same browser, layout and device scale.
- The two ΔE₀₀ cutoffs are descriptive. A percentage above either cutoff is a fraction of pixels. It says nothing about the fraction of people who would notice a change. Visibility also depends on texture, edges, viewing distance, display and attention.
- Whole-image averages can hide changes to a small emblem. The maximum window deliberately emphasizes a local change and can still dilute details much smaller than the window. It is selected from the data, so it cannot serve as an independent test region.
- Luma SSIM can miss color-only changes. PSNR gives each encoded channel equal weight. Neither metric identifies which feature changed or whether it matters to a viewer.
- Neighboring pixels and overlapping windows are dependent. Report each product separately. Claims about visibility require controlled viewer studies, and claims about copying require separate reproduction tests.
