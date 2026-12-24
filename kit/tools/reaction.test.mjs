import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Scene,Vector3} from '../engine/lib/three.module.js'
import {loadActor} from '../engine/glb-actor.js'
import {raniDriver,standingPose,inspectHands} from '../engine/rani-motion.js'
import {bakeReaction,reactionTrack} from '../engine/active-ragdoll.js'
import {inspectBlocking,motionAudit,inspectFloor} from '../engine/stage-clearance.js'
async function load(t,name){
 const a=await loadActor(new Scene(),new Response(await readFile(new URL('../../characters/humans/models/'+name+'.glb',import.meta.url))))
 t.after(()=>a.dispose())
 return a
}
for(const name of ['Bento-V7','Hana','Raka','Rani-16.2','Sora','Ibu','Ari'])test(name+' balance, seat and recovery',async t=>{
 const actor=await load(t,name),drive=raniDriver(actor)
 const humans=[{actor,name}],audit=motionAudit()
 for(const [kind,side] of [['stumble','L'],['fall','R']]){
  const track=bakeReaction(actor,{kind,side,start:0})
  const planted={}
  for(let f=0;f<=Math.ceil(track.finish);f++){
   const base=standingPose(actor,f),p=track.apply(base,f)
   const issues=drive(p)
   actor.root.updateMatrixWorld(true)
   // Test both the low posture and limb extension against actual deformed geometry.
   issues.push(...inspectBlocking({humans}),...inspectHands(actor),...audit(humans,[],f,kind))
   assert.deepEqual(issues,[],name+' '+kind+' '+f)
   for(const k of ['footL','footR']){
    const pos=actor.bones[k].getWorldPosition(new Vector3())
    planted[k]??=pos
    assert.ok(pos.distanceTo(planted[k])<.001)
   }
   if(f>=track.finish)assert.equal(p,base)
  }
 }
 assert.ok(inspectFloor(actor,.1).length)
})
test('repeatable physics across fps, direction of time and gravity',async t=>{
 const a=await load(t,'Bento-V7')
 raniDriver(a)
 const at=(fps,gravity=9.81)=>bakeReaction(a,{start:0,kind:'fall'},{fps,gravity})
 const x=at(30),y=at(60)
 assert.ok(at(30,1.62).impact>x.impact)
 for(let f=78;f>=0;f--)assert.deepEqual(x.apply({},f),y.apply({},f*2))
 const cues=[{start:0,kind:'fall'}]
 assert.throws(()=>reactionTrack(a,cues,{frames:10,fps:30}))
 assert.throws(()=>reactionTrack(a,cues,{frames:120,fps:30},{startFrame:1,endFrame:70}))
 assert.throws(()=>reactionTrack(a,cues,{frames:120,fps:30},null,[{R:'cup',start:1,end:15}]))
})
