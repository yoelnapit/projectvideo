import {Vector3,MathUtils} from './lib/three.module.js'
const {sin,cos,PI,atan2,hypot,acos}=Math
const smooth=(v,a,b)=>MathUtils.smoothstep(v,a,b)
export function raniDriver(actor){
 const {bones:b,express}=actor
 for(const key of ['hips','head','spine',...['L','R'].flatMap(k=>['arm','elbow','hand','brow','thigh','shin','foot'].map(n=>n+k))])
  if(!b[key])throw Error('Missing Rani joint '+key)
 const sclera=actor.meshes.filter(o=>o.material.name==='Ivory').map(o=>[o.material,o.material.color.clone()])
 const digits=['Thumb','Index','Middle','Ring','Little']
 const advanced=actor.morphs.has('LookRight')&&digits.every(n=>b[n+'L']&&b[n+'R'])
 const browY={L:b.browL.position.y,R:b.browR.position.y}
 const scale=actor.profile?.scale??1,posture=actor.profile?.dna?.posture??0
 if(!(scale>0&&Number.isFinite(scale)&&Number.isFinite(posture)))throw Error('Invalid body profile')
 const rest=b.hips.position.clone()
 b.hips.userData.restHeight=rest.y
 const height=b.hips.position.y+b.shinL.position.y+b.footL.position.y
 function pose({pelvisYaw=0,pelvisRoll=0,travel=0,drop=.014,shift=0,feet={},tilt=0,twist=0,yaw=0,pitch=0,roll=0,blink=0,smile=0,arms={},target=null,gaze=[0,0],emotion="neutral"}={}){
  actor.plants={}
  const issues=[]
  // The wider seat of the trousers needs less descent to meet the same bench.
  const build=actor.profile?.dna?.build??1
  drop-=.115*(build-1)*smooth(drop,.14,.31)
  shift*=scale;travel*=scale;drop*=scale
  tilt+=posture
  b.hips.position.copy(rest).add(new Vector3(shift,-drop,travel))
  b.hips.rotation.set(0,pelvisYaw,pelvisRoll,'YXZ')
  const inverse=b.hips.quaternion.clone().invert()
  b.spine.rotation.set(tilt,twist,0,'YXZ')
  b.spine.quaternion.premultiply(inverse)
  b.head.rotation.set(pitch-tilt,yaw-twist,roll,'YXZ')
  if(advanced){
   let [x,y]=gaze
   if(target){
    const d=b.head.worldToLocal(target.clone()).sub(new Vector3(0,.194*scale,.15*scale))
    if(!(d.z>0))issues.push('target behind face')
    x=Math.atan2(d.x,d.z)/.48
    y=Math.atan2(d.y,hypot(d.x,d.z))/.32
    if(hypot(x,y)>1.05)issues.push('turn head toward target')
   }
   const magnitude=hypot(x,y)
   if(!Number.isFinite(magnitude))throw RangeError('Invalid gaze')
   const w=(1-smooth(blink,.05,.92))/Math.max(1,magnitude)
   for(const [n,v] of Object.entries({Left:-x,Right:x,Up:y,Down:-y}))express('Look'+n,Math.max(0,v)*w)
   express('Frown',emotion==='sad'?1:0)
   if(emotion==='sad')smile=0
  }
  for(const o of actor.meshes)if(o.material.name==='Catchlight')o.visible=blink<.68
  for(const [m,color] of sclera)m.color.copy(color).multiplyScalar(1-.987*smooth(blink,.62,.98))
  express('Blink',blink);express('Smile',smile)
  for(const k of ['L','R']){
   const s=k==='L'?-1:1
   b['brow'+k].rotation.z=s*(.075*smile-.05*blink)
   const a=arms[k]||{}
   b['arm'+k].rotation.set(-(a.swing||0),0,s*(a.raise||0),'ZXY')
   b['elbow'+k].rotation.set(-(a.bend??.12),0,s*(a.fold||0),'ZXY')
   b['hand'+k].rotation.set(a.pitch||0,s*(a.turn||0),s*(a.wave||0),'ZXY')
   if(advanced){
    b['brow'+k].position.y=browY[k]
    if(emotion==='surprised')b['brow'+k].position.y+=.012*scale
    if(emotion==='sad')b['brow'+k].rotation.z=-s*.22
    if(emotion==='curious'&&k==='L')b.browL.position.y+=.009*scale
    const curls=a.fingers??digits.map((_,i)=>(a.grip??0)*[.72,.83,.96,1,1][i])
    if(curls.length!==5||![...curls].every(x=>Number.isFinite(x)&&x>=0&&x<=1))throw RangeError('Five finger curls in [0,1] required')
    digits.forEach((n,i)=>{
     const c=curls[i]
     b[n+k].rotation.set(i===0?.46*c:0,0,-s*c*(i===0?.56:1.04),'ZXY')
    })
   }
   const thigh=b['thigh'+k],shin=b['shin'+k],foot=b['foot'+k]
   const z=(feet[k]?.z??0)*scale,lift=(feet[k]?.lift??0)*scale
   // Solve from the rotating socket in root space so the supporting shoe stays fixed.
   const socket=thigh.position.clone().applyQuaternion(b.hips.quaternion)
   const dy=b.hips.position.y+socket.y-height-lift,dz=z-travel-socket.z
   const l1=hypot(shin.position.y,shin.position.z),l2=hypot(foot.position.y,foot.position.z)
   const span=shin.position.x+foot.position.x,dx=thigh.position.x-socket.x+span-shift+(feet[k]?.out??0)*s*scale
   const projected=Math.sqrt(dy*dy+dx*dx-span*span)
   const bank=atan2(dx,dy)-atan2(span,projected)
   const d=hypot(dz,projected),angle=atan2(dz,projected)
   const phi=acos(MathUtils.clamp((d*d-l1*l1-l2*l2)/(2*l1*l2),-1,1))
   const upper=angle+atan2(l2*sin(phi),l1+l2*cos(phi))
   thigh.rotation.set(atan2(shin.position.z,-shin.position.y)-upper,0,bank,'ZXY')
   shin.rotation.x=phi+atan2(foot.position.z,-foot.position.y)-atan2(shin.position.z,-shin.position.y)
   foot.quaternion.copy(thigh.quaternion).multiply(shin.quaternion).invert()
   thigh.quaternion.premultiply(inverse)
   const footPitch=feet[k]?.pitch??0
   if(footPitch)foot.rotateX(footPitch)
   if(feet[k]) actor.plants[k]={lift}
   const at=actor.root.worldToLocal(foot.getWorldPosition(new Vector3()))
   if(!(Math.abs(at.x-socket.x-dx-shift)<.001&&Math.abs(at.y-height-lift)<.001&&Math.abs(at.z-z)<.001))issues.push('ankle reach '+k)
  }
  return issues
 }
 return pose
}

