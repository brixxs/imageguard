"""Position the magnifiers using the Study 07 panel and metal rims only."""
from pathlib import Path
import json
import sys
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent/'twins'))
import score

reader = score.Reader(HERE.parent/'twins'/'templates.json')
out = {}
for item in json.loads((HERE/'model.json').read_text()):
    gray, digest = score.read(HERE/item['output'])
    if digest != item['outputSHA'] or gray.shape[0] != gray.shape[1]:
        raise ValueError(item['id'])
    pose, aligned = reader.register(gray)
    if aligned is None:
        raise ValueError('Panel alignment failed for ' + item['id'])
    anchors = []
    for (x,y), rim in zip(reader.centers,pose['rims'],strict=True):
        if rim['valid']:
            x += rim['dx']
            y += rim['dy']
        anchors.append(np.round(np.array(pose['affine']) @ [x,y,1],2).tolist())
    out[item['id']] = anchors
print(json.dumps(out,indent=2))
