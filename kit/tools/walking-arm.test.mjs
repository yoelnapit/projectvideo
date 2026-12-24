import test from 'node:test';
import assert from 'node:assert/strict';
import {walkingArm} from '../engine/walking-arm.js';
import {contactArm} from '../engine/contact-arm.js';

const body={upper:100,forearm:83,hand:44};
function sample(side,gap,t){
 const root=[side*10,366],goal=[side*39,450];
 const reach=contactArm(root,goal,100,83,44,side*.48,-side);
 return walkingArm(root,body,side,gap,1-t,reach,t);
}
test('walking hands swing opposite the same-side foot, fingers below cuffs',()=>{
 for(const side of [-1,1]){
  const back=sample(side,-68,0),forward=sample(side,68,0);
  assert.ok(side*(forward.wrist[0]-back.wrist[0])>0);
  for(const arm of [back,forward])assert.ok(arm.tip[1]>arm.wrist[1]&&arm.wrist[1]>arm.joint[1]);
 }
});
test('arm lengths stay fixed through reach and both hands reach the prop',()=>{
 for(const side of [-1,1]){
  for(let i=0;i<=25;i++){
   const a=sample(side,48,i/25);
   for(const [p,q,length] of [[a.root,a.joint,100],[a.joint,a.wrist,83],[a.wrist,a.tip,44]])
    assert.ok(Math.abs(Math.hypot(p[0]-q[0],p[1]-q[1])-length)<1e-6);
   if(i===25)assert.ok(Math.hypot(a.tip[0]-side*39,a.tip[1]-450)<1e-6);
  }
 }
});
