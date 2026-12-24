import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Group,Mesh,BufferGeometry,Float32BufferAttribute,Matrix4,Vector3} from '../engine/lib/three.module.js';
import {validateSceneContract,gripSamples,posedGrip,sweptAabb,measureSceneContract} from '../engine/scene-contract.js';
const xBox=(x,half=.006)=>({min:[x-half,0,0],max:[x+half,1,1]});
const spec=(...checks)=>({version:1,checks});
const grip={id:'cart-L',kind:'grip',start:0,end:1,pads:['palm','index','thumb'],
 maxGapMM:4,maxPenetrationMM:3,maxDriftMM:3,opposition:{pads:['index','thumb'],minDegrees:110}};
const panel={id:'sliding-leaf',kind:'linear-panel',start:0,end:1,substeps:2};
const run=(c,observe,selection=[0,1])=>measureSceneContract(spec(c),{frames:2,fps:30,selection,observe});
const witness=(palm=.9,anchor=[0,0,0])=>({pads:Object.fromEntries(Object.entries({
 palm:[palm,-1.25,0],index:[1.37,-1.37,0],thumb:[1.3,-1,134*Math.PI/180]
}).map(([n,[gapMM,minGapMM,angle]])=>[n,{gapMM,minGapMM,angle}])),anchorMM:anchor});
test('panel crosses between clear rendered endpoints; exact interval',async()=>{
 const a=xBox(0),b=xBox(.066),target=xBox(.033);
 assert.equal(sweptAabb(a,a,target,target).hit,false);
 assert.equal(sweptAabb(b,b,target,target).hit,false);
 const hit=sweptAabb(a,b,target,target);
 assert.ok(hit.hit);
 assert.ok(Math.abs(hit.enter*1000/30-10.6060606)<1e-6);
 assert.ok(Math.abs(hit.exit*1000/30-22.7272727)<1e-6);
 const r=await run(panel,f=>({[panel.id]:{panel:xBox(.066*f),target}}));
 assert.equal(r.status,'fail');
 assert.equal(r.checks[0].measured,2);
 assert.ok(Math.abs(r.checks[0].failures[0].enterMs-10.6060606)<1e-6);
 assert.ok(Math.abs(r.checks[0].failures[1].exitMs-22.7272727)<1e-6);
 assert.equal((await run(panel,f=>({[panel.id]:{panel:xBox(.066*f),target:xBox(.1)}}))).status,'pass');
});
test('sweep tests relative motion and all axes simultaneously',()=>{
 assert.equal(sweptAabb(xBox(0),xBox(.066),xBox(.033),xBox(.099)).hit,false);
 const target=xBox(.033);target.min[1]+=2;target.max[1]+=2;
 assert.equal(sweptAabb(xBox(0),xBox(.066),target,target).hit,false);
 assert.equal(sweptAabb(xBox(0),xBox(.066),null,xBox(.033)),null);
});
test('missing witness blocks strict release; partial selection cannot claim pass',async()=>{
 const missing=await run(grip,()=>({[grip.id]:{pads:{index:{gapMM:0,minGapMM:0}}}}));
 assert.equal(missing.status,'unmeasured');
 assert.equal(missing.blocking,1);
 const partial=await run(grip,()=>({[grip.id]:witness()}),[0]);
 assert.equal(partial.status,'partial');
 assert.equal(partial.checks[0].status,'unmeasured');
 assert.equal(partial.checks[0].coverage,'partial');
 const incomplete=await run(panel,f=>f===.5?{}:{[panel.id]:{panel:xBox(0),target:xBox(.1)}});
 assert.equal(incomplete.checks[0].unmeasuredCount,2);
});
test('separate positive gap, deep intersection, opposition and local drift gates',async()=>{
 const good=await run(grip,()=>({[grip.id]:witness()}));
 assert.equal(good.status,'pass');
 const bad=await run(grip,f=>{
  const s=witness(32.4,[4.2*f,0,0]);s.pads.index.minGapMM=-6;s.pads.thumb.angle=.2;
  return {[grip.id]:s};
 });
 assert.equal(bad.status,'fail');
 assert.deepEqual([...new Set(bad.checks[0].failures.map(x=>x.reason))].sort(),
  ['object-local drift','penetration','positive gap','thumb not opposed']);
});
test('finite cylinder catches contact beyond its end, not on infinite axis',()=>{
 const p=(x,y)=>[[x,y,0],[x,y,.00001],[x,y,-.00001]];
 const s=gripSamples({radius:.02,halfLength:.05,patches:{index:p(0,.021),pastCap:p(.060,.021)},anchor:[0,0,0]});
 assert.ok(s.pads.index.gapMM<1.01);
 assert.ok(s.pads.pastCap.gapMM>10);
 assert.equal(s.pads.pastCap.angle,null);
});
test('posed sampling uses current world/cylinder matrices and distinct vertices',()=>{
 const scene=new Scene(),handle=new Group();
 scene.add(handle);handle.position.set(2,1,-1);handle.rotation.y=.84;
 const mesh=new Mesh(new BufferGeometry());handle.add(mesh);
 mesh.geometry.setAttribute('position',new Float32BufferAttribute([0,.021,0,.0001,.021,0,-.0001,.021,0],3));
 scene.updateMatrixWorld(true);
 const frame={inverse:new Matrix4().copy(handle.matrixWorld).invert(),radius:.02,halfLength:.05,
  patches:{index:{mesh,indices:[0,1,2]},duplicate:{mesh,indices:[0,0,0]}},anchor:handle.localToWorld(new Vector3())};
 assert.ok(Math.abs(posedGrip(frame).pads.index.gapMM-1)<.001);
 assert.equal(posedGrip(frame).pads.duplicate,null);
 frame.inverse.makeScale(2,1,1);
 assert.equal(posedGrip(frame),null);
});
test('schema rejects empty, duplicate, directionless or out-of-timeline checks',()=>{
 for(const s of [spec(),spec(grip,grip),spec({...grip,pads:[]}),spec({...panel,end:2}),spec({...panel,substeps:0})])
  assert.throws(()=>validateSceneContract(s,2));
 const quiet={...spec(),noCriticalContacts:'Locked camera on an empty landscape.'};
 assert.equal(validateSceneContract(quiet,2),quiet);
});
