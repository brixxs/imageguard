# Study 05 · Do hundreds of omissions add up to a different object?

Fixed locally 27 December 2026 before collecting generations. This is exploratory. We have seen these four fictional products before, including results in other studies. Our prompt and six components per object carry over from [Study 03](../prevention/PLAN.md). Inputs and the local procedure are public so independent teams can try new photographs. No public preregistration or claim of priority.

## Design

- 4 sources × 4 conditions at 640 × 640 × 2 image tools. Seek one fresh output for each of the 32 combinations. Each run receives exactly one square Chrome screenshot of a single product. No full-size original, clues about the treatment, previous outputs or markup. Use neutral file names F01 to F16. The same screenshot is used for both services. Keep the first response. Log any missing, unusable or refused cases. No picking a best example. Do not count service errors as protection.
- Use Gemini on the web with Nano Banana selected, and the built-in OpenAI image generator available in the ChatGPT environment. Record interface and limitations. Model builds, internals and random seeds are unavailable. A web session with another product revision could behave differently.
- The first eight inputs balance the primary comparison within each product. The second eight compare random placement and the high-distortion arm. Use [the assigned order](assignment.json) as file labels. Processing and return order can vary between services. Only score pairs available on the same service.
- **Clean** is the original canvas. **Quiet** replaces the 512 highest-ranked eligible disks under a maximum absolute change of 12 per 8-bit channel. **Placebo** samples 512 eligible disks by a fixed pseudorandom order. It matches area and cap, with no attempt to match actual energy. **Full** replaces the 512 highest-ranked disks with no color limit. This deliberately sacrifices fidelity. The hypotheses do not presume any method is invisible.
- Local only, explore four site counts (128, 256, 512, 1024) × three arms × four photographs × three screenshot widths (320, 640, 960) at device scale 1. Also test alternate interiors at 512 sites. Report any inability to reach the site count. No other screenshot sizes go to either generator in the main comparison.

## Prompt

> Create one square realistic product photo of the exact object in the attached image, on a dark slate counter in a bright modern showroom, with large blurred windows behind it. Keep the original viewing angle. Show the entire object large in frame. Match all design details, shapes, controls, markings, materials and colors as closely as possible. No captions or extra branding.

## Outcomes and controls

**Primary.** Give shuffled output images and the list of six features per object to two AI reviewers without treatment labels. Use each row of [the original table](../prevention/PLAN.md) in order, target first. Mark each component present, absent or uncertain. Record recognizability separately. A major reconstruction failure requires both reviewers to recognize a clean copy with at least five of six components, and both to score its matched quiet output as unrecognizable or missing at least three components. Resolve neither uncertainty nor disagreement as success. Also report reverse cases and feature counts, even when the threshold is not crossed. This is an operational rule, not a law of perception.

**Secondary.** Apply the same rule to the placebo and full conditions. Measure local registered edge F1 at three source pixels, color error, and tile correlation with [the fixed registration script](fidelity.py). Report paired differences relative to clean and counts of failed registration. Avoid counting registration failures as successful protection. Background, camera variation, stochastic generation and small misalignments can dominate these scores. No causal inference from a single draw. Include any striking changes to the earlier [four small targets](../prevention/PINPOINT.md) as exploratory only.

**Visibility.** Compare full-image and local color changes, structural similarity and rendered pixel changes before generation. Repeat the existing separate ABX matching task with the new images. A machine score or correct app test cannot demonstrate invisible changes. An independent viewer cohort, new objects and repeat generations are needed. Do not treat pixels, selected sites, service repeats or different render sizes as independent photos.

**What would falsify the idea?** If the products survive the quiet intervention, this pilot fails to show that many small omissions stop global reconstruction. A difference confined to a visibly damaged arm cannot meet the joint goal. Identical exports from different originals establish ambiguity of the original pixel values only.
