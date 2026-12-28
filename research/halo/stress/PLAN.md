# Declared history stress test

Exploratory extension written after inspecting the [reader results](../reader/README.md) and mask planner, before running these stress cases. We expect the wrong assumptions to fail. The cases are deliberately selected to expose mismatches, with no external registration.

Reuse that exact four-direction glyph and all 4 × 12 × 16 = 768 quartets of source product, crop and phase. Use the same quality-80 baseline JPEG 4:2:0 round trip for every first generation. Try these five histories without choosing parameters based on outcomes.

1. Unchanged JPEG. Test the tight square and the aligned JPEG mask.
2. After decoding, crop to 80 × 80 starting at (5, 9), translate the tight square by (−5, −9), then compare a mistaken assumption that the first grid begins at the new origin with the unknown-grid option. No second encoding here.
3. Enlarge the decoded JPEG from 96 × 96 to 192 × 192 with Pillow bilinear interpolation. Declare the original aligned encode, then bilinear resize.
4. Enlarge the decoded JPEG to that same size with Pillow Lanczos interpolation. Incorrectly declare the same bilinear history as above.
5. Apply the crop from case 2, then encode and decode again as baseline JPEG 4:2:0 at quality 95. Compare declaring only the latest aligned stage, only one unknown stage, and both stages (first grid unknown at the new origin, second aligned).

For each case use the rectangles from the current JavaScript planner. Count the number of **quartets with differences outside** the proposed cover. Each pixel counts once if any colour channel differs in any pair of the quartet. Report an example and the number of divergent positions outside each cover. A visible difference here is sufficient for nonidentity after a repair that preserves the exterior. No classifier, image generation or visibility test is planned. The same four synthetic product photographs recur in every row.
