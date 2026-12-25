import {articulateHands,reachBeat} from './hand-rig.js'
import {fingerPose,legacyActing} from './gesture.js'
import {Vector3,MathUtils,Quaternion} from './lib/three.module.js'
const {sin,cos,PI,atan2,hypot,acos}=Math
const smooth=(v,a,b)=>MathUtils.smoothstep(v,a,b)
export function raniDriver(actor){
 const {bones:b,express}=actor
 for(const key of ['hips','head','spine',...['L','R'].flatMap(k=>['arm','elbow','hand','brow','thigh','shin','foot'].map(n=>n+k))])
  if(!b[key])throw Error('Missing Rani joint '+key)
 const sclera=actor.meshes.filter(o=>o.material.name==='Ivory').map(o=>[o.material,o.material.color.clone()])
 const digits=['Thumb','Index','Middle','Ring','Little']
 const acting=legacyActing(actor),jointDriver=articulateHands(actor)
 const advanced=actor.morphs.has("LookRight")
 const articulated=digits.every(n=>b[n+'L']&&b[n+'R'])
 const browY={L:b.browL.position.y,R:b.browR.position.y}
 const scale=actor.profile?.scale??1,posture=actor.profile?.dna?.posture??0
 if(!(scale>0&&Number.isFinite(scale)&&Number.isFinite(posture)))throw Error('Invalid body profile')
 const rest=b.hips.position.clone()
 b.hips.userData.restHeight=rest.y
 const height=b.hips.position.y+b.shinL.position.y+b.footL.position.y
 function pose({speech,face={},expressionWeight=1,asymmetry=0,checkFloor=false,leanRoll=0,frame=0,pelvisYaw=0,pelvisRoll=0,travel=0,drop=.014,shift=0,feet={},tilt=0,twist=0,yaw=0,pitch=0,roll=0,blink=0,smile=0,arms={},target=null,gaze=[0,0],emotion="neutral"}={}){
  actor.plants={}
  actor.checkFloor=checkFloor
  const issues=[]
  // The wider seat of the trousers needs less descent to meet the same bench.
  const build=actor.profile?.dna?.build??1
  drop-=.115*(build-1)*smooth(drop,.14,.31)
  shift*=scale;travel*=scale;drop*=scale
  tilt+=posture
  b.hips.position.copy(rest).add(new Vector3(shift,-drop,travel))
  b.hips.rotation.set(0,pelvisYaw,pelvisRoll,'YXZ')
  const inverse=b.hips.quaternion.clone().invert()
  b.spine.rotation.set(tilt,twist,leanRoll,'YXZ')
  b.spine.quaternion.premultiply(inverse)
  b.head.rotation.set(pitch-tilt,yaw-twist,roll-leanRoll,'YXZ')
  if(["sad","tired","focused","surprised"].includes(emotion))smile=0
  blink=MathUtils.clamp(blink+.44*(face.squint??0),0,1)
  acting?.face(smile,emotion,speech,asymmetry,expressionWeight,face)
  if(advanced){
   let [x,y]=gaze
   if(target){
    const d=b.head.worldToLocal(target.clone()).sub(new Vector3(0,.194*scale,.15*scale))
    if(!(d.z>0))issues.push('target behind face')
    x=Math.atan2(d.x,d.z)/.48
    y=Math.atan2(d.y,hypot(d.x,d.z))/.32
    if(hypot(x,y)>1.05)issues.push('turn head toward target')
   }
   if(!target){x+=.32*(face.eyeX??0);y+=.32*(face.eyeY??0)}
   const magnitude=hypot(x,y)
   if(!Number.isFinite(magnitude))throw RangeError('Invalid gaze')
   const w=(1-smooth(blink,.05,.92))/Math.max(1,magnitude)
   for(const [n,v] of Object.entries({Left:-x,Right:x,Up:y,Down:-y}))express('Look'+n,Math.max(0,v)*w)
   express('Frown',actor.morphs.has('TiredEyes')?0:emotion==='sad'?expressionWeight:0)
   if(actor.morphs.has('TiredEyes'))express('TiredEyes',(emotion==='tired'?.88:emotion==='focused'?.34:emotion==='angry'?.22:0)*expressionWeight*(1-blink))
   if(actor.morphs.has('EyesWide')){const e=expressionWeight*(1-blink);express('SquintLeft',(emotion==='skeptical'?.55:emotion==='amused'?.22:0)*e);express('SquintRight',(emotion==='skeptical'?.12:emotion==='amused'?.22:0)*e);express('EyesWide',(emotion==='surprised'?.8:emotion==='worried'?.25:0)*e)}
   if(emotion==='sad')smile=0
  }
  for(const o of actor.meshes)if(o.material.name==='Catchlight')o.visible=blink<.68
  for(const [m,color] of sclera)m.color.copy(color).multiplyScalar(1-.987*smooth(blink,.62,.98))
  // Budi's original V2 presents three native mouth shapes and two independent optical bones.
  // This opt-in adapter never modifies other cast, never darkens sclera, and doesn't emulate a missing mood key.
  if(actor.extras?.rigContract==='budi-v2'){
   const clamp01=v=>MathUtils.clamp(v,0,1);
   let [gx,gy]=gaze;
   if(target){
    const p=b.head.worldToLocal(target.clone()),center=b.eyeL.position.clone().add(b.eyeR.position).multiplyScalar(.5);
    const d=p.sub(center);gx=Math.atan2(d.x,d.z)/.18;gy=Math.atan2(d.y,Math.hypot(d.x,d.z))/.14;
   }else{gx+=face.eyeX??0;gy+=face.eyeY??0}
   const w=1-smooth(blink,.05,.92);
   for(const side of ['L','R'])b['eye'+side].rotation.set(-.14*MathUtils.clamp(gy,-1,1)*w,.18*MathUtils.clamp(gx,-1,1)*w,0,'YXZ');
   for(const id of ['sad','surprised','angry'])express(id,emotion===id&&!face.seal?expressionWeight:0);
   express('brow_furrow',emotion==='focused'?.42*expressionWeight:0);
   const [open=0,width=1]=speech??[],jaw=face.seal?0:clamp01(open+.48*(face.jaw??0));
   const wide=clamp01((width-1)/.4+(face.width??0)),round=clamp01((1-width)/.42+(face.pucker??0));
   express('mouth_open',jaw*(1-Math.max(wide,round)));
   express('mouth_wide',jaw*wide);express('mouth_round',jaw*round);
  }
  express('Blink',blink);express('Smile',smile)
  for(const k of ['L','R']){
   const s=k==='L'?-1:1
   const brow=({sad:.105,worried:.127,surprised:.074,angry:-.17,focused:-.074,curious:.066,skeptical:.12*s})[emotion]??0
   b['brow'+k].rotation.z=s*(.075*smile-.05*blink+expressionWeight*brow)
   const a=arms[k]||{}
   b['arm'+k].rotation.set(-(a.swing||0),0,s*(a.raise||0),'ZXY')
   b['elbow'+k].rotation.set(-(a.bend??.12),0,s*(a.fold||0),'ZXY')
   poseWrist(actor,k,a)
   {
    b['brow'+k].position.y=browY[k]
    if(emotion==='surprised')b['brow'+k].position.y+=.012*scale
    if(emotion==='sad')b['brow'+k].rotation.z=-s*.22
    if(emotion==='angry')b['brow'+k].rotation.z=s*.29
    if(emotion==='worried')b['brow'+k].rotation.z=-s*.20
    if(['skeptical','confused'].includes(emotion)&&k==='R')b.browR.position.y+=.012*scale
    if(emotion==='curious'&&k==='L')b.browL.position.y+=.009*scale
    if(emotion==='tired'||emotion==='focused')b['brow'+k].rotation.z=s*(emotion==='focused'?.135:-.14)
   }
   const browBone=b['brow'+k]
   browBone.position.y=browY[k]+(browBone.position.y-browY[k])*expressionWeight+.009*scale*(face['browLift'+k]??0)
   browBone.rotation.z=MathUtils.lerp(s*(.075*smile-.05*blink),browBone.rotation.z,expressionWeight)+s*.16*(face['browTilt'+k]??0)
   if(actor.morphs.has('EyesWide')){browBone.position.y=Math.min(browBone.position.y,browY[k]+.006*scale);browBone.rotation.z=MathUtils.clamp(browBone.rotation.z,-.21,.21)}
   let curls=fingerPose(a,k)
   if(a.reach){
    const {weight,target,pole,lift,curl,open}=reachBeat(a.reach,frame)
    if(weight>0){
     const point=b['hand'+k].getWorldPosition(new Vector3()).lerp(target,weight)
     point.y+=lift
     const guide=b['elbow'+k].getWorldPosition(new Vector3()).lerp(pole,weight)
     issues.push(...reachWrist(actor,k,point,guide))
    }
    const relaxed=fingerPose(),spread=fingerPose({gesture:'open'})
    curls=curls.map((v,j)=>MathUtils.lerp(MathUtils.lerp(relaxed[j],spread[j],open),v,MathUtils.smootherstep(curl,[.17,.04,0,.07,.13][j],1)))
   }
   if(!articulated)acting?.bend(k,curls)
   if(jointDriver)jointDriver(k,curls,a.gripDiameter)
   else if(articulated){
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
   // When seated low, solve lateral displacement with hip yaw before
   // banking. Near-horizontal thighs otherwise produce a singular roll.
   const yawMix=(1-smooth(dy,.065*scale,.21*scale))*smooth(dz,.08*scale,.18*scale)
   const yawLeg=yawMix*(atan2(dx,dz)-Math.asin(MathUtils.clamp(span/Math.max(1e-8,hypot(dx,dz)),-1,1)))
   const lateral=dx*cos(yawLeg)-dz*sin(yawLeg),forward=dz*cos(yawLeg)+dx*sin(yawLeg)
   const projected=yawMix===1?dy:Math.sqrt(Math.max(0,dy*dy+lateral*lateral-span*span))
   const bank=yawMix===1?0:atan2(lateral,dy)-atan2(span,projected)
   const d=hypot(forward,projected),angle=atan2(forward,projected)
   const phi=acos(MathUtils.clamp((d*d-l1*l1-l2*l2)/(2*l1*l2),-1,1))
   const upper=angle+atan2(l2*sin(phi),l1+l2*cos(phi))
   thigh.rotation.set(atan2(shin.position.z,-shin.position.y)-upper,yawLeg,bank,'YZX')
   shin.rotation.x=phi+atan2(foot.position.z,-foot.position.y)-atan2(shin.position.z,-shin.position.y)
   foot.quaternion.copy(thigh.quaternion).multiply(shin.quaternion).invert()
   thigh.quaternion.premultiply(inverse)
   const footPitch=feet[k]?.pitch??0
   if(footPitch)foot.rotateX(footPitch)
   if(feet[k]?.bank)foot.rotateZ(feet[k].bank)
   if(feet[k]) actor.plants[k]={lift:feet[k].contactHeight==null?lift:feet[k].contactHeight*scale}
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
 const build=actor.profile?.dna?.build??1
 const armRelax=.24-atan2(elbow.x,-elbow.y)+Math.max(0,build-1)*.53
 if(!Number.isFinite(leg+armRelax)||leg<=0)throw Error('Invalid walk proportions')
 return {leg,armRelax,stepLen:leg*.55,lift:leg*.085}
}

// Seconds-based body mechanics. A slow transfer between support legs,
// independent breathing and a delayed arm response keep both feet planted.
export function standingPose(actor,frame,{fps=30,index=0,seed=0}={}){
 const {leg,armRelax}=walkProfile(actor)
 const t=frame/fps,phase=(seed%31)*.17+index*2.39
 const cycle=t*(1.61+.12*sin(phase))+phase+.19*sin(t*.78+phase)
 const breath=sin(cycle)-.13*cos(2*cycle)
 const u=t/(2.52+.24*cos(phase))+phase
 const half=Math.floor(u),side=half%2?-1:1
 const weight=side*(1-2*MathUtils.smootherstep(u-half,.48,.91))
 const settle=1-weight*weight
 const arm=s=>({raise:armRelax+.012*s*weight,bend:.17+.032*sin(cycle-.46*s)+.034*settle,
   swing:.026*sin(cycle-.37)+.035*s*weight,turn:-.07+.025*breath,
   pitch:.025*sin(cycle-.8*s),wave:.023*cos(cycle-.6)})
 return {shift:leg*.036*weight,drop:.016+.004*settle-.002*breath,
  pelvisRoll:-.019*weight,twist:.028*weight+.009*breath,
  tilt:.014+.009*breath,roll:.017*weight+.009*cos(cycle-.55),
  yaw:.046*sin(t*1.19+phase),pitch:.013*cos(cycle-.41),
  arms:{L:arm(-1),R:arm(1)}}
}
export function blinkAt(seconds,index=0){
 const t=seconds+index*1.47
 let value=0
 for(const at of [1.07,4.92,5.22,9.83,13.2]){
  const dt=((t-at+32)%16+16)%16
  value=Math.max(value,smooth(dt,0,.063)*(1-smooth(dt,.073,.181)))
 }
 return value
}

// Choose compatible procedural stride profiles by desired cadence. Explicit
// overrides still win and archived plans keep their original stride count.
export const strideProfiles=[
 {id:'stroll',hz:1.72,armSwing:.245,clearance:.078},
 {id:'walk',hz:2.16,armSwing:.32,clearance:.085},
 {id:'brisk',hz:2.85,armSwing:.39,clearance:.098}
]
export function strideMatch(hz){
 const [a,b]=hz<2.16?strideProfiles.slice(0,2):strideProfiles.slice(1)
 const u=smooth(hz,a.hz,b.hz)
 return {armSwing:MathUtils.lerp(a.armSwing,b.armSwing,u),clearance:MathUtils.lerp(a.clearance,b.clearance,u)}
}
// Plan once per crossing. StepLen is a full same-foot stride. First and last are half strides.
export function planWalk(actor,{distance,frames,fps=30,startFrame=0,zStart=0,lead='R',...style}={}){
 if(!(Number.isFinite(distance)&&distance>0&&Number.isInteger(frames)&&frames>0&&fps>0&&['L','R'].includes(lead)))throw Error('Invalid walk plan')
 const profile=walkProfile(actor)
 if(style.slope!=null&&(!Number.isFinite(style.slope)||style.slope<0||style.slope>.16||style.rise))throw Error('Use a gentle uphill slope or stairs')
 const units=distance/(actor.profile?.scale??1)
 if(style.jog&&(style.slope||style.rise))throw Error('Jogging requires flat ground')
 const steps=Math.max(2,1+Math.round(2*units/(profile.stepLen*(style.jog?1.28:1))))
 if(frames/steps<fps*(style.jog?.235:.31))throw Error('Walk too fast: increase frames or shorten distance')
 const moving=style.sustain?frames:Math.min(frames,Math.round(steps*fps*(style.jog?.275:.55)))
 const match=strideMatch(steps*fps/moving)
 if(style.rise!=null&&(!Number.isFinite(style.rise)||style.rise<0||style.rise>.115))throw Error('Unsupported step rise')
 return {...profile,armSwing:match.armSwing,lift:profile.leg*match.clearance,...style,surfaceScale:actor.profile?.scale??1,lead,steps,stepLen:2*units/(steps-1),zStart,startFrame,endFrame:startFrame+moving,fps}
}

export function naturalWalkPose({
 f=0,fps=30,jog=false,rise=0,slope=0,surfaceScale=1,startFrame=0,endFrame=84,zStart=-.80,steps=4,stepLen=.26,lift=.056,
 armRelax=-.34,armSwing=.32,mood='cheerful',smile=.35,blinkFrames=[34,92,148],
 lookYaw=0,lookPitch=0,leg=.60,lead='R'
}={}){
 if(!Number.isInteger(steps)||steps<1||!(endFrame>startFrame&&leg>0))throw Error('Invalid gait')
 const clamp=x=>MathUtils.clamp(x,0,1)
 const raw=steps*clamp((f-startFrame)/(endFrame-startFrame))
 // Slight asymmetric cadence, locked endpoints and continuous phase speed.
 const local=(raw===steps||raw===0)?raw:raw+.024*sin(PI*raw)*(lead==='R'?1:-1)*sin(PI*raw/steps)**2
 const i=Math.min(steps-1,Math.floor(local)),u=local-i
 const sign=(lead==='R'?1:-1)*(i%2?-1:1)
 const phase=PI*local+(lead==='R'?0:PI)
 const env=smooth(local,0,.78)*smooth(steps-local,0,.86)
 const stride=stepLen*.5
 const amp=MathUtils.clamp(Math.abs(stepLen)/leg,.14,.72)
 const clock=f*30/fps
 const breath=sin(clock*.068+(lead==='R'?0:1.2))
 // Ease from rest over the first step and settle over the last, with continuous velocity.
 const progress=steps===1?.5*smooth(local,0,1):i===0?.5*u*u:
   i===steps-1?steps-1-.5*(1-u)**2:local-.5
 const travel=zStart+stride*progress
 // Double support before toe-off. Knee peaks before the shoe passes the planted ankle.
 const t=clamp((u-.13)/.87),arc=t>=1?0:sin(PI*t)
 const trailing=Math.max(0,i-1)*stride, planted=i*stride
 const goal=(i+1===steps?i:i+1)*stride
 const swing={z:zStart+MathUtils.lerp(trailing,goal,smooth(t,0,1)),
   lift:lift*arc**1.45*(1+.32*cos(PI*t))*(i===steps-1?.80:1),
   pitch:arc**1.5*(.255*cos(PI*t)+.045),out:.008}
 const support={z:zStart+planted,lift:0,pitch:0,out:.008}
 // Use absolute tread heights; plant metadata stays relative to the tread.
 let elevation=0
 if(rise){
  const h0=Math.max(0,i-1)*rise,h1=Math.min(steps-1,i+1)*rise
  support.lift=i*rise;support.contactHeight=0
  swing.contactHeight=swing.lift
  swing.lift+=MathUtils.lerp(h0,h1,smooth(t,0,.54))
  swing.z=MathUtils.lerp(zStart+trailing,zStart+goal,smooth(t,.29,1))
  elevation=MathUtils.lerp(h0,i*rise,smooth(u,.07,.78))
 }
 if(slope){
  for(const foot of [support,swing]){
   foot.contactHeight=foot.lift
   foot.lift+=slope*(foot.z-zStart+.18/surfaceScale)
   foot.pitch-=Math.atan(slope)
  }
  elevation=slope*(travel-zStart+.18/surfaceScale)
 }
 const run=jog?env:0
 const flight=.031*run*Math.max(0,1-((u-.78)/.19)**2)**2
 if(jog){support.lift+=flight;swing.lift+=flight+.034*run*arc*arc}
 const feet=sign>0?{R:swing,L:support}:{L:swing,R:support}
 // Cushion faster contacts with more knee flexion and a delayed upper body.
 const cadence=steps*fps/(endFrame-startFrame)
 const impulse=env*(i===0?1-u:i===steps-1?-u:0)*MathUtils.clamp(cadence/2.4,.45,1.25)
 const inertia=.052*impulse
 const impact=env*MathUtils.clamp((cadence-1.4)/1.7,0,1)*Math.max(0,cos(2*phase-.83))**3
 const load=env*sin(phase-.19)
 const reach=env*cos(phase-.15)
 const shift=-leg*.044*load+.003*(1-env)*breath
 const twist=-.14*amp*reach+.009*(1-env)*sin(clock*.045)
 const arm=(side)=>{
   const wave=side*(cos(phase-.28)+.061*sin(phase*2-.82))
   const swing=env*armSwing*amp*(1.48+.56*run)*wave*(side>0?.97:1.03)
   return {raise:armRelax+.018*env*sin(phase*2-.52),swing:swing+.011*breath,
     bend:.15+1.02*run+env*(.075+.065*side*cos(phase-.68))+.012*breath,
     fingers:[.17,.13,.19,.25,.32].map((v,j)=>v+.035*env*side*cos(phase-.62-j*.13)),
     fold:-.06,pitch:.074*env*side*sin(phase-.74),turn:-.04,wave:.016*load+.026*env*side*sin(phase-.98)}
 }
 const blink=blinkFrames.reduce((v,k)=>Math.max(v,smooth(f,k-3,k)-smooth(f,k,k+4)),0)
 return {travel,feet,shift,twist,pelvisYaw:.17*amp*reach,pelvisRoll:-.047*load,
   drop:-elevation-flight+.012*run+leg*(.025+.012*impact+env*(.008+.018*cos(2*phase-.74)+.008*(amp/.55)**2*cos(phase-.55)**6))+.0015*breath,
   tilt:.125*run+inertia+.009*breath+.022*impact+env*(.043+.009*sin(2*phase-.4)),
   yaw:lookYaw-.26*twist+.009*sin(clock*.052),
   pitch:lookPitch-.37*inertia-.017+.009*env*cos(2*phase-.96)+.008*cos(clock*.065),
   roll:.015*load+.009*sin(clock*.048),blink,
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
export function attentionPose(actor,pose,target,frame,{start=0,delay=0,duration=14,reactionSmile=pose.smile??0}={}){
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
  return {...pose,yaw:MathUtils.lerp(pose.yaw??0,yaw*follow+.18*(pose.yaw??0),head),
    pitch:MathUtils.lerp(pose.pitch??0,pitch*follow+.22*(pose.pitch??0),head),
    twist:(pose.twist??0)+yaw*.31*body,
    tilt:(pose.tilt??0)+pitch*.14*body,
    gaze:[yaw*(eye-follow*head)/.48+(pose.gaze?.[0]??0),-pitch*(eye-follow*head)/.32+(pose.gaze?.[1]??0)],
    smile:MathUtils.lerp(pose.smile??0,reactionSmile,smooth(t,.68,1.56))}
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
  poseWrist(actor,side,wristState.get(hand)?.input??{})
  const gap=position(hand).distanceTo(target)
  return gap<=tolerance?[]:['wrist '+side+' target miss '+(gap*100).toFixed(1)+' cm']
}

// Standard human rigs use +Z toward the thumb. Resolve rotations in the
// forearm frame, not around world Y. The palm faces inward at rest.
const wristState=new WeakMap()
function basis(hand,side){
 const long=hand.position.clone().normalize()
 const thumb=new Vector3(0,0,1).addScaledVector(long,-long.z).normalize()
 const inward=long.clone().cross(thumb).multiplyScalar(side==='R'?1:-1)
 if(inward.lengthSq()<.99)throw Error('Invalid wrist frame '+side)
 return {long,thumb,inward}
}
function poseWrist(actor,side,{turn=0,wave=0,pitch=0}={}){
 if(![turn,wave,pitch].every(Number.isFinite))throw Error('Non-finite wrist controls')
 const hand=actor.bones['hand'+side],lower=actor.bones['elbow'+side]
 const {long,inward,thumb}=basis(hand,side),s=side==='R'?1:-1
 // Combined flexion and deviation share an elliptical motion budget.
 const flex=MathUtils.clamp(-wave,-.82,1.02)
 const deviation=MathUtils.clamp(-pitch,-.43,.30)
 const scale=1/Math.max(1,hypot(flex/(flex<0?.82:1.02),deviation/(deviation<0?.43:.30)))
 const direction=long.clone().addScaledVector(inward,Math.tan(flex*scale))
    .addScaledVector(thumb,Math.tan(deviation*scale)).normalize()
 hand.quaternion.setFromUnitVectors(long,direction)
 const roll=-s*MathUtils.clamp(turn,-1.28,1.32)
 lower.rotateOnAxis(long,roll)
 wristState.set(hand,{input:{turn,wave,pitch},wrist:hand.quaternion.clone(),elbow:lower.quaternion.clone()})
}
export function palmNormal(actor,side){
 const hand=actor.bones['hand'+side]
 return basis(hand,side).inward.applyQuaternion(hand.getWorldQuaternion(new Quaternion()))
}
export function inspectHands(actor,targets={}){
 const issues=[]
 for(const side of ['L','R']){
  const hand=actor.bones['hand'+side],elbow=actor.bones['elbow'+side]
  const expected=wristState.get(hand)
  const palm=palmNormal(actor,side)
  if(!expected||!(hand.quaternion.angleTo(expected.wrist)<.001&&elbow.quaternion.angleTo(expected.elbow)<.001)||
     !(Math.abs(palm.lengthSq()-1)<.001)||hand.matrixWorld.determinant()<=0)
   issues.push('Unverified wrist rotation '+side)
  if(targets[side]&&!(palm.dot(targets[side].clone().normalize())>.65))
   issues.push('Palm faces away from intended contact '+side)
 }
 return issues
}
