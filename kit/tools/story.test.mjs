import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crossing,performancePlan,castMember,material,atmosphere,shoulderCamera} from '../engine/story.js';
import {human} from '../engine/human.js';
import * as T from '../engine/lib/three.module.js';

test('both directions plant and finish without crossing ankles',()=>{
 for(const sign of [-1,1]){
  let prior;
  for(let f=0;f<=60;f++){
   const {x,steps}=crossing(f,0,60,0,.8*sign,6);
   const feet=[-1,1].map(s=>({x:x+steps[s].x+s*.113,y:steps[s].y}));
   assert.ok(feet[0].x<feet[1].x);
   assert.ok(feet.some(p=>p.y===0));
   if(prior)feet.forEach((p,i)=>{if(!p.y&&!prior[i].y)assert.ok(Math.abs(p.x-prior[i].x)<1e-6)});
   prior=feet;
  }
 }
 assert.throws(()=>crossing(0,0,40,0,.9,3));
});
test('listener response follows an explicit stress word',()=>{
 const story=performancePlan({fps:30,shots:[{speaker:'A',start:0,end:60,notes:{aksen:['Wait'],ekspresi:['ragu']},words:[[.5,.6,'wait'],[1,1.6,'here']]}]});
 assert.equal(story.cues[0].apex,15);
 assert.equal(story.sample(15,'A').mood,'hesitate');
 assert.ok(story.sample(20,'B').beat>story.sample(15,'B').beat);
 assert.throws(()=>story.sample(60,'A'));
});
test('library and outfit variants, articulated seat, finger curl',()=>{
 for(const outfit of ['shirt','jacket','hoodie','dress']){
  const options=castMember({A:{outfit,color:'blue',side:1,articulated:true} },'A',{x:0});
  const actor=human(new T.Scene(),options);
  const pose={grip:0,blink:0,yaw:0,pitch:0,accent:0,lean:0,sway:0,open:0,lookAt:new T.Vector3(),breath:0,dip:.4,seated:1,steps:{'1':{z:.46},'-1':{z:.46}}};
  const hand=actor.pose(pose).find(x=>x.side===1).palm;
  const angles=()=>hand.children.filter(o=>o.isGroup).map(o=>o.rotation.z);
  const before=angles();
  actor.pose({...pose,fingers:[0,.3,0,0,0]});
  assert.notEqual(angles()[0],before[0]);assert.deepEqual(angles().slice(1),before.slice(1));
  assert.ok(actor.tucked()&&actor.legs.every(l=>l.miss<.001));
  assert.throws(()=>actor.pose({...pose,fingers:[1]}));
 }
 assert.throws(()=>castMember({},'A',{}));
});
test('weather and shoulders are deterministic',()=>{
 const scene=new T.Scene(),weather=atmosphere(scene,'rain');
 const sample=f=>{weather(f,.2);return scene.children[0].geometry.attributes.position.array.slice()};
 const first=sample(12);assert.notDeepEqual(first,sample(14));assert.deepEqual(first,sample(12));
 const p=shoulderCamera(new T.Vector3(),new T.Vector3(1,1,1),1);
 assert.ok(p.eye.x<0);
 assert.ok(material('glass','white').transparent);
});

test('prop ownership and blocking survive cuts and random seeking',async()=>{
 const {stageMemory}=await import('../engine/story.js');
 const initial={cast:{Lina:[-1,0,0]},supports:['stand'],owners:{star:'stand'}};
 const events=[{frame:53,actor:'Lina',position:[-.68,0,0]},{frame:249,prop:'star',from:'stand',to:'Lina'}];
 const at=stageMemory(initial,events);
 assert.equal(at(400).owners.star,'Lina');
 assert.equal(at(248).owners.star,'stand');
 assert.equal(at(249).cast.Lina[0],-.68);
 at(250).owners.star='stand';assert.equal(at(250).owners.star,'Lina');
 assert.throws(()=>stageMemory(initial,[...events,events[1]]));
});

test('forward approach locks planted ankles and headings in both directions',async()=>{
 const {approachSeat,shoeClearance}=await import('../engine/story.js');
 for(const side of [-1,1]){
  const actor=human(new T.Scene(),{side,x:0,color:'green',articulated:true});
  const feet=new Map(),landings=[];
  for(let f=0;f<=56;f++){
   const g=approachSeat(f,0,56,0,side*.8);
   actor.base.position.x=g.x;
   actor.base.rotation.y=g.heading;
   actor.pose({steps:g.steps,walking:1,stride:g.swing,dip:g.dip,weight:g.support*.032,
    lean:g.lean,twist:g.twist,lookAt:new T.Vector3(),grip:0,yaw:0,pitch:0,blink:0,accent:0,sway:0,open:0,breath:0});
   assert.deepEqual(shoeClearance(actor.legs),[]);
   assert.deepEqual(actor.garmentHits(),[]);
   assert.ok(Object.values(g.steps).some(step=>step.plant));
   for(const leg of actor.legs){
    assert.ok(leg.miss<.001);
    const foot=leg.leg.getWorldPosition(new T.Vector3()),angle=g.heading+leg.leg.rotation.y;
    const prior=feet.get(leg.s),plant=g.steps[leg.s].plant;
    if(plant&&prior?.plant){
     assert.ok(prior.foot.distanceTo(foot)<1e-6);
     assert.ok(Math.abs(angle-prior.angle)<1e-6);
    }
    if(plant&&prior&&!prior.plant)landings.push(f);
    feet.set(leg.s,{foot,plant,angle});
   }
  }
  assert.deepEqual(landings,[16,34,51]);
 }
});

test('shoe checks catch floor penetration and a crossed stance',async()=>{
 const {shoeClearance}=await import('../engine/story.js');
 const actor=human(new T.Scene(),{side:1,x:0,color:'green',articulated:true});
 const [left,right]=actor.legs;
 left.leg.position.y=-.02;
 assert.ok(shoeClearance(actor.legs).includes('shoe below floor'));
 left.leg.position.copy(right.leg.position);
 assert.ok(shoeClearance(actor.legs).includes('shoe overlap'));
});

test('hand entering shirt is reported even if wrist target is reachable',()=>{
 const actor=human(new T.Scene(),{side:1,x:0,color:'green',articulated:true});
 const limbs=actor.pose({grip:0,dip:0,lean:0,twist:0,lookAt:new T.Vector3(),grasp:null,
  yaw:0,pitch:0,blink:0,accent:0,sway:0,open:0,breath:0});
 const arm=limbs.find(a=>a.side===1);
 arm.palm.position.set(0,.22,0);
 assert.ok(actor.garmentHits().some(msg=>msg.startsWith('shirt 1')));
});
