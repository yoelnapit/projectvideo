import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from '../engine/lib/three.module.js'
import {loadActor} from '../engine/glb-actor.js'
import {readFile} from 'node:fs/promises'
import {flight,planJump,jumpTrack} from '../engine/gravity.js'
import {raniDriver,standingPose} from '../engine/rani-motion.js'
import {inspectBlocking,motionAudit} from '../engine/stage-clearance.js'
import {createGhibliWorld} from '../engine/ghibli-env.js'
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b)
test('free flight is continuous and independent of frame rate',()=>{
 for(const g of [1.62,9.81]){
  const a=flight(.22,g)
  near(a.at(a.duration/2).height,.22)
  near(a.at(a.duration).height,0)
  near(a.at(.1).velocity-a.at(0).velocity,-.1*g)
  const at=fps=>planJump({takeoff:fps,height:.2},fps,g).pose({},fps*1.1)
  near(at(30).drop,at(60).drop)
 }
})
test('no hidden reversal during push-off and no jump while walking',()=>{
 const jump=planJump({takeoff:60,height:.19},60)
 const at=f=>jump.pose({},f).drop
 for(let f=55;f<=60;f++)assert.ok(at(f)>at(f+1))
 const delta=.00001
 near((at(60-delta)-at(60+delta))*30/delta,jump.arc.speed-(9.81+jump.arc.speed/Math.min(.16,.21/jump.arc.speed))*delta/240)
 assert.throws(()=>jumpTrack([{takeoff:60}],{startFrame:0,endFrame:61},{frames:120,fps:30}))
 assert.throws(()=>flight(-.1))
})
for(const name of ['Hana','Bento-V7','Rani-16.2'])test(name+' jump, landing and clearance',async t=>{
 const actor=await loadActor(new Scene(),new Response(await readFile(new URL('../../characters/humans/models/'+name+'.glb',import.meta.url))))
 t.after(()=>actor.dispose())
 const drive=raniDriver(actor),audit=motionAudit(),cast=[{name,actor}]
 const jump=planJump({takeoff:24,height:.2})
 for(let f=0;f<63;f++){
  const issues=drive(jump.pose(standingPose(actor,f),f))
  actor.root.updateMatrixWorld(true)
  assert.deepEqual([...issues,...inspectBlocking({humans:cast}),...audit(cast,[],f,0)],[],name+' '+f)
  for(const plant of Object.values(actor.plants))assert.ok(f>24&&f<jump.land*30?plant.lift>0:plant.lift===0)
 }
})
test('windmill rotates deterministically with unit scale clearance proxy',()=>{
 const world=createGhibliWorld(new Scene(),{landmark:'mill'})
 const mill=world.blockers.find(x=>x.name.startsWith('mill-')).node
 assert.deepEqual(mill.scale.toArray(),[1,1,1])
 const rotor=mill.parent.children.find(o=>o.isGroup)
 world.update(3);const z=rotor.rotation.z
 world.update(0);assert.notEqual(rotor.rotation.z,z)
 world.update(3);assert.equal(rotor.rotation.z,z)
})
