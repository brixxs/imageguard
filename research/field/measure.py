"""Recompute the dose and screenshot analysis with the existing visibility functions."""
from pathlib import Path
import sys, json, argparse, hashlib
import numpy as np
from PIL import Image
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'prevention'))
import visibility as v

def read(f, side, expected):
    if hashlib.sha256(f.read_bytes()).hexdigest()!=expected:
        raise ValueError(f'Bad hash {f}')
    with Image.open(f) as img:
        assert img.size==(side,side) and img.mode in ('RGB','RGBA')
        return np.array(img.convert('RGB'))

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('folder',type=Path)
    parser.add_argument('output',type=Path)
    args=parser.parse_args()
    inputs=json.loads((args.folder/'capture.json').read_text())['rows']
    clean={r['object']:r for r in inputs if r['mode']=='clean'}
    report=[]
    for r in inputs:
        if r['mode']=='clean': continue
        obj,mode,n=r['object'],r['mode'],r['request']
        stem=f'{obj}-{mode}'+('' if n==512 else f'-{n}')
        for width,expected in r['screens'].items():
            d=args.folder/width
            v.SIDE=int(width)
            reference=read(d/(obj+'-clean.png'),v.SIDE,clean[obj]['screens'][width])
            edited=read(d/(stem+'.png'),v.SIDE,expected)
            delta=np.max(np.abs(reference.astype(int)-edited),axis=-1)
            rec=v.compare(reference,edited)
            report.append(dict(object=obj,mode=mode,sites=n,width=v.SIDE,changed=int(np.count_nonzero(delta)),
                               maxDelta=int(delta.max()),**rec))
        print(stem,flush=True)
    with args.output.open('x') as out:
        json.dump(report,out,indent=2,allow_nan=False)
        out.write('\n')
if __name__=='__main__':main()
