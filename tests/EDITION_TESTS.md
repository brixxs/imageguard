# Browser test for the 16 release slots

## Fixed design

The unit of observation is a source image. The test uses every PNG and JPEG file in the local [scikit-image 0.26.0 sample directory](https://scikit-image.org/docs/stable/api/skimage.data.html), sorted by filename. This collection includes close relatives, synthetic patterns, grayscale examples and photographs. Some files have already been used to check ImageGuard's separate single-pattern detector. This is a fixed engineering check on a small convenience set. It cannot establish a population error rate.

The test calls the unmodified browser functions in [editions.js](../src/editions.js). It freezes the source for the duration of a run and records the source digest. It does not choose thresholds or optimize the assignment after seeing results. There is one deterministic slot assignment per source image. The assignment is not stratified by slot. Test seeds are public, intended only for reproduction.

For each filename, concatenate the UTF-8 prefix `Brixxs ImageGuard/editions-holdout/v1/`, a label, a slash and the filename including extension. Use the first 32 hexadecimal characters of SHA-256 with labels `mark` and `other` as the two distinct 16-byte test seeds. Use the first hexadecimal character with label `slot` as an integer from 0 to 15.

The script renders a clean canvas and an independently marked canvas at a width of 640 CSS pixels, preserving the aspect ratio. It captures each with Playwright's element screenshot in headless Chrome at device pixel ratio 1 on a white page. The screenshot is passed to the detector as captured, as a browser JPEG encoded with quality 0.71 and decoded again, and after a separate high-quality canvas resize to 320 pixels wide. The resize starts from the screenshot, not the JPEG. These three measurements share an image and are not independent observations.

- **Clean.** Measure the unmarked screenshot with the intended seed.
- **Marked.** Measure the marked screenshot with the intended seed.
- **Wrong seed.** Measure the very same marked screenshot with the other seed.

A positive test is correct only when the detector returns the assigned zero-based slot under the intended seed. A null result is inconclusive. Any other numeric assignment is wrong. In both negative conditions, a null result is a correct rejection and any returned slot is a false assignment, including the original number under a wrong seed. The JSON counts correct rejections as a subset of inconclusive results. Never add those two columns together.

## Reproduction

Run from the repository root with the project's Node dependencies, Google Chrome and the scikit-image data directory available locally. No photos, screenshots or external services are needed beyond these installed examples and local programs. The JSON contains filenames, checksums, test seeds, slot assignments, detector decisions, raw scores, margins and peaks. Screenshots remain in memory.

```sh
node tests/editions.holdout.cjs /path/to/skimage/data tests/editions.holdout.results.json
```

This experiment measures the detector after browser display and simple transformations. It does not measure copying, image generation, legal provenance, security against deliberate removal, or the identity of a person.

## Results on 27 December 2026

**The detector returned the assigned slot for 23 of the 26 marked examples (88.5%) in each view.** It abstained on the same three files throughout. Those files were `grass.png`, `gravel.png` and `ihc.png`. There were no incorrect slot assignments in this run.

| Condition | View | Correct slot | Inconclusive | Wrong slot |
|---|---|---:|---:|---:|
| Clean | Chrome screenshot at 640 px | — | 26 | 0 |
| Clean | Screenshot then JPEG 71 | — | 26 | 0 |
| Clean | Screenshot resized to 320 px | — | 26 | 0 |
| Marked | Chrome screenshot at 640 px | 23 | 3 | 0 |
| Marked | Screenshot then JPEG 71 | 23 | 3 | 0 |
| Marked | Screenshot resized to 320 px | 23 | 3 | 0 |
| Wrong seed | Chrome screenshot at 640 px | — | 26 | 0 |
| Wrong seed | Screenshot then JPEG 71 | — | 26 | 0 |
| Wrong seed | Screenshot resized to 320 px | — | 26 | 0 |

Headless Chrome 159.0.8154.113 and Playwright 1.62.1 captured 52 screenshots. The detector required a first-pass peak of at least 6, a held-out score of at least 5 and a held-out margin of at least 2 over the next slot. All three missed images had a peak below 6 in every view. Both grass and gravel were assigned slot 15, with different seeds. This design cannot separate the effects of photo content, slot and seed. The fixed assignments covered 11 of the 16 slots.

The two clean chessboard files rendered to identical screenshot bytes. For 14 source files in each condition, resizing to 320 pixels gave exactly the same scores as direct screenshot detection. The detector already resamples to 320 × 320 internally. The 234 detector calls therefore provide repeated observations on a small collection. Zero false assignments here does not imply zero false positives in the field.

[Reproduction script](editions.holdout.cjs) · [Per-image scores, full summary and file checksums](editions.holdout.results.json)
