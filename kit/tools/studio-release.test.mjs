import test from 'node:test'
import assert from 'node:assert/strict'
import {scanMotion,spatialFilters} from './studio-run.mjs'
import {compile,mouthClass} from './compile-scene.mjs'
import {speechShape} from '../engine/acting-studio.js'
import {planWalk,naturalWalkPose} from '../engine/rani-motion.js'
import {readFile} from 'node:fs/promises'
import {Scene,Vector3} from '../engine/lib/three.module.js'
import {studioActor} from '../engine/acting-studio.js'
import {raniDriver,standingPose} from '../engine/rani-motion.js'
import {inspectBlocking,motionAudit} from '../engine/stage-clearance.js'
import {loadActor} from '../engine/glb-actor.js'
for(const name of ['Bento-V7','Hana','Rani-16.2'])test(name+' staged interactions',async t=>{
const scene=new Scene(),actor=await loadActor(scene,new Response(await readFile(new URL('../../characters/humans/models/'+name+'.glb',import.meta.url)))),drive=raniDriver(actor)
t.after(()=>actor.dispose())
for(const kind of ['cup','book','pen','phone','chair','wheel','door']){
const member={actor,name},audit=motionAudit()
const g=studioActor(scene,member,{fps:30,frames:60,props:[{kind,start:0,end:60,actor:name,position:kind==='wheel'?[0,1.02,.39]:[.94,0,.35]}]})
const issues=new Set()
let planted
for(let f=0;f<60;f++){
 const p=g.pose(standingPose(actor,f),f),err=drive(p)
 scene.updateMatrixWorld(true)
 if(kind==="chair"){const p=actor.bones.footR.getWorldPosition(new Vector3());planted??=p;assert.ok(p.distanceTo(planted)<.001)}
 const contactErrors=g.update(f)
 if(f>=12&&f<48&&kind!=='chair'){
  assert.equal(g.gripReport.length,kind==='wheel'?2:1)
  for(const r of g.gripReport)assert.ok(Math.abs(r.gapMM)<=1.5,JSON.stringify({name,f,...r}))
 }
 for(const x of [...err,...contactErrors,...inspectBlocking({humans:[member],blockers:g.blocks}),...audit([member],[],f,1)])issues.add(x.replace(/\d+\.\d+/g,''))
}
assert.deepEqual([...issues],[],kind)
}
})
test('compile two shots with a continuous prop and timing',async()=>{
 const recipe=JSON.parse(await readFile(new URL('../examples/window-bento.json',import.meta.url)))
 const actors=[{name:'Bento-V7-0',human:true}]
 const base={fps:30,cast:['Bento-V7.glb']}
 assert.deepEqual(['AY1','AH0','EH2','M','ŋ','ə','sil'].map(mouthClass),['a','a','e','m','s','e','rest'])
 const t=compile(base,recipe,actors)
 assert.equal(t.frames,150)
 assert.equal(compile({...base,sceneContractRequired:true},{...recipe,sceneContractRequired:false},actors).sceneContractRequired,true)
 assert.equal(t.props.length,1)
 assert.equal(t.props[0].end,150)
 assert.throws(()=>compile(base,recipe,[]))
 assert.throws(()=>compile(base,{beats:[{seconds:0}]},actors))
})
test('speech controls, audio placement and cut-sensitive visual QA',()=>{
 assert.deepEqual(speechShape([{start:0,end:6,sound:'o'}],2),[.89,.69])
 assert.deepEqual(speechShape([],0),[0,1])
 assert.match(spatialFilters({start:.25,pan:.6,room:.31},1),/12000S/)
 assert.throws(()=>spatialFilters({pan:1.1},2))
 const b=Buffer.alloc(2304*4,50);b.fill(170,2304*2)
 const a=scanMotion(b,{frames:4,fps:30,shots:[{start:0},{start:2}]})
 assert.deepEqual(a.flags,[])
 assert.equal(scanMotion(b,{frames:4,fps:30,shots:[{start:0}]}).flags[0][0],2)
})
test('upward step planning preserves IK and ends at the top',async t=>{
 const actor=await loadActor(new Scene(),new Response(await readFile(new URL('../../characters/humans/models/Bento-V7.glb',import.meta.url))))
 t.after(()=>actor.dispose())
 const drive=raniDriver(actor),p=planWalk(actor,{frames:142,distance:1.2,rise:.067})
 const start=naturalWalkPose({...p,f:0})
 drive(start)
 const point=()=>actor.bones.footL.getWorldPosition(new Vector3())
 const initial=point()
 for(let f=0;f<=142;f++)assert.deepEqual(drive(naturalWalkPose({...p,f})),[])
 assert.ok(Math.abs(point().y-initial.y-(p.steps-1)*p.rise)<1e-6)
 assert.equal(actor.plants.L.lift,0)
})
