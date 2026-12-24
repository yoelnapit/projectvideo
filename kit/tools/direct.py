"""Compile an Indonesian production script to versioned, project-local cues."""
import argparse, difflib, hashlib, json, math, re, subprocess, tempfile
from pathlib import Path

TAGS = 'visual aksi ekspresi aksen kamera sfx musik jeda'.split()+['teks layar']
def norm(text):
    return ' '.join(text.split())

def parse(text):
    meta,sections,shots={}, {}, []
    section=None
    ending=[]
    pending=''
    for no,raw in enumerate(text.splitlines(),1):
        line=raw.strip()
        if not line: continue
        if section=='ENDING':
            ending.append(line)
            continue
        if pending:
            line=pending+' '+line
            pending=''
        if line.startswith('(') and not line.endswith(')'):
            pending=line
            continue
        if re.match(r'^ENDING\s*:',line,re.I):
            section='ENDING'
            ending.append(line.split(':',1)[1].strip())
            continue
        if line.startswith('['):
            m=re.fullmatch(r'\[(\d+)\]\s+(.+)',line)
            if not m or int(m[1])!=len(shots)+1: raise ValueError(f'Urutan adegan salah di baris {no}')
            label=norm(m[2]).upper()
            mode='dialog'
            if label in ('NARATOR','NONVERBAL'): mode=label.lower()
            elif re.match(r'^(MONOLOG|BATIN)\b',label):
                parts=re.split(r'\s*[-–—]\s*',label,maxsplit=1)
                if len(parts)!=2 or not parts[1]: raise ValueError(f'Nama pembicara kosong di {no}')
                mode,label=parts[0].lower(),parts[1]
            if ':' in label: raise ValueError(f'Pisahkan label dan ucapan di {no}')
            shots.append(dict(id=int(m[1]),mode=mode,speaker=label,lip=mode in ('dialog','monolog'),text='',notes={}))
            section='NASKAH'
        elif not shots:
            if line.upper().rstrip(':') in ('KARAKTER','LOKASI','PROPERTI','NASKAH'):
                section=line.upper().rstrip(':')
                sections.setdefault(section,[])
            elif section and section!='NASKAH': sections[section].append(line)
            elif ':' in line and section!='NASKAH':
                key,val=line.split(':',1)
                meta[key.strip().upper()]=val.strip()
            else: raise ValueError(f'Metadata atau penanda adegan tidak valid di {no}')
        elif line.startswith('('):
            tag,sep,body=line[1:-1].partition(':')
            tag=tag.strip().lower()
            if tag not in TAGS or not sep or not body.strip(): raise ValueError(f'Arahan tidak valid di {no}')
            shots[-1]['notes'].setdefault(tag,[]).append(body.strip())
        else:
            s=shots[-1]
            if re.match(r'^(visual|aksi|ekspresi|kamera|sfx|musik|teks layar|jeda)\s*:',line,re.I):
                raise ValueError(f'Arahan tanpa tanda kurung di {no}')
            s['text']=norm(s['text']+' '+line)
    if pending or not shots: raise ValueError('Naskah kosong atau arahan belum ditutup')
    for s in shots:
        if bool(s['text'])==(s['mode']=='nonverbal'): raise ValueError(f"Periksa ucapan adegan {s['id']}")
    return meta,sections,shots,ending

def tokens(text):
    return re.findall(r'\w+',text.casefold())

