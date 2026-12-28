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

export type AutoContourMode = 'shape' | 'random' | 'spread';

export interface AutoContourOptions {
  /** Defaults to shape. */
  readonly mode?: AutoContourMode;
  /** Maximum absolute RGB channel change, integer 0–12. Defaults to 5. */
  readonly cap?: number;
  /** Maximum number of sites, integer 1–1,024. Defaults to 256. */
  readonly count?: number;
  /** Unsigned 32-bit integer used only by random mode. Defaults to 71029. */
  readonly seed?: number;
}

export interface AutoContourSite {
  /** Center in source pixel coordinates. */
  x: number;
  y: number;
  /** Disk radius in pixels. */
  r: number;
  /** Local shape score before any spatial weighting or shuffling. */
  score: number;
}

export interface AutoContourReport {
  /** Candidate sites before applying the count limit. */
  eligible: number;
  /** Pixels with a positive local budget, including unchanged samples. */
  selected: number;
  /** Number of pixels changed. */
  changed: number;
  /** Largest absolute change over every RGB channel. */
  maxDelta: number;
}

export interface AutoContourResult {
  width: number;
  height: number;
  data: Uint8ClampedArray<ArrayBuffer>;
  sites: AutoContourSite[];
  report: AutoContourReport;
}

/** Locally select and approximate contours in an opaque 8-bit RGBA image. */
export declare function autoContour(frame: ContourImage, options?: AutoContourOptions): AutoContourResult;

export interface ReflectEndsOptions {
  /** Maximum absolute RGB channel change, integer 0–24. Defaults to 12. */
  readonly cap?: number;
}

export interface ReflectEndsSite {
  /** Bounding rectangle of the detected shaft, in source pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
  axis: 'horizontal' | 'vertical';
  /** Rows or columns measured inward from each tip. */
  depth: number;
  /** Pixels considered on each flank of the shaft. */
  reach: number;
  /** Count of pixels changed by this site. */
  changed: number;
}

export interface ReflectEndsReport {
  /** Unequal pairs considered, including pairs above the cap. */
  eligible: number;
  /** Pair comparisons rejected because at least one channel gap exceeded twice the cap. */
  skipped: number;
  /** Pixels changed in at least one RGB channel. */
  changed: number;
  /** Largest absolute change over every RGB channel. */
  maxDelta: number;
}

export interface ReflectEndsResult {
  width: number;
  height: number;
  data: Uint8ClampedArray<ArrayBuffer>;
  sites: ReflectEndsSite[];
  report: ReflectEndsReport;
}

/** Average eligible mirrored pairs near the tips of detected axis-aligned strokes. */
export declare function reflectEnds(frame: ContourImage, options?: ReflectEndsOptions): ReflectEndsResult;
