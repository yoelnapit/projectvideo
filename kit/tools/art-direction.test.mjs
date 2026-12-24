import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../engine/lib/three.module.js'
import {artDirection} from '../engine/art-direction.js'
import {wrapAngles} from '../engine/hand-rig.js'
import {naturalWalkPose} from '../engine/rani-motion.js'
import {compile} from './compile-scene.mjs'
test('cylinder curvature and digit length control distal flexion',()=>{
 const tight=wrapAngles(.08,.022,.93),wide=wrapAngles(.08,.084,.93)
 assert.ok(tight[2]>wide[2]&&tight[1]>wide[1])
 assert.deepEqual(wrapAngles(.08,.022,0),[0,0,0])
 assert.throws(()=>wrapAngles(.08,-.02,.2))
})
test('daylight replays without drift and respects baseline light',()=>{
 const scene=new T.Scene()
 scene.fog=new T.FogExp2('#fff',.02)
 const world={skyDome:new T.Mesh(),ground:new T.Mesh(),pathMesh:new T.Mesh()}
 const rig={key:new T.DirectionalLight(),fill:new T.HemisphereLight(),rim:new T.DirectionalLight(),look:{}}
 const grade=artDirection(scene,world,rig,{fps:30,daylight:[[0,1],[30,0]]})
 const sample=f=>{
  Object.assign(rig.look,{sat:1,halation:.2,gain:'#ffffff'})
  grade(f,{})
  return [rig.key.intensity,rig.fill.intensity,world.skyDome.material.color.getHex(),scene.fog.density]
 }
 const a=sample(15)
 assert.ok(sample(30)[0]<a[0]&&sample(0)[0]===1)
 assert.deepEqual(sample(15),a)
 assert.throws(()=>artDirection(scene,world,rig,{fps:30,daylight:[[1,1],[0,1]]}))
})
test('ramp follows continuous support normal and plant height',()=>{
 for(let f=0;f<90;f++){
  const p=naturalWalkPose({f,slope:.09,zStart:0})
  const fixed=Object.values(p.feet).find(v=>v.contactHeight===0)
  assert.ok(Math.abs(fixed.lift-.09*(fixed.z+.18))<1e-7)
  assert.ok(Math.abs(fixed.pitch+Math.atan(.09))<1e-7)
 }
})
test('character defaults merge and a carried object cannot change mass across cuts',()=>{
 const cast=[{name:'Bento-V7-0',human:true}]
 const base={fps:30,personality:{'Bento-V7-0':{energy:.3}}}
 const beat=mass=>({seconds:1,actions:[{actor:0,prop:{kind:'cup',mass}}]})
 const plan=compile(base,{beats:[beat(.3),beat(.3)],personality:{Bento:{fatigue:.5}}},cast)
 assert.deepEqual(plan.personality['Bento-V7-0'],{energy:.3,fatigue:.5})
 assert.throws(()=>compile(base,{beats:[beat(.3),beat(.6)]},cast),/mass/)
})
