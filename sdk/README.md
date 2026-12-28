# @brixxs/imageguard

Withhold a detail after resizing or JPEG compression. [Balance the ends of straight strokes](#balance-stroke-ends-in-one-image), [find contours automatically](#select-contours-automatically), [mark rectangles](#mark-rectangles) by hand or create one [shared preview](#one-preview-for-several-designs) of several designs. Works with decoded images in Node, a browser or a Web Worker. The single ECMAScript module has no runtime dependencies, model downloads, telemetry or network calls.

**The visible design can still be copied.** A color limit describes an 8-bit channel change. It cannot guarantee that a person will miss an edit or a model will lose the design. Keep the master private. [Compare the screenshots and generations](https://brixxs.github.io/imageguard/research/contour/) or [try the editor](https://brixxs.github.io/imageguard/contour/).

## Install a local archive

Download the [SDK archive](https://github.com/brixxs/imageguard/releases/download/v0.9.0/brixxs-imageguard-0.9.0.tgz). You can build one from a source checkout with Node 18 or newer and npm. Run these commands from the repository root.

```sh
node tests/sdk.cjs
node tests/halo.cjs
npm pack ./sdk
```

Copy `brixxs-imageguard-0.9.0.tgz` into your own application directory. In that directory, run the following command.

```sh
npm install --offline --ignore-scripts ./brixxs-imageguard-0.9.0.tgz
```

Only the library, TypeScript declarations, CLI, README and license accompany the package manifest. The package is marked private to avoid accidental registry publication. For a build without npm, copy `sdk/index.js` and the MIT license to your project, then import the file by its relative URL.

## Withhold a detail after JPEG or resizing

An image can carry traces of a design choice outside the original mark. Identify the same source boxes for every possible design. Include all locations where the private choice could appear. Use the original before conversion when you have it. If you have only a converted image, describe how it was made.

| Available input | Method | What to inspect |
|---|---|---|
| One decoded frame and its processing history | `planHalo` and `withholdHalo` | How much of the surrounding image will be replaced? |
| A fixed set of 2–16 aligned alternatives | `consensusHalo` | Can a common preview keep the surrounding detail? |
| The same fixed set with narrow marks on a smooth surface | `bridgeHalo` | Does filling across each mark preserve the details at its ends? |
| A local renderer for every possible combination of marks after one aligned JPEG pass | `compileHaloFamily` | Which positions vary, and does each actual candidate pass the final check? |

### Run a local example

Save this as `halo.mjs`, then run `node halo.mjs`. The two marks interact at a third pixel. This fixture simulates decoded pixels to illustrate the API. In production, supply your own decoder and the exact conversion process.

```js
import { planHalo, withholdHalo, consensusHalo, bridgeHalo, compileHaloFamily } from '@brixxs/imageguard';

const width = 64, height = 32;
const boxes = [8, 24].map(x => ({ x, y: 8, width: 1, height: 1 }));
const options = { boxes, steps: [{ type: 'jpeg', grid: 'aligned' }] };
function render([a, b]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) data.set([40, 60, 70, 255], i);
  data[4 * (8 * width + 8)] += 90 * a;
  data[4 * (8 * width + 24)] += 90 * b;
  data[4 * (8 * width + 16)] += 5 * (a ^ b);
  data[4 * (4 * width + 4)] = 220; // shared bright accent
  return { width, height, data };
}

const frames = [[0, 0], [1, 0], [0, 1], [1, 1]].map(render);
const regions = planHalo(width, height, options);
const single = withholdHalo(frames[1], options);
console.log(regions.length, single.report.excluded); // 2 561

const common = consensusHalo(frames, options);
if (!common.ok) throw new Error('Differences outside the planned regions');
console.log(common.report.varying, common.report.fringeCap); // 1 3
console.log(common.data[4 * (4 * width + 4)]); // 220

const bars = boxes.map(box => ({ ...box, width: 4 }));
const restored = bridgeHalo(frames, { ...options, boxes: bars });
if (!restored.ok) throw new Error('Review the source boxes and conversion steps');
console.log(restored.report.bridged); // 2

const audit = await compileHaloFamily({ width, height, boxes, levels: 2 }, render);
const preview = audit.check(frames[1]);
if (!preview.ok) throw new Error('Candidate differs outside the audited mask');
console.log(audit.report.probes, audit.report.excluded); // 4 3

const unexpected = render([1, 0]);
unexpected.data[4 * (31 * width + 63)]++;
console.log(audit.check(unexpected).ok); // false
console.log(consensusHalo([...frames, unexpected], options).ok); // false
```

### Plan a single edit

`planHalo(width, height, options)` returns one decoded rectangle per source box. `withholdHalo(frame, options)` runs the same plan, erases the entire union and fills it using surrounding pixels. It returns fresh RGBA `data`, dimensions, projected `boxes` and a private report. Overlaps count once in `excluded`. The `changed` count measures actual differences from this input. There is no color limit. Large regions can remove adjacent design features.

- Use 1–128 integer `{x, y, width, height}` boxes wholly inside the source. These include the top and left edges and exclude the right and bottom edges. A repair needs at least one pixel outside the union.
- Declare 0–16 `steps` in order. Use `[]` for native data. A step describes an operation **already performed**. For a bilinear resize use `{ type: 'resize', width, height }` with the destination size. For JPEG use `{ type: 'jpeg', grid: 'aligned' }` if the grid begins at the top left. Use `'unknown'` if only its offset is uncertain.
- The model assumes JPEG influence stays within intersecting 16 × 16 blocks plus one pixel around them. The unknown grid option covers all grid offsets under that assumption. Different filters, adaptive processing, reflections, crops or missing steps can leave evidence elsewhere.
- `sourceWidth` and `sourceHeight` default to the decoded dimensions. Supply the original size when different. Each source and intermediate image must fit 16,384 px per side and 16,777,216 pixels overall. The final dimensions must match the supplied opaque frame, at most 4,096 px per side and 4,194,304 pixels. Use 8-bit RGBA bytes on a non-shared buffer.

### Keep the surroundings in a common preview

`consensusHalo(frames, options)` requires the same source and final dimensions. Intermediate sizes may differ. The core is the original union of boxes. The fringe is the rest of the projected area. Keep the entire alternative set fixed regardless of which variant is private.

For each fringe channel the common value is the midpoint of the extreme samples rounded down. Equal samples stay unchanged. Core pixels are replaced using those common surroundings. A success returns `ok: true`, fresh pixels, dimensions and a report. The smallest possible worst error on the **fringe only** is `fringeCap`. The core has no such limit. The report counts distinct core positions (`excluded`), varying fringe positions (`varying`) and changes relative to the first frame (`changed`). An observed difference beyond the projected area returns `{ ok: false, report: { outside } }` with a count of affected positions and no image.

### Replace narrow marks beside a line

`bridgeHalo(frames, options)` uses the same fixed set, limits and refusal rules as `consensusHalo`. For a horizontal rectangle it blends the common pixels immediately above and below each column. For a vertical rectangle it blends left and right along each row. The interpolation is linear, with half levels rounded up. This keeps a line touching the short end from spreading into the repair.

The whole rectangle keeps the standard consensus fill if it is square, overlaps another core, touches a frame edge that leaves an anchor missing or has an anchor inside another core. The report adds `bridged`, the number of rectangles interpolated, and recalculates `changed` against the first frame. Differences beyond the projected area still return `ok: false` without pixels.

In an exploratory test on two synthetic instruments, we used separate boxes for the marks on each side of a pointer. Across 22 conversions, all 176 repeated pointer measurements retained at least 90% of the neutral drawing’s local contrast, versus 2 with the standard consensus fill. The same two products motivated the change. **Inspect real edges carefully.** On a black-to-white step, interpolation replaced a sharp boundary with four gray rows even when the input frames were identical.

### Audit combinations of marks

`compileHaloFamily(options, render)` is asynchronous. Supply a deterministic local callback that accepts one integer state per box in order and returns a decoded frame or a promise for it. Each mark has the same `levels` from 2 to 16. States start at zero. Use one fixed layout, background, encoder and decoder for a single top-left-aligned JPEG pass.

Marks whose projected areas overlap receive different scheduling groups. The audit tries all combinations across groups. It assumes that each pixel depends only on marks whose projected areas contain it. A change outside the predicted union during probing rejects the promise. A schedule needing more than 4,096 probes is refused before rendering. Keep the workload small enough for your device.

The private report gives the probe count, each box's group (`colors`), the full projected union size (`conservative`) and the reduced mask size (`excluded`). The inspection `mask` has one byte per position. A value of 1 marks a core pixel or a position changed by a probe. The repair uses pixels outside the full projected union, then restores unchanged positions outside the reduced mask from the reference.

**Always call `audit.check(frame)` on each actual candidate.** An untested interaction may escape the probes. The check compares all positions outside the reduced mask with the fixed reference. A match returns `ok: true`, dimensions and a fresh copy of the same preview. A mismatch returns only `{ ok: false }`. Invalid inputs throw or reject. Stop on failure and revisit the inputs privately. Publishing a fallback original or varying the public response by private choice could disclose the selection.

Publish only the chosen common preview pixels in a fresh file. Keep originals, masks, reports and render callbacks private. All visible elements remain available for copying.

## Balance stroke ends in one image

`reflectEnds(frame, options?)` searches a single image for narrow, high-contrast, horizontal or vertical strokes. Near each end, the renderer pairs samples on opposite sides of the stroke. If the pair fits the color limit, it replaces both RGB values with their per-channel midpoint, rounding halves up.

Try a vertical line with a faint foot extending to the right. Save this example as `ends.mjs`, then run `node ends.mjs`.

```js
import { reflectEnds } from '@brixxs/imageguard';

const width = 64, height = 48;
const data = new Uint8Array(width * height * 4);
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const shaft = x >= 30 && x < 34 && y >= 12 && y < 36;
    const foot = x >= 34 && x < 48 && y >= 32 && y < 36;
    const gray = shaft ? 230 : foot ? 64 : 40;
    data.set([gray, gray, gray, 255], 4 * (y * width + x));
  }
}
const image = { width, height, data };
const preview = reflectEnds(image, { cap: 12 });
console.log(preview.sites.length, preview.report.changed, preview.report.maxDelta);
// 1 112 12
console.log(reflectEnds(image, { cap: 11 }).report.skipped);
// 56
```

In this example each paired value is either 40 or 64. At a limit of 12, both sides become 52. Put the foot on the left instead by replacing `x >= 34 && x < 48` with `x >= 16 && x < 30`. The two previews will match exactly. At 11 the renderer skips every differing pair, so the two previews still reveal their directions.

Supply an [opaque RGBA frame](#api) with each dimension between 1 and 4,096 pixels and at most 4,194,304 pixels total. The optional `cap` is an integer from 0 to 24 and defaults to 12. Zero detects sites without changing pixels. The result contains `width`, `height`, fresh `data`, `sites` and `report`. The SDK does not mutate your input.

| Field | Meaning |
|---|---|
| `sites` | Each detected stroke has a pixel rectangle (`x`, `y`, `w`, `h`), its `axis`, distance inward from each tip (`depth`), distance to each side (`reach`) and count of pixels changed there (`changed`). |
| `report.eligible` | Unequal pairs considered, including those skipped. |
| `report.skipped` | Pairs where any RGB channel gap exceeded twice the cap. The entire pair is skipped at that step. |
| `report.changed` | Individual pixels that changed in at least one channel. |
| `report.maxDelta` | Largest observed change to a single channel, measured before encoding. |

TypeScript exports `ReflectEndsOptions`, `ReflectEndsSite`, `ReflectEndsReport` and `ReflectEndsResult`.

**Review the result before publishing.** A skipped pair can preserve the original mark. Slanted strokes, texture or compression can interfere with detection. An unrelated stroke can also qualify. The renderer can change a meaningful indicator, so avoid using it for safety instructions or operating diagrams. [Study 09](https://github.com/brixxs/imageguard/tree/main/research/ends) tests two purpose-built examples. To check a specific set of alternatives, render each one separately and compare every output pixel. Matching dimensions, counts or site coordinates alone cannot establish that two previews are identical.

## Select contours automatically

`autoContour(frame, options?)` looks for points where edges turn or intersect. Save the example as `auto.mjs`, then run `node auto.mjs`. Replace the test pattern with an opaque canvas `ImageData` or decoded RGBA8 buffer for your own images.

```js
import { autoContour } from '@brixxs/imageguard';

const width = 128, height = 128;
const data = new Uint8ClampedArray(width * height * 4);
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const gray = x % 19 < 9 && y % 13 < 7 ? 210 : 45;
    data.set([gray, gray, gray, 255], 4 * (y * width + x));
  }
}
const preview = autoContour({ width, height, data }, { mode: 'spread', count: 12, cap: 5 });
console.log(preview.sites.length, preview.report.changed, preview.report.maxDelta);
// 12 96 5
```

In the browser, draw the returned pixels with `ctx.putImageData(new ImageData(preview.data, preview.width, preview.height), 0, 0)`. The original frame remains unchanged. Each dimension must be 1–4,096 pixels and the total at most 4,194,304 pixels. Use the same [opaque RGBA format](#api) as the manual editor.

| Option | Default | Behavior |
|---|---|---|
| `mode` | `'shape'` | Rank candidate sites by local gradient strength and direction changes at two scales. Choose `'spread'` to reduce clustering, or `'random'` to shuffle the same candidates for a comparison. |
| `count` | 256 | Upper bound on selected sites, integer 1–1,024. A flat image can have zero candidates. |
| `cap` | 5 | Maximum absolute change to each RGB byte, integer 0–12. Zero lists sites without editing pixels. |
| `seed` | 71029 | Unsigned 32-bit integer. Only `random` uses it to choose the order. |

The `spread` mode groups candidates in 84 × 84 pixel tiles and divides each score by its rank within the tile before global selection. A local score detects geometry. It cannot tell which details define a design. The renderer uses pixels at even x and even y as fixed references, then adjusts nearby pixels within four pixels of each center. It applies the same signed change to red, green and blue.

The result contains `width`, `height`, fresh `data`, `sites` and `report`. Each site gives its center `x` and `y`, radius `r` and original `score`. All counts refer to the current frame. The report distinguishes candidate sites (`eligible`) from pixels with a positive local budget (`selected`), pixels actually edited (`changed`) and the largest measured channel change (`maxDelta`). Use `sites.length` for the number of chosen sites.

TypeScript exports `AutoContourMode`, `AutoContourOptions`, `AutoContourSite`, `AutoContourReport` and `AutoContourResult`. [Study 08](https://github.com/brixxs/imageguard/blob/main/research/auto/PLAN.md) compares `shape` and `random`. The additional `spread` option has a different ranking. Image generation outcomes for the other modes do not establish its effectiveness.

## One preview for several designs

Suppose two versions of an engraved dial differ only in which way the markings point. You want to show the instrument while keeping the choice of production version private. Prepare the same complete set of designs regardless of which one you picked. Run the SDK on a trusted device and export just one common raster.

```js
import { sharedPreview } from '@brixxs/imageguard';

// Two aligned one-pixel samples. Real images use the same RGBA format.
const sample = red => ({ width: 1, height: 1, data: Uint8Array.of(red, 70, 50, 255) });
const designs = [sample(80), sample(103)];
const result = sharedPreview(designs, { cap: 12 });
if (!result.ok) throw new RangeError('Required cap is ' + result.report.requiredCap);
console.log([...result.data]); // [91, 70, 50, 255]
console.log(sharedPreview(designs, { cap: 11 }).ok); // false
```

`sharedPreview(images, { cap })` accepts at least two opaque, pixel-aligned frames of equal dimensions. Use the same input format and pixel limits as [applyContour](#api). The caller must align the pixels and normalize orientation and color space. Supply an explicit integer cap from 0 to 255. Malformed input throws.

- `ok: true` returns fresh `data`, `width`, `height` and `report`. At each RGB sample the SDK uses the midpoint of the minimum and maximum, rounding a tie down. Source order and duplicated designs have no effect.
- `ok: false` returns only the status and report. No common image can meet your bound. Avoid publishing a private source as a fallback.
- `report` contains `cap`, the maximum spread on any single channel at any pixel (`maxSpread`), its rounded-up half (`requiredCap`), and the number of pixel positions where variants differ (`differingPixels`). TypeScript exposes `SharedPreviewReport` and `SharedPreviewResult`.

The bound applies to decoded samples. A shared preview may show parts of both alternatives. It can reveal which features vary. It cannot hide the overall product or stop a guess about a private detail. A different input set, metadata, filenames, thumbnails or other releases may disclose the chosen variant. Keep all source images and diagnostics private. [Proof, Chrome examples and failure cases](https://github.com/brixxs/imageguard/tree/main/research/shared)

## Mark rectangles

Save as `demo.mjs`, then run `node demo.mjs`. The sixteen pixels describe a grayscale ramp with one brighter sample.

```js
import { applyContour } from '@brixxs/imageguard';

const rgba = new Uint8Array(4 * 4 * 4);
for (let i = 0; i < 16; i++) {
  const value = i === 5 ? 128 : i * 15;
  rgba.set([value, value, value, 255], i * 4);
}
const result = applyContour(
  { width: 4, height: 4, data: rgba },
  { boxes: [[0, 0, 4, 4]], mode: 'medium' }
);
console.log(result.report);
console.log(rgba[20], result.data[20]); // 128, 130
```

The example processes one cell, changes 16 pixels and reports a maximum channel change of 7. The original buffer keeps its input values.

## Work with a browser canvas

Serve `index.js` as a JavaScript module from the same directory as your page. Pass a canvas containing an opaque image. Draw any translucent input over an opaque background first. Use a separate canvas for the preview if you want to compare it with the original.

```js
import { applyContour } from './index.js';

export function preview(sourceCanvas, previewCanvas, boxes) {
  const { width, height } = sourceCanvas;
  const source = sourceCanvas.getContext('2d').getImageData(0, 0, width, height);
  const { data, report } = applyContour(source, { boxes, mode: 'fine' });
  if (!report.selected) throw new RangeError('Select a complete 4 × 4 cell');
  previewCanvas.width = width;
  previewCanvas.height = height;
  const context = previewCanvas.getContext('2d');
  context.putImageData(new ImageData(data, width, height), 0, 0);
  return report;
}
```

Use the decoded image's coordinates. If a 1024 × 1024 image fills a 512 × 512 element with no padding, double both coordinates and both dimensions of a selection in CSS pixels. The contour renderer operates synchronously. A worker can keep your UI responsive while a large frame is processed.

## API

`applyContour({ width, height, data }, { boxes, mode })` returns `{ width, height, data, report }`. The types `Box`, `ContourMode`, `ContourImage`, `ContourOptions`, `ContourResult` and `ContourReport` are available to TypeScript 5.7+.

- Supply positive integer dimensions with at most 4,194,304 pixels. Use tightly packed, row-major RGBA8 bytes with alpha 255 throughout. A `Uint8Array`, `Uint8ClampedArray` or Node `Buffer` on a non-shared buffer works, including an offset view. Decode PNG or JPEG files first.
- Pass at most 1,024 boxes in `[x, y, width, height]` order, measured from the top left. Origins may be negative. Values must be finite and sizes positive. Coordinates may be fractional. The grid starts at (0, 0).
- The editor processes each 4 × 4 cell once if it fits entirely inside the image and inside at least one box. Two adjacent half-cells do not combine. The right and bottom remainders of a non-divisible image remain untouched. With empty boxes or no qualifying cells, the result is an unchanged copy and the report has zero selected pixels.
- The fresh result uses a `Uint8ClampedArray`. Input metadata, color profiles and file encoding are outside this raw pixel interface. Match the editor by supplying the same decoded sRGB bytes with the same orientation.
- Import the frozen `limits` object to read the maximum absolute RGB channel change. The modes are `fine` (5), `medium` (12, default), `strong` (32) and `open` (255). The last is a stress test that can leave visible steps.

| Report field | Meaning |
| --- | --- |
| `mode`, `limit` | Selected setting and its per-channel ceiling |
| `blocks`, `selected` | Distinct 4 × 4 cells and covered pixels, including unchanged pixels |
| `changed` | Pixels that changed in at least one color channel |
| `maxDelta` | Largest observed absolute channel difference |
| `meanAbsoluteDelta`, `rmse` | Mean absolute difference and root mean square difference over all selected RGB samples, in 8-bit levels. Both are zero for an empty selection. |

The editor fits a brightness plane inside each selected cell and coarsens small departures from that plane. It shifts all color channels equally. These metrics only describe the decoded arrays before further compression, resizing or screen capture. [Study methods and limits](https://github.com/brixxs/imageguard/blob/main/research/contour/REPORT.md)

## Raw RGBA on the command line

Run after installing the local tarball. This example reads exactly 640 × 640 × 4 bytes, processes two rectangles and writes a new raw frame. Save the original under a different name. The shell opens the output files before running the command.

```sh
./node_modules/.bin/imageguard-contour 640 640 medium 16,32,128,64 208,64,96,72 \
  < input.rgba > preview.rgba 2> report.json
```

The CLI reads a single opaque RGBA8 frame on standard input and writes binary RGBA8 on standard output. It writes one JSON report on standard error when successful. Invalid input or an empty selection produces a nonzero exit status and a plain-text error on standard error. Check the exit status before using the output. Use `--help` for the argument order.

## Verify the build

The checked-in module combines the shared preview function, the manual editor's pinned cell renderer, automatic selection, stroke-end reflection and the Halo methods. The browser scripts run in private namespaces. Run from a full source checkout.

```sh
node sdk/build.mjs --check
node tests/sdk.cjs
node tests/halo.cjs
# Optional real-canvas parity check after installing the repository dev dependencies and Chrome
node tests/sdk.cjs --browser
```

The first command catches stale builds. Tests check all 65,536 ordered byte pairs against an exhaustive search, verify preview refusals and compare all renderers with the SDK using known bytes, synthetic patterns, Node buffer views and error cases. The Halo tests cover projected regions, overlapping choices, refusal, buffer isolation and all 256 possible channel spreads. The Chrome run also compares eight archived Study 08 screenshots pixel by pixel. Run `node sdk/build.mjs` to recreate the module. Preserve previous research inputs when updating the implementation.

[MIT license](LICENSE) © 2026 Brixxs and contributors
