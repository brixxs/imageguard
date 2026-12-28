# Which pixels depend on which marks?

[Plan](PLAN.md) · [Measurements](results.json) · [Chrome replay](check.cjs) · [Scheduler](../../../src/halo-family.js) · [SDK example](../../../sdk/README.md#withhold-a-detail-after-jpeg-or-resizing)

Sixteen independent arrows allow 4¹⁶ = 4,294,967,296 designs on the same product. If two distant marks cannot influence the same output pixel, we can vary them at the same time. If their JPEG regions overlap, changing them together can miss an interaction. On the suitcase, doing that missed **one pixel** that varied in 63 of 128 additional arrangements.

We tried a test schedule with 16 renders per product. The output passed 512 further comparisons on the sixteen-mark layouts. We enumerated every arrangement only in the smaller four-mark experiments. The claim about the full family below is conditional on the specified locality of the renderer.

## Why the schedule works

Let each mark i have q states. Let Fₚ map a vector of states to the decoded RGB triple at pixel p. Assume a fixed background, coordinate system and deterministic pipeline. For each mark i we must know a set Rᵢ containing **all pixels that could depend on i for any values of the other marks**. This assumption concerns the renderer used to generate candidates, before ImageGuard repairs the image. One observed pair cannot establish it.

1. Connect marks if their projected areas overlap. Assign colors in input order, using the first color absent from earlier neighbors. This gives a proper coloring, possibly larger than necessary.
2. With c colors, render all qᶜ assignments to colors. Every mark of one color gets the same state within a render. Refuse schedules above 4,096 renders.
3. At p, the marks whose sets contain p form a clique and have distinct colors. For **any** full design, a scheduled row realizes its values on these marks. Changes to all other marks leave Fₚ invariant by hypothesis. Thus the set of RGB values seen at p in the schedule equals the set over the full design family.
4. Take the union of the mandatory core rectangles and every position with more than one observed RGB value. This is the unique smallest exclusion set by inclusion **under the rule that retained pixels are copied unchanged and the specified cores must be excluded**. Every variable position would otherwise distinguish some pair. Every position outside that union is constant. This is not an optimum for subjective quality, rectangular covers, number of actual pixel changes or test count.

The [implementation](../../../src/halo-family.js) computes repair colors on the *whole conservative union* using the all-zero reference, then restores constant positions outside the smaller mask. It aborts on an observed difference outside the declared support. For each real export, call `check(frame)`. It verifies every retained pixel against the fixed reference and refuses a mismatch without returning image data. Passing candidates always get a fresh copy of the same pixels. Keep the references, mask, counters, refusal status and selection process private.

**Two counterexamples.** A pixel is 1 when two binary marks differ. Varying both together observes only 0. If their regions overlap the proper schedule visits all four pairs. If the true dependency is nonlocal but the two regions were declared disjoint, even the proper schedule can be fooled. The [unit test](../../../tests/halo.cjs) checks that the final comparison then refuses a differing candidate. Successful checks on selected files cannot verify the locality assumption for unseen inputs. A failure to publish can itself reveal a choice.

This applies a standard combinatorial testing idea to image release. See [variable strength covering arrays](https://doi.org/10.1002/jcd.21602) and the [NIST overview](https://csrc.nist.gov/projects/automated-combinatorial-testing-for-software/faqs). We make no priority claim for the construction.

## Results

Four existing product screenshots, a 640 px canvas and one JPEG encode at 0.80 in Chrome. Each arrangement is compared with the all-up reference for the same product and layout. A mismatch means at least one pixel that the proposed mask would leave unchanged differed. It need not reveal the whole design. Probe counts are per product. Areas are sums over four products.

| Layout | Probes | Checks | Tight mismatches | All arrows moved together | Scheduled mismatches | Full support mismatches | Scheduled / full area |
|---|---:|---:|---:|---:|---:|---:|---:|
| Four separated | 4 | 1,024 exhaustive | 1,020 | 0 | 0 | 0 | 16,419 / 18,496 |
| Four in pairs | 16 | 1,024 exhaustive | 1,020 | 0 | 0 | 0 | 13,587 / 13,600 |
| Sixteen in pairs | 16 | 512 sampled | 512 | 119 | 0 | 0 | 54,194 / 54,400 |

Every scheduled check accepted and returned the same full RGBA as its reference. The exhaustive comparisons include 80 scheduled rows. The large comparisons reuse the same 128 distinct pseudorandom settings per product and exclude the scheduled rows. The diagonal schedule missed one position on the suitcase and two on the radio. In the 128 settings per product, 63 suitcase and 56 radio cases differed there. The espresso and trainer had no such misses. These are descriptive counts on repeated backgrounds.

Savings against the full footprint ranged from 11.23% on separated marks to 0.096% on the smaller paired layout. RGB error against the same JPEG without tiles is a different criterion. For the all-up isolated trainer, absolute error summed over channels rose from 8,569 to 10,233 while fewer pixels were excluded. On the large layouts the tight repair had lower total error (2,016,467) than the scheduled one (3,076,333), but left differences in all 512 comparisons. For the complete breakdown see each row's `metrics` in the [data file](results.json). No real user, camera or generative editor was tested.

Run `node research/halo/family/check.cjs --check` with the project's Chrome and Playwright. The script also checks a nonlocal pixel change on each layout. Run `node tests/halo.cjs` for the synthetic interaction, geometry and failure tests.
