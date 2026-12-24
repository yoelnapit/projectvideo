import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {landings,mixSteps} from './recorded-steps.mjs'
import {naturalWalkPose} from '../engine/rani-motion.js'
import {inspectMeshSet} from '../engine/stage-clearance.js'
import * as T from '../engine/lib/three.module.js'
const feet=Array.from({length:85},(_,f)=>Object.entries(naturalWalkPose({f}).feet).map(([side,{lift,z}])=>({name:'Hana',side,lift,point:[0,lift,z],distance:3})))
test('walk uses actual landings and resets at cuts',()=>{
  assert.deepEqual(landings(feet).map(e=>e.frame),[21,42,63,84])
  assert.equal(landings(feet,[42]).length,3)
  const slide=structuredClone(feet)
  slide[2][1].point[0]+=.02
  assert.throws(()=>landings(slide),/slide/)
})
test('silent unless approved and matched, deterministic PCM',t=>{
  const dir=mkdtempSync(path.join(tmpdir(),'pv-steps-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const mix=()=>mixSteps(landings(feet),85,30,{enabled:true,surface:'earth',footwear:'boots'},dir)
  const blank=mix().wav
  assert.equal(blank.subarray(44).some(Boolean),false)
  const sample=Buffer.from(blank.subarray(0,2044))
  sample.writeUInt32LE(2036,4);sample.writeUInt32LE(2000,40);sample.writeInt16LE(20000,244)
  const files=[1,2,3].map(i=>({file:i+'.wav',source:'fixture',license:'fixture',surface:'earth',footwear:'boots',approved:true}))
  for(const {file} of files)writeFileSync(path.join(dir,file),sample)
  writeFileSync(path.join(dir,'recordings.json'),JSON.stringify(files))
  const actual=mix()
  assert.equal(actual.used.length,4)
  assert.ok(actual.wav.readInt16LE(244+21*3200)>0)
  assert.deepEqual(actual.wav,mix().wav)
})
test('garment vertex inside set prop',()=>{
  const root=new T.Mesh(new T.BoxGeometry(.2,.2,.2))
  const box={node:new T.Group(),min:[-.2,-.2,-.2],max:[.2,.2,.2]}
  const check=()=>inspectMeshSet([{actor:{root}}],[box])
  assert.equal(check().length,1)
  root.position.x=1;root.updateMatrixWorld()
  assert.deepEqual(check(),[])
})
