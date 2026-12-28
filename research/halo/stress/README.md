# A crop can move the JPEG grid

[Stress plan](PLAN.md) · [Run the test](stress.py) · [Counts and first failures](results.json) · [Original reader experiment](../reader/README.md)

After removing five columns from the left and nine rows from the top of a decoded JPEG, using the new corner as the JPEG grid origin left differences outside the cover in **720 of 768 quartets**. The unknown-grid option covered the differences in all 768 cases. That option still assumes a particular number of JPEG passes.

## What went wrong?

Each quartet contains four copies of the same background with different directions of a small arrow. A failure means at least one exterior RGB value differs between two directions. Each exterior pixel is counted at most once per quartet. The table gives the number of failed quartets and the largest number of divergent exterior positions in any single quartet.

| Actual history | History supplied to the planner | Failed / 768 | Max exterior pixels |
|---|---|---:|---:|
| JPEG | No prior processing | 768 | 900 |
| JPEG | Aligned grid | 0 | 0 |
| JPEG then crop | Aligned grid at the new origin | 720 | 634 |
| JPEG then crop | Unknown grid | 0 | 0 |
| JPEG then 2× bilinear enlargement | Aligned grid then bilinear | 0 | 0 |
| JPEG then 2× Lanczos enlargement | Aligned grid then bilinear | 766 | 391 |
| JPEG then crop then JPEG | Latest aligned grid only | 720 | 1,864 |
| JPEG then crop then JPEG | One unknown grid | 720 | 622 |
| JPEG then crop then JPEG | Unknown grid then aligned grid | 0 | 0 |

**Example.** In the suitcase crop starting at (160, 176), we placed the 16 × 16 square at (32, 40). Cropping the JPEG moved the square to (27, 31). The mistaken aligned cover started at (15, 15) and measured 34 × 34. We counted **126** differing positions outside it. With an additional JPEG encode after the crop that count rose to **487**. Even the 48 × 48 fixed cover for one unknown grid left **46** differing positions in that two-pass case.

The mismatches are sufficient to rule out exactly equal outputs for a repair that preserves the exterior. A zero means the sampled alternatives had identical exterior pixels. We checked the region calculation from [the JavaScript planner](../../../src/halo.js) against the decoded images. We did not fit a reader for this extension, measure human visibility or assess how much of a design could be recreated from these differences.

## How to repeat it

This is an exploratory stress test planned after seeing the earlier reader results. We fixed the cases locally before running them. The 768 quartets per history reuse four synthetic photographs, 12 crops per product and 16 offsets. All first-generation JPEGs use Pillow baseline 4:2:0 at quality 80 over a 96 × 96 crop. The second encode uses quality 95 on the new 80 × 80 crop. Both enlargement tests use the original decoded 96 × 96 crop, enlarged to 192 × 192. The results are specific to those settings.

From the repository root with Node.js, Pillow and NumPy installed, run the following command. Omit `--check` to print the JSON, including codec versions and the first failure in every affected row.

```sh
.venv/bin/python -B research/halo/stress/stress.py --check
```
