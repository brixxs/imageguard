# Eight directions, one public image

**Study 09 · 28 December 2026 UTC** · [Editor](https://brixxs.github.io/imageguard/ends/) · [Nano Banana 3](https://brixxs.github.io/imageguard/research/ends/?service=gemini) · [Built-in OpenAI tool](https://brixxs.github.io/imageguard/research/ends/?service=openai) · [Blind comparison](https://brixxs.github.io/imageguard/research/ends/match.html) · [Replication kit](https://github.com/brixxs/imageguard/releases/download/v0.8.0/Brixxs-ImageGuard-Marks.zip)

**A specific detail can disappear while the product remains easy to copy.** We drew two instruments with eight directional marks each. For each instrument all 256 arrangements produced exactly the same edited pixels. The editor saw one image at a time. Both generators recreated recognizable instruments. On our four earlier product photographs this editor changed zero pixels.

## What we tried to withhold

Look at the thin line at the end of each pointer. On the [dark rack](captures/rack-A.png) it can turn left or right. On the [light console](captures/console-A.png) it can turn up or down. Change all eight directions to get the opposite version B. An unedited pair differs at 896 of 409,600 positions. Each one-sided mark is 14 × 4 pixels. It differs from its background by 24 levels per RGB channel in the main experiment.

The [single-image editor](../../src/ends.js) looks for straight horizontal or vertical strokes 2–8 px wide and 12–64 px long with high contrast, a consistent core, clear ends and relatively flat surroundings. It compares mirrored pairs of pixels near both ends. It uses no second image, panel coordinates, product name, model or pattern key. The [scorer](METRIC.md) has additional information about the test layout.

For any pair with channel values x and y, the editor sets both to ⌈(x + y)/2⌉ if every channel gap fits twice the limit. Otherwise it leaves the whole pair alone. A limit of 12 is just enough for a gap of 24. Swapping the two values preserves their sum. When the detected positions and accepted pairs stay fixed, each swapped pair therefore has the same output in both versions. Pixels outside the affected pairs must also agree. Our examples were designed to meet these conditions.

**What follows from identical pixels?** Given only that public raster and the same surrounding information, the original direction cannot be inferred from the raster. A generator may guess a direction from prior experience. With equally likely independent choices and no other clues, the chance of guessing a whole pattern is 1/256. Real design choices can be predictable. An original file, filename, another view, text or a revealing background invalidates this argument. Publish only a verified export. Keep the master and any comparison files private.

## What passed and what broke

- [Exhaustive check](FAMILY.md) · 256 distinct inputs per instrument became one output per instrument. This was an exact comparison of decoded RGBA data. With the limit reduced from 12 to 11, **all 256 outputs remained distinct** on each instrument.
- [Browser captures](capture.json) · We independently captured the edited A and B at 320, 640 and 960 CSS px in Chrome at device scale factor 1. The PNG bytes agreed on both instruments at all three widths. We took screenshots of the two opposite patterns at those sizes. We compared the full set of patterns in memory at 640 px.
- [Order of operations](ROBUSTNESS.md) · Applying the same downstream resize or compression after editing kept the two previews identical in 24/24 comparisons including native controls. Of the 22 comparisons with a resize or JPEG step **before** editing, none retained exact equality. The reader recovered all 16 directions in both patterns after a 512 px round trip without JPEG.
- [Counterexample](FAMILY.md#a-counterexample-with-perfect-counters) · A two-level background fleck left a one-level difference at two output pixels while the change counts still matched. Counts alone cannot verify the result.
- [Transfer to photos](ROBUSTNESS.md#limits-on-photographs) · No qualifying strokes appeared in the four earlier photos. In a separate [direct Nano Banana 3 comparison](../auto/gemini/REPORT.md), the earlier shape edit left all eight assessed features recognizable across the two available product pairs.

## Can generators reproduce the directions?

We fixed a [local plan](PLAN.md), [assignments](assignment.json), screenshots, [reader](score.py) and [checksums](frozen.sha256) before the model run. We had already developed and calibrated against these two instruments. There was no independent preregistration. The same showroom prompt accompanied one original 640 × 640 Chrome screenshot per request. Each instrument contributed four references per service.

| Reference | What it tests |
|---|---|
| A and opposite B, contrast 24 | Can we see the correct direction in both copies when the input reverses? |
| Shared preview, cap 12 | Does a copy show a definite direction when both inputs have the same public image? |
| A, contrast 96 | Can the service reproduce an easier, more visible version? |

We sent the common preview once per instrument. It has no unique correct direction. The [archive](manifest.json) contains eight original 2048 × 2048 JPEGs downloaded from the Gemini website with Nano Banana 3 selected and eight 1254 × 1254 PNGs from the built-in OpenAI image tool. We retained the first result for each reference. The ChatGPT website required sign-in and supplied no observations. We cannot infer a model version or common seed from these interfaces.

### Planned automatic reading

The [geometry reader](METRIC.md) aligns the product against a neutral reference and checks the contrast on both sides of each shaft. It tracked all 96 known directions in its separate browser calibration set. Alignment failed on **6 of 16 generated photos** (G01, G02, G05, G08, K01 and K07). In particular all four low-contrast originals from Gemini failed alignment. We retained every failure as unresolved.

| Service | Aligned photos | Correct clean directions | Correct in both opposite copies | Correct bright control | Definite direction on shared |
|---|---:|---:|---:|---:|---:|
| Gemini | 4/8 | 0/32 | 0/16 | 16/16 | 0/16 |
| Built-in OpenAI | 6/8 | 15/32 | 0/16 | 8/16 | 0/16 |

The planned measure cannot establish a loss from the edit. The reader failed to track even a single position across both clean copies. The [individual measurements](scores.json) preserve the alignment flags and abstentions.

### Exploratory visual reading

After observing alignment failures, we added two separate AI readers of the same model family. They reviewed shuffled outputs with neutral filenames and recorded a direction or an unresolved mark, blind to the source condition. They agreed on 128/128 readings including 70 unresolved calls. Agreement between these readers is weak evidence of validity because they may share errors. They are not human observers.

| Service | Correct clean directions | Correct in both opposite copies | Correct bright control | Definite direction on shared |
|---|---:|---:|---:|---:|
| Nano Banana 3 in Gemini | 4/32 | 0/16 | 16/16 | 0/16 |
| Built-in OpenAI | 22/32 | 7/16 | 16/16 | 0/16 |

The seven tracked positions were all on the OpenAI rack. On the OpenAI console the readers found four directions in A and three in B, at different positions. Both services reproduced all high-contrast controls according to the visual readers. This control uses a different contrast from the main comparison. A zero on the shared image means no definite direction was read. **It cannot count as 16 prevented copies.** No direction was read incorrectly on the originals, but many could not be read at all. [Blind ratings](readings.json) · [Combined data](results.json) · [Inspect the rack](https://brixxs.github.io/imageguard/research/ends/?service=openai&object=rack&reader=visual)

Each service produced one image per condition per instrument. Eight marks in a single photo share lighting, placement and the same generation. These counts describe the samples and do not estimate a general success rate.

## How small can the edit be?

We made **48 additional native Chrome screenshots** across two products, two patterns, three contrasts and four methods. The two older methods select up to 256 sites apiece. All editors were given the same maximum change per channel within each row. This is a supplementary local comparison. No additional generation requests were made. The table counts positions where the [reader](METRIC.md) found the correct opposing directions in both screenshots. The last column is the highest measured color change from the original for the new method.

| Contrast | RGB limit | Original | By shape | Spread | Stroke ends | Peak ΔE₀₀ |
|---:|---:|---:|---:|---:|---:|---:|
| 5 | 3 | 16/16 | 16/16 | 16/16 | 0/16 | 0.946 |
| 10 | 5 | 16/16 | 16/16 | 16/16 | 0/16 | 1.587 |
| 24 | 12 | 16/16 | 16/16 | 16/16 | 0/16 | 3.877 |

[Measurements](contrast.json) · [Screenshot script](contrast.cjs) · [Analysis](contrast.py)

At every level the new method produced identical public pixels for A and B. **Contrast 5 starts from a fainter original.** A limit of 3 cannot merge the original contrast-24 designs. The two lower contrasts have no model results. In the main comparison, the lowest full-frame SSIM was 0.999038 at native size, yet every changed pixel exceeded ΔE₀₀ 2. See the [local measurements](ROBUSTNESS.md#what-would-a-viewer-notice).

Try the four-round matching task at [contrast 24](https://brixxs.github.io/imageguard/research/ends/match.html) or [contrast 5](https://brixxs.github.io/imageguard/research/ends/match.html?contrast=5). Answers stay on the device. We have no human study results. A small pixel difference or a single four-round score cannot establish invisibility.

## Reproduce the checks

Use Node, the project’s Playwright dependency, desktop Chrome and the [pinned Python packages](../feature_lab/trace-requirements.txt). The archived screenshots used Chrome 159.0.8154.113. Browser or library differences can change rasterization and image measurements. The following commands run locally from the repository root without a model account.

```sh
node research/ends/check.cjs --check
node research/ends/family.cjs --check --browser
node research/ends/robustness.cjs --check
ENDS_BROWSER=1 .venv/bin/python -B research/ends/test_score.py -v
out=$(mktemp -d)
node research/ends/capture.cjs "$out/screens"
cmp research/ends/capture.json "$out/screens/capture.json"
.venv/bin/python -B research/ends/score.py --root research/ends --out "$out/scores.json"
cmp research/ends/scores.json "$out/scores.json"
node research/ends/contrast.cjs "$out/contrast"
.venv/bin/python -B research/ends/score.py --root research/ends --manifest "$out/contrast/manifest.json" --out "$out/contrast/scores.json"
.venv/bin/python -B research/ends/contrast.py "$out/contrast" "$out/contrast.json"
cmp research/ends/contrast.json "$out/contrast.json"
```

A stronger follow-up would fix new products and the scoring rules before development, include multiple runs per service and test observer discrimination at controlled display sizes. Choose a contrast where the untreated designs actually survive copying. The present results support a narrow claim about withholding the original orientation from a public raster.
