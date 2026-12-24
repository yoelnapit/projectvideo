import {Vector3,Matrix4,Quaternion,Euler,Mesh,SphereGeometry,MeshStandardMaterial,Group} from './lib/three.module.js'
const V=(...p)=>new Vector3(...p), M=()=>new Matrix4()
const {sin,cos,PI,abs,max,min}=Math, tau=2*PI
const clamp=(v,a=0,b=1)=>min(b,max(a,v))
const ease=x=>{x=clamp(x);return x*x*x*(10+x*(6*x-15))}
const pulse=(x,a,b,c,d)=>ease((x-a)/(b-a))-ease((x-c)/(d-c))
const rotation=(x,y,z)=>M().makeRotationFromEuler(new Euler(x,y,z,'YXZ'))
const translate=p=>M().makeTranslation(p.x,p.y,p.z)
const around=(p,r,offset=V())=>translate(p.clone().add(offset)).multiply(r).multiply(translate(p.clone().negate()))
const styles={
 Miso:[.72,0,0xe6893a,.78],Biscuit:[.99,.008,0xc27942,1.05],Frost:[1.23,.039,0x556377,.88]
}

// A finite straight clip. Swing arcs connect fixed ground positions, including starts and stops.
export function petStep(mode,u,cycles=2){
 if(!['walk','run'].includes(mode)||!Number.isInteger(cycles)||cycles<1||!Number.isFinite(u))throw Error('Invalid gait')
 const run=mode==='run',swing=run?.62:.39,stride=run?.322:.207
 const offsets=run?[0,.5,.5,0]:[.25,.75,.5,0]
 const end=cycles-1+max(...offsets)+swing,t=clamp(u)*end
 const ramp=min(.45,end/2)
 function distance(x){
  x=clamp(x,0,end)
  if(x<ramp)return stride*x*x/(2*ramp)
  if(x>end-ramp)return stride*(end-ramp)-(end-x)**2*stride/(2*ramp)
  return stride*(x-ramp/2)
 }
 const z=distance(t),feet={}
 offsets.forEach((offset,i)=>{
  const k=clamp(Math.floor(t-offset),0,cycles-1)
  const x=clamp((t-offset-k)/swing)
  const a=k===0?0:distance(k+offset-(1-swing)/2)
  const b=k===cycles-1?distance(end):distance(k+offset+(1+swing)/2)
  feet[['L','R','hindL','hindR'][i]]={z:a+(b-a)*ease(x)-z,y:(run?.048:.028)*sin(PI*x)**2,planted:x===0||x===1}
 })
 return {feet,z,t,amount:pulse(t,0,ramp,end-ramp,end),duration:end*(run?.39:.68)}
}

function faceControl(mesh){
 const g=mesh.geometry,pos=g.attributes.position,base=pos.array.slice()
 const box=g.boundingBox,center=box.getCenter(V()),radius=box.getSize(V()).multiplyScalar(.5)
 const side=Math.sign(center.x)
 return (blink,mood,dx,dy)=>{
  for(let i=0;i<pos.count;i++){
   const j=3*i,x=base[j],y=base[j+1],z=base[j+2]
   const u=(x-center.x)/radius.x,v=(y-center.y)/radius.y
   const falloff=clamp(1-u*u-v*v)
   const arch=(mood==='happy'?.21:mood==='sad'?-.17:0)*(1-u*u)
   const slant=(mood==='alert'?.18:mood==='sad'?-.19:0)*side*u
   const open=mood==='happy'?.76:mood==='sad'?.85:1
   pos.setXYZ(i,x+radius.x*dx*.22*falloff,
    center.y+radius.y*(arch+slant+v*open*(1-.965*blink)+dy*.17*falloff*(1-blink)),z)
  }
  pos.needsUpdate=true
 }
}

