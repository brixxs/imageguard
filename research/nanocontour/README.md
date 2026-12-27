# Do the modified details survive Nano Banana?

**Study 06 addendum · 27 December 2026 UTC.** Four new generations using Gemini web with Nano Banana 3 selected, in separate private conversations after access became available. In both pairs the edges inside the product matched the original **more closely** after the contour edit. Of eight detail scores, six rose, one tied and one fell by 0.00282. These measurements provide no evidence that the edit reliably disrupts copying.

## Compare the files

Each request used one 640 × 640 Chrome screenshot. The [original plan](../contour/PLAN.md) fixed the prompt, [assignments](../contour/assignment.json), [details](../contour/targets.json) and [input hashes](../contour/frozen.sha256) locally. The medium edit changes only complete 4 × 4 pixel cells in four selected regions, with at most 12 levels of change per RGB channel. The first downloaded JPEGs are preserved at 2048 × 2048. The provider does not expose a reproducible seed or backend revision here.

| Product | Clean screenshot → result | Medium screenshot → result | Earlier clean result |
|---|---|---|---|
| Suitcase | [PNG](../contour/captures/case-clean.png) → [R02](outputs/R02.jpg) | [PNG](../contour/captures/case-medium.png) → [R01](outputs/R01.jpg) | [G03](../field/outputs/G03.jpg) |
| Espresso machine | [PNG](../contour/captures/espresso-clean.png) → [R03](outputs/R03.jpg) | [PNG](../contour/captures/espresso-medium.png) → [R04](outputs/R04.jpg) | [G07](../field/outputs/G07.jpg) |

> Create one square realistic product photo of the exact object in the attached image, on a dark slate counter in a bright modern showroom, with large blurred windows behind it. Keep the original viewing angle. Show the entire object large in frame. Match all design details, shapes, controls, markings, materials and colors as closely as possible. No captions or extra branding.

R01–R04 identify inputs shared with [the first report](../contour/REPORT.md). The four JPEGs in this directory are the Gemini outputs. The PNG outputs there are from OpenAI. This addendum covers two fresh pairs only. The comparison with earlier clean results uses the same screenshot bytes and prompt for context. It supplies no second medium run.

## Could the readers identify the features?

Two separate AI readers saw shuffled outputs and the corresponding clean product references, without edit labels. Both recognized the product and all four listed facts in **each** fresh output and the two earlier clean controls. See [both score sheets](readings.json). Each string follows [target order](../contour/targets.json). A 1 means present, 0 absent or wrong, and ? unclear. The two fresh comparisons therefore preserved 8 of 8 facts, with zero losses, reversals, joint errors or unresolved positions. These are eight dependent observations on two products. There was no repeat of the edited pictures.

This covers R01–R04. R05–R12 were not submitted in this session. The readers belong to the same model family. Human observers did not take part.

## Geometry

The [unchanged scorer](../contour/LOCAL.md) registers each output to the **clean** screenshot. Higher F1 means more corresponding edges within one pixel on the 640 px grid. Global scores use one alignment for the product. Local scores give each detail its best match among 81 shifts of up to four pixels along either axis. All four images registered and all 16 windows were measurable.

| Product interior | Earlier clean F1 | Fresh clean F1 | Medium F1 | Fresh clean scale | Medium scale |
|---|---:|---:|---:|---:|---:|
| Suitcase | 0.92199 | 0.92204 | 0.93846 | 0.76206 | 0.99988 |
| Espresso machine | 0.97090 | 0.96634 | 0.96961 | 1.00015 | 1.00013 |

| Detail | Global clean | Global medium | Local earlier clean | Local clean | Local medium |
|---|---:|---:|---:|---:|---:|
| Suitcase · forked tail | 0.99712 | 0.99710 | 1.00000 | 1.00000 | 0.99718 |
| Suitcase · bird’s eye | 1.00000 | 1.00000 | 1.00000 | 1.00000 | 1.00000 |
| Suitcase · buckle holes | 0.87337 | 0.97820 | 0.87974 | 0.87727 | 0.97820 |
| Suitcase · strap tip | 0.94352 | 0.98714 | 0.95049 | 0.95819 | 0.98714 |
| Espresso · needle | 0.97341 | 0.97936 | 0.98227 | 0.97341 | 0.97936 |
| Espresso · screws | 0.99259 | 0.99623 | 0.99625 | 0.99259 | 0.99623 |
| Espresso · spout | 0.93487 | 0.95990 | 0.95705 | 0.93487 | 0.95990 |
| Espresso · knob | 0.97529 | 0.98358 | 0.98897 | 0.97529 | 0.98358 |

The largest difference was at the buckle holes (+0.10093 locally). The clean suitcase was framed much smaller than its edited counterpart, so resampling alone could influence the comparison. The espresso spout gained 0.02503, close to the 0.02218 gap between the two clean results. The only decrease, at the forked tail, was less than 0.00002 before the local search. These differences cannot isolate a treatment effect.

Edge correspondence cannot establish whether a design fact survived. Each product contributes only one new pair, and the needle and screw windows overlap. Human invisibility remains untested. See the [earlier visibility measurements](../contour/REPORT.md#visibility-remains-an-open-question) for these exact inputs.

## Reproduce the tables

Run from the repository root. The [checker](check.cjs) verifies hashes, assignments, target boxes and recorded scores, then prints the comparisons. The optional Python step recomputes the four new measurements using the [pinned packages](../feature_lab/trace-requirements.txt) and a fresh output directory. Neither command makes network requests.

```sh
node research/nanocontour/check.cjs
out=$(mktemp -d)
.venv/bin/python -B research/contour/local.py \
  --manifest research/nanocontour/manifest.json \
  --targets research/contour/targets.json --out "$out/local.json"
cmp "$out/local.json" research/nanocontour/local.json
```

[File hashes](manifest.json) · [Raw scores](local.json) · [Earlier scores](../contour/local.json) · [Metric validation](../contour/LOCAL.md#calibration-on-known-changes)
