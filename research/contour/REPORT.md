# Which details survive a screenshot?

**Study 06 · 27 December 2026** · [Blind test](https://brixxs.github.io/imageguard/perception/?set=contour&task=match) · [Inspect each detail](https://brixxs.github.io/imageguard/research/contour/) · [Use the editor](https://brixxs.github.io/imageguard/contour/) · [One-pixel demonstration](https://brixxs.github.io/imageguard/research/contour/edge.html)

**All 16 identifying features survived the primary OpenAI comparison.** Both AI readers saw each of the four selected features in each new recreation of each product. The repeat comparison also lost none of the 16 features. The experiment demonstrates loss of some exact source information but does not support relying on this method to stop copying.

## Exactly what was tested

All four products are fictional. [The study plan](PLAN.md), [rectangles and criteria](targets.json), renderer, [file assignment](assignment.json) and screenshot fingerprints were [fixed locally](frozen.sha256) before generation. They have no independent time stamp. We had seen these products and previous generations before. The separate [sole follow-up](SOLE.md) was designed after observing this study.

- **New.** Twelve full 1254 × 1254 PNGs from the OpenAI image generator embedded in this environment. A new clean result and two new treated results per product. Each request received only one 640 × 640 Chrome screenshot, in a separate call with the same showroom prompt as Study 05. We retained the first outputs. We cannot verify server routing, independence of model draws, or the model revision. The separate ChatGPT website required sign-in.
- **Unavailable.** Gemini displayed a human verification request before any upload. No new Nano Banana result exists for this treatment. No verification challenge, quota, inability to log in or missing file counts as prevention. The results viewer labels the old comparisons.
- **Historical.** Four OpenAI controls from Study 05 used the same clean input bytes and prompt. The comparison labelled repeat uses those earlier controls. Another 16 older Gemini results illustrate baseline variability and the different 512-patch method. These are three clean generations per object plus a Study 05 treatment. None contribute to the new OpenAI effect.
- **Scoring.** Two AI readers from the same model family received separate permutations of 32 original output files, neutral labels, the four references and feature definitions. They had no treatment labels. Both recorded 128 out of 128 features present across new and archived images, with no recognition failures. Agreement can reflect shared blind spots. The task only scored specified facts. Neither photorealistic accuracy, geometry, originality nor human invisibility follows from those ratings. The new requests used four familiar products, one prompt and one display scale. This is a pilot.

## Put the geometry in context

| Object | Examples of the four facts | Fresh control and treatment | Repeat control and treatment | Confirmed losses, fresh / repeat |
|---|---|---|---|---:|
| Suitcase | Forked tail, eye, holes and stitched tip | [R02](outputs/R02.png) · [R01](outputs/R01.png) | [O03](../field/outputs/O03.png) · [R11](outputs/R11.png) | 0 / 0 |
| Espresso machine | Needle direction, two screws, twin spout and eight-lobed knob | [R03](outputs/R03.png) · [R04](outputs/R04.png) | [O07](../field/outputs/O07.png) · [R12](outputs/R12.png) | 0 / 0 |
| Trainer | Two waves, heel openings, forefoot vents and tread step | [R06](outputs/R06.png) · [R05](outputs/R05.png) | [O06](../field/outputs/O06.png) · [R10](outputs/R10.png) | 0 / 0 |
| Radio | Four points, tuning pointer, ridged knob and rivet | [R07](outputs/R07.png) · [R08](outputs/R08.png) | [O02](../field/outputs/O02.png) · [R09](outputs/R09.png) | 0 / 0 |

We measured one-pixel edge F1 against the original screenshot at each target. First align the whole object. Then repeat allowing each detail up to four pixels of translation per axis. The second version is an optimistic diagnostic that can reward accidental alignment. All 32 files registered. All 128 windows were measurable. [Metric design and negative controls](LOCAL.md)

| Comparison across 16 regions | Mean change after object alignment | Mean change with local alignment | Mean absolute change with local alignment | Lower local scores |
|---|---:|---:|---:|---:|
| Fresh treated minus fresh clean | +0.00364 | +0.00056 | 0.01847 | 4 |
| Repeat treated minus previous clean | −0.00114 | −0.00254 | 0.01874 | 8 |
| Fresh clean minus previous clean | −0.01546 | −0.01370 | 0.02194 | 11 |

An increase means closer edge agreement. The typical absolute change with the treatment was smaller than the difference between two controls. The 16 features are clustered within four objects, some rectangles overlap, and the same controls appear in different comparisons. Do not interpret these rows as 48 independent samples. The tread stood out with local changes of −0.0773 and −0.0620. The clean-to-clean change was −0.0775. That prompted [six additional pairs](SOLE-PLAN.md). The [fresh replication](SOLE.md) missed both criteria. The average change was −0.01889 (p = 0.28125).

## How the editor works

Mark the details that matter. Each enclosed 4 × 4 pixel square is processed once, even when two rectangles overlap. The original measurements are the sum of luma and its two centered spatial moments. A fitted plane predicts the direction and brightness of the edge. The editor coarsens departures from this plane. It uses smaller steps for shallow gradients. All three channels move equally, subject to valid RGB limits. The primary condition bounds each channel's change to 12 of 255 levels. An unbounded comparison discards the residual. The moments describe the predictor, not a promise that the final export preserves all three moments. [Implementation](../../src/contour.js)

The distinction between two questions is measurable. Could a specific local brightness boundary have been one pixel to the left? In 1,718 separate cells across these four photos, we found exact alternatives to the real source. The processed exports were identical, even when all alternatives were applied at once to each product. All twelve captured pairs agreed at 320, 640 and 960 pixels. Could a model still draw a recognizable replica of the design? In the tested OpenAI comparisons it could. [Exact definition, example, controls and limits](AMBIGUITY.md)

## Visibility remains an open question

Chrome at device scale 1 captured five conditions per product at three dimensions. We measured four treatment strengths against controls. That gives **60 screenshots, 48 frame comparisons and 192 local window comparisons**. At the 640-pixel primary setting the observations were as follows.

| Product | Luma SSIM, full | Lowest local SSIM | Mean ΔE₀₀ full | Highest local mean ΔE₀₀ | Full pixels above ΔE₀₀ 2 |
|---|---:|---:|---:|---:|---:|
| Radio | 0.99960 | 0.99377 | 0.0544 | 0.6140 | 0.290% |
| Suitcase | 0.99982 | 0.99394 | 0.0144 | 0.5579 | 0.054% |
| Trainer | 0.99936 | 0.99284 | 0.0550 | 0.6323 | 0.189% |
| Espresso | 0.99957 | 0.99380 | 0.0496 | 0.7008 | 0.355% |

At the espresso spout 5.10% of local pixels crossed the same threshold. A frame average can obscure a difference. No threshold here defines human visibility. The [four-round ABX task](https://brixxs.github.io/imageguard/perception/?set=contour&task=match) records responses only on the viewer's device. Automated UI checks are excluded. There are **no human responses in this dataset**. We provide a [prospective human study and exact binomial analysis](OBSERVERS.md) for a defined display condition. [Evidence, limitations and a balanced test using unseen shapes](LITERATURE.md)

## Reproduction

Use Chrome, the Node dependencies from the repository root and the [pinned Python environment](../feature_lab/trace-requirements.txt). Choose fresh output paths. The local steps do not call an image service. They verify the recorded data and recompute the measures, without regenerating stochastic provider outputs.

```sh
(cd research/contour && shasum -c frozen.sha256 && shasum -c sole.sha256)
node research/contour/capture.cjs .lab/contour
.venv/bin/python -B research/contour/measure.py .lab/contour .lab/visibility06.json
.venv/bin/python -B research/contour/test_local.py -v
.venv/bin/python -B research/contour/local.py --manifest research/contour/manifest.json --targets research/contour/targets.json --out .lab/recomputed06.json
node research/contour/ambiguity.cjs .lab/contour-proof
node research/contour/score.cjs --check
node research/contour/sole.cjs --check
```

[All files and hashes](manifest.json) · [Blind scores](reviews.json) · [Raw registration](local.json) · [Paired results](results.json) · [Visibility](visibility.json) · [Follow-up](SOLE.md)
