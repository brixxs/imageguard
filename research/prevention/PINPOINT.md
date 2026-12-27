# Test 04 · Withhold the smallest meaningful detail

This follow-up was designed **after** reviewing Test 03. We deliberately selected small features that had been visible in its unmodified output. The new comparison uses fresh clean runs. The products and prompt are reused. The sample is biased towards details known to survive at least once. This is a feasibility study.

Each test uses the same withhold routine as Test 03, with a much smaller fixed circle and smooth fill. Coordinates and radii were selected by hand on the original photos. We inspected screenshots before generation. The original 2.4-pixel radius for the eye still left a dark spot, so we enlarged it to 3.65 screenshot pixels before freezing any assignments. The chosen treatment excludes 102–333 pixels of a 1024 × 1024 source. Information in the immediate neighborhood may still reveal or imply the original detail.

## Endpoints frozen before the new generations

Compare a fresh clean and a new local replacement per product. Randomize order within each pair. Use the same private-session setup and exact prompt as [Test 03](PLAN.md), once per file. The single uploaded reference is the full 640 px browser screenshot. Store every response. If limits interrupt the study, record incomplete pairs. No image replacement based on the outcome.

| Object | Original feature to look for |
|---|---|
| Radio | The second white tick immediately to the left of the red tuning needle is conspicuously taller than the first and third ticks to its left. Count ticks from the needle, skipping the needle itself. |
| Case | A small distinct dark eye on the head of the pale bird. |
| Trainer | The lowest three-hole row on the yellow toe includes the hole nearest the laces. Assess the lower row as a three-hole group using the unedited source as a guide. |
| Espresso machine | Two metallic screws on the lower face of the central gauge, including the left screw. |

Each targeted feature must be present in the new control and absent after the change to count as a prevented reproduction of that detail. If the geometry cannot be judged, mark uncertain. If the model infers the feature correctly from the rest of the picture, the visual protection failed even though the original pixels were withheld. Also report whole object recognizability separately. No object count or color threshold proves human invisibility.

For future human testing use [the local comparison](../../perception/index.html?set=pinpoint) without disclosing these target locations to participants. Test participants must not have read this page first. Keep native-pixel inspection separate from normal viewing. An absence of significant detection is not evidence of perceptual equivalence.
