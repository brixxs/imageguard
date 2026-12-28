# The 13 pixels outside a generous mask

[Local plan](PLAN.md) · [Run the comparison](check.cjs) · [Measurements and hashes](results.json) · [Earlier experiment](../../ends/ROBUSTNESS.md)

The rack has eight pointers. Each can turn left or right at the tip. Start with two opposite patterns, reduce each to 512 px, save as JPEG at quality 0.98 in Chrome and enlarge to 640 px. Cover both possible tips plus 16 px on every side. **Thirteen pixels still differ outside the masks.** Since the repair uses the surrounding colors, this small discrepancy grew to 133 differing pixels in the final pair. The files were distinguishable even in screenshots at 320 px.

Following the actual conversion steps placed the masks differently. They covered 14,688 pixels instead of 18,432 on this example. The two exports matched byte for byte. In the A preview all four upper pointer shafts disappeared. The two central upper rims blurred and the four lower pointers shortened. A color channel changed by as much as 222 levels out of 255.

## The full comparison

The [earlier automatic filter](../../../src/ends.js) left differences in all 22 converted pairs. This follow-up gives the [new renderer](../../../src/halo.js) eight predetermined source rectangles and tests three ways to expand them. Both designs use the same coordinates. Each rectangle includes the last 4 × 4 square of the shaft and both possible 14 × 4 extensions, rotated for the console. Choosing a box around only the true direction would reveal part of the answer.

| Method on the 22 converted pairs | Identical exports | Identical screenshot pairs | Mean area excluded | Mean positions changed | Mean absolute channel change | Largest change |
|---|---:|---:|---:|---:|---:|---:|
| Unedited inputs | 0/22 | 0/66 | 0 | 0 | 0 | 0 |
| Tight rectangles | 0/22 | 0/66 | 1,024 | 874 | 0.048 | 199 |
| Fixed 16 px extra on each side | 21/22 | 63/66 | 18,432 | 16,068 | 0.374 | 197 |
| Follow the actual steps | 22/22 | 66/66 | 12,519 | 11,156 | 0.490 | 223 |

The separate two unconverted pairs matched after all three edits and differed before editing. We checked all 48 transformed input PNGs against the [Study 09 hashes](../../ends/robustness.json), including the four native inputs. The 576 new Chrome captures cover both patterns, all four conditions and three CSS widths (320, 640, 960) at device scale 1. Each reported export match requires equality of both the decoded arrays and the encoded PNG bytes. Screenshot matches use exact PNG bytes.

**Less area can still mean more damage.** Across the 22 conversions the history method excluded 32% fewer positions on average than the fixed mask, while its mean absolute channel change was 31% larger. The latter averages over all 44 edited frames, all 409,600 positions and three RGB channels, so even the highest mean hides severe local changes. Excluded counts include positions that happened to retain their original value. The history method changed between 1,524 and 25,674 positions per converted image.

## Where the difference traveled

Each cell gives rack / console. The minimum uniform padding is measured **after** comparing both transformed inputs. It is the greatest distance from any differing pixel to its nearest box, taking the larger horizontal or vertical distance. It describes these particular pairs. The renderer never sees this measurement.

| Intermediate width | JPEG quality | Smallest uniform padding in final pixels | Positions excluded using history | Positions still different after tight repair |
|---:|:---:|---:|---:|---:|
| 640 | None | 0 / 0 | 1,024 / 1,024 | 0 / 0 |
| 640 | 0.98 | 7 / 6 | 7,200 / 7,200 | 698 / 698 |
| 640 | 0.90 | 7 / 7 | 7,200 / 7,200 | 1,773 / 1,592 |
| 640 | 0.75 | 7 / 7 | 7,200 / 7,200 | 2,183 / 2,112 |
| 512 | None | 2 / 2 | 2,304 / 2,304 | 1,552 / 1,616 |
| 512 | 0.98 | 18 / 9 | 14,688 / 12,288 | 2,697 / 3,474 |
| 512 | 0.90 | 8 / 9 | 14,688 / 12,288 | 3,179 / 5,429 |
| 512 | 0.75 | 8 / 9 | 14,688 / 12,288 | 3,338 / 5,320 |
| 320 | None | 2 / 2 | 2,592 / 2,960 | 1,980 / 1,664 |
| 320 | 0.98 | 14 / 16 | 21,280 / 25,760 | 4,489 / 4,280 |
| 320 | 0.90 | 14 / 16 | 21,280 / 25,760 | 5,886 / 5,766 |
| 320 | 0.75 | 14 / 16 | 21,280 / 25,760 | 6,308 / 6,346 |

At 320 px with JPEG the history masks were larger than the fixed ones for both instruments. A uniform margin of 18 px would have covered every observed difference across this test using 21,760 positions per image. That margin was learned from these results. It has no demonstrated guarantee for another photograph, decoder or sequence of operations.

## Scope and replay

The two synthetic instruments recur throughout the test. The marks have a 24-level contrast and known placement. A and B differ in exactly 896 original positions. Here each edit replaces entire regions after processing. Study 09 instead looked for strokes automatically and limited channel changes to 12. The results answer different questions. Matching the two outputs hides their distinction under the conditions tested. It leaves the visible product available for copying. Different outputs alone do not demonstrate that a viewer or model can read the original directions.

Run from the repository root with the project's Playwright dependency and desktop Chrome. We used Chrome 159.0.8154.113 with canvas smoothing set to low. A browser or codec change can alter exact raster and PNG hashes. The script checks the original study's transformed input hashes before counting any matches. Only measurements and digests are retained.

```sh
node research/halo/ends/check.cjs --check
```

To write a new result instead, pass the path to a fresh JSON file in place of `--check`.
