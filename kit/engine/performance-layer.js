import {MathUtils as M,DirectionalLight,Vector3} from './lib/three.module.js'
import {identityMotion} from './motion-dynamics.js'
import {capturePose} from './body-control.js'
import {fingerPose} from './gesture.js'

export function selectTake(takes,speed,mood,pose){
 let best,loss=Infinity
 for(const t of takes){
  if(!Number.isFinite(t.speed)||t.speed<0)throw Error('Missing capture speed in m/s')
  // Match both swing phase and posture at a cut, while preserving the planted leg.
  const mismatch=pose&&t.lead&&pose.lead!==t.lead?.25:0
  const heading=pose&&Number.isFinite(t.tilt)?.65*Math.abs(pose.tilt-t.tilt):0
  const score=Math.abs(speed-t.speed)+(t.emotion&&t.emotion!==mood?.28:0)+mismatch+heading
  if(score<loss){loss=score;best=t}
 }
 return best
}

// Relative to the acting cue, independent of render order. Let the eyes
// move before the chin. Stay quiet during directed eyelines and captures.
export function reactionAccent(cues,f,fps,energy){
 const cue=cues.find(c=>c.start>0&&f>=c.start-.16*fps&&f<Math.min(c.end,c.start+.5*fps))
 const strength=({surprised:1,worried:.43,curious:.55,amused:.38,tired:-.48,sad:-.55})[cue?.emotion]??0
 if(!strength||cue.lookAt||cue.lookAtActor)return [0,0,0]
 const t=(f-cue.start)/fps, amplitude=strength*(.65+.5*energy)
 const fade=M.smootherstep((cue.end-1-f)/fps,0,.12)
 const pulse=(a,b,c)=>amplitude*fade*M.smootherstep(t,a,b)*(1-M.smootherstep(t,b,c))
 return [pulse(-.16,-.025,.16)*.042,pulse(-.06,.105,.43)*.036-pulse(-.14,-.04,.055)*.012,pulse(.012,.17,.5)*.016]
}

// Blend on a stable beat boundary, using source time rather than playback order.
export function performanceTrack(member,timeline,walk,index){
 const {name}=member,{fps}=timeline,clip=timeline.captures?.[name]
 const {energy=.52,fatigue=0,age=30}=timeline.personality?.[name]??{}
 if(![energy,fatigue,age].every(Number.isFinite)||energy<0||energy>1||fatigue<0||fatigue>1||age<1||age>120)throw Error('Invalid personality '+name)
 const phase=index*2.14+(timeline.seed??0)%17
 const load=M.clamp(fatigue+Math.max(0,age-50)*.004,0,1)
 const speed=walk?(walk.steps-1)*walk.stepLen*.5*fps*(member.actor.profile?.scale??1)/(walk.endFrame-walk.startFrame):0
 const cues=timeline.acting?.[name]??timeline.acting?.all??[]
 const moving=f=>walk&&f>=walk.startFrame&&f<walk.endFrame
 const boundaries=[...new Set([0,timeline.frames,walk?.startFrame,walk?.endFrame,...cues.flatMap(c=>[c.start,c.end])].filter(f=>f>=0&&f<=timeline.frames))].sort((a,b)=>a-b)
 const segments=boundaries.map(start=>({start,take:clip?.takes?selectTake(clip.takes,moving(start)?speed:0,cues.find(c=>start>=c.start&&start<c.end)?.emotion,moving(start)?{tilt:walk.jog?.13:.05,lead:Math.floor(walk.steps*(start-walk.startFrame)/(walk.endFrame-walk.startFrame))%2?(walk.lead==='L'?'R':'L'):walk.lead}:null):clip}))
 for(let i=0;i<segments.length;i++){
  const s=segments[i],prev=segments[i-1]
  s.origin=prev&&prev.take===s.take?prev.origin:s.start
  s.end=segments.slice(i+1).find(b=>b.take!==s.take)?.start??timeline.frames
 }
 return (pose,f)=>{
  const s=segments.findLast(b=>b.start<=f)
  let p=pose
  if(clip?.takes&&s.take){
   const k=M.smootherstep(s.end-f,0,.14*fps)
   p=capturePose(p,{...s.take,start:s.origin,gain:k*(s.take.gain??1)},f,fps)
  }else if(clip?.span){
   const elapsed=f-clip.start
   const fade=M.smootherstep(clip.span-elapsed,0,.15*fps)
   p=capturePose(p,{...clip,gain:clip.gain*fade},f,fps)
  }else p=capturePose(p,clip,f,fps)
  p=identityMotion(p,timeline.personality?.[name])
  const t=f/fps,cycle=t*(2.6+energy-load*.42)+phase
  const cue=cues.find(c=>c.start<=f&&c.end>f)
  const weight=cue?M.smootherstep(Math.min(f-cue.start,cue.end-1-f),0,.18*fps):0
  const tired=load+(cue?.emotion==='tired'?.4*weight:0)
  const elapsed=walk?.jog?(f-walk.endFrame)/fps:-1
  const recovery=!walk?.jog?0:M.smoothstep(elapsed,-.24,.15)*Math.exp(-Math.max(0,elapsed)/3.1)
  const inhale=recovery*Math.sin(5.6*elapsed)
  const pulse=Math.sin(cycle)
  const saccade=t*(.94+energy*.43)+phase
  const step=Math.floor(saccade)
  const eye=.044*M.lerp(Math.sin(step*4.1),Math.sin((step+1)*4.1),M.smootherstep(saccade-step,.81,.94))
  const micro=cue?.lookAt||cue?.lookAtActor||p.target?0:1
  const [dart,nod,breath]=clip||!micro||moving(f)?[0,0,0]:reactionAccent(cues,f,fps,energy)
  const arms={...p.arms}
  for(const k of ['L','R'])if(arms[k]&&!arms[k].gesture&&!arms[k].reach)
   arms[k]={...arms[k],swing:(arms[k].swing??0)*(1+.16*(energy-.52)-.09*load)}
  return {...p,arms,recovery,inhale,tilt:(p.tilt??0)+.046*tired+.003*pulse-breath+.145*recovery+.033*inhale,
   pitch:(p.pitch??0)+.052*tired+.004*Math.sin(cycle-.44)-nod+.16*recovery-.024*inhale,
   blink:Math.max(p.blink??0,Math.min(.24,.13*tired+.085*recovery)),
   gaze:[(p.gaze?.[0]??0)+micro*eye,(p.gaze?.[1]??0)+micro*.017*pulse+dart],asymmetry:p.asymmetry??.08*pulse}
 }
}

