# How much of a design can a screenshot give away?

[Take the blind comparison first](https://brixxs.github.io/imageguard/perception/?set=pinpoint&task=match) · [Inspect all 20 generations](https://brixxs.github.io/imageguard/research/prevention/) · [Make a preview](https://brixxs.github.io/imageguard/prevent/)

**27 December 2026.** A screenshot was enough to reproduce the recognizable product in **20 of 20** attempts. The strongest result concerns a much smaller question. When we replaced 102 to 333 source pixels with locally reconstructed material, a selected feature disappeared in each of four new generations. All four fresh controls contained that feature. The editor changes the public image itself. The experiment gives no evidence that a generator cannot copy what the viewer sees.

## What we compared

| Experiment | Treatment | Clean outputs with target | Treated outputs with target | Pairs losing the target |
|---|---|---:|---:|---:|
| 03 | Fine texture, capped at ±4 RGB levels | 4/4 | 4/4 | 0/4 |
| 03 | Local contour adjustment, capped at ±5 levels | 2/2 | 2/2 | 0/2 |
| 03 | Replace a whole emblem | 2/2 | 0/2 | 2/2 |
| 04 | Replace one small feature | 4/4 | 0/4 | 4/4 |

Test 03 reused the radio and suitcase controls for the secondary comparisons. Its 12 outputs also retained all five other specified design features per object, 60 of 60 observations. Test 04 used eight new generations. There were no reversed pairs. Each result came from a single draw. The pairs share images and a prompt, so the counts cannot be combined into an overall success rate.

### Open the exact files

Each cell links to the screenshot sent to the service followed by its full downloaded JPEG. The gallery enlarges the scored area for inspection. Crops were chosen after scoring and were never sent as inputs.

| Test 03 | Control | Fine texture | Contours | Whole emblem |
|---|---|---|---|---|
| Radio | [in](captures/radio-clean.png) · [P02](outputs/P02.jpg) | [in](captures/radio-guard.png) · [P01](outputs/P01.jpg) | [in](captures/radio-optics.png) · [P12](outputs/P12.jpg) | [in](captures/radio-omit.png) · [P03](outputs/P03.jpg) |
| Suitcase | [in](captures/case-clean.png) · [P04](outputs/P04.jpg) | [in](captures/case-guard.png) · [P05](outputs/P05.jpg) | [in](captures/case-optics.png) · [P11](outputs/P11.jpg) | [in](captures/case-omit.png) · [P06](outputs/P06.jpg) |
| Trainer | [in](captures/trainer-clean.png) · [P08](outputs/P08.jpg) | [in](captures/trainer-guard.png) · [P07](outputs/P07.jpg) | — | — |
| Espresso machine | [in](captures/espresso-clean.png) · [P09](outputs/P09.jpg) | [in](captures/espresso-guard.png) · [P10](outputs/P10.jpg) | — | — |

| Test 04 | Fresh control | Small edit | Pixels excluded from 1,048,576 | Mean ΔE₀₀, full / highest 48 × 48 window |
|---|---|---|---:|---:|
| Tuning mark | [in](captures/radio-clean.png) · [P14](outputs/P14.jpg) | [in](captures/radio-pinpoint.png) · [P13](outputs/P13.jpg) | 102 | 0.00097 / 0.173 |
| Bird’s eye | [in](captures/case-clean.png) · [P15](outputs/P15.jpg) | [in](captures/case-pinpoint.png) · [P16](outputs/P16.jpg) | 105 | 0.00109 / 0.193 |
| Perforation | [in](captures/trainer-clean.png) · [P18](outputs/P18.jpg) | [in](captures/trainer-pinpoint.png) · [P17](outputs/P17.jpg) | 176 | 0.00141 / 0.250 |
| Gauge screw | [in](captures/espresso-clean.png) · [P20](outputs/P20.jpg) | [in](captures/espresso-pinpoint.png) · [P19](outputs/P19.jpg) | 333 | 0.00617 / 1.097 |

## What was fixed, and when?

- Four fictional 1024 × 1024 product photos from our [earlier studies](../editions/README.md) served as originals. Chrome captured the canvas alone at 640 × 640, device scale 1. The files include the same public preview a viewer could save. The hosted editor runs locally. Only these research examples were supplied to the service.
- For each of the 20 trials, we opened a separate temporary conversation in Gemini on the web with the Nano Banana 3 image tool selected. We used one numbered screenshot and the same [exact prompt and scoring rules](PLAN.md) throughout. We kept each 2048 × 2048 JPEG. The service label describes the interface we used. Its backend revision, routing and noise seed were unavailable. See [Google’s model announcement](https://blog.google/innovation-and-ai/models-and-research/gemini-models/nano-banana-3/).
- We recorded the [first plan and input hashes](frozen.sha256) before the initial generations. Only the radio and suitcase contour variants went to Gemini. The other contour images are included for local comparisons. The [contour study](OPTICS.md) shows why a measured gradient reduction can coexist with faithful reproduction.
- **Selection matters.** We designed [Test 04](PINPOINT.md) after seeing Test 03. We chose details that we already knew could survive generation. We inspected the public previews and adjusted the radius for the bird’s eye before fixing [the follow-up files](pinpoint.sha256). We randomized order within pairs and reran all four clean controls. These are local records, without independent time stamping or public preregistration.
- Two AI reviewers from the same model family received separate shuffled orders without treatment labels. They agreed on the presence or absence of all 20 targets. These assessments may share errors. Inspect the [scores, reviewer orders and file hashes](scores.json) or judge the photographs yourself. There are no human observer results or independent replications.

## Three different kinds of evidence

**Pixel exclusion.** The [renderer](../../src/prevent.js) discards everything inside the selected circle on the decoded canvas before estimating a fill. It uses color medians around the rim, with optional translation matching on repeating materials. Changing the entire inside in four different ways never changed the export or the three tested screenshot sizes in [96 comparisons](EXCLUSION.md). Changing an exterior ring changed all 24 corresponding outputs. Original pixel values were withheld in these tests. A reflection, shadow, compression artifact or second photo can still reveal the feature.

**Appearance.** The table measures the screenshots before generation. A low average across 409,600 pixels can hide a strong change in a few pixels. Even the local window dilutes a small feature. The [measurements](VISIBILITY.md) and [raw values](pinpoint-visibility.json) cannot establish that the edit is invisible. The [observer protocol](OBSERVERS.md) separates identifying the edited side from matching one of the two pictures to a randomly chosen reference.

**Reconstruction.** A generator may infer a missing detail correctly from context. In our four small pairs the change in the public reference carried through into the new picture. This is compatible with faithful copying of the edited preview. The larger design remained available in every trial. Future work needs unseen objects, repeated draws, independent reviewers, other services and alternative source views. No priority claim is implied. [Related projects and image credits](../../docs/PRIOR_ART.md)

## Repeat the local part

Use Node.js 22+, installed Chrome, Python 3.12 and new output directories. From the repository root, run

```sh
npm ci
node tests/prevention-records.cjs
node tests/exclusion.cjs
python3 -m venv .venv
.venv/bin/python -m pip install -r research/feature_lab/trace-requirements.txt
.venv/bin/python research/prevention/test_optics.py -v
.venv/bin/python research/prevention/optics.py --out .lab/optics
node research/prevention/render.cjs .lab/screens .lab/optics
node research/prevention/pinpoint.cjs .lab/screens
.venv/bin/python research/prevention/visibility.py --self-test
.venv/bin/python research/prevention/visibility.py .lab/screens --variants pinpoint --out .lab/result.json
```

These commands do not call an image generator. Compare the new captures with [the first manifest](captures/manifest.json) and [the follow-up manifest](captures/pinpoint-manifest.json). Different browser versions can change PNG encoding and scaling. For a replication, use new sessions and preserve all results, including missed features in the controls. Keep the four criteria fixed before generating anything.
