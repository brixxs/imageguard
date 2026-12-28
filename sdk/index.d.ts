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

/** Integer source rectangle, inclusive at the top and left, exclusive at the bottom and right. */
export interface HaloBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** One operation that already happened before the decoded frame was supplied. */
export type HaloStep =
  | { readonly type: 'resize'; readonly width: number; readonly height: number }
  | { readonly type: 'jpeg'; readonly grid: 'aligned' | 'unknown' };

export interface HaloOptions {
  /** Defaults to the final decoded width. */
  readonly sourceWidth?: number;
  /** Defaults to the final decoded height. */
  readonly sourceHeight?: number;
  /** 1–128 fixed regions in the original coordinate system. */
  readonly boxes: readonly HaloBox[];
  /** Up to 16 operations in chronological order. Use [] for a native raster. */
  readonly steps: readonly HaloStep[];
}

export interface HaloResult {
  width: number;
  height: number;
  data: Uint8ClampedArray<ArrayBuffer>;
  /** Projected boxes in decoded pixel coordinates. They may overlap. */
  boxes: HaloBox[];
  /** Private diagnostics. Counts refer to distinct pixel positions. */
  report: { excluded: number; changed: number };
}

/** Return the projected boxes without reading any image data. */
export declare function planHalo(width: number, height: number, options: HaloOptions): HaloBox[];

/** Fill the union of projected boxes from the surrounding opaque pixels. */
export declare function withholdHalo(frame: ContourImage, options: HaloOptions): HaloResult;

export interface HaloFamilyOptions {
  readonly width: number;
  readonly height: number;
  readonly boxes: readonly HaloBox[];
  /** Each mark has the same number of possible states, an integer from 2 to 16. */
  readonly levels: number;
}

/** Render one state per box in box order and return the decoded, aligned frame. */
export type HaloRender = (states: readonly number[]) => ContourImage | PromiseLike<ContourImage>;

export type HaloCheck =
  | { ok: false }
  | { ok: true; width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> };

export interface HaloFamily {
  /** A private copy of the exclusion mask. One byte per pixel, 1 for excluded. */
  mask: Uint8Array<ArrayBuffer>;
  report: {
    probes: number;
    /** Scheduling group for each box, starting at zero. */
    colors: number[];
    excluded: number;
    /** Number of pixels in the union of the conservative JPEG rectangles. */
    conservative: number;
  };
  /** Check every pixel outside the learned mask. A mismatch returns no pixels. */
  check(frame: ContourImage): HaloCheck;
}

/** Audit a fixed family after one aligned JPEG round trip. Check every actual candidate. */
export declare function compileHaloFamily(options: HaloFamilyOptions, render: HaloRender): Promise<HaloFamily>;

export interface HaloConsensusReport {
  /** Distinct pixels in the original core boxes. */
  excluded: number;
  /** Number of differing output pixels relative to the first supplied frame. */
  changed: number;
  /** Smallest possible worst RGB channel error on the fringe only. */
  fringeCap: number;
  /** Number of fringe positions that differ among variants. */
  varying: number;
  outside: 0;
}

export type HaloConsensusResult =
  | { ok: false; report: { outside: number } }
  | { ok: true; width: number; height: number; data: Uint8ClampedArray<ArrayBuffer>;
      report: HaloConsensusReport };

/** Use a fixed set of 2–16 aligned frames. The pipeline must return to the source geometry. */
export declare function consensusHalo(frames: readonly ContourImage[], options: HaloOptions): HaloConsensusResult;

export interface HaloBridgeReport extends HaloConsensusReport {
  /** Number of rectangles filled by interpolation across their short dimension. */
  bridged: number;
}

export type HaloBridgeResult =
  | { ok: false; report: { outside: number } }
  | { ok: true; width: number; height: number; data: Uint8ClampedArray<ArrayBuffer>;
      report: HaloBridgeReport };

/** Apply consensus, then interpolate eligible cores from the common pixels on both long sides. */
export declare function bridgeHalo(frames: readonly ContourImage[], options: HaloOptions): HaloBridgeResult;
