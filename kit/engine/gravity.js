// Distances in metres, times in seconds. No integration state between frames.
const clamp=x=>Math.max(0,Math.min(1,x))
function ease(x){x=clamp(x);return x*x*(3-2*x)}
export function flight(height,gravity=9.81){
 if(!(height>0&&gravity>0&&Number.isFinite(height+gravity)))throw RangeError('Positive height and gravity required')
 const speed=Math.sqrt(2*gravity*height),duration=2*speed/gravity
 return {duration,speed,at(seconds){
  const t=clamp(seconds/duration)
  return {height:4*height*t*(1-t),velocity:seconds<0||seconds>duration?0:speed-gravity*seconds,progress:t}
 }}
}

// Grounded countermovement. A quadratic push and catch match the airborne
// vertical speed at both boundaries, with load scaled to the performer's leg.
export function planJump({takeoff,height=.16},fps=30,gravity=9.81,scale=1){
 if(!Number.isInteger(takeoff)||height>.35*scale||!(fps>0&&scale>0))throw RangeError('Invalid standing jump')
 const arc=flight(height,gravity),push=Math.min(.16,.21*scale/arc.speed)
 const depth=arc.speed*push/2,catchTime=push*1.14
 const start=takeoff/fps-push-.24,land=takeoff/fps+arc.duration,end=land+catchTime+.32
 return {start,end,land,arc,pose(base,frame){
  const time=frame/fps
  if(time<start||time>end)return base
  const t=(frame-takeoff)/fps,air=arc.at(t),after=t-arc.duration
  const sink=t< -push?depth*ease((time-start)/.24):
    t<0?depth*(1-(1+t/push)**2):
    after<=0?0:depth*1.14*(after<catchTime?1-(1-after/catchTime)**2:1-ease((after-catchTime)/.32))
  const tuck=air.height>0?Math.sin(Math.PI*air.progress)**2:0
  const load=sink/scale
  const arms={}
  const swing=-.36*ease((time-start)/.22)+1.42*ease((t+push+.04)/(push+.12))
    -1.24*ease((after+.14)/(.14+catchTime))+.18*ease((after-catchTime)/.32)
  for(const k of ['L','R']){
   const a=base.arms?.[k]??{}
   arms[k]={...a,swing:(a.swing??0)+swing,bend:(a.bend??.18)+.27*tuck+.7*load}
  }
  const feet={}
  for(const k of ['L','R'])feet[k]={...base.feet?.[k],lift:(air.height+.046*scale*tuck)/scale,pitch:.21*tuck}
  return {...base,arms,feet,drop:(base.drop??.016)+load-air.height/scale,
    tilt:(base.tilt??0)+1.58*load-.045*tuck,pitch:(base.pitch??0)+.72*load}
 }}
}
export function jumpTrack(cues,walk,timeline,scale=1){
 if(!cues)return pose=>pose
 const jumps=cues.map(cue=>planJump(cue,timeline.fps,timeline.gravity??9.81,scale))
 let end=0
 for(const j of jumps){
  if(j.start<end-1e-8||j.end*timeline.fps>timeline.frames||walk&&j.start*timeline.fps<walk.endFrame&&j.end*timeline.fps>walk.startFrame)
   throw Error('Standing jump needs a clear takeoff and landing interval')
  end=j.end
 }
 return (pose,f)=>jumps.reduce((p,j)=>j.pose(p,f),pose)
}
