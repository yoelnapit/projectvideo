import {createHash} from 'node:crypto'
import {importBVH} from './import-bvh.mjs'
import {readStory} from './story-film.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {validatePerformance} from '../engine/gesture.js'

export function describeCast(web,files){
 return files.map((file,i)=>{
  const b=fs.readFileSync(path.join(web,file))
  const g=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)))
  const joints=g.skins?.[0]?.joints?.map(j=>g.nodes[j].name)??[]
  const morphs=[...new Set(g.meshes.flatMap(m=>m.extras?.targetNames??[]))]
  return {file,name:path.parse(file).name+'-'+i,joints:joints.length,morphs,human:joints.includes('hips')&&joints.includes('handL'),digitBones:joints.includes('ThumbL')}
 })
}
// Consume aligned phone boundaries; no transcription or network calls.
// Supports IPA vowel symbols, Indonesian orthography and ARPAbet stress marks.
export function mouthClass(phone){
 const text=String(phone).replace(/[012]/g,'').toLowerCase()
 for(const [shape,phones] of Object.entries({
  rest:['sil','sp','pau','rest'],m:['m','b','p'],f:['f','v'],s:['s','z','sh','ch','j','t','d','k','g','n','ng','r','l','h','y','w','th','dh','zh','jh','tʃ','dʒ','ŋ','ɲ','sy','ny','c','ʃ'],
  a:['a','aa','ah','ae','aw','ay','ɑ','æ','ʌ'],e:['e','eh','ey','er','ə','ɛ','ɜ'],i:['i','iy','ih','ɪ'],o:['o','ow','oy','ao','ɔ'],u:['u','uh','uw','ʊ']
 }))if(phones.includes(text))return shape
 throw Error('Unmapped speech phone '+phone)
}
export function compile(base,recipe,registry){
 const {beats:raw,takes={},...settings}=recipe
 // Named action fragments are expanded once. Overrides are local to one beat.
 const beats=Array.isArray(raw)?raw.map(b=>({...b,actions:b.actions?.map(action=>{
  const {take,...override}=action
  if(take==null)return action
  if(!Object.hasOwn(takes,take)||typeof takes[take]!=='object'||!takes[take])throw Error('Unknown action take '+take)
  return {...structuredClone(takes[take]),...override}
 })})):raw
 if(!Array.isArray(beats)||!beats.length)throw Error('Expected non-empty beats')
 const timeline={fps:base.fps,seed:base.seed,design:base.design,mood:"golden",gravity:9.81,...settings,cast:base.cast,style:base.style,shots:[],acting:{},props:[],speech:{},walks:{},jumps:{},reactions:{}}
 // An opted-in project cannot silently lose its audit during recompilation.
 if(base.sceneContractRequired===true)timeline.sceneContractRequired=true
 const fps=timeline.fps
 let frame=0
 const resolve=x=>{
  let key=Number.isInteger(x)?registry[x]?.name:x
  if(typeof x==='string'&&!registry.some(o=>o.name===key)){
   const matches=registry.filter(o=>o.human&&o.name.replace(/(?:-V[0-9.]+)?-\d+$/i,'').toLowerCase()===x.toLowerCase())
   if(matches.length===1)key=matches[0].name
  }
  if(!registry.some(o=>o.name===key&&o.human))throw Error('Unknown human '+String(x))
  return key
 }
 for(const field of ['personality','captures']){
  if(!timeline[field])continue
  const resolved={}
  for(const [key,value] of Object.entries(timeline[field])){
   const name=resolve(/^\d+$/.test(key)?Number(key):key)
   if(Object.hasOwn(resolved,name))throw Error('Duplicate '+field+' for '+name)
   resolved[name]=value
  }
  timeline[field]=resolved
 }
 if(base.personality||timeline.personality){
  timeline.personality=Object.fromEntries(registry.filter(o=>o.human).map(({name})=>[name,{...base.personality?.[name],...timeline.personality?.[name]}]))
 }
 for(const [i,b] of beats.entries()){
  const start=frame,end=start+Math.round(b.seconds*fps)
  if(!Number.isInteger(end)||end<=start)throw Error('Invalid duration beat '+i)
  const lead=b.actions?.find(a=>a.emotion)
  const reaction=['surprised','worried','sad','tired','amused','angry'].includes(lead?.emotion)
  const direction={intent:i?'dialogue':'establish',
   ...(reaction&&i?{intent:'reaction',focus:lead.actor,grade:['amused','surprised'].includes(lead.emotion)?'warm':'cool'}:{}),...b.camera}
  if(direction.intent==='reaction'&&lead&&reaction){
   const quiet=['sad','worried','tired'].includes(lead.emotion)
   const speed=Math.min(1,b.seconds/2)
   direction.fov??=quiet?23:27
   direction.arc??=quiet?0:2*speed
   direction.dolly??=(quiet?.052:.085)*speed
   direction.autoRepair??=b.camera?.arc==null&&b.camera?.dolly==null
  }
  if(direction.focus!=null)direction.focus=resolve(direction.focus)
  timeline.shots.push({id:i+1,start,end,mode:base.style,direction})
  for(const action of b.actions??[]){
   const {actor,at=0,duration,walk,jump,reaction,speech,prop,...cue}=action
   const name=resolve(actor)
   const first=start+Math.round(at*fps),last=duration==null?end:first+Math.round(duration*fps)
   if(!(first>=start&&last<=end&&last>first))throw Error('Action exceeds beat '+i)
   if(walk){
    if(timeline.walks[name])throw Error('One uninterrupted walk per actor')
    timeline.walks[name]={...walk,startFrame:first,frames:last-first}
   }
   if(jump)(timeline.jumps[name]??=[]).push({...jump,takeoff:first})
   if(reaction)(timeline.reactions[name]??=[]).push({...reaction,start:first})
   if(prop)timeline.props.push({...prop,actor:name,start:first,end:last})
   if(speech){
    const track=timeline.speech[name]??=[]
    for(const [from,to,phone] of speech){
     const sound=mouthClass(phone)
     const a=first+Math.round(from*fps),b=first+Math.round(to*fps)
     if(a===b&&from>=0&&to>from)continue
     if(!(a>=first&&a>=(track.at(-1)?.end??0)&&b>a&&b<=last)||!['a','i','u','e','o','s','f','m','rest'].includes(sound))throw Error('Invalid mouth timing')
     track.push({start:a,end:b,sound})
    }
   }
   if(cue.lookAtActor!=null){
    cue.lookAtActor=resolve(cue.lookAtActor)
    if(cue.lookAtActor===name||cue.lookAt)throw Error('Conflicting eyeline for '+name)
   }
   if(Object.keys(cue).length)(timeline.acting[name]??=[]).push({...cue,start:first,end:last})
  }
  frame=end
 }
 // A carried object persists across adjoining shots, including changes of framing.
 const merged=[]
 for(const p of timeline.props){
  const prev=merged.find(q=>q.end===p.start&&q.actor===p.actor&&q.kind===p.kind&&q.side===p.side&&!p.position&&!q.position)
  if(prev){
   for(const key of ['diameter','mass']){
    if(prev[key]!=null&&p[key]!=null&&prev[key]!==p[key])throw Error('Conflicting carried prop '+key+' across cut')
    prev[key]??=p[key]
   }
   prev.end=p.end
  }
  else merged.push(p)
 }
 for(const p of merged){
  const overlap=(start,end)=>p.start<end&&p.end>start
  const needsBoth=['wheel','chair'].includes(p.kind)
  for(const c of timeline.acting[p.actor]??[]){
   if(overlap(c.start,c.end)&&(needsBoth?(c.L||c.R):c[p.side??'R']))throw Error('Conflicting prop and gesture for '+p.actor)
  }
  const walk=timeline.walks[p.actor]
  if(walk&&['door','chair','wheel'].includes(p.kind)&&overlap(walk.startFrame,walk.startFrame+walk.frames))throw Error('Finish walking before using fixed furniture')
  if(timeline.reactions[p.actor]?.some(r=>overlap(r.start,r.start+Math.ceil(fps*(r.kind==='fall'?2.5+(r.hold??.45):1.63)))))throw Error('Clear props before reaction')
 }
 timeline.props=merged
 for(const [name,w] of Object.entries(timeline.walks)){
  if(w.slope&&(timeline.jumps[name]?.length||timeline.reactions[name]?.length||timeline.props.some(p=>p.actor===name&&['chair','wheel','door'].includes(p.kind))))throw Error('Separate ramp from fixed props or jumps and falls')
 }
 timeline.frames=frame
 validatePerformance(timeline,registry.filter(x=>x.human).map(x=>x.name))
 return timeline
}
export function cachedMotion(root,file){
 if(!/^[a-z0-9_-]+\.(json|bvh)$/i.test(file))throw Error('Expected BVH or JSON filename in inputs/')
 const data=fs.readFileSync(path.join(root,'inputs',file),'utf8')
 if(/\.json$/i.test(file))return JSON.parse(data)
 const dir=path.join(root,'work','motion')
 const hash=createHash('sha256').update(fs.readFileSync(new URL('./import-bvh.mjs',import.meta.url))).update(data).digest('hex')
 const dest=path.join(dir,hash+'.json')
 if(fs.existsSync(dest))return JSON.parse(fs.readFileSync(dest,'utf8'))
 const clip=importBVH(data)
 fs.mkdirSync(dir,{recursive:true})
 fs.writeFileSync(dest,JSON.stringify(clip))
 return clip
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const root=path.resolve(process.argv[2]),web=path.join(root,'web')
 const json=f=>JSON.parse(fs.readFileSync(f,'utf8'))
 const dest=path.join(web,'timeline.json'),base=json(dest)
 const original=path.join(root,'work/timeline-before-compile.json')
 const story=fs.existsSync(path.join(root,'inputs/story.json'))
 if(story&&fs.existsSync(path.join(root,'inputs/scene.json')))throw Error('Choose one source: story.json or scene.json')
 const cache=path.join(root,'work/compile-cache.json')
 const digest=data=>createHash('sha256').update(data).digest('hex')
 const inputs=path.join(root,'inputs')
 const sources=[...fs.readdirSync(inputs,{withFileTypes:true}).filter(f=>f.isFile()&&!['grades.json','shot-grades.json'].includes(f.name)).map(f=>path.join(inputs,f.name)),...base.cast.map(file=>path.join(web,file)),...['./compile-scene.mjs','./story-film.mjs','./import-bvh.mjs','../engine/gesture.js','../motion/index.json'].map(p=>fileURLToPath(new URL(p,import.meta.url)))]
 for(const key of ['walk','jog','lift','sit'])sources.push(fileURLToPath(new URL('../motion/'+key+'.json',import.meta.url)))
 const key=digest(JSON.stringify([process.env.FFMPEG,sources.sort().map(p=>[p,digest(fs.readFileSync(p))])]))
 const outputs=[dest,original,path.join(root,'work/cast.json'),...(story?['storyboard','continuity'].map(k=>path.join(root,'work',k+'.json')):[])]
 const receipt=()=>digest(JSON.stringify([key,outputs.map(p=>digest(fs.readFileSync(p)))]))
 if(fs.existsSync(cache)&&outputs.every(p=>fs.existsSync(p))&&fs.readFileSync(cache,'utf8')===receipt()){
  console.log('Reused verified compilation');process.exit(0)
 }
 const registry=describeCast(web,base.cast)
 const plan=compile({...base,personality:fs.existsSync(original)?json(original).personality:base.personality},story?readStory(root,base.fps):json(path.join(root,'inputs/scene.json')),registry)
 for(const [name,w] of Object.entries(plan.walks)){
  if(plan.motionBank===false||w.mocap===false||w.slope||w.rise||plan.captures?.[name])continue
  ;(plan.captures??={})[name]={library:w.jog?'jog':'walk',start:w.startFrame,gain:.19,span:w.frames}
 }
 for(const [name,spec] of Object.entries(plan.captures??{})){
  if(!registry.some(r=>r.human&&r.name===name))throw Error('Unknown capture actor '+name)
  const readTake=t=>{
   if(t.library&&!['walk','jog','lift','sit'].includes(t.library))throw Error('Unknown library take')
   const {samples,hz,body}=t.library?json(new URL('../motion/'+t.library+'.json',import.meta.url)):cachedMotion(root,t.file)
   if(!Number.isInteger(t.start??0)||!Number.isFinite(t.gain??1)||(t.gain??1)<0||(t.gain??1)>1)throw Error('Bad capture timing or gain')
   if(!Array.isArray(samples)||samples.length<2||!samples.every(a=>Array.isArray(a)&&a.length===8&&a.every(Number.isFinite))||!(hz>0&&Number.isFinite(hz)))throw Error('Bad motion data')
   if(body&&(!Array.isArray(body)||body.length!==samples.length||!body.every(row=>Array.isArray(row)&&row.length===19&&row.every(Number.isFinite))))throw Error('Malformed body channels')
   return {samples,hz,body,library:t.library,span:t.span,start:t.start??0,gain:t.gain??1,speed:t.speed,emotion:t.emotion}
  }
  if(spec.takes&&!spec.takes.length)throw Error('Empty motion bank')
  plan.captures[name]=spec.takes?{takes:spec.takes.map(readTake)}:readTake(spec)
 }
 const backup=path.join(root,'work/timeline-before-compile.json')
 if(!fs.existsSync(backup))fs.copyFileSync(dest,backup)
 fs.writeFileSync(path.join(root,'work/cast.json'),JSON.stringify(registry,null,2))
 const serialized=JSON.stringify(plan,null,2)
 if(fs.readFileSync(dest,'utf8')!==serialized)fs.writeFileSync(dest,serialized)
 if(story){
  const {mood,seed,set,weather,personality,dressing,cast}=plan
  fs.writeFileSync(path.join(root,'work/continuity.json'),JSON.stringify({mood,seed,set,weather,personality,dressing,cast,side:plan.shots.at(-1).direction.side},null,2))
 }
 fs.writeFileSync(cache,receipt())
 console.log(plan.frames+' frames, '+plan.shots.length+' shots: '+registry.map(r=>r.name).join(', '))
}
