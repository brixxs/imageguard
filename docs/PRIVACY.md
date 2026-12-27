# What a masked export discloses

Use **Mask a detail** in the [studio](../index.html). Place point 1 manually, give the detail a generous margin inside the solid center and inspect the downloaded result at full size. The comparison slider only changes the editor view.

- **Download PNG** saves the processed pixels. **Download static HTML** embeds one flattened PNG. The static page has no script, switch, source filename or alternative image.
- **Download interactive HTML** includes both views. The first hides point 1. The second reveals it and hides point 2. A viewer can recover both details from the file or combine two screenshots. Use this format only if both views can be public.

## Paired test

Run `node tests/privacy.cjs` with the project dependencies and Chrome installed. The test drives the studio, reads the actual downloads and opens both HTML variants. Two opaque 1024 × 1024 source images differ only in a centered 160 × 160 square, black in one and white in the other. The test fixes point 1 at the center and places point 2 away from the square. No network access or external model is required.

| Output at strength 1.0 | Different pixels in the square | Different pixels elsewhere |
|---|---:|---:|
| Source pair | 25,600 | 0 |
| Downloaded PNG | 0 | 0 |
| Static HTML image | 0 | 0 |
| Interactive preview, initial view | 0 | 0 |
| Interactive preview, after a click | 25,600 | 0 |

In Chrome 159.0.8154.113, the two PNG files were byte-identical. So were the two complete static pages. The interactive files differed even before the viewer clicked.

**Why size matters.** At strength 1.0 the opaque center has a radius of about 119 pixels and contains the full square. The renderer samples a ring about 142 pixels from the center to choose the replacement color. At strength 0.5 that ring falls inside the square. All 25,600 pixels then differ between the PNGs, including in the center. A mask that is too small can retain information through both its soft edge and its fill color.

This result applies to this pair and fixed mask geometry. Automatic placement can change when the source changes. Other visible clues, earlier resizing and separately published copies can also disclose details. The test measures what the exported files contain. It cannot establish how accurately someone could infer missing content.
