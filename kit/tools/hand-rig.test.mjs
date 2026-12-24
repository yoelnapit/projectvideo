import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Scene,Vector3} from '../engine/lib/three.module.js'
import {loadActor} from '../engine/glb-actor.js'
import {raniDriver,inspectHands,planWalk,naturalWalkPose} from '../engine/rani-motion.js'
import {actingCue} from '../engine/gesture.js'
import {reachBeat} from '../engine/hand-rig.js'

async function rig(t){
 const data=await readFile(new URL('../../characters/humans/models/Rani-16.2.glb',import.meta.url))
 const a=await loadActor(new Scene(),new Response(data))
 t.after(()=>a.dispose())
 return a
}
test('weighted bind, mirror, joint reset and idempotent initialization',async t=>{
 const a=await rig(t)
 const drive=raniDriver(a)
 raniDriver(a)
 const sk=a.meshes[0].skeleton
 assert.equal(sk.bones.length,47)
 const weights=new Set()
 for(const mesh of a.meshes){
  const {skinIndex:i,skinWeight:w}=mesh.geometry.attributes
  for(let j=0;j<i.count;j++){
   let sum=0
   for(let k=0;k<4;k++){
    const v=w.getComponent(j,k)
    sum+=v
    if(v>.01)weights.add(i.getComponent(j,k))
   }
   assert.ok(Math.abs(sum-1)<.001)
  }
 }
 assert.equal(weights.size,47)
 for(const grip of [1,0]){
  drive({arms:{L:{grip},R:{grip}}})
  for(const id of ['IndexMiddle','ThumbDistal','RingDistal']){
   const l=a.bones[id+'L'].rotation.z,r=a.bones[id+'R'].rotation.z
   assert.equal(l+r,0)
   assert.equal(l>0,!!grip)
  }
 }
})
test('world reach locks, releases and survives random seeks',async t=>{
 const a=await rig(t),drive=raniDriver(a),b=a.bones
 drive({})
 const wrist=()=>b.handR.getWorldPosition(new Vector3())
 const rest=wrist(),goal=rest.clone().add(new Vector3(.035,.18,.23))
 const cue=[{start:0,end:40,R:{gesture:'cup',target:goal.toArray(),pole:[.55,.77,.14]}}]
 const run=f=>{
  assert.deepEqual(drive(actingCue({},cue,f)),[])
  assert.deepEqual(inspectHands(a),[])
  return wrist()
 }
 const samples=Array.from({length:40},(_,f)=>run(f))
 for(let f=11;f<=28;f++)assert.ok(samples[f].distanceTo(goal)<.001)
 for(let f=39;f>=0;f--){
  assert.ok(run(f).distanceTo(samples[f])<1e-7)
  if(f)assert.ok(samples[f].distanceTo(samples[f-1])<.075)
 }
 assert.ok(samples[39].distanceTo(rest)<1e-7)
 assert.throws(()=>reachBeat({},1))
})
test('extra shot time becomes a hold, intentional sustained walks opt in',async t=>{
 const a=await rig(t)
 const spec={distance:.84,frames:300}
 const plan=planWalk(a,spec)
 assert.ok(plan.endFrame<150)
 assert.equal(planWalk(a,{...spec,sustain:true}).endFrame,300)
 const at=(fps,f)=>naturalWalkPose({...planWalk(a,{...spec,fps,frames:fps*10}),f})
 assert.ok(Math.abs(at(30,15).travel-at(60,30).travel)<.006)
 assert.ok(Math.abs(at(30,299).travel-.84)<1e-6)
})
