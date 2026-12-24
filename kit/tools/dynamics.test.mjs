import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {garmentTrack,identityMotion,carryBalance} from '../engine/motion-dynamics.js'
import {naturalWalkPose} from '../engine/rani-motion.js'
import {capturePose} from '../engine/body-control.js'
import {compile} from './compile-scene.mjs'
import {performanceTrack} from '../engine/performance-layer.js'
const read=f=>JSON.parse(fs.readFileSync(new URL('../motion/'+f+'.json',import.meta.url)))
test('recording library has real, bounded non-static tracks',()=>{
 for(const [name,spec] of Object.entries(read('index'))){
  const clip=read(name)
  assert.equal(clip.samples.length,spec.frames)
  assert.ok(clip.samples.every(row=>row.length===8&&row.every(Number.isFinite)))
  assert.ok(clip.samples.some(row=>Math.abs(row[6])>.05))
  assert.ok(Math.abs(capturePose({},clip,12,30).tilt)<=.32)
 }
})
test('spring and posture are seek-stable, mass transfers across hips',()=>{
 const spring=garmentTrack({name:'Bento'},{frames:180,fps:30},{startFrame:0,endFrame:90,steps:6})
 const seq=Array.from({length:180},(_,i)=>spring(i))
 assert.ok(Math.max(...seq)>.0001&&Math.max(...seq.map(Math.abs))<=.00601)
 assert.equal(seq[21],spring(21))
 const p=identityMotion({arms:{R:{swing:.4}}},{armScale:.8})
 assert.ok(p.arms.R.swing<.4)
 carryBalance(p,{mass:1},'R',1)
 assert.ok(p.shift<0&&p.drop>.014)
 assert.throws(()=>identityMotion({},{posture:1}))
})
test('jog has suspension, flat gait always has a planted shoe',()=>{
 let flight=0
 for(let f=0;f<60;f++){
  const sample=jog=>Math.min(...Object.values(naturalWalkPose({f,endFrame:60,steps:6,jog}).feet).map(v=>v.lift))
  assert.equal(sample(false),0)
  if(sample(true)>.001)flight++
 }
 assert.ok(flight>0)
})
test('partner gaze resolves, clips fade after walking',()=>{
 const actors=['A','B'].map(name=>({human:true,name}))
 const make=lookAtActor=>compile({fps:30},{beats:[{seconds:2,actions:[{actor:0,lookAtActor}]}]},actors)
 assert.throws(()=>make(0))
 const plan=make(1)
 assert.equal(plan.acting.A[0].lookAtActor,'B')
 const track=captures=>performanceTrack({name:'A',actor:{}},{...plan,captures},null,0)
 assert.deepEqual(track({A:{...read('walk'),start:0,gain:.3,span:30}})({},31),track({})({},31))
})
