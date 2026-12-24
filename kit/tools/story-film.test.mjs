import test from 'node:test'
import assert from 'node:assert/strict'
import {storyboard} from './story-film.mjs'
import {compile} from './compile-scene.mjs'
import {planShot} from '../engine/camera-direction.js'
import {PerspectiveCamera} from '../engine/lib/three.module.js'
import {scanMotion} from './studio-run.mjs'
import {studioMaterial} from '../engine/studio-palette.js'
const lines=[{text:'Lihat itu.'},{text:'Apa itu?',actor:1}]
test('cut on pause with exact frame total, speaker and manual timing',()=>{
 const timing={duration:3.13,pauses:[1.4]}
 const {recipe,board}=storyboard({lines},30,timing)
 assert.equal(board[0].end,42)
 assert.equal(board[0].source,'pause')
 const plan=compile({fps:30},recipe,[{name:'A',human:true},{name:'B',human:true}])
 assert.equal(plan.frames,94)
 assert.equal(plan.shots[1].direction.focus,'B')
 assert.equal(storyboard({lines:[{...lines[0],until:1},lines[1]]},30,timing).board[0].end,30)
})
test('story rejects short beats and unexpected axis crossing',()=>{
 assert.throws(()=>storyboard({lines,duration:.5},30))
 assert.throws(()=>storyboard({lines:[lines[0],{...lines[1],camera:{side:-1}}],duration:2},30),/axis/)
})
test('camera retries arc crossing without changing the side',()=>{
 const camera=new PerspectiveCamera(40,.5625,.1,100)
 const samples=[{a:{point:[0,1,0],face:true}}]
 const shot=planShot(camera,samples,{angles:[86],side:1,arc:14,autoRepair:true})
 assert.equal(shot.repaired,true)
 assert.equal(shot.yaw,86)
 assert.deepEqual(shot.apply(camera,samples[0],.5).issues,[])
 assert.equal(planShot(camera,samples,{angles:[24,-24],previousYaw:24}).yaw,-24)
})
test('identical cut flagged and material library guarded',()=>{
 assert.ok(scanMotion(Buffer.alloc(4608,88),{frames:2,fps:30,shots:[{start:0},{start:1}]}).flags[0][1].includes('cut'))
 assert.equal(studioMaterial('oak').roughness,.83)
 assert.throws(()=>studioMaterial('glass'))
})
