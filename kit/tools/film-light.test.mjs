import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../engine/lib/three.module.js'
import {bakeField,choosePalette,gradeCube,palettes,filmLights} from '../engine/film-light.js'
import {traceGeometry} from '../engine/cinema-bridge.js'
import {reactionAccent} from '../engine/performance-layer.js'
import {scanMotion} from './studio-run.mjs'

test('film palette selection respects direction and rejects broken inputs',()=>{
 assert.equal(choosePalette({set:'loft'}),'amberInterior')
 assert.equal(choosePalette({weather:'rain'}),'quietRain')
 assert.equal(choosePalette({weather:'snow',palette:'blueHour'}),'blueHour')
 assert.throws(()=>choosePalette({palette:'constructor'}))
 assert.throws(()=>filmLights(null,null,{},null,[],{gradeStrength:-.01}),/gradeStrength/)
 assert.throws(()=>filmLights(null,null,{},null,[],{shots:[{direction:{exposure:0}}]}),/exposure/)
})
test('film cubes preserve black, white and a monotonic grey scale',()=>{
 for(const id of Object.keys(palettes)){
  const tex=gradeCube(id),data=tex.image.data
  assert.equal(tex,gradeCube(id))
  assert.equal(data.length,17**3*4)
  assert.deepEqual([...data.slice(0,4)],[0,0,0,255])
  assert.ok(data.slice(-4).every(v=>v===255))
  for(let i=1;i<=16;i++)for(let c=0;c<3;c++)assert.ok(data[1228*i+c]>=data[1228*(i-1)+c])
 }
})
test('pet-only scenes still get weather and grade without dimming empty sets',()=>{
 const scene=new T.Scene(),camera=new T.PerspectiveCamera()
 const rig={key:new T.DirectionalLight(),rim:new T.DirectionalLight(),fill:new T.DirectionalLight(),bounce:new T.DirectionalLight(),look:{}}
 rig.key.position.set(2,3,1)
 const lighting=filmLights(scene,{solids:[]},rig,{blockers:[]},[],{quality:'draft',weather:'rain'})
 lighting(0,{},camera)
 assert.equal(rig.look.lut,gradeCube('quietRain'))
 assert.equal(rig.bounce.color.getHex(),0xffffff)
 assert.equal(rig.look.wetReflection,true)
 assert.equal(lighting.stats.rays,12)
})
test('ray field samples visible fixed geometry, clamps edges and ignores skin',()=>{
 const box=new T.Mesh(new T.BoxGeometry(9,.1,9),new T.MeshStandardMaterial({color:0xff0000}))
 const field=bakeField([box,box,new T.SkinnedMesh()],{size:3,rays:20})
 assert.equal(field.count,1)
 const v=field.sample(0,0)
 assert.ok(v.x>0&&v.x===v.w&&v.y===0)
 assert.deepEqual(field.sample(-4,4),field.sample(-3,3))
 assert.throws(()=>bakeField([],{rays:0}))
})
test('secondary rays use only tagged meshes and preserve instance transforms',()=>{
 const scene=new T.Scene(),node=new T.Group(),g=new T.BoxGeometry()
 node.userData.traceSet=true
 node.position.x=2
 const batch=new T.InstancedMesh(g,new T.MeshStandardMaterial(),2)
 batch.setMatrixAt(1,new T.Matrix4().makeTranslation(1,2,3))
 node.add(batch,new T.Mesh(g,new T.MeshStandardMaterial({transparent:true})))
 scene.add(node,new T.Mesh(),new T.PointLight())
 scene.updateMatrixWorld()
 const set=traceGeometry(scene)
 assert.equal(set.points.length,1)
 assert.equal(set.instances.length,2)
 assert.equal(set.shapes.length,1)
 assert.deepEqual(set.instances[1].matrix.slice(12,15),[3,2,3])
})
test('anticipation leads the reaction, settles and leaves partner eyelines intact',()=>{
 const cues=[{start:30,end:60,emotion:'surprised'}]
 const at=f=>reactionAccent(cues,f,30,.5)
 assert.ok(at(28)[0]>0&&at(33)[1]>0)
 assert.deepEqual(at(59),[0,0,0])
 cues[0].lookAtActor='Hana'
 assert.deepEqual(at(33),[0,0,0])
})
test('sustained luminance change across an edit is advisory only',()=>{
 const data=Buffer.alloc(2304*24,50)
 data.fill(160,12*2304)
 const review=scanMotion(data,{frames:24,fps:30,shots:[{start:0},{start:12}]})
 assert.deepEqual(review.errors,[])
 assert.ok(review.flags.some(([frame,msg])=>frame===12&&msg.includes('exposure')))
})
