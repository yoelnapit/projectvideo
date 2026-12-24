import {human} from '../engine/human.js';
import {propSupport,lipTrack,compose,continuity} from '../engine/cinema.js';
import * as T from '../engine/lib/three.module.js';
import test from 'node:test';
import assert from 'node:assert/strict';

const timeline={fps:30,shots:[{start:0,end:15,lip:true,speech:[1,14],speaker:'A'},{start:15,end:30,lip:true,speech:[16,28],speaker:'B'}]};
test('alignment is gated by time, visible speaker and shot',()=>{
 const align={characters:['m','a','u'],character_start_times_seconds:[0,.2,.55],character_end_times_seconds:[.2,.47,.9]};
 const read=lipTrack(timeline,align);
 assert.ok(read(3,'A').closed);
 assert.ok(read(12,'A').width>read(21,'B').width);
 assert.equal(read(12,'B'),null);
 assert.equal(read(12,'A',false),null);
 assert.equal(read(21,'A'),null);
 assert.equal(read(0,'A'),null);
 assert.equal(read(14,'A'),null);
 assert.throws(()=>lipTrack(timeline,{...align,character_end_times_seconds:[]}));
 const phoneme=lipTrack(timeline,{phonemes:[{symbol:'AA1',start:.1,end:.4}]});
 assert.equal(phoneme(8,'A').open,1);
 assert.ok(phoneme(13,'A').closed);
});
test('dolly fits opposing anchors and returns optical depth',()=>{
 const c=new T.PerspectiveCamera(32,9/16,.05,40),p=new T.Vector3(.8,0,0);
 const z=compose(c,new T.Vector3(),new T.Vector3(0,0,1),[{point:p,radius:.2}],p);
 assert.ok(z>1);
 assert.ok(Math.abs(new T.Vector3(-1,0,0).project(c).x)<.92);
});
test('continuity tolerates poses and detects changed costume and missing prop',()=>{
 const root=new T.Group(),m=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());
 root.add(m);const check=continuity({cast:[root]});
 m.rotation.y=1;assert.deepEqual(check(),[]);
 m.material.color.set('#abcdef');assert.deepEqual(check(),['continuity cast']);
 m.material.color.set('#ffffff');root.remove(m);assert.equal(check().length,1);
});
test('secondary motion is seekable with planted feet',()=>{
 const actor=human(new T.Scene(),{x:-.7,side:1,color:'red',age:65});
 const pos=actor.base.getObjectByName('tucked-shirt').geometry.attributes.position;
 const sample=f=>{
  actor.pose({target:new T.Vector3(-.42,1,.15),grip:0,lookAt:new T.Vector3(),breath:0,lean:0,pitch:0,yaw:0,blink:0,sway:0,accent:0,open:0,follow:f,dip:.01*f,weight:.02*f});
  assert.ok(actor.tucked());
  return pos.array.slice();
 };
 const first=sample(.5);assert.notDeepEqual(sample(0),first);assert.deepEqual(sample(.5),first);
});
for(const side of [-1,1])test('prop support side '+side,()=>{
const actor=human(new T.Scene(),{x:-side*.725,side,color:'#33aaaa'});
for(const [kind,w,h,d] of [['cup',.13,.18,.13],['phone',.18,.02,.09],['book',.24,.05,.17]]){
 const center=new T.Vector3(-side*.2,1.28+h/2,.4),rotation=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-side*.92);
 const arm=actor.pose({...propSupport(kind,center,rotation,side,h),grip:1,lookAt:center,breath:0,lean:-side*.045,pitch:.1,yaw:.2,blink:0,sway:0,accent:0,open:0}).find(a=>a.side===side);
 const gaps=[],inv=rotation.clone().invert();
 arm.palm.traverse(m=>{
 if(!m.isMesh)return;
 const pts=m.geometry.attributes.position;
 let min=99;
 for(let i=0;i<pts.count;i++){
 const {x,y,z}=m.localToWorld(new T.Vector3().fromBufferAttribute(pts,i)).sub(center).applyQuaternion(inv);
 min=Math.min(min,Math.max(Math.abs(y)-h/2,kind==='cup'?Math.hypot(x,z)-w/2:Math.max(Math.abs(z)-d/2,Math.abs(x)-w/2)));
 }
 gaps.push(Math.round(min*1000));
 });
 assert.ok(arm.miss<.001&&arm.bend<1.05);assert.ok(Math.abs(gaps[0])<=2&&Math.min(...gaps)>=-2,kind+' '+gaps);
}
});
