# @brixxs/imageguard

[Balance the ends of straight strokes](#balance-stroke-ends-in-one-image), [find contours automatically](#select-contours-automatically), [mark rectangles](#mark-rectangles) by hand or create one [shared preview](#one-preview-for-several-designs) of several designs. Works with decoded images in Node, a browser or a Web Worker. The single ECMAScript module has no runtime dependencies, model downloads, telemetry or network calls.

**The visible design can still be copied.** A color limit describes an 8-bit channel change. It cannot guarantee that a person will miss an edit or a model will lose the design. Keep the master private. [Compare the screenshots and generations](https://brixxs.github.io/imageguard/research/contour/) or [try the editor](https://brixxs.github.io/imageguard/contour/).

## Install a local archive

The scoped package is distributed as a local tarball. You can build one from a source checkout with Node 18 or newer and npm. Run these commands from the repository root.

```sh
node tests/sdk.cjs
npm pack ./sdk
```

Copy `brixxs-imageguard-0.8.0.tgz` into your own application directory. In that directory, run the following command.

```sh
npm install --offline --ignore-scripts ./brixxs-imageguard-0.8.0.tgz
```

Only the library, TypeScript declarations, CLI, README and license accompany the package manifest. The package is marked private to avoid accidental registry publication. For a build without npm, copy `sdk/index.js` and the MIT license to your project, then import the file by its relative URL.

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

Use the decoded image's coordinates. If a 1024 × 1024 image fills a 512 × 512 element with no padding, double both coordinates and both dimensions of a selection in CSS pixels. The SDK operates synchronously. A worker can keep your UI responsive while a large frame is processed.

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

The checked-in module combines the shared preview function, the manual editor's pinned cell renderer, automatic selection and stroke-end reflection. The browser scripts run in private namespaces. Run from a full source checkout.

```sh
node sdk/build.mjs --check
node tests/sdk.cjs
# Optional real-canvas parity check after installing the repository dev dependencies and Chrome
node tests/sdk.cjs --browser
```

The first command catches stale builds. Tests check all 65,536 ordered byte pairs against an exhaustive search, verify preview refusals and compare all renderers with the SDK using known bytes, synthetic patterns, Node buffer views and error cases. The Chrome run also compares eight archived Study 08 screenshots pixel by pixel. Run `node sdk/build.mjs` to recreate the module. Preserve previous research inputs when updating the implementation.

[MIT license](LICENSE) © 2026 Brixxs and contributors
