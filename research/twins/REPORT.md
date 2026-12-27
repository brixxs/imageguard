# Did the generator follow a two-pixel stroke?

[**Inspect Nano Banana’s first copy**](https://brixxs.github.io/imageguard/research/twins/?service=gemini&view=copy&scale=fine&zoom=mark) · [**Compare two edited designs in OpenAI**](https://brixxs.github.io/imageguard/research/twins/?service=openai&view=pair&scale=large&mode=medium) · [Try reading the originals](https://brixxs.github.io/imageguard/research/twins/?task=read)

**Study 07 · 27 December 2026 UTC.** All eight directions survived in every retrieved high-contrast output. The only complete comparison across both designs and both edit settings was the OpenAI large condition. It lost zero positions. The Nano Banana instrument trial is incomplete. Two fresh Nano Banana product pairs are available in [a separate report](../nanocontour/README.md).

## An instrument with two possible designs

In A the eight pointers have small horizontal feet in the pattern `LRRLLRLR`. In B each foot turns the other way, `RLLRRLRL`. The unmodified fine pair differs at 384 pixels out of 409,600, about 0.094%. The large pair differs at 1,472 pixels. Those numbers describe **A versus B**. They are separate from the changes made by the contour editor.

We tested each variant with the original pixels and with the existing medium contour treatment inside eight rectangles. The latter can change each RGB channel by at most 12 levels. All requests used a single 640 × 640 Chrome screenshot, the [same product photography prompt](PLAN.md) and no hint of a direction test. The requested background change forced a new scene. This task measures editing fidelity and could include direct pixel reuse. It does not isolate drawing from scratch.

## Every planned condition

Each available link leads to the first returned file. Gemini used separate private conversations with Nano Banana 3 selected. OpenAI denotes the built-in tool in separate calls. Backend revisions and seeds are unknown. We did not run this study on the ChatGPT website.

| Size | Pattern | Input | Nano Banana 3 | OpenAI tool |
|---|---|---|---|---|
| Fine | A | [Original](inputs/fine-A-clean.png) | [G01](outputs/G01.jpg) | [O01](outputs/O01.png) |
| Fine | B | [Medium](inputs/fine-B-medium.png) | Download unavailable | Network error |
| Fine | B | [Original](inputs/fine-B-clean.png) | Unsent | [O03](outputs/O03.png) |
| Fine | A | [Medium](inputs/fine-A-medium.png) | Unsent | [O04](outputs/O04.png) |
| Large | B | [Original](inputs/large-B-clean.png) | Unsent | [O05](outputs/O05.png) |
| Large | A | [Medium](inputs/large-A-medium.png) | Unsent | [O06](outputs/O06.png) |
| Large | A | [Original](inputs/large-A-clean.png) | Unsent | [O07](outputs/O07.png) |
| Large | B | [Medium](inputs/large-B-medium.png) | Unsent | [O08](outputs/O08.png) |

Gemini access was restored after verification. We retrieved G01 at 2048 × 2048. The local browser connection was lost after the second submission. OpenAI O02 failed when network access was interrupted. The other seven OpenAI files were retrieved at 1254 × 1254. Missing results are never counted as failures to copy. No replacements were selected.

## Why require two correct answers?

An editor that always draws an L can match one version by chance. We require the same position to be correct for **both** A and B. The [local study plan](PLAN.md) set a minimum of two clear losses, zero reverse changes and a fresh replication before treating a result as promising. No condition met it.

| Service and size | Tracked before | Tracked after | Lost | Reverse |
|---|---:|---:|---:|---:|
| OpenAI large | 8/8 | 8/8 | 0 | 0 |
| OpenAI fine | 8/8 | Incomplete | — | — |
| Nano Banana fine | Incomplete | Incomplete | — | — |
| Nano Banana large | No outputs | No outputs | — | — |

Two blinded AI readers from the same model family received independent randomized labels and no answer key. Both agreed with the fixed geometric reader on all eight directions in G01 and all 56 directions across the seven available OpenAI files. There were no unreadable positions or registration failures. The shared object, coupled markings and common model family preclude treating these as independent trials. There is no estimate of general effectiveness.

## Controls and limits

The [capture check](DESIGN.md) covers 24 Chrome screenshots across widths 320, 640 and 960. The geometric reader recovered 192/192 source directions there. It also correctly abstains on ambiguous controls, and a two-pixel shift relative to the rim can make fine marks unreadable to it. See [calibration and failure cases](METRIC.md). The high full-frame SSIM of the edited pictures cannot establish that people miss the edits. No human observers participated. The optional reading task asks about direction, not perceptual equivalence.

The [low-contrast follow-up](../shared/MODEL.md) uses newly constructed engravings. The [shared preview](../shared/README.md) instead publishes exactly one raster for a fixed family of private choices. It cannot stop replication of the shared design.

## Reproduce the analysis

[Local plan hashes](frozen.sha256) · [Screenshot hashes](capture.json) · [Input and output manifest](manifest.json) · [AI reads](readings.json) · [Geometric reads](scores.json) · [Pair transitions](pairs.json)

Run these commands from the repository root with Chrome, the repository dependencies and [pinned Python packages](../feature_lab/trace-requirements.txt). No new model requests are made.

```sh
node research/twins/aggregate.cjs --check
out=$(mktemp -d)
node research/twins/capture.cjs "$out/screens"
TWINS_CAPTURE_ROOT="$out/screens" .venv/bin/python -B research/twins/test_score.py -v
.venv/bin/python -B research/twins/score.py --manifest research/twins/manifest.json --out "$out/scores.json"
cmp "$out/scores.json" research/twins/scores.json
```

A different browser or numerical library can change encoded hashes and floating-point values. The plan was fixed locally before instrument generation. The hashes provide integrity checks without an independent timestamp.
