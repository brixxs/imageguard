/** Maximum absolute change to each input color channel in 8-bit levels. */
export declare const limits: Readonly<{ fine: 5; medium: 12; strong: 32; open: 255 }>;
export type ContourMode = keyof typeof limits;
/** Decoded pixel coordinates relative to the upper-left corner. */
export type Box = readonly [x: number, y: number, width: number, height: number];

export interface ContourImage {
  readonly width: number;
  readonly height: number;
  /** Row-major RGBA. Alpha must be 255 at every pixel. */
  readonly data: Uint8Array | Uint8ClampedArray;
}

export interface ContourOptions {
  /** Defaults to medium. */
  readonly mode?: ContourMode;
  /** Each selected 4 × 4 cell must fit entirely inside at least one box. */
  readonly boxes: readonly Box[];
}

export interface ContourReport {
  mode: ContourMode;
  limit: number;
  /** Number of distinct cells processed. */
  blocks: number;
  /** Pixels in these cells, including those unchanged by the renderer. */
  selected: number;
  /** Pixels with at least one changed color channel. */
  changed: number;
  maxDelta: number;
  /** Mean absolute channel change over selected RGB samples, zero for an empty selection. */
  meanAbsoluteDelta: number;
  /** Root mean square change over selected RGB samples, zero for an empty selection. */
  rmse: number;
}

export interface ContourResult {
  width: number;
  height: number;
  /** A fresh RGBA buffer that can be passed directly to ImageData. */
  data: Uint8ClampedArray<ArrayBuffer>;
  report: ContourReport;
}

/** Locally approximate selected image contours. Leaves the input untouched. */
export declare function applyContour(image: ContourImage, options: ContourOptions): ContourResult;

export interface SharedPreviewReport {
  /** Requested maximum change in any RGB channel. */
  cap: number;
  /** Smallest possible maximum change, in integer levels. */
  requiredCap: number;
  /** Largest single-channel spread at any pixel across variants. */
  maxSpread: number;
  /** Number of pixels where any two variants differ. */
  differingPixels: number;
}

export type SharedPreviewResult =
  | { ok: false; report: SharedPreviewReport }
  | { ok: true; width: number; height: number; data: Uint8ClampedArray<ArrayBuffer>;
      report: SharedPreviewReport };

/** One common raster for a fixed set of at least two pixel-aligned designs.
 * Returns no data when the requested cap cannot be met. */
export declare function sharedPreview(images: readonly ContourImage[],
  options: { readonly cap: number }): SharedPreviewResult;
