# Does each pointer follow its source?

**Study 07 · Automatic reading rule** · [Implementation](score.py) · [Controls](test_score.py) · [Templates](templates.json)

A convincing recreation can contain a plausible but incorrect knob. At one position, a generator that always draws an L can match one of the two sources. To count as **tracked** here, the mark must be read correctly on **both** outputs as the source switches direction. The unit is a position on a paired design. The eight positions share the same two image generations.

The reader was calibrated on the supplied screenshots and synthetic changes. The implementation was fixed locally without examining the generated copies. The SHA-256 of that file is `db197baa6d92fb3aa4c155acc6b8e33e3892610a073decdfa364724e3dea3013`. This is a local audit record. It provides no independent timestamp.

## Reproduce the measurement

Use the [pinned Python environment](../feature_lab/trace-requirements.txt) and run from the project root. The example below shows a JSON array with one record per generation.

```json
[
  {"id":"a1","scale":"fine","variant":"A","mode":"medium","repeat":1,"service":"example","output":"outputs/a1.png"},
  {"id":"b1","scale":"fine","variant":"B","mode":"medium","repeat":1,"service":"example","output":"outputs/b1.jpg"}
]
```

Files are relative to the manifest. Choose unique string IDs. Use `large` or `fine`, `clean` or `medium`, and matching positive integer repeat IDs for each pair. The reader pairs by service, scale, mode and repeat, which defaults to 1. Capture both variants with the same prompt and retain the first generation for each slot. Keep refused and inaccessible requests in an independent log. A missing file path yields an input error.

```sh
.venv/bin/python -B research/twins/score.py --manifest research/twins/manifest.json --out .lab/readings.json
.venv/bin/python -B research/twins/test_score.py -v
```

The optional commands below test three widths with fresh browser captures. Choose a new directory.

```sh
node research/twins/capture.cjs .lab/twins-check
TWINS_CAPTURE_ROOT=.lab/twins-check .venv/bin/python -B research/twins/test_score.py -v
```

The scorer works offline and requires a new output file. Use only a trusted local manifest. The program opens the referenced files. The JSON result includes image hashes, alignment scores, positions, individual calls, failed gates and the paired outcomes. Repeated files within a scored pair are flagged as `same_file` and should be investigated before interpretation.

## How a mark is read

1. **Place the whole instrument.** Decode an opaque still image, respect EXIF orientation, convert to 8-bit grayscale and resize the long side to 640. Pad a non-square image with black, marking padding invalid. At quarter resolution, compare to the panel interior of the same clean fine A image for every condition. Blank a radius of 27 px on that reference before smoothing. Exclude the central 34 px of every knob from the panel mask, including both candidate directions. Search scales 0.55 through 1.125 by 0.025 and rotations −4°, −2°, 0°, 2°, 4°. Select the translation, scale and rotation with the largest masked zero-mean normalized cross-correlation (NCC). Require at least 0.45.
2. **Locate the rims.** On the aligned 640 grid, compare the ring at radii 34 through 52 px around each nominal position, with integer shifts of up to nine pixels per axis. The best match must be internal to that search, have NCC at least 0.45, and have a fully sampled search area. Interpolate the peak on both axes with a three-point parabola, capped at half a pixel. Require at least six valid rims overall. A failed rim in an otherwise valid panel yields an unknown mark. The registration mask is fixed in source coordinates. Large deformations may move unrelated output structure into it.
3. **Measure each shape once at that location.** The eight boxes and nominal size are supplied. There is no search for a position or size giving a preferred direction. At each position, the two clean 640 px captures provide both direction templates. Let `a` and `b` be the 20th percentile of their pointwise minimum and the 95th percentile of their maximum. For contrast `d = b − a`, use the pixels where both are below `a + 0.15d` as background and both above `a + 0.65d` as common stem. Exclusive foot pixels have directional brightness difference above `0.5d`. Subtract the median candidate background from the mean candidate brightness of each support.
4. **Allow abstention.** The higher full-box NCC selects a tentative L or R. Require that NCC ≥ 0.55, the gap to the other NCC ≥ 0.16, and stem and chosen foot contrasts ≥ 28 and ≥ 24 grayscale levels respectively. The chosen foot must be at least 20 levels brighter than the opposite one. Otherwise return `?`. These fixed cutoffs have no probability calibration. The actual A/B assignment is used only after classification.

## Pair rules

| A and B at a single position | Category |
|---|---|
| Both calls match their respective opposite targets | tracked |
| Both calls are L or both are R | constant_L or constant_R |
| Both calls oppose their respective targets | inverted |
| At least one unknown call on a registered pair | uncertain |

Each valid pair has eight outcomes. With independent fair guesses and no abstentions, expected tracking would be 2/8, versus 50% expected accuracy on single marks. Those assumptions need not hold. A repeated template could show a systematic direction bias. Never treat eight positions as eight independent generations. An incomplete pair, read failure or registration failure has no pair score. An unknown means the reader could not make a supported decision. It does not establish a lost design feature. To claim a detrimental change, compare a tracked clean position with its corresponding treated position, report reverse cases and uncertainty, then verify the visible geometry separately.

## Known-answer tests and limits

Tests ran on OpenCV 5.1.0, NumPy 2.3.5 and Pillow 13.0.0. These are calibration checks on the fixture, including the clean references used to make the templates. They do not measure accuracy on generated or human-rated images.

| Check | Observation |
|---|---|
| 2 scales × 2 variants × 2 modes × 3 screenshot widths | All 192 directions recovered. At 640 px, A/B rim offsets agreed to 0.00001 px within each mode and size. |
| Four clean sources, each translated by (+9, −7), scaled to 87%, rotated 2.6° at 89%, enlarged to 1254 px, or JPEG-compressed at quality 70 | 160/160 recovered across these controlled transformations. |
| All left, all right and an alternative unbalanced pattern, at both scales | 48/48 recovered. The reader does not enforce four marks of each direction. |
| Each mark erased, reduced to the common stem or given both feet, at both scales | 48/48 unknown. Erasing only knob 3 yielded an unknown there and 7 correct elsewhere at each scale. |
| Four unrelated product screenshots | All rejected at registration. |
| Move only a 44 × 44 patch around each mark to the right, holding rims fixed | A one-pixel shift retained all calls. With two pixels, 16/16 large calls still matched but 16/16 fine calls became unknown. |

**The two-pixel result matters.** A clear but slightly displaced mark can fail. The reader assumes nearly frontal presentation, a recognizable panel, a light pointer on a dark face, and the original approximate layout. Contrast changes, viewpoint, resizing or a different knob design can affect the measurements. The paired score cannot by itself establish failure to copy, imperceptibility or an effect on an unseen design.
