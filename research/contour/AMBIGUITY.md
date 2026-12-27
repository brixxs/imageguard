# Can two different contours produce exactly the same public preview?

**Study 06 · Engineering check · 27 December 2026** · [Script](ambiguity.cjs) · [Measurements and hashes](ambiguity.json) · [Study design](PLAN.md)

Yes, for a specific definition of contour. Start with each unmodified 1024 × 1024 product image. Mark a pixel bright if its luma is at least 128. Along a row or column the boundary lies between consecutive pixels with different labels. We found **1,718 disjoint cells across the four images** where one such boundary could move by one pixel while the entire processed image stayed byte-identical.

## One example from the radio

Read three consecutive pixels starting at zero-based source position (249, 457), going right inside the star rectangle. Luma values below are rounded for display.

| Version | Left | Centre | Right | Boundary |
|---|---:|---:|---:|---|
| Original | 182.14 | 128.38 | 89.85 | Between centre and right |
| Alternative | 183.14 | 126.38 | 90.85 | Between left and centre |

The alternative adds 1, subtracts 2 and adds 1 in every RGB channel. Both inputs produce exactly the same 4 × 4 output. This example concerns a binary threshold crossing within the rectangle. It says nothing about whether the visible star lost a point.

## What survives a real Chrome screenshot?

Each alternative combines one accepted change per disjoint cell. The three right columns compare **unprocessed** original and alternative screenshots. Each entry counts **pixels with any RGB difference / pixels crossing the luma threshold**. The second count is a subset of the first. Resizing can create or remove crossings.

| Product | Selected cells | Cells with qualifying edge | Moved crossings at source | 320 px | 640 px | 960 px |
|---|---:|---:|---:|---:|---:|---:|
| Radio | 6,099 | 1,473 | 335 | 167 / 6 | 701 / 17 | 1,563 / 31 |
| Suitcase | 2,030 | 293 | 66 | 30 / 1 | 131 / 1 | 317 / 8 |
| Trainer | 5,937 | 3,295 | 868 | 461 / 18 | 1,674 / 61 | 3,773 / 95 |
| Espresso machine | 5,106 | 1,338 | 449 | 203 / 5 | 938 / 33 | 2,003 / 45 |

After running **medium** independently on each source, all four pairs of full-size RGBA arrays and canvas PNGs matched exactly. All **12 pairs of processed browser screenshots** also matched byte for byte. The original clean and processed screenshot hashes agreed with the [existing capture log](capture.json) at every size. The same four images recur at three sizes.

## Why these alternatives work

1. Use the same [rectangles](targets.json), decoding and complete 4 × 4 cells as [the main study](capture.cjs). Count overlapping cells once per product. Per-detail counts include shared cells, identified separately in the JSON. The screw box sits inside the espresso dial box.
2. Search consecutive horizontal and vertical triples inside each cell. Qualifying edges have endpoint lumas at least 32 levels apart, on opposite sides of 128. Luma is the [renderer’s](../../src/contour.js) weighted sum `(54R + 183G + 19B) / 256`, before rounding.
3. Add `[t, −2t, t]` in all three channels, trying nonzero integer magnitudes 1 through 6. Reject channel overflow, any endpoint label change and any candidate that leaves the centre label unchanged. The largest source change is 12 levels per channel.
4. The shifts sum to zero. Their position-weighted sum along the triple is also zero because `0t − 2t + 2t = 0`. The perpendicular coordinate is constant. Thus the mean and both first moments stay fixed, as do the predicted luma plane and quantisation step. Residuals may still change bins. Keep a candidate only after directly comparing all 64 output bytes with the original cell.
5. The renderer processes cells independently with fixed boxes. Every accepted change can therefore be switched on or off independently. For the trainer alone, at least **2⁸⁶⁸ different binary source maps** share one processed raster. This is a counting argument. We rendered the original and the combined alternative per product.

These are deliberately constructed variants of real inputs. No probability distribution over natural photographs follows from the count. The exact source map is ambiguous given only the preview, but context may predict it well. The experiment neither measures human discrimination nor establishes that a generator will miscopy a named feature. The alternatives were evaluated locally and never sent to the generators.

## Reproduce offline

With the project's Playwright dependency and Chrome installed, run from the repository root with a fresh output directory.

```sh
node research/contour/ambiguity.cjs .lab/contour-proof
cmp .lab/contour-proof/ambiguity.json research/contour/ambiguity.json
```

The script writes 48 PNG screenshots and a JSON record. It checks full-image equality after processing, both in memory and in the captured PNG files. Browser changes can affect rasterisation, PNG compression and the recorded version. A different hash across machines warrants checking the within-run equality results separately.
