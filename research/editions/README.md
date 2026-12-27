# Can we identify a source edition after image generation?

**Brixxs ImageGuard 0.2.0 · Test 02 · 27 December 2026**

Given the original product image and 16 candidate editions, the detector identified the correct edition in **three of four** new images made from marked screenshots. It returned no decision on the trainer. The standalone browser detector, which had the pattern seed but no source photo, identified **none of the four** after generation.

This pilot tests whether a particular visual pattern survives. A match cannot identify a person or establish ownership. The experiment provides no assurance against copying.

[Study plan and exact prompt](PLAN.md) · [Public test assignments](draw.json) · [All decisions and ranks](scores/summary.json) · [Raw reports](scores/raw/)

## All eight image pairs

For each fictional product we drew one of 16 editions at random, then randomized the order of its marked and clean screenshots. Each screenshot was the sole reference for a separate OpenAI image generation request with the same prompt. The request placed the product on an oak table in a design studio. All eight 640 × 640 browser captures and all eight 1254 × 1254 generated images are linked below. The generation interface did not supply a reproducible model build and seed.

The table reports the planned analysis **on the new images**. Each result had to pass three thresholds. The highest correlation had to exceed 0.060, its lead over the runner-up had to exceed 0.025, and the alignment score (normalized cross-correlation, NCC) had to exceed 0.700. We show the rank of the assigned edition even when there was no decision. Clean inputs have no assigned rank.

| Product | Screenshot | New image | Assigned edition | Decision | Rank | Top correlation | Lead | NCC |
|---|---|---|---|---|---:|---:|---:|---:|
| Radio | [01](captures/01.png) | [01](outputs/01.png) | Clean | Inconclusive | — | 0.02744 | 0.00395 | 0.99730 |
| Radio | [02](captures/02.png) | [02](outputs/02.png) | 05 | **05** | 1 | 0.21219 | 0.18823 | 0.99661 |
| Suitcase | [03](captures/03.png) | [03](outputs/03.png) | 14 | **14** | 1 | 0.25765 | 0.23704 | 0.99271 |
| Suitcase | [04](captures/04.png) | [04](outputs/04.png) | Clean | Inconclusive | — | 0.02568 | 0.00248 | 0.99333 |
| Espresso machine | [05](captures/05.png) | [05](outputs/05.png) | Clean | Inconclusive | — | 0.04753 | 0.01913 | 0.97590 |
| Espresso machine | [06](captures/06.png) | [06](outputs/06.png) | 10 | **10** | 1 | 0.19515 | 0.16067 | 0.97730 |
| Trainer | [07](captures/07.png) | [07](outputs/07.png) | Clean | Inconclusive | — | 0.03508 | 0.01853 | 0.69914 |
| Trainer | [08](captures/08.png) | [08](outputs/08.png) | 04 | Inconclusive | 1 | 0.05974 | 0.03912 | 0.74351 |

**Why the trainer did not count.** The assigned edition ranked first for all four marked outputs. For the trainer its correlation was 0.05974424. The lead and alignment passed, but the correlation fell below the fixed threshold. We counted this as an abstention.

## Before and after generation

The first three counts in each row cover the four marked images. The last two columns count any accepted edition on clean images and on all eight images tested against an unrelated pattern family. These controls reuse the same images.

| Images | Method | Correct | Wrong ID | Inconclusive | Accepted on clean | Accepted with unrelated seed |
|---|---|---:|---:|---:|---:|---:|
| Screenshots | Source and templates, planned region | 4 | 0 | 0 | 0/4 | 0/8 |
| Screenshots | Source and templates, default region | 4 | 0 | 0 | 0/4 | 0/8 |
| Screenshots | Browser without source | 3 | 0 | 1 | 0/4 | 0/8 |
| New images | Source and templates, planned region | 3 | 0 | 1 | 0/4 | 0/8 |
| New images | Source and templates, default region | 3 | 0 | 1 | 0/4 | 0/8 |
| New images | Browser without source | 0 | 0 | 4 | 0/4 | 0/8 |

