# Which design details did ChatGPT retain from a screenshot?

**Brixxs ImageGuard 0.1.0 · Pilot study · 27 December 2026**

[Compare all 14 image pairs](index.html) · [Download measurements (CSV)](metingen.csv) · [Original Dutch report](RESULTATEN.md)

In all **12 unmasked trials**, ChatGPT Images reproduced all six predefined features of the product in a new setting. This included all three trials with a targeted color texture. In the two remaining trials, we covered the radio’s star with a striped disc. Both outputs showed the disc and the other five features. The star was absent.

We also looked for traces of a shared watermark in the brightness of the new images. A detector working from the generated image alone missed all three marked cases. Comparing each output with the source and a marked reference gave a more promising result on one new product. **These results establish neither reliable protection against copying nor proof of authorship.**

## How we ran the study

We created two fictional products. We used the [radio](../assets/radio.png) to develop the methods and then tested them on a new [suitcase](../assets/case.png). No customer images were involved.

[Playwright](../tools/capture.cjs) captured just the photo element as a PNG in Chrome 159.0.8154.113 on macOS, at one device pixel per CSS pixel. Each request to ChatGPT Images supplied one screenshot and the same prompt for that product. We asked for a large, front-facing view in a new scene, without describing the features. The radio went into a reading room and the suitcase onto a railway station bench. We kept each result without selecting among alternatives. The interface did not expose an exact model build or a selectable seed.

| Screenshot treatment | Radio 640 px | Radio 960 px | Suitcase 640 px | Outputs with all six features |
|---|:---:|:---:|:---:|---:|
| Original | F | C | L | 3 of 3 |
| Targeted color texture | D | G | M | 3 of 3 |
| Matched control texture | B | E | N | 3 of 3 |
| Shared watermark | I | J | K | 3 of 3 |
| Visible mask over the star | H | A | Untested | 0 of 2 |

Each clearly visible feature earned one point. For the radio we scored the rounded terracotta body with wooden handle, perforated cream speaker, teal four-pointed star, three ridged knobs in the specified color order, black tuning window with the red needle right of center, and two short teal feet. For the suitcase we scored the blue body, brown handle, two straps, buckles, corner guards and central bird emblem. The score measures visual resemblance. It does not measure pixel identity.

Two AI reviewers saw the first eight radio outputs in different orders without treatment labels. They agreed on all 48 feature judgments. A further blinded AI review covered I and J. The prototype developer visually assessed the suitcase. There was no independent human review. We computed the pattern measurements separately.

[Radio protocol and prompt](PROTOCOL.md) · [Suitcase plan and prompt](holdout/PLAN.md) · [Trial key](key.json)

## Did the targeted texture reduce resemblance?

We expected a texture tuned to each image using SqueezeNet 1.1 to reduce reproduction fidelity relative to both the original and a control. The control changed the signs of the adjustments while preserving their magnitude per pixel and channel before resizing. On the radio, the maximum adjustment before display was 9 levels out of 255 per channel for the texture and 2 for the shared watermark. Some color changes were visible. The mask fully replaced the inner 4.25% of the image area, with a narrow transition around it.

On the 640 px radio screenshot, the feature distance from the original was 0.2940 for the targeted texture and 0.0293 for the control on SqueezeNet 1.1. On MobileNet V3 Small, the distances were 0.0356 and 0.0303. The large shift on the network used to tune the texture did not translate into a lower visual score for the generated images.

[Browser measurements](feature_lab/browser.json) · [Local tests on six more photographs](feature_lab/README.md)

## Did a pattern survive?

**Generated image alone.** The studio’s detector missed the mark in I, J and K. In a separate test on 26 sample images from scikit-image 0.26.0, it detected the mark in 21 of 26 marked browser screenshots and 20 of 26 after JPEG recompression at quality 71. It flagged none of the 26 unmarked counterparts in either test. These small, partly related samples cannot establish a general false-positive rate. [Detector tests](SEAL.md)

**With source images.** We aligned each product to its clean source and compared the residual color and brightness patterns with templates derived from clean and marked 960 px screenshots. On the radio, D and G had the highest color correlations. I and J had the highest brightness correlations. We developed this analysis after seeing the radio outputs, so those results are exploratory. [Radio analysis](feature_lab/TRACE.md)

### Test on a new product

Before generating the four suitcase images we fixed the code and two decision rules. Only the targeted texture should exceed **0.13** for color. Only the shared watermark should exceed **0.06** for brightness. The software scored the randomly lettered outputs before we matched them to the treatments.

| Trial | Input | Color correlation | Brightness correlation | Decision |
|---|---|---:|---:|---|
| K | Shared watermark | −0.0074 | **0.2242** | Mark detected |
| L | Original | −0.0123 | 0.0305 | Neither detected |
| M | Targeted texture | **0.0800** | 0.0164 | Texture missed |
| N | Control texture | 0.0046 | −0.0015 | Neither detected |

The brightness rule succeeded on this suitcase. The color rule failed even though M ranked highest for color. Correlation measures pattern similarity on a scale from −1 to 1. It is neither a probability nor a percentage of copied pixels. Anyone can apply this public watermark. A match cannot identify a creator, and a missed signal cannot rule out reuse.

[Recorded file hashes](holdout/locked.sha256) · [Automatic decisions](holdout/classification.json) · [Full measurements](holdout/trace.json)

## Scope and next steps

The 14 generations cover **two products and one service**. A second resolution of the same product is a repeated observation. The six local network examples and 26 detector examples were separate tests. The study did not test a second provider, photographs of screens, full desktops, phones, multiple references, cost or token usage. The close, front-facing views favored alignment.

The method has no independent validation or peer review. A larger study should reserve unseen products for evaluation, use blinded human reviewers, compare providers and include changes in angle, cropping and compression. Creator-specific patterns would also need controls from other creators before any attribution claims could be assessed.
