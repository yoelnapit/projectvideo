import {test} from 'node:test';
import assert from 'node:assert/strict';
import {walkSegment,runningStride,sittingPose,checkSupports,defineActor,articulation} from '../engine/actor.js';
const actor=defineActor({id:'test',palette:{ink:'black'},voice:'silent',wardrobe:'coat',performance:'quiet',
 body:{upper:100,forearm:83,hand:44,hip:37,shoulder:69,thigh:109,shin:108},
 views:[0,90,180].map(angle=>({angle,art:{nose:angle===90?70:0}}))});
test('signed turn preserves landmarks',()=>{
 assert.equal(actor.view(-90).side,-1);
 assert.equal(actor.view(-90).nose,actor.view(90).nose);
 assert.equal(actor.view(180).nose,0);
});
test('walk and run support feet never slide',()=>{
 for(const gait of [f=>walkSegment(f,{start:0,end:72,from:-372,to:0,steps:6}),runningStride]){
  let old,flight=false;
  for(let f=0;f<=72;f++){
   const feet=gait(f).feet.map(q=>({tip:[q.x,q.lift],miss:0,planted:q.planted}));
   assert.deepEqual(checkSupports(feet,old),[]);
   flight ||= feet.every(q=>!q.planted);
   old=feet;
  }
  assert.equal(flight,gait===runningStride);
 }
 const leg=x=>[{planted:true,tip:[x,0],miss:0}];
 assert.equal(checkSupports(leg(1),leg(0)).length,1);
});
test('seating preserves shin length and floor contact',()=>{
 for(const leg of sittingPose(actor,{x:0,seatY:661,floorY:762})){
  assert.equal(leg.tip[1]+23,762);
  assert.ok(Math.abs(Math.hypot(...leg.tip.map((v,i)=>v-leg.joint[i]))-108)<1e-7);
 }
 assert.throws(()=>sittingPose(actor,{x:0,seatY:300,floorY:762}));
});
test('explicit mouth shapes respect silence, closure and timing',()=>{
 const v=articulation([[0,.2,'round'],[.2,.3,'closed'],[.3,.5,'wide']]);
 assert.equal(v(.1).round,1);assert.equal(v(.26).opening,0);
 assert.equal(v(.42).spread,1);assert.equal(v(.7).opening,0);
 assert.throws(()=>articulation([[0,.3,'open'],[.2,.4,'rest']]));
});

import {staggerTurn} from '../engine/actor.js';
test('head leads shoulders and hips in either direction without history',()=>{
 for(const direction of [1,-1]){
  const at=staggerTurn(f=>direction*f);
  const mid=at(15);
  assert.deepEqual(mid,{head:15*direction,body:10*direction,pelvis:6*direction});
  at(300);assert.deepEqual(at(15),mid);
 }
 assert.throws(()=>staggerTurn(f=>f,{shoulders:8,hips:4}));
});
