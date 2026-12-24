import test from 'node:test';
import assert from 'node:assert/strict';
import { createSmokeRibbon, createSmokePlume } from '../engine/vfx-smoke.js';

function assertAllFinite(arr, label) {
  for (let i = 0; i < arr.length; i++) {
    assert.ok(Number.isFinite(arr[i]), `${label}[${i}] is not finite: ${arr[i]}`);
  }
}

test('createSmokeRibbon builds valid dual-strand billboard geometry and seeks deterministically', () => {
  const ribbon = createSmokeRibbon({ segments: 32, height: 0.6 });
  assert.equal(ribbon.group.userData.sky, true);
  assert.equal(ribbon.group.userData.vfx, true);
  assert.equal(ribbon.group.children.length, 2);

  const origin = { x: 0.1, y: 0.9, z: 0.2 };
  ribbon.update(origin, 2.5, { intensity: 1 });
  const primary = ribbon.group.children[0];
  assert.equal(primary.visible, true);
  assert.equal(primary.frustumCulled, false);
  const pos1 = Float32Array.from(primary.geometry.attributes.position.array);
  assertAllFinite(pos1, 'ribbon.pos');
  assertAllFinite(primary.geometry.attributes.aTangent.array, 'ribbon.tan');
  assertAllFinite(primary.geometry.attributes.aWidth.array, 'ribbon.width');

  // Verify base starts right at origin and climbs upward.
  assert.ok(Math.abs(pos1[0] - origin.x) < 1e-4);
  assert.ok(Math.abs(pos1[1] - origin.y) < 1e-4);
  assert.ok(Math.abs(pos1[2] - origin.z) < 1e-4);
  const topY = pos1[pos1.length - 2];
  assert.ok(topY > origin.y + 0.5, `expected ribbon top > origin.y+0.5, got ${topY}`);

  // Out-of-order seek determinism: update at t=9.0 then back to t=2.5.
  ribbon.update(origin, 9.0, { intensity: 0.6 });
  ribbon.update(origin, 2.5, { intensity: 1 });
  assert.deepEqual(Array.from(primary.geometry.attributes.position.array), Array.from(pos1));

  // Inactive hides cleanly.
  ribbon.update(origin, 2.5, { active: false });
  assert.equal(primary.visible, false);
  ribbon.dispose();
});

test('createSmokePlume is a single-draw FBM plume with zero-history seek determinism', () => {
  const plume = createSmokePlume({ count: 28, startTime: 7.5, emitDuration: 1.0, life: 2.5 });
  assert.equal(plume.mesh.userData.sky, true);
  assert.equal(plume.mesh.userData.vfx, true);
  assert.equal(plume.count, 28);

  const origin = { x: 0.02, y: 1.15, z: 0.2 };
  // Before startTime: nothing visible.
  plume.update(origin, 4.0);
  assert.equal(plume.mesh.visible, false);

  // Mid-exhale: visible, finite positions & non-negative sizes.
  plume.update(origin, 8.2, { velocity: [-0.35, 0.12, 0.4] });
  assert.equal(plume.mesh.visible, true);
  const posMid = Float32Array.from(plume.mesh.geometry.attributes.position.array);
  assertAllFinite(posMid, 'plume.pos');
  assertAllFinite(plume.mesh.geometry.attributes.aSize.array, 'plume.size');
  assertAllFinite(plume.mesh.geometry.attributes.aAge.array, 'plume.age');

  // After burst completes: nothing visible.
  plume.update(origin, 12.0);
  assert.equal(plume.mesh.visible, false);

  // Seeking back to 8.2 reproduces identical positions.
  plume.update(origin, 8.2, { velocity: [-0.35, 0.12, 0.4] });
  assert.deepEqual(Array.from(plume.mesh.geometry.attributes.position.array), Array.from(posMid));

  // Continuous loop mode stays visible at any time.
  plume.update(origin, 0.2, { continuous: true });
  assert.equal(plume.mesh.visible, true);
  plume.dispose();
});