def plan(text,frames,words=None,voice=None,estimate=False,style='mint'):
    meta,info,shots,ending=parse(text)
    if frames<len(shots): raise ValueError('Durasi tidak mencukupi')
    spoken=norm(' '.join(s['text'] for s in shots))
    if voice is not None and spoken!=norm(voice):
        raise ValueError('Teks voiceover berbeda: '+' '.join(x for x in difflib.ndiff(spoken.split(),voice.split()) if x[:1] in '+-')[:220])
    warnings=[]
    cast={norm(x.lstrip('- ').split(':')[0]).upper() for x in info.get('KARAKTER',[]) if ':' in x}
    transcript=[]
    if words is not None:
        last=0
        for w in words:
            if isinstance(w,list) and len(w)==3:
                w=dict(s=w[0],e=w[1],w=w[2])
            if not isinstance(w,dict) or not {'w','s','e'}<=w.keys():
                raise ValueError('Format timestamp tidak valid')
            a,b=float(w['s']),float(w['e'])
            if not (0<=a<b<=frames/30+.04 and a>=last): raise ValueError('Timestamp tidak urut atau di luar audio')
            last=a
            for word in tokens(w['w']): transcript.append((word,a,b))
        actual=[w[0] for w in transcript]
        expected=tokens(spoken)
        if actual!=expected:
            diff=difflib.SequenceMatcher(None,expected,actual,autojunk=False)
            errors=[(i,expected[i:j],actual[k:l]) for op,i,j,k,l in diff.get_opcodes() if op!='equal']
            raise ValueError('Transkrip berbeda (indeks, naskah, rekaman): '+str(errors[:4])[:360])
    if spoken and (not transcript or estimate): warnings.append('Perkiraan waktu. Periksa take sebelum mengunci aksi atau lip sync.')
    weights=[max(1,len(s['text'].split())) for s in shots]
    boundaries={0:0,len(shots):frames}
    pos=0
    for i,s in enumerate(shots):
        count=len(tokens(s['text']))
        if s['text'] and not count: raise ValueError('Ucapan tanpa kata')
        if s['mode'] in ('dialog','batin','monolog') and cast and s['speaker'] not in cast:
            raise ValueError('Pembicara tidak terdaftar: '+s['speaker'])
        if transcript and count:
            span=transcript[pos:pos+count]
            s['speech']=[math.floor(span[0][1]*30),min(frames,math.ceil(span[-1][2]*30))]
            s['words']=[[w[1],w[2],w[0]] for w in span]
            if i: boundaries[i]=math.floor(span[0][1]*30)
            if i+1<len(shots) and not shots[i+1]['text']: boundaries[i+1]=math.ceil(span[-1][2]*30)
            pos+=count
        n=s['notes']
        action=' '.join(n.get('aksi',[])) or s['text']
        matches=[key for pat,key in [('berjalan|melangkah','walk'),('berlari','run'),('duduk','sit'),('menoleh|berbalik','turn'),('mengambil|mengangkat','pick'),('menyerahkan|memberikan','pass'),('menerima','receive'),('meletakkan|menaruh','place'),('mengetik','type'),('ponsel','phone'),('tertawa|tersenyum','joy'),('menangis|sedih','sad'),('terkejut|kaget','surprise')] if re.search(pat,action,re.I)]
        s['direction']=dict(motion=matches or ['talk' if s['lip'] else 'observe'],
            camera=n.get('kamera') or ['detail' if 'pass' in matches or 'pick' in matches else 'medium' if i else 'wide'],
            expression=n.get('ekspresi') or [next((x for x in matches if x in ('joy','sad','surprise')),'neutral')],
            music=n.get('musik',[]),effects=n.get('sfx',[]))
    keys=sorted(boundaries)
    for a,b in zip(keys,keys[1:]):
        duration=boundaries[b]-boundaries[a]
        if duration<b-a: raise ValueError('Jeda tidak cukup untuk adegan '+str(a+1))
        for j in range(a+1,b):
            boundaries[j]=boundaries[a]+j-a+round((duration-b+a)*sum(weights[a:j])/sum(weights[a:b]))
    samples=set()
    for i,s in enumerate(shots):
        a,b=boundaries[i],boundaries[i+1]
        s.update(start=a,end=b)
        samples.update([a,(a+b-1)//2,b-1])
        if 'speech' in s and s['speech'][1]>b+1: warnings.append(f"Periksa tumpang tindih ucapan {i+1}")
    return {'characters':{'cast':info.get('KARAKTER',[]),'voices':sorted({s['speaker'] for s in shots if s['text']})},
        'environment':{'locations':info.get('LOKASI',[]),'props':info.get('PROPERTI',[]),'style':style},
        'timeline':{'fps':30,'frames':frames,'shots':shots,'samples':sorted(samples)},
        'continuity':{'meta':meta,'ending':ending,'warnings':warnings,'review':'pending'},'spoken':spoken}

def main():
    p=argparse.ArgumentParser()
    p.add_argument('project',type=Path)
    p.add_argument('--script',default='inputs/script.txt')
    p.add_argument('--audio')
    p.add_argument('--frames',type=int)
    p.add_argument('--words')
    p.add_argument('--voice-text')
    p.add_argument('--ffmpeg',default='ffmpeg')
    p.add_argument('--style',choices=['mint','honey','indigo'],default='mint')
    p.add_argument('--estimate',action='store_true')
    p.add_argument('--stage',action='store_true',help='Copy plan to a prepared web folder without overwriting edits')
    p.add_argument('--output',type=Path)
    a=p.parse_args()
    def read(name): return (a.project/name).read_text(encoding='utf-8-sig')
    frames=a.frames
    if a.audio:
        raw=subprocess.check_output([a.ffmpeg,'-v','error','-i',str(a.project/a.audio),'-vn','-ac','1','-ar','48000','-f','s16le','-'])
        measured=round(len(raw)/3200)
        if frames is not None and measured!=frames: p.error('Durasi berbeda dari rekaman')
        frames=measured
    if not frames: p.error('Gunakan --audio atau --frames')
    result=plan(read(a.script),frames,json.loads(read(a.words)) if a.words else None,read(a.voice_text) if a.voice_text else None,a.estimate,a.style)
    if a.audio: result['continuity']['audio']=a.audio
    hashes={name:hashlib.sha256((a.project/name).read_bytes()).hexdigest() for name in [a.script,a.audio,a.words,a.voice_text] if name}
    result['continuity']['sources']=hashes
    digest=hashlib.sha256(json.dumps(result,sort_keys=True).encode()).hexdigest()[:16]
    base=a.output or a.project/'production'
    out=base/digest
    base.mkdir(parents=True,exist_ok=True)
    if not out.exists():
        with tempfile.TemporaryDirectory(dir=base) as tmp:
            folder=Path(tmp)/'plan'
            folder.mkdir()
            for name,obj in result.items():
                if name!='spoken': (folder/(name+'.json')).write_text(json.dumps(obj,ensure_ascii=False,indent=2),encoding='utf8')
            (folder/'voiceover.txt').write_text(result['spoken'],encoding='utf8')
            folder.rename(out)
    if a.stage:
        web=a.project/'web'
        if not (web/'videoai.json').exists(): p.error('Prepare web first')
        files=['timeline.json','environment.json','characters.json']
        for name in files:
            if (web/name).exists() and (web/name).read_bytes()!=(out/name).read_bytes():
                p.error('Review local changes before merging '+name)
        for name in files:
            if not (web/name).exists():
                with (web/name).open('xb') as dest: dest.write((out/name).read_bytes())
    print(out,len(result['timeline']['shots']),'scenes',frames,'frames',result['continuity']['warnings'])
if __name__=='__main__':
    main()