/**
 * Organic, non-robotic Ghibli walk pose generator for `raniDriver`.
 * Includes toe-off/heel-strike ankle roll, lateral weight shift onto the planted foot,
 * contact/passing vertical bounce, counter-rotating torso twist, relaxed arms with
 * delayed elbow bend & wrist follow-through, and overlapping head stabilization.
 */
// Measurements are in the rig's neutral space. Keep the calibration off the frame loop.
export function walkProfile(actor){
 const b=actor.bones, scale=actor.profile?.scale??1
 const length=k=>Math.hypot(b[k].position.y,b[k].position.z)
 const leg=(length('shinR')+length('footR'))/scale
 const elbow=b.elbowR.position
 const armRelax=.24-atan2(elbow.x,-elbow.y)
 if(!Number.isFinite(leg+armRelax)||leg<=0)throw Error('Invalid walk proportions')
 return {leg,armRelax,stepLen:leg*.55,lift:leg*.085}
}

// Plan once per crossing. StepLen is a full same-foot stride. First and last are half strides.
export function planWalk(actor,{distance,frames,fps=30,startFrame=0,zStart=0,lead='R',...style}={}){
 if(!(Number.isFinite(distance)&&distance>0&&Number.isInteger(frames)&&frames>0&&fps>0&&['L','R'].includes(lead)))throw Error('Invalid walk plan')
 const profile=walkProfile(actor)
 const units=distance/(actor.profile?.scale??1)
 const steps=Math.max(2,1+Math.round(2*units/profile.stepLen))
 if(frames/steps<fps*.31)throw Error('Walk too fast: increase frames or shorten distance')
 return {...profile,...style,lead,steps,stepLen:2*units/(steps-1),zStart,startFrame,endFrame:startFrame+frames}
}

