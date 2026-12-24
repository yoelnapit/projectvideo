import test from 'node:test'
import assert from 'node:assert/strict'
import {blinkAt,standingPose} from '../engine/rani-motion.js'
import {validatePerformance} from '../engine/gesture.js'
import {Scene} from '../engine/lib/three.module.js'
import {loadActor} from '../engine/glb-actor.js'
import {readFile} from 'node:fs/promises'
test('idle and blinking follow seconds at different fps, including random access',async t=>{
 const actor=await loadActor(new Scene(),new Response(await readFile(new URL('../../characters/humans/models/Hana.glb',import.meta.url))))
 t.after(()=>actor.dispose())
 const a=standingPose(actor,64,{fps:30})
 assert.notDeepEqual(a,standingPose(actor,64,{fps:30,index:1}))
 assert.deepEqual(a,standingPose(actor,128,{fps:60}))
 assert.ok(blinkAt(1.14)>.95)
 assert.equal(blinkAt(1.14,1),0)
})
test('performance preflight catches silent staging errors',()=>{
 const check=(acting,frames=90)=>validatePerformance({acting,fps:30,frames,shots:[{end:90}]},['Hana-0'])
 const cue={start:0,end:40,R:'cup',lookAt:[1,1,2]}
 check({all:[cue]})
 for(const bad of [{Hanna:[cue]},{all:[cue,cue]},{all:[{...cue,R:'typo'}]},{all:[{...cue,R:{gesture:'cup',target:[0,1,2]}}]},{all:[{...cue,lookAt:[1]}]}])assert.throws(()=>check(bad))
 assert.throws(()=>check({},120))
})
