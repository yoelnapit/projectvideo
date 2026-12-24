"""Recheck input identity, audit and render all frames, then verify before publishing locally."""
import argparse,json,hashlib,subprocess,sys,tempfile,os
from pathlib import Path


tools=Path(__file__).resolve().parent
root=tools.parents[2]

def produce(plan,master,output,ffmpeg):
    project=plan.parent.parent
    web=project/'web'
    def read(name):return json.loads((plan/name).read_text(encoding='utf8'))
    meta=read('continuity.json')
    timeline=read('timeline.json')
    config=json.loads((web/'videoai.json').read_text(encoding='utf-8-sig'))
    if any(config.get(k)!=True for k in ['checkStage','checkBeforeRender']):
        raise ValueError('Require checked 3D render and pose audit')
    if output.exists(): raise FileExistsError('Choose a new output name: '+str(output))
    if any(os.getenv(k) for k in ['HASH','VIDEOAI_AUDIT'] if os.getenv(k) not in [None,'0','']):
        raise ValueError('Clear audit-only and debug modes before export')
    if not master.is_file(): raise FileNotFoundError(master)
    for file in ['characters.json','timeline.json','environment.json']:
        if (web/file).read_bytes()!=(plan/file).read_bytes(): raise ValueError('Staged plan differs: '+file)
    for name,digest in meta['sources'].items():
        if hashlib.sha256((project/name).read_bytes()).hexdigest()!=digest: raise ValueError('Source changed: '+name)
    if meta['warnings'] and (not (plan/'timing-review.md').is_file() or not (plan/'timing-review.md').read_text(encoding='utf8').strip()):
        raise ValueError('Uncertain timings. Review and record take-specific decisions in timing-review.md')
    if any(s['text'] for s in timeline['shots']) and not meta.get('audio'):
        raise ValueError('Compile spoken projects with --audio')
    target=project/'work/full'
    def run(*args):subprocess.run(args,check=True)
    run('node',tools/'render.mjs',web,target,'0-'+str(timeline['frames']-1),'1080')
    run(sys.executable,tools/'quality.py',plan,target)
    report=read('quality-report.json')
    if report['review']:
        print('Inspect flagged pictures before delivery:',report['review'][:6])
    output.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as temp:
        movie=Path(temp)/'candidate.mp4'
        run(ffmpeg,'-v','error','-framerate','30','-i',target/'f%04d.jpg','-i',master,
            '-frames:v',str(timeline['frames']),'-c:v','libx264','-crf','16','-pix_fmt','yuv420p',
            '-c:a','aac','-b:a','192k','-movflags','+faststart',movie)
        run(sys.executable,root/'skills/projectvideo/scripts/verify_export.py',movie,
            project/meta['audio'] if meta.get('audio') else master,'--master',master,'--ffmpeg',ffmpeg)
        if output.exists():raise FileExistsError(output)
        movie.rename(output)
    report['verified']=dict(filename=output.name,sha256=hashlib.sha256(output.read_bytes()).hexdigest(),
        master=hashlib.sha256(master.read_bytes()).hexdigest())
    (plan/'quality-report.json').write_text(json.dumps(report,indent=2),encoding='utf8')
    print('Technical verification passed. Artistic review pending:',output)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('plan',type=Path)
    p.add_argument('master',type=Path)
    p.add_argument('output',type=Path)
    p.add_argument('--ffmpeg',default='ffmpeg')
    a=p.parse_args()
    produce(a.plan.resolve(),a.master.resolve(),a.output.resolve(),a.ffmpeg)