export function naturalWalkPose({
 f=0,startFrame=0,endFrame=84,zStart=-.80,steps=4,stepLen=.26,lift=.056,
 armRelax=-.34,armSwing=.32,mood='cheerful',smile=.35,blinkFrames=[34,92,148],
 lookYaw=0,lookPitch=0,leg=.60,lead='R'
}={}){
 if(!Number.isInteger(steps)||steps<1||!(endFrame>startFrame&&leg>0))throw Error('Invalid gait')
 const clamp=x=>MathUtils.clamp(x,0,1)
 const local=steps*clamp((f-startFrame)/(endFrame-startFrame))
 const i=Math.min(steps-1,Math.floor(local)),u=local-i
 const sign=(lead==='R'?1:-1)*(i%2?-1:1)
 const phase=PI*local+(lead==='R'?0:PI)
 const env=smooth(local,0,.78)*smooth(steps-local,0,.86)
 const stride=stepLen*.5
 const amp=MathUtils.clamp(Math.abs(stepLen)/leg,.14,.72)
 const breath=sin(f*.068+(lead==='R'?0:1.2))
 // Ease from rest over the first step and settle over the last, with continuous velocity.
 const progress=steps===1?.5*smooth(local,0,1):i===0?.5*u*u:
   i===steps-1?steps-1-.5*(1-u)**2:local-.5
 const travel=zStart+stride*progress
 // Double support before toe-off. Knee peaks before the shoe passes the planted ankle.
 const t=clamp((u-.13)/.87),arc=sin(PI*t)
 const trailing=Math.max(0,i-1)*stride, planted=i*stride
 const goal=(i+1===steps?i:i+1)*stride
 const swing={z:zStart+MathUtils.lerp(trailing,goal,smooth(t,0,1)),
   lift:lift*arc**1.45*(1+.32*cos(PI*t))*(i===steps-1?.80:1),
   pitch:arc**1.5*(.255*cos(PI*t)+.045),out:.008}
 const support={z:zStart+planted,lift:0,pitch:0,out:.008}
 const feet=sign>0?{R:swing,L:support}:{L:swing,R:support}
 const load=env*sin(phase-.19)
 const reach=env*cos(phase-.15)
 const shift=-leg*.044*load+.003*(1-env)*breath
 const twist=-.14*amp*reach+.009*(1-env)*sin(f*.045)
 const arm=(side)=>{
   const wave=side*cos(phase-.28)
   const swing=env*armSwing*amp*1.48*wave*(side>0?.97:1.03)
   return {raise:armRelax+.018*env*sin(phase*2-.52),swing:swing+.011*breath,
     bend:.15+env*(.075+.065*side*cos(phase-.68))+.012*breath,
     fold:-.06,pitch:.074*env*side*sin(phase-.74),turn:-.04,wave:.016*load}
 }
 const blink=blinkFrames.reduce((v,k)=>Math.max(v,smooth(f,k-3,k)-smooth(f,k,k+4)),0)
 return {travel,feet,shift,twist,pelvisYaw:.17*amp*reach,pelvisRoll:-.047*load,
   drop:leg*(.025+env*(.008+.018*cos(2*phase-.74)+.008*(amp/.55)**2*cos(phase-.55)**6))+.0015*breath,
   tilt:.009*breath+env*(.043+.009*sin(2*phase-.4)),
   yaw:lookYaw-.26*twist+.009*sin(f*.052),
   pitch:lookPitch-.017+.009*env*cos(2*phase-.96)+.008*cos(f*.065),
   roll:.015*load+.009*sin(f*.048),blink,
   smile:mood==='cheerful'?smile:mood==='calm'?smile*.5:0,
   arms:{L:arm(-1),R:arm(1)}}
}

