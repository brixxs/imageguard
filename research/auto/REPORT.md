# Which contours can we find, and which details survive a copy?

**Study 08 · 27–28 December 2026 UTC** · [Compare the screenshots and photos](https://brixxs.github.io/imageguard/research/auto/) · [Open the editor](https://brixxs.github.io/imageguard/auto/?mode=spread&object=radio) · [Local plan](PLAN.md) · [Data](manifest.json)

**The editor reached all 16 marked regions with a small change budget. Both AI readers still identified all 16 features in the new photos.** Those are separate outcomes. For example, on the radio the improved selection reaches the scale, the ridged yellow knob and the brass fastener. The [generated radio](outputs/B01.png) retains all three.

**Follow-up.** The [direct Gemini comparison](gemini/REPORT.md) adds two complete product pairs for By shape. Both readers saw all eight details in both conditions. No random controls were available for this comparison.

## What was measured

We used the four fictional product photos from earlier work. We knew the products and the [16 evaluation regions](../contour/targets.json) during development. The editor takes only the input pixels and numeric settings. It never reads those regions or an object label. A hit means that at least one pixel inside the rectangle changed. It does not establish that the specific design element was understood, targeted or removed.

We fixed the [initial assignments](assignment.json), renderer, scoring script, native screenshots and [plan hashes](frozen.sha256) locally before sending the new references. No independent preregistration. The three planned conditions were clean, shape and random. **Spread is a follow-up.** Its spatial weighting was introduced after observing that the radio grille dominated the shape selection. We kept the first run unchanged. Its results cannot be used as independent validation of the follow-up.

### How automatic selection works

1. Keep samples with both coordinates even unchanged. On that grid form local sums of squared horizontal and vertical differences and their cross-products in 3 × 3 and 5 × 5 windows. The normalized determinant of this structure tensor favors turns and crossings. A straight edge receives much less weight. A local contrast cutoff filters flat regions. Within each 14 × 14 pitch, keep the strongest eligible site from nine positions.
2. **Shape** ranks sites by the two-scale score. **Random** shuffles the same candidate list, using seed 71029. **Spread** groups candidates in 84 × 84 tiles and divides their scores by rank within each tile. A strong point in an unrepresented tile has a better chance. The spread rule still favors strong edges, and can still select texture. The 84 px tile size is a design choice.
3. At each of up to 256 sites, visit a disk of radius four. Use the fixed samples to predict each intervening pixel's integer brightness. Set a local change limit to the smaller of five and one tenth of the surrounding brightness range, rounded down. Round the residual to a multiple of twice this limit plus one. Adjust all three color channels by the same amount, clipped to their common available range. The fixed grid makes the selection and the second pass reproducible. It also leaves much of the source available to a copier.

[Browser implementation](../../src/auto.js) · [Spatial ranking](../../src/spread.js) · [SDK](../../sdk/README.md) · [Independent subset checks](../../tests/auto.cjs)

### Selection and color

Each condition below uses the same four native 640 × 640 Chrome screenshots, one display pixel per CSS pixel. The four regions per object together cover 7.63% of the pixels, with overlaps counted once for area. A center and a changed pixel can land in different regions.

| Selection | Centers inside / 1,024 | Pixels changed | Share of changes in regions | Changes within 2 px of an edge | Regions reached |
|---|---:|---:|---:|---:|---:|
| Shape | 235 | 22,316 | 21.88% | 86.22% | 13/16 |
| Random | 148 | 18,387 | 16.22% | 69.41% | 15/16 |
| Spread, follow-up | 190 | 21,931 | 18.05% | 83.99% | 16/16 |

Spread exchanges some concentration for coverage. On the radio, 76 shape centers were in the star box and zero in the other three. Spread placed 37 by the star, 13 in the scale box, seven by the knob and one at the fastener. These are counts of points in rectangles. A box can also contain background or the holes of a grille.

For uniform samples of 256 centers from each candidate pool the [exact conditional reference](EVALUATION.md) puts 95% of center counts approximately between 132 and 168. This is a distribution over selections on these images. It does not describe the performance on new products.

| Spread display width | Changed pixels | Lowest frame SSIM | Highest pixel ΔE₀₀ | Highest 48 × 48 mean ΔE₀₀ |
|---:|---:|---:|---:|---:|
| 320 | 2.229% | 0.999962 | 1.605 | 0.0560 |
| 640 | 1.339% | 0.999910 | 2.025 | 0.0919 |
| 960 | 2.159% | 0.999926 | 2.078 | 0.1499 |

At native size the maximum channel change was 5/255. For spread the highest frame mean ΔE₀₀ was 0.01053 and the lowest regional SSIM was 0.999614. These frame means conceal larger local changes. No human observations have been collected. Try a blinded matching task before looking at magnified differences. Choose [shape](https://brixxs.github.io/imageguard/perception/?set=auto&task=match) or [spread](https://brixxs.github.io/imageguard/perception/?set=spread&task=match). Both reuse the same four photos. Avoid switching arms during a participant session. The [visibility report](EVALUATION.md) covers the original 48 screenshot comparisons, including limits 3 and 9. [Supplementary measurements](spread-metrics.json) add 12 spread comparisons.

### Does coverage depend on framing?

Moving a photograph one pixel changes which samples are fixed. In a separate [sensitivity test](translation.cjs) we translated each clean source by every horizontal and vertical integer offset from −7 through +6 **before** selection. Each raster stayed 640 × 640, repeating the closest boundary pixel where needed. We moved each evaluation box with the photo. The same offset was applied to all four pictures when counting coverage. These are 2,352 renderer evaluations on four products. The offsets span the 14 px pitch, only part of the 84 px tile period. These are dependent conditions, not 196 new sets of photographs or model calls.

| Mode | Mean regions reached | Range | All 16 regions reached |
|---|---:|---:|---:|
| Shape | 13.17 | 12–14 | 0/196 |
| Random | 15.18 | 13–16 | 86/196 |
| Spread | 15.93 | 15–16 | 183/196 |

All 13 spread misses occurred in the espresso screw box. The two screw heads sit within a larger dial region. The [raw counts](translation.json) retain the full offset grid. This follow-up concerns selection on translated originals. Persistence of a published edit after further cropping or compression is a different question.

## Copying from a single screenshot

| Interface | Planned images retrieved | Additional spread images | Interpretation |
|---|---:|---:|---|
| Built-in OpenAI image tool | 12/12 | 4 | One first output per screenshot |
| Nano Banana in Gemini | 0/12 | 0 | No new paired evidence |
| ChatGPT website | 0/12 | 0 | No new paired evidence |

The direct web sessions needed for the new trials were unavailable. The [older Nano Banana trials](../nanocontour/README.md) tested a different method. We never pool the built-in tool with either website. No provider version or generation seed was inferred. The 16 new calls each used exactly one neutral 640 px Chrome screenshot, the [same showroom request](PLAN.md) and no hint about the regions. The outputs were distinct 1254 × 1254 PNGs. A01–A08 form four clean/shape pairs, A09–A12 are shuffled controls, and [B01–B04](followup.json) are the late spread follow-up. The final two groups ran after the primary group. There were no retries or manual selections.

Two separate AI readers of the same model saw independently shuffled files under neutral names and the four clean references with the criteria. They classified each feature as present, wrong or unclear. They agreed on 64/64 decisions, all present, and recognized all products. Every test here is descriptive. Agreement on an all-positive set cannot establish sensitivity to errors. The 64 ratings per reader come from four familiar products, each with a single generation per condition. They do not form 64 independent trials.

| Source for generation | Named details retained | Product edge F1 | Detail F1 | Detail F1 with local fit |
|---|---:|---:|---:|---:|
| Clean | 16/16 | 0.9256 | 0.9451 | 0.9455 |
| Shape | 16/16 | 0.9279 | 0.9336 | 0.9357 |
| Random | 16/16 | 0.9234 | 0.9276 | 0.9353 |
| Spread, follow-up | 16/16 | 0.9296 | 0.9348 | 0.9399 |

The primary comparison produced zero losses, zero reverse changes, zero joint errors and zero uncertain outcomes. **0/4 products met the planned rule** for further confirmation. All 16 images and all 64 regions passed the unchanged [registration and scoring checks](../contour/LOCAL.md). Detail columns average the four equally weighted regions per product, then the four products. Local fit allows each patch to move up to four pixels per axis.

The largest local F1 drop for shape was the radio fastener, from 0.903 to 0.777. The shape renderer changed **zero pixels** in its box. Elsewhere in the photo the renderer did make changes. This illustrates why a regional score alone cannot identify a causal effect. Shape's mean local F1 was also slightly higher than the random control. No conclusion about reliable copy prevention follows from these differences.

[Ratings](readings.json) · [Individual measurements](local.json) · [Aggregates](results.json) · [All original outputs](outputs/) · [Interactive comparison](https://brixxs.github.io/imageguard/research/auto/?object=radio)

## A smaller result we can verify exactly

Could two slightly different edge profiles give precisely the same public screenshot? We constructed a pair of possible inputs for every product and selection mode. At each eligible location one coordinate is odd. Its two nearest fixed neighbors on that axis have a brightness gap of at least 20 levels. We require the public middle sample to equal their rounded midpoint and each RGB channel to have room to move one step in both directions. Starting from the clean input, we replace that sample with the public RGB values minus one in one variant and plus one in the other.

The middle values lie strictly on opposite sides of the half-contrast level. In a piecewise linear interpolation the crossing therefore lies in a different neighboring interval. The actual displacement can be much smaller than a pixel. Both variants have unchanged anchors and identical color differences, and both residuals round to the same output value. Positions are disjoint and each tested pair changes **all** its listed samples together. We checked equality of the ordered selection and **every output RGBA byte** after rerunning the whole editor independently on both variants.

| Mode | Different middle samples across the four pairs | Of those in marked regions | Byte-identical public PNG pairs at three widths |
|---|---:|---:|---:|
| Shape | 1,369 | 283 | 12/12 |
| Random | 1,008 | 163 | 12/12 |
| Spread | 1,409 | 232 | 12/12 |

Chrome captured the two inputs and both outputs at 320, 640 and 960 px for each of the 12 pairs, 144 screenshots in total. The two input screenshots differed in 36/36 comparisons. The corresponding public files were identical in 36/36. The proof concerns those constructed samples in one rendering pipeline. The procedure does not establish which original is more likely, that people cannot see an edit, or that any important design fact is concealed. A model can reproduce the visible product very well without those exact samples.

[Construction and independent rendering](spread.cjs) · [Hashes and counts](spread.json) · [Independent pixel audit](spread.py)

## Replicate this study

Install the repository's Playwright dependency, desktop Chrome and the [Python dependencies](../feature_lab/trace-requirements.txt) in a virtual environment. From the repository root, use a fresh output directory. The captures and model scoring are local. Exact PNG checks can depend on Chrome and the rendering environment. The local verification never calls a model.

```sh
node research/auto/check.cjs --check
node tests/auto.cjs
node tests/auto-gallery.cjs
node research/auto/translation.cjs --check
out=$(mktemp -d)
node research/auto/capture.cjs "$out/capture"
node research/auto/spread.cjs "$out/spread"
.venv/bin/python -B research/auto/spread.py "$out/spread" "$out/capture" "$out/extra.json"
.venv/bin/python -B research/auto/evaluate.py --root "$out/capture" --out "$out/metrics.json"
.venv/bin/python -B research/contour/local.py --manifest research/auto/manifest.json --targets research/contour/targets.json --out "$out/local.json"
cmp "$out/metrics.json" research/auto/metrics.json
cmp "$out/extra.json" research/auto/spread-metrics.json
cmp "$out/local.json" research/auto/local.json
```

A stronger next experiment would use unseen products, clean repeats, deliberately wrong detail controls for readers and a preregistered human visibility margin on calibrated displays. Keep provider interfaces and display sizes separate. For work that depends on a confidential detail today, [omit it before publication](../../prevent/index.html) and keep the original private.
