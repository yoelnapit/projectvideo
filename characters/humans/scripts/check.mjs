import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {Scene} from './web/lib/three.module.js'
import {loadActor} from './web/glb-actor.js'
import {raniDriver,studyPose} from './web/rani-motion.js'
const data=await readFile(new URL('inputs/rani.glb',import.meta.url))
assert.ok(data.equals(await readFile(new URL('web/rani.glb',import.meta.url))))
globalThis.fetch=async()=>new Response(data)
const actor=await loadActor(new Scene(),'./rani.glb')
const pose=raniDriver(actor)
for(let f=0;f<255;f++)assert.deepEqual(pose(studyPose(f)),[],String(f))
console.log('255 poses OK',Object.keys(actor.bones).length,'bones',Array.from(actor.morphs.keys()))
actor.dispose()
