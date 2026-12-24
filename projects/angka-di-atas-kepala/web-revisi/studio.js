import * as T from './lib/three.module.js'
import {printLook} from './print-look.js'
const {sin,cos,exp,PI}=Math
const clamp=T.MathUtils.clamp
const smooth=x=>T.MathUtils.smootherstep(x,0,1)
const vec=(...n)=>new T.Vector3(...n)

// Each channel samples absolute time. No dependence on the previous render.
export function actingBeat(frame,onset,duration=16,{anticipation=.09,overshoot=.07,delay=0}={}){
 if(![frame,onset,duration,anticipation,overshoot,delay].every(Number.isFinite)||duration<=0)throw RangeError('Invalid timing')
 const t=(frame-onset-delay)/duration
 const action=u=>smooth(u)-anticipation*sin(PI*clamp((u+.38)/.38,0,1))**2+
   overshoot*sin(PI*clamp((u-.65)/.79,0,1))**2
 return {eyes:smooth((t+.21)*4),head:action(t),torso:action(t-.19),
   hand:action(t-.32),follow:action(t-.51),blink:sin(PI*clamp((t+.12)*2.5,0,1))**2}
}

// Aim from the head pivot, in the coordinate system of its parent.
// Eye sockets, even on custom creatures, use local +Z as their optical axis.
export function directLook(head,target,{amount=1,turn=1.29,tilt=.61,share=.72,eyeHeight=0}={}){
 const local=head.parent.worldToLocal(target.clone()).sub(head.position)
 if(!(local.lengthSq()>1e-9))throw RangeError('No sight line')
 let yaw=Math.atan2(local.x,local.z),pitch=-Math.atan2(local.y,Math.hypot(local.x,local.z))
 pitch+=Math.asin(clamp(eyeHeight/local.length(),-.98,.98))
 const w=clamp(amount,0,1)
 const y=T.MathUtils.lerp(head.rotation.y,clamp(yaw*share,-turn,turn),w)
 const x=T.MathUtils.lerp(head.rotation.x,clamp(pitch*share,-tilt,tilt),w)
 head.rotation.set(x,y,head.rotation.z,'YXZ')
 return head.worldToLocal(target.clone())
}
export function eyeMark(actor){
 const a=actor.eyes
 return a[0].getWorldPosition(vec()).lerp(a[1].getWorldPosition(vec()),.5)
}
export function gazeOffset(point,origin,rx,ry){
 const p=point.clone().sub(origin)
 if(!Number.isFinite(p.lengthSq()))throw RangeError('Invalid gaze target')
 const scale=1/Math.max(.001,p.length())
 let x=p.x*scale*1.55,y=p.y*scale*1.55
 const n=Math.max(1,Math.hypot(x,y))
 return [rx*x/n,ry*y/n]
}
export function checkLook(actor,target,limit=1.08){
 const p=actor.head.worldToLocal(target.clone())
 return actor.eyes.flatMap((eye,i)=>{
  const d=p.clone().sub(eye.position).normalize()
  const pupil=actor.pupils[i]
  return d.z<cos(limit)||d.x*(pupil.position.x-eye.position.x)<-.0001||
   (pupil.position.y-eye.position.y)*d.y<-.0001?['gaze '+i]:[]
 })
}

// Custom sockets carry a local pupil and catchlight. Account for blink scaling.
export function trackEyes(head,sockets,pupils,target,{rx,ry,depth,curve=0,turn=.48,eyeHeight=0}){
 if(!sockets.length||sockets.length!==pupils.length||![rx,ry,depth].every(x=>x>0&&Number.isFinite(x)))throw RangeError('Invalid eye rig')
 directLook(head,target,{turn,eyeHeight,share:.65})
 sockets.forEach((eye,i)=>{
  const p=eye.worldToLocal(target.clone()).multiply(eye.scale)
  const [x,y]=gazeOffset(p,vec(),rx,ry)
  const r=(x/rx)**2+(y/ry)**2
  pupils[i].position.set(x,y,depth-curve*r)
  pupils[i].rotation.set(-.26*y/ry,.26*x/rx,0,'YXZ')
 })
}

