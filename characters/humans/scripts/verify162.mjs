import assert from 'node:assert/strict'
import {readFile,writeFile,rename} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {Scene,Vector3} from '../../../kit/engine/lib/three.module.js'
import {loadActor} from '../../../kit/engine/glb-actor.js'
import {raniDriver,studyPose} from '../../../kit/engine/rani-motion.js'
const path=f=>new URL(f,import.meta.url)
const bytes=await readFile(path('out/Rani-16.2.glb'))
globalThis.fetch=async()=>new Response(bytes)
const r=await loadActor(new Scene(),'rani.glb'),pose=raniDriver(r)
const v=new Vector3(),weights=new Set()
for(const o of r.meshes){
 const {skinIndex:idx,skinWeight:w}=o.geometry.attributes
 for(let i=0;i<w.count;i++)for(let j=0;j<4;j++)if(w.getComponent(i,j)>.01)weights.add(o.skeleton.bones[idx.getComponent(i,j)].name)
}
assert.equal(weights.size,27)
for(const [key,list] of r.morphs){
 assert.ok(list.some(([m,i])=>m.geometry.morphAttributes.position[i].array.some(n=>Math.abs(n)>1e-5)),key)
}
const influence=n=>{const [o,i]=r.morphs.get(n)[0];return o.morphTargetInfluences[i]}
for(const x of [-.25,.25]){
 assert.deepEqual(pose({target:new Vector3(x,1.45,1.8)}),[])
 assert.ok(influence(x>0?'LookRight':'LookLeft')>0)
}
assert.ok(pose({target:new Vector3(0,1,-1)}).length)
pose({emotion:'sad',arms:{R:{grip:.7}}})
assert.equal(influence('Frown'),1)
for(const n of ['Thumb','Index','Middle','Ring','Little'])assert.ok(r.bones[n+'R'].rotation.z<0)
assert.throws(()=>pose({arms:{R:{fingers:[1]}}}))
pose({emotion:'surprised'})
const raised=r.bones.browR.position.y
pose({blink:1,gaze:[1,0]})
assert.equal(influence('LookRight'),0)
assert.ok(r.bones.browR.position.y<raised)
let lowSeat=Infinity
for(let f=0;f<255;f++){
 const p=studyPose(f)
 assert.deepEqual(pose(p),[],String(f))
 r.root.updateMatrixWorld(true)
 for(const o of r.meshes){
  const mat=o.material.name,shoe=mat==='Sole',seat=mat==='Indigo denim'&&f>=97&&f<180
  if(!shoe&&!seat)continue
  let low=Infinity
  for(let i=0;i<o.geometry.attributes.position.count;i++){
   o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld)
   if(shoe||v.z<-.146&&v.z>-.564&&Math.abs(v.x)<.30)low=Math.min(low,v.y)
  }
  if(shoe)assert.ok(low>=-.0001&&low<.002,'sole '+f)
  if(seat){
   lowSeat=Math.min(lowSeat,low)
   assert.ok(low>=.2779&&(!(f>=130&&f<=145)||low<.285),'seat '+f)
  }
 }
}
const digest=a=>createHash('sha256').update(a).digest('hex')
const report={version:'16.2',asset:'out/Rani-16.2.glb',sha256:digest(bytes),driver:digest(await readFile(path('../../../kit/engine/rani-motion.js'))),weightedBones:weights.size,morphs:[...r.morphs.keys()],poses:255,seatClearanceMm:Math.round((lowSeat-.278)*1000),visualReview:'not rendered',next:'Review finger contact and gaze only when requested'}
await writeFile(path('work/checkpoint.tmp'),JSON.stringify(report,null,2))
await rename(path('work/checkpoint.tmp'),path('checkpoint.json'))
console.log(report.weightedBones,report.morphs.length,report.poses)
r.dispose()
