# Brixxs ImageGuard

**Which copy of your photo became the reference for an AI edit?**

[**Try Trace lab**](https://brixxs.github.io/imageguard/trace/) · [**Download the offline app**](https://github.com/brixxs/imageguard/releases/latest/download/Brixxs-ImageGuard-Offline.zip) · [**Explore the experiment**](https://brixxs.github.io/imageguard/experiment/) · [Nederlands](docs/README.nl.md)

You send the same product shot to three publishers. A week later, the product turns up in a different room, in an image you never made. Could you tell which version was used?

ImageGuard lets you publish up to **16 subtly different editions** of a photo and look for the pattern later. You can also replace a design detail before sharing. The browser tools run locally, with no account, image upload or API key. The optional Python tool compares a suspected copy with your original.

[![A radio screenshot beside an OpenAI generation on a new background. The fifth pattern has the strongest correlation of all 16.](docs/experiment.webp)](https://brixxs.github.io/imageguard/experiment/)

> **This is an experimental trace, not proof of ownership.** The marks did not stop the image generator from reproducing a product. In a four-object pilot the original-assisted detector identified three editions after generation. The browser by itself identified none of those four.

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

## What actually survived?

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

### Does this prevent copying?

In [our first study](research/STUDY.md), all six scored product features survived in all 12 unmasked generations, including ones with a learned texture. The only tested intervention that withheld the radio’s star was a visible replacement over that detail, in two of two trials. The rest of the design remained recognizable. If a detail must stay private, leave it out of the public image and check the exported result.

## How it works

The [renderer](src/editions.js) lays out a 64 × 64 grid. Within each 4 × 4 block, 16 Walsh patterns are rearranged and signed using the key. Every pair of patterns has zero dot product in that block before smoothing. Rendering changes each opaque color channel by at most three levels out of 255. Interpolation and editing can weaken the separation.

The browser uses alternating blocks to search for alignment and choose an edition. The remaining blocks test that choice against all alternatives. The [source-assisted detector](research/feature_lab/IDENTIFY.md) aligns the candidate to the original once and compares the residual with all 16 expected patterns. It can decline to assign an edition. Neither score is a probability.

[Related work and credits](docs/PRIOR_ART.md) · [Raw scores](research/editions/scores/summary.json) · [Reproduction guide](research/editions/README.md) · [Privacy](SECURITY.md)

## Run offline or contribute

For normal use, [download the ZIP](https://github.com/brixxs/imageguard/releases/latest/download/Brixxs-ImageGuard-Offline.zip), extract the folder and open `index.html`. The two editors work offline. The research galleries link to the web. Both editors reduce the longest side to 2048 pixels when necessary.

For development, install Node.js 22 or later and Google Chrome. The browser code has no build step.

```sh
git clone https://github.com/brixxs/imageguard.git
cd imageguard
npm install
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

Built by [Brixxs](https://github.com/brixxs). [MIT license](LICENSE). Research prototype v0.2.0.
