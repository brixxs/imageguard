"""Prospective ABX analysis. A manifest is a locked list of 2500 session paths or nulls.
No files or records are transmitted. No participant-level output.
"""
import argparse
import json
import math
from pathlib import Path

OBJECTS = ('radio','case','espresso','trainer')
N = 2500
ALPHA = .05 / (2 * len(OBJECTS))

def mass(p):
    # Work in log space to avoid losing the far tail before the recurrence starts.
    return [math.exp(math.lgamma(N+1)-math.lgamma(k+1)-math.lgamma(N-k+1)
                     + k*math.log(p)+(N-k)*math.log1p(-p)) for k in range(N+1)]

def design():
    pm = mass(.45)
    cumulative = 0.
    lo = N+1
    for k in range(N, -1, -1):
        cumulative += pm[k]
        if cumulative > ALPHA:
            break
        lo = k
    hi = N-lo
    assert math.fsum(pm[lo:]) <= ALPHA < math.fsum(pm[lo-1:])
    power = math.fsum(mass(.5)[lo:hi+1])
    return dict(n=N, lower=lo, upper=hi, per_tail=ALPHA, one_object_at_chance=power,
                lower_bound_all_at_chance=max(0.,1-len(OBJECTS)*(1-power)))

def decode(data):
    if (data.get('format')!='brixxs-imageguard-visibility-v2' or
        data.get('set')!='contour' or data.get('task')!='match' or
        data.get('sourcePixels')!=[640,640] or
        data.get('assets')!='research/contour/captures/{object}-{clean,medium}.png'):
        raise ValueError('Wrong stimulus set or task')
    out = {}
    for i,r in enumerate(data['answers'],1):
        if (r['trial']!=i or r['object'] in out or r['object'] not in OBJECTS or
            any(r[k] not in ('A','B') for k in ('edited','chosen','match')) or
            r['match']!=r['correctAnswer'] or r['correct'] is not (r['match']==r['chosen']) or
            type(r['referenceViews']) is not int or r['referenceViews']<1 or
            r['viewModesUsed']!=['fit'] or r['referenceViewModesUsed']!=['fit'] or
            r['finalView']!='fit' or r['confidence'] not in ('guess','unsure','sure')):
            raise ValueError('Invalid or non-Fit trial')
        out[r['object']]=int(r['chosen']==r['match'])
    if len(out)!=4 or data['score']['correct']!=sum(out.values()):
        raise ValueError('Incomplete session or score mismatch')
    return out

def analyze(path):
    files=json.loads(path.read_text())
    if not isinstance(files,list) or len(files)!=N:
        raise ValueError('Supply one entry per enrollment, including null for missing')
    missing=0
    hits={obj:0 for obj in OBJECTS}
    paths=set()
    for name in files:
        if name is None:
            missing+=1
            continue
        file=(path.parent/name).resolve(strict=True)
        if file in paths:
            raise ValueError('Repeated path in roster')
        paths.add(file)
        for obj,value in decode(json.loads(file.read_text())).items():
            hits[obj]+=value
    plan=design()
    accepted={o:plan['lower']<=hits[o] and hits[o]+missing<=plan['upper'] for o in OBJECTS}
    return dict(design=plan,hits=hits,missing=missing,within_margin=accepted,
                all_within_margin=all(accepted.values()))

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('roster',nargs='?',type=Path)
    args=p.parse_args()
    print(json.dumps(analyze(args.roster) if args.roster else design(),indent=2))
