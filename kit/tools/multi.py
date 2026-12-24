"""Optional multilingual production. The single-language pipeline is unchanged."""
import argparse, hashlib, json, math, re, shutil, subprocess, sys, tempfile, wave
from pathlib import Path
import numpy as np
from direct import norm, parse, plan, tokens
from produce import produce
from multi_review import compact_run,report,summary

K=Path(__file__).resolve().parent
RATE=48000
def read(p): return p.read_text(encoding='utf-8-sig')
def load(p): return json.loads(read(p))
def pack(o): return json.dumps(o,ensure_ascii=False,sort_keys=True,allow_nan=False)
def sha(data): return hashlib.sha256(data).hexdigest()
def digest(p): return sha(p.read_bytes())

def split_script(source,languages):
    if len(set(languages))!=len(languages) or len(languages)<2 or not all(re.fullmatch('[a-z]{2,3}',x) for x in languages):
        raise ValueError('Use distinct language codes, e.g. id en')
    result={x:[] for x in languages}
    scene=None
    seen=set()
    ended=False
    def finish():
        if scene and not silent and set(languages)!=seen:
            raise ValueError(f'Scene {scene}: missing {sorted(set(languages)-seen)}')
    for no,line in enumerate(source.splitlines(),1):
        s=line.strip()
        heading=re.fullmatch(r'\[(\d+)\]\s+(.+)',s)
        if heading or re.match('ENDING\\s*:',s,re.I):
            finish()
            if ended: raise ValueError(f'Unexpected heading line {no}')
            if heading:
                scene=int(heading[1])
                silent=heading[2].strip().upper()=='NONVERBAL'
                seen=set()
            else: scene=None; ended=True
        elif scene and s and not s.startswith('('):
            match=re.fullmatch(r'([a-zA-Z]{2,3})\s*:\s*(.+)',s)
            if not match: raise ValueError(f'Line {no}: use one labelled speech line per language or a parenthesized direction')
            code=match[1].lower()
            if silent or code not in result or code in seen or not tokens(match[2]):
                raise ValueError(f'Invalid or duplicate {code} in scene {scene}')
            seen.add(code)
            result[code].append(match[2])
            continue
        if scene and s.startswith('(') and not s.endswith(')'): raise ValueError(f'Keep direction on one line at {no}')
        for lines in result.values(): lines.append(line)
    finish()
    scripts={x:'\n'.join(lines) for x,lines in result.items()}
    for text in scripts.values():
        shots=parse(text)[2]
        if not any(s['text'] for s in shots): raise ValueError('No spoken scenes')
    return scripts

def decode(path,ffmpeg):
    raw=subprocess.check_output([ffmpeg,'-v','error','-i',str(path),'-vn','-ac','1','-ar',str(RATE),'-f','f32le','-'])
    y=np.frombuffer(raw,'<f4')
    if not len(y) or not np.isfinite(y).all() or np.max(np.abs(y))<.0001: raise ValueError('Empty audio: '+path.name)
    return y

def alignment(data):
    obj=data.get('alignment') or data
    chars=obj['characters']
    a=obj['character_start_times_seconds']; b=obj['character_end_times_seconds']
    if not chars or len(chars)!=len(a) or len(a)!=len(b) or any(len(c)!=1 for c in chars): raise ValueError('Invalid character alignment')
    last=0
    for x,y in zip(a,b):
        if not (math.isfinite(x) and math.isfinite(y) and last<=x<=y): raise ValueError('Invalid character times')
        last=x
    return [[a[m.start()],b[m.end()-1],m[0]] for m in re.finditer(r'\S+',''.join(chars))],obj

def estimate(text,y):
    # Quantile allocation on active audio, with a bias towards pauses at cuts.
    samples=RATE//100
    rms=np.sqrt(np.mean(np.pad(y,(0,(-len(y))%samples)).reshape(-1,samples)**2,axis=1))
    active=np.flatnonzero(rms>max(.00005,np.percentile(rms,95)*.07))
    words=text.split()
    if len(active)<len(words): raise ValueError('Speech too short for automatic timing')
    weights=np.array([max(1,len(w)**.64) for w in words])
    stops=np.r_[0,np.rint(np.cumsum(weights/weights.sum())*(len(active)-len(words))).astype(int)+np.arange(1,len(words)+1)]
    return [[active[i]/100,min(len(y)/RATE,(active[j-1]+1)/100),w] for w,i,j in zip(words,stops,stops[1:])]

def lips_from_words(words):
    chars=[];starts=[];ends=[]
    for word in words:
        if isinstance(word,dict): a,b,w=word['s'],word['e'],word['w']
        else: a,b,w=word
        for i,c in enumerate(w):
            chars.append(c);starts.append(a+(b-a)*i/len(w));ends.append(a+(b-a)*(i+1)/len(w))
    return dict(characters=chars,character_start_times_seconds=starts,character_end_times_seconds=ends)

