# Can a photograph be matched to one of sixteen releases?

**Pilot protocol.** This local experiment compares one candidate against sixteen fixed renderings of the same photograph. Its purpose is to distinguish individual marked versions after an edit or a change in composition. It requires the source photograph, a clean rendering and all sixteen marked renderings. It cannot determine which person used the image.

## Decision fixed before evaluation

The decision rule below was set before the identification code was run on study outputs. All three conditions must hold simultaneously.

| Quantity | Strict lower bound |
|---|---:|
| Highest correlation among the 16 releases | 0.060 |
| Highest correlation minus second-highest correlation | 0.025 |
| Luminance alignment after geometric registration (NCC) | 0.700 |

Equality at a boundary fails. The output is `matched` with a release identifier when every condition holds. Otherwise it is `inconclusive` with a null release. If a correlation cannot be computed, the result is also inconclusive. The two leaders are diagnostic information only when the rule abstains. No substitute result is selected. Scores use the eight decimal places returned by the existing trace routine, margins use eight places and NCC uses six. Ties are displayed in ascending template order.

## Protocol

1. Use one unmodified source for registration and residual subtraction. Use a clean rendering matching the framing, resolution and export settings of the sixteen marked PNGs. The clean rendering may be the source itself if identical processing is appropriate.
2. Build each template as the difference between the marked rendering and the clean rendering. Use the existing luminance band from [trace.py](trace.py), with Gaussian standard deviations 3.5 and 11 pixels in normalized 1024 × 1024 coordinates.
3. Register each candidate **once** against the unmarked source using the existing default central region, blurred grayscale geometry, global registration and local optical flow. Keep the same warp and valid region for all sixteen templates. No template may determine the registration.
4. Subtract the source from the aligned candidate. Apply the luminance band and clip the residual at ±6 levels. Remove the means and the linear components explained by the clean image's band and its spatial derivatives. Compare this residual with each similarly projected template by normalized correlation. Only the correlation contributes to ranking. The block shuffles in the shared routine do not influence identification.
5. Apply the fixed rule above. Keep every candidate, including unmarked, unrelated and unrecognized examples. Examine the complete score vector and alignment alongside the result.

## Running locally

From the repository root with Python 3.12 and the packages in [trace-requirements.txt](trace-requirements.txt) installed, use a folder containing `t00.png` through `t15.png`. Use opaque square images with the same orientation. Keep the templates private and separate from candidate images.

```sh
.venv/bin/python research/feature_lab/identify.py \
  --source orig.png --clean sameclean.png --templates folder \
  --out file.json candidate1.png candidate2.png
.venv/bin/python research/feature_lab/test_identify.py
```

The report contains file basenames, checksums, rankings, all 16 correlations, the two highest scores, the margin, the alignment and the outcome. Use neutral basenames and treat reports as potentially identifying data. Keep any mapping between recipients and release identifiers separate. No image or report is sent to a service.

## Interpreting evidence

An identification can suggest which rendering was used. A person with access to a pattern can copy it. A match does not prove ownership, authorization, intent, model identity, the identity of a user or the precise editing process. Some transformations preserve existing pixels, while others synthesize new textures. Successful identification is compatible with a visually faithful reproduction.

The three cutoffs are fixed research choices. They are not calibrated for known false-positive rates. Selecting the maximum among sixteen dependent scores increases the possibility of a chance match. A narrow score gap, correlated templates, weak registration, unknown framing, strong texture or heavy editing may make the result ambiguous. Abstention does not establish that the source was absent. The NCC reflects similarity after registration and can be high even for an incorrect match. Input composition and the number of templates matter. Changing either may require an independently designed evaluation.

For an external study, freeze the code and templates, conceal the release identifiers from evaluators, include withheld patterns and unrelated images, and decode the true labels only after the results have been saved. Report exact identifications, wrong identifications and abstentions separately for known releases. For unknown candidates, report false assignments and abstentions. Count photographs as the independent unit rather than counting repeated edits of one photograph as independent evidence.
