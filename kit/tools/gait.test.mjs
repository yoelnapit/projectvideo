import test from 'node:test'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {checkRig} from './check-rig.mjs'
import {naturalWalkPose} from '../engine/rani-motion.js'

test('walk settles, double supports, rolls toe then heel, preserves endpoints',()=>{
 const at=f=>naturalWalkPose({f,startFrame:0,endFrame:100,steps:5,zStart:0,stepLen:.30})
 assert.equal(at(0).travel,0)
 assert.equal(at(100).travel,.60)
 assert.ok(at(1).travel<at(30).travel-at(29).travel)
 assert.equal(at(22).feet.L.lift,0)
 assert.ok(at(27).feet.L.pitch>0 && at(36).feet.L.pitch<0)
 assert.ok(at(23).drop>at(31).drop)
 assert.ok(at(30).shift>0 && at(50).shift<0)
 assert.ok(at(40).pelvisYaw*at(40).twist<0)
 assert.deepEqual(at(32),at(32))
})
for(const name of ['Hana','Sora','Raka','Ibu','Ari','Rani-16.2']){
 test(name+' both leading feet and support lock',async()=>{
  const report=await checkRig(fileURLToPath(new URL('../../characters/humans/models/'+name+'.glb',import.meta.url)))
  assert.ok(report.maxSlipMm<1)
 })
}
