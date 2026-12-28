"""Descriptive comparison on real screenshots. No generation services."""
import sys
import json
from pathlib import Path
import numpy as np
from color import e, v, sha

root = Path(sys.argv[1])
here = Path(__file__).parent
manifest = root / 'manifest.json'
scores = root / 'scores.json'
measure = json.loads(scores.read_text())
assert measure['manifest_sha256'] == sha(manifest)
assert measure['script_sha256'] == sha(here/'score.py')
index = {r['id']: r for r in measure['rows']}
items = json.loads(manifest.read_text())
assert len(items) == len(index) == 48
table = []
for contrast in [5, 10, 24]:
    for mode in ['original', 'shape', 'spread', 'ends']:
        subset = [r for r in items if r['contrast'] == contrast and r['mode'] == mode]
        results = []
        for obj in ['rack','console']:
            pair = [r for r in subset if r['object'] == obj]
            assert len(pair) == 2
            def decode(row):
                return e.read(root / row['output'], 640, row['sha256'])
            a, b = map(decode, pair)
            calls = []
            peak, changed = [], []
            for r, pixels in zip(pair,[a,b]):
                m = index[r['id']]
                assert m['sha256'] == r['sha256']
                calls.append(m['reading'])
                clean = next(x for x in items if x['object']==obj and x['mode']=='original'
                             and x['contrast']==contrast and x['pattern']==r['pattern'])
                old = decode(clean)
                delta = np.max(np.abs(old.astype(int)-pixels), axis=2)
                assert delta.max() <= r['cap']
                mask = delta > 0
                changed.append(int(mask.sum()))
                d = v.ciede2000(v.rgb_to_lab(old[mask]),v.rgb_to_lab(pixels[mask])) if mask.any() else [0]
                peak.append(float(max(d)))
            track = sum(x == a and y == b for x,y,a,b in zip(*calls,*(r['pattern'] for r in pair)))
            results.append(dict(object=obj,differences=int(np.any(a!=b,axis=2).sum()),calls=calls,
                                tracked=track,changed=changed,peak=peak))
        row = dict(contrast=contrast,cap=subset[0]['cap'],mode=mode,products=results,
                   tracked=sum(p['tracked'] for p in results),peak=max(max(p['peak']) for p in results))
        print(contrast,mode,[p['differences'] for p in results],row['tracked'],round(row['peak'],4))
        table.append(row)
doc = dict(capture_sha=sha(here/'contrast.cjs'),analysis_sha=sha(Path(__file__)),
           reader_sha=sha(here/'score.py'),manifest_sha=sha(manifest),scores_sha=sha(scores),rows=table)
with Path(sys.argv[2]).open('x') as out:
    out.write(json.dumps(doc,indent=2,allow_nan=False)+'\n')
