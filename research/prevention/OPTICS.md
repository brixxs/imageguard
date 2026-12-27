# Local contour treatment for four synthetic product photographs

**Question.** Can a small luminance change near a distinctive feature reduce fine contour contrast after resampling? A second, separate question is whether a generative editor will reproduce that feature less accurately. The local measurements below address the first question. They cannot establish prevention or invisibility.

## Frozen treatment for these four inputs

[optics.py](optics.py) uses ordinary RGB pixels. The operator selected one elliptical region per synthetic product in the original 1024 × 1024 coordinate system. The first pair gives the centre, the second the horizontal and vertical radii.

| Input | Detail | Centre | Radii |
|---|---|---|---|
| Radio | Four-point star | 347, 567 | 143, 143 |
| Case | Flying bird | 510, 523 | 112, 106 |
| Trainer | Pair of stitched waves | 603, 528 | 232, 87 |
| Espresso machine | Gauge needle and graduations | 514, 262 | 99, 97 |

The algorithm estimates the directionality and strength of local edges from a luminance structure tensor. It combines two difference-of-Gaussian bands with scales 0.85, 3 and 8 source pixels. The changes have opposite polarity on the two sides of an edge. A local mean subtraction reduces large-scale tonal drift. A smooth taper covers the outer quarter of the ellipse. All original pixels outside the region stay unchanged.

The same integer offset is added to each RGB channel. Each offset is bounded by the available positive and negative headroom, five 8-bit levels and a per-pixel Euclidean CIELAB distance of 2.4 in OpenCV's float conversion of sRGB. We check both signs of each change so that the control can flip signs in 8 × 8 blocks while retaining the same pixelwise energy. Random signs use a fixed seed of 271226. The control does not match the spatial spectrum. These numerical limits are engineering choices. A human visibility study would require blinded comparisons on calibrated displays.

## Local measurements

The readout is the RMS magnitude of the luminance gradient after Gaussian smoothing at 0.95 rendered pixels. The measurement region extends to 85% of each radius. Each drop is relative to the identically processed clean image. The resized views use area resampling, with a separate JPEG-71 encode/decode after 640-pixel resizing. These are offline transforms, not browser screenshots. The last column shows the equal-energy control after 640-pixel resizing. Negative values mean contrast increased.

| Input | PSNR in ellipse, dB | Full-size drop | 640 px drop | 640 px then JPEG drop | 320 px drop | Control, 640 px |
|---|---:|---:|---:|---:|---:|---:|
| Radio | 40.86 | 3.01% | 3.77% | 3.73% | 4.00% | 0.08% |
| Case | 41.91 | 6.02% | 6.43% | 6.53% | 4.50% | 0.14% |
| Trainer | 41.00 | 10.10% | 9.81% | 9.99% | 6.02% | −0.62% |
| Espresso machine | 41.91 | 5.64% | 5.72% | 5.75% | 3.40% | −0.35% |

The isolated contrast change persists after processing. Much of the original structure still remains. Whole-image PSNR ranges from 52.99 to 57.32 dB because large parts of each photograph have not changed. The region-specific values are more informative.

## Independent local feature readout

[optics_model_check.py](optics_model_check.py) evaluates a pretrained MobileNet V3 Small checkpoint already present on disk. No model is used to design the treatment. A square crop with half-size 1.05 times the larger radius, scaled to the rendered image, encloses each target. The script resizes the crop to 224 × 224 pixels, applies ImageNet normalization and averages the final convolutional features spatially. Each value below is one minus cosine similarity to the matching clean crop. Smaller values indicate closer descriptors.

| Input | Treatment, 640 px | Control, 640 px | Treatment, JPEG | Control, JPEG |
|---|---:|---:|---:|---:|
| Radio | 0.000578 | 0.000463 | 0.000960 | 0.000962 |
| Case | 0.001997 | 0.004647 | 0.001376 | 0.002673 |
| Trainer | 0.000454 | 0.000124 | 0.000663 | 0.000212 |
| Espresso machine | 0.001505 | 0.001061 | 0.001708 | 0.001038 |

The treated crop changes this descriptor more than the sign control on three of four images at 640 pixels and two of four after JPEG. The differences are very small. No consistent model-level advantage is established. This single classifier, four hand-selected regions and a single control field per image cannot predict the response of any image generator. The treatment does not remove a visible feature, prevent saving a file or bind it to a particular creator.

## Reproduce locally

From the repository root, use Python 3.12 with the [trace dependencies](../feature_lab/trace-requirements.txt). Choose a fresh directory for each run. The first command creates four PNGs and a JSON record of the source and output digests, limits, region measurements and control results.

```sh
.venv/bin/python research/prevention/optics.py --out .lab/optics
.venv/bin/python research/prevention/test_optics.py -v
```

The optional feature check also needs the [feature lab dependencies](../feature_lab/requirements.txt) and a trusted local copy of the TorchVision MobileNet V3 Small ImageNet V1 weights. It checks the full expected digest before loading the local checkpoint and performs no network request.

```sh
.venv/bin/python research/prevention/optics_model_check.py \
  --weights /path/to/mobilenet_v3_small-047dcff4.pth --images .lab/optics
```

The test suite checks constant and saturated inputs, invalid shapes, deterministic reprocessing, RGB bounds, both directions of the colour-distance limit, agreement of the control energy, unchanged exterior pixels and refusal to replace existing results.
