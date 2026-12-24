import {test} from 'node:test';
import assert from 'node:assert/strict';
import {actingTrack} from '../engine/performance-rig.js';

test('acting is seekable and respects actor timing',()=>{
  const pose=actingTrack({blinks:[10], gaze:[[0,1,2],[20,5,2]], reaction:[[0,0],[12,1]]});
  const sample=pose(10);
  assert.equal(sample.lid,1);
  assert.equal(pose(0).lid,0);
  assert.equal(pose(12).reaction,1);
  assert.equal(pose(300).opening,0);
  assert.deepEqual(pose(10),sample);
  assert.deepEqual(sample.gaze,[3,2]);
});
test('speaker follows envelope and changes vowels at adjacent word boundaries',()=>{
  const envelope=Array(40).fill(.15);
  envelope[5]=0;
  const pose=actingTrack({words:[[0,.5,'a'],[.5,1,'u']],envelope});
  assert.equal(pose(5).opening,0);
  assert.equal(pose(14).round,0);
  assert.equal(pose(15).round,1);
  assert.ok(pose(18).opening>0);
  assert.equal(pose(39).opening,0);
  assert.throws(()=>actingTrack({words:[[1,0,'bad']]}));
});
