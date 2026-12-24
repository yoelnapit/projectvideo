import {MathUtils as M,Vector3} from './lib/three.module.js'
import {mouthSurface} from './mouth-surface.js'
const poses={
 rest:[.19,.18,.24,.31,.39],open:[.08,.03,.04,.06,.09],
 cup:[.79,.77,.88,.78,.47],wheel:[.85,.72,.84,.88,.84],
 phone:[.71,.52,.62,.68,.84],pinch:[.88,.69,.54,.67,.78],
 type:[.37,.37,.43,.48,.54],point:[.55,.03,.88,.91,.87],fist:[.86,.94,.98,1,.99]
}
export function fingerPose(a={},side='R'){
 const {gesture='rest',phase=0,weight=1}=a
 if(!Object.hasOwn(poses,gesture))throw RangeError('Unknown gesture '+gesture)
 const values=a.fingers??poses[gesture].map((p,i)=>{
  if(a.grip!=null)return a.grip*[.72,.83,.96,1,1][i]
  const beat=phase+(side==='R'?2.8:0)+i*1.73
  if(gesture==='type'&&i)p-=.19*Math.max(0,Math.cos(beat))**4
  return M.lerp(poses.rest[i],p,weight)
 })
 if(values.length!==5||![...values].every(v=>Number.isFinite(v)&&v>=0&&v<=1))throw RangeError('Expected five curls 0..1')
 return values
}
// Validate once at load time instead of silently ignoring misnamed actors,
// overlapping performances or unreachable timing windows.
const faceKeys=new Set(['browLiftL','browLiftR','browTiltL','browTiltR','cheekL','cheekR','cornerL','cornerR','jaw','width','pucker','squint','eyeX','eyeY'])
export function validatePerformance(timeline,names){
 const {frames,fps,shots,acting={},walks={}}=timeline
 if(timeline.gravity!=null&&!(Number.isFinite(timeline.gravity)&&timeline.gravity>0))throw Error("Invalid gravity")
 const point=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)
 if(!Number.isInteger(frames)||frames<1||!(Number.isFinite(fps)&&fps>0)||shots?.at(-1)?.end!==frames)throw Error('Invalid timing or incomplete shot coverage')
 for(const k of [...Object.keys(acting),...Object.keys(walks),...Object.keys(timeline.jumps??{}),...Object.keys(timeline.reactions??{})])
  if(k!=='all'&&!names.includes(k))throw Error('Unknown actor '+k+' (expected '+names.join(', ')+')')
 for(const [name,cues] of Object.entries(acting)){
  if(!Array.isArray(cues))throw Error('Expected acting cues for '+name)
  let previous=0
  for(const cue of cues){
   const {start,end,ease=5,smile=0,lookAt}=cue
   const label=name+' at '+start
   if(!Number.isInteger(start)||!Number.isInteger(end)||start<previous||end<=start||end>frames)throw Error('Unordered, overlapping or invalid acting cue '+label)
   if(!Number.isFinite(ease)||ease<0||!Number.isFinite(smile)||smile<0||smile>1||lookAt!=null&&!point(lookAt))throw Error('Invalid acting controls '+label)
   for(const [key,v] of Object.entries(cue.face??{}))if(!faceKeys.has(key)||!Number.isFinite(v)||Math.abs(v)>1)throw Error('Invalid facial control '+key)
   previous=end
   for(const hand of [cue.L,cue.R]){
    if(hand==null)continue
    const id=typeof hand==='string'?hand:hand.gesture
    if(!Object.hasOwn(poses,id))throw Error('Unknown gesture '+id+' '+label)
    if(hand.target!=null||hand.pole!=null){
     const ramp=Math.min(Math.round(.37*fps),Math.floor((end-start-1)/2))
     const contact=hand.contact??start+ramp,release=hand.release??end-1-ramp
     if(!point(hand.target)||!point(hand.pole)||!(start<contact&&contact<=release&&release<end-1))throw Error('Invalid wrist target, pole or timing '+label)
    }
   }
  }
 }
}
// Per-cast, end-exclusive absolute cues. The scene still solves wrist contacts.
export function actingCue(pose,cues,frame,fps=30){
 const cue=cues?.find(c=>frame>=c.start&&frame<c.end)
 if(!cue)return pose
 const {emotion=pose.emotion,smile=0,ease=5}=cue
 const weight=ease>0?M.smootherstep(Math.min(frame-cue.start,cue.end-frame-1),0,ease):1
 const arms={...pose.arms}
 for(const side of ['L','R'])if(cue[side]){
  const spec=cue[side]
  const a={...arms[side],gesture:typeof spec==='string'?spec:spec.gesture,phase:16*frame/fps,weight}
  if(spec.target){
   const span=cue.end-cue.start-1
   const inFrames=Math.min(Math.round(.37*fps),Math.floor(span/2))
   a.weight=1
   a.reach={start:cue.start,end:cue.end-1,contact:spec.contact??cue.start+inFrames,
    release:spec.release??cue.end-1-inFrames,arc:spec.arc,
    target:new Vector3().fromArray(spec.target),pole:new Vector3().fromArray(spec.pole)}
   for(const k of ['turn','wave','pitch'])if(spec[k]!=null)a[k]=M.lerp(a[k]??0,spec[k],weight)
  }
  delete a.grip
  delete a.fingers
  arms[side]=a
 }
 // Emotion accents use absolute time. Manual facial channels win.
 const sec=(frame-cue.start)/fps
 const pulse=(a,b,c)=>M.smootherstep(sec,a,b)*(1-M.smootherstep(sec,b,c))*weight
 const shock=emotion==='surprised',low=['tired','worried','sad'].includes(emotion)
 const hold=pulse(.05,.21,.44),exhale=pulse(.25,.69,1.36)
 const extra=low?{eyeY:-.46*exhale,squint:.32*exhale,browLiftL:.19*hold,browLiftR:.13*hold}:
  shock?{browLiftL:.42*hold,browLiftR:.35*hold,eyeY:.13*hold}:
  emotion==='amused'?{squint:.42*pulse(.03,.31,.93)}:{}
 const face=Object.fromEntries(Object.entries(cue.face??{}).map(([k,v])=>[k,v*weight]))
 return {...pose,frame,arms,emotion,face:{...extra,...face},pitch:(pose.pitch??0)+(low?.045*exhale:shock?-.03*hold:0),tilt:(pose.tilt??0)+(low?.025*exhale:0),expressionWeight:weight,smile:M.lerp(pose.smile??0,smile,weight)}
}
// Calibrated against the three voxel-remeshed bind poses. Always sample rest,
// never last frame. Normals follow the same bend as their vertices.
export function legacyActing(actor){
 const geo=id=>actor.meshes.find(m=>m.material.name===id)?.geometry
 const skin=geo('SoftPeach'),mouth=geo('MouthLine')
 const fit={13406:[1,1.329,.011],14672:[.94,1.249,.013],15301:[.89,1.183,.014]}[skin?.attributes?.position?.count]
 if(!mouth||!skin||!geo('FacePeach')||!geo('WarmLip'))return null
 const mid=mouth.attributes.position.getY(Math.floor(mouth.attributes.position.count/2))
 const [scale,center]=fit??[M.clamp(mid/1.329,.78,1.13),mid], hands={L:[],R:[]}
 const animate=mouthSurface(actor,scale,center)
 const meshes={}
 for(const side of ['L','R']){
 const handMesh=actor.meshes.find(m=>m.material.name==='SoftPeach'&&m.skeleton&&m.geometry.attributes.skinIndex&&m.geometry.attributes.skinIndex.array.some((v,i)=>i%4===0&&m.skeleton.bones[v]===actor.bones['hand'+side]))
 meshes[side]=handMesh
 const {position:p,normal:n,skinIndex}=handMesh?.geometry.attributes??skin.attributes
 const bind=handMesh?.skeleton.boneInverses[handMesh.skeleton.bones.indexOf(actor.bones.handR)]?.clone().invert().elements
 const origin=fit||!bind?[.4545,.7095,.013]:[bind[12]/scale,bind[13]/scale,bind[14]/scale]
 if(handMesh)for(let i=0;i<p.count;i++){
  const s=Math.sign(p.getX(i)),x=Math.abs(p.getX(i))/scale,y=p.getY(i)/scale,z=p.getZ(i)/scale
  if((s<0?'L':'R')!==side||handMesh.skeleton.bones[skinIndex.getX(i)]!==actor.bones['hand'+side])continue
  const u=.53*(x-origin[0])-.848*(y-origin[1])-.044*(z-origin[2])
  const v=(z-origin[2])-.20*(x-origin[0])-.12*(y-origin[1])
  const thumb=v>.032
  const f=thumb?0:M.clamp(2.5-v/.015,1,4)
  const base=thumb?.026:.047
  if(u<base-.007)continue
  const d=u-base
  hands[s<0?'L':'R'].push({i,s,f,d,v,thumb,x,y,z,nx:n.getX(i)*s,ny:n.getY(i),nz:n.getZ(i)})
 }
 }
 actor.fingerSurface={hands,scale,meshes}
 const last={}
 return {
  face(smile,emotion,[open,width]=[0,1],bias=0,weight=1,face={}){
   const mood=({sad:-.74,tired:-.4,focused:-.12,surprised:0,curious:.13,worried:-.52,angry:-.28,relieved:.43,amused:.56,skeptical:-.14,confused:-.21,proud:.32})[emotion]??0
   open=M.clamp(open+(1-open)*weight*(emotion==='surprised'?.47:emotion==='worried'?.08:0),0,1)
   open=M.clamp(open+.48*(face.jaw??0),0,1)
   width=M.clamp(width+.2*(face.width??0)-.17*(face.pucker??0),.58,1.4)
   if(face.seal)open=0
   const key=[smile,open,width,bias,weight,mood,JSON.stringify(face)].join('/')
   if(last.face===key)return
   last.face=key
   animate?.(mood,smile,open,width,bias,weight,face)
  },
  bend(side,c){
   const key=c.join(',')
   if(last[side]===key&&!actor.fingerSurface.corrected?.[side])return
   if(actor.fingerSurface.corrected)actor.fingerSurface.corrected[side]=false
   last[side]=key
   if(!meshes[side])return
   const {position:p,normal:n}=meshes[side].geometry.attributes
   for(const {i,s,f,d,v,thumb,x,y,z,nx,ny,nz} of hands[side]){
    const j=Math.floor(f),curl=M.lerp(c[j],c[Math.min(j+1,4)],f-j)
    // Integrate three links from rest so a closed grip preserves segment lengths.
    const length=thumb?.036:.05-.005*Math.max(0,f-3)
    const t=M.smoothstep(d,-.006,.008)
    const h=Math.max(0,d),first=Math.min(h,length*.43),second=Math.min(h-first,length*.31)
    const third=h-first-second
    const a=curl*t*(thumb?.44:.72),b=a+curl*(thumb?.45:1.03),end=b+curl*curl*(thumb?.27:.61)
    const angle=a+(b-a)*M.smoothstep(d/length,.31,.55)+(end-b)*M.smoothstep(d/length,.63,.85)
    const du=first*Math.cos(a)+second*Math.cos(b)+third*Math.cos(end)-h
    const db=-first*Math.sin(a)-second*Math.sin(b)-third*Math.sin(end)
    const op=thumb?curl*t*Math.max(0,v-.026)*.78:0
    p.setXYZ(i,s*scale*(x+.53*du+.848*db-op*.38),scale*(y-.848*du+.53*db),scale*(z-op))
    const co=Math.cos(angle),si=Math.sin(angle)
    n.setXYZ(i,s*(nx*co+ny*si),ny*co-nx*si,nz)
   }
   p.needsUpdate=n.needsUpdate=true
  }
 }
}
