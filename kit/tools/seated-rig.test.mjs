import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from '../engine/lib/three.module.js';
import { seatContacts, inspectSeatedPose, seatedIdlePose, lerpFingers, planReachActing } from '../engine/seated-rig.js';

test('seatedIdlePose preserves incoming MoCap arm offsets and keeps L/R asymmetric', () => {
  const base = {
    arms: {
      L: { raise: 0.08, out: 0.02, swing: 0.05, bend: 0.04, fingers: [0.1, 0.2, 0.2, 0.3, 0.3] },
      R: { raise: -0.06, out: 0.0, swing: -0.04, bend: 0.08, fingers: [0.15, 0.25, 0.25, 0.35, 0.35] },
    },
    tilt: 0,
    pitch: 0,
  };
  const lap = seatedIdlePose(base, { restHeight: 0.56, seatTop: 0.45, hands: 'lap', seconds: 1.2 });
  assert.ok(lap.drop > 0.06 && lap.drop < 0.12);
  assert.notEqual(lap.arms.L.raise, lap.arms.R.raise, 'L and R arms must not be mirrored static twins');
  assert.notEqual(lap.arms.L.swing, lap.arms.R.swing);
  // Confirm incoming MoCap delta actually influenced output
  const neutral = seatedIdlePose({ arms: { L: {}, R: {} }, tilt: 0, pitch: 0 }, { restHeight: 0.56, seatTop: 0.45, hands: 'lap', seconds: 1.2 });
  assert.notEqual(lap.arms.L.raise, neutral.arms.L.raise, 'seatedIdlePose must preserve incoming MoCap arm motion');
  assert.equal(lap.feet.L.lift, 0);
  const tbl = seatedIdlePose(base, { hands: 'table', seconds: 0.5 });
  assert.ok(tbl.arms.R.swing > lap.arms.R.swing);
});

test('lerpFingers interpolates smoothly with staggered timing (no 1-frame snap)', () => {
  const a = [0.1, 0.2, 0.2, 0.2, 0.2];
  const b = [0.6, 0.8, 0.8, 0.8, 0.8];
  assert.deepEqual(lerpFingers(a, b, 0), a);
  assert.deepEqual(lerpFingers(a, b, 1), b);
  const mid = lerpFingers(a, b, 0.45);
  for (let i = 0; i < 5; i++) {
    assert.ok(mid[i] > a[i] && mid[i] < b[i], `finger ${i} must ease smoothly between endpoints`);
  }
  assert.ok(mid[3] > mid[0], 'ring finger should slightly lead thumb for organic stagger');
});

test('planReachActing leads with head/eyes before arm, leans torso, and outputs continuous Bezier arc', () => {
  const base = seatedIdlePose({ arms: { L: {}, R: {} }, tilt: 0, yaw: 0, pitch: 0 });
  const lead = planReachActing(base, { frame: 136, startFrame: 140, peakStart: 175, peakEnd: 215, endFrame: 255, side: 'R', leadFrames: 8, targetFingers: [0.52, 0.7, 0.74, 0.76, 0.72] });
  assert.ok(lead.headW > 0, 'head/eyes must begin leading before arm starts moving');
  assert.equal(lead.armW, 0, 'arm should not yet move during anticipation lead');

  const mid = planReachActing(base, { frame: 162, startFrame: 140, peakStart: 175, peakEnd: 215, endFrame: 255, side: 'R', leadFrames: 8, targetFingers: [0.52, 0.7, 0.74, 0.76, 0.72] });
  assert.ok(mid.armW > 0.4 && mid.armW < 1);
  assert.ok(mid.pose.tilt > base.tilt, 'torso should lean subtly into reach');
  assert.ok(mid.pose.arms.L.raise < base.arms.L.raise, 'opposite arm should counterbalance subtly');

  const p0 = new Vector3(0.2, 0.65, 0.1);
  const p3 = new Vector3(0.24, 0.84, 0.42);
  const arcPt = mid.wristArc(p0, p3, { clearY: 0.74, arcOut: 0.06, arcUp: 0.08 });
  assert.ok(Number.isFinite(arcPt.x) && Number.isFinite(arcPt.y) && Number.isFinite(arcPt.z));
  assert.ok(arcPt.y >= 0.74, 'Bezier arc should clear tabletop cleanly');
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