// The V4 sitting sculpt ends at the haunch. Add folding hocks and pads for weight-bearing poses.
function hind(root,s,colour,cat){
 const group=new Group(),sphere=new SphereGeometry(1,24,16)
 root.add(group);group.scale.setScalar(s)
 const fur=new MeshStandardMaterial({color:colour,roughness:.92}),cream=new MeshStandardMaterial({color:cat?colour:0xf4dfbb,roughness:.9})
 function part(m){
  const o=new Mesh(sphere,m);o.castShadow=o.receiveShadow=true;group.add(o);return o
 }
 const up=V(0,1,0)
 const legs=[1,-1].map(side=>{
  const calf=part(fur),ankle=part(fur),pad=part(cream)
  const toes=[-1,0,1].map(()=>part(cream))
  function span(o,a,b,r){
   const d=b.clone().sub(a)
   o.position.lerpVectors(a,b,.5);o.scale.set(r,d.length()/2+.009,r)
   o.quaternion.setFromUnitVectors(up,d.normalize())
  }
  return (stand,foot,hip)=>{
   const weight=ease(stand/.36)
   const heel=foot.clone().add(V(0,.022,-.015))
   const hock=heel.clone().lerp(hip,.43).add(V(0,0,-.038*stand))
   span(calf,hip,hock,.033*weight);span(ankle,hock,heel,.021*weight)
   pad.scale.set(.033*weight,.022*weight,.046*weight)
   pad.position.copy(foot);pad.position.y+=pad.scale.y
   toes.forEach((toe,i)=>{
    toe.scale.set(.012*weight,.014*weight,.019*weight)
    toe.position.copy(foot).add(V((i-1)*.018*weight,.014*weight,.034*weight))
   })
  }
 })
 return {group,legs}
}

