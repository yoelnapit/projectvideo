import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../engine/lib/three.module.js'
import {checkTabby} from '../engine/tabby.js'
import {studioLight,designs} from '../engine/studio.js'
import {human} from '../engine/human.js'
import {detail} from '../engine/surfaces.js'

test('cat size uses world transform, independent of camera and seat elevation',()=>{
 const parent=new T.Group(),root=new T.Group()
 parent.add(root);root.position.y=.58
 assert.ok(checkTabby(root,2.36,1.22).length)
 root.scale.setScalar(2.36*.215/1.188)
 assert.deepEqual(checkTabby(root,2.36,1.22),[])
 assert.ok(checkTabby(root,2.36,.7).length)
 parent.scale.x=2
 assert.ok(checkTabby(root,2.36,1.22).length)
 parent.scale.setScalar(2)
 assert.ok(checkTabby(root,2.36).length)
})
test('studio retains skin tint and shares linear maps across cast',()=>{
 const scene=new T.Scene(),rig=studioLight(scene,{shadowMap:{}})
 assert.ok(rig.look.cinematic)
 for(const design of Object.values(designs)){
  const {base}=human(scene,{x:0,side:1,color:'#517372',...design})
  rig.finishObject(base)
  const surfaces=new Set()
  let tinted=false
  base.traverse(o=>{
   const k=o.userData.surface
   if(!k)return
   surfaces.add(k)
   assert.equal(o.material.bumpMap,detail(k))
   assert.equal(o.material.roughnessMap,detail(k))
   for(const attr of Object.values(o.geometry.attributes))assert.ok(attr.array.every(Number.isFinite))
   if(o.material.vertexColors)tinted=o.geometry.attributes.color.count===o.geometry.attributes.position.count
  })
  assert.ok(tinted&&['skin','hair','cloth'].every(k=>surfaces.has(k)))
 }
})

import {catCoat} from '../engine/sculpt.js'
test('both paws meet the floor and share their leg surface',()=>{
 const body=new T.Group(),mat=new T.MeshStandardMaterial()
 catCoat(body,(parent,g,m)=>{const obj=new T.Mesh(g,m);parent.add(obj);return obj},mat,mat,()=>.37)
 const paws=body.children.filter(m=>m.name==='forepaw')
 assert.equal(paws.length,2)
 for(const m of paws){
  const box=new T.Box3().setFromObject(m)
  assert.ok(Math.abs(box.min.y)<1e-6&&box.max.y>.47)
  assert.ok(m.geometry.attributes.normal.array.every(Number.isFinite))
 }
})
test('waist seams stay closed through sitting and standing',()=>{
 for(const articulated of [true,false]){
  const actor=human(new T.Scene(),{articulated,x:0,side:1,color:'#284153'})
  for(const t of [0,.25,.5,.75,1]){
   const arms=actor.pose({dip:t*.38,steps:{1:{z:.43*t},[-1]:{z:.43*t}},seated:t,lookAt:new T.Vector3(0,2,3),grip:0,breath:0,lean:0,pitch:0,yaw:0,blink:0,accent:0,sway:0,open:0})
   for(const a of arms)assert.ok(a.forearm.geometry.attributes.position.array.every(Number.isFinite))
   const [l,r]=actor.legs.map(({pants})=>pants.geometry.attributes.position)
   for(let i=0;i<=24;i++){
    const a=new T.Vector3().fromBufferAttribute(l,l.count-48+i)
    const b=new T.Vector3().fromBufferAttribute(r,r.count-48+(48-i)%48)
    assert.ok(a.distanceTo(b)<1e-5)
   }
  }
 }
})
