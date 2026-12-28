# Brixxs ImageGuard

**ImageGuard is free and open source under MIT.** Work in your browser without an account or image upload. Keep the master private. Anyone can still copy what is visible.

## Can a JPEG give away a detail you erased?

[**Try the four-round challenge**](https://brixxs.github.io/imageguard/halo/?play=1) · [Open the new editor](https://brixxs.github.io/imageguard/halo/) · [Read Study 10](research/halo/README.md) · [Use the SDK](sdk/README.md#withhold-a-detail-after-jpeg-or-resizing) · [Nederlands](docs/README.nl.md)

We removed a small arrow from a JPEG. A trained reader still identified **2,898 of 3,072 directions** from the repaired region and its surroundings. Accounting for the neighboring JPEG blocks brought the score to **768 of 3,072**, exactly one in four. All four alternatives produced identical pixels within each of 768 sets. The reader knew the glyphs and location. Four synthetic photographs, repeated placements and one encoder make this a test of a particular information leak.

[On six new backgrounds](research/halo/holdout/README.md), a ten-way reader identified 67.5% of added digits after a tight repair and 10% after a repair accounting for JPEG. Working from [both designs](research/halo/consensus/BRIDGE.md) can help preserve a nearby line. [Check many arrangements](research/halo/family/README.md) if you can render alternatives.

**[Version 0.9.0](https://github.com/brixxs/imageguard/releases/tag/v0.9.0)** · [Download the single-file editor](https://github.com/brixxs/imageguard/releases/download/v0.9.0/ImageGuard.html) · [Download the research kit](https://github.com/brixxs/imageguard/releases/download/v0.9.0/ImageGuard-Halo-Lab.zip)

Save the HTML file and open it in your browser to work offline. If the photo was cropped, resized or encoded more than once, [guessing its history can fail](research/halo/stress/README.md).

**Eight tiny strokes. 256 possible designs. Can you tell which one we published?**

[**Try the blind test**](https://brixxs.github.io/imageguard/research/ends/match.html?contrast=5) · [**Open the editor**](https://brixxs.github.io/imageguard/ends/) · [**Download the offline app**](https://github.com/brixxs/imageguard/releases/latest/download/Brixxs-ImageGuard-Offline.zip) · [**JavaScript SDK**](sdk/README.md) · [Nederlands](docs/README.nl.md)

[![ImageGuard detects eight pointers on a mixing console. The magnifier shows the original mark, the edited mark and the difference.](docs/ends.png)](https://brixxs.github.io/imageguard/ends/?object=console)

## 0.8 · Which way did the pointer turn?

On the console above, the tiny line at each tip turns up or down. Flip one and you change the design. ImageGuard finds the straight strokes in a single image and spreads the faint line evenly across both sides. Switch between patterns A and B in the editor. The original screenshots differ in **896 pixels**. The public previews differ in **zero**.

We checked all 256 arrangements on each of two instruments. Every arrangement of a given instrument produced the same public pixels. The rest of the design remains easy to copy.

| Try it yourself | What to look for |
|---|---|
| [Change the limit](https://brixxs.github.io/imageguard/ends/?contrast=24&cap=5) | At contrast 24, a limit of 12 works. Even 11 left every design distinct in our [exhaustive test](research/ends/FAMILY.md). |
| [Inspect a subtler version](https://brixxs.github.io/imageguard/ends/?contrast=5&cap=3) | Three levels per channel suffice if the original mark has only five levels of contrast. This version has local tests only. Human invisibility remains unproven. |
| [See the Nano Banana 3 photos](https://brixxs.github.io/imageguard/research/ends/?service=gemini&object=console&reader=visual) | Two blinded AI readers saw all 16 high-contrast directions, just 4 of 32 faint original directions and no clear direction on the shared previews. The faint originals were already difficult to copy. |
| [Inspect the OpenAI rack](https://brixxs.github.io/imageguard/research/ends/?service=openai&object=rack&reader=visual) | The readers tracked both opposite directions at seven of eight rack positions and zero of eight console positions. The built-in image tool is a separate interface from the ChatGPT website. |

**Use this on clean artwork with straight strokes.** This filter changed zero pixels on four ordinary product photos. Compressing or resizing first broke exact equality in all 22 transformed comparisons. Try the [photo editor](https://brixxs.github.io/imageguard/auto/?mode=spread&object=radio) for general contours or [omit a detail](https://brixxs.github.io/imageguard/prevent/) if it must remain private.

[Read Study 09](research/ends/REPORT.md) · [Inspect failure cases](research/ends/ROBUSTNESS.md) · [Download eight screenshots, the exact prompt and a scorer](https://github.com/brixxs/imageguard/releases/download/v0.8.0/Brixxs-ImageGuard-Marks.zip)

### Try it in JavaScript

```js
import { reflectEnds } from '@brixxs/imageguard';

const frame = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
const preview = reflectEnds(frame, { cap: 12 });
console.log(preview.sites, preview.report);
ctx.putImageData(new ImageData(preview.data, preview.width, preview.height), 0, 0);
```

[Install the SDK](#install-in-a-javascript-project) · [Run a complete example](sdk/README.md#balance-stroke-ends-in-one-image). Inspect the output before publishing. Matching counters alone can [miss a background difference](research/ends/FAMILY.md#a-counterexample-with-perfect-counters).

## 0.7 · The radio grille problem

[![ImageGuard finds points across a radio. Three magnified views compare the yellow dial before and after the edit and amplify the difference.](docs/auto.png)](https://brixxs.github.io/imageguard/auto/?mode=spread&object=radio)

The radio has a red pointer, a ridged knob and a small brass fastener. Our first automatic selection missed all three. Every hole in the speaker grille makes a strong candidate. Try switching from **By shape** to **Spread**. The second method gives each additional point in the same area less weight. The rings mark the selected locations. Only the edited pixels appear in your exported PNG.

| What we tested | What happened |
|---|---|
| Did the edit reach the marked regions? | Spread changed pixels in 16/16 regions across four products. By shape reached 13/16. |
| What if you move the photo a few pixels? | Spread reached all 16 regions in 183 of 196 offsets. The first method did so in none. [Alignment test](research/auto/REPORT.md) |
| Could a generator still copy the design? | Yes. Both blinded AI readers saw all 16 features in every condition. [Zoom in on the generated radio](https://brixxs.github.io/imageguard/research/auto/?object=radio) |
| Can people see the edits? | The spread edit changed 1.34% of native pixels by at most 5 levels per RGB channel. We have no human results yet. [Try the blind test](https://brixxs.github.io/imageguard/perception/?set=spread&task=match) |

**The visible design remains copyable.** On constructed pairs the exact brightness profile of an edge can be ambiguous even when the public screenshots are identical. A generator still reproduced every named detail. If one detail must stay private, [leave it out before publication](https://brixxs.github.io/imageguard/prevent/).

[Study 08](research/auto/REPORT.md) used the built-in OpenAI image tool. In a [direct Nano Banana 3 follow-up](research/auto/gemini/REPORT.md), all eight details survived the shape edit on the two available product pairs. [Compare the originals and copies](https://brixxs.github.io/imageguard/research/auto/gemini/). The [previous Nano Banana comparison](research/nanocontour/README.md) used manually selected details. [Download the Study 08 kit](https://github.com/brixxs/imageguard/releases/download/v0.7.0/Brixxs-ImageGuard-Contours.zip) for 16 neutral screenshots, the exact prompt, a scoring sheet and the fixed feature definitions.

## Install in a JavaScript project

The [MIT-licensed library](sdk/README.md) runs in Node, browsers and Web Workers. It has TypeScript declarations and zero runtime dependencies. Download the [GitHub release tarball](https://github.com/brixxs/imageguard/releases/download/v0.9.0/brixxs-imageguard-0.9.0.tgz) and install it locally.

```sh
curl -fsSLO https://github.com/brixxs/imageguard/releases/download/v0.9.0/brixxs-imageguard-0.9.0.tgz
npm install --offline --ignore-scripts ./brixxs-imageguard-0.9.0.tgz
```

### Use the automatic renderer

```js
import { autoContour } from '@brixxs/imageguard';

// Start from the original opaque ImageData each time you change the settings.
const source = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
const preview = autoContour(source, { mode: 'spread', count: 256, cap: 5 });
ctx.putImageData(new ImageData(preview.data, preview.width, preview.height), 0, 0);
console.log(preview.sites, preview.report);
```

[Runnable Node example and API limits](sdk/README.md#select-contours-automatically) · [Contribute a replication](CONTRIBUTING.md)

## 0.6 · One preview for several designs

**Eight tiny engravings. 256 possible designs. One public picture.** If the same file goes out for every design, a screenshot of that file cannot tell someone which version you chose.

[![ImageGuard compares two versions of an instrument with a common public preview. The enlarged knob shows the left foot, shared mark and right foot.](docs/shared.png)](https://brixxs.github.io/imageguard/shared/)

**Before zooming in**, [try four blinded comparisons](https://brixxs.github.io/imageguard/perception/?set=shared&task=match). Can you match the reference to the original or the shared image? Your answers stay local. The four rounds reuse a single instrument.

## What can a screenshot reveal?

Imagine a product launch with several versions of a control panel. You want to show the instrument while keeping the exact engraving private. Load two aligned designs in the [local editor](https://brixxs.github.io/imageguard/shared/). Choose the most you will let any red, green or blue value change. Inspect both originals and the public result under the magnifier. Save **one PNG** and use that same file everywhere, regardless of which version you choose.

Try **High contrast** at the default limit of 12. The export disappears. Those two designs require at least 113 levels per channel for the large marks, or 110 for the fine ones. With the separately constructed faint engraving examples, the minimum is 12 or 11. The editor computes the exact minimum and refuses an impossible request.

**The visible product is still copyable.** This only keeps a selection private when the set, published file and surrounding information are the same for every possible choice. Someone may infer or guess the choice from elsewhere. A small pixel difference can be visible. No human invisibility claim.

### Publish a common preview

```js
import { sharedPreview } from '@brixxs/imageguard';

// Use the same fixed set of opaque, aligned ImageData frames for every choice.
const result = sharedPreview([designA, designB], { cap: 12 });
if (!result.ok) throw new RangeError('Required RGB cap is ' + result.report.requiredCap);
const preview = new ImageData(result.data, result.width, result.height);
canvas.getContext('2d').putImageData(preview, 0, 0);
```

[Runnable example](sdk/README.md#one-preview-for-several-designs) · [Proof of the bound](research/shared/README.md#why-this-bound-is-exact) · [Test all 256 designs](research/shared/FAMILY.md) · [Contribute a replication](CONTRIBUTING.md)

### Test your generator

[Download the screenshot kit](https://github.com/brixxs/imageguard/releases/download/v0.6.0/Brixxs-ImageGuard-Screenshot-Kit.zip) for 14 neutral screenshots, the exact prompt, an empty recording sheet and a local Python reader for the high-contrast controls. [Run a replication](docs/KIT.md) without downloading the complete study archive.

## 0.6 · What survived the screenshot?

| Test | Result | Inspect |
|---|---|---|
| Eight independently reversible, low-contrast pointer feet | Each of two families has 256 distinct private patterns and one shared raster. Reversing the input order produced identical PNGs at 320, 640 and 960 px. | [Proof and a failing control](research/shared/FAMILY.md) |
| Nano Banana 3, suitcase and espresso machine | Two blinded AI readers saw all eight selected features in both fresh pairs, with and without contour edits. | [Original photos, outputs and scores](research/nanocontour/README.md) |
| Nano Banana 3 and the OpenAI tool, strong contrast | All eight directions survived in every retrieved output. The Nano Banana instrument comparison is incomplete. | [Magnify a Nano Banana dial](https://brixxs.github.io/imageguard/research/twins/?service=gemini&view=copy&scale=fine&zoom=mark) · [Missing cases](research/twins/REPORT.md) |
| OpenAI tool, six faint engraving trials | Neither reader could assign a direction to any shared-preview mark. The same happened once on an unmodified control. All six products remained recognizable. | [Compare the six outputs](https://brixxs.github.io/imageguard/research/shared/?size=fine&knob=2&zoom=mark) · [Protocol and decisions](research/shared/MODEL.md) |

The two synthetic engraving families test a narrow publication strategy. The other editors work from a **single image**. Try the [contour editor](https://brixxs.github.io/imageguard/contour/) or [omit a specific detail](https://brixxs.github.io/imageguard/prevent/). Keep the original private.

## 0.5 · Does the shoe still fit?

Look at the [step in the green tread](https://brixxs.github.io/imageguard/research/contour/?object=trainer&detail=sole). Choose the new trial, repeat or two unedited controls. The first two comparisons suggested a drop in edge similarity. Two generations of the original differed just as much. We set up [six more randomized pairs](research/contour/SOLE.md) to check that observation. The average decline was 0.0189 on a 0–1 scale (one-sided paired randomization p = 0.281). The result fell short of both planned criteria.

The new editor reduces fine deviations from the local direction of a contour. Pick the details that matter, control the maximum change and export a PNG. It runs locally. In the [primary experiment](research/contour/REPORT.md), two blinded AI reviewers still saw **all 16 features** in the OpenAI copies. No human invisibility claim. The 0.5 gallery uses historical Gemini results. [Fresh comparisons](research/nanocontour/README.md) are in 0.6. The built-in OpenAI tool and the ChatGPT website are separate test surfaces.

[**Try the one-pixel experiment →**](https://brixxs.github.io/imageguard/research/contour/edge.html) A small shift of an actual brightness boundary can vanish completely from the published pixels. We found [1,718 independent examples](research/contour/AMBIGUITY.md) on four real input rasters. The visible designs remained easy to infer.

[Method and data](research/contour/REPORT.md) · [Perception research](research/contour/LITERATURE.md) · [Local edge controls](research/contour/LOCAL.md) · [Editor source](src/contour.js)

## Earlier experiment · 512 locations

**Can you remove information from 512 places in a photo and still recognize the product?** [Try the blind test](https://brixxs.github.io/imageguard/perception/?set=field&task=match) before looking at the results.

[**Open the editor**](https://brixxs.github.io/imageguard/field/) · [**Two sources, one export**](https://brixxs.github.io/imageguard/field/proof.html) · [**Inspect 28 recreations**](https://brixxs.github.io/imageguard/research/field/) · [**Download the offline app**](https://github.com/brixxs/imageguard/releases/latest/download/Brixxs-ImageGuard-Offline.zip) · [Nederlands](docs/README.nl.md)

You can keep some source pixels private while publishing a useful preview. Can you also stop an image generator from rebuilding the whole design? We tried it on four fictional product photos with Nano Banana 3 and the OpenAI image generator built into the ChatGPT environment.

**The products survived.** All eight primary comparisons preserved the six features we specified in advance. Even our strongest, visibly damaging treatment left recognizable products. We kept each result, including the failures.

[![Matched OpenAI generations made from a clean screenshot and a screenshot with 512 small regions replaced. Both preserve the original radio’s design.](docs/field.webp)](https://brixxs.github.io/imageguard/research/field/)

## A result you can verify without trusting a model

Open [Two sources, one export](https://brixxs.github.io/imageguard/field/proof.html). Switch between two constructed versions of a radio that differ in **25,088 pixels**. Turn on the difference view. Now compare their public files. The editor runs twice, selects the same sites and produces two **byte-identical PNGs**.

In a separate [test on four photographs](research/field/REPORT.md), a simple brightness comparison distinguished every deliberately added difference at all 512 locations before processing. After processing, the two screenshots matched exactly at 320, 640 and 960 pixels. This is a result about deliberately constructed variations. A generator can still infer plausible detail or copy the shared design.

## Try it on your own photo

1. Open [the editor](https://brixxs.github.io/imageguard/field/) and select a photo. Everything runs in your browser. The editor needs no account, upload, API key or model download.
2. Choose 128, 256, 512 or 1,024 small patches. **Quiet** limits the change to 12 of 255 levels per color channel. **Random** is a placement control. **Full** allows visible damage. The editor reports how many patches were actually eligible.
3. Switch between the photo, export and highlighted changes. Inspect the 8× views before saving. Keep the master private. Use [the manual editor](https://brixxs.github.io/imageguard/prevent/) if you need to omit a specific mark.

**There is no evidence of human invisibility yet.** The [observer task](https://brixxs.github.io/imageguard/perception/?set=field&task=match) runs locally and submits no answers. The [full report](research/field/REPORT.md) covers 144 local screenshot comparisons, both model interfaces, two blinded AI reviewers, four unavailable follow-ups and a close look at the suitcase. [Research review](research/field/RELATED.md) · [Code](src/field.js) · [Reproduce the scores](research/field/FIDELITY.md)

<details>
<summary>Earlier study · What if you replace one detail by hand?</summary>

You want to show a product before launch and keep one design detail under wraps. ImageGuard replaces that detail with material estimated from the surrounding photo. Anyone taking a screenshot gets the public preview. Your original stays on your device.

We gave Gemini twenty product screenshots, each in a fresh conversation, and asked Nano Banana 3 to recreate the product in a showroom. **All 20 products stayed recognizable.** In four new pairs, a tiny detail appeared in every clean generation and disappeared in every version where we had withheld it. The smallest edit excluded 102 of 1,048,576 source pixels.

[![Two Nano Banana 3 photographs of the same suitcase. The enlarged bird emblem shows a single difference at the eye.](docs/prevention.webp)](https://brixxs.github.io/imageguard/research/prevention/)

> The preview itself changes. A person can inspect it, copy what remains or infer what is missing. **We have no human evidence of invisibility.** The two subtle filters we tried failed to prevent reproduction of the selected features.

## Make your own preview

1. Open [the editor](https://brixxs.github.io/imageguard/prevent/). Choose **Tiny detail** on the sample radio and look at the 8× view. Try **Large detail** to see how the repair changes on a repeating grille.
2. Open your own photo. Put the circle over one detail, leaving a margin. Tap the magnified original or use the arrow keys to fine-tune the position. Try **Continue texture** on a repeating surface.
3. Check the export, including shadows and reflections. For each selection the editor inverts the selected source pixels on a second local copy, runs the same repair again and compares every output pixel. A mismatch blocks the download.
4. Save the PNG. Share only this file, keep the original private, and inspect what a screenshot looks like at the intended size. If guessing the missing detail would cause real harm, keep the image private.

Everything runs in your browser. The editor accepts opaque PNG, JPEG and WebP files up to 4,194,304 pixels and 4096 pixels per side. It works at the decoded resolution. No account, upload, API key or model download is required.

## What did the tests show?

| Treatment in the reference | Feature reproduced from clean screenshot | Feature reproduced after treatment |
|---|---:|---:|
| Fine texture | 4/4 | 4/4 |
| Local contour adjustment | 2/2 | 2/2 |
| Replace a whole emblem | 2/2 | 0/2 |
| Replace a tiny detail | 4/4 | 0/4 |

The first three rows share controls. We chose the small details after seeing the first experiment, then ran fresh controls. Four synthetic products, one prompt and two AI reviewers from the same model family make this a pilot. The [full report](research/prevention/README.md) includes the prompt, controls, screenshots, original downloads, scoring criteria and failures.

**What did we verify locally?** We substituted four different sets of values for the selected pixels on six examples. All 96 comparisons of PNGs and screenshots matched their baselines. All 24 tests that changed the surrounding ring differed. [See how the pixel test works](research/prevention/EXCLUSION.md).

**Can viewers see the change?** Try [matching a reference](https://brixxs.github.io/imageguard/perception/?set=pinpoint&task=match) or [identifying the edited side](https://brixxs.github.io/imageguard/perception/?set=pinpoint). Answers stay on your device. A single score cannot establish invisibility. [Observer study design](research/prevention/OBSERVERS.md) · [Color and structure](research/prevention/VISIBILITY.md)

</details>

## Other tools in ImageGuard

[Studio](https://brixxs.github.io/imageguard/) can cover a larger area in a static image. Its interactive HTML preview contains two views. Read the [privacy test](docs/PRIVACY.md) before sharing.

[Trace lab](https://brixxs.github.io/imageguard/trace/) creates up to 16 subtly different editions of a photo and lets you look for the pattern later. It cannot establish authorship or stop copying. Keep the private key and the original separate from the edition you publish.

<details>
<summary>Explore edition tracing and our earlier OpenAI experiments</summary>

## Try it in a minute

1. Open [Trace lab](https://brixxs.github.io/imageguard/trace/) and use the sample radio. Choose an edition, for example **06**.
2. Select **Test this edition** to check the marked pixels in memory. For a real test, download the PNG and save your private JSON key separately.
3. Display the PNG and take a screenshot of just the whole image, edge to edge. In **Identify a copy**, load the same key and choose your screenshot.
4. Repeat with an unmarked screenshot. An inconclusive result means the evidence was too weak. Try a new key as another control.

For your own photograph, use one fresh key per original. Record which edition you published where. Never send the key with the picture. The page forgets the key on reload. For the optional source-assisted check, start with a square opaque PNG and keep the original file.

<details>
<summary>Preview the edition picker</summary>

[![Trace lab with 16 editions, a PNG export and a separate key download](docs/trace.webp)](https://brixxs.github.io/imageguard/trace/)

</details>

## Choose the right tool

| You want to… | Open | What to keep in mind |
|---|---|---|
| Keep a detail out of a public preview | [Studio](https://brixxs.github.io/imageguard/) → mask a detail | Use a generous mask and export a static PNG or static HTML. The interactive preview contains both views. [Leakage test](docs/PRIVACY.md) |
| Tell distributed copies apart | [Trace lab](https://brixxs.github.io/imageguard/trace/) | Sixteen patterns per key. A pattern can be visible on a plain background, erased or imitated. |
| Check a screenshot | [Trace lab](https://brixxs.github.io/imageguard/trace/) → Identify a copy | Needs the key. Crops, borders and complex textures can cause missed detections. |
| Examine an AI edit | [Local comparison tool](docs/IDENTIFY_COPY.md) | Needs the original, key, candidate, Python, Node and Chrome. Square opaque PNGs only. |
| Review the failures | [Paired study](https://brixxs.github.io/imageguard/experiment/) · [First 14 trials](https://brixxs.github.io/imageguard/research/) | Switch to the trainer, then the unmarked controls. Every trial is included. |

## What survived in the earlier OpenAI trials?

We took real browser screenshots and used each as the **only image reference** for a new OpenAI product photo. The editor received the same written request for every object in the second study. We kept each result. The protocol, exact inputs, prompts, outputs, decisions and rejected matches are in the repository.

| Test | Correct edition | Wrong edition | Inconclusive |
|---|---:|---:|---:|
| [26 example files, 640 px screenshot](tests/EDITION_TESTS.md) · browser | 23 | 0 | 3 |
| Same screenshots, then JPEG quality 71 · browser | 23 | 0 | 3 |
| [Four marked product screenshots](research/editions/README.md) · browser | 3 | 0 | 1 |
| Same four, after AI generation · browser | 0 | 0 | 4 |
| Same four, after AI generation · **with original** | **3** | **0** | **1** |

The source-assisted check found the radio, suitcase and espresso machine. The correct edition of the trainer ranked first but scored **0.05974**, below the preselected cutoff of **0.060**. We left it inconclusive. The four clean generations received no edition. A separate [wrong-key check](tests/NEGATIVES.md) produced no assignments in 512 browser checks on 16 files. Those are repeated measurements on four objects.

The examples are synthetic. One service, one prompt and four objects cannot establish a general success rate. There is no independent replication yet. The [test plan](research/editions/PLAN.md) and the original CLI used different regions for comparison. [Both analyses](research/editions/README.md) gave the same decisions.

### Did edition marking prevent copying?

In [our first study](research/STUDY.md), all six scored product features survived in all 12 unmasked generations, including ones with a learned texture. The only tested intervention that withheld the radio’s star was a visible replacement over that detail, in two of two trials. The rest of the design remained recognizable. If a detail must stay private, leave it out of the public image and check the exported result.

## How edition tracing works

The [renderer](src/editions.js) lays out a 64 × 64 grid. Within each 4 × 4 block, 16 Walsh patterns are rearranged and signed using the key. Every pair of patterns has zero dot product in that block before smoothing. Rendering changes each opaque color channel by at most three levels out of 255. Interpolation and editing can weaken the separation.

The browser uses alternating blocks to search for alignment and choose an edition. The remaining blocks test that choice against all alternatives. The [source-assisted detector](research/feature_lab/IDENTIFY.md) aligns the candidate to the original once and compares the residual with all 16 expected patterns. It can decline to assign an edition. Neither score is a probability.

[Related work and credits](docs/PRIOR_ART.md) · [Raw scores](research/editions/scores/summary.json) · [Reproduction guide](research/editions/README.md) · [Privacy](SECURITY.md)

</details>

## Run offline or contribute

For normal use, [download the ZIP](https://github.com/brixxs/imageguard/releases/latest/download/Brixxs-ImageGuard-Offline.zip), extract the folder and open `halo/index.html`. The blind tests, editor, Studio and Trace lab work offline. The research galleries link to the web. Studio and Trace lab resize the longest side to 2048 pixels when necessary.

For development, install Node.js 22 or later and Google Chrome. The browser code has no build step.

```sh
git clone https://github.com/brixxs/imageguard.git
cd imageguard
npm ci
npm test
```

For the Python comparison, follow the [setup and worked radio example](docs/IDENTIFY_COPY.md). Once set up, run this from the repository root with your own local files.

```sh
node tools/identify-copy.cjs --key .private/key.json \
  --source .private/original.png --candidate .private/candidate.png \
  --out .private/report.json
```

### Help us find the limits

Can you repeat this with another image service, hand-drawn illustration or a new camera angle? [Share a replication](https://github.com/brixxs/imageguard/issues/new/choose) with clean controls, misses and false matches. [Contributing guide](CONTRIBUTING.md) · [Watch releases](https://github.com/brixxs/imageguard/releases)

Built by [Brixxs](https://github.com/brixxs). [MIT license](LICENSE). Research prototype v0.9.0. [Image credits and prior work](docs/PRIOR_ART.md)