export function petDriver(actor,id){
 if(!Object.hasOwn(styles,id))throw Error('Expected Miso, Biscuit or Frost')
 const [s,up,colour,tempo]=styles[id],{root,bones:b,meshes}=actor
 const P=(x,y,z)=>V(x*s,y*s,z*s)
 root.updateWorldMatrix(true,false)
 root.updateMatrixWorld(true)
 const inv=root.matrixWorld.clone().invert(),bind={},local={},seq=[]
 root.traverse(o=>{
  if(!o.isBone)return
  seq.push(o);bind[o.name]=inv.clone().multiply(o.matrixWorld);local[o.name]=o.matrix.clone()
 })
 if(!b.PawL||!b.HipL||!b.Head||abs(bind.Head.elements[13]-(.213+up)*s)>.004)throw Error('Incompatible V4 rig')
 const point=n=>V().setFromMatrixPosition(bind[n])
 // Neckwear must follow the neck, not the rotating torso in the standing pose.
 for(const mesh of meshes.filter(o=>/^(Neckwear|Rolled_collar)/.test(o.name))){
  const index=mesh.skeleton.bones.indexOf(b.Charm||b.Head)
  const ids=mesh.geometry.attributes.skinIndex
  for(let i=0;i<ids.count;i++)ids.setX(i,index)
  ids.needsUpdate=true
 }
 const rear=hind(root,s,colour,id==='Miso')
 const eyes=meshes.filter(o=>/^eye\d*$/.test(o.name)).map(faceControl)
 if(eyes.length!==2)throw Error('Missing eye surfaces')
 const centre=point('Head')
 const noseMesh=meshes.find(o=>o.name.startsWith('Leather_nose'))||meshes.find(o=>o.name==='hood')
 const noseBox=noseMesh.geometry.boundingBox
 const nose=id==='Miso'?P(0,.293,.162):noseBox.getCenter(V()).setZ(noseBox.max.z)
 const restEyes=P(0,.34+up,.138)
 const anchors={},feet={}
 // Select a real surface vertex on the leading edge of each front pad.
 const mouth=meshes.filter(o=>/^(Chin|Smile|Tongue)/.test(o.name))
 for(const o of mouth)o.userData.restMouth=o.geometry.attributes.position.array.slice()
 const pads={}
 for(const side of ['L','R']){
  const sign=side==='L'?1:-1
  const target=P(sign*.049,.021,id==='Miso'?.14:.167)
  let best=Infinity
  for(const mesh of meshes.filter(o=>/^(Toe|forepaw)/.test(o.name))){
   const p=V()
   for(let i=0;i<mesh.geometry.attributes.position.count;i++){
    mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld).applyMatrix4(inv)
    if(p.distanceToSquared(target)<best){
     best=p.distanceToSquared(target);pads[side]=p.clone()
    }
   }
  }
 }
 const parentBind=bind.Move.clone().multiply(local.Move.clone().invert())
 for(const o of seq)o.matrixAutoUpdate=false
 function pose({mode='sit',progress=0,time=0,cycles=2,origin=V(),yaw=0,target=null,emotion='neutral',blink=null,tilt=0,turn=0,nod=0,wag=.5,reach=null,lick=0,scratch=0,jaw=0,lean=0,pivot=0,distance=null}={}){
  if(!['sit','rise','stand','walk','run','jump','settle'].includes(mode)||!['neutral','happy','alert','sad','curious'].includes(emotion))throw Error('Unknown pet cue')
  if(![progress,time,yaw,tilt,turn,nod,wag,lick,scratch,jaw,lean,pivot,distance??0,...origin.toArray(),...(target?.toArray()||[]),blink??0].every(Number.isFinite))throw Error('Non-finite cue')
  if(reach&&(!['L','R'].includes(reach.side)||!reach.target?.isVector3||![...reach.target.toArray(),reach.weight??1].every(Number.isFinite)))throw Error('Invalid paw target')
  const t=clamp(progress),stand=mode==='sit'?0:mode==='rise'?ease(t):mode==='settle'?1-ease(t):1
  const gait=mode==='walk'||mode==='run'?petStep(mode,t,cycles):null
  const jump=mode==='jump',flight=jump?clamp((t-.22)/.54):0
  const air=4*.148*flight*(1-flight)
  const squat=jump?pulse(t,0,.16,.18,.32)+pulse(t,.67,.81,.83,1):0
  const stride=gait?.amount||0,phase=tau*(gait?.t||0),clock=tau*time*tempo
  if(gait&&distance!==null){
   const ratio=distance/petStep(mode,1,cycles).z
   if(ratio<.7||ratio>1.3)throw Error('Stride outside range')
   gait.z*=ratio
   for(const foot of Object.values(gait.feet))foot.z*=ratio
  }
  const swivel=pivot*ease(t)
  function stepAround(p,lead){
   if(!pivot)return V()
   const u=clamp(t*4-(lead?0:.5),0,3.5),k=Math.floor(u)
   const angle=pivot*ease((k+ease((u-k)*2))/4)-swivel
   const v=p.clone().applyAxisAngle(V(0,1,0),angle).sub(p)
   v.y=.033*sin(PI*clamp((u-k)*2))**2
   return v
  }
  const advance=gait?.z??(.34*flight)
  root.position.copy(origin).add(P(0,air,advance).applyAxisAngle(V(0,1,0),yaw))
  root.rotation.set(0,yaw+swivel,0)
  root.updateWorldMatrix(true,false)
  const issues=[],delta={}
  const sway=.007*stride*sin(phase),bob=.005*stride*(1-cos(2*phase))-.025*squat
  const lift=P(sway,.021*stand+bob,.05*stand+.024*lean)
  const breath=.003*sin(clock*.48)
  const chestPivot=P(0,.198+up,.024)
  const chest=around(chestPivot,rotation(.91*stand,0,0).scale(V(1+breath,1,1+breath)),lift)
  delta.Chest=chest
  if(b.Breath)delta.Breath=chest
  let lookX=0,lookY=0
  if(target){
   const d=root.worldToLocal(target.clone()).sub(restEyes).sub(lift)
   lookX=Math.atan2(d.x,d.z);lookY=Math.atan2(d.y,Math.hypot(d.z,d.x))
   if(abs(lookX)>1.25||abs(lookY)>1.28)issues.push('target outside gaze range')
  }
  const pitch=clamp(nod+.46*lick-.77*lookY+.011*sin(clock*.48)+.055*stride*sin(2*phase)-.10*sin(tau*flight),-.88,.52)
  const heading=clamp(turn+.8*lookX,-.92,.92)
  const roll=tilt-.2*scratch+(emotion==='curious'?.19:0)+sway
  const head=around(centre,rotation(pitch,heading,roll),lift)
  delta.Head=head
  for(const side of ['L','R']){
   const sign=side==='L'?1:-1,n='Ear'+side
   if(b[n])delta[n]=head.clone().multiply(around(point(n),rotation(.06*stride*sin(phase*2-.6),0,sign*((emotion==='sad'?.21:0)+.043*sin(clock*.81+sign*.2)))))
  }
  if(b.Tongue)delta.Tongue=head.clone().multiply(around(point('Tongue'),rotation(.13*sin(clock*1.9)-.42*lick,0,0)))
  if(b.Charm)delta.Charm=around(point('Charm'),rotation(.06*stride*sin(phase),0,.08*sin(clock)*wag),lift)
  const tail=around(point('Tail'),rotation(0,.34*wag*sin(clock*1.55),.18*stand),P(-.04*stand,.106*stand+bob,-.098*stand))
  delta.Tail=tail
  delta.TailTip=tail.clone().multiply(around(point('TailTip'),rotation(0,.23*wag*sin(clock*1.55-.74),0)))
  rear.group.visible=stand>0||scratch>0
  for(const mesh of mouth){
   const a=mesh.geometry.attributes.position,rest=mesh.userData.restMouth
   for(let i=0;i<a.count;i++){
    const j=i*3
    const factor=mesh.name.startsWith('Smile')?clamp((s*(.263+up)-rest[j+1])/(s*.01)):1
    a.setXYZ(i,rest[j],rest[j+1]-factor*jaw*.027*s,rest[j+2]+(mesh.name.startsWith('Smile')?.007:0)*jaw*s)
   }
   a.needsUpdate=true
  }
  for(const [i,side] of ['L','R'].entries()){
   const sign=i?-1:1
   const step=gait?.feet[side],back=gait?.feet['hind'+side]
   const tuck=sin(PI*flight)**2
   const shift=P(0,(step?.y||0)+.05*tuck,(step?.z||0)-.032*tuck)
   shift.add(stepAround(V(sign*.049,0,.115),i===0).multiplyScalar(s))
   const pad=pads[side].clone()
   if(lick&&i===0)shift.lerp(P(-.041,.165+.009*sin(19*time),.015),lick)
   if(reach?.side===side){
    const desired=root.worldToLocal(reach.target.clone()).sub(pad)
    if(desired.length()>.156*s||desired.y<0)issues.push('paw reach '+side)
    desired.y=max(0,desired.y)
    shift.lerp(desired.clampLength(0,.156*s),ease(reach.weight??1))
   }
   anchors['paw'+side]=root.localToWorld(pad.add(shift))
   delta['Paw'+side]=translate(shift)
   const shoulder=point('Arm'+side),wrist=point('Paw'+side)
   const start=shoulder.clone().applyMatrix4(chest),end=wrist.clone().add(shift)
   const a=wrist.clone().sub(shoulder),d=end.clone().sub(start)
   const q=new Quaternion().setFromUnitVectors(a.clone().normalize(),d.clone().normalize())
   const align=new Quaternion().setFromUnitVectors(V(0,1,0),a.clone().normalize())
   const stretch=M().makeRotationFromQuaternion(align).scale(V(1,d.length()/a.length(),1)).multiply(M().makeRotationFromQuaternion(align.invert()))
   delta['Arm'+side]=translate(start).multiply(M().makeRotationFromQuaternion(q)).multiply(stretch).multiply(translate(shoulder.negate()))
   const offset=V(-sign*.009*stand,.092*stand+bob+.33*(back?.y||0),-.109*stand+.34*(back?.z||0))
   delta['Hip'+side]=translate(offset.clone().multiplyScalar(s))
   const hindFoot=V(sign*.064,(back?.y||0)+.042*tuck,-.065-.102*stand+(back?.z||0)+.03*tuck)
   hindFoot.add(stepAround(V(sign*.064,0,-.167),i===1))
   const rub=i===0?scratch:0
   if(rub){
    const contact=P(.192,.284+.024*sin(23*time),-.043).applyMatrix4(head).divideScalar(s)
    hindFoot.lerp(contact.sub(V(0,.022,0)),rub)
   }
   rear.legs[i](max(stand,rub),hindFoot,V(sign*.063,.052,-.062).add(offset))
   feet[side]=root.localToWorld(P(sign*.049,0,.115).add(shift))
   feet['hind'+side]=root.localToWorld(hindFoot.multiplyScalar(s))
  }
  const world={}
  for(const o of seq){
   const parent=world[o.parent.name]||parentBind
   const absMatrix=delta[o.name]?delta[o.name].clone().multiply(bind[o.name]):parent.clone().multiply(local[o.name])
   world[o.name]=absMatrix
   o.matrix.copy(parent).invert().multiply(absMatrix)
   o.matrixWorldNeedsUpdate=true
  }
  root.updateMatrixWorld(true)
  const close=clamp(blink??pulse((time*tempo%3.7+3.7)%3.7,1.4,1.47,1.5,1.59))
  eyes.forEach(fn=>fn(close,emotion,clamp(lookX,-1,1),clamp(lookY,-1,1)))
  for(const [n,p] of Object.entries({nose,eyes:restEyes,crown:P(0,id==='Frost'?.473:.482+up,0)}))
   anchors[n]=root.localToWorld(p.clone().applyMatrix4(head))
  return {issues,feet:{...feet},anchors:{...anchors},planted:gait?.feet,airborne:air>0}
 }
 const dispose=actor.dispose.bind(actor)
 actor.dispose=()=>{rear.group.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});dispose()}
 return pose
}

