"""Scan a rendered sequence, keep aggregate metrics and exceptional frame IDs."""
import argparse,hashlib,json
from pathlib import Path
import numpy as np
from PIL import Image

def scan(folder, timeline, fps=30, expected=(1080,1920)):
    n=timeline['frames']
    if not n>0 or timeline['fps']!=fps: raise ValueError('Invalid frame count or rate')
    starts=set()
    end=0
    for shot in timeline['shots']:
        if shot['start']!=end or shot['end']<=end: raise ValueError('Timeline gap or overlap')
        starts.add(end)
        end=shot['end']
    if end!=n: raise ValueError('Timeline truncated')
    samples=set(timeline['samples'])
    errors=[]
    flags=[]
    prev=None
    still=0
    diffs=[]
    for f in range(n):
        file=folder/f'f{f:04d}.jpg'
        try:
            with Image.open(file) as im:
                if im.size!=expected: errors.append([f,'resolution'])
                im.draft('RGB',(108,192))
                rgb=np.asarray(im.convert('RGB').resize((90,160),Image.Resampling.BOX),dtype=float)
        except (OSError,ValueError):
            errors.append([f,'missing or unreadable'])
            prev=None
            continue
        if rgb.max()<8 or rgb.min()>248: errors.append([f,'blank'])
        if prev is not None:
            delta=float(np.abs(rgb-prev).mean())
            diffs.append((delta,f))
            still=still+1 if delta<.09 else 0
            if still==fps//2: flags.append([f,'possible hold'])
            if f not in starts and delta>26: flags.append([f,'large change'])
        prev=rgb
    for _,f in sorted(diffs,reverse=True)[:5]:
        samples.update([f-1,f])
    for f,_ in flags: samples.add(f)
    return dict(frames=n,errors=errors,review=flags,samples=sorted(samples),artReview='pending')

def main():
    p=argparse.ArgumentParser()
    p.add_argument('plan',type=Path)
    p.add_argument('frames',type=Path)
    p.add_argument('--project',type=Path)
    a=p.parse_args()
    timeline=json.loads((a.plan/'timeline.json').read_text(encoding='utf8'))
    report=scan(a.frames,timeline)
    project=a.project or a.plan.parent.parent
    continuity=json.loads((a.plan/'continuity.json').read_text(encoding='utf8'))
    for name,digest in continuity['sources'].items():
        source=project/name
        if not source.is_file() or hashlib.sha256(source.read_bytes()).hexdigest()!=digest:
            report['errors'].append([None,'source changed: '+name])
    for name in ['timeline.json','environment.json']:
        staged=project/'web'/name
        if not staged.exists() or staged.read_bytes()!=(a.plan/name).read_bytes():
            report['errors'].append([None,'staged file missing or changed: '+name])
    report['timingReview']=continuity['warnings']
    output=a.plan/'quality-report.json'
    output.write_text(json.dumps(report,indent=2),encoding='utf8')
    print(output,'errors',len(report['errors']),'review',len(report['review']),'timing',len(report['timingReview']),'frames',report['frames'])
    if report['errors']: raise SystemExit(1)

if __name__=='__main__':
    main()
