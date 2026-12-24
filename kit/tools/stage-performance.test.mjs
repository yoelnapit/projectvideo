import {padClearance} from '../engine/hand-rig.js'
import {followThrough} from '../engine/motion-dynamics.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {compile} from './compile-scene.mjs'
import {compareFrames} from './studio-run.mjs'
import {actingCue} from '../engine/gesture.js'
import {traceGeometry} from '../engine/cinema-bridge.js'
import * as T from '../engine/lib/three.module.js'
test('hair and cloth inertia lag a turn, settle and survive seeking',()=>{
 const build=weather=>followThrough({fps:30,frames:100,weather},f=>({yaw:Math.min(1,f/12),travel:Math.min(f/30,.5)}))
 const a=build('clear'),b=build('clear')
 assert.ok(a(12)[0]<-.001)
 assert.ok(Math.abs(a(99)[0])<.00001)
 assert.deepEqual(a(13),b(13))
 assert.notDeepEqual(a(13),build('rain')(13))
 for(let i=0;i<100;i++)assert.ok(a(i).every(x=>Number.isFinite(x)&&Math.abs(x)<=.016))
})
test('pad checks track rigid mesh offsets and ignore transparent steam',()=>{
 const prop=new T.Group(),box=new T.Mesh(new T.BoxGeometry(.1,.1,.1))
 box.position.x=.1
 prop.add(box,new T.Mesh(new T.BoxGeometry(.4,.4,.4),new T.MeshBasicMaterial({transparent:true})))
 assert.ok(padClearance(prop,new T.Vector3(.153,0,0))<-.0019)
 assert.equal(padClearance(prop,new T.Vector3(.2,0,0)),0)
})
test('named takes preserve explicit direction and do not mutate source',()=>{
 const base={fps:30,cast:['Hana.glb']},registry=[{name:'Hana-0',human:true}]
 const recipe={takes:{wait:{emotion:'worried'}},beats:[{seconds:1},{seconds:2,camera:{arc:4},actions:[{actor:0,take:'wait'}]}]}
 const plan=compile(base,recipe,registry)
 assert.equal(plan.shots[1].direction.arc,4)
 assert.equal(plan.shots[1].direction.fov,23)
 assert.equal(plan.acting['Hana-0'][0].emotion,'worried')
 assert.deepEqual(recipe.takes.wait,{emotion:'worried'})
 assert.throws(()=>compile(base,{...recipe,takes:{}},registry),/Unknown action/)
})
test('exhale settles and respects hand-authored eye channels',()=>{
 const at=f=>actingCue({},[{start:0,end:60,emotion:'tired',face:{eyeY:.3}}],f)
 assert.equal(at(21).face.eyeY,.3)
 assert.ok(at(21).tilt>at(0).tilt)
 assert.equal(at(59).tilt,0)
 assert.deepEqual(at(21),at(21))
})
test('visual regression returns only the most changed frame per shot',()=>{
 const a=Buffer.alloc(2304*4,64),b=Buffer.from(a)
 b.fill(130,2304,4608)
 const t={frames:4,shots:[{start:0,end:2},{start:2,end:4}]}
 assert.deepEqual(compareFrames(a,b,t),[{start:0,end:2,worst:1,meanDifference:66}])
 assert.throws(()=>compareFrames(a,b.slice(1),t))
})
test('scene mode includes untagged set geometry once and skips actor copies',()=>{
 const scene=new T.Scene(),actor=new T.Mesh(new T.BoxGeometry()),wall=actor.clone()
 scene.add(actor,wall)
 assert.equal(traceGeometry(scene).instances.length,0)
 assert.equal(traceGeometry(scene,new Set([actor])).instances.length,1)
})
