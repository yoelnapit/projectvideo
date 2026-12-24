import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Scene,Group} from '../engine/lib/three.module.js'
import {loadActor} from '../engine/glb-actor.js'
import {motionAudit,inspectBlocking} from '../engine/stage-clearance.js'
import {raniDriver,planWalk,naturalWalkPose,inspectHands} from '../engine/rani-motion.js'
test('Bento V7 motion, head turns, two leads, thin blockers and cuts',async t=>{
 const actor=await loadActor(new Scene(),new Response(await readFile(new URL('../../characters/humans/models/Bento-V7.glb',import.meta.url))))
 t.after(()=>actor.dispose())
 const drive=raniDriver(actor),humans=[{actor,name:'Bento'}],audit=motionAudit()
 for(const lead of ['L','R']){
  const plan=planWalk(actor,{lead,distance:1.24,frames:144})
  for(let f=0;f<=144;f++){
   const pose=naturalWalkPose({...plan,f})
   pose.pitch=.31*Math.sin(f*.069)
   pose.yaw=.58*Math.sin(f*.057)
   const issues=drive(pose)
   actor.root.updateMatrixWorld(true)
   assert.deepEqual([...issues,...inspectHands(actor),...inspectBlocking({humans}),...audit(humans,[],f,lead)],[],lead+f)
  }
 }
 const box={node:new Group(),name:'panel',min:[-.001,0,-3],max:[.001,3,3]}
 actor.root.position.x=-1
 assert.deepEqual(audit(humans,[box],0,1),[])
 actor.root.position.x=1
 const errors=audit(humans,[box],1,1)
 assert.ok(errors.some(v=>v.includes('crosses panel')))
 assert.ok(errors.some(v=>v.includes('jump')))
 actor.root.position.x=-1
 assert.deepEqual(audit(humans,[box],2,2),[])
})
