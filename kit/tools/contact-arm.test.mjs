import {test} from 'node:test';
import assert from 'node:assert/strict';
import {contactArm} from '../engine/contact-arm.js';

const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
test('fixed bone lengths and fingertip contact during wrist rotation',()=>{
  for(const side of [-1,1]) for(let i=-12;i<=12;i++){
    const arm=contactArm([0,0],[170,35],141,103,48,i/10,side);
    assert.ok(distance(arm.tip,[170,35])<1e-8);
    assert.ok(Math.abs(distance(arm.root,arm.joint)-141)<1e-8);
    assert.ok(Math.abs(distance(arm.joint,arm.wrist)-103)<1e-8);
    assert.ok(Math.abs(distance(arm.wrist,arm.tip)-48)<1e-8);
  }
});
test('unreachable hands never stretch and invalid bends fail',()=>{
  const arm=contactArm([0,0],[300,0],141,103,48,0);
  assert.equal(arm.miss,8);
  assert.equal(arm.tip[0],292);
  assert.throws(()=>contactArm([0,0],[100,0],141,103,48,2));
});
