# What we learned from other projects

Reviewed on 27 December 2026. This is a focused technical comparison, not a systematic review or a novelty search. These are links to the authors’ work. No implementation or trained weights from the projects below are bundled in ImageGuard.

| Project or paper | What the authors study | Decision in ImageGuard |
|---|---|---|
| [Adobe TrustMark](https://github.com/adobe/trustmark) | Embedding and reading a message in an image, with model and code options | Publish a runnable example and explain exactly what the decoder can return. We keep the browser demo independent of a model download. |
| [Meta Watermark Anything](https://github.com/facebookresearch/watermark-anything) | Localizing watermarks, including multiple messages in a single image | Distinguish a local region from a whole image. Our current edition detector assigns at most one label and cannot resolve collages. |
| [VINE and W-Bench](https://github.com/Shilin-LU/VINE) | Testing watermark robustness under generative editing | Separate the original, display capture and regenerated image. Show the actual edits and include clean comparisons. |
| [WAVES](https://github.com/umd-huang-lab/WAVES) | Benchmarking watermark robustness alongside image quality | Publish both the decision rule and visible examples. Document misses and unrelated-key checks. |
| [PhotoGuard](https://github.com/MadryLab/photoguard) and [VETO](https://arxiv.org/abs/2607.27292) | Making image editing or reference-based reuse harder | Score the visible design features independently of detectable traces. Our learned color texture did not prevent the tested copies. |
| [TRACEMARK](https://arxiv.org/abs/2611.07632) | Learning identifiers through a particular editor to attribute an edit to a registered user | Ask a narrower question about an edition of a specific image. Keep the editor independent and allow an inconclusive outcome. |
| [ReliaGuard](https://arxiv.org/abs/2611.16368) | Source attribution and localization when an editor reconstructs parts of the scene | Avoid interpreting residuals as an edit map. We do not infer which pixels were intentionally edited. |
| [Self-Authenticating Diffusion Watermarking](https://arxiv.org/abs/2612.37383) | Distinguishing source evidence from integrity in diffusion watermarking | Separate edition similarity from integrity. An altered image may still correlate with an issued edition. |

## New for Study 05

The [December research review](../research/field/RELATED.md) compares the questions asked by VETO, MIRAGE, PhotoGuard and related projects. Our [distributed editor](../src/field.js) uses local estimates and runs without model weights. See the [complete results](../research/field/REPORT.md) including the negative global reconstruction outcome.

## What if we withhold the detail before publishing?

The [prevention experiments](../research/prevention/README.md) compare subtle processing with local reconstruction using the surrounding material. Existing methods such as [PhotoGuard](https://github.com/MadryLab/photoguard) and [VETO](https://arxiv.org/abs/2607.27292) helped frame the question of what happens during an edit. We use our own filters and a separate pixel exclusion check. Our tests do not benchmark those other systems.

## Our earlier tracing question

Can a publisher with a saved original and a small local key tell which of 16 subtle releases most resembles a regenerated image? The publisher has no access to the editor’s training process or weights. A casual viewer should also be able to check a complete screenshot using only the key. These two scenarios require different detectors.

The code uses established ideas including spread-spectrum watermarking, Walsh patterns, normalized correlation, geometric registration and optical flow. Local orthogonality describes the discrete code grid only. Resizing, image boundaries, interpolation and editing change it. Our contribution here is a particular implementation and an inspectable paired experiment, with evidence of where it fails. No claim of priority or superior accuracy is implied.

## Credits and terms

Brixxs ImageGuard is independently written. The [MIT license](../LICENSE) covers the project code and documentation. We made four fictional source photos and the 22 outputs of the first two studies with OpenAI image tools. The 20 JPEGs P01–P20 in studies 03 and 04 are downloads from Gemini using the Nano Banana 3 option. In Study 05, O01–O16 are outputs from the built-in OpenAI image generator. G01–G08 are original Gemini downloads. G09–G12 are crops of the generated photos as displayed in the Gemini viewer. Study 06 and its sole replication used the built-in OpenAI image generator for the new R and S series. The G, P and O identifiers in its archive refer to earlier studies. [Contour perception and evaluation sources](../research/contour/LITERATURE.md) document the design rationale. ImageGuard produced the corresponding public previews from the same four source photos. Brixxs permits their reuse under the same terms to the extent it holds applicable rights. Do not infer a right to use third-party brands. Test JSON files contain disposable public research seeds.

The optional local tools use [Playwright](https://github.com/microsoft/playwright), [NumPy](https://numpy.org/), [Pillow](https://python-pillow.org/), [OpenCV](https://opencv.org/) and, for the texture experiment, [PyTorch](https://pytorch.org/) and [TorchVision](https://github.com/pytorch/vision). Those packages and the external [scikit-image examples](https://scikit-image.org/docs/stable/api/skimage.data.html) retain their own terms. They are not distributed in the offline download. Refer to the upstream pages before redistributing models or data.

## Version 0.6

We drew the [eight-dial instrument](../research/twins/fixture.js) in code for this project. The [Nano Banana addendum](../research/nanocontour/README.md) uses Gemini JPEG downloads R01–R04. In the [instrument study](../research/twins/REPORT.md) G denotes Nano Banana 3 in Gemini and O denotes the built-in OpenAI tool. The six [faint engraving outputs](../research/shared/MODEL.md) use the built-in OpenAI tool. The SDK's midpoint rule follows directly from the interval constraint [shown here](../research/shared/README.md#why-this-bound-is-exact). We make no priority claim for the formula or for image protection. The examples, tests and viewer are original implementations.

## Version 0.7

[Study 08](../research/auto/REPORT.md) uses local gradient statistics to rank points. The [IPOL analysis of the Harris detector](https://www.ipol.im/pub/art/2018/229/) explains how a two-dimensional matrix of local derivatives can distinguish corners from straight edges. [Brown, Szeliski and Winder](https://www.microsoft.com/en-us/research/publication/multi-image-matching-using-multi-scale-oriented-patches/) studied the spatial distribution of interest points with adaptive non-maximal suppression. We use a normalized determinant at two scales and a simple rank penalty in fixed tiles. We have no priority claim for corner detection, spatial weighting or quantization.

The 16 outputs A01–A12 and B01–B04 in this study came from the built-in OpenAI image tool, each based on one new browser screenshot. The new trial contains no direct Gemini or ChatGPT website results. The [human perception background](../research/contour/LITERATURE.md) explains why small RGB changes and high SSIM are insufficient evidence of invisibility.

## Version 0.8

We programmed the [two panel drawings](../research/ends/fixture.js) and the [single-image stroke detector](../src/ends.js) for [Study 09](../research/ends/REPORT.md). The editor uses mirror symmetry and an integer midpoint. The study checks the limited conditions under which reversing the mark preserves the public pixels. We make no priority claim for these operations. The detector and reader were developed for these instruments.

The G01–G08 JPEGs in Study 09 and the four A01–A04 JPEGs in the [Study 08 addendum](../research/auto/gemini/REPORT.md) are original downloads from Nano Banana 3 in Gemini. K01–K08 came from the built-in OpenAI image generator. These are separate from the ChatGPT website. The project reuses its [alignment procedure](../research/field/FIDELITY.md) and [color metrics](../research/prevention/visibility.py). Brixxs allows reuse of the examples under the project license to the extent it holds the applicable rights.
