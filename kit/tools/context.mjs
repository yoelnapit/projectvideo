import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root=fileURLToPath(new URL('../../',import.meta.url));
const read=file=>readFileSync(file,'utf8').replaceAll('\r','');
const topics=new Map();
function index(file,keys){
  let blocks;
  keys.forEach((key,i)=>topics.set(key,()=>{
    if(!blocks){
      const doc=read(path.join(root,'skills/projectvideo/references',file+'.md'));
      blocks=doc.split(/(?=^## )/m).slice(1);
      if(blocks.length!==keys.length)throw Error('Update topic index for '+file);
    }
    return blocks[i].trim();
  }));
}
const args=process.argv.slice(2);
const brief=args.at(-1)==='--brief';
if(brief)args.pop();
if(brief){
  const limit=Number(process.env.PROJECTVIDEO_BRIEF_CHARS??2200)
  if(!Number.isInteger(limit)||limit<300)throw Error('Invalid brief character limit')
  let left=limit
  const output=console.log
  console.log=(...items)=>{
    if(left<=0)return
    const line=items.join(' ')
    if(line.length>=left){output(line.slice(0,Math.max(0,left-2))+'…');left=0}
    else{output(line);left-=line.length+1}
  }
}
if(brief&&(args[0]!=='--project'||!args.includes('--shot')))throw Error('--brief requires --project and --shot');
if(args[0]!=='--project'){
  index('production-details','timing build density export handoff actors depth'.split(' '));
  index('performance-and-staging','shots traffic camera motion drawing seating contacts diagnosis turns arms hair audit action blocking sleeves face hands eyes grip rotation walking'.split(' '));
  index('cinema',['acting3d','speech3d','props3d','cinema']);
  index('story',['movement','story','sets','revision','studio','phone']);
  index('v3',['intake','delivery']);
  index('hybrid',['hybrid','room']);
  index('film-direction',['director','palette','scenery']);
  index('film-light',['lighting','continuity','raytrace']);
}
if(!args.length)console.log('Topics: '+[...topics.keys()].join(' ')+'\nProject: context.mjs --project <slug> [web-folder] [--shot N [--brief]]');
else if(args[0]==='--project'){
  const flag=args.indexOf('--shot');
  const [,slug,variant='web']=flag<0?args:args.slice(0,flag);
  const shot=flag<0?null:Number(args[flag+1]);
  if(flag>=0&&(flag+2!==args.length||!Number.isSafeInteger(shot)||shot<1)||
     (flag<0?args.length:flag)>3)throw Error('Expected --project <slug> [web-folder] [--shot N [--brief]]');
  if(!slug||![slug,variant].every(s=>/^[\w-]+$/.test(s)))throw Error('Expected project slug and optional web folder');
  const project=path.join(root,'projects',slug);
  const list=readdirSync(project);
  const web=path.join(project,variant);
  if(!brief)console.log(slug,'| variants:',list.filter(n=>n.startsWith('web')).join(', '));
  const timelinePath=path.join(web,'timeline.json');
  const staged=existsSync(timelinePath)?read(timelinePath):null;
  let selected;
  if(shot!==null){
    const bilingual=path.join(web,'timings.json');
    if(!staged && existsSync(bilingual)){
      const data=JSON.parse(read(bilingual));
      for(const [language,plan] of Object.entries(data)){
        const index=plan.scenes.findIndex(scene=>Number(scene.id)===shot);
        if(index<0)throw Error('Unknown shot '+shot+' for '+language);
        const scene=plan.scenes[index];
        const cues=Object.entries(plan.cues??{}).filter(([,f])=>f>=scene.start && f<scene.end);
        console.log(language, '#'+shot, scene.start+'..'+(scene.end-1),scene.text??'');
        if(cues.length)console.log(cues.map(([name,f])=>name+'@'+f).join(' '));
        if(!brief)console.log(JSON.stringify(plan.scenes.slice(Math.max(0,index-1),index+2)));
      }

    } else {
      if(!staged)throw Error('Missing staged timeline');
      const {shots}=JSON.parse(staged);
      const i=shots.findIndex(s=>Number(s.id)===shot);
      if(i<0)throw Error('Unknown shot '+shot);
      selected=shots[i];
      const file=path.join(project,'work/storyboard.json')
      if(brief&&existsSync(file)&&existsSync(path.join(project,'inputs/story.json'))){
        const {board,topics}=JSON.parse(read(file))
        const b=board[i]
        if(b?.start===selected.start&&b.end===selected.end){
          console.log(b.text,b.mood,b.source,'| refs',topics.join(','))
        }
      }
      for(const s of shots.slice(Math.max(0,i-1),i+2)){
        const {id,start,end,mode,speaker,speech,lip,text,notes,direction}=s;
        if(brief){
          const label='#'+id+' '+start+'..'+(end-1)+' '+(speaker??direction?.focus??'');
          if(s!==selected){console.log(label,direction?.motion?.join('+')??'');continue;}
          const cues=[mode,lip?'lip':'',speech?'voice['+speech.join(',')+')':'',
            direction?.motion?.join('+'),direction?.camera?.join('+'),direction?.expression?.join('+')];
          console.log(label,cues.filter(Boolean).join(' '));
          if(text)console.log(text);
          for(const [k,v] of Object.entries(notes??{})){
            if(k==='ekspresi'&&JSON.stringify(v)===JSON.stringify(direction?.expression))continue;
            if(k==='kamera'&&JSON.stringify(v)===JSON.stringify(direction?.camera))continue;
            console.log(k,v.join(' / '));
          }
          continue;
        }
        console.log('#'+id,start+'..'+(end-1),JSON.stringify(s===shots[i]
          ? {mode,speaker,speech,lip,text,notes,direction}
          : {speaker,motion:direction?.motion}));
      }
      if(!brief)console.log('Inclusive frames, speech end exclusive.',list.includes('cues.md')?'See cues.md':'');
      if(!list.includes('production'))console.log('No production plan');
    }
  }
  if(list.includes('production')&&staged){
    let matched=false;
    for(const version of readdirSync(path.join(project,'production'))){
      const base=path.join(project,'production',version);
      if(!existsSync(path.join(base,'timeline.json'))||read(path.join(base,'timeline.json'))!==staged)continue;
      matched=true;
      const timeline=brief?null:JSON.parse(staged);
      const file=path.join(base,'quality-report.json');
      const q=existsSync(file)?JSON.parse(read(file)):null;
      if(brief){
        console.log(slug+'/'+variant,version,q?'last scan':'unscanned');
        if(q)for(const key of ['errors','review','timingReview']){
          const rows=q[key]??[];
          if(!rows.length)continue;
          const relevant=rows.filter(r=>!Array.isArray(r)||!Number.isInteger(r[0])||
            (r[0]>=selected.start-1&&r[0]<=selected.end));
          console.log(key,rows.length,'total',relevant.length,'near',relevant.length?JSON.stringify(relevant.slice(0,3)):'');
        }
        continue;
      }
      console.log('Matching timeline:',version,timeline.shots.length,'scenes',timeline.frames,'frames',
        q?('last scan: '+q.errors.length+' errors, '+q.review.length+' flags, '+(q.verified?.filename||'unverified')):'unscanned');
      if(shot!==null&&q){
        for(const key of ['errors','review','timingReview']){
          const items=q[key]??[];
          if(items.length)console.log(key,items.length,JSON.stringify(items.slice(0,3)),file);
        }
      }
    }
    if(!matched)console.log('No matching plan');
  }
  if(shot===null){
    console.log('Notes:',list.filter(n=>/\.(md|json)$/.test(n)).join(', ')||'none');
    if(!existsSync(web))throw Error('Select an existing web folder');
    const shared=new Set(readdirSync(path.join(root,'kit/engine')));
    const files=readdirSync(web).filter(n=>!shared.has(n)&&/\.(m?js|json)$/.test(n)&&n!=='blocking-clearance.mjs');
    for(const file of files){
      const src=read(path.join(web,file));
      if(file==='videoai.json'){console.log(file,JSON.stringify(JSON.parse(src)));continue;}
      const names=[];
      src.split('\n').forEach((s,i)=>{
        const m=s.match(/^(?:export )?(?:async )?function (\w+)|^window\.(\w+)\s*=/);
        if(m)names.push((m[1]||m[2])+':'+(i+1));
      });
      console.log(file,src.length+' chars',names.slice(0,32).join(' '),names.length>32?'…':'');
    }
  }
} else {
  for(const name of new Set(args)){
    if(!topics.has(name))throw Error('Unknown topic '+name);
    console.log(topics.get(name)());
  }
}


