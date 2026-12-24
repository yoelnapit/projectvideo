import * as T from './lib/three.module.js'
import {loadActor} from './glb-actor.js'
import {raniDriver,naturalWalkPose} from './rani-motion.js'
import {animeLight,animeOutline} from './anime-look.js'
import {createFinish} from './finish.js'
import {setAriGrip} from './ari-grip-ink.mjs'
const W=+new URLSearchParams(location.search).get('w')||800,H=Math.round(W*16/9)
const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true,antialias:true})
renderer.setSize(W,H);document.body.append(renderer.domElement)
const scene=new T.Scene();scene.background=new T.Color(0xcbb69b)
const cam=new T.PerspectiveCamera(35,W/H,.02,20)
const light=animeLight(scene,renderer,{mood:'golden',keyIntensity:1.64})
const post=createFinish(renderer,W,H)
const old=await loadActor(scene,'Ari-v21.glb'),fresh=await loadActor(scene,'Ari-v22.glb')
for(const a of [old,fresh]){
 a.pose=raniDriver(a);light.finish(a.root,{bands:5})
 // Submillimetric thread geometry already provides its own dark edge; avoid a thick outline for stitches.
 for(const m of a.meshes)if(/stitc|thread|collar_edge|pocket_opening|folded_collar/.test(m.name.toLowerCase()))m.userData.ndSkip=true
 animeOutline(a.root,{thickness:.00113,color:light.look.ink})
 for(const m of a.meshes)if(/Iris|Lip|Ivory|Pupil|Catchlight|Mouth/.test(m.material.name))m.userData.ndSkip=true
}
const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshToonMaterial({color:0x9a8973}))
floor.rotation.x=-Math.PI/2;floor.position.y=-.001;floor.receiveShadow=true;scene.add(floor)
const opts={drop:.005,shift:.006,tilt:.018,twist:.025,yaw:-.015,roll:.014,smile:.11,feet:{L:{z:.019},R:{z:-.019}},arms:{L:{raise:-.335,fold:-.013,bend:.121,swing:.069,pitch:.022,turn:0},R:{raise:-.37,fold:-.012,bend:.108,swing:.047,pitch:.016,turn:0}}}
function render(i){
 const idx=i%2,angle=i>=4?14:i>=2?89.9:25
 const a=idx?fresh:old;fresh.root.visible=!!idx;old.root.visible=!idx
 a.pose(opts);setAriGrip(a,'L',.22);setAriGrip(a,'R',.15);a.root.updateWorldMatrix(true,true)
 const Hh=i>=4?.822:1.321;const d=i>=4?3.115:1.58;const r=Math.PI*angle/180
 floor.visible=i>=4;cam.position.set(-d*Math.sin(r),Hh+(i>=4?.199:.030),d*Math.cos(r));cam.lookAt(.01,Hh,0)
 post.render(scene,cam,{...light.look,sat:1.04,creaseStrength:.41})
}
window.renderFrame=render;render(0);window.ready=true

