import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Scene} from '../engine/lib/three.module.js'
import {loadActor,parseActor} from '../engine/glb-actor.js'
import {raniDriver,studyPose} from '../engine/rani-motion.js'

test('GLB parser rejects non-binary input',()=>{
 assert.throws(()=>parseActor(new ArrayBuffer(20)),/GLB/)
})
test('Rani V16.1 roundtrip, absolute posing and sole locks',async t=>{
 const file=new URL('../../characters/humans/models/rani-base.glb',import.meta.url)
 const data=await readFile(file).catch(e=>{if(e.code!=='ENOENT')throw e})
 if(!data)return t.skip('Rani demo asset not installed')
 t.mock.method(globalThis,'fetch',async()=>new Response(data))
 const scene=new Scene()
 const actor=await loadActor(scene,'model.glb')
 assert.equal(Object.keys(actor.bones).length,17)
 assert.ok(actor.meshes.every(m=>m.isSkinnedMesh))
 const pose=raniDriver(actor)
 const snapshot=f=>{
  assert.deepEqual(pose(studyPose(f)),[])
  actor.root.updateMatrixWorld(true)
  return Object.values(actor.bones).flatMap(b=>b.matrixWorld.toArray())
 }
 const before=snapshot(214)
 for(let f=0;f<255;f++)assert.ok(snapshot(f).every(Number.isFinite))
 assert.deepEqual(before,snapshot(214))
 assert.ok(pose({feet:{L:{z:10}}}).length)
 assert.throws(()=>actor.express('missing',1))
 actor.dispose()
 assert.equal(scene.children.length,0)
})
