# Would the shoe result repeat?

**No clear effect.** The tread under the heel looked promising in the [main study](REPORT.md). To check the signal, we collected 12 additional OpenAI generations. The mean local edge F1 fell by **0.0189**. The one-sided paired randomization test gave **p = 0.28125**. The experiment met neither part of the [planned rule](SOLE-PLAN.md). A small effect remains possible.

We had picked this detail after seeing the largest decline among the first 16. Only the six new randomized pairs below contribute to the follow-up. Each request used one 640 × 640 browser screenshot and the same prompt as before. [Clean input](captures/trainer-clean.png) · [Contour input](captures/trainer-medium.png) · [Assignment](sole.json) · [Frozen files](sole.sha256)

| Pair | From clean screenshot | From contour screenshot | Change in local F1 | Change before local adjustment |
|---:|---:|---:|---:|---:|
| 1 | [S02 · 0.88492](outputs/S02.png) | [S01 · 0.87122](outputs/S01.png) | −0.01370 | +0.00728 |
| 2 | [S03 · 0.86809](outputs/S03.png) | [S04 · 0.92609](outputs/S04.png) | +0.05800 | +0.05702 |
| 3 | [S05 · 0.95680](outputs/S05.png) | [S06 · 0.82033](outputs/S06.png) | −0.13647 | −0.13076 |
| 4 | [S07 · 0.89032](outputs/S07.png) | [S08 · 0.89690](outputs/S08.png) | +0.00657 | +0.00657 |
| 5 | [S10 · 0.93914](outputs/S10.png) | [S09 · 0.93248](outputs/S09.png) | −0.00666 | −0.00666 |
| 6 | [S12 · 0.89948](outputs/S12.png) | [S11 · 0.87837](outputs/S11.png) | −0.02111 | −0.02968 |
| Mean | 0.90646 | 0.88757 | −0.01889 | −0.01604 |

Higher values mean greater agreement with the original screenshot. The treatment changed all four shoe regions together. All files were distinct 1254 × 1254 PNGs, all registered and all 48 regional measurements were available. No additional blinded human or AI feature assessment was specified for these 12 outputs. The two ratings shown in the [gallery](https://brixxs.github.io/imageguard/research/contour/) apply only to the initial comparison and archives.

**One pair explains much of the mean.** Pair 3 has the largest absolute difference. As an unplanned sensitivity check, removing only that pair changes the mean from −0.01889 to +0.00462. The main result includes all pairs. The step down and back up in the green tread is visible in both images of pair 3. Within this experiment the mean local score changes in the other regions were +0.00192 for the waves, +0.00633 for the heel openings and −0.00056 for the toe vents. Mean interior F1 changed by +0.00135.

## What the probability means

We fixed the pairs, randomly assigned which of the two inputs came first within each pair, and allowed calls to overlap. Under a sharp null of no treatment effect at each request slot and no interference across requests, all 64 possible label swaps are equally likely by design. Eighteen gave a mean at least as negative as observed. The rule required p ≤ 0.05 and a decline of at least 0.05. This small, one-product study cannot establish equivalence between conditions. We do not know server-side caching, seeds or model routing.

[Measurements](sole-local.json) · [Result](sole-results.json) · [Exact test](sole.cjs) · [Method](LOCAL.md)

```sh
.venv/bin/python -B research/contour/local.py --manifest research/contour/sole.json --targets research/contour/targets.json --out .lab/recomputed-sole.json
node research/contour/sole.cjs --check
```
