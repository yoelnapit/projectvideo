import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Scene,Vector3,Box3} from '../engine/lib/three.module.js'
import {loadActor} from '../engine/glb-actor.js'
import {raniDriver,studyPose} from '../engine/rani-motion.js'
import {petDriver,petStep,petTrack,handSurface} from '../engine/pet-motion.js'
const V=(...v)=>new Vector3(...v)
const scene=new Scene()
async function load(t){
 t.mock.method(globalThis,'fetch',async url=>new Response(await readFile(new URL('../../characters/'+url,import.meta.url))))
 return async name=>{
  const actor=await loadActor(scene,name==='Rani'?'humans/models/Rani-16.2.glb':'pets/models/'+name+'.glb')
  t.after(()=>actor.dispose())
  return actor
 }
}
function surfaceGap(actor,target){
 const v=V();let d=Infinity
 for(const o of actor.meshes.filter(o=>/^(Toe|forepaw)/.test(o.name))){
  for(let i=0;i<o.geometry.attributes.position.count;i++){
   o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld)
   d=Math.min(d,v.distanceTo(target))
  }
 }
 return d
}
for(const name of ['Miso','Biscuit','Frost'])test(name+' V4 locomotion and expression',async t=>{
 const actor=await (await load(t))(name),pose=petDriver(actor,name)
 assert.ok(actor.meshes.every(o=>o.isSkinnedMesh&&o.geometry.attributes.color))
 const eye=actor.meshes.find(o=>/^eye/.test(o.name))
 const height=()=>new Box3().setFromObject(eye,true).getSize(V()).y
 pose();const open=height()
 pose({blink:1});assert.ok(height()<open*.12)
 for(const emotion of ['curious','sad','alert','happy']){
  const q=pose({emotion,time:.82,target:V(.28,.45,.7)})
  assert.deepEqual(q.issues,[])
  assert.ok(q.anchors.nose.x>0)
 }
 assert.ok(pose({target:V(0,0,-1)}).issues.length)
 assert.throws(()=>pose({progress:NaN}))
 const baseline=pose({mode:'stand'}).anchors.nose
 let slip=0,low=Infinity,peak=0
 for(const mode of ['rise','walk','run','jump','settle']){
  let prev
  for(let i=0;i<=60;i++){
   const q=pose({mode,progress:i/60,time:i/30,yaw:.34,origin:V(.1,0,.3)})
   assert.deepEqual(q.issues,[])
   if(prev&&q.planted)for(const [foot,p] of Object.entries(q.feet)){
    if(q.planted[foot].planted&&prev.planted[foot].planted)slip=Math.max(slip,p.distanceTo(prev.feet[foot]))
   }
   if(prev)peak=Math.max(peak,q.anchors.nose.distanceTo(prev.anchors.nose))
   if(q.planted){
    const pt=V()
    for(const o of actor.meshes.filter(m=>/^forepaw/.test(m.name))){
     const side=o.geometry.boundingBox.min.x<0?'R':'L'
     let floor=Infinity
     for(let k=0;k<o.geometry.attributes.position.count;k++){
      o.getVertexPosition(k,pt).applyMatrix4(o.matrixWorld)
      floor=Math.min(floor,pt.y)
     }
     assert.ok(Math.abs(floor-q.feet[side].y)<.002,name+' '+mode+' '+side+' '+i+' '+floor)
    }
   }
   if(mode==='jump'&&i===30)assert.ok(q.feet.L.y>.12)
   if(mode==='jump'&&i===60)assert.ok(Math.abs(q.feet.L.y)<1e-6)
   if(i%15===0){
    for(const o of actor.meshes.filter(o=>/^(forepaw|Toe|haunch|ruff|Tail)/.test(o.name))){
     const bounds=new Box3().setFromObject(o,true)
     assert.ok(Number.isFinite(bounds.min.y))
     low=Math.min(low,bounds.min.y)
    }
   }
   prev=q
  }
 }
 t.diagnostic(JSON.stringify({slip,low,peak}))
 assert.ok(slip<1e-6&&low>-.0001&&peak<.065)
 assert.ok(pose({mode:'stand'}).anchors.nose.distanceTo(baseline)<1e-7)
})
test('pet to pet paw touch and seated Rani hand cue on raised platform',async t=>{
 const get=await load(t)
 const cat=await get('Miso'),dog=await get('Biscuit'),rani=await get('Rani')
 const a=petDriver(cat,'Miso'),d=petDriver(dog,'Biscuit')
 const origin=V(0,0,.405)
 const c=a(),b=d({origin,yaw:Math.PI})
 const target=c.anchors.pawL.clone().lerp(b.anchors.pawR,.5);target.y=.073
 const qa=a({target:b.anchors.eyes,reach:{side:'L',target}})
 const qb=d({target:c.anchors.eyes,origin,yaw:Math.PI,reach:{side:'R',target}})
 for(const q of [qa,qb])assert.deepEqual(q.issues,[])
 for(const pet of [cat,dog])assert.ok(surfaceGap(pet,target)<.0001)
 const human=raniDriver(rani)
 assert.deepEqual(human(studyPose(135)),[])
 const wrist=rani.bones.handR.getWorldPosition(V())
 const hand=handSurface(rani,'R',wrist.clone().add(V(0,0,.25)))
 assert.ok(hand.distanceTo(wrist)>.001)
 const platform=hand.clone().add(V(.04,-.086,.216))
 const q=d({origin:platform,yaw:Math.PI,reach:{side:'L',target:hand}})
 assert.deepEqual(q.issues,[])
 assert.ok(surfaceGap(dog,hand)<.0001)
 assert.ok(a({reach:{side:'L',target:V(2,2,2)}}).issues.length)
})
test('invalid gait cues fail early',()=>{
 assert.throws(()=>petStep('slide',.3))
 assert.throws(()=>petStep('run',.3,0))
})

test('one continuous track can be sampled out of order at cuts',async t=>{
 const actor=await (await load(t))('Frost')
 assert.throws(()=>petTrack(actor,'Frost',[{mode:'sit'},{mode:'walk'}]))
 const modes=['sit','rise','walk','run','jump','settle','sit']
 const track=petTrack(actor,'Frost',modes.map(mode=>({mode,seconds:1})),{origin:V(.5,0,-2),yaw:.57})
 const end=track.sample(track.duration)
 assert.ok(actor.root.position.distanceTo(track.end)<1e-6)
 for(let i=1;i<modes.length;i++){
  const before=track.sample(i-.00001),after=track.sample(i+.00001)
  for(const k of Object.keys(after.feet))assert.ok(before.feet[k].distanceTo(after.feet[k])<.0001,k+' '+i)
  assert.ok(before.anchors.nose.distanceTo(after.anchors.nose)<.0001)
 }
 assert.ok(end.anchors.nose.distanceTo(track.sample(7).anchors.nose)<1e-7)
})

