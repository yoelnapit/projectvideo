import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const bank=fileURLToPath(new URL('../foley/',import.meta.url))
const json=p=>JSON.parse(readFileSync(p,'utf8'))
export function landings(samples,cuts=[]){
  const held=new Map(), events=[]
  for(const [frame,feet] of samples.entries()){
    if(cuts.includes(frame)) held.clear()
    for(const foot of feet){
      const {name,side,lift,point}=foot,key=name+':'+side,prev=held.get(key)
      if(![lift,...point,foot.distance].every(Number.isFinite)) throw Error('Invalid foot '+key)
      const down=lift<=.001
      if(prev?.frame===frame-1 && down){
        if(prev.down){
          const [x,,z]=prev.origin
          if(Math.hypot(point[0]-x,point[2]-z)>.015) throw Error('Foot slide '+key+' frame '+frame)
        }else if(prev.peak>.012) events.push({...foot,frame,peakLift:prev.peak,descent:Math.max(0,prev.lift-lift)})
      }
      held.set(key,{frame,down,lift,peak:down?0:Math.max(lift,prev?.frame===frame-1?prev.peak:0),
        origin:down&&prev?.down&&prev.frame===frame-1?prev.origin:point})
    }
  }
  return events
}
const rate=48000
export function mixSteps(events,length,fps,config,library=bank){
  const pcm=new Float32Array(Math.ceil(length*rate/fps)), cache=new Map(), used=[]
  const index=path.join(library,'recordings.json')
  const recordings=existsSync(index)?json(index):[]
  const last=new Map()
  for(const ev of events){
    if(!config.enabled) break
    const {surface,footwear}={...config,...config.actors?.[ev.name]}
    const pool=recordings.filter(r=>r.surface===surface&&r.footwear===footwear&&r.approved===true&&r.source&&r.license&&/^[\w-]+\.wav$/i.test(r.file))
    const group=surface+'/'+footwear
    const choices=[...new Set(pool.map(r=>r.file))]
    if(choices.length<3) continue
    const n=((last.get(group)??-1)+1+(ev.frame%2))%choices.length
    last.set(group,n)
    const file=choices[n]
    if(!cache.has(file)){
      const b=readFileSync(path.join(library,file))
      if(b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,16)!=='WAVEfmt '||b.readUInt32LE(16)!==16||
         b.readUInt16LE(20)!==1||b.readUInt16LE(22)!==1||b.readUInt32LE(24)!==rate||b.readUInt16LE(34)!==16||
         b.toString('ascii',36,40)!=='data'||b.readUInt32LE(40)!==b.length-44||b.length>44+2*rate) throw Error('Expected canonical 48k mono PCM16 <=1s '+file)
      const wave=new Int16Array(b.buffer,b.byteOffset+44,(b.length-44)/2)
      let peak=0
      for(const v of wave) peak=Math.max(peak,Math.abs(v))
      if(!peak) throw Error('Empty recording '+file)
      cache.set(file,{wave,peak})
    }
    const {wave,peak}=cache.get(file)
    const impact=Math.min(1.18,Math.max(.63,.67+2.8*(ev.peakLift??.06)+.48*fps*(ev.descent??.01)))
    const gain=impact*(.062+.006*Math.sin(ev.frame*1.77))*(ev.side==='L'?.94:1)/Math.max(1,ev.distance/2.6)/peak
    const at=Math.round(ev.frame*rate/fps)
    for(let j=0;j<wave.length&&j+at<pcm.length;j++)
      pcm[j+at]+=gain*wave[j]*Math.min(1,j/48,(wave.length-j-1)/720,(pcm.length-at-j-1)/720)
    if(config.room==='small'){
     for(const [delay,level] of [[.017,.067],[.029,.041]]){
      const offset=at+Math.round(delay*rate)
      for(let j=1;j<wave.length&&offset+j<pcm.length;j++)
       pcm[offset+j]+=gain*level*.5*(wave[j]+wave[j-1])*Math.min(1,j/48,(wave.length-j-1)/720,(pcm.length-offset-j-1)/720)
     }
    }
    used.push({frame:ev.frame,name:ev.name,file})
  }
  const wav=Buffer.alloc(44+pcm.length*2)
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8)
  ;[16,65537,rate,rate*2,1048578].forEach((v,i)=>wav.writeUInt32LE(v,16+i*4))
  wav.write('data',36);wav.writeUInt32LE(wav.length-44,40)
  let peak=.12
  for(const v of pcm) peak=Math.max(peak,Math.abs(v))
  pcm.forEach((v,i)=>wav.writeInt16LE(Math.round(v*.12/peak*32767),44+i*2))
  return {wav,used}
}
export function auditSound(root,frames,samples){
  const file=path.resolve(root,'../inputs/sound.json')
  if(!existsSync(file)||!samples.length)return
  const {fps,frames:length,shots=[]}=json(path.join(root,'timeline.json'))
  if(length!==frames.length||frames.some((f,i)=>i!==f))return
  const config=json(file)
  const events=landings(samples,[...shots.map(s=>s.start),...config.cuts])
  const {wav,used}=mixSteps(events,length,fps,config)
  const out=path.resolve(root,'../work/steps')
  writeFileSync(out+'.wav',wav)
  writeFileSync(out+'.json',JSON.stringify({events,used},null,2))
  console.log('Recorded steps '+used.length+'/'+events.length+' (unmatched cues silent)')
}
