# @brixxs/imageguard

Create one [shared preview](#one-preview-for-several-designs) of several designs, or [approximate contours](#verify-the-first-result) inside selected rectangles on one image. Works with decoded images in Node, a browser or a Web Worker. The single ECMAScript module has no runtime dependencies, model downloads, telemetry or network calls.

**The visible design can still be copied.** A color limit describes an 8-bit channel change. It cannot guarantee that a person will miss an edit or a model will lose the design. Keep the master private. [Compare the screenshots and generations](https://brixxs.github.io/imageguard/research/contour/) or [try the editor](https://brixxs.github.io/imageguard/contour/).

## Install a local archive

The scoped package is distributed as a local tarball. You can build one from a source checkout with Node 18 or newer and npm. Run these commands from the repository root.

```sh
node tests/sdk.cjs
npm pack ./sdk
```

Copy `brixxs-imageguard-0.6.0.tgz` into your own application directory. In that directory, run the following command.

```sh
npm install --offline --ignore-scripts ./brixxs-imageguard-0.6.0.tgz
```

Only the library, TypeScript declarations, CLI, README and license accompany the package manifest. The package is marked private to avoid accidental registry publication. For a build without npm, copy `sdk/index.js` and the MIT license to your project, then import the file by its relative URL.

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

## Verify the first result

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

The checked-in module combines the shared preview function with the pinned cell renderer and coverage loop used by the browser editor. Run from a full source checkout.

```sh
node sdk/build.mjs --check
node tests/sdk.cjs
# Optional real-canvas parity check after installing the repository dev dependencies and Chrome
node tests/sdk.cjs --browser
```

The first command catches stale builds. Tests check all 65,536 ordered byte pairs against an exhaustive search, verify preview refusals and compare the contour renderer with the SDK using known bytes, generated images, overlapping boxes, Node buffer views, error cases and optional real browser canvases. Run `node sdk/build.mjs` to recreate the module. Preserve previous research inputs when updating the implementation.

[MIT license](LICENSE) © 2026 Brixxs and contributors
