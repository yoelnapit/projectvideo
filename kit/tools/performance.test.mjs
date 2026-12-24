import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Group,Vector3} from '../engine/lib/three.module.js'
import {human} from '../engine/human.js'
import {motionPath,castDesign,similarCast} from '../engine/studio.js'
import {phoneGrip} from '../engine/phone-grip.js'
const v=(...a)=>new Vector3(...a)
const pose={grip:0,yaw:0,pitch:0,blink:0,accent:0,lean:0,sway:0,open:0,breath:0,lookAt:v(0,2,4)}
test('handset follows translated and rotated parents, both hands, all contact pads',()=>{
 for(const side of [-1,1]){
  const root=new Group(),phone=new Group()
  root.add(phone);root.rotation.y=.5;root.position.set(1,2,3)
  const grip=phoneGrip(phone,{side,depth:.062}),palm=new Group()
  for(let i=0;i<12;i++){
   phone.rotation.set(.45*Math.sin(i),-.8+i*.13,.2)
   const arm={wrist:grip.target(),side,palm}
   grip.bind(arm)
   assert.deepEqual(grip.inspect(arm),[])
   assert.equal(palm.visible,false)
   const thumb=grip.rig.children.at(-1),z=thumb.position.z
   thumb.position.z=z+.012
   assert.ok(grip.inspect(arm).some(s=>s.includes('penetration')))
   thumb.position.z=z-.012
   assert.ok(grip.inspect(arm).includes('phone pad gap'))
   thumb.position.z=z;arm.wrist.y+=.03
   assert.ok(grip.inspect(arm).includes('phone wrist'))
   grip.release();assert.ok(palm.visible)
  }
 }
})
test('cast changes height, mass, leg and shoe shapes independently of pigment',()=>{
 const widths=[],heights=[],soles=new Set()
 for(const id of ['librarian','host','baker']){
  const design=castDesign(id,{x:0,side:1,color:'#557788',articulated:true})
  const a=human(new Scene(),design)
  a.pose(pose)
  widths.push(a.base.getObjectByName('waist').scale.x)
  heights.push(a.head.getWorldPosition(v()).y)
  soles.add(design.shoes)
  assert.ok(a.tucked());assert.deepEqual(a.garmentHits(),[])
  assert.ok(similarCast(design,{...design,color:'#732028'}))
 }
 assert.ok(heights[0]>heights[1]&&heights[1]>heights[2])
 assert.ok(widths[0]<widths[1]&&widths[1]<widths[2])
 assert.equal(soles.size,3)
})
test('hand path is continuous in velocity even with unequal intervals',()=>{
 const path=motionPath([[0,0,0,0],[4,1,2,3],[19,3,2,1]])
 const h=.0001
 assert.ok(path(4).sub(path(4-h)).sub(path(4+h).sub(path(4))).length()/h<.0001)
 assert.deepEqual(path(4).toArray(),[1,2,3])
 assert.throws(()=>motionPath([[4,0,0,0],[4,0,0,0]]))
})
