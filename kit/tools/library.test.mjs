import test from 'node:test';
import assert from 'node:assert/strict';
import {performance,gestures,handoff,speechAt} from '../engine/performance-library.js';
test('all motion controls remain finite at boundaries and midpoint',()=>{
 for(const kind of gestures)for(const u of [0,.5,1]){
  const pose=performance(kind,u);
  for(const [k,v] of Object.entries(pose))if(k!=='stride')assert.ok(Number.isFinite(v));
 }
});
test('one or both hands always own the prop',()=>{
 for(let f=0;f<180;f++){
  const h=handoff(f,{approach:32,contact:57,release:75,rest:105});
  assert.equal(Math.max(h.giver,h.receiver),1);
 }
 assert.throws(()=>handoff(4,{approach:0,contact:9,release:7,rest:10}));
});
test('lip sync only active on direct speech within its measured interval',()=>{
 const t={shots:[{start:0,end:6,lip:false,speech:[0,4],speaker:'A'},{start:6,end:10,lip:true,speech:[7,9],speaker:'B'}]};
 assert.deepEqual([2,6,7,9].map(f=>speechAt(t,f).lip),[null,null,'B',null]);
});
