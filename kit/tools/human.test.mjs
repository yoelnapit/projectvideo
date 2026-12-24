import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Box3} from '../engine/lib/three.module.js';
import {human,sphereSupport,handGaps} from '../engine/human.js';
import {vec} from '../engine/miniature.js';

function pose(side,grip,share){
 const person=human(new Scene(),{x:-side*.725,side,bun:side<0,color:'#008877'});
 const ball=vec(0,1.29,.56);
 const support=sphereSupport(ball,.16,side,share);
 const target=grip?support.target:vec(-side*.405,.87,.06);
 const arms=person.pose({...support,target,grip,lookAt:ball,breath:0,lean:-side*(.03+.062*grip),
   pitch:0,yaw:0,blink:0,accent:0,sway:0,open:0});
 return {arms,ball,hand:arms.find(a=>a.side===side).palm};
}
test('resting hands point down, palms inward and thumb edges forward',()=>{
 for(const s of [-1,1])for(const {palm,side,wrist} of pose(s,0,0).arms){
  const dir=(...v)=>palm.localToWorld(vec(...v)).sub(wrist);
  assert.ok(dir(side,0,0).y<-.65);
  assert.ok(dir(0,1,0).x*side<-.6);
  assert.ok(dir(0,0,-1).z>.5);
 }
});
test('both hands cup the sphere independently and clear one another',()=>{
 const boxes=[-1,1].map(s=>{
  const {hand,ball,arms}=pose(s,1,1);
  for(const arm of arms)assert.ok(arm.miss<.001&&arm.bend<1.05);
  const {minimum,base,pads}=handGaps(hand,ball,.16);
  assert.ok(minimum>=-.005&&base<=.005&&pads.filter(g=>g<=.005).length>=2);
  assert.ok(handGaps(hand,ball,.18).minimum<-.005);
  assert.ok(handGaps(hand,ball,.12).minimum>.005);
  return new Box3().setFromObject(hand,true);
 });
 assert.ok(!boxes[0].intersectsBox(boxes[1]));
});



test('collars follow torso independently of hairstyle with mirrored, intact folds',()=>{
 for(const bun of [true,false])for(const collar of ['pointed','rounded']){
  const {base,head}=human(new Scene(),{x:0,side:1,bun,collar,color:'#38d9c2',collarColor:'#badace'});
  const band=base.getObjectByName('collar-'+collar);
  assert.equal(band.parent,head.parent);
  const panels=band.children.filter(o=>o.name==='fold');
  assert.equal(panels.length,2);
  const [left,right]=panels.map(p=>p.geometry.attributes.position);
  assert.equal(left.count,right.count);
  for(let i=0;i<left.count;i++){
   const v=vec().fromBufferAttribute(left,i);
   v.x*=-1;
   assert.ok(v.distanceTo(vec().fromBufferAttribute(right,i))<1e-6);
   assert.ok(v.x>=-1e-6);
  }
  for(const panel of panels){
   const {index,attributes:{position}}=panel.geometry;
   assert.equal(panel.material.color.getHex(),0xbadace);
   const vertex=i=>vec().fromBufferAttribute(position,index.getX(i));
   for(let k=0;k<index.count;k+=3){
    const a=vertex(k),b=vertex(k+1),c=vertex(k+2);
    assert.ok(b.sub(a).cross(c.sub(a)).length()>1e-10);
   }
   assert.ok(panel.geometry.attributes.normal.getZ(0)>0);
  }
 }
 assert.throws(()=>human(new Scene(),{x:0,side:1,color:'red',collar:'typo'}),/Unknown collar/);
});

test('shirt stays tucked during a lean and detects displaced clothing',()=>{
 for(const side of [-1,1]){
  const actor=human(new Scene(),{x:-side*.725,side,bun:side<0,color:'#38d9c2'});
  const ball=vec(0,1.29,.56);
  const hip=actor.base.getObjectByName('waist');
  for(const lean of [-.13,0,.13]){
   actor.pose({...sphereSupport(ball,.16,side,1),grip:1,lookAt:ball,breath:1,
     lean,pitch:.2,yaw:.4,blink:0,accent:0,sway:0,open:0});
   assert.equal(actor.tucked(),true);
   assert.equal(hip.rotation.z,0);
  }
  const top=actor.base.getObjectByName('tucked-shirt');
  top.position.y=.1;
  assert.equal(actor.tucked(),false);
  top.position.set(.08,0,0);
  assert.equal(actor.tucked(),false);
 }
});
