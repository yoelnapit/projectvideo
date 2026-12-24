import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {Scene,Vector3} from '../engine/lib/three.module.js'
import {buildCharacter,dna} from './character.mjs'
import {loadActor} from '../engine/glb-actor.js'
import {raniDriver,studyPose} from '../engine/rani-motion.js'
const dir=fileURLToPath(new URL('../../characters/humans/models/variants',import.meta.url))
test('character schema rejects unsafe names and unknown styles',()=>{
 for(const x of [{id:'../file'},{id:'ana',height:0},{id:'ana',eyes:NaN},{id:'ana',outfit:'missing'},{id:'ana',typo:5}])assert.throws(()=>dna(x))
})
test('16.3 lazy generation, reuse, scale and shared animation',async t=>{
 const spec=JSON.parse(await readFile(new URL('../../characters/humans/profiles/sari.json',import.meta.url)))
 let bytes
 t.mock.method(globalThis,'fetch',async()=>new Response(bytes))
 let prev
 for(const d of [spec,{id:'sample-tall',height:1.86,age:22,build:.9,hair:'crop',outfit:'fitted',shoes:'low',pants:'taper',face:.98,posture:-.02}]){
  const {file}=await buildCharacter(d,dir)
  assert.notEqual(file,prev);prev=file
  const hit=await buildCharacter(dna(d),dir)
  assert.ok(hit.cached&&hit.file===file)
  bytes=await readFile(file)
  const a=await loadActor(new Scene(),'profile.glb')
  assert.deepEqual(a.profile.dna,dna(d))
  assert.equal(Object.keys(a.bones).length,27)
  assert.equal(a.morphs.size,7)
  const pose=raniDriver(a),point=new Vector3()
  for(let f=0;f<255;f++){
   assert.deepEqual(pose(studyPose(f)),[],String(f))
   a.root.updateMatrixWorld(true)
   const shoe=a.meshes.find(o=>o.material.name==='Sole')
   let low=Infinity
   for(let i=0;i<shoe.geometry.attributes.position.count;i++){
    shoe.getVertexPosition(i,point).applyMatrix4(shoe.matrixWorld)
    low=Math.min(low,point.y)
   }
   if(f>=97&&f<180){
    const denim=a.meshes.find(o=>o.material.name==='Indigo denim')
    const scale=a.profile.scale
    let seat=Infinity
    for(let i=0;i<denim.geometry.attributes.position.count;i++){
     denim.getVertexPosition(i,point).applyMatrix4(denim.matrixWorld).divideScalar(scale)
     if(point.z<-.146&&point.z>-.564&&Math.abs(point.x)<.30)seat=Math.min(seat,point.y)
    }
    assert.ok(seat>=.2779&&(!(f>=130&&f<=145)||seat<=.285),'seat '+d.id+' '+f+' '+seat)
   }
   assert.ok(low>=-.0001&&low<.002,'floor '+f+' '+low)
  }
  pose({drop:0})
  a.root.updateMatrixWorld(true)
  let high=0
  for(const o of a.meshes){
   const pos=o.geometry.attributes.position
   for(let i=0;i<pos.count;i++){
    o.getVertexPosition(i,point).applyMatrix4(o.matrixWorld)
    high=Math.max(high,point.y)
   }
  }
  assert.ok(Math.abs(high-d.height)<.005,high+' vs '+d.height)
  for(const [k,ms] of a.morphs)assert.ok(ms.some(([o,i])=>o.geometry.morphAttributes.position[i].array.some(n=>Math.abs(n)>1e-5)),k)
  a.dispose()
 }
})
