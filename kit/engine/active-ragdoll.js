import {MathUtils as M} from './lib/three.module.js'
import {walkProfile} from './rani-motion.js'
import {planJump} from './gravity.js'

// Reduced articulated dynamics in the actor's frame. Feet stay in the
// two-bone IK solver. Angles are radians, gravity is in metres/s².
// Fixed physics ticks are baked once so seeks never depend on playback order.
const hz=120, dt=1/hz, ease=(x,a,b)=>M.smootherstep(x,a,b)
function joint(min,max,rate,damping){
 let q=0,v=0
 return (goal,torque=0,kick=0)=>{
  v+=kick+dt*(rate*rate*(goal-q)-2*damping*rate*v+torque)
  q+=dt*v
  if(q<min||q>max){q=M.clamp(q,min,max);v=0}
  return q
 }
}
export function bakeReaction(actor,cue,{fps=30,gravity=9.81}={}){
 const {start,kind='stumble',side='R',strength=1,hold=.45}=cue
 if(!Number.isInteger(start)||start<0||!['stumble','fall'].includes(kind)||!['L','R'].includes(side)||
    !(strength>=.25&&strength<=1.25&&hold>=0&&hold<=8&&gravity>0&&fps>0&&Number.isFinite(strength+gravity+fps+hold)))throw Error('Invalid ragdoll cue')
 const fall=kind==='fall',s=side==='R'?1:-1,scale=actor.profile?.scale??1
 const {leg,armRelax}=walkProfile(actor)
 const hip=(actor.bones.hips.userData.restHeight??actor.bones.hips.position.y)/scale
 const materials=actor.meshes.map(m=>m.material.name).join('|')
 const seat=cue.seatHeight??(/ForestPinafore/.test(materials)?.173:/Skirt/.test(materials)?.12:/NavySlacks/.test(materials)?.078:/Indigo denim/.test(materials)?.034:.078)
 if(!Number.isFinite(seat)||seat<.025||seat>.28)throw Error('Invalid floor seat height')
 const floor=hip-seat+.115*((actor.profile?.dna?.build??1)-1)
 const torso=joint(-.56,.82,13,.79),neck=joint(-.39,.45,17,.69)
 const sideways=joint(-.34,.34,10,.71),headRoll=joint(-.27,.27,13,.68)
 const upper=[joint(-.45,1.38,11,.73),joint(-.45,1.38,12,.75)]
 const lower=[joint(.04,1.14,15,.71),joint(.04,1.14,14,.74)]
 const pendulum=[0,0]
 let y=0,vy=0,hit=null,lean=0,lastLean=0
 const samples=[]
 let balance=0,rate=0
 const g=gravity/scale
 const fallTime=Math.sqrt(2*floor/(.74*g))
 const duration=fall?fallTime+hold+1.84:1.63
 if(!Number.isFinite(duration)||duration>15)throw Error('Reaction exceeds physics budget')
 for(let i=0;i<=Math.ceil(duration*hz);i++){
  const t=i*dt
  let impulse=0
  if(fall&&hit==null&&i>0){
   vy+=g*.74*dt
   y+=vy*dt
   if(y>=floor){y=floor;hit=t;impulse=vy;vy=0}
  }
  const age=hit==null?-1:t-hit
  const rise=age-hold
  const recover=ease(rise,.22,1.17)
  const flinch=ease(t,0,.12)*(1-ease(t,.22,.64))
  const brace=fall?ease(t,0,fallTime)*(1-ease(rise,-.02,.46)):0
  const push=fall?ease(rise,0,.42)*(1-ease(rise,.45,1.09)):0
  const stagger=fall?0:ease(t,0,.23)*(1-ease(t,.27,.88))
  const weight=(y/floor)*(1-recover)
  const back=fall?-.57*leg*ease(t,0,fallTime+.04)*(1-ease(rise,.21,.95)):0
  // Recover from a lateral impulse using a damped estimate of projected torso mass.
  const roll=sideways(balance,0,i===1?s*strength*(fall?2.2:5.1):0)
  const head=headRoll(roll*.61,0,i===6?-s*strength*1.7:0)
  lastLean=lean
  lean=torso(-.34*brace+.72*push+.28*stagger,0,-impulse*.65+(i===1?(fall?-2:2)*strength:0))
  const projected=.38*leg*Math.sin(roll)+s*.064*stagger*strength
  const excess=Math.sign(projected)*Math.max(0,Math.abs(projected)-.042)
  rate+=dt*(-92*balance-17*rate-(fall?0:83*excess/leg))
  balance=M.clamp(balance+rate*dt,-.085,.085)
  const nod=neck(.24*brace+.32*push+.055*stagger,-4*(lean-lastLean)*hz,impulse*1.16)
  const arms=[-1,1].map((dir,k)=>{
   const reflex=ease(t,k===0?.02:.06,.19)*(1-ease(t,.28,.74))
   const lead=dir===s
   const swing=upper[k]((fall?.78:.38)*reflex+(lead?1.37:.9)*push+(lead?.59:-.12)*brace,
     -g/.32*Math.sin(pendulum[k]),i===2+k*4?strength*(dir===s?3.1:-2.9):impulse*.43)
   pendulum[k]=swing-lean
   const bend=lower[k](.2+.39*reflex+(lead?.43:.12)*brace+.2*push,0,i===10+k*3?2*strength:impulse*.53)
   return {swing,bend,raise:armRelax+1.45*Math.abs(roll)+(lead?.57:seat<.06?.63:.35)*brace+(.57+dir*s*.13)*reflex+.44*push+.16*weight,
    wave:.14*Math.sin(6*t)*reflex,turn:-.28*reflex,gesture:'open'}
  })
  samples.push({yaw:s*.29*flinch-s*.18*brace,pelvisRoll:-.32*roll,drop:floor*weight+.087*stagger*strength,travel:back,tilt:lean,pitch:nod,
   leanRoll:roll,roll:head,shift:-s*.064*stagger*strength,twist:s*.137*flinch,
   blink:Math.max(0,1-Math.abs(t-.105)/.064,1-Math.abs(age-.05)/.094),
   L:arms[0],R:arms[1]})
 }
 const finish=start+duration*fps
 function apply(pose,frame){
  if(frame<start||frame>=finish)return pose
  const t=(frame-start)/fps,u=t*hz,i=Math.floor(u),a=samples[i],b=samples[i+1]??a
  const w=ease(t,0,.08)*(1-ease(t,duration-.39,duration))
  const at=(key,side)=>M.lerp((side?a[side]:a)[key],(side?b[side]:b)[key],u-i)
  const out={...pose,checkFloor:fall,arms:{},smile:(pose.smile??0)*(1-w),blink:Math.max(pose.blink??0,at('blink'))}
  for(const key of ['tilt','pitch','roll','leanRoll','shift','twist','yaw','pelvisRoll'])out[key]=(pose[key]??0)+at(key)*ease(t,0,.045)
  out.travel=(pose.travel??0)+at('travel')
  if(fall&&w>.2&&t<hit+hold+.38){out.emotion='surprised';out.blink=Math.max(out.blink,1-Math.abs(t-hit-.082)/.069)}
  out.drop=M.lerp(pose.drop??.016,0,fall?ease(t,0,fallTime)*(1-ease(t,hit+hold+.26,hit+hold+1.15)):0)+at('drop')
  for(const key of ['L','R']){
   const base=pose.arms?.[key]??{},arm={...base,gesture:'open',weight:w}
   for(const field of ['raise','swing','bend','wave','turn'])arm[field]=M.lerp(base[field]??0,at(field,key),w)
   delete arm.fingers;delete arm.grip
   out.arms[key]=arm
  }
  return out
 }
 return {start,finish,impact:hit==null?null:start+hit*fps,apply}
}
export function reactionTrack(actor,cues=[],timeline,walk,actions=[]){
 const list=cues.map(c=>bakeReaction(actor,c,timeline))
 let end=0
 for(const r of list){
  const overlap=(a,b)=>a<r.finish&&b>r.start
  if(r.start<end||r.finish>timeline.frames||walk&&overlap(walk.startFrame,walk.endFrame)||
     actions.some(a=>(a.L||a.R)&&overlap(a.start,a.end))||
     timeline.jumps?.some(j=>{const x=planJump(j,timeline.fps,timeline.gravity,actor.profile?.scale??1);return overlap(x.start*timeline.fps,x.end*timeline.fps)}))
    throw Error('Separate reaction from other body actions and reserve time for recovery at '+r.start)
  end=r.finish
 }
 return (pose,f)=>list.find(c=>f>=c.start&&f<c.finish)?.apply(pose,f)??pose
}
