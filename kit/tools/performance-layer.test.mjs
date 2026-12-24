import {test} from 'node:test'
import assert from 'node:assert/strict'
import {performanceTrack,secondary,gripLoad,selectTake} from '../engine/performance-layer.js'
import {stageLanes} from '../engine/body-control.js'
import {loadActor} from '../engine/glb-actor.js'
import {Scene} from '../engine/lib/three.module.js'
import {readFile} from 'node:fs/promises'
import {mkdtempSync,mkdirSync,writeFileSync,readdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {compile,cachedMotion} from './compile-scene.mjs'
import {scanMotion,spatialFilters} from './studio-run.mjs'
test('cast aliases resolve uniquely and BVH cache invalidates on source change',t=>{
 const root=mkdtempSync(path.join(tmpdir(),'pv-motion-'))
 t.after(()=>rmSync(root,{recursive:true,force:true}))
 mkdirSync(path.join(root,'inputs'))
 const recipe={beats:[{seconds:1,actions:[{actor:'Bento',emotion:'tired'}]}],personality:{Bento:{age:26}}}
 const cast=[{name:'Bento-V7-0',human:true}]
 assert.equal(compile({fps:30},recipe,cast).personality['Bento-V7-0'].age,26)
 assert.throws(()=>compile({fps:30},recipe,[...cast,{name:'Bento-V7-1',human:true}]))
 const tree=['Spine','Head','LeftArm','RightArm'].map(n=>'JOINT '+n+' { CHANNELS 3 Zrotation Xrotation Yrotation }').join('\n')
 for(const angle of [1,1,9]){
  const frames=Array(36).fill(0)
  frames[13]=angle
  writeFileSync(path.join(root,'inputs','a.bvh'),tree+'\nMOTION\nFrames: 3\nFrame Time: 0.1\n'+frames.join(' '))
  assert.ok(Math.abs(cachedMotion(root,'a.bvh').samples[1][0]-angle*Math.PI/180)<.0001)
 }
 assert.equal(readdirSync(path.join(root,'work','motion')).length,2)
})
test('matching, stable seek, fatigue and blended cues',()=>{
 const sample=speed=>({speed,samples:Array.from({length:60},()=>[speed*.13,0,0,0,0,0,0,0]),hz:30})
 const takes=[sample(0),sample(1)]
 assert.equal(selectTake(takes,.9),takes[1])
 const track=performanceTrack({name:'A',actor:{}},{fps:30,frames:90,personality:{A:{fatigue:.6}},captures:{A:{takes}}},{steps:3,stepLen:1,startFrame:0,endFrame:30},0)
 const p=track({},12)
 assert.ok(p.tilt>.12&&track({},45).tilt<.05)
 assert.deepEqual(track({},12),p)
})
test('swept segment between keys blocks a walk',()=>{
 const actor={root:new Scene()}
 stageLanes([{actor,name:'A'}],{walks:{A:{distance:2}},movingObstacles:[{radius:.11,path:[[0,.8,-1],[0,.8,3]]}]},[])
 assert.ok(Math.abs(actor.root.position.x)>.43)
})
test('adaptive grip and safe bounds',()=>{
 const a={gesture:'cup',bend:1},b={...a}
 gripLoad(a,{kind:'cup',mass:2,diameter:.05},'L',1)
 gripLoad(b,{kind:'cup',mass:.2,diameter:.09},'L',1)
 assert.ok(a.fingers[1]>b.fingers[1]&&a.bend<b.bend)
 assert.throws(()=>gripLoad(a,{kind:'cup',mass:10},'L',1))
})
test('Bento deformation is reversible on seek',async t=>{
 const actor=await loadActor(new Scene(),new Response(await readFile(new URL('../../characters/humans/models/Bento-V7.glb',import.meta.url))))
 t.after(()=>actor.dispose())
 const deform=secondary(actor)
 const positions=()=>actor.meshes.map(m=>m.geometry.attributes.position.array.slice())
 assert.ok(deform(0,.7)>0)
 const base=positions()
 actor.bones.elbowR.rotation.x=1.2
 deform(0,.7)
 assert.ok(positions().some((arr,i)=>arr.some((v,j)=>v!==base[i][j])))
 actor.bones.elbowR.rotation.x=0
 deform(0,.7)
 assert.deepEqual(positions(),base)
})
test('reaction framing, spatial sound and flash across uncut frames',()=>{
 const plan=compile({fps:30},{beats:[{seconds:1},{seconds:1,actions:[{actor:0,emotion:'sad'}]}]},[{name:'A',human:true}])
 assert.equal(plan.shots[1].direction.intent,'reaction')
 assert.match(spatialFilters({relative:[3,0,4],surface:'wood'},1),/lowpass/)
 const movie=Buffer.concat([55,110,55].map(v=>Buffer.alloc(2304,v)))
 assert.ok(scanMotion(movie,{frames:3,fps:30,shots:[{start:0}]}).flags.some(a=>a[1].includes('flash')))
})
