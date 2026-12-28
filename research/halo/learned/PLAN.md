# Can a learned direction reader transfer to a re-encoded preview?

Local plan fixed before fitting the model, following the [earlier border experiment](../reader/README.md) and [history checks](../stress/README.md). These products and arrows have already been studied. There is no independent registration or new product sample.

## Cases

- Reuse the reader's four synthetic product photographs, PCG64 seed 10373, twelve disjoint 96 × 96 crops per product, 16 grid offsets, and four cardinal rotations of the 16 × 16 square arrow. The whole crop goes through one baseline 4:2:0 JPEG round trip at quality 80. The 3,072 examples are balanced by construction.
- Pass each decoded quartet through the real local JavaScript engine. Use the same tight box for all four directions. Observe the unedited JPEG, the tight repair with no prior history declared, and the repair with one aligned JPEG step. Use only returned pixels, never the diagnostics.
- Test four delivery paths per output. Use its pixels directly, put the entire output through a second baseline 4:2:0 JPEG round trip at quality 70, reduce the entire frame to 48 × 48 with Pillow bilinear sampling, or apply both reduction and then JPEG 70. After reduction, restore dimensions to 96 × 96 with bilinear interpolation before extracting features.

## Learning rule

Use the central 24 × 24 RGB patch around the known arrow position including the edited region and four pixels of surrounding material. Divide by 255 and subtract the spatial mean of each channel within this patch. Flatten all 1,728 values. No hand-picked border samples, metadata, paired differences or access to a master at test time.

Fit an unpenalized intercept and linear four-output ridge regression to one-hot direction targets. Minimize the mean per-example sum of squared residuals plus 0.01 times the squared Frobenius norm of the coefficients. Take the largest score in clockwise order from up. The analytic solver needs no random initialization. Use no hyperparameter search, augmentation or selection on the test product.

For each treatment and held-out product, train on all three remaining products (2,304 examples) and evaluate on all 768 examples of the held-out product. Keep all directions of each quartet on the same side of each split. The same 16 offsets occur in training and evaluation. Train on the direct path and test without adjustment on all four paths. Separately refit for each transformed path using only that path on the three other products, then evaluate on the matching held-out path.

## Reporting

Primary comparisons are correct direction counts from direct training on the tight repair versus the aligned repair for each path. Retain all matched refits, unedited controls, per-product counts, full confusion matrices and counts of quartets with identical entire delivered RGB rasters. Compare the latter before any reader enlargement. Chance is 25% for a balanced four-way task. Treat results descriptively, because the same four source photographs, offsets and glyphs recur. This classifier tests constrained direction recovery on rendered pixels, without a generative image editor, human raters or browser screenshots.
