# Which edges should fill the hole?

[Follow-up plan](BRIDGE-PLAN.md) · [Renderer](bridge.js) · [Test](bridge.cjs) · [Measurements](bridge.json) · [Original comparison](REPORT.md)

The pointer is bright on a dark dial. To remove the tiny marks at its tip, the [first pair renderer](../../../src/halo-consensus.js) brought in colors from four sides of each 14 × 4 hole. One of those sides was the bright pointer itself. The neighboring pixels got brighter, weakening the contrast at the tip.

We tried a simple change. Fill each column from the two pixels immediately above and below the hole. For a vertical hole, fill each row from its left and right neighbors. Use linear interpolation, rounding each channel to the nearest integer with halves up. The anchors come from the common midpoint image outside all selected rectangles. The shaft no longer contributes directly through the short end of a rectangle.

## What changed on the drawings?

On the 22 converted pairs, the new fill had lower mean absolute error than both earlier pair approaches **in every setting**, for the complete image and the 896 arm positions. All 176 shaft measurements retained at least 98.25% of the reference contrast on their weakest segment. These are repeated measurements on two drawings, with the same positions and settings that motivated the change.

| Method | Full image error | Arm error | Shaft error | Peak error | Shafts at or above 90% | Rebuilt pixels |
|---|---:|---:|---:|---:|---:|---:|
| Midpoint everywhere | 0.03040 | 10.392 | 0.466 | 23 | 176/176 | 0 |
| Consensus with four-sided repair | 0.03373 | 11.914 | 0.466 | 144 | 2/176 | 896 |
| Consensus with two-sided interpolation | 0.01474 | 3.233 | 0.466 | 47 | 176/176 | 896 |

Error is the mean absolute difference per RGB channel from the matching neutral drawing after the same resizing and JPEG steps. Peak is the largest individual channel error. Outside the arms, all three outputs matched exactly. The new fill had **higher peak error** than the ordinary midpoint on 17 of 22 pairs, including all 16 resized pairs and the rack at 640 px with JPEG quality 0.75. Its peak was also worse than four-sided repair on the 320 px rack without JPEG and at 0.98 and 0.75. For the last case the respective peaks were 47 for two sides, 35 for four sides and 15 for the midpoint.

The two unconverted controls were separate. Both new PNGs matched the neutral PNGs exactly. The two artificial instruments had uniformly painted backgrounds around their marks, a particularly favorable case for interpolation.

For all 24 settings we confirmed order invariance of complete RGBA arrays and exact Chrome PNG bytes. Replacing both sets of decoded arm values by their inverses changed zero output pixels with the new fill and 896 positions with the ordinary midpoint, every time. Each single-pixel disagreement in the upper-left corner caused a refusal. These checks cover one fixed pair per setting. They cannot rule out a clue in the surrounding pixels, or in a release computed from another pair of designs.

## A counterexample on a sharp edge

Take two identical copies of a black-and-white step. Select a 12 × 4 area across the edge. Inside the rectangle the rows have intensities 0, 0, 255 and 255. The two-sided fill changes them to 51, 102, 153 and 204. **All 48 selected pixels change even though the two inputs agree.** The ordinary midpoint leaves this step intact. Inspect the new fill before use, particularly on patterned, textured or sharply divided backgrounds.

On a linear gradient the test recovered the 37 selected positions exactly across both orientations. For squares, overlapping boxes, out-of-frame anchors or anchors covered by another box the renderer retains four-sided repair. Nine fallback checks compared the result to the original renderer. No person, external model or independent photograph was tested.

## Reproduce

Run both scripts from the repository root with desktop Chrome and the project's Playwright dependency. The second uses the same conversion and scoring functions as the first, checks the controls against the original results, and stores the alternative outputs separately. The original measurements were replayed after sharing the harness. Only the script digest changed in the first JSON file.

```sh
node research/halo/consensus/check.cjs --check
node research/halo/consensus/bridge.cjs --check
```

In the [follow-up data](bridge.json) the two `reports` entries describe A/B and B/A. Changed counts refer to the first image, so they can differ although the published pixels match. The [first data file](results.json) contains the matching controls and neutral reference digests.