// Compile adjacent clips once. Timing is in seconds, with absolute sampling for seeks.
// The stage can translate/rotate the whole straight track by parenting the actor.
export function petTrack(actor,id,clips,{origin=V(),yaw=0}={}){
 if(!Array.isArray(clips)||!clips.length||!Object.hasOwn(styles,id))throw Error('Invalid track')
 const scale=styles[id][0]
 let duration=0,standing=!['rise','sit'].includes(clips[0].mode),cursor=origin.clone()
 const shots=clips.map(({mode,seconds,cycles=2})=>{
  const moving=mode==='walk'||mode==='run'
  const gait=moving?petStep(mode,1,cycles):null
  const length=seconds??gait?.duration??({jump:.65,rise:.82,settle:.87,sit:1,stand:1})[mode]
  if(!Number.isFinite(length)||length<=0||!['rise','settle','sit','stand','jump','walk','run'].includes(mode))throw Error('Invalid clip')
  if(standing===['sit','rise'].includes(mode))throw Error('Insert rise or settle before '+mode)
  const entry={start:duration,origin:cursor.clone(),length,mode,cycles}
  cursor.add(V(0,0,scale*(gait?.z??(mode==='jump'?.34:0))).applyAxisAngle(V(0,1,0),yaw))
  duration+=length
  standing=!['settle','sit'].includes(mode)
  return entry
 })
 const pose=petDriver(actor,id)
 return {duration,end:cursor,sample(seconds,acting={}){
  if(!Number.isFinite(seconds))throw Error('Invalid sample time')
  const time=clamp(seconds,0,duration)
  const shot=shots.find(s=>time<s.start+s.length)||shots.at(-1)
  const {mode,cycles,origin,start,length}=shot
  return pose({...acting,mode,cycles,origin,yaw,time,progress:(time-start)/length})
 }}
}

// Pick a skin vertex on the hand facing the approaching animal, after posing the human.
export function handSurface(actor,side,from){
 const bone=actor.bones['hand'+side]
 if(!bone||!from?.isVector3)throw Error('Expected a Rani hand and world approach point')
 actor.root.updateMatrixWorld(true)
 let best=Infinity,result=null
 const p=V(),wrist=bone.getWorldPosition(V())
 for(const mesh of actor.meshes){
  if(!mesh.isSkinnedMesh)continue
  const slot=mesh.skeleton.bones.indexOf(bone)
  if(slot<0)continue
  const {skinIndex,skinWeight}=mesh.geometry.attributes
  for(let i=0;i<skinIndex.count;i++){
   for(let k=0;k<4;k++){
    if(skinIndex.getComponent(i,k)!==slot||skinWeight.getComponent(i,k)<.5)continue
    mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld)
    const distance=p.distanceToSquared(from)
    if(distance<best&&p.distanceTo(wrist)<.16){best=distance;result=p.clone()}
    break
   }
  }
 }
 if(!result)throw Error('No hand surface found')
 return result
}
