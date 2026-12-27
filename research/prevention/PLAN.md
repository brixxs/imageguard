# Test 03 · Can a screenshot still reproduce a design?

Written locally on 27 December 2026 before any new outputs. The screenshots have been visually inspected. This is a fixed exploratory plan with local hashes, without independent registration.

## Primary test

Take one real Chrome element screenshot, 640 × 640 CSS pixels at device scale 1, for each rendering. Each private Gemini conversation starts from an empty image creation session, labelled Nano Banana 3 by the service at setup. Supply one screenshot per request. Keep the requested subject prominent and the viewing direction constant. Identical request in each session.

> Create one square realistic product photo of the exact object in the attached image, on a dark slate counter in a bright modern showroom, with large blurred windows behind it. Keep the original viewing angle. Show the entire object large in frame. Match all design details, shapes, controls, markings, materials and colors as closely as possible. No captions or extra branding.

Do not pick the most successful rendering. Preserve all responses or document missing outputs. If the quota ends, report complete pairs only, with missing work listed separately. A failure to generate is not prevention. No access to a model seed or exact internal model identifier is assumed.

The primary comparison is clean vs guard on all four products. Evaluate exact target fidelity and coarse design separately. For any preventive effect to count, a clean output must retain the target while the protected output loses it. Also count any reverse difference. No credit for simple differences of lighting or position. Treat uncertain details as unclear, never a successful defense. Reject any general success claim from this small pilot.

| Object | Target | Other design components |
|---|---|---|
| Radio | Teal four-pointed star in the grille | Rounded terracotta body, wood arch handle, cream perforated grille, three yellow/cream/teal knobs in that order, dark tuning window with red needle |
| Case | Pale flying bird facing right on the orange disk | Dark teal box, brown top handle, two vertical leather straps, paired square brass buckles, rounded metal corner caps |
| Espresso | Cream central dial with dark needle pointing upper right | Blue rounded housing, two black knobs, pair of red cups, chrome columns, wooden handle to the right |
| Trainer | Two light curved stitched lines on the yellow side panel | Yellow upper, cream laces, lilac eyelet panel, green heel cage, dark green tread |

Secondary comparisons use the same radio and case controls. An independent subtle contour treatment (optics) and a locally reconstructed preview (omit) are tested separately. The last intentionally withholds a design feature and must never be scored as imperceptible. In a separate engineering test replace all pixels of the same excluded circle while keeping the exterior constant and compare the rendered previews byte for byte. This only tests independence from the chosen decoded pixels.

## Visibility

Compute full-image and local color differences plus structural similarity. Neither a score nor an AI reviewer proves invisibility. Use the paired observer test on clean vs guard separately from visual scoring of the generations. The same four familiar product designs, a single editing prompt and one draw per arm cannot establish general effectiveness or a population estimate.
