import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from '../engine/lib/three.module.js';
import { seatContacts, inspectSeatedPose, seatedIdlePose } from '../engine/seated-rig.js';

test('seatedIdlePose tucks arms naturally instead of outward T-pose and grounds drop', () => {
  const base = { arms: { L: { raise: 0, out: 0.2 }, R: { raise: 0, out: 0.2 } }, tilt: 0, pitch: 0 };
  const lap = seatedIdlePose(base, { restHeight: 0.56, seatTop: 0.45, hands: 'lap', seconds: 1.2 });
  assert.ok(lap.drop > 0.06 && lap.drop < 0.12);
  assert.ok(lap.arms.L.out < 0 && lap.arms.R.out < 0);
  assert.equal(lap.arms.L.fingers.length, 5);
  assert.equal(lap.feet.L.lift, 0);
  const tbl = seatedIdlePose(base, { hands: 'table', seconds: 0.5 });
  assert.ok(tbl.arms.R.swing > lap.arms.R.swing);
});

test('seatContacts produces grounded pose passing inspectSeatedPose', () => {
  const chair = new Group();
  chair.position.set(1.2, 0, -0.5);
  chair.rotation.y = Math.PI / 4;
  const contacts = seatContacts(chair, { seatHeight: 0.45, frontEdge: 0.22 });
  assert.deepEqual(inspectSeatedPose(contacts), []);
  assert.equal(contacts.legs.length, 2);
  assert.equal(contacts.footprints.length, 2);
});

test('inspectSeatedPose catches floating pelvis and seat-front penetration', () => {
  const chair = new Group();
  const contacts = seatContacts(chair, { seatHeight: 0.45, frontEdge: 0.22 });
  contacts.seat.y += 0.05;
  contacts.legs[0][1].z -= 0.15;
  contacts.legs[0][3].y += 0.04;
  const issues = inspectSeatedPose(contacts);
  assert.ok(issues.some(s => s.includes('Pelvis misses seat')));
  assert.ok(issues.some(s => s.includes('seat front')));
  assert.ok(issues.some(s => s.includes('Sole misses floor')));
});
