# Help test ImageGuard

Start with [the blinded matching task](https://brixxs.github.io/imageguard/perception/?set=pinpoint&task=match) before opening [the 20 screenshot trials](https://brixxs.github.io/imageguard/research/prevention/). A failed replication is especially useful. If you have an idea, [open an issue](https://github.com/brixxs/imageguard/issues/new/choose) or submit a small pull request. Never attach a private detection key, customer photo or a recipient list.

## Run locally

Open `prevent/index.html` for the detail editor, `perception/index.html` for the blind tests, `index.html` for Studio or `trace/index.html` for Trace lab. For tests, use Node.js 22 or newer and desktop Chrome.

```sh
npm install
npm test
node tests/negatives.cjs
```

The optional [source-assisted detector](docs/IDENTIFY_COPY.md) uses Python 3.12. For the [paired experiment](research/editions/README.md) keep trial inputs and all alignment choices fixed. Neither routine needs GPU access. Tests do not generate new AI images or call a hosted AI service. Package installation and the separate optional neural texture lab may download dependencies or model weights.

## Replicate the distributed treatment

Start with [the 512-site study](research/field/REPORT.md) and [the new blind test](https://brixxs.github.io/imageguard/perception/?set=field&task=match). Use the same clean input for repeated controls. A different crop or angle can lower pixel scores even for a faithful reconstruction. Report framing changes and failed registration alongside feature scores. Avoid uploading participants’ trial files or confidential photographs.

## Replicate a prevention result

Choose unseen images. Decide in advance which detail matters, how you will score it, how many generations to keep and what counts as an unclear result. For each object, keep an unedited control and an edited capture at the same size. Record the service label and randomize which version goes first. A missing detail only counts as a change if the corresponding control reproduces it. Report the reverse cases too. Keep human visibility testing separate. [Full study](research/prevention/README.md) · [Prospective observer protocols](research/prevention/OBSERVERS.md)

## Replicate edition tracing

1. Use imagery you can publish, preferably new objects, portraits with consent, illustration, complex textures or photographs with a different camera angle.
2. Before starting, write down the number of sources, edition assignment, capture sizes, prompts, thresholds, failure rule, and which original or key the evaluator may see. Freeze all decisions and record model details when available.
3. For each object keep a marked and an unmarked capture. Use the same request for both. Preserve every result. Include the wrong key and any inconclusive results. Report recognizability separately.
4. Save scores before inspecting labels. Count independent source objects, not retries, enlargements, crops or repeated keys. Include examples where a plausible-looking edit lost the signal.
5. For code changes keep the frozen experiments intact. Introduce a versioned method with its own tests. Explain dependencies, licensing, runtime, privacy and possible false assignments.

Priorities include independent reproduction with a second image service, hard negatives from similar-looking products, evaluation on unseen real photographs, and blinded human assessments of visible artifacts. Do not use the project for service disruption or for identifying people.
