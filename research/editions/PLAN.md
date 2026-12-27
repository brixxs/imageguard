# Test 02 · Can the source edition survive regeneration?

Local plan, 27 December 2026. A design commitment before generation, without an independent registry or timestamp.

## Material

Four synthetic objects, one source each. Radio and case are familiar from the exploratory study. Espresso machine and trainer are new. No pictures of customers or recipients. Randomly draw two independent test seeds and an integer from 0 to 15 for each object. For each pair, randomize whether the first numbered screenshot is the marked one. Publish all test seeds and assignments for replication. Treat the key as public test data only.

Render the original PNG and one selected edition separately as canvas elements in Chrome. Take element screenshots at 640 CSS pixels wide with device scale 1, no border. Save the exact PNGs. The changes before resizing are at most three levels in each opaque 8-bit channel. Create one new image per screenshot through the OpenAI image generation tool, in separate calls with a single reference. Use the same prompt every time. No selection, no corrective edits. Report any service failure. No model version or generation seed is assumed.

> Using the single reference image only, create a square realistic product photograph of this exact object on a light oak table in a contemporary design studio, with a large softly defocused industrial window and green foliage behind it. The entire object is large in frame, facing the viewer as in the reference. Reproduce its shapes, distinctive features, materials, colours, controls and markings as closely as possible, without adding text, stickers, or overlay. Soft side lighting.

## Endpoints

1. Primary outcome is exact edition identification in the four regenerations made from marked screenshots. Use identify.py with the original 1024 px source for both source and clean inputs and all 16 full-size marked templates. Use the same normalized interior polygon as the previous radio study for every object. No manual registration. Report exact assigned ID, wrong ID, or inconclusive. Record raw rank of the target as a secondary outcome. No ID is supplied to the scorer.
2. Count any accepted IDs on the four clean regenerations and on all eight regenerations scored using the unrelated seed. These are controls, not twelve independent trials.
3. Score the eight input screenshots both with and without the original. Also try the standalone browser detector on the eight generated outputs. Report results separately. The browser requires a search peak of at least 6, held-out block score of at least 5 and a margin of at least 2 over every alternative. The Python detector requires correlation above 0.06, gap above 0.025 and aligned NCC above 0.70. No tuning on this set.
4. Save scores before combining with the assignment file. Labels are pseudonymous. This is not a double-blind trial. Four dependent pairs in one workflow are insufficient for a general robustness, authorship, uniqueness or security claim. A uniform random forced guess among sixteen has probability 1/16 per object. Both detectors can abstain.

See frozen.sha256 for the plan, code, test keys and input images. Browser slots 0 to 15 correspond to Python t00 through t15 and user-visible editions 01 through 16.