The [browser detector](../../src/editions.js) required a search peak of at least 6, a score of at least 5 on held-out blocks and a lead of at least 2 over every alternative. On the marked espresso screenshot, its held-out score was 4.50414. On generated images, no search peak reached 6 with the intended seed. [All browser measurements](scores/raw/browser.json)

## Plan and implementation

Each source was a 1024 × 1024 PNG. The mark changed each opaque RGB channel by at most three levels out of 255 before resizing. Chrome rendered the photo at 640 CSS pixels with a device scale of 1. We took screenshots of the photo element alone. The [reference-based detector](../feature_lab/identify.py) used the original PNG for registration and as the clean image. It compared each aligned candidate with all 16 full-size marked templates for each of two seeds. We used no manual alignment.

**Region discrepancy.** The [plan](PLAN.md) specified the [earlier radio outline](../feature_lab/trace.py) for every product. The frozen command-line program instead defaults to a central square from (128, 128) to (896, 896). We identified the discrepancy before scoring. The primary run supplied the radio outline in memory, leaving the frozen files unchanged. We also ran the unmodified command line for every image and seed. Both runs returned the same decisions and assigned ranks. The scores differed.

| Marked output | Planned region, top correlation | Default square, top correlation | Rank in both |
|---|---:|---:|---:|
| Radio 02 | [0.21219](scores/raw/radio-polygon-seed.json) | [0.13289](scores/raw/radio-default-seed.json) | 1 |
| Suitcase 03 | [0.25765](scores/raw/case-polygon-seed.json) | [0.21131](scores/raw/case-default-seed.json) | 1 |
| Espresso 06 | [0.19515](scores/raw/espresso-polygon-seed.json) | [0.18259](scores/raw/espresso-default-seed.json) | 1 |
| Trainer 08 | [0.05974](scores/raw/trainer-polygon-seed.json) | [0.04611](scores/raw/trainer-default-seed.json) | 1 |

The scorer saved [17 raw reports and their checksums](scores/raw.sha256) before joining scores to the expected edition and marked/clean assignments. A separate process supplied only the two public seeds per object to the browser. Neither detector received the assigned edition. The local plan and file hashes lack an independent timestamp. The assignments are public test data and the workflow was not double-blind.

## Limits

The radio and suitcase also appeared in the [earlier pilot](../STUDY.md). The espresso machine and trainer were new. Four objects, a single prompt, one service and repeated measurements of the same files cannot establish a general success or false-positive rate. A forced uniform guess among 16 editions would be correct one time in 16 on average. Both detectors can abstain, so that comparison gives no false-match probability. A public pattern can be added by someone else, and a missed match cannot rule out reuse.

## Reproduce the local measurements

From the repository root, use Node.js with Playwright and installed Chrome, plus a Python 3.12 environment at `.venv` with the [trace dependencies](../feature_lab/trace-requirements.txt). The commands use the saved generated PNGs. They make no generation requests. Choose fresh output directories for each run. Omit `--draw` to reuse the study assignments.

```sh
shasum -c research/editions/frozen.sha256
(cd research/editions/scores && shasum -c raw.sha256)
node tools/editions.cjs .lab/test02-bank
node tools/score-editions.cjs .lab/test02-bank .lab/test02-scores
diff -qr research/editions/scores .lab/test02-scores
```

A second local run reproduced the template bank and every score file byte for byte with Chrome 159.0.8154.113 and Playwright 1.62.1. Browser and library versions can affect rendering and numeric results. Each Python report lists the two screenshots in ascending order followed by the two generated files in the same order. Their hashes distinguish identical basenames. Browser slot 0 and Python template `t00` correspond to edition 01, through slot 15 and `t15` for edition 16.

[Capture and template script](../../tools/editions.cjs) · [Scoring script](../../tools/score-editions.cjs) · [Frozen study files](frozen.sha256)
