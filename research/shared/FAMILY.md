# Eight choices, 256 designs, one public preview

The [two original low-contrast specimens](README.md) reverse all eight pointer feet at once. Here each dial can independently take either direction. The result is a fixed family of **256 distinct private designs** for each mark size. We verified that the same public raster fits every member of its family. The large and fine families have different public images.

| Mark size | Private designs | Public raster | Pixels changed per design | Largest channel change | Minimum cap for entire family |
|---|---:|---|---:|---|---:|
| Large | 256 | [One preview](large-shared-640.png) | 1,448 | 11 for one design, 12 for 255 | 12 |
| Fine | 256 | [One preview](fine-shared-640.png) | 360 | 11 for all 256 | 11 |

These are local tests of decoded 640 × 640 pixels. We reused the six low-contrast Chrome captures. No new model requests, browser screenshots or human judgements enter this result. The public design is still recognizable. A viewer can see traces of both directions.

## Why one pair covers all combinations

Use the eight disjoint [dial rectangles](../twins/templates.json), numbered from the upper left across each row. Each private design takes the samples of A or B in each rectangle. The background stays fixed. Every rectangle contains at least one difference, so the 256 binary patterns yield distinct rasters.

For an RGB sample, the set of possible values is either a single constant or the two values at that position in A and B. Regardless of which pattern we start with, pairing it with the pattern that flips **all eight choices** presents exactly those same extremes at every coordinate. The SDK places the public byte halfway between them, rounding down. No single nominal contrast is assumed. The actual spread ranges from 0 to 23 for large marks and 0 to 22 for fine marks. See the [complete histograms](family.json).

If the extremes differ by 23, a public byte within 11 of each extreme is impossible. A cap of 12 works. For a spread of 22, a cap of 11 works. The [original high-contrast pair](README.md#what-passed-and-what-failed) already requires 113 or 110 levels, respectively. Any family containing those originals therefore fails at cap 12. The synthetic contrast reduction happened **before** the bound was applied.

## A control that breaks the guarantee

Make a second image that reverses just seven pointers, keeping the first identical to A. The SDK still meets the color budget. But every varying sample at the first knob now equals A in the public preview, and the preview differs from the canonical one. Both sizes failed this control in the predicted way.

For deployment, fix the full design family independently of the private choice. Produce the canonical preview once from A and B and reuse the exact same file. The complementary pairs below are a verification method for this special construction. Choosing decoys based on the private design in general can reveal the choice. Coupled shadows, a moving reflection, overlapping masks or a changed background can invalidate the construction.

If all 256 choices have equal prior probability and the file and publication context are identical for every choice, a single guess remains correct with probability 1/256. With unequal probabilities the best guess retains its prior advantage. Publishing a filename, a source-specific diagnostic or another view can disclose more. The guarantee says nothing about a person's ability to notice an edit or a model's ability to reproduce the visible product.

## Reproduce with Node 18 or newer

From the repository root, run the [standalone checker](family.cjs). No dependencies, downloads or browser are needed.

```sh
node research/shared/family.cjs --check
```

The checker verifies source hashes and decodes the archived RGB8 PNGs directly with Node's zlib. It reconstructs the low-contrast values from the original screenshots, checks the masks, and compares each midpoint to the stored public screenshot.

For each size it then calls [sharedPreview](../../sdk/README.md#one-preview-for-several-designs) on 256 **ordered** pairs, including each of the 128 complementary pairs in both orders. It checks every output byte against the decoded shared screenshot and measures the maximum RGB change separately for each private raster. As a cross-check, it passes all 256 designs to the SDK simultaneously, packing only the 1,456 large or 368 fine varying pixel positions. All omitted samples are constant. The same midpoint and budget result.

Without arguments the command prints a fresh [report](family.json) to standard output. Pass a new file path to write a separate copy. The ordered pairs exhaust two deterministic examples. They provide no independent sampling of real products.
