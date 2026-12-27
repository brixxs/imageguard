# Would people notice the change?

**Prospective design, not registered. No human observations have been collected.** The public [four-round matching task](https://brixxs.github.io/imageguard/perception/?set=contour&task=match) is a demonstration. Results stay on the device. Visitors, developers, AI agents and automated test runs do not constitute a cohort.

## Proposed question

For each of these four clean vs medium pairs, could we rule out an average matching accuracy outside 45–55% under one display condition? A viewer sees A and B, can toggle X, then selects the exact match. The edited side and the side matching X are drawn independently for each item. Confidence is recorded but never weighted. A mean around chance could still mask a subgroup that sees the difference, a confusing task or inattention.

The margin of five percentage points on either side of chance is a design choice. It is tighter than [the earlier example](../prevention/OBSERVERS.md). It is not a physiological threshold. The design below targets all four products simultaneously. A pilot on new images and a separate, visibly changed task check are advisable before registering a formal study.

## Before collecting responses

1. Freeze the population, eligibility, consent, stimulus hashes, code and exact viewing conditions. As an example, use fluent English speakers with normal or corrected vision, no previous exposure to this study or its results. Control the monitor, physical viewing distance and ambient light. Use a 1440 × 960 CSS pixel browser viewport, DPR 1, 100% zoom, **Fit** only. Measure actual panel widths. Screen participants for understanding on unrelated examples before enrollment.
2. Take the first session from each of **2,500 independent viewers**, one response per viewer per photo. This is a proposed sample size under explicit assumptions. It is not a requirement for using the editor. No repeated participants, hints, external tools or interim stopping. Test native zoom separately. Do not recruit people who have already inspected the gallery. Use a separate cohort for recognition of individual features.
3. Lock an ordered roster of pseudonymous session files before reading answers. Keep a missing, invalid, repeated-person or non-Fit session as a null entry. Document exclusions before scoring. A coordinator must independently enforce identity, consent, first exposure and hardware settings. Session JSON alone cannot prove them. Keep participant records outside the public repository.

## Exact calculation

For each object, invert two one-sided binomial tail tests of probabilities 0.45 and 0.55 at 0.05 / 8 each. This conservative simultaneous confidence construction requires **1,188–1,312 correct out of 2,500 on every object**. For missing sessions, include the full interval from observed hits to hits plus missing in that range. Object outcomes for a given person can be dependent. The eight-tail union bound does not require independence between objects. The binomial model requires independent, identically distributed viewer responses for each fixed product.

With complete data and true accuracy 0.50 on each object, the probability of passing one range is 98.76%. A union bound gives at least 95.03% for all four. This is a **design calculation** under assumptions. No actual accuracy has been estimated. Failure to pass need not imply visible changes.

Run from the root with Python 3. The first command computes the design only. The tests use artificial records. For a registered study the optional input is a private JSON array of 2,500 different first-session filenames relative to that roster or nulls. The script checks structure, answer consistency, inspection mode and duplicate paths, and exports only aggregates. It never uploads data.

```sh
python3 -B research/contour/observers.py
python3 -B research/contour/test_observers.py
python3 -B research/contour/observers.py .private/roster.json
```

Even a positive result would concern only the specified stimuli, viewers and display conditions. Claims about unseen designs, professional retouchers or generators require separate tests.
