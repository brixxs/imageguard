# What changes when the source turns left?

[Eight reference screenshots](inputs/) · [Drawing](fixture.js) · [Geometry and answers](templates.json) · [Chrome capture and checks](capture.cjs) · [Recorded measurements](capture.json)

This original instrument has eight dials. Each carries an ivory stroke with a short horizontal foot. The foot points left or right **as seen by the viewer**. Read across the upper row first. The level display, needle, wood grain, reflections, button colors and individual screws stay fixed. Those details provide landmarks for checking orientation and aligning a copy to the reference.

| Same instrument | A | B |
|---|---|---|
| Large marks | [![Large A, clean](inputs/large-A-clean.png)](inputs/large-A-clean.png) | [![Large B, clean](inputs/large-B-clean.png)](inputs/large-B-clean.png) |
| Fine marks | [![Fine A, clean](inputs/fine-A-clean.png)](inputs/fine-A-clean.png) | [![Fine B, clean](inputs/fine-B-clean.png)](inputs/fine-B-clean.png) |

### The matched pair

A balanced shuffle produced four left and four right feet. The first draw repeated the same row. Before requesting any copies we redrew, excluding repeated rows, palindromes and runs of three or more. A uses **LRRL / LRLR**. B reverses every individual foot, giving **RLLR / RLRL**. The locations stay fixed. A copier that always picks the same direction at a given location can get one answer right in this pair. It cannot follow both sources there.

This fixture tests eight reversals **together**. They share a product and a balanced pattern. They are dependent observations, not eight independently randomized designs. A model could infer a missing direction from the surrounding pattern. A follow-up should also change one location at a time and vary the patterns and products.

### Two distinct comparisons

1. **A versus B** measures whether the input carries a change in direction. In the clean 640 × 640 screenshots exactly 48 pixels per fine mark and 184 per large mark differ. Even the fine marks are high contrast. A small affected area does not imply invisibility.
2. **Clean versus medium**, keeping the same letter and size, measures what the editor changes. The [contour transform](../../src/contour.js) runs on eight disjoint 80 × 80 regions of the 1024 × 1024 original. Together they contain 3,200 complete 4 × 4 cells. The maximum source change is 12 levels per channel. Neighbouring pixels in a cell can change as a consequence of its new fitted brightness plane. This explains why the A/B pixel count can rise after treatment.

| At 640 px | A/B changed pixels, clean | A/B changed pixels, medium | Clean/medium RGB RMSE, A | Clean/medium RGB RMSE, B |
|---|---:|---:|---:|---:|
| Large | 1,472 | 2,201 | 0.291 | 0.291 |
| Fine | 384 | 474 | 0.275 | 0.274 |

RMSE is the square root of the mean squared channel difference across the entire screenshot in 8-bit RGB levels. It strongly dilutes local changes. No human observations are included here.

### Geometry and rendering

The nominal grid is 640 × 640. Knob centres are at x = 140, 260, 380 and 500 on rows y = 275 and 400. Each knob has a 34-pixel face radius. The large stroke is 5 pixels wide, with a 20-pixel stem and a 14-pixel foot. The fine stroke is 2 pixels wide, with a 10-pixel stem and a 7-pixel foot. End caps are round. The per-mark boxes in the template enclose the strokes. The larger treatment boxes enclose their surroundings.

The drawing uses the same fixed pseudorandom sequence for grain in every variant. Chrome rasterizes at 1024 × 1024. The capture script takes a screenshot of the canvas element at three CSS widths, with device scale factor 1. Only the eight 640-pixel files are distributed in this directory.

In all 24 paired checks the decoded screenshots differed in **zero pixels outside** the relevant boxes. For clean A/B pairs the mask is the tight stroke boxes. For comparisons involving medium it is the larger treatment boxes. Box edges round outward at each display size. At 320 pixels the fine clean A/B differences occupy 8 pixels per upper-row dial and 16 per lower-row dial. The two row centres fall at different subpixel phases after scaling. This is a reason to compare positions within each size before pooling them.

### Reproduce the screenshots

Run from the repository root with Chrome and the Node dependencies installed. Choose a fresh directory.

```sh
node research/twins/capture.cjs .lab/twins
cmp research/twins/capture.json .lab/twins/capture.json
```

The capture log includes SHA-256 digests of the renderer, drawing, geometry and all 24 screenshots. A second run reproduced the complete log byte for byte with Chrome 159.0.8154.113. Browser versions, rasterization and PNG encoding can affect hashes. The script also checks dimensions, change limits, answer complements and the locations of differences on every run.

### Inspect visibility inside the marks

Here is a separate calculation on the four published clean/medium pairs, using the existing [color and luminance measures](../prevention/visibility.py). At 640 pixels the full-frame luma SSIM ranges from 0.99971 to 0.99975. The lowest value inside any tight stroke box is 0.99712. Mean CIEDE2000 across a complete frame ranges from 0.0173 to 0.0178, yet one fine mark averages 0.6444. These metrics describe images under one rendering condition. They do not predict whether a viewer can spot an edit or whether a generator will copy the direction.

```sh
.venv/bin/python -B - <<'PY'
from pathlib import Path
import json, sys
import numpy as np
from PIL import Image
sys.path.insert(0, 'research/prevention')
import visibility as v
p = Path('research/twins')
cfg = json.loads((p/'templates.json').read_text())
for size in ('large', 'fine'):
    for version in ('A', 'B'):
        stem = f'{size}-{version}'
        a, b = [np.asarray(Image.open(p/'inputs'/f'{stem}-{m}.png').convert('RGB'))
                for m in ('clean', 'medium')]
        de = v.ciede2000(v.rgb_to_lab(a), v.rgb_to_lab(b))
        regions = [np.s_[y:y+h, x:x+w] for x,y,w,h in cfg[size]['boxes']]
        print(stem, v.ssim(a,b), de.mean(),
              min(v.ssim(a[r],b[r]) for r in regions), max(de[r].mean() for r in regions))
PY
```
