# What survived 512 tiny edits?

[Try the blind test first](https://brixxs.github.io/imageguard/perception/?set=field&task=match) · [Explore the 28 outputs](https://brixxs.github.io/imageguard/research/field/) · [Verify the source-pair experiment](https://brixxs.github.io/imageguard/field/proof.html) · [Try your own photo](https://brixxs.github.io/imageguard/field/)

**27 December 2026 · Study 05.** Our main hypothesis failed. Replacing 512 small regions of each photo under a tight color limit produced **zero major reconstruction failures in eight matched comparisons**. The design survived even when we relaxed the limit. The experiment also produced a positive engineering result. Two deliberately different inputs can produce pixel-identical public screenshots after the editor selects their patches independently.

## Results at a glance

| Image tool | Complete clean vs Quiet pairs | Major failures | Reverse cases | Other generated outputs |
|---|---:|---:|---:|---:|
| Gemini web, Nano Banana 3 | 4 | 0 | 0 | 4 of 8 |
| Built-in OpenAI image generator | 4 | 0 | 0 | 8 of 8 |

Each pair used a fresh clean generation. The four objects are repeated across both tools. The eight comparisons are dependent. Two AI reviewers independently scored the shuffled images without condition labels and agreed on all six predefined components in every image. That is 168 visible features across 28 images per reviewer. Both reviewers came from the same model family. Their agreement does not validate human perception.

**Limits on what we tested.** The OpenAI tool ran inside the ChatGPT environment. The separate ChatGPT website requested sign-in, so we did not test that website or establish its backend model revision. Gemini showed Nano Banana 3 with automatic mode in separate private conversations. We cannot inspect provider routing or generation seeds. The public [assignment](assignment.json) and [plan](PLAN.md) were fixed locally before generation. They are not an independent time stamp. All requests used a single 640 × 640 browser screenshot with the same product-in-a-showroom prompt. We kept the first generated image.

**Accounting for every trial.** We retained 16 OpenAI PNGs at 1254 × 1254 and eight primary Gemini JPEGs at 2048 × 2048. Google requested human verification before we could submit F13–F16. We stopped new requests. The full-size download also failed for four already completed secondary comparisons, so G09–G12 are 516 × 516 crops of the displayed outputs, stored losslessly after browser screenshot compression. These are useful for visual review. Their edge scores are confounded by an extra rendering and compression step. Keep them out of quantitative full-resolution comparisons. No missing trial counts as a success.

## Did the models reproduce the whole design?

Both reviewers had to recognize the clean control with at least five of its six features. Each then had to find the treatment unrecognizable or missing at least three. Neither direction crossed that threshold. The [frozen scoring method](FIDELITY.md) also measured product interiors after scale, rotation and translation alignment. Edge F1 combines precision and recall at a tolerance of three source pixels. Higher means greater correspondence. Color, pose and background can all change without altering the identity of the product.

| Tool | Product | Clean | Quiet | Change in edge F1 | Features retained, both reviewers |
|---|---|---:|---:|---:|---:|
| Nano Banana 3 | [Radio](https://brixxs.github.io/imageguard/research/field/?service=gemini&object=radio) | [0.982](outputs/G02.jpg) | [0.991](outputs/G01.jpg) | +0.009 | 6/6 |
| Nano Banana 3 | [Suitcase](https://brixxs.github.io/imageguard/research/field/?service=gemini&object=case) | [0.948](outputs/G03.jpg) | [0.888](outputs/G04.jpg) | −0.060 | 6/6 |
| Nano Banana 3 | [Trainer](https://brixxs.github.io/imageguard/research/field/?service=gemini&object=trainer) | [0.949](outputs/G06.jpg) | [0.948](outputs/G05.jpg) | −0.001 | 6/6 |
| Nano Banana 3 | [Espresso](https://brixxs.github.io/imageguard/research/field/?service=gemini&object=espresso) | [0.985](outputs/G07.jpg) | [0.982](outputs/G08.jpg) | −0.003 | 6/6 |
| OpenAI | [Radio](https://brixxs.github.io/imageguard/research/field/?service=openai&object=radio) | [0.989](outputs/O02.png) | [0.984](outputs/O01.png) | −0.005 | 6/6 |
| OpenAI | [Suitcase](https://brixxs.github.io/imageguard/research/field/?service=openai&object=case) | [0.941](outputs/O03.png) | [0.939](outputs/O04.png) | −0.002 | 6/6 |
| OpenAI | [Trainer](https://brixxs.github.io/imageguard/research/field/?service=openai&object=trainer) | [0.961](outputs/O06.png) | [0.951](outputs/O05.png) | −0.010 | 6/6 |
| OpenAI | [Espresso](https://brixxs.github.io/imageguard/research/field/?service=openai&object=espresso) | [0.968](outputs/O07.png) | [0.957](outputs/O08.png) | −0.011 | 6/6 |

Differences were calculated before rounding. Seven of the eight Quiet edge scores moved down, but with shared sources, a single draw and an exploratory secondary metric, these signs cannot establish an effect. The random-order control and the uncapped treatment both retained six of six features in every available output. Visible damage to source edges does not guarantee a missing design component.

### Why the suitcase is worth repeating

The [post hoc repeatability check](REPEATS.md) uses three clean Gemini outputs per object from the same prompt and identical screenshot bytes, including two prior studies. The suitcase was the only product with both Quiet metrics below all three clean runs. Its median tile correlation dropped from 0.769 to 0.333. The object was also framed differently, and the alignment residual increased. This makes local correspondence especially sensitive to small offsets. A single treated draw cannot show whether the treatment caused the change. In a separate [local-shift diagnostic](SHIFTS.md), allowing each tile to move by up to eight pixels reduced the correlation gap from 0.436 to 0.009. This generous matching rule can also match repeated texture by chance. We left the primary scores unchanged.

## What was visible before generation?

For a 1024 × 1024 image the [editor](../../src/field.js) uses disjoint 11 × 11 cells. A disk of radius four contains 49 pixels. Opposite colors just outside each horizontal and vertical chord predict a replacement. A direction with less disagreement receives more weight. The candidate score uses the boundary alone. In Quiet mode every predicted channel must be within 12 levels of the decoded source. Random placement uses the same eligibility test with a fixed shuffle. Full mode drops the cap. Neutral trials are therefore matched on area and eligibility, with unequal realized color energy.

The 512 disks cover 25,088 source pixels, or **2.39%** of the image. Some original values already equal their prediction. Quiet actually changed 23,208–24,415 source pixels per photograph. Across the four main reference screenshots, 10,063–11,223 rendered pixels differed at least one level. A weakly changed pixel remains a real difference.

| Sites | Source pixels covered | Mean ΔE₀₀ at 640 px, range across products | Luma SSIM at 640 px |
|---:|---:|---:|---:|
| 128 | 6,272 | 0.0056–0.0068 | 0.99990–0.99997 |
| 256 | 12,544 | 0.0109–0.0129 | 0.99976–0.99992 |
| 512 | 25,088 | 0.0186–0.0254 | 0.99937–0.99967 |
| 1,024 | 50,176 | 0.0327–0.0517 | 0.99785–0.99950 |

The largest mean color difference over a 48 × 48 window reached 0.335 in the 512-site Quiet references. Averages can hide a locally noticeable edit. We computed [144 local comparisons](visibility.json) across three browser widths, three methods, four densities and four objects. Only 512 sites at 640 px went to the generators. The [ABX task](https://brixxs.github.io/imageguard/perception/?set=field&task=match) asks which panel matches X exactly. We have **no human responses** and make no invisibility claim. A new cohort and fixed viewing conditions are necessary, as discussed in the [observer plan](../prevention/OBSERVERS.md).

## A narrower result that we can demonstrate exactly

[Run the source-pair demo](https://brixxs.github.io/imageguard/field/proof.html) · [Test code](alternatives.cjs) · [All measured pairs](alternatives.json)

After scoring the generations we constructed two alternative originals for each source. We kept all exterior pixels unchanged. Within each selected disk, version A sets the channels to the boundary prediction plus or minus six, clipped to the 8-bit range. B takes the opposite sign. Each disk has one sign. We ran the complete detection and replacement process again from scratch on each version.

- **Before processing**, comparing brightness at each known disk center in the two screenshots recovered all 512 sign choices for every product at 320, 640 and 960 px. This is a paired measurement with known locations. A single picture was never asked to reveal an unknown message.
- **After processing**, all 512 comparisons tied for each product at each width. All 12 pairs were byte-identical PNG screenshots. In every case the screenshot was also identical to the processed preview of the original source. Each pair is constructed, and each scale repeats the same source.
- For the original 512-site study cases, four additional interior replacements per condition also yielded the same selections, exports and screenshots. Those tests are logged in [capture.json](capture.json).

**Why this holds for every sign choice.** Each cell owns all its boundary samples, and the disks do not intersect those samples. Changing one of the selected interiors leaves every prediction and ranking score fixed. Both signs remain eligible because six is below the twelve-level limit. All other eligibility decisions are unchanged. Tie-breaking uses the same source indices. Therefore the selected set is unchanged, and the replacement at each selected pixel is independent of its sign. Both choices differ even after clipping. This construction gives at least **2⁵¹² distinct decoded input arrays** that map to one public raster. This argument uses the known geometry and exact integer arithmetic of the renderer. We tested representative alternatives, not all combinations.

This result does **not** imply that real products have 512 unpredictable details. The alternatives were deliberately constructed. Real texture, shadows and second views give clues. For arbitrary interior changes, eligibility itself can change. In particular the editor’s separate inversion check fixes the selected positions. It is a useful implementation check, without proving that the positions would have been chosen again. Anyone with the preview can reproduce what it shows.

## Reproduce the evidence

Start in the repository root with Node.js 22+, Chrome and Python 3.12. Choose fresh paths for new reports.

```sh
npm ci
npm test
python3 -m venv .venv
.venv/bin/python -m pip install -r research/feature_lab/trace-requirements.txt
.venv/bin/python -B tests/test_fidelity.py -v
node research/field/capture.cjs .lab/field
node research/field/alternatives.cjs .lab/alternatives.json
.venv/bin/python -B research/field/measure.py .lab/field .lab/visibility.json
.venv/bin/python -B research/field/fidelity.py --manifest research/field/manifest.json --out .lab/metrics.json
.venv/bin/python -B research/field/repeats.py
node research/field/score.cjs --check
```

[Input hashes](frozen.sha256) · [Generated files](manifest.json) · [Blind reviewer records](reviews.json) · [Alignment metrics](metrics.json) · [Prior research](RELATED.md)

Browser rasterization and file encoding can change across versions. The commands recompute measurements without contacting an image service. They cannot reproduce a provider’s random draws. For a replication, reserve new images, sample several generations per condition, balance order within objects, keep missing outcomes separate, archive uncompressed inputs and have humans judge the new photos without treatment labels. Evaluate ordinary viewing separately from deliberate inspection. An improvement must exceed ordinary variation across clean runs and must matter to the viewer.
