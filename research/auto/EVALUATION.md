# Study 08 · Which details did the automatic editor change?

**The ranking concentrated more changes near edges and inside the previously marked details. It also missed three of the four radio details.** At 640 px, 86.22% of changed pixels were within two pixels of an edge, against 69.41% for the shuffled control. The ranked edit put 21.88% of its changes inside the old detail boxes, against 16.22% for the control. Those changes reached **13 of 16 boxes**. The control reached **15**.

This comparison uses four familiar fictional products. It measures the pixels a browser displayed. Whether people can see the edits and whether an image service reproduces each detail are separate questions. See the [study plan](PLAN.md), [screenshots](captures/) and [raw measurements](metrics.json).

## Where did the changes land?

Both versions use 256 centers per product, a radius of four pixels and a limit of five levels per RGB channel. The ranked version takes the highest scores. The control shuffles the same [candidate pool](candidates.json) with seed 71029. The editing rule depends on local contrast, so equal numbers of centers can change different numbers of pixels.

| Product at 640 px | Order | Changes inside / all changes | Share inside | Enrichment | Box area changed | Near an edge | Boxes touched |
|---|---|---:|---:|---:|---:|---:|---:|
| Radio | [Ranked](captures/radio-shape.png) | 1,255 / 4,416 | 28.42% | 2.92× | 3.15% | 96.31% | 1/4 |
| Radio | [Shuffled](captures/radio-random.png) | 705 / 3,898 | 18.09% | 1.86× | 1.77% | 80.81% | 4/4 |
| Suitcase | [Ranked](captures/case-shape.png) | 511 / 6,009 | 8.50% | 2.64× | 3.87% | 88.97% | 4/4 |
| Suitcase | [Shuffled](captures/case-random.png) | 231 / 4,609 | 5.01% | 1.55× | 1.75% | 61.23% | 3/4 |
| Espresso machine | [Ranked](captures/espresso-shape.png) | 1,177 / 5,945 | 19.80% | 2.45× | 3.56% | 95.66% | 4/4 |
| Espresso machine | [Shuffled](captures/espresso-random.png) | 638 / 4,647 | 13.73% | 1.70× | 1.93% | 84.76% | 4/4 |
| Trainer | [Ranked](captures/trainer-shape.png) | 1,939 / 5,946 | 32.61% | 3.43× | 4.99% | 66.52% | 4/4 |
| Trainer | [Shuffled](captures/trainer-random.png) | 1,409 / 5,233 | 26.93% | 2.84× | 3.62% | 54.48% | 4/4 |
| **Pooled** | **Ranked** | **4,882 / 22,316** | **21.88%** | **2.87×** | **3.91%** | **86.22%** | **13/16** |
| **Pooled** | **Shuffled** | **2,983 / 18,387** | **16.22%** | **2.13×** | **2.39%** | **69.41%** | **15/16** |

A pixel counts once if any RGB channel differs from the clean capture at the same coordinate. The [Study 06 boxes](../contour/targets.json) occupy 124,966 of 1,638,400 pixels (7.63%) across the four images. The espresso screw box sits inside the needle box. We count overlapping pixels once for area and changes, and evaluate both details separately. Enrichment divides the share of changes inside the boxes by their share of frame area. “Box area changed” divides the number of changes inside by the union area. Pooled rows sum pixel counts before taking ratios.

We detect edges on the clean screenshot at each width using the [Study 06 settings](../contour/LOCAL.md). After grayscale conversion and a 5 × 5 Gaussian blur (σ 0.9), we use Canny thresholds 40 and 100 with L2 gradients. The region within two screen pixels of those edges by Euclidean distance covers 25.29% of the native frames. Edge proximity includes texture and background edges. A meaningful contour can lie outside every box. Likewise, a change inside a box may miss the particular feature of interest.

## How much does ranking add to the candidate pool?

The editor searches for local corners before either ordering takes place. To separate that first pass from ranking, we also computed the exact distribution for a uniform sample of distinct centers from each product’s own pool. Counts below describe center positions on the 640 px grid. The first 64 are a prefix of each list, without additional screenshot captures.

| Centers per product | Measure over four products | Ranked | Shuffled | Uniform mean | Uniform 2.5–97.5 percentiles |
|---|---|---:|---:|---:|---:|
| 64 | Centers inside boxes | 52/256 | 42/256 | 37.42 | 27–48 |
| 64 | Boxes containing a center | 12/16 | 12/16 | 11.20 | 9–14 |
| 256 | Centers inside boxes | 235/1,024 | 148/1,024 | 149.69 | 132–168 |
| 256 | Boxes containing a center | 13/16 | 14/16 | 14.25 | 13–16 |

Ranking favored the radio’s star. Of its 256 centers, 76 fell inside the star box and none inside the pointer, dial or rivet boxes. The suitcase shows why center and pixel counts differ. In the shuffled control no center fell inside the eye box, but two altered pixels reached it. There was also a reversal on the trainer at 64 centers, with 11 inside for ranked and 19 for shuffled.

For the uniform reference, the number of centers in the union follows a hypergeometric distribution. For distinct boxes reached we encode each center’s box memberships as four bits. For each subset of boxes, count the ways to select the requested number of centers whose memberships are confined to that subset. Subtract the counts for every proper subset to get the exact count reaching precisely those boxes. Divide by the total number of possible selections and group by the number of boxes. Combining the four distributions by convolution assumes independent random draws per product. The observed shuffle is one deterministic comparison. The percentile ranges describe random selection on these fixed pools. They give no uncertainty estimate for other photographs.

