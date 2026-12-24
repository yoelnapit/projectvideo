import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {capturePose} from '../engine/body-control.js'
import {actingCue,validatePerformance} from '../engine/gesture.js'
import {gripDistance} from '../engine/hand-rig.js'
import {captureCinema} from '../engine/cinema-bridge.js'
import * as T from '../engine/lib/three.module.js'
test('baked geometry keeps world projection, vertex colors and restores scene',()=>{
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,.5625,.08,140)
 const mesh=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial({vertexColors:true}))
 const p=mesh.geometry.attributes.position
 mesh.geometry.setAttribute('color',new T.BufferAttribute(new Float32Array(p.count*3).fill(.4),3))
 mesh.position.set(.3,1,0);scene.add(mesh)
 const m=mesh.material
 const renderer={shadowMap:{enabled:true},setRenderTarget(){},render(){},getSize:v=>v.set(270,480),domElement:{toDataURL:()=>',abc'}}
 const args=[renderer,scene,camera,[{actor:{meshes:[mesh]}}],{}]
 const result=captureCinema(...args)
 assert.ok(Math.abs(Buffer.from(result.meshes[0].pos,'base64').readFloatLE(0)-p.getX(0)-.3)<1e-6)
 assert.ok(Math.abs(Buffer.from(result.meshes[0].colors,'base64').readFloatLE(0)-.4)<1e-5)
 renderer.render=()=>{throw Error('probe')}
 assert.throws(()=>captureCinema(...args))
 assert.equal(renderer.shadowMap.enabled,true);assert.equal(mesh.material,m)
 assert.equal(scene.background,null)
})
test('recorded limbs transfer on swing only and leave support pose intact',()=>{
 const clip=JSON.parse(readFileSync(new URL('../motion/jog.json',import.meta.url)))
 assert.equal(clip.body.length,clip.samples.length)
 assert.equal(clip.body[0].length,19)
 const stand={lift:0,z:.21,pitch:0},swing={lift:.05,z:.3,pitch:.12}
 const p=capturePose({feet:{L:stand,R:swing}},clip,11,30)
 assert.equal(p.feet.L,stand)
 assert.notDeepEqual(p.feet.R,swing)
 assert.ok(Number.isFinite(p.pelvisYaw+p.arms.L.pitch+p.feet.R.bank))
})
test('facial actions fade and malformed channels fail',()=>{
 const cue={start:0,end:30,face:{cornerL:.6}}
 const timeline={frames:30,fps:30,shots:[{start:0,end:30}],acting:{A:[cue]}}
 assert.equal(actingCue({},[cue],0).face.cornerL,0)
 assert.equal(actingCue({},[cue],15).face.cornerL,.6)
 cue.face.bad=1
 assert.throws(()=>validatePerformance(timeline,['A']),/facial/)
})
test('finger contact proxies distinguish outside and inside',()=>{
 assert.ok(gripDistance({x:0,y:.04,z:0},'pen',1)<0)
 assert.ok(gripDistance({x:0,y:.04,z:.1},'pen',1)>0)
 assert.ok(gripDistance({x:.077,y:0,z:0},'cup',1)<0)
 assert.ok(gripDistance({x:.04,y:.02,z:0},'phone',-1)<0)
})