// Absolute frames, 30 fps. Independent of render order.
export function studyPose(f){
 const e=(a,b)=>smooth(f,a,b),pulse=(a,b,c)=>e(a,b)-e(b,c)
 const walk=e(0,7)-e(46,58),phase=PI*f/14
 const sit=e(99,129)-e(149,177)
 const lap=e(122,137)-e(142,154)
 const wave=e(182,204)-e(228,251),beat=(f-204)*.34
 const look=e(61,75)-e(85,99)
 const blink=Math.max(...[63,91,122,168,215,249].map(t=>pulse(t-3,t,t+4)))
 const lean=pulse(95,114,132)+pulse(144,159,180)
 const feet={
  R:{z:-.72+.24*e(0,14)+.48*e(28,42),lift:.066*(pulse(0,7,14)+pulse(28,35,42))},
  L:{z:-.72+.48*e(14,28)+.24*e(42,56),lift:.066*(pulse(14,21,28)+pulse(42,49,56))}
 }
 // Ease into a constant centre velocity, then slow into the final plant.
 const t=MathUtils.clamp(f,0,56)
 const travel=-.72+.24*(t<14?t*t/392:t<42?t/14-.5:3-(56-t)**2/392)-.285*sit
 const swing=walk*.25*cos(phase-.17)
 return {travel,feet,shift:-.025*walk*sin(phase+.19)-.014*wave,drop:.010+.010*walk*cos(phase)**2+.313*sit+.022*lean*(1-sit),
  tilt:.045*walk+.29*lean+.03*sit+.011*sin(f*.084),twist:.045*walk*cos(phase)+.09*look,
  yaw:.52*look+.038*sin(f*.068)-.15*wave,pitch:.07*lean+.023*cos(f*.11),roll:.075*look-.08*wave+.022*walk*sin(phase-.17),
  gaze:[.36*(e(57,62)-e(65,76))-.32*(e(82,87)-e(90,99)),-.28*lean],
  emotion:look>.38?'curious':'neutral',
  blink,smile:.65*look+.95*wave,
  arms:{L:{grip:.12+.09*walk,swing:-swing+.31*sit+.055*lean,bend:.16+.725*sit-.094*lap,raise:.06-.01*sit,fold:-.79*lap,turn:-.95*lap},
        R:{grip:(.12+.09*walk)*(1-wave),swing:swing+.31*sit+.055*lean,bend:.16+.725*sit-.094*lap,raise:.06-.01*sit+1.17*wave,
        fold:-.79*lap+wave*(1.24+.146*sin(beat)),turn:-.95*lap+1.30*wave,wave:wave*(.25+.32*sin(beat-.44))}}}
}

import {solveSpatialLimb} from './volume-rig.js'

// Add an eye lead, then turn the head and shoulders. All times are absolute frames.
export function attentionPose(actor,pose,target,frame,{start=0,delay=0,duration=14}={}){
  if(!(duration>0))throw Error('Positive reaction duration required')
  const t=(frame-start-delay)/duration
  const eye=smooth(t,0,.28), head=smooth(t,.12,1), body=smooth(t,.38,1.38)
  const b=actor.bones
  const origin=new Vector3(pose.shift??0,b.hips.userData.restHeight??b.hips.position.y,pose.travel??0).add(b.spine.position).add(b.head.position)
  origin.y-=pose.drop??.014
  origin.y+=.19
  const d=actor.root.worldToLocal(target.clone()).sub(origin)
  const yaw=MathUtils.clamp(atan2(d.x,d.z),-1.05,1.05)
  const pitch=MathUtils.clamp(-atan2(d.y,hypot(d.x,d.z)),-.34,.42)
  const follow=actor.morphs.has('LookRight') ? .76 : 1
  return {...pose,yaw:MathUtils.lerp(pose.yaw??0,yaw*follow,head),
    pitch:MathUtils.lerp(pose.pitch??0,pitch*follow,head),
    twist:(pose.twist??0)+yaw*.31*body,
    tilt:(pose.tilt??0)+pitch*.14*body,
    gaze:[yaw*(eye-follow*head)/.48,-pitch*(eye-follow*head)/.32],
    smile:MathUtils.lerp(pose.smile??0,.72,smooth(t,.68,1.56))}
}

// Apply after the base pose. Target and elbow pole are world points, not directions.
export function reachWrist(actor,side,target,pole,tolerance=.012){
  const b=actor.bones,upper=b['arm'+side],lower=b['elbow'+side],hand=b['hand'+side]
  const position=node=>node.getWorldPosition(new Vector3())
  const root=position(upper),joint=position(lower)
  const chain=solveSpatialLimb(root,target,pole,root.distanceTo(joint),joint.distanceTo(position(hand)))
  function align(bone,end,goal){
    const direction=bone.parent.worldToLocal(goal.clone()).sub(bone.position).normalize()
    bone.quaternion.setFromUnitVectors(end.position.clone().normalize(),direction)
  }
  align(upper,lower,chain.joint)
  align(lower,hand,chain.tip)
  const gap=position(hand).distanceTo(target)
  return gap<=tolerance?[]:['wrist '+side+' target miss '+(gap*100).toFixed(1)+' cm']
}