def mix(voice,frames,stems):
    n=frames*(RATE//30)
    signal=np.zeros(n,dtype=np.float32)
    signal[:min(n,len(voice))]=voice[:n]
    for audio,gain in stems:
        length=min(n,len(audio))
        signal[:length]+=audio[:length]*gain
    return (signal*(.96/max(.96,float(np.max(np.abs(signal)))))*32767).astype('<i2')

def track(project,code,script,style,ffmpeg):
    folder=project/'inputs'
    paths=[p for p in folder.iterdir() if p.stem.lower()==f'voiceover-{code}' and p.suffix.lower() in ('.mp3','.wav')]
    if len(paths)!=1: raise ValueError(f'Expected exactly one voiceover-{code}.mp3 or .wav')
    audio=paths[0]
    y=decode(audio,ffmpeg)
    frames=math.floor(len(y)/1600+.5)
    a=folder/f'alignment-{code}.json'; w=folder/f'words-{code}.json'
    if a.exists() and w.exists(): raise ValueError(f'{code}: choose alignment or words, not both')
    spoken=norm(' '.join(s['text'] for s in parse(script)[2]))
    estimated=not (a.exists() or w.exists())
    if a.exists(): words,lips=alignment(load(a))
    else:
        words=estimate(spoken,y) if estimated else load(w)
        if not isinstance(words,list) or not words:raise ValueError('Missing word timestamps: '+code)
        lips=lips_from_words(words)
    if not words or not lips['characters'] or max(lips['character_end_times_seconds'])>len(y)/RATE+.04: raise ValueError(f'{code}: timing outside audio')
    result=plan(script,frames,words,spoken,estimated,style)
    if estimated:
        # Do not treat synthesized timestamps as a transcript.
        result['continuity']['timing']='estimated'
    else: result['continuity']['timing']='character' if a.exists() else 'word'
    stems=[]
    sources=[folder/'script.txt',audio]+[p for p in (a,w) if p.exists()]
    for kind,gain in [('music',.24),('fx',.6)]:
        stem=folder/f'{kind}-{code}.wav'
        if not stem.exists() and kind=='music':stem=folder/'music.wav'
        if stem.exists():
            sources.append(stem)
            stems.append((decode(stem,ffmpeg),gain))
    result['lips']=lips
    result['timeline']['language']=code
    result['continuity']['audio']=str(audio.resolve())
    result['continuity']['sources']={str(p.resolve()):digest(p) for p in sources}
    return result,mix(y,frames,stems)

def synchronize(tracks):
    rows=list(tracks.values())
    shots=[r[0]['timeline']['shots'] for r in rows]
    if len({len(s) for s in shots})!=1: raise ValueError('Shot count mismatch')
    cursor=0
    for group in zip(*shots):
        master=group[0]
        for s in group:
            if any(s[k]!=master[k] for k in ('id','mode','speaker','notes')): raise ValueError('Story mismatch')
        # Derive creative cues once from the master language, never translated keywords.
        span=min(s['end']-s['start'] for s in group)
        for s in group:
            s.update(direction=master['direction'],storyStart=cursor,storyFrames=span)
        cursor+=span
    for result,_ in rows: result['timeline']['storyFrames']=cursor

def frozen(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    if path.exists():
        if path.read_bytes()!=data:raise ValueError('Staged file changed: '+str(path))
    else:
        with path.open('xb') as f:f.write(data)

def prepare(project,scripts,style,ffmpeg,*,quiet=False):
    web=project/'web'
    if not (web/'videoai.json').is_file():raise ValueError('Run prepare.mjs first')
    shared={p.relative_to(web).as_posix():p for p in sorted(web.rglob('*')) if p.is_file()}
    runtime=K.parent/'engine/multilingual.js'
    reserved={'lips.json','timeline.json','characters.json','environment.json','multilingual.js'}
    if reserved.intersection(shared):raise ValueError('Use a clean shared web folder without locale files')
    shared['multilingual.js']=runtime
    sources={n:digest(p) for n,p in shared.items()}
    tracks={c:track(project,c,s,style,ffmpeg) for c,s in scripts.items()}
    synchronize(tracks)
    if len({digest(Path(r['continuity']['audio'])) for r,_ in tracks.values()})<len(tracks):
        raise ValueError('Identical recordings across languages. Check voiceovers.')
    stages={}
    for code,(result,pcm) in tracks.items():
        data={k+'.json':pack(result[k]).encode() for k in ['characters','timeline','environment','lips','continuity']}
        key=sha(pack([sources,{k:sha(v) for k,v in data.items()},sha(pcm.tobytes())]).encode())[:16]
        root=project/'work/multi'/code/key
        folder=root/'production'/key
        for name,p in shared.items():
            dst=root/'web'/name
            if not dst.exists():frozen(dst,p.read_bytes())
            if digest(dst)!=sources[name]:raise ValueError('Staged visual changed: '+name)
        for name,raw in data.items():
            frozen(folder/name,raw)
            if name!='continuity.json':frozen(root/'web'/name,raw)
        expected=set(shared)|{'characters.json','timeline.json','environment.json','lips.json'}
        actual={p.relative_to(root/'web').as_posix() for p in (root/'web').rglob('*') if p.is_file()}
        if actual!=expected:raise ValueError('Unexpected local files in '+str(root/'web'))
        frozen(folder/'voiceover.txt',result['spoken'].encode())
        import io
        buf=io.BytesIO()
        with wave.open(buf,'wb') as out:
            out.setparams((1,2,RATE,0,'NONE',''))
            out.writeframes(pcm.tobytes())
        frozen(root/'work/master.wav',buf.getvalue())
        meta=result['continuity']
        if not quiet:
            print(code,result['timeline']['frames'],'frames',meta['timing'],folder.relative_to(project),flush=True)
            if meta['warnings']:print('REVIEW',*meta['warnings'])
        stages[code]=(folder,root/'work/master.wav',result)
    return stages

def visual_hashes(web):
    return {p.relative_to(web).as_posix():digest(p) for p in web.rglob('*') if p.is_file()}

def export(project,stages,ffmpeg,slug,*,compact=False):
    if not re.fullmatch(r'[\w-]+',slug):raise ValueError('Invalid output slug')
    out=project/'out'
    out.mkdir(exist_ok=True)
    names={c:f'{slug}-{c.upper()}.mp4' for c in stages}
    for code,(folder,master,result) in stages.items():
        dest=out/names[code]
        if dest.exists():raise FileExistsError(dest)
        if result['continuity']['warnings']:
            review=folder/'timing-review.md'
            if not review.exists() or not read(review).strip():raise ValueError(f'Review timing first: {review}')
        if not (folder.parent.parent/'web/scene.mjs').exists():raise ValueError('Author shared web/scene.mjs before export')
    original=visual_hashes(project/'web')
    snapshots={c:visual_hashes(plan.parent.parent/'web') for c,(plan,_,_) in stages.items()}
    for files in snapshots.values():
        if any(files.get(n)!=h for n,h in original.items()):
            raise ValueError('Shared visuals differ. Rebuild language stages.')
    # Keep candidates private until every language has passed technical verification.
    with tempfile.TemporaryDirectory(dir=out) as tmp:
        pending=Path(tmp)
        for c,(folder,master,_) in stages.items():
            if compact:
                compact_run(c,folder,master,pending/names[c],ffmpeg)
                flags=load(folder/'quality-report.json')['review']
                if flags:print(c,'REVIEW',len(flags),flags[:3],folder)
            else:produce(folder,master,pending/names[c],ffmpeg)
        if original!=visual_hashes(project/'web'):raise ValueError('Shared web changed during export')
        for code,(folder,master,r) in stages.items():
            if snapshots[code]!=visual_hashes(folder.parent.parent/'web'):raise ValueError('Staged visuals changed: '+code)
            verified=load(folder/'quality-report.json')['verified']
            if digest(pending/names[code])!=verified['sha256'] or digest(master)!=verified['master']:
                raise ValueError('Changed candidate or master: '+code)
            for path,expected in r['continuity']['sources'].items():
                if digest(Path(path))!=expected:raise ValueError('Source changed during export: '+path)
        if compact:
            path,data=report(project,stages,slug)
            images=data['images']
            print(len(images),'unique /',sum(map(len,images)),'samples | art pending |',path.relative_to(project))
        for name in names.values():
            with (pending/name).open('rb') as source,(out/name).open('xb') as dest:
                shutil.copyfileobj(source,dest)
            if digest(pending/name)!=digest(out/name):raise ValueError('Copy verification failed: '+name)
            print('Exported',Path('out')/name if compact else out/name)

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('action',choices=['text','prepare','brief','export'])
    ap.add_argument('--shot',type=int)
    ap.add_argument('--verbose',action='store_true')
    ap.add_argument('project',type=Path)
    ap.add_argument('--languages',nargs='+',default=['id','en'])
    ap.add_argument('--ffmpeg',default='ffmpeg')
    ap.add_argument('--style',choices=['mint','indigo','honey'],default='mint')
    ap.add_argument('--name')
    a=ap.parse_args()
    if a.shot is not None and a.action!='brief':ap.error('--shot requires brief')
    p=a.project.resolve()
    source=read(p/'inputs/script.txt')
    scripts=split_script(source,[c.lower() for c in a.languages])
    if a.action=='text':
        for code,text in scripts.items():
            spoken='\n\n'.join(s['text'] for s in parse(text)[2] if s['text'])
            dest=p/'work/voice'/sha(source.encode())[:12]/f'voiceover-{code}.txt'
            frozen(dest,spoken.encode())
            print(dest)
        return
    compact=a.action=='export' and not a.verbose
    stages=prepare(p,scripts,a.style,a.ffmpeg,quiet=a.action=='brief' or compact)
    if a.action=='brief':summary(stages,a.shot)
    if compact:
        for code,(folder,_,r) in stages.items():
            print(code,r['timeline']['frames'],'frames',r['continuity']['timing'])
            if r['continuity']['warnings']:print(code,'REVIEW',*r['continuity']['warnings'])
    if a.action=='export':export(p,stages,a.ffmpeg,a.name or p.name,compact=compact)

if __name__=='__main__':
    try:main()
    except (KeyError,ValueError,OSError,TypeError,subprocess.CalledProcessError) as e:sys.exit(str(e))

