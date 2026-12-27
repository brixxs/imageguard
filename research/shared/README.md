# A single preview for two private designs

**Which version went into production?** A public image need not answer that question. Start with a fixed set of pixel-aligned designs. Publish one image that stays within an explicit limit of every design in the set. If no such image exists, the [ImageGuard SDK](../../sdk/README.md#one-preview-for-several-designs) returns the smallest possible limit and withholds the pixels.

The instrument below has eight dials. In version A the feet of the pointers turn left or right in the sequence `LRRLLRLR`. In B every turn reverses. The shared preview shows faint traces in **both** directions. Every pixel is the same whichever version you choose for production.

[![Shared instrument preview with large markings](large-shared-640.png)](large-shared-640.png)

## Try the two examples

Click any file to inspect a real Chrome screenshot. These **synthetic, low-contrast specimens** were made locally for this demonstration. We disclose A and B here for reproducibility. Actual publishers should keep their masters private and distribute just the shared preview.

| Mark size | Version A | Version B | Shared preview | Original, high-contrast controls |
|---|---|---|---|---|
| Large | [A](large-A-640.png) | [B](large-B-640.png) | [Shared](large-shared-640.png) | [A](../twins/inputs/large-A-clean.png) · [B](../twins/inputs/large-B-clean.png) |
| Fine | [A](fine-A-640.png) | [B](fine-B-640.png) | [Shared](fine-shared-640.png) | [A](../twins/inputs/fine-A-clean.png) · [B](../twins/inputs/fine-B-clean.png) |

We used the [original instrument](../twins/DESIGN.md) at 640 × 640. To simulate a faint engraving, take each RGB channel value `v` and the darker value `m` at that same coordinate across A and B. Use `m + round((v − m) / 10)` for the low-contrast specimen, rounding exact halves up. Only the differing feet change. The vertical strokes, dial faces outside the feet, background and all other common samples remain untouched.

**The 12-level guarantee starts at these new low-contrast inputs.** Reducing the contrast of the original marks would itself greatly exceed that budget. This is a separate engineering demonstration. A [separate follow-up](MODEL.md) sent these six screenshots to an image generator. [Study 07](../twins/PLAN.md) used the original high-contrast marks.

## What passed and what failed

The cap is the largest allowed change in **any** RGB channel relative to **any** candidate. Values below are measured on the decoded 640 px grid before CSS resizing.

| Input pair | Differing pixels | Largest channel spread | Minimum cap | Result with cap 12 |
|---|---:|---:|---:|---|
| Original large | 1,472 | 226 | 113 | Refused |
| Original fine | 384 | 220 | 110 | Refused |
| Low-contrast large | 1,456 | 23 | 12 | Preview returned |
| Low-contrast fine | 368 | 22 | 11 | Preview returned |

For the large marks the shared preview changed 1,448 pixels relative to A and 1,448 relative to B. The measured maximum change was 12 in each case. For fine marks the counts were 360 and 360 and each maximum was 11. The [report](capture.json) includes full-frame RGB root mean square differences. Small averages can hide noticeable local changes.

**Screenshots.** Chrome 159 at device scale factor 1 rendered each low-contrast pair at CSS widths of 320, 640 and 960 pixels. At each width we captured A, B, the preview computed from [A, B] and a separately drawn preview computed from [B, A]. Across all 24 screenshots, the six pairs of preview PNGs matched byte for byte. All six pairs of source PNGs differed.

As a control, we decoded each A and B screenshot pair and measured which side of each pointer gained more brightness. Within each [mark rectangle](../twins/templates.json), sum the RGB differences A minus B, positive weight to the right of center and negative weight to the left. The signs reproduced the eight original directions for both sizes at all three widths. This test needs **both** input screenshots. It measures the paired signal and says nothing about a person's ability to see the marks.

## Why this bound is exact

At any pixel and RGB channel, let the candidate values run from `m` to `M`. A public byte `p` within `c` of both extremes must satisfy `M − c ≤ p ≤ m + c`. This is possible precisely when `M − m ≤ 2c`. Choosing `floor((m + M) / 2)` attains a worst-case difference of `ceil((M − m) / 2)`. Take the largest such difference over every coordinate and channel. That gives the exact smallest integer cap for the entire image. Every intermediate candidate is covered and duplicates or permutations change nothing.

For example, red values 80 and 103 can both use 91. Its distances are 11 and 12. A cap of 11 cannot work, since the first source would require at most 91 and the second would require at least 92.

```js
import { sharedPreview } from './sdk/index.js';

// Load the same complete set for every private production decision.
const result = sharedPreview([designA, designB], { cap: 12 });
if (!result.ok) throw new RangeError('Required cap is ' + result.report.requiredCap);
const pixels = new ImageData(result.data, result.width, result.height);
```

## What stays private

Assume the candidate set is fixed independently of the choice, and every choice produces exactly the same published file and context. Then observing that file cannot update the odds of which candidate was chosen. For two equally likely choices, the best guess remains 50%. The eight marks here are coupled, so there are only **two** possible designs. The shared image can reveal the design family, possible shapes and even the locations of differences. Someone can still copy the product, redraw the alternatives or guess correctly.

Never choose different decoys based on the private decision. Avoid embedding the master in a web page alongside the preview. Filenames, metadata, thumbnails, earlier releases and product details elsewhere can disclose the choice. Export a single file from a trusted device. The cap applies before resizing, compression or color conversion. There is no guarantee of perceptual invisibility.

## Reproduce locally

Node 18+ runs the SDK tests without dependencies. The screenshot run additionally requires the repository's Playwright dependency and Chrome. Use a fresh destination. The browser test checks raw RGBA equality and exact PNG bytes within the run. PNG hashes may vary across browser versions and platforms.

```sh
node tests/sdk-shared.cjs
out=$(mktemp -d)
node research/shared/capture.cjs "$out/screens"
cmp "$out/screens/capture.json" research/shared/capture.json
```

The [SDK tests](../../tests/sdk-shared.cjs) exhaustively search all 256 candidate bytes for each of the 65,536 ordered source pairs and compare with the SDK result. They also check multiple RGB sources, input permutations, duplicates, malformed inputs and refusal at insufficient caps. The [capture script](capture.cjs) verifies the four source hashes before running. Only six of the 24 screenshots are stored here. The JSON report records every hash.