export function gripLoad(g,spec,side,w){
 const mass=spec.mass??({cup:.32,phone:.18,book:.5,pen:.015})[spec.kind]??0
 const {diameter}=spec
 if(!Number.isFinite(mass)||mass<0||mass>5||diameter!=null&&!(Number.isFinite(diameter)&&diameter>=.005&&diameter<=.13))throw Error('Invalid grip dimensions')
 const effort=mass/5
 const ref={cup:.022,wheel:.032,phone:.071,pen:.01,door:.04,book:.035}[spec.kind]
 if(['cup','door','wheel','pen'].includes(spec.kind))g.gripDiameter=diameter??ref
 const delta=M.clamp((ref-(diameter??ref))*3,-.15,.14)
 g.fingers=fingerPose(g,side).map((v,i)=>M.clamp(v+w*(delta*(i?.95:.52)+.055*effort),0,1))
 if(!g.reach)g.bend-=.11*effort*w
}

// Bake a sparse corrective map once. Only deform near blended joints or named fabrics.
// Always reconstruct from bind positions so seeks and IK retries cannot accumulate offsets.
export function secondary(actor){
 const layers=[]
 for(const mesh of actor.meshes){
  const {position:p,normal:n,skinIndex:id,skinWeight:wt}=mesh.geometry.attributes
  if(!n||!wt||!id||!mesh.skeleton)continue
  const name=mesh.material.name,cloth=/denim|sweater|shirt|wool|coat|knit|jacket|chino|oxford|vest/i.test(name)&&!/beanie|turnback|\| charcoal wool/i.test(name+' '+mesh.name)
  const map=mesh.skeleton.bones.map(b=>['elbowL','elbowR','shinL','shinR'].indexOf(Object.keys(actor.bones).find(k=>actor.bones[k]===b)))
  const points=[]
  for(let i=0;i<p.count;i++){
   let joint=-1,mix=0
   for(let j=0;j<4;j++){
    const k=map[id.getComponent(i,j)],v=wt.getComponent(i,j)
    if(k>=0&&v*(1-v)>mix){joint=k;mix=v*(1-v)}
   }
   if(!mix&&!cloth)continue
   points.push([i,p.getX(i),p.getY(i),p.getZ(i),joint,mix*4])
  }
  if(points.length)layers.push({p,n,points,cloth})
 }
 return (t,wind=0,hem=0)=>{
  const bend=['elbowL','elbowR','shinL','shinR'].map(k=>1-M.clamp(Math.abs(actor.bones[k].quaternion.w),0,1))
  for(const {p,n,points,cloth} of layers){
   for(const [i,x,y,z,k,mix] of points){
    const angle=k<0?0:bend[k]
    const pleat=cloth&&k>=0?.003*mix*Math.min(1,angle*3.5)*(1+Math.cos(y*194+z*38+angle*4)):0
    const d=.009*mix*angle+pleat+(cloth?.00052*Math.sin(12*y+5*x+3*t)*wind:0)
    const flex=cloth?(1-M.smootherstep(y,.62,1.1))*(1-mix):0
    const lift=d+Math.abs(hem)*flex*.6
    p.setXYZ(i,x+lift*n.getX(i),y+lift*n.getY(i)-Math.abs(hem)*flex*.17,z+lift*n.getZ(i)+hem*flex*.38)
   }
   p.needsUpdate=true
  }
  return layers.length
 }
}

export function atmosphere(scene,timeline,humans){
 const rim=new DirectionalLight(0xffe3bf,.18)
 rim.position.set(-3,4,-5)
 scene.add(rim,rim.target)
 const focus=new Vector3()
 return (frame,direction)=>{
  const t=frame/timeline.fps,wet=timeline.weather==='rain'
  const wind=(wet?.72:.27)*(1+Math.sin(t*1.65)*(.62+.32*Math.sin(t*.73)))
  rim.color.set(direction.grade==='cool'||wet?0xb6d9ff:0xffdfb6)
  rim.intensity=(timeline.set==='loft'?.09:.17)*(1+.08*Math.sin(t*.62))
  const subject=humans.find(h=>h.name===direction.focus)??humans[0]
  if(subject){
   subject.actor.bones.spine.getWorldPosition(focus)
   rim.target.position.copy(focus)
   rim.position.copy(focus).add(new Vector3(-3,4,-5))
  }
  return wind
 }
}
