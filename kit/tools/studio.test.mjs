import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Group,Vector3,Mesh,BoxGeometry,MeshToonMaterial} from '../engine/lib/three.module.js'
import {human} from '../engine/human.js'
import {castDesign,similarCast,designs,actingBeat,eyeMark,checkLook,studioLight,trackEyes} from '../engine/studio.js'
const v=(...a)=>new Vector3(...a)
const pose={grip:0,yaw:0,pitch:0,blink:0,accent:0,lean:0,sway:0,open:0,breath:0,aim:1}
test('pose samples settle, stagger and seek deterministically',()=>{
 const sample=f=>actingBeat(f,10,17)
 const target=sample(17)
 assert.ok(target.eyes>target.head && target.head>target.torso && target.torso>target.hand)
 assert.equal(sample(-20).hand,0);assert.equal(sample(62).follow,1)
 assert.deepEqual(sample(17),target)
 assert.throws(()=>actingBeat(1,0,0))
})
test('cast silhouettes differ with identical fabric and skin',()=>{
 const list=Object.values(designs)
 for(const [i,a] of list.entries()){
  assert.equal(similarCast(a,{...a,color:'red'}),true)
  for(const b of list.slice(i+1))assert.equal(similarCast(a,b),false)
 }
 assert.throws(()=>castDesign('other'))
})
test('eye lines survive mirrored blocking and detect reversed pupils',()=>{
 const scene=new Scene()
 for(const side of [-1,1]){
  const a=human(scene,castDesign('host',{x:0,side,color:'#ce4044',articulated:true}))
  a.base.rotation.y=.12*side
  const target=v(1.15*side,2.3,.95)
  a.pose({...pose,lookAt:target})
  assert.deepEqual(checkLook(a,target),[])
  assert.ok(eyeMark(a).y>1.5)
  a.pupils[0].position.x=a.eyes[0].position.x-.02*side
  assert.ok(checkLook(a,target).length)
  assert.ok(checkLook(a,v(0,1,-5)).length)
 }
})
test('custom creature follows changing world targets',()=>{
 const s=new Scene(),h=new Group(),eye=new Group(),pupil=new Group()
 s.add(h);h.add(eye);eye.add(pupil)
 for(let sign of [-1,1]){
  h.rotation.set(0,0,0)
  trackEyes(h,[eye],[pupil],v(sign,-.5,1),{rx:.05,ry:.04,depth:.08})
  assert.ok(sign*pupil.position.x>0&&pupil.position.y<0)
 }
})
test('lighting preserves original material and can reduce set brightness',()=>{
 const s=new Scene(),renderer={shadowMap:{}},mat=new MeshToonMaterial()
 const a=new Mesh(new BoxGeometry(),mat);s.add(a)
 const rig=studioLight(s,renderer)
 rig.finishObject(a,{albedo:.45})
 assert.ok(a.material.isMeshStandardMaterial&&renderer.shadowMap.enabled)
 assert.equal(mat.color.r,1);assert.equal(a.material.color.r,.45)
 assert.ok(rig.key.castShadow&&rig.look.film>0)
})
