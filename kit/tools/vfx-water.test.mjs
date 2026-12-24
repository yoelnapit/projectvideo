import test from 'node:test';
import assert from 'node:assert/strict';
import { createWaterSurface, createPuddle } from '../engine/vfx-water.js';

test('createWaterSurface auto-tags userData.sky=true and updates shader time', () => {
  const water = createWaterSurface({ width: 80, depth: 80, segments: [16, 16] });
  assert.equal(water.mesh.userData.sky, true);
  assert.equal(water.mesh.userData.vfx, true);
  water.update(4.25);
  assert.equal(water.mesh.material.uniforms.uTime.value, 4.25);
  water.dispose();
});

test('createPuddle auto-tags userData.sky=true and updates rain ripples', () => {
  const puddle = createPuddle({ radius: 1.1, rainIntensity: 0.5 });
  assert.equal(puddle.mesh.userData.sky, true);
  assert.equal(puddle.mesh.userData.vfx, true);
  puddle.update(2.0, { rainIntensity: 0.9 });
  assert.equal(puddle.mesh.material.uniforms.uTime.value, 2.0);
  assert.equal(puddle.mesh.material.uniforms.uRain.value, 0.9);
  puddle.dispose();
});