// Structural differences are independent of palette. Assign deliberately per role.
export const designs=Object.freeze({
 host:{torsoWidth:1.17,torsoDepth:1.19,hipWidth:1.16,legMass:1.11,shoes:'slides',shoeColor:'#d65841',bun:true,faceWidth:1.06,build:1.05,age:48,outfit:'dress',collar:'rounded',jaw:1.06,nose:1.03,eyeGap:.092,eyeHeight:1,styleHair:'bun'},
 librarian:{stature:1.14,crown:.91,torsoWidth:.91,hipWidth:.95,torsoDepth:.94,legMass:.92,shoes:'boots',shoeColor:'#813e37',pantsCut:'taper',bun:false,faceWidth:.93,build:.95,age:57,outfit:'jacket',collar:'pointed',glasses:true,jaw:.81,nose:1.37,eyeGap:.084,eyeHeight:.75,styleHair:'bob'},
 baker:{stature:.875,crown:1.05,hipWidth:1.29,torsoWidth:1.39,torsoDepth:1.33,legMass:1.28,shoes:'trainers',shoeColor:'#c14434',pantsCut:'wide',bun:false,faceWidth:1.095,build:1.07,age:43,outfit:'hoodie',collar:'rounded',jaw:1.15,nose:.79,eyeGap:.105,eyeHeight:.87,styleHair:'curls'},
 tenant:{stature:1.07,torsoWidth:.96,hipWidth:.97,legMass:.93,shoes:'trainers',pantsCut:'taper',bun:false,faceWidth:.962,build:.96,age:29,outfit:'shirt',collar:'pointed',jaw:.91,nose:1.21,eyeGap:.094,eyeHeight:.93,styleHair:'sweep'}
})
for(const d of Object.values(designs))Object.freeze(d)
export function castDesign(id,overrides={}){
 if(!Object.hasOwn(designs,id))throw RangeError('Unknown design '+id)
 return {...designs[id],...overrides}
}
export function similarCast(a,b){
 return ['stature','torsoWidth','hipWidth','legMass','torsoDepth'].every(k=>Math.abs((a[k]??1)-(b[k]??1))<.065)||
   ['styleHair','outfit','collar','shoes','pantsCut'].filter(k=>a[k]!==b[k]).length<2||
   ['jaw','nose','eyeHeight','faceWidth'].every(k=>Math.abs((a[k]??1)-(b[k]??1))<.075)
}

// Install once in a fresh scene. Convert shared toon materials only once.
import {finishSurface} from './surfaces.js'
export function studioLight(scene,renderer,{night=true,span=3.7,mapSize=2048}={}){
 const key=new T.DirectionalLight(night?'#ffbc88':'#ffdab0',night?2.58:3.28)
 const fill=new T.HemisphereLight(night?'#a4bfff':'#cde5ff',night?'#754060':'#e8aaa0',night?.67:.82)
 const rim=new T.DirectionalLight(night?'#87caff':'#c2dbff',night?2.74:1.78)
 key.position.set(-5.4,4.9,2.65);key.target.position.set(0,1.4,0);rim.position.set(3.8,3.4,-3.5)
 const bounce=new T.DirectionalLight(night?'#a692ce':'#ffe4d4',night?.19:.37)
 bounce.position.set(1,-.12,4)
 scene.add(key,key.target,fill,rim,bounce)
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 key.castShadow=true;key.shadow.mapSize.set(mapSize,mapSize)
 Object.assign(key.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.15,far:16})
 key.shadow.camera.updateProjectionMatrix()
 key.shadow.radius=3.5;key.shadow.bias=-.0003;key.shadow.normalBias=.012
 const materials=new Map()
 function finishObject(root,{albedo=1,casts=true}={}){
  root.traverse(o=>{
   if(!o.isMesh||!o.material||Array.isArray(o.material)||o.material.isMeshBasicMaterial)return
   if(o.material.isMeshToonMaterial){
    const m=o.material
    const kind=o.userData.surface
    const id=m.uuid+':'+(kind||'plain')
    if(!materials.has(id)){
     const standard=new T.MeshStandardMaterial({color:m.color,map:m.map,roughness:.72,side:m.side,vertexColors:m.vertexColors})
     finishSurface(standard,kind)
     materials.set(id,standard)
    }
    o.material=materials.get(id)
   }
   if(o.material.isMeshStandardMaterial){
    if(albedo!==1&&!o.userData.studioGraded){
     const m=o.material.clone();m.color.multiplyScalar(albedo);o.material=m;o.userData.studioGraded=true
    }
    o.castShadow=casts&&!o.material.transparent
    o.receiveShadow=true
   }
  })
 }
 const look={...printLook,inkStrength:.038,creaseStrength:.012,printGrain:.012,halation:.085,
  sat:1.015,film:1,vig:.16,cinematic:true,lift:night?'#07051a':'#080303',cinf:3.2}
 return {key,rim,fill,bounce,look,finishObject}
}
// Nonuniform key times. Hermite tangents continue through moving keys, settle at ends.
export function motionPath(keys){
 if(keys.length<2||keys.some((p,i)=>p.length!==4||!p.every(Number.isFinite)||(i&&keys[i-1][0]>=p[0])))throw RangeError('Expected ascending [frame,x,y,z]')
 const points=keys.map(([,x,y,z])=>vec(x,y,z))
 const tangents=points.map((p,i)=>i&&i+1<points.length?
   points[i+1].clone().sub(points[i-1]).divideScalar(keys[i+1][0]-keys[i-1][0]):vec())
 return f=>{
  if(!Number.isFinite(f))throw RangeError('Invalid frame')
  let j=keys.findIndex(k=>k[0]>f)
  if(j<=0)return points[j<0?points.length-1:0].clone()
  const i=j-1,d=keys[j][0]-keys[i][0],t=(f-keys[i][0])/d
  return points[i].clone().lerp(points[j],t*t*(3-2*t))
    .addScaledVector(tangents[i],t*(t-1)*(t-1)*d).addScaledVector(tangents[j],t*t*(t-1)*d)
 }
}

