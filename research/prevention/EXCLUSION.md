# Do pixels inside the circle affect the exported preview?

**27 December 2026 · Chrome 159.0.8154.113 · Playwright 1.62.1**

In all six tested profiles, changing the decoded pixels inside the chosen circle left the preview byte-for-byte identical. This held for the 1024 px PNG export and Chrome element screenshots at 320, 640 and 960 px. Changing the ring immediately outside the same circle changed all four outputs every time.

These results apply to the selected source pixels and the tested renderings. They do not establish privacy for an entire picture, or prevent someone from inferring a feature from its surroundings.

## What we measured

The [test](../../tests/exclusion.cjs) uses the unchanged [withhold function](../../src/prevent.js) on four synthetic 1024 × 1024 PNGs. The two larger circles come from the [Test 03 capture manifest](captures/manifest.json). Four smaller circles come from the [final Test 04 profiles](pinpoint.json). Each link below opens the recorded 640 px preview.

| Profile | Center (x, y) | Radius | Pixels inside | Identical after interior changes | Different after exterior change |
|---|---:|---:|---:|---:|---:|
| [Radio, omit](captures/radio-omit.png) | 347.20, 566.40 | 123.20 | 47,678 | 16/16 | 4/4 |
| [Suitcase, omit](captures/case-omit.png) | 510.40, 524.80 | 86.40 | 23,456 | 16/16 | 4/4 |
| [Radio, pinpoint](captures/radio-pinpoint.png) | 727.84, 367.84 | 5.68 | 102 | 16/16 | 4/4 |
| [Suitcase, pinpoint](captures/case-pinpoint.png) | 576.40, 519.68 | 5.84 | 105 | 16/16 | 4/4 |
| [Trainer, pinpoint](captures/trainer-pinpoint.png) | 227.04, 558.08 | 7.52 | 176 | 16/16 | 4/4 |
| [Espresso machine, pinpoint](captures/espresso-pinpoint.png) | 491.84, 325.28 | 10.32 | 333 | 16/16 | 4/4 |
| **Total comparisons** | | | | **96/96** | **24/24** |

Coordinates and radii are in decoded source pixels measured from the top left. Only the larger radio profile uses texture reconstruction. The other five use the smooth fill. The counts reflect repeated comparisons of the same four pictures. They cannot estimate the probability of success on an unfamiliar picture.

## How we tested the boundary

1. We verified each source file against its recorded hash and decoded it in Chrome at its native dimensions. The test independently checked every pixel center against the squared radius, including the boundary. The pixel counts agreed with the renderer and both capture manifests.
2. We rendered each unmodified input using its fixed circle and reconstruction setting. All six baseline screenshots at 640 px matched the study PNGs byte for byte.
3. Starting from the decoded source each time, we filled the entire circle with opaque black, then opaque white, inverted the RGB channels in a separate run and finally used repeatable pseudorandom RGBA values with alpha below 255. Some pixels were already black or white. Inversion and the RGBA run each changed every interior pixel. Canvas readback confirmed that every exterior byte stayed fixed, including alpha.
4. We compared the returned canvas pixels, the complete PNG bytes produced by `canvas.toBlob` and screenshots of the canvas element at three CSS widths. Device scale was 1. Each comparison used the corresponding unmodified preview at the same size. No interior replacement changed a single output pixel or PNG byte.
5. For a control, we left the interior fixed and painted a 12 px exterior ring opaque magenta. All four outputs changed for every profile. Even inside the reconstructed circle, every output pixel changed. The fill depends on the surrounding image.

## Limits

The experiment starts **after decoding**. A prior resize, compression step or color conversion may already have spread information outside the selected circle. A feature may extend beyond the chosen radius. Edges, shadows, repeated patterns, reflections and other views can reveal or suggest it. Changing the circle based on image content can also carry information through its location and size.

The test covers a fixed set of pixel replacements in one browser. It does not cover every possible input, inspect source-file metadata, test access to the original, or measure human visibility. Whether a generator can reconstruct a recognizable design is a separate question in [Test 03](PLAN.md) and [Test 04](PINPOINT.md).

## Repeat locally

From the repository root, use Node.js, Playwright and installed Chrome. The test loads local assets in memory. It never writes the modified images. The optional argument saves a new JSON file with per-run pixel counts, checksums and browser versions. Omit it for assertions and console output only.

```sh
shasum -c research/prevention/frozen.sha256
shasum -c research/prevention/pinpoint.sha256
node tests/exclusion.cjs .lab/exclusion.json
```

The test includes the four small circles when `pinpoint.json` exists. Browser versions can differ in PNG encoding and scaling. The test compares each changed output to a baseline produced in the same run and requires a match to the archived 640 px screenshot when the Chrome versions agree.
