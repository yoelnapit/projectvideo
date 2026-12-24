"""Compact bilingual review. Never infer approval from visual equality."""
import hashlib
import json
import subprocess
import sys
from pathlib import Path

def compact_run(code,folder,master,target,ffmpeg):
    log=folder/'export.log'
    cmd=[sys.executable,str(Path(__file__).with_name('produce.py')),str(folder),
         str(master),str(target),'--ffmpeg',str(ffmpeg)]
    with log.open('wb') as output:
        result=subprocess.run(cmd,stdout=output,stderr=subprocess.STDOUT)
    if result.returncode:
        lines=log.read_text(encoding='utf-8',errors='replace').splitlines()
        # Include the renderer diagnostic before the subprocess wrapper traceback.
        useful=[line.strip() for line in lines if line.strip() and not line.lstrip().startswith(('File ','Traceback'))]
        details=' '.join(useful[-6:])[-480:]
        raise ValueError(f'{code} failed ({result.returncode}), inspect {log}: {details}')

def pair_key(stages):
    keys=[(code,folder.name) for code,(folder,_,_) in stages.items()]
    return hashlib.sha256(json.dumps(keys).encode()).hexdigest()[:16]

def sample_map(stages):
    # Only merge exact image bytes. Include every flagged frame even outside
    # the normal sample set. Retain time-specific review for every occurrence.
    seen={}
    locales={}
    for code,(folder,_,r) in stages.items():
        q=json.loads((folder/'quality-report.json').read_text(encoding='utf8'))
        if q['errors'] or q['frames']!=r['timeline']['frames']:
            raise ValueError(f'{code}: invalid frame report')
        flags=q['review']
        frames=set(q['samples'])|set(r['timeline']['samples'])
        frames.update(row[0] for row in flags if isinstance(row[0],int))
        for f in sorted(frames):
            file=folder.parent.parent/'work/full'/f'f{f:04d}.jpg'
            digest=hashlib.sha256(file.read_bytes()).hexdigest()
            seen.setdefault(digest,[]).append([code,f])
        locales[code]=dict(plan=folder.name,frames=q['frames'],review=flags,
                           timing=r['continuity']['warnings'],verified=q['verified'])
    return dict(locales=locales,images=list(seen.values()),artReview='pending')

def report(project,stages,slug):
    result=sample_map(stages)
    dest=project/'work/multi'/('review-'+slug+'-'+pair_key(stages)+'.json')
    dest.write_text(json.dumps(result,ensure_ascii=False,indent=1),encoding='utf8')
    return dest,result

def summary(stages,shot=None):
    codes=list(stages)
    plans=[item[2]['timeline'] for item in stages.values()]
    groups=list(zip(*(p['shots'] for p in plans),strict=True))
    selected=[g for g in groups if shot is None or g[0]['id']==shot]
    if not selected:raise ValueError('Unknown shot '+str(shot))
    if shot is None:
        print(len(groups),'shots | frames / speech [start,end) |',' '.join(codes))
    shown=0
    for group in selected:
        first=group[0]
        if shot is not None:
            print('#'+str(shot),first['mode'],first['speaker'],'lip' if first['lip'] else 'offscreen')
            # Notes preserve authored cues. Only include additional inferred direction.
            notes=first['notes']
            for k,v in notes.items():print(k,' / '.join(v))
            for k,tag in [('motion','aksi'),('expression','ekspresi'),('camera','kamera')]:
                v=first['direction'].get(k)
                if v and v!=notes.get(tag):print(k,'+'.join(v))
        spans=[]
        for code,s in zip(codes,group):
            speech=s.get('speech')
            span=f"{s['start']}-{s['end']}/"+('-' if not speech else f"{speech[0]}-{speech[1]}")
            spans.append(span)
            if shot is not None:print(code,span,s['text'])
        if shot is None and len(set(spans))>1:
            if shown<8:print('#'+str(first['id']),*spans)
            shown+=1
    if shot is None:
        if shown==0:print('No shot/speech boundary differences')
        if shown>8:print(shown-8,'more changed shots; use --shot N')
    for code,(folder,_,r) in stages.items():
        warnings=r['continuity']['warnings']
        if warnings:print(code,'REVIEW',len(warnings),warnings[0],folder)

