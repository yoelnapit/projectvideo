import test from 'node:test'
import assert from 'node:assert/strict'
import {crossesRail,gripFault} from '../engine/hand-rig.js'
import {Scene} from '../engine/lib/three.module.js'
import {loadActor} from '../engine/glb-actor.js'
import {studioActor} from '../engine/acting-studio.js'
import {raniDriver,standingPose} from '../engine/rani-motion.js'
import fs from 'node:fs'

test('swept segment detects tunneling but permits tangency',()=>{
 const p=(x,y)=>({x,y,z:0})
 assert.ok(crossesRail(p(-.1,0),p(.1,0)))
 assert.ok(!crossesRail(p(-.1,.016),p(.1,.016)))
})
test('nearest contact alone cannot validate a grip',()=>{
 const r={kind:'cup',profile:true,pads:[0,0,0,0,4],gapMM:0,compressionMM:1,opposition:-.9}
 assert.equal(gripFault(r),'')
 assert.match(gripFault({...r,opposition:.1}),/thumb/)
 assert.match(gripFault({...r,pads:[0,4,4,4,4]}),/support/)
 assert.match(gripFault({...r,compressionMM:4}),/compression/)
})
test('Bento clears armrests during seating and after a seek',async()=>{
 const name='Bento-V7',scene=new Scene()
 const actor=await loadActor(scene,new Response(fs.readFileSync('characters/humans/models/'+name+'.glb')))
 const drive=raniDriver(actor)
 const g=studioActor(scene,{actor,name},{fps:30,frames:75,props:[{kind:'chair',start:0,end:75,actor:name,armrests:true,position:[.94,0,.35]}]})
 for(const f of [...Array(75).keys(),3,4,50]){
  drive(g.pose(standingPose(actor,f),f))
  scene.updateMatrixWorld(true)
  assert.deepEqual(g.update(f),[], 'frame '+f)
 }
})