## How large were the differences?

Chrome 159.0.8154.113 displayed a 640 × 640 canvas at three CSS widths with device scale factor 1. Each of the 48 comparisons uses an actual clean and edited screenshot at the same width. Only the 640 px PNGs are archived here. The other widths test browser resampling of the same four images. All four native clean files match the earlier study byte for byte.

At **640 px and cap 5**, the ranked edit changed 1.362% of pixels. One pixel exceeded ΔE₀₀ 2. At cap 3 none did, and at cap 9 there were 2,220. A low frame mean can hide more pronounced local changes. The highest 48 × 48 mean for the default was 0.1124 on the espresso machine at (91, 468), outside the named regions. Among the 16 fixed windows, the trainer waves had the highest mean (0.0434) and its heel slots had the lowest SSIM (0.999540).

The table pools the changed fraction across four products. Each remaining column gives the largest value across the four frames, except SSIM which shows the smallest. All color distances are CIEDE2000. The changed-only percentile excludes identical pixels. The patch is the 48 × 48 window with the highest mean color difference anywhere on the screen. The last column takes the minimum over the 16 fixed boxes.

| Width | Order and cap | Changed | Frame mean | Frame p99.9 | Changed p99 | Peak pixel | Frame SSIM | Patch mean | Box SSIM |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 320 | Ranked 3 | 2.118% | 0.01209 | 0.934 | 1.080 | 1.201 | 0.999973 | 0.0640 | 0.999860 |
| 320 | Ranked 5 | 2.271% | 0.01405 | 1.004 | 1.145 | 1.669 | 0.999960 | 0.0739 | 0.999797 |
| 320 | Shuffled 5 | 1.880% | 0.01071 | 0.959 | 1.121 | 1.598 | 0.999962 | 0.0499 | 0.999795 |
| 320 | Ranked 9 | 2.365% | 0.01575 | 1.219 | 1.664 | 2.370 | 0.999945 | 0.0893 | 0.999754 |
| 640 | Ranked 3 | 1.327% | 0.00819 | 1.085 | 1.182 | 1.242 | 0.999941 | 0.0837 | 0.999704 |
| 640 | Ranked 5 | 1.362% | 0.01115 | 1.581 | 1.931 | 2.036 | 0.999909 | 0.1124 | 0.999540 |
| 640 | Shuffled 5 | 1.122% | 0.00797 | 1.449 | 1.914 | 2.036 | 0.999916 | 0.0640 | 0.999587 |
| 640 | Ranked 9 | 1.381% | 0.01427 | 2.338 | 3.267 | 3.578 | 0.999879 | 0.1446 | 0.999288 |
| 960 | Ranked 3 | 2.072% | 0.01267 | 0.999 | 1.141 | 1.685 | 0.999947 | 0.1513 | 0.999729 |
| 960 | Ranked 5 | 2.194% | 0.01484 | 1.158 | 1.439 | 2.078 | 0.999924 | 0.1787 | 0.999622 |
| 960 | Shuffled 5 | 1.820% | 0.01109 | 1.068 | 1.362 | 2.046 | 0.999929 | 0.1187 | 0.999650 |
| 960 | Ranked 9 | 2.272% | 0.01703 | 1.571 | 2.221 | 3.344 | 0.999904 | 0.2053 | 0.999563 |

The [scorer](evaluate.py) reads decoded screenshot pixels without alignment, scaling or input from an image generator. It uses the project’s [D65 sRGB conversion, CIEDE2000 and single-scale luma SSIM](../prevention/VISIBILITY.md). Percentiles use linear interpolation. Local SSIM uses complete 11 × 11 windows inside each crop. At other widths the two endpoints of each half-open box axis scale independently to the nearest pixel boundary, rounding halves up. The 48 px patch stays fixed in screen pixels and covers a different fraction of the source at each width.

The color cutoffs are descriptive. No value here establishes that a viewer will or will not notice the edit. Assess that separately with blinded observers under specified viewing conditions. The source images are familiar and the boxes are coarse. A test on new photos is needed to evaluate how well the ranking generalizes.

## Reproduce offline

Use the [pinned packages](../feature_lab/trace-requirements.txt) with Python 3.12. Run from the repository root. The tests recompute all 16 archived pairs, verify the uniform calculations against enumeration on a small example and check known pixel changes. For the native pairs the scorer independently checks the channel limits, equal shifts to R, G and B, unchanged even-coordinate anchors and confinement to the selected disks. It checks capture and pool hashes and the order of the ranked sites.

```sh
.venv/bin/python -B research/prevention/visibility.py --self-test
.venv/bin/python -B research/auto/test_evaluate.py -v
out=$(mktemp -d)
.venv/bin/python -B research/auto/evaluate.py --root research/auto --only-640 --out "$out/native.json"
```

For all widths, use the installed desktop Chrome and project Playwright dependency. Keep the same temporary directory from the previous block. Browser versions, rasterization, PNG encoding and floating-point libraries can affect exact reproduction. The [capture script](capture.cjs) requires byte-identical native clean controls.

```sh
node research/auto/capture.cjs "$out/capture"
.venv/bin/python -B research/auto/evaluate.py --root "$out/capture" --out "$out/metrics.json"
cmp "$out/metrics.json" research/auto/metrics.json
```
