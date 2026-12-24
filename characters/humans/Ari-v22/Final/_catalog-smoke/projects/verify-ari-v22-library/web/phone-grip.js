import * as T from './lib/three.module.js'
const v=(...x)=>new T.Vector3(...x)
const unit=v(0,1,0)
export function phoneGrip(phone,{side=-1,skin='#ea996d',width=.202,height=.369,depth=.052}={}){
 if(![1,-1].includes(side)||![width,height,depth].every(x=>x>0&&Number.isFinite(x)))throw RangeError('Invalid handset')
 // Phone-local axes: screen faces -Z, back +Z. Contact patches are on the back and screen.
 const rig=new T.Group(),half=width/2,face=depth/2
 phone.add(rig)
 const mat=new T.MeshStandardMaterial({color:skin,roughness:.66})
 const sphere=new T.SphereGeometry(1,20,12),pads=[]
 function ellipsoid(center,size){
  const m=new T.Mesh(sphere,mat)
  m.position.copy(center);m.scale.copy(size);m.castShadow=m.receiveShadow=true;rig.add(m);return m
 }
 function bridge(a,b,r){
  const m=ellipsoid(a.clone().lerp(b,.5),v(r,a.distanceTo(b)/2+r*.62,r))
  m.quaternion.setFromUnitVectors(unit,b.clone().sub(a).normalize())
 }
 const wrist=v(side*(half+.009),-.141,-face-.054)
 const palm=v(side*(half-.018),-.084,-face-.046)
 ellipsoid(palm,v(.067,.086,.045))
 bridge(wrist,palm,.042)
 for(let j=0;j<4;j++){
  const y=.003-.034*j, r=.0159-.0008*j
  const a=v(side*(half+.024),y-.014,-face-.028)
  const b=v(side*(half+.022),y-.006,face+.012)
  const c=v(side*(half-.013),y,face+r+.001)
  bridge(palm.clone().add(v(0,y+.064,0)),a,r*1.06)
  bridge(a,b,r);bridge(b,c,r)
  const length=[.088,.101,.092,.069][j]
  const pad=ellipsoid(v(side*(half-length*.45),y+.004,face+r),v(length*.59,r,r))
  pad.rotation.z=-side*.102
  pads.push(pad)
 }
 const thumb=ellipsoid(v(side*.027,-.039,-face-.022),v(.078,.024,.022))
 thumb.rotation.z=-side*.67
 pads.push(thumb)
 let hidden
 function release(){if(hidden)hidden.visible=true;hidden=null;rig.visible=false}
 function bind(arm){
  if(arm.side!==side)throw RangeError('Wrong hand for phone grip')
  if(hidden&&hidden!==arm.palm)release()
  hidden=arm.palm;hidden.visible=false;rig.visible=true
 }
 function target(){return phone.localToWorld(wrist.clone())}
 function inspect(arm){
  const issues=[]
  if(arm.wrist.distanceTo(target())>.002||hidden!==arm.palm||arm.palm.visible||!rig.visible)issues.push('phone wrist')
  const inv=phone.matrixWorld.clone().invert()
  const q=v(),m=new T.Matrix4()
  for(const o of [...rig.children,...(arm.forearm?[arm.forearm]:[])]){
   o.updateWorldMatrix(true,false);m.multiplyMatrices(inv,o.matrixWorld)
   const a=o.geometry.attributes.position
   let min=Infinity
   for(let i=0;i<a.count;i++){
    q.fromBufferAttribute(a,i).applyMatrix4(m)
    const d=Math.max(Math.abs(q.x)-half,Math.abs(q.y)-height/2,Math.abs(q.z)-face)
    min=Math.min(min,d)
   }
   if(min<-.0015)issues.push('phone penetration '+rig.children.indexOf(o))
   if(pads.includes(o)&&min>.0015)issues.push('phone pad gap')
  }
  return issues
 }
 release()
 return {target,bind,release,inspect,rig}
}
