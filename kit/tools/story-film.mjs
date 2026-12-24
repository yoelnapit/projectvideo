import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

export function narrationTiming(file){
 const bundled=fileURLToPath(new URL('../../.python/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v9.0.2.exe',import.meta.url))
 const data=execFileSync(process.env.FFMPEG||(fs.existsSync(bundled)?bundled:'ffmpeg'),['-v','error','-i',file,'-vn','-ac','1','-ar','8000','-f','s16le','pipe:1'],{maxBuffer:64*1024*1024})
 const duration=data.length/16000,pauses=[]
 let quiet=null
 for(let i=0;i<data.length;i+=320){
  let energy=0
  for(let j=i;j<Math.min(i+320,data.length);j+=2)energy+=data.readInt16LE(j)**2
  const t=i/16000
  if(energy<160*220**2)quiet??=t
  else{
   if(quiet!=null&&t-quiet>=.16&&quiet>.06)pauses.push((quiet+t)/2)
   quiet=null
  }
 }
 return {duration,pauses}
}

export function storyboard(story,fps,timing){
 const {lines,duration,...settings}=story
 if(!Array.isArray(lines)||!lines.length||!lines.every(l=>typeof l.text==='string'&&l.text.trim()))throw Error('Each story line needs text')
 const total=Math.round((timing?.duration??duration)*fps),min=Math.ceil(.4*fps)
 if(!Number.isSafeInteger(total)||total<min*lines.length)throw Error('Story too short or missing duration')
 const weights=lines.map(l=>l.text.trim().split(/\s+/).length),sum=weights.reduce((a,b)=>a+b)
 const board=[],topics=new Set(['art-direction']),repairs=[]
 let start=0,words=0,side=1
 const beats=lines.map((line,i)=>{
  words+=weights[i]
  const last=i===lines.length-1
  if(last&&line.until!=null&&(!Number.isFinite(line.until)||Math.round(line.until*fps)!==total))throw Error('Final cut must match duration')
  let end=total,source='end'
  if(!last){
   const expected=total*words/sum,lo=start+min
   const next=lines.findIndex((l,j)=>j>i&&l.until!=null)
   const hi=Math.min(total-min*(lines.length-i-1),next<0?Infinity:Math.round(lines[next].until*fps)-min*(next-i))
   if(hi<lo)throw Error('Not enough time before explicit cut')
   if(line.until!=null){
    end=Math.round(line.until*fps);source='explicit'
    if(!Number.isFinite(line.until)||end<lo||end>hi)throw Error('Invalid explicit cut '+i)
   }else{
    const close=(timing?.pauses??[]).map(t=>Math.round(t*fps)).filter(f=>f>=lo&&f<=hi&&Math.abs(f-expected)<.65*fps).sort((a,b)=>Math.abs(a-expected)-Math.abs(b-expected))[0]
    end=close??Math.max(lo,Math.min(hi,Math.round(expected)))
    source=close==null?'estimated':'pause'
   }
  }
  const {actor=0,emotion,actions}=line
  const mood=emotion??(/!$/.test(line.text.trim())?'surprised':/\?$/.test(line.text.trim())?'curious':'neutral')
  const reaction=['sad','tired','worried','surprised','angry','amused'].includes(mood)
  const intent=i===0?'establish':reaction?'reaction':last?'farewell':line.reveal?'reveal':'dialogue'
  const camera={intent,side,focus:actor,cutVariation:i>0&&!line.camera?.angles,...(reaction?{grade:['amused','surprised'].includes(mood)?'warm':'cool'}:{}),...line.camera}
  if(![1,-1].includes(camera.side))throw Error('Camera side must be 1 or -1')
  if(i&&camera.side!==side&&!line.crossAxis)throw Error('Unmarked axis change at line '+i)
  side=camera.side
  const cast=actions??[{actor,emotion:mood,...line.action}]
  for(const a of cast){
   if(a.walk||a.prop||a.reaction||a.jump)topics.add('performance')
   if(a.walk&&a.walk.distance>0)topics.add('body-control')
   if(a.speech)topics.add('studio-release')
  }
  if(camera.angles&&!camera.angles.some(y=>Number.isFinite(y)&&side*Math.cos(y*Math.PI/180)>0))throw Error('No authored angle on requested side')
  if(!camera.angles)camera.angles=side===1?[-32,-18,0,16,28,42]:[148,162,180,196,212]
  if(line.camera?.arc==null&&(end-start)<fps){
   camera.arc=0;camera.dolly??=0
   repairs.push({i,change:'hold short cut'})
  }
  board.push({start,end,text:line.text,source,intent:camera.intent,actor,mood})
  const seconds=(end-start)/fps
  start=end
  return {seconds,actions:cast,camera}
 })
 return {recipe:{...settings,beats},board,topics:[...topics],repairs}
}

export function readStory(root,fps){
 const input=path.join(root,'inputs'),file=path.join(input,'story.json')
 const story=JSON.parse(fs.readFileSync(file,'utf8'))
 if(story.narration&&!/^[^\\/:]+\.(mp3|wav|m4a|flac)$/i.test(story.narration))throw Error('Expected local narration')
 if(story.continueFrom){
  if(!/^[a-z0-9_-]+\.json$/i.test(story.continueFrom))throw Error('Expected local continuity file')
  const prior=JSON.parse(fs.readFileSync(path.join(input,story.continueFrom),'utf8'))
  for(const field of ['mood','seed','set','weather','personality','dressing'])story[field]??=prior[field]
  if(story.lines?.[0]&&prior.side)story.lines[0].camera={side:prior.side,...story.lines[0].camera}
  delete story.continueFrom
 }
 const {recipe,...report}=storyboard(story,fps,story.narration?narrationTiming(path.join(input,story.narration)):null)
 fs.writeFileSync(path.join(root,'work/storyboard.json'),JSON.stringify(report,null,2))
 return recipe
}
