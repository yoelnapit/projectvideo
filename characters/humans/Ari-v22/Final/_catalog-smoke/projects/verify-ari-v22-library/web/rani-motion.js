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
 const height=b.hips.position.y+b.shinL.position.y+b.footL.position.y
 function pose({travel=0,drop=.014,shift=0,feet={},tilt=0,twist=0,yaw=0,pitch=0,roll=0,blink=0,smile=0,arms={},target=null,gaze=[0,0],emotion="neutral"}={}){
  const issues=[]
  // The wider seat of the trousers needs less descent to meet the same bench.
  const build=actor.profile?.dna?.build??1
  drop-=.115*(build-1)*smooth(drop,.14,.31)
  shift*=scale;travel*=scale;drop*=scale
  tilt+=posture
  b.hips.position.copy(rest).add(new Vector3(shift,-drop,travel))
  b.spine.rotation.set(tilt,twist,0,'YXZ')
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
   const dy=b.hips.position.y+thigh.position.y-height-lift,dz=z-travel
   const l1=hypot(shin.position.y,shin.position.z),l2=hypot(foot.position.y,foot.position.z)
   const span=shin.position.x+foot.position.x,dx=span-shift+(feet[k]?.out??0)*s*scale
   const projected=Math.sqrt(dy*dy+dx*dx-span*span)
   const bank=atan2(dx,dy)-atan2(span,projected)
   const d=hypot(dz,projected),angle=atan2(dz,projected)
   const phi=acos(MathUtils.clamp((d*d-l1*l1-l2*l2)/(2*l1*l2),-1,1))
   const upper=angle+atan2(l2*sin(phi),l1+l2*cos(phi))
   thigh.rotation.set(atan2(shin.position.z,-shin.position.y)-upper,0,bank,'ZXY')
   shin.rotation.x=phi+atan2(foot.position.z,-foot.position.y)-atan2(shin.position.z,-shin.position.y)
   foot.quaternion.copy(thigh.quaternion).multiply(shin.quaternion).invert()
   const footPitch=feet[k]?.pitch??0
   if(footPitch)foot.rotateX(footPitch)
   const at=actor.root.worldToLocal(foot.getWorldPosition(new Vector3()))
   if(!(Math.abs(at.x-thigh.position.x-dx-shift)<.001&&Math.abs(at.y-height-lift)<.001&&Math.abs(at.z-z)<.001))issues.push('ankle reach '+k)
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
export function naturalWalkPose({
 f=0,startFrame=0,endFrame=84,zStart=-.80,steps=4,stepLen=.26,lift=.056,
 armRelax=-.34,armSwing=.38,mood='cheerful',smile=.35,blinkFrames=[34,92,148],
 lookYaw=0,lookPitch=0
}={}){
 const span=Math.max(1,endFrame-startFrame)
 const perStep=span/Math.max(1,steps)
 const local=MathUtils.clamp(f-startFrame,0,span)
 const walkEnv=smooth(f,startFrame,startFrame+Math.min(12,perStep*.60))
  -smooth(f,endFrame-Math.min(14,perStep*.70),endFrame+3)
 const s=Math.max(0,Math.min(1,walkEnv))
 const pulse=(x,a,b,c)=>smooth(x,a,b)-smooth(x,b,c)

 // Zero-slip planted foot stepping with clean ground clearance & subtle toe-off / heel-strike ankle roll
 let rZ=zStart,lZ=zStart,rLift=0,lLift=0,rPitch=0,lPitch=0
 let endRZ=zStart,endLZ=zStart
 for(let i=0;i<steps;i++){
  const a=i*perStep,b=(i+1)*perStep
  const isFirst=i===0,isLast=i===steps-1
  const dist=stepLen*(isFirst||isLast?.5:1)
  const u=smooth(local,a,b)
  const tSwing=MathUtils.clamp((local-a)/perStep,0,1)
  const inSwing=local>a&&local<b?1:0
  const arc=Math.sin(PI*tSwing)
  const pitch=inSwing*(-.14*Math.sin(PI*MathUtils.clamp(tSwing/.44,0,1))+.12*Math.sin(PI*MathUtils.clamp((tSwing-.48)/.52,0,1)))
  if(i%2===0){
   rZ+=dist*u;endRZ+=dist
   rLift=Math.max(rLift,lift*(arc**1.12)*inSwing)
   rPitch+=pitch
  }else{
   lZ+=dist*u;endLZ+=dist
   lLift=Math.max(lLift,lift*(arc**1.12)*inSwing)
   lPitch+=pitch
  }
 }

 const totalDist=(endRZ+endLZ)*.5-zStart
 const uT=local/span
 const travel=zStart+totalDist*(.16*(uT*uT*(3-2*uT))+.84*uT)

 // Phase: 0..PI = Right foot swinging forward (Left planted); at PI Right is forward -> Left arm forward, Right arm back!
 const phase=PI*(local/perStep)
 const idle=1-s
 const breath=sin(f*.068)
 const bounce=s*(.014*(.5-.5*cos(2*phase-.25)))
 // Subtle graceful weight transfer onto the planted foot (-X = Left foot during 0..PI, +X = Right foot during PI..2*PI)
 const shift=-s*(.018*sin(phase))+idle*.005*sin(f*.042)
 // Synchronized torso counter-twist: at phase=PI (Right leg forward, Left arm forward), twist > 0 brings Left shoulder forward!
 const twist=s*(-.082*cos(phase-.10))+idle*.014*sin(f*.045)
 const tilt=s*(.042+.012*sin(2*phase))+.010*breath
 const headLag=phase-.42

 // Biomechanically synchronized counter-swing arms with palms facing thighs (ZERO penguin palms!), gentle elbow flex, & soft wrist drag
 const swL=s*(-armSwing*cos(phase-.14))+idle*.018*breath
 const swR=s*( armSwing*cos(phase-.14))+idle*.018*breath
 const normL=swL/Math.max(.01,armSwing)
 const normR=swR/Math.max(.01,armSwing)
 const bendL=.14+s*(.18*Math.max(0,normL)+.04*Math.max(0,-normL))+idle*.02*breath
 const bendR=.14+s*(.18*Math.max(0,normR)+.04*Math.max(0,-normR))+idle*.02*breath
 const wristL=s*(-.08*sin(phase-.50))
 const wristR=s*( .08*sin(phase-.50))
 const blink=blinkFrames.length?Math.max(...blinkFrames.map(t=>pulse(f,t-3,t,t+4))):0
 const moodSmile=mood==='cheerful'?smile:mood==='calm'?smile*.5:0

 return {
  travel,
  drop:.018+bounce+idle*.002*(.5+.5*breath),
  shift,
  feet:{
   R:{z:rZ,lift:rLift,pitch:rPitch,out:.008},
   L:{z:lZ,lift:lLift,pitch:lPitch,out:.008},
  },
  tilt,
  twist,
  yaw:lookYaw-twist*.65+s*.022*sin(headLag)+idle*.018*sin(f*.052),
  pitch:lookPitch-.020+s*.018*cos(2*headLag)+.012*cos(f*.065),
  roll:s*.026*sin(headLag)+idle*.014*sin(f*.048),
  blink,
  smile:moodSmile,
  arms:{
   L:{raise:armRelax,swing:swL,bend:bendL,fold:-.08,pitch:wristL,turn:-.04,wave:0},
   R:{raise:armRelax,swing:swR,bend:bendR,fold:-.08,pitch:wristR,turn:-.04,wave:0},
  }
 }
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
