# Can a person read a detail that a generator loses?

**Study 06 · 27 December 2026** · [Previous experiment](../field/REPORT.md) · [Earlier review of image protection](../field/RELATED.md)

In Study 05, both tools kept the six broad features of every product in the primary comparisons. A harder test asks whether the copy preserves the exact **number, direction and arrangement** of the parts. A radio can have a convincing dial with the wrong number of ticks. A person might also miss the error.

## What makes a contour informative?

**A sharp turn can give away the edit.** In a study of 260 object outlines, 161 people marked salient points. Many fell near strong bends, and the shape formed with neighbouring points mattered too. This makes a notch a useful feature to score and a risky place to assume that a small change will go unnoticed. [De Winter & Wagemans, January 2008](https://doi.org/10.3758/PP.70.1.50)

**Both people and models can fill gaps.** In human experiments with illusory figures, the fraction of the boundary actually drawn predicted its perceived clarity. A recent preprint found that artificial vision systems trained to infer occluded shapes could also detect shapes suggested by fragments. The latter experiment used synthetic figures. Whether a commercial editor can recover an unusual seam from a product screenshot remains an empirical question. [Shipley & Kellman, July 1992](https://doi.org/10.3758/BF03206762) · [Salvatella F. et al., 30 November 2026](https://arxiv.org/abs/2611.41589)

**Texture and layout deserve separate scores.** Rearranging parts while retaining local texture exposed large differences across 86 vision models. Another study found that apparent preferences between texture and shape can depend on how recognisable the two cues were to begin with. Both investigated recognition. For a reproduction test, score whether the copy retains the surface pattern, each part and their spatial relationship separately. [Doshi et al., 1 July 2025](https://arxiv.org/abs/2507.00493) · [Kim et al., 11 March 2026](https://arxiv.org/abs/2603.10834)

## How small is small enough?

In a controlled edge-alignment task, people detected offsets of roughly 4–5 arcseconds at high contrast. At an illustrative 60 display pixels per degree, that angle spans only 0.07–0.08 pixels. The threshold rose as contrast fell. These laboratory values cannot set a safe displacement for a photograph. [Wehrhahn & Westheimer, 1990](https://doi.org/10.1007/BF00228001)

Two physically different images that look alike under specified conditions are called *metamers*. In peripheral vision, people spotted texture synthesis more readily on structured regions than on texture-like regions. Someone free to inspect an image can also look directly at the altered edge. Record viewing distance, display density, browser zoom and rendered size. Examine local changes in the actual capture. A display-aware predictor can help select examples for testing. Establish discrimination with new viewers using [blinded ABX matching](../prevention/OBSERVERS.md#separate-prospective-experiment-for-abx-matching) for the new pairs. [Wallis et al., 30 April 2019, Fig. 3](https://doi.org/10.7554/eLife.42512) · [Mantiuk et al., SIGGRAPH 2024](https://www.cl.cam.ac.uk/research/rainbow/projects/colorvideovdp/)

## A follow-up that separates copying from guessing

The V-CAPE preprint reports less than 65% accuracy for the tested automatic judges checking product consistency. That figure describes the **judges** on their benchmark. It gives no estimate of the copying rate here. [Melekhov et al., 28 October 2026](https://arxiv.org/abs/2610.38611)

1. Make two versions of an unfamiliar design that differ in one fact, such as a left-facing or right-facing notch. Balance both versions. Verify that people can read the fact from each clean screenshot.
2. Test edited and clean screenshots at each size separately. If rendering erases the notch in both conditions, record that loss before generation. For each tool, repeat the same request independently. Score left, right, missing and uncertain, with readers blind to the source version.
3. Count how often the output follows the source when the notch reverses. A generator that always draws the same notch can be right half the time. Compare this behaviour with the clean runs, including errors in both directions. Keep repeated outputs grouped by design.
4. With separate viewers, test whether the intended fact remains legible and whether people can distinguish edited from clean. A visible change, a detail lost to people too, or an error equally common in clean copies would each weaken the claim.

This is a proposed validation on fresh designs. The cited studies do not establish invisible protection against either service from real screenshots.
