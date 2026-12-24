"""Compare selected rendered frames with an explicit reference folder, without updating it."""
from pathlib import Path
from PIL import Image
import argparse,json,numpy as np

def compare(reference,current,frames,threshold):
    if not 0<=threshold<=255 or not frames: raise ValueError('Expected frames and threshold in [0,255]')
    flags=[]
    for n in sorted(set(frames)):
        if not isinstance(n,int) or n<0: raise ValueError('Invalid frame index')
        name=f'f{n:04d}.jpg'
        with Image.open(reference/name) as a, Image.open(current/name) as b:
            if a.size!=b.size:
                flags.append([n,'resolution'])
                continue
            delta=np.abs(np.asarray(a.convert('RGB'),dtype=np.int16)-np.asarray(b.convert('RGB'),dtype=np.int16)).mean(axis=2)
            # Local blocks retain small changes near faces, hands and props.
            peak=max(block.mean() for row in np.array_split(delta,min(16,a.height)) for block in np.array_split(row,min(9,a.width),axis=1))
            if peak>threshold: flags.append([n,round(float(peak),2)])
    return flags

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('reference',type=Path)
    p.add_argument('current',type=Path)
    p.add_argument('timeline',type=Path)
    p.add_argument('--threshold',type=float,default=8)
    p.add_argument('--report',type=Path)
    args=p.parse_args()
    if args.reference.resolve()==args.current.resolve(): p.error('Select distinct directories')
    frames=json.loads(args.timeline.read_text(encoding='utf-8-sig'))['samples']
    flags=compare(args.reference,args.current,frames,args.threshold)
    if args.report:
        with args.report.open('x') as f:json.dump(flags,f)
    print(len(set(frames)),'samples',len(flags),'review',flags[:6])
    if flags:raise SystemExit(1)
