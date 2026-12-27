# Can viewers identify the edited image?

**Prospective protocol for the four Local edit pairs. No human results are reported here.** Before recruitment, register this plan, the recruitment source, eligibility rules, browser and display settings, and hashes of the app and all eight 640 × 640 clean and pinpoint captures. Keep the study materials away from participants.

## Run one session per person

1. Enrol **640 independent adults** from the specified population, able to read the English instructions with normal or corrected vision. Obtain consent. Screen out prior exposure to either test, the images, the study results or the edit locations before assigning a unique study ID. Test people individually. Count the first 640 eligible enrolments, with no replacements, interim decisions or sample extensions.
2. Use the same desktop display, lighting and viewing distance throughout. Fix the browser viewport at 1440 × 960 CSS pixels, zoom at 100%, device pixel ratio at 1 and **Fit** throughout. Record actual panel size at setup. Test 1:1 inspection only in a separate exploratory cohort of new viewers. Never pool modes.
3. Open [the Local edit test](https://brixxs.github.io/imageguard/perception/?set=pinpoint) directly in a fresh tab. Show only the on-screen instructions. Give no target hints, worked examples, source files or feedback. Allow self-paced viewing without external tools, zoom, reloads or switching sets. The app shuffles the four objects and assigns the edited side independently by a fair A/B draw per object. Accept every order and side pattern, including four identical sides.
4. Each viewer chooses A or B and rates confidence once per pair, guessing if necessary. After the fourth answer, use **Save results (JSON)** immediately, regardless of score. Ask viewers to keep the answers private. The app displays answers at the end and sends nothing. A study coordinator must track first sessions and save the local export under the study ID. The JSON alone cannot establish identity or prevent retries.

## Lock and analyse the first sessions

Check eligibility and protocol deviations before inspecting scores. Require `set=pinpoint`, four distinct trials in order, exactly one each of `radio`, `case`, `trainer` and `espresso`, valid A/B choices and assignments, and only `fit` in both `finalView` and `viewModesUsed`. Recompute correctness from `chosen == edited`. Resolve export discrepancies against the original session only. Ignore later attempts. Treat a missing, invalid or compromised first session as unknown for all four objects. Log the reason and retain its place in the denominator.

For each fixed object estimate the probability that an independent new viewer chooses the edited side. Count one answer per person for that object. Retain all guesses. Summarise confidence, sides and trial positions descriptively. The four answers from one person may be correlated. Never analyse them as 2,560 independent viewers or use the app’s single-session score as the study test.

## Decision fixed in advance

The practical tolerance is **10 percentage points either way from 50%**. This is a design choice. Consistently choosing the original can also reveal a systematic cue.

- Use a two-sided **98.75% exact Clopper–Pearson binomial interval** for each object. Allocate 0.05 across four objects and two tails, giving 0.00625 per tail. The union bound gives at least 95% simultaneous coverage without assuming independence between objects. Within each object this requires independent viewers drawn from the same population under the specified conditions.
- Require every interval to lie strictly inside (0.40, 0.60). Equivalently, for each count `k` out of 640, both `P[Bin(640, 0.40) ≥ k]` and `P[Bin(640, 0.60) ≤ k]` must be below 0.00625. This gives **288 through 352 correct inclusive per object**. At a true 50% rate the exact pass probability per item is 98.9866% with complete data. The chance all four pass is at least 95.94% by the union bound. This motivates the sample size.
- With `c` known correct and `m` unknown, report the range `c/640` to `(c+m)/640` and the interval spanning the lower limit at `c` and upper limit at `c+m`. Require `c ≥ 288` and `c+m ≤ 352`. This covers every completion without assuming that missing answers are random.
- Report all four counts, unknowns, intervals and decisions. **No overall equivalence claim** if any object fails, enrolment stops early, or independence, blinding, stimulus integrity or randomisation cannot be established. An interval crossing a boundary is inconclusive. An interval wholly outside the tolerance indicates a systematic departure. A non-significant difference from 50% alone cannot establish equivalence.

## Scope

A pass concerns average **identification of the edited side** for these four pairs under these viewing conditions. Someone can see a difference and still be unsure which version was changed. Opposite strategies can also average to chance. To measure difference detection, run a separate blinded study with randomly intermixed identical and different pairs and record both hits and false alarms. This protocol cannot establish invisibility, protection against copying or performance on new images.

## Separate prospective experiment for ABX matching

Preregister [ABX matching](https://brixxs.github.io/imageguard/perception/?set=pinpoint&task=match) as a separate primary experiment with **640 new independent viewers**, one first session each. Use the same screening, blinding, shuffled items and Fit conditions. For each item, two independent fair draws assign the edited side and the side duplicated as X. Viewers must toggle to inspect X before committing to A or B. Score a choice as correct when it matches X. This tests visual discrimination directly because viewers can match the images without knowing which was edited.

Apply the same missing-data and failure rules, with **288–352 correct per object** required for all four pairs. Keep the two cohorts and scores separate. The 95% simultaneous coverage applies within each experiment. A joint 95% statement across all eight intervals requires a prespecified adjustment and recalculated cutoffs. Conclusions concern average matching accuracy for these four pairs under these viewing conditions. Chance-like matching cannot establish invisibility.
