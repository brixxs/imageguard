"""Audit the follow-up from the independently decoded browser pixels."""
import json
from pathlib import Path
import sys
import evaluate as e
import numpy as np


def audit_sources(low, high, public, targets, captured):
    delta = high.astype(int) - low
    mask = delta[:, :, 0] != 0
    assert (delta[mask] == 2).all() and (delta[~mask] == 0).all()
    assert ((high[mask].astype(int) + low[mask]) == 2 * public[mask].astype(int)).all()
    y, x = np.where(mask)
    assert ((x ^ y) & 1).all()
    dy, dx = y & 1, x & 1

    def light(rgb):
        return (rgb.astype(int) @ [54, 183, 19] + 128) // 256

    a, b = light(public[y-dy, x-dx]), light(public[y+dy, x+dx])
    assert (np.abs(b-a) >= 20).all()
    mid = (a+b)/2
    assert (light(low[mask]) < mid).all() and (mid < light(high[mask])).all()
    reach = e.reach(e.memberships(zip(x.tolist(), y.tolist()), targets), targets)
    assert captured == dict(horizontal=int(dx.sum()), vertical=int(dy.sum()),
                            inside=reach['centers_inside'], hits=list(reach['hits'].values()))


def run(root, original):
    report = json.loads((root / 'spread.json').read_text())
    assert report['method'] == e.digest((e.HERE / 'spread.cjs').read_bytes())
    targets = json.loads((e.STUDY / 'targets.json').read_text())
    base = json.loads((original / 'capture.json').read_text())
    clean = {r['object']: r['screens'] for r in base['rows'] if r['mode'] == 'clean'}
    assert len(report['rows']) == 12
    assert {(r['mode'], r['object']) for r in report['rows']} == {
        (mode, obj) for mode in ('shape', 'spread', 'random') for obj in targets}
    details, sites = [], []
    for r in report['rows']:
        obj, mode = r['object'], r['mode']
        boxes = targets[obj]
        prefix = obj + '-' + mode
        xy = e.coordinates(r['sites'])
        tiles = len({(x//84, y//84) for x, y in xy})
        sites.append(dict(object=obj, mode=mode, tiles=tiles,
                          **e.reach(e.memberships(xy, boxes), boxes)))
        for side in e.SIDES:
            folder, hashes = root / str(side), r['screens'][str(side)]
            assert hashes['left'] == hashes['right']
            source = e.read(original / str(side) / (obj+'-clean.png'), side, clean[obj][str(side)])
            def read(name):
                return e.read(folder / (prefix + ('' if name == 'left' else '-'+name) + '.png'),
                              side, hashes[name])
            public = read('left')
            assert np.array_equal(public, read('right'))
            low, high = read('low'), read('high')
            if side == 640:
                audit_sources(low, high, public, boxes, r['ambiguity'])
                for baseline in (source, low, high):
                    e.audit_native(baseline, public, r['sites'], 5)
            if mode == 'spread':
                details.append(dict(object=obj, width=side, **e.measure(source, public, boxes)))
    return dict(script=e.digest(Path(__file__).read_bytes()), captures=e.digest((root/'spread.json').read_bytes()),
                sites=sites, summary={w:e.summarize([r for r in details if r['width']==w])
                                      for w in e.SIDES}, rows=details)


if __name__ == '__main__':
    data = run(Path(sys.argv[1]), Path(sys.argv[2]))
    with Path(sys.argv[3]).open('x') as out:
        out.write(json.dumps(data, indent=2, allow_nan=False)+'\n')
    print(data['summary'][640])
    for s in data['sites']:
        print(s['object'], s['mode'], s['tiles'], s['centers_inside'], s['hits'])
