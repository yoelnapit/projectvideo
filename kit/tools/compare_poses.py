"""Check sampled frames against a fixed baseline without changing that baseline."""
import argparse
from pathlib import Path
import numpy as np
from PIL import Image
p=argparse.ArgumentParser()
p.add_argument("reference",type=Path)
p.add_argument("frames",type=Path)
a=p.parse_args()
refs=sorted(a.reference.glob("f[0-9]*.jpg"))
if not refs or a.reference.resolve()==a.frames.resolve():
    p.error("Use separate reference and candidate folders with numbered JPEG frames.")
def read(file):
    with Image.open(file) as im:
        return im.size,np.asarray(im.convert("RGB").resize((288,512),Image.Resampling.BOX),dtype=np.float32)
bad=[]
for ref in refs:
    size,x=read(ref)
    candidate=a.frames/ref.name
    if not candidate.exists():
        bad.append((ref.name,"missing"))
        continue
    dims,y=read(candidate)
    d=np.abs(x-y).mean(axis=2)
    local=d.reshape(32,16,18,16).mean(axis=(1,3)).max()
    if size!=dims or d.mean()>2 or local>14:
        bad.append((ref.name,round(float(d.mean()),2),round(float(local),2)))
print(f"{len(refs)} reference poses, {len(bad)} deviations",bad[:12])
raise SystemExit(int(bool(bad)))
