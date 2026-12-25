import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {loadActor} from '../engine/glb-actor.js'
import {Scene,Vector3} from '../engine/lib/three.module.js'
import {dressCast} from '../engine/cast-design.js'
import {inspectMouth,nativeMouthWitnesses} from '../engine/mouth-surface.js'
import {raniDriver,planWalk,naturalWalkPose,inspectHands} from '../engine/rani-motion.js'
import {actingReview} from './acting-review.mjs'
import {speechShape} from '../engine/acting-studio.js'

test('adjacent vowels blend without a false closure and bilabials seal',()=>{
 const track=['a','o','m','i'].map((sound,i)=>({sound,start:i*6,end:i*6+6}))
 assert.ok(speechShape(track,5)[0]>.85&&speechShape(track,6)[0]>.85)
 assert.equal(speechShape(track,12)[0],0)
})
test('review links to actual speech frames and physical contacts',()=>{
 const html=actingReview({frames:24,shots:[{start:0,end:24}],speech:{A:[{sound:'m',start:4,end:7}]},props:[{start:6,end:10}]},{flags:[]},'draft-eevee',true)
 assert.match(html,/f0005\.jpg\.png/)
 assert.match(html,/Mouth \/m\//)
 assert.match(html,/Contact/)
})
// Geometry and expression tests must not require DOM image decoding in Node.
// This in-memory GLB copy retains every accessor, buffer, mesh, joint, morph,
// scene and scalar material parameter. Browser renderer tests exercise the
// unmodified embedded images separately.
function geometryOnlyGLB(bytes){
 const length=bytes.readUInt32LE(12),json=JSON.parse(bytes.toString('utf8',20,20+length));
 if(!json.textures?.length)return bytes;
 function stripTextureRefs(object){
  if(!object||typeof object!=='object')return;
  for(const [key,value] of Object.entries(object)){
   if(/Texture$/i.test(key)&&value&&typeof value==='object'&&Number.isInteger(value.index))delete object[key];
   else stripTextureRefs(value);
  }
 }
 for(const m of json.materials??[])stripTextureRefs(m);
 delete json.textures;delete json.images;delete json.samplers;
 const raw=Buffer.from(JSON.stringify(json)),padded=Buffer.concat([raw,Buffer.alloc((4-raw.length%4)%4,32)]),tail=bytes.subarray(20+length),head=Buffer.from(bytes.subarray(0,20));
 head.writeUInt32LE(20+padded.length+tail.length,8);head.writeUInt32LE(padded.length,12);
 return Buffer.concat([head,padded,tail]);
}

const dir=new URL('../../characters/humans/models/',import.meta.url)
for(const file of await readdir(dir)){
 if(!file.endsWith('.glb')||/^rani/i.test(file))continue
 test(file+' expressions stay ordered and seek-stable',async t=>{
  const actor=await loadActor(new Scene(),new Response(geometryOnlyGLB(await readFile(new URL(file,dir)))))
  t.after(()=>actor.dispose())
  dressCast([{name:file.slice(0,-4)+'-0',actor}])
  const drive=raniDriver(actor);
  if(actor.extras?.rigContract==='budi-v2'){
   const w=nativeMouthWitnesses(actor);drive({});const neutral=w.gaps();
   assert.ok(neutral.every(v=>Math.abs(v)<.00005),'Budi neutral seam must close');
   const states=[];
   for(const speech of [[1,1],[.9,1.4],[.9,.58]]){drive({speech});assert.deepEqual(inspectMouth(actor),[]);const gaps=w.gaps();assert.ok(gaps[3]>.002,'vowel aperture must open on actual skin');states.push(gaps[3])}
   assert.ok(states[0]>.019,'full A must open >19mm');assert.ok(Math.abs(states[1]-states[2])>.001,'wide/round shapes must deform differently');
   for(const emotion of ['sad','angry','surprised']){drive({emotion,speech:[.9,1.1]});assert.deepEqual(inspectMouth(actor),[])}
   drive({emotion:'surprised',face:{seal:1}});assert.ok(w.gaps().every(v=>Math.abs(v)<.00025),'bilabial closure must seal native lip edges');
   drive({});assert.deepEqual(w.gaps(),neutral,'random seeks must return exact neutral geometry');
   const p=w.mesh.geometry.attributes.position,i=w.rows[3].hi,old=p.getY(i);p.setY(i,old-.05);
   assert.ok(inspectMouth(actor).length,'actual inverted native seam must fail');p.setY(i,old);return;
  }
  const g=actor.meshes.find(m=>m.material.name==='MouthLine').geometry
  const p=g.attributes.position,n=g.index.getX(2)-1
  const gap=()=>p.getY(p.count-n+(n>>1))-p.getY(n>>1)
  drive({})
  const neutral=p.array.slice(),closed=gap()
  for(const emotion of ['sad','surprised','worried','amused']){
   for(const speech of [[0,1],[.89,.69],[1,1.18]]){
    drive({emotion,speech,smile:.8,face:{cornerR:.7,pucker:.3}})
    assert.deepEqual(inspectMouth(actor),[])
    assert.ok(gap()>0&&gap()<.045)
   }
  }
  drive({emotion:'surprised',face:{seal:1}})
  assert.ok(Math.abs(gap()-closed)<.00001)
  drive({speech:[1,1]})
  assert.ok(gap()>closed*5)
  drive({})
  assert.deepEqual(p.array,neutral)
  p.setY(1,p.getY(1)+.1)
  assert.ok(inspectMouth(actor).length)
 })
}


// Bento V15 regression: native three-link fingers and expression state must
// work with the same raniDriver used by production.
test('Bento V15 native fingers, gaze, expression reset and planted walk',async t=>{
 const actor=await loadActor(new Scene(),new Response(geometryOnlyGLB(await readFile(new URL('Bento-V15.glb',dir)))))
 t.after(()=>actor.dispose())
 dressCast([{name:'Bento-V15-0',actor}])
 const drive=raniDriver(actor),b=actor.bones;
 assert.equal(Object.keys(b).length,47);
 for(const side of ['L','R'])for(const digit of ['Thumb','Index','Middle','Ring','Little']){
  assert.equal(b[digit+side].parent,b['hand'+side]);assert.equal(b[digit+'Middle'+side].parent,b[digit+side]);assert.equal(b[digit+'Distal'+side].parent,b[digit+'Middle'+side]);
 }
 assert.ok(actor.fingerSurface.articulated);
 assert.ok(actor.fingerSurface.hands.L.length>100&&actor.fingerSurface.hands.R.length>100);
 assert.notEqual(actor.fingerSurface.meshes.L,actor.fingerSurface.meshes.R);
 const value=name=>{const [mesh,index]=actor.morphs.get(name)[0];return mesh.morphTargetInfluences[index]};
 drive({gaze:[-.8,0],emotion:'tired'});assert.ok(value('LookLeft')>.7&&value('TiredEyes')>.7);
 drive({emotion:'skeptical'});assert.ok(value('SquintLeft')>value('SquintRight'));
 drive({emotion:'surprised'});assert.ok(value('EyesWide')>.7);
 drive({blink:1,gaze:[1,0]});assert.equal(value('LookRight'),0);
 drive({});assert.equal(value('EyesWide'),0);assert.equal(value('TiredEyes'),0);
 const pose=gesture=>{drive({arms:{R:{gesture},L:{gesture:'open'}}});actor.root.updateMatrixWorld(true);return ['IndexDistalR','MiddleDistalR'].map(k=>b[k].getWorldPosition(new Vector3()))};
 const opened=pose('open'),pointed=pose('point');assert.ok(opened[1].distanceTo(pointed[1])>.015);assert.ok(opened[0].distanceTo(pointed[0])<.006);
 for(const lead of ['L','R']){const plan=planWalk(actor,{lead,distance:1.24,frames:144});const locks={};for(let f=0;f<=144;f++){let p=naturalWalkPose({...plan,f});assert.deepEqual(drive(p),[]);actor.root.updateMatrixWorld(true);assert.deepEqual(inspectHands(actor),[]);for(const side of ['L','R']){if(p.feet[side].lift>.00001){delete locks[side];continue;}const pt=b['foot'+side].getWorldPosition(new Vector3());locks[side]??=pt;assert.ok(pt.distanceTo(locks[side])<.001);}}}
});
