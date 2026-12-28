# Can one input hide all eight directions?

**On each of two synthetic instruments, all 256 private patterns produced the same public pixel array at contrast 24 and limit 12.** The two instruments have different public images. The editor received one frame at a time. The 512 primary calls all matched the corresponding archived preview, including its background. A single blemish broke this equality even when all reported counts looked successful.

[Study plan](PLAN.md) · [Source and controls](family.cjs) · [Measurements](family.json) · [Rack preview](captures/rack-shared.png) · [Console preview](captures/console-shared.png)

## Exhaustive check on fixed artwork

Each instrument has eight marks. The rack allows left and right branches, the console up and down. We varied each choice independently, holding the rest of the artwork fixed. The test rebuilt the eight branch areas from the [neutral screenshots](captures/) and [layout](layout.json), then checked that the two opposite designs and bright control exactly matched the archived PNGs after decoding. The renderer never receives the layout, other versions or an answer key.

For every pattern we checked all 1,638,400 RGBA bytes, an unchanged input, eight detected shaft rectangles, site counts and maximum absolute RGB change. The following results apply separately to each instrument. Contrast is the branch’s absolute difference from the uniform background in each RGB channel. The cap bounds how much the editor may change a channel.

| Contrast | Cap | Distinct inputs | Distinct outputs | Pixels changed per image | Maximum change |
|---:|---:|---:|---:|---:|---:|
| 24 | 12 | 256 | 1 | 896 | 12 |
| 24 | 11 | 256 | 256 | 0 | 0 |
| 5 | 3 | 256 | 1 | 896 | 3 |
| 48 | 24 | 256 | 1 | 896 | 24 |

The first row is the planned family check. The remaining rows are diagnostic controls. In total the four sweeps took 2,048 local renders. At 24/12 the editor changed 0.219% of each frame. A second pass on each archived public image left it unchanged.

Each branch covers 14 × 4 pixels. In these examples changing direction swaps the values within each of 56 mirrored pairs. Their rounded-up midpoint stays the same. Across eight branches that gives 448 pairs. At contrast 24 the smallest possible integer limit for a common value is 12. At 11 the editor skips all 448 unequal pairs and returns the original design. The successful public images have faint extensions on both sides. They differ from a picture with no extensions.

## A counterexample with perfect counters

We flipped only the first mark, then compared the two resulting previews. The results below were identical for the two instruments. Unless otherwise specified the contrast was 24 and cap 12. These tests are separate from the sweeps.

| Change to the test artwork | Sites | Skipped pairs | Different pixels between previews | Largest difference |
|---|---:|---:|---:|---:|
| Bright branch, contrast 96 and cap 24 | 8 | 448 | 112 | 96 |
| Contrast 25 | 8 | 448 | 112 | 25 |
| One marked sample with blue contrast 25 | 8 | 1 | 2 | 25 |
| One two-level fleck beneath one possible branch | 8 | 0 | 2 | 1 |
| One 13-level spot beside the midpoint of the first shaft | 7 | 0 | 112 | 24 |

The fleck is covered when the branch points one way and exposed when it points the other. That changes the sum in a single mirrored pair. Both runs reported 448 unequal pairs, zero skipped pairs, 896 changed pixels and a maximum change of 12. Their outputs still differed in two pixels. **Equal reports cannot establish equal public images.** Compare all bytes for every allowed design before relying on this property.

This result concerns exact decoded samples for two constructed families. It assumes there is no other information about the choice. It does not show that the changes escape human notice, that a service cannot copy the product or that ordinary photographs behave this way. The browser [capture series](capture.json) separately tests the two opposite patterns at three widths. We did not take three screenshots of every pattern.

## Reproduce

From the repository root, the first command verifies the pinned files and repeats all local sweeps and controls with Node. The optional second command adds desktop Chrome and the repository’s Playwright dependency. It compares 72 full input arrays against fresh [fixture drawings](fixture.js) at three contrasts. The subset covers both opposite patterns, all eight single-position flips from A and two alternating flips per product and contrast. We used Chrome 159.0.8154.113. Other browser versions can rasterize the background differently.

```sh
node research/ends/family.cjs --check
node research/ends/family.cjs --check --browser
```
