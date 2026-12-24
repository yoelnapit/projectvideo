import {actingReview} from './acting-review.mjs'
import {validateFoleyOnly,verifyFoleySources} from './foley-only.mjs'
import {appendFileSync,readFileSync,existsSync,writeFileSync,mkdirSync,copyFileSync,statSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
const tools=path.dirname(fileURLToPath(import.meta.url))
export function spatialFilters(cue,duration){
 const [x,y,z]=cue.relative??[0,0,1]
 const range=Math.hypot(x,y,z)
 const {start=0,db=-20,pan=x/Math.max(.01,range),distance=range,room=0,sourceStart,duration:span}=cue
 if(![start,db,pan,distance,room].every(Number.isFinite)||start<0||start>=duration||Math.abs(pan)>1||distance<0||room<0||room>1||db>0)throw Error('Invalid audio cue')
 const power=10**(db/20)/Math.max(1,distance)
 const absorption=({wood:13500,stone:16500,fabric:6200,grass:9200})[cue.surface]
 const filter=absorption||distance>2?'lowpass=f='+Math.round(Math.max(2200,(absorption??18500)/(1+.11*Math.max(0,distance-2))))+',':''
 const fx=room?'aecho=1:0.95:29|53|87:'+ [.22,.14,.08].map(k=>(k*room).toFixed(4)).join('|')+',':''
 let trim='';
 if(sourceStart!=null||span!=null){
  const offset=sourceStart??0,length=span??(duration-start);
  if(![offset,length].every(Number.isFinite)||offset<0||length<=0||start+length>duration+1e-8)throw Error('Invalid source trim');
  trim='atrim=start='+offset+':duration='+length+',asetpts=PTS-STARTPTS,';
 }
 return trim+'aresample=48000,aformat=channel_layouts=mono,afade=t=in:d=0.008,'+filter+fx+
 'pan=stereo|c0='+power*Math.sqrt(1-pan)+'*c0|c1='+power*Math.sqrt(1+pan)+'*c0,adelay='+Math.round(start*48000)+'S:all=1'
}
// Compare every decoded frame at a fixed scale. Report one worst frame per shot.
export function compareFrames(current,reference,plan){
 const size=36*64
 if(current.length!==size*plan.frames||current.length!==reference.length)throw Error('Baseline duration mismatch')
 return plan.shots.flatMap(({start,end})=>{
  let max=0,worst=start
  for(let f=start;f<end;f++){
   let delta=0
   for(let j=f*size;j<(f+1)*size;j++)delta+=Math.abs(current[j]-reference[j])
   if(delta/size>max){max=delta/size;worst=f}
  }
  return max>=4?[{start,end,worst,meanDifference:+max.toFixed(2)}]:[]
 })
}
export function scanMotion(bytes,plan){
 const stride=36*64,cuts=new Set(plan.shots.map(s=>s.start)),flags=[],errors=[]
 if(bytes.length!==stride*plan.frames)throw Error('Unexpected decoded duration')
 let hold=0,exposure=0,lastLight=0
 for(let i=0;i<plan.frames;i++){
  let lo=255,hi=0,d=0,light=0
  for(let j=i*stride;j<(i+1)*stride;j++){
   const v=bytes[j]
   light+=v
   lo=Math.min(lo,v);hi=Math.max(hi,v)
   if(i)d+=Math.abs(v-bytes[j-stride])
  }
  if(hi<7||lo>249)errors.push([i,'blank'])
  const cutDelta=Math.abs(lastLight-light/stride)
  lastLight=light/stride
  if(cuts.has(i)){
   if(i>=plan.fps*.25&&plan.frames-i>=plan.fps*.25&&cutDelta>64)flags.push([i,'review exposure across cut'])
   if(i&&d/stride<.45)flags.push([i,'near-identical cut'])
   hold=0;exposure=0;continue
  }
  let crushed=0,blown=0
  for(let j=i*stride;j<(i+1)*stride;j++){
   crushed+=bytes[j]<5
   blown+=bytes[j]>250
  }
  exposure=Math.max(crushed,blown)>stride*.65?exposure+1:0
  if(exposure===Math.ceil(plan.fps*.25))flags.push([i,'check clipped exposure'])
  if(i>1&&!cuts.has(i-1)&&d>stride*10){
   let back=0
   for(let j=i*stride;j<(i+1)*stride;j++)back+=Math.abs(bytes[j]-bytes[j-2*stride])
   if(back<d*.07)flags.push([i-1,'single-frame flash'])
  }
  const delta=d/stride
  hold=delta<.065?hold+1:0
  if(hold===Math.ceil(plan.fps*.5))flags.push([i,'possible freeze'])
  if(delta>25)flags.push([i,'check sudden change'])
 }
 return {frames:plan.frames,errors,flags}
}
export function run(project,final=false){
 const root=path.resolve(project),web=path.join(root,'web'),inputs=path.join(root,'inputs'),work=path.join(root,'work')
 const bundled=path.join(tools,'../../.python/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v9.0.2.exe')
 const blender='C:/Program Files/Blender Foundation/Blender 5.1/5.1/python/bin/python.exe'
 const ff=process.env.FFMPEG||(existsSync(bundled)?bundled:'ffmpeg'),py=process.env.PYTHON||(existsSync(blender)?blender:'python')
 const stages=[],started=performance.now()
 const exec=(cmd,args,env={})=>{
  const before=performance.now()
  try{return execFileSync(cmd,args.map(String),{stdio:'inherit',env:{...process.env,...env}})}
  finally{stages.push({step:cmd===process.execPath?path.basename(args[0]):path.basename(cmd),ms:Math.round(performance.now()-before)})}
 }
 const json=p=>JSON.parse(readFileSync(p,'utf8'))
 const mode=process.env.PROJECTVIDEO_BLENDER
 if(mode&&!['eevee','cycles','scene'].includes(mode))throw Error('Unsupported Blender mode')
 const movie=(final?'master':'draft')+(mode?'-'+mode:'')
 const out=path.join(root,'out'),frames=path.join(work,'studio-'+movie)
 mkdirSync(out,{recursive:true});mkdirSync(frames,{recursive:true})
 if(['story.json','scene.json'].some(file=>existsSync(path.join(inputs,file))))exec(process.execPath,[path.join(tools,'compile-scene.mjs'),root])
 const t=json(path.join(web,'timeline.json'))
 if(t.audioMode!=null&&!['narrated','foley-only'].includes(t.audioMode))throw Error('Unknown audioMode '+t.audioMode)
 const duration=t.frames/t.fps,voice=t.narration,foley=t.audioMode==='foley-only'
 const input=file=>{
  if(!/^[^\\/:]+\.(wav|mp3|flac|m4a)$/i.test(file))throw Error('Expected local audio filename')
  const p=path.join(inputs,file)
  if(!existsSync(p))throw Error('Missing audio '+file)
  return p
 }
 if(final&&!voice&&!foley)throw Error('Final needs narration or audioMode: foley-only. Use draft for a silent review.')
 const required=foley?verifyFoleySources(ff,input,validateFoleyOnly(t)):[]
 const stepLog=path.join(work,'steps.json')
 const previousSteps=existsSync(stepLog)?statSync(stepLog,{bigint:true}).mtimeNs:null
 const sound=[...(t.soundCues??[])]
 if(voice)input(voice)
 for(const c of sound){input(c.file);spatialFilters(c,duration)}
 exec(process.execPath,[path.join(tools,'render.mjs'),web,frames,'0-'+(t.frames-1),...(final?[]:['--draft'])],{VIDEOAI_AUDIT:'0',VIDEOAI_CHECK:'1',VIDEOAI_RESUME:'1'})
 if(existsSync(stepLog)&&existsSync(path.join(inputs,'sound.json'))&&
    (!foley||statSync(stepLog,{bigint:true}).mtimeNs!==previousSteps)){
  const {events,used}=json(stepLog)
  if(used.length)sound.push({steps:true})
  if(events.length>used.length)console.warn((events.length-used.length)+' steps have no matching recording')
 }
 const track=path.join(work,'mix-'+movie+'.wav')
 const mix=!!voice||sound.length>0
 if(mix){
  const args=[],parts=[]
  if(voice){args.push('-i',input(voice));parts.push('[0:a]aresample=48000,aformat=channel_layouts=stereo[m0]')}
  for(const c of sound){
   const i=parts.length
   args.push('-i',c.steps?path.join(work,'steps.wav'):input(c.file))
   parts.push('['+i+':a]'+(c.steps?'aresample=48000,aformat=channel_layouts=stereo':spatialFilters(c,duration))+'[m'+i+']')
  }
  const filter=parts.join(';')+';'+parts.map((_,i)=>'[m'+i+']').join('')+'amix=inputs='+parts.length+':normalize=0,alimiter=limit=0.92:level=0:latency=1,apad,atrim=duration='+duration+',afade=t=out:st='+Math.max(0,duration-.025)+':d=0.025[mix]'
  exec(ff,['-y','-v','error',...args,'-filter_complex',filter,'-map','[mix]','-ar','48000',track])
 }
 const preview=path.join(work,movie+'-candidate.mp4')
 exec(ff,['-y','-v','error','-framerate',t.fps,'-i',path.join(frames,mode?'f%04d.jpg.png':'f%04d.jpg'),...(mix?['-i',track,'-c:a','aac','-b:a','192k']:['-an']),'-t',duration,'-c:v','libx264','-pix_fmt','yuv420p','-preset','veryfast','-crf',15,'-movflags','+faststart',preview])
 const bytes=execFileSync(ff,['-v','error','-i',preview,'-vf','scale=36:64,format=gray','-f','rawvideo','pipe:1'],{maxBuffer:(t.frames+4)*2304})
 const report=scanMotion(bytes,t)
 const reference=path.join(root,'inputs','baseline-'+movie+'.mp4')
 if(existsSync(reference)){
  const old=execFileSync(ff,['-v','error','-i',reference,'-vf','scale=36:64,format=gray','-f','rawvideo','pipe:1'],{maxBuffer:(t.frames+4)*2304})
  report.differences=compareFrames(bytes,old,t)
  for(const d of report.differences)report.flags.push([d.worst,'compare approved baseline'])
 }
 writeFileSync(path.join(work,'acting-'+movie+'.html'),actingReview(t,report,movie,!!mode))
 writeFileSync(path.join(work,'qa-'+movie+'.json'),JSON.stringify(report))
 if(report.errors.length)throw Error('Blank frames, inspect QA report')
 const verify=path.join(tools,'../../skills/projectvideo/scripts/verify_export.py')
 const verifyOptions=['--master',track,'--ffmpeg',ff,'--width',final?1080:540,'--height',final?1920:960,'--fps',t.fps]
 if(voice)exec(py,[verify,preview,input(voice),...verifyOptions])
 if(foley){
  const receipt=path.join(work,'foley-'+movie+'.json')
  writeFileSync(receipt,JSON.stringify({audioMode:'foley-only',frames:t.frames,fps:t.fps,required,
   cues:t.soundCues,includesNativeSteps:sound.some(c=>c.steps)},null,2))
  exec(py,[verify,preview,'--audio-mode','foley-only','--frames',t.frames,'--foley-receipt',receipt,...verifyOptions])
 }
 writeFileSync(path.join(work,'profile-'+movie+'.json'),JSON.stringify({stages,totalMs:Math.round(performance.now()-started),controllerPeakKB:process.resourceUsage().maxRSS,frames:t.frames}))
 const dest=path.join(out,'studio-'+movie+'.mp4')
 copyFileSync(preview,dest)
 const db=path.join(tools,'../../.cache/production')
 mkdirSync(db,{recursive:true})
 appendFileSync(path.join(db,'exports.jsonl'),JSON.stringify({project:path.basename(root),date:new Date(),movie,frames:t.frames,cast:t.cast,set:t.set??'meadow',motions:Object.values(t.captures??{}).map(c=>c.library).filter(Boolean),review:report.flags.slice(0,8),elapsedMs:Math.round(performance.now()-started)})+'\n')
 console.log(JSON.stringify({dest,frames:t.frames,review:report.flags.slice(0,8),audio:mix,audioMode:t.audioMode??(voice?'narrated':'draft')}))
}
if(process.argv[1]===fileURLToPath(import.meta.url))run(process.argv[2],process.argv.includes('--final'))
