import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Scene} from '../engine/lib/three.module.js'
import {loadActor} from '../engine/glb-actor.js'
import {dressCast,designWarnings} from '../engine/cast-design.js'
import {storybookLight,animeOutline} from '../engine/anime-look.js'
test('Sora keeps facial animation and separate vest geometry',async t=>{
 const scene=new Scene()
 const actor=await loadActor(scene,new Response(await readFile(new URL('../../characters/humans/models/Sora.glb',import.meta.url))))
 t.after(()=>actor.dispose())
 const cast=[{actor,name:'Sora-1'}]
 const jacket=actor.meshes.find(m=>m.material.name==='SageJacket')
 const count=jacket.geometry.index.count
 dressCast(cast,{original:true})
 assert.equal(jacket.geometry.index.count,count)
 dressCast(cast)
 assert.ok(jacket.geometry.index.count>0&&jacket.geometry.index.count<count)
 const eye=actor.meshes.find(m=>m.material.name==='Ivory')
 const rig=storybookLight(scene,null)
 assert.equal(rig.look.cinematic,true)
 rig.finish(actor.root)
 animeOutline(actor.root)
 actor.express('Blink',1)
 assert.ok(eye.children.some(c=>c.userData.outline&&c.morphTargetInfluences===eye.morphTargetInfluences))
})
test('profile warnings distinguish faces and uniform silhouettes',()=>{
 const a={id:'first',age:30,jaw:1,eyes:1,nose:1,face:1,outfit:'parka',pants:'wide',shoes:'low'}
 const b={...a,id:'second'}
 assert.equal(designWarnings([a,b]).length,2)
 assert.deepEqual(designWarnings([a,{...b,jaw:1.14,outfit:'fitted'}]),[])
})

for(const [name,shirt,sleeve,cuff] of [['Hana','WarmCream','MustardKnit','MustardRib'],['Sora','OxfordCream','SageJacket','SageTrim']]){
 test(name+' shirt joins collar, sleeves blend into shoulders and cuffs',async t=>{
  const actor=await loadActor(new Scene(),new Response(await readFile(new URL('../../characters/humans/models/'+name+'.glb',import.meta.url))))
  t.after(()=>actor.dispose())
  const mesh=id=>actor.meshes.find(m=>m.material.name===id)
  const cast=[{name:name+'-0',actor}]
  const before=mesh(shirt).geometry.index.count
  dressCast(cast)
  const after=mesh(shirt).geometry.index.count
  assert.ok(after>before)
  dressCast(cast)
  assert.equal(mesh(shirt).geometry.index.count,after)
  actor.root.updateMatrixWorld(true)
  mesh(sleeve).geometry.translate(0,.025,0)
  assert.match(inspectNeckline(actor)[0],/collar intersects/)
  for(const [id,bone] of [[sleeve,'spine'],[cuff,'handR'],[cuff,'handL']]){
   const m=mesh(id),g=m.geometry,{skinWeight:w,skinIndex:b}=g.attributes
   let mixed=0
   for(const i of new Set(g.index.array)){
    const total=w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i)
    assert.ok(Math.abs(total-1)<.0001)
    if(m.skeleton.bones[b.getY(i)].name===bone&&w.getY(i)>0&&w.getY(i)<1)mixed++
   }
   assert.ok(mixed>10)
  }
 })
}

