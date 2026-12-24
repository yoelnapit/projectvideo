import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Scene} from '../engine/lib/three.module.js'
import {loadActor} from '../engine/glb-actor.js'
import {dressCast} from '../engine/cast-design.js'
import {raniDriver} from '../engine/rani-motion.js'
import {fingerPose,actingCue} from '../engine/gesture.js'

test('gesture selection, release, independent typing and invalid targets',()=>{
 const cue=[{start:0,end:30,R:'type',emotion:'focused'}]
 const at=f=>actingCue({},cue,f)
 assert.equal(at(10).emotion,'focused')
 assert.deepEqual(fingerPose(at(0).arms.R),fingerPose())
 assert.notDeepEqual(fingerPose(at(12).arms.R),fingerPose(at(13).arms.R))
 assert.deepEqual(at(30),{})
 assert.throws(()=>fingerPose({gesture:'typo'}))
 assert.throws(()=>fingerPose({fingers:[1,2]}))
})
for(const name of ['Raka','Hana','Sora','Bento-V5','Bento-V6','Bento-V7'])test(name+' changes each finger, keeps opposite hand fixed, resets face and pose',async t=>{
 const actor=await loadActor(new Scene(),new Response(await readFile(new URL('../../characters/humans/models/'+name+'.glb',import.meta.url))))
 t.after(()=>actor.dispose())
 dressCast([{actor,name:name+'-0'}])
 const drive=raniDriver(actor)
 const position=id=>actor.meshes.find(m=>m.material.name===id).geometry.attributes.position.array
 const skin=position('SoftPeach'),mouth=position('MouthLine')
 drive({})
 const rest=skin.slice(),neutral=mouth.slice()
 drive({emotion:'sad'})
 assert.notDeepEqual(neutral,mouth)
 for(const side of ['L','R'])for(let i=0;i<5;i++){
  const fingers=fingerPose()
  fingers[i]=.94
  drive({arms:{[side]:{fingers}}})
  let max=0
  for(let j=0;j<skin.length;j+=3){
   const d=Math.hypot(skin[j]-rest[j],skin[j+1]-rest[j+1],skin[j+2]-rest[j+2])
   if(d>0)assert.equal(skin[j]>0,side==='R')
   max=Math.max(max,d)
  }
  assert.ok(max>.004&&max<.085,'digit '+i+' displacement '+max)
 }
 drive({})
 assert.deepEqual(rest,skin)
 assert.deepEqual(neutral,mouth)
})
