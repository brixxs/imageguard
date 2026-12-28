# What can the border of an erased detail reveal?

**Study 10 · ImageGuard 0.9.0** · [Editor](https://brixxs.github.io/imageguard/halo/) · [SDK](../../sdk/README.md#withhold-a-detail-after-jpeg-or-resizing) · [Nederlands](../../docs/README.nl.md)

A yellow badge is just sixteen pixels wide. After saving the product image as a JPEG, we removed the entire badge. A linear classifier still read the arrow inside it in **2,898 of 3,072 cases**. When we included the surrounding JPEG region, four directions on the same background produced exactly the same edited pixels. The model scored **768 of 3,072**, exactly one in four.

The product is still visible and can be copied. These figures concern the choice of mark within a known set. They do not measure successful product recreations by image generators. All studies were run locally, without human observers or external preregistration. The plans record when the choices were made and which previous results were known.

## Pick the method to match the available information

| What you have | What to do | Limit |
|---|---|---|
| An unprocessed master | Mark **all possible locations** of the detail. Select the tight cover. Derive every size from that one public file. | A different view, reflection, earlier release or clue elsewhere may reveal the choice. A PNG can contain pixels from an earlier JPEG. |
| A previously processed image | Enter the known JPEG history in the editor. The SDK also accepts bilinear resizing. | The wrong history can leave differences. The editor cannot determine how the file was made. Inspect the loss of nearby detail. |
| Two aligned alternatives | Supply the same two images for either choice. Compare separate edits first. For a common result, select the option to preserve the border. | This intentionally combines information from both versions in the fringe. It can preserve a ghost of the design. Unexpected differences outside the declared area block export. |
| Narrow marks beside important lines | With both alternatives, try the optional two-sided fill. | Works best on smooth material. A hard edge across the box can turn into a gradient. |
| A renderer for many choices on one background | Probe the alternatives with the SDK, then check every actual export candidate. | A pixel must depend only on marks whose predicted areas contain it for the full-family argument. Keep the mask and all comparison data private. |

Open the four-round **Guess the arrow** challenge before inspecting the example. It uses one radio, two tight repairs and two wider repairs in alternating order. Each direction is drawn independently. Nothing is submitted. The browser uses its own JPEG encoder, so local counts may differ from the measurements below. A short game cannot estimate human invisibility.

## Evidence and counterexamples

| Question | Test | Finding |
|---|---|---|
| Can someone read only the edge? | [Exterior strips, three JPEG qualities](reader/README.md) | Tight cover 80.4%, grid alone 35.1%, grid plus one pixel 25%. All 2,304 sets of four alternatives were internally identical only with the two wider covers. |
| What if the reader learns the actual repair? | [Linear model, whole product held out](learned/README.md) | At JPEG quality 80, 94.3% after tight repair. Even after halving and another JPEG, a model trained on that path reached 39.4%. Aligned repair gave 25% on every path. |
| Does the result transfer to ten choices on new photographs? | [Digits on six new backgrounds](holdout/README.md) | A new model recognized 11,666 of 17,280 inserted digits after tight repair (67.5%) and 1,728 after aligned repair (10%). Within each of 1,728 groups, the ten corrected images were identical. |
| Can a wrong assumption undo the effect? | [Shifted grid, filtering and repeated JPEG](stress/README.md) | A shifted grid left differences in 720/768 groups with the wrong origin. Assuming bilinear interpolation for Lanczos failed in 766/768. |
| Does it address the earlier 22 failures? | [Study 09 replay](ends/REPORT.md) | With predetermined boxes and the actual pipeline, 22/22 PNG pairs and 66/66 screenshot pairs matched. A fixed 16 px margin gave 21/22 and 63/66. One repair erased four shafts. The earlier automatic approach required no coordinates. |
| Can we keep the shafts? | [Two variants](consensus/REPORT.md) and [two-sided fill](consensus/BRIDGE.md) | Interpolating from opposite long edges with two variants retained at least 98.25% of reference contrast in all 176 repeated measurements. Peak error exceeded an ordinary midpoint on 17/22 pairs. |
| How can we check interactions? | [Conditional proof and joint probes](family/README.md) | Testing all marks in lockstep missed three positions on two backgrounds. Those positions made 119 of 512 sampled candidates distinguishable. Scheduling overlapping marks independently missed none in this test. |

The arrow studies reuse the same four synthetic product photographs and many overlapping conditions. A trial count is not a count of independent products. The shaft tests reuse two drawings. We report the distinct units and raw counts so these demonstrations are not mistaken for population estimates.

## The claim, precisely

For fixed boxes B and a fixed pipeline, let P be the union of the projected rectangles in the **decoded** image. The [single-frame implementation](../../src/halo.js) marks the entire union, discards its RGB, seeds inward from previously available neighboring colors and runs sixteen smoothing sweeps. It accepts only opaque images. All data-dependent choices in this fill read the exterior or an earlier fill. By induction the result depends only on the geometry and the pixels outside P. This includes overlapping selections. It refuses to fill an entire frame without exterior pixels.

For any two valid inputs with the same geometry, the single-frame outputs agree **if and only if** their decoded exteriors agree. Sufficiency follows from the construction. Necessity follows because the exterior is copied exactly. This is a result for the specified renderer. It says nothing about whether the boxes enclose every real-world effect. Counts of changed pixels may depend on the private input. Publish a clean raster only, without reports, original filenames, keys or alternative files.

When all k versions share one public raster and all other available evidence is the same, any decision based on that raster alone has success at most the largest prior probability of a version. With equal frequencies the bound is 1/k. A person can still infer a likely choice from another source. If a batch of thumbnails, crops and social cards is derived solely from the same common raster with choice-independent settings, combining those derived files adds no information about the choice. Re-rendering one size directly from the master can invalidate the argument.

### Projection rule

Coordinates are integer pixel cells. A box represents two half-open intervals. Clamp the output to the image after each step.

- **JPEG.** Assume pointwise RGB conversion, independent 8 × 8 transform blocks, no more than 2 × 2 local subsampling, fixed tables and settings, grid anchored at the upper left and chroma interpolation reaching at most one extra output pixel beyond the corresponding 16 × 16 area. Round the left end down to a multiple of 16, round the exclusive right end up, then expand by one on each side. This contains the affected luma and chroma blocks in the tested pipeline. Inspect the actual [libjpeg-turbo downsampler](https://github.com/libjpeg-turbo/libjpeg-turbo/blob/main/src/jcsample.c) and [upsampler](https://github.com/libjpeg-turbo/libjpeg-turbo/blob/main/src/jdsample.c). Smoothing, global adaptive settings and other color paths can violate these assumptions.
- **Unknown JPEG grid.** A crop can move the grid. The union over sixteen possible phases on either axis has fifteen extra cells in each direction, plus one for interpolation. This gives the 16 px margin for **one** stage. It does not absorb arbitrary earlier processing.
- **Bilinear resize.** With pixel centers at half-integers an affected source cell can influence samples up to half a cell beyond its edges. For an interval [a,b) and output/input ratio s, use [floor((a−0.5)s), ceil((b+0.5)s)). Leave an unchanged axis alone. This is conservative for point-sampled, center-aligned bilinear interpolation. Antialiasing and wider filters need their own bounds.
- **Composition.** If the changed pixels entering one stage lie within its declared regions, the next regions contain all potentially changed samples under the corresponding assumptions. Induction applies to the whole sequence. Overestimation increases the repair area and may erase sharp features. The single-frame editor offers four common cases. The SDK accepts the full sequence.

### What changes with several alternatives?

In [consensus mode](../../src/halo-consensus.js), overwrite all original core pixels, reject disagreements beyond the projected region, then use the floor of (minimum + maximum)/2 in each exterior channel over the **entire fixed set**. This minimizes worst-case channel error on the fringe, by the triangle inequality and integer rounding. Fill the core from these common exterior values. [Two-sided interpolation](../../src/halo-bridge.js) changes only the core fill. A shared file may encode properties of **the set**. Preserve that set and use the exact same public file regardless of private choice. Swapping the inputs to one symmetric function is a consistency check. It cannot replace independent single-input comparisons.

## Relation to previous work

JPEG leakage itself is well established. [Ho and Chang (2008)](https://www.comp.nus.edu.sg/~changec/publications/2008_IH_Residual_Information_Redacted_Image.pdf) studied inferring redacted content from compression artifacts. [Clunie and Gebow (2015)](https://doi.org/10.1117/1.JMI.2.1.016501) studied selective JPEG block redaction to preserve unrelated image data. [Raaphorst et al. (2018)](https://doi.org/10.1002/jcd.21602) formalized variable-strength coverage for interacting choices. Our contribution here is an implementation and a set of falsifiable comparisons that combine processing history, fixed alternative sets, candidate rejection and local interaction tests. A literature search cannot establish a world first.

## Reproduce

From the repository root use the locked Playwright dependency, desktop Chrome and a Python environment with Pillow and NumPy. The recorded browser was Chrome 159.0.8154.113. Browser, JPEG library or rasterizer changes can change exact bytes. Keep all mismatches when repeating. The ordinary UI suite runs only the fast SDK and editor checks for this study.

```sh
node tests/halo.cjs
node tests/halo-ui.cjs
.venv/bin/python -B research/halo/reader/run.py --check --editor
.venv/bin/python -B research/halo/learned/learn.py --check
.venv/bin/python -B research/halo/stress/stress.py --check
node research/halo/ends/check.cjs --check
node research/halo/consensus/check.cjs --check
node research/halo/consensus/bridge.cjs --check
node research/halo/family/check.cjs --check
```

The [six-background test](holdout/README.md#sources-and-offline-reproduction) has a separate reproduction command. Its inputs are available from the original project and are not included in this repository.

To create a portable editor with the example embedded, run `node tools/halo-offline.cjs /path/to/new-file.html nl`. Replace `nl` with `en` for English. The app uses no account, server or tracking. External links open only on request.
