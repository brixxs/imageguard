# Keeping the pointer while removing its side marks

[Local plan](PLAN.md) · [Code](check.cjs) · [Measurements](results.json) · [Single-image comparison](../ends/REPORT.md) · [Follow-up using only two edges](BRIDGE.md)

**What improves if you know both private designs?** On two drawings, supplying both versions together kept all 176 measured pointer shafts above half of their reference contrast after conversion. Repairing the entire area reached by the resize and JPEG steps kept none above that threshold. Each method gave identical public pixels for its two calls.

There is a cost. Rebuilding the side marks from their surroundings reduced contrast at the edge of the shaft. With a stricter 90% requirement, just **2 of 176** shafts passed. An ordinary average of both images kept all 176 above 90% and came closer to the neutral drawing overall. That average still depends on the very pixels the editor is meant to leave out.

## What was measured?

We used the [rack](../../ends/captures/rack-neutral.png) and [console](../../ends/captures/console-neutral.png) from Study 09. Each has a separate neutral drawing with eight shafts and no side marks. These are the desired results for this test. Each A/B pair has opposite marks with a contrast of 24. We applied the same conversion to A, B and the neutral drawing. Only the scorer receives the neutral drawing.

All 48 transformed A/B PNGs and all 48 original eight-box history outputs matched the [earlier measurements](../ends/results.json) by file digest. Each product has three intermediate widths (640, 512 and 320 px) and four JPEG choices (none, 0.98, 0.90 and 0.75). Both native pairs are reported separately. Chrome used low smoothing, returning to 640 × 640 after any downsampling.

| Method | Input to each call | Region rebuilt from surrounding colors |
|---|---|---|
| History, 8 boxes | Either A or B alone | The entire projected footprint of eight rectangles covering both possible arms and the connecting shaft tips |
| History, 16 boxes | Either A or B alone | The entire projected footprint of sixteen separate arm rectangles |
| Consensus | The same two frames, in either order | Only the sixteen arm rectangles in final coordinates. Each pixel outside uses the two-frame midpoint, rounded down per channel. A difference beyond the declared footprint blocks export. |
| Midpoint | The same two frames, in either order | None. The entire image is averaged, rounding down per channel. |

For the first two methods we compared the outputs of separate single-frame calls. For the other two, we compared A/B with B/A. All 24 pairs matched for each method in both decoded RGBA and exact Chrome PNG bytes. Reordering the inputs to a symmetric function is a consistency check. It cannot establish that the same picture would result from any other set of designs.

## Converted pairs

Errors below are absolute RGB differences relative to the **transformed neutral drawing**, averaged per channel on the 0–255 scale. The full image has 409,600 positions. The arms occupy 896 positions and the shafts 768. Each of the 22 pairs contributes one output. The last two columns count shafts out of 176, repeating eight locations per image.

| Method | Mean area rebuilt | Full image error | Arm error | Shaft error | Peak error | At least 50% contrast | At least 90% |
|---|---:|---:|---:|---:|---:|---:|---:|
| History, 8 boxes | 12,519 | 0.47627 | 7.577 | 66.872 | 223 | 0 | 0 |
| History, 16 boxes | 12,519 | 0.47627 | 7.577 | 66.872 | 223 | 0 | 0 |
| Consensus | 896 | 0.03373 | 11.914 | 0.466 | 144 | 176 | 2 |
| Midpoint | 0 | 0.03040 | 10.392 | 0.466 | 23 | 176 | 176 |

Splitting each large rectangle into two produced exactly the same history PNGs on all 22 converted pairs. The projected regions met over the shaft tips again. Consensus had lower full-image error than both history methods on every converted pair. It beat the midpoint on all eight 320 px cases and lost on the other fourteen. Outside the arms, consensus and the midpoint agreed at every pixel. The maximum measured half-range there, rounded up, was 17. This bound concerns deviation from A and B outside the arms. It does not bound error against the neutral drawing or changes within the arms.

**How can the shaft errors match but the contrast differ?** We split each shaft into six 4 × 4 squares. For each square we subtract the average brightness of the two neighboring squares across the shaft, reversing the sign for the dark console pointers. The last square is beside the two arms. Rebuilding them can change the contrast even if the shaft itself is untouched. The weakest of the six ratios to the neutral contrast determines the score. That ratio ranged from 73.9% to 90.4% for consensus, 91.1% to 96.4% for the midpoint and −1.9% to 23.1% for the history methods. All neutral segments exceeded 104 levels. The neutral control passed and the flat control failed in every setting. This measures local continuity, without testing human vision.

### The rack at 512 px and JPEG quality 0.98

This is the [earlier failure case](../ends/REPORT.md) for a fixed 16 px margin. History repair rebuilt 14,688 pixels and its eight weakest-segment ratios were all below 17%. Consensus rebuilt 896 pixels and averaged the 1,785 positions with unequal values outside them. Its ratios ranged from 76.3% to 81.0%. The full-image errors were 0.35564 for history, 0.03074 for consensus and 0.02616 for the simple midpoint.

### Two native controls

| Method | Full image error | Arm error | Shaft error | Peak error | At least 50% of 16 | At least 90% of 16 |
|---|---:|---:|---:|---:|---:|---:|
| History, 8 boxes | 0.04713 | 4.039 | 20.425 | 203 | 0 | 0 |
| History, 16 boxes | 0.03124 | 14.280 | 0 | 134 | 16 | 0 |
| Consensus | 0.03124 | 14.280 | 0 | 134 | 16 | 0 |
| Midpoint | 0.02625 | 12.000 | 0 | 12 | 16 | 16 |

Without conversion, leaving the central 4 × 4 square out of each mask really did spare the shaft. In that case the sixteen-box repair and consensus agreed. The native midpoint leaves two half-contrast arms at each tip.

## What stays private?

Inverting every RGB byte inside the sixteen arm rectangles of both **decoded** inputs changed zero consensus output pixels in each of 24 tests. It changed all 896 arm positions in the ordinary midpoint each time. Altering one red value in the upper-left corner of B instead caused 24 refusals. Each disagreement lay outside the declared region.

These checks concern a fixed pair. For a common publication, always use the same complete set and the same public file regardless of which variant is selected. Changing an arm **before** compression may change positions outside the arm. Those positions can influence a consensus preview. A different set of candidates, a second publication or a contextual clue can disclose more. The visible designs remain copyable. There were no new screenshots, human tests or image generators in this comparison.

## Replay

From the repository root with Playwright and desktop Chrome installed, run

```sh
node research/halo/consensus/check.cjs --check
```

The check compares recorded measurements and file digests, including Chrome version and code hashes. We used Chrome 159.0.8154.113. For a new recording, replace `--check` with a fresh JSON path. Browser or codec changes can prevent a match to the original archive. In each row of [the data](results.json), `input` lists A, B and neutral PNG digests in that order. The score fields `total`, `arm` and `shaft` store sums before division by three channels and the corresponding number of positions.
