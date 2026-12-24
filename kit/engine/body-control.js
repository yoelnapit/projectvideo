import {Vector3,Box3,MathUtils as M} from './lib/three.module.js'
import {reachBeat} from './hand-rig.js'

// Resolve blocking once before prop anchors and camera planning. Fixed lanes keep stance feet stationary.
export function stageLanes(humans,timeline,blocks){
 const boxes=blocks.filter(b=>b.node.visible).map(b=>{
  b.node.updateWorldMatrix(true,false)
  return new Box3(new Vector3(...b.min),new Vector3(...b.max)).applyMatrix4(b.node.matrixWorld)
 })
 // Conservative swept volumes for moving scenery, including travel between keyframes.
 for(const {radius,path} of timeline.movingObstacles??[]){
  if(!(radius>0&&Number.isFinite(radius)&&Array.isArray(path)&&path.length>=2&&path.every(v=>v.length===3&&v.every(Number.isFinite))))throw Error('Invalid moving obstacle')
  for(let i=1;i<path.length;i++){
   const from=new Vector3(...path[i-1]),to=new Vector3(...path[i])
   const steps=Math.ceil(from.distanceTo(to)/.25)||1
   if(steps>1000)throw Error('Obstacle path too long')
   for(let j=0;j<steps;j++)boxes.push(new Box3().setFromPoints([from.clone().lerp(to,j/steps),from.clone().lerp(to,(j+1)/steps)]).expandByScalar(radius))
  }
 }
 const lanes=humans.map(({actor,name})=>{
  const p=actor.root.position,w=timeline.walks?.[name]??timeline.walks?.all
  const scale=actor.profile?.scale??1,z=p.z+(w?.zStart??0)*scale
  return {x:p.x,z,end:z+(w?.distance??0),r:.32*scale,y:p.y,w,name,p}
 })
 for(const a of lanes){
  if(!a.w||a.w.lockLane||a.w.rise||a.w.slope||timeline.props?.some(c=>c.actor===a.name))continue
  const safe=x=>!boxes.some(({min:l,max:h})=>h.y>a.y+.04&&l.y<a.y+1.85&&
    x+a.r>l.x&&x-a.r<h.x&&a.end+a.r>l.z&&a.z-a.r<h.z)&&
   lanes.every(b=>a===b||Math.abs(b.x-x)>=a.r+b.r||a.end+a.r<b.z-b.r||b.end+b.r<a.z-a.r)
  for(let i=0;i<=24;i++){
   const x=a.x+Math.ceil(i/2)*.05*(i%2?1:-1)
   if(safe(x)){a.p.x=a.x=x;break}
  }
 }
}

// Evaluate the actual rig, including planted-leg and wrist IK, at each bounded trial.
export function solveBody(actor,drive,pose){
 const tasks=['L','R'].flatMap(k=>{
  const r=pose.arms?.[k]?.reach
  if(!r)return []
  const {target,weight}=reachBeat(r,pose.frame)
  return weight?[{k,target,weight}]:[]
 })
 if(!tasks.length)return drive(pose)
 const pos=n=>actor.bones[n].getWorldPosition(new Vector3())
 const limits={shift:.068,tilt:.23,leanRoll:.16,twist:.22,drop:.044}
 const score=p=>{
  const errors=drive(p)
  if(errors.some(e=>!String(e).startsWith('wrist ')))return Infinity
  let loss=0
  for(const {k,target,weight} of tasks){
   const a=pos('arm'+k),b=pos('elbow'+k),c=pos('hand'+k)
   loss+=weight*Math.max(0,a.distanceTo(target)-a.distanceTo(b)-b.distanceTo(c)+.004)**2
   if(weight===1)loss+=c.distanceToSquared(target)
  }
  return loss
 }
 let best=pose,cost=score(best)
 const mix=Math.max(...tasks.map(t=>t.weight))
 // A damped gradient distributes effort continuously across joints. No previous-frame state.
 for(let round=0;round<4&&Number.isFinite(cost)&&cost>1e-7;round++){
  const gradient={},eps=.015
  let norm=0
  for(const [key,max] of Object.entries(limits)){
   const v=best[key]??(key==='drop'?.014:0)
   const forward=score({...best,[key]:v+eps*max})
   const g=Number.isFinite(forward)?(Math.sqrt(forward)-Math.sqrt(cost))/eps:0
   gradient[key]=g
   norm+=g*g
  }
  if(!norm)break
  const trial={...best}
  for(const [key,max] of Object.entries(limits)){
   const base=pose[key]??(key==='drop'?.014:0)
   const d=(best[key]??base)-base-max*gradient[key]*Math.sqrt(cost)/(norm+.0001)
   trial[key]=base+M.clamp(d,-max*mix,max*mix)
  }
  const next=score(trial)
  if(!(next<cost))break
  best=trial
  cost=next
 }
 return drive(best)
}

export function capturePose(p,clip,frame,fps){
 if(!clip)return p
 const {samples,hz,start=0,gain=1}=clip
 if(!(hz>0&&samples?.length>=2&&gain>=0&&gain<=1))throw Error('Invalid capture')
 const t=(frame-start)*hz/fps,last=samples.length-1
 if(t<0||t>last)return p
 if(gain===0||t===0||t===last)return p
 const i=Math.min(Math.floor(t),last-1),out={...p,arms:{...p.arms}}
 const fade=gain*M.smootherstep(Math.min(t,last-t),0,Math.min(last/2,hz*.14))
 for(const [j,key] of ['tilt','twist','leanRoll','pitch','yaw','roll','L','R'].entries()){
  const v=M.lerp(samples[i][j],samples[i+1][j],t-i)
  if(!Number.isFinite(v))throw Error('Invalid capture sample')
  const delta=M.clamp(v,-(j<6?.32:.65),j<6?.32:.65)*fade
  if(j<6)out[key]=(p[key]??0)+delta
  else out.arms[key]={...p.arms?.[key],swing:(p.arms?.[key]?.swing??0)+delta}
 }
 if(clip.body){
  const value=(j,limit)=>fade*M.clamp(M.lerp(clip.body[i][j],clip.body[i+1][j],t-i),-limit,limit)
  out.tilt+=.26*value(0,.16)
  out.pelvisYaw=(p.pelvisYaw??0)+value(1,.14)
  out.pelvisRoll=(p.pelvisRoll??0)+value(2,.09)
  if(p.feet)out.feet={...p.feet}
  for(const [k,n] of [['L',3],['R',11]]){
   const a=out.arms[k],foot=p.feet?.[k]
   if(!a.reach&&!a.gesture){
    a.raise=(a.raise??0)+value(n+4,.14)
    a.bend=M.clamp((a.bend??.15)-value(n+5,.22),.04,1.8)
    a.pitch=(a.pitch??0)+value(n+6,.14)
    a.turn=(a.turn??0)+value(n+7,.16)
   }
   // Transfer swing clearance, never overwrite a planted root-space ankle.
   if(foot&&foot.lift>.001&&foot.contactHeight==null){
    const swing=M.smootherstep(foot.lift,.001,.04)
    const lift=foot.lift*(1+.23*value(n+1,.72))
    out.feet[k]={...foot,lift,z:foot.z+.023*value(n,.55)*swing,
      pitch:foot.pitch+value(n+2,.18)*swing,bank:value(n+3,.08)*swing}
   }
  }
 }
 return out
}
