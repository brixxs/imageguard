# Nano Banana 3 copied all eight scored details in the two available pairs

**Study 08 · Gemini addendum · 28 December 2026 UTC** · [Compare the screenshots and photos](https://brixxs.github.io/imageguard/research/auto/gemini/) · [Dutch gallery](https://brixxs.github.io/imageguard/research/auto/gemini/?lang=nl) · [Study plan and prompt](../PLAN.md)

The [suitcase](https://brixxs.github.io/imageguard/research/auto/gemini/?object=case) kept the forked tail, eye, two holes above the buckle and stitched strap tip. The [espresso machine](https://brixxs.github.io/imageguard/research/auto/gemini/?object=espresso) kept the needle direction, both screw heads, separated spouts and eight-lobed knob. Both blinded AI readers saw all eight details in photos from unedited screenshots and all eight in photos from the automatic shape edit. **We observed zero losses across eight paired details.** This small comparison gives no evidence that the edit stopped copying.

## What reached the archive

We used Nano Banana 3 in private chats on the Gemini website. Each request used one 640 × 640 Chrome screenshot, the same showroom prompt and the first generated photo, without retries. The shape edit changes pixels around 256 automatically ranked points, by at most five levels per RGB channel. The [original Study 08 report](../REPORT.md) covers the editor and a separate OpenAI image tool run. We keep the services separate.

| IDs | Condition | Outcome |
|---|---|---|
| A01–A02 | Suitcase, shape then clean | Two original 2048 × 2048 JPEGs downloaded |
| A03–A04 | Espresso machine, clean then shape | Two original 2048 × 2048 JPEGs downloaded |
| A05–A08 | Trainer and radio, clean/shape pairs | Generated, original downloads failed, excluded |
| A09–A12 | Random control | Unsent after a new verification request |
| B01–B04 | Spread follow-up | Unsent |

Four of twelve planned downloads and none of four follow-up downloads were available. Missing files never count as losses. **The planned decision rule remains untested** because it needs a random control for the same product. The [availability record](availability.json) distinguishes failed downloads from unsent requests.

## What the measurements mean

Two separate readers using the same AI model assessed the [fixed details](../../contour/targets.json) while blind to condition. They agreed on 16 of 16 ratings, all present. The eight clean-to-shape comparisons gave eight jointly correct, zero losses, zero reverse changes, zero joint errors and zero uncertain. Agreement on an all-positive sample cannot show whether the readers detect mistakes. There are only two products with one result per condition. We cannot infer a general effect or human invisibility.

All four photos passed the [original registration checks](../../contour/LOCAL.md). We compared each product interior and each of its four detail boxes to the clean screenshot. The final column allows a further shift of up to four pixels per axis per box. Detail scores weight each box equally and the means weight each product equally.

| Product | Source | Details present | Product edge F1 | Detail F1 | Local detail F1 |
|---|---|---:|---:|---:|---:|
| Suitcase | [Clean A02](outputs/A02.jpg) | 4/4 | 0.7080 | 0.7354 | 0.9587 |
| Suitcase | [Shape A01](outputs/A01.jpg) | 4/4 | 0.7104 | 0.8486 | 0.9605 |
| Espresso | [Clean A03](outputs/A03.jpg) | 4/4 | 0.9717 | 0.9801 | 0.9801 |
| Espresso | [Shape A04](outputs/A04.jpg) | 4/4 | 0.9724 | 0.9816 | 0.9816 |
| Both | Clean | 8/8 | 0.8399 | 0.8577 | 0.9694 |
| Both | Shape | 8/8 | 0.8414 | 0.9151 | 0.9711 |

The [suitcase strap](https://brixxs.github.io/imageguard/research/auto/gemini/?object=case&detail=strap) illustrates the alignment issue. In the clean condition its score rose from 0.388 to 0.939 after a three-pixel horizontal and four-pixel vertical shift. Both readers saw the stitched point. A low edge score alone cannot establish that a design detail disappeared.

[Input and output hashes](manifest.json) · [Reader decisions](readings.json) · [Per-detail measurements](local.json) · [Aggregates](results.json)

## Verify offline

Use the repository's [Python dependencies](../../feature_lab/trace-requirements.txt), Playwright and desktop Chrome. Run these commands from the repository root. The first repeats the frozen scoring procedure. The second verifies assignments, hashes, reader decisions, aggregates and gallery data. The third also checks both languages, zoom and individual detail scores in Chrome. No checks contact Gemini.

```sh
.venv/bin/python -B research/auto/gemini/collect.py --check
node research/auto/gemini/check.cjs --check
node tests/auto-nano.cjs --check
```