import {inspectNeckline} from '../engine/cast-design.js'
import {inspectHands,palmNormal,raniDriver} from '../engine/rani-motion.js'
for(const name of ['Hana','Sora']){
 test(name+' raised arms, sleeve clearance and mirrored palm controls',async t=>{
  const actor=await loadActor(new Scene(),new Response(await readFile(new URL('../../characters/humans/models/'+name+'.glb',import.meta.url))))
  t.after(()=>actor.dispose())
  dressCast([{name:name+'-0',actor}])
  const drive=raniDriver(actor)
  for(const raise of [-.34,0,.4,.8,1.1,1.45]){
   const arm={raise,swing:.41,bend:.58,turn:1.2}
   drive({arms:{L:arm,R:arm}})
   actor.root.updateMatrixWorld(true)
   assert.deepEqual(inspectNeckline(actor),[])
   assert.deepEqual(inspectHands(actor),[])
   const left=palmNormal(actor,'L'),right=palmNormal(actor,'R')
   left.x*=-1
   assert.ok(left.distanceTo(right)<.001)
  }
  drive({})
  assert.ok(palmNormal(actor,'R').x<0&&palmNormal(actor,'L').x>0)
  assert.match(inspectHands(actor,{R:palmNormal(actor,'R').negate()})[0],/faces away/)
  actor.bones.handL.rotateY(Math.PI)
  assert.match(inspectHands(actor)[0],/rotation L/)
  const arm={turn:20,wave:10,pitch:7}
  drive({arms:{R:arm}})
  assert.ok(actor.bones.handR.quaternion.w>.8)
  assert.throws(()=>drive({arms:{R:{turn:NaN}}}),/Non-finite/)
 })
}

for(const name of ['Hana','Sora']){
 test(name+' pinnae are part of the animated head on both sides',async t=>{
  const actor=await loadActor(new Scene(),new Response(await readFile(new URL('../../characters/humans/models/'+name+'.glb',import.meta.url))))
  t.after(()=>actor.dispose())
  const cast=[{actor,name:name+'-0'}]
  const mesh=id=>actor.meshes.find(m=>m.material.name===id)
  const face=mesh('FacePeach').geometry,skin=mesh('SoftPeach').geometry
  const count=face.attributes.position.count,old=skin.index.count
  dressCast(cast,{original:true})
  assert.equal(face.attributes.position.count,count)
  dressCast(cast)
  const p=face.attributes.position
  assert.ok(p.count>count&&p.count<count*1.25)
  assert.ok(skin.index.count<old)
  // Every new edge is paired in reverse, including both cheek attachment seams.
  const pending=new Set(),indices=face.index.array
  for(let j=0;j<indices.length;j+=3){
   for(let k=0;k<3;k++){
    const a=indices[j+k],b=indices[j+(k+1)%3]
    if(a<count&&b<count)continue
    assert.ok(a!==b&&a<p.count&&b<p.count)
    if(!pending.delete(b*p.count+a))pending.add(a*p.count+b)
   }
  }
  assert.equal(pending.size,0)
  assert.equal(mesh('EarConcha').visible,false)
  for(const side of [-1,1]){
   let extent=0
   for(let i=count;i<p.count;i++)extent=Math.max(extent,side*p.getX(i))
   assert.ok(extent>.207&&extent<.245)
  }
  for(const attr of [...Object.values(face.attributes),...Object.values(face.morphAttributes).flat()]){
   assert.equal(attr.count,p.count)
   assert.ok(attr.array.every(Number.isFinite))
  }
  actor.express('Blink',1);actor.express('Smile',1)
  dressCast(cast)
  assert.equal(face.attributes.position.count,p.count)
 })
}

for(const wardrobe of ['office','home']){
 test('Raka '+wardrobe+' preserves expressions, wrist orientation and collar clearance',async t=>{
  const actor=await loadActor(new Scene(),new Response(await readFile(new URL('../../characters/humans/models/Raka.glb',import.meta.url))))
  t.after(()=>actor.dispose())
  dressCast([{name:'Raka-0',actor}],{wardrobe})
  assert.equal(actor.root.userData.earFit,true)
  assert.equal(actor.meshes.find(o=>o.material.name==='SlateNavyTie').visible,wardrobe==='office')
  const drive=raniDriver(actor)
  for(const raise of [-.34,0,.6,1.15]){
   const arm={raise,swing:.34,bend:.6,turn:.7}
   assert.deepEqual(drive({blink:1,smile:.7,arms:{L:arm,R:arm}}),[])
   actor.root.updateMatrixWorld(true)
   assert.deepEqual(inspectNeckline(actor),[])
   assert.deepEqual(inspectHands(actor),[])
  }
 })
}
