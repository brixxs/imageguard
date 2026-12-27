"""Evaluate the full frame and all four rectangles on actual browser captures."""
from pathlib import Path
import sys, json, argparse, hashlib
import numpy as np
from PIL import Image
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'prevention'))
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
    targets=json.loads((here/'targets.json').read_text())
    v.self_test()
    report=[]
    for r in inputs:
        if r['mode']=='clean': continue
        obj,mode=r['object'],r['mode']
        for width,expected in r['screens'].items():
            d=args.folder/width
            side=int(width)
            a=read(d/(obj+'-clean.png'),side,clean[obj]['screens'][width])
            b=read(d/(obj+'-'+mode+'.png'),side,expected)
            delta=np.max(np.abs(a.astype(int)-b),axis=-1)
            de=v.ciede2000(v.rgb_to_lab(a),v.rgb_to_lab(b))
            metrics=v.metrics(a,b,de)
            local=[]
            for t in targets[obj]:
                x,y,w,h=[int(z*side/640+.5) for z in t['box']]
                win=np.s_[y:y+h,x:x+w]
                local.append(dict(id=t['id'],box=[x,y,w,h],pixels=w*h,changed=int(np.count_nonzero(delta[win])),
                                  **v.metrics(a[win],b[win],de[win])))
            report.append(dict(object=obj,mode=mode,width=side,changed=int(np.count_nonzero(delta)),
                               maxDelta=int(delta.max()),frame=metrics,targets=local))
    with args.output.open('x') as out:
        json.dump(report,out,indent=2,allow_nan=False)
        out.write('\n')
    print(len(report),'frames;',len(report)*4,'target windows')
if __name__=='__main__':main()
