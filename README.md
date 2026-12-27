# Brixxs ImageGuard

**How much of a design can an image generator recover from one screenshot?** Start with the [blind test](https://brixxs.github.io/imageguard/perception/?set=contour&task=match), then inspect the copies at the exact places we changed.

[**Edit your own photo**](https://brixxs.github.io/imageguard/contour/) · [**Compare 16 details**](https://brixxs.github.io/imageguard/research/contour/) · [**Download the offline app**](https://github.com/brixxs/imageguard/releases/latest/download/Brixxs-ImageGuard-Offline.zip) · [Nederlands](docs/README.nl.md)

## 0.5 · Does the shoe still fit?

Look at the [step in the green tread](https://brixxs.github.io/imageguard/research/contour/?object=trainer&detail=sole). Choose the new trial, repeat or two unedited controls. The first two comparisons suggested a drop in edge similarity. Two generations of the original differed just as much. We set up [six more randomized pairs](research/contour/SOLE.md) to check that observation. The average decline was 0.0189 on a 0–1 scale (one-sided paired randomization p = 0.281). The result fell short of both planned criteria.

The new editor reduces fine deviations from the local direction of a contour. Pick the details that matter, control the maximum change and export a PNG. It runs locally. In the [primary experiment](research/contour/REPORT.md), two blinded AI reviewers still saw **all 16 features** in the OpenAI copies. No human invisibility claim. Gemini required verification, so the Nano Banana comparisons shown here are historical. The built-in OpenAI tool and the ChatGPT website are separate test surfaces.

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

For normal use, [download the ZIP](https://github.com/brixxs/imageguard/releases/latest/download/Brixxs-ImageGuard-Offline.zip), extract the folder and open `contour/index.html`. The blind tests, editor, Studio and Trace lab work offline. The research galleries link to the web. Studio and Trace lab resize the longest side to 2048 pixels when necessary.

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

Built by [Brixxs](https://github.com/brixxs). [MIT license](LICENSE). Research prototype v0.5.0. [Image credits and prior work](docs/PRIOR_ART.md)
