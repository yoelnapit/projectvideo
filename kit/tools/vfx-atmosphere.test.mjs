import test from 'node:test';
import assert from 'node:assert/strict';
import { createRain, createDustMotes, createLightShaft, createBokehLights } from '../engine/vfx-atmosphere.js';

test('createBokehLights builds single-draw 50mm bokeh discs tagged sky/vfx', () => {
  const bokeh = createBokehLights({ count: 20, center: [0, 1.5, -5] });
  assert.equal(bokeh.mesh.userData.sky, true);
  assert.equal(bokeh.mesh.userData.vfx, true);
  assert.equal(bokeh.count, 20);
  bokeh.update(2.4, { intensity: 0.8 });
  assert.equal(bokeh.mesh.visible, true);
  bokeh.update(2.4, { active: false });
  assert.equal(bokeh.mesh.visible, false);
  bokeh.dispose();
});

test('createRain builds streaks + ripples, tags vfx/sky, and updates deterministically', () => {
  const rain = createRain({ count: 60, rippleCount: 16, ripples: true });
  assert.equal(rain.group.userData.sky, true);
  assert.equal(rain.group.userData.vfx, true);
  assert.equal(rain.group.children.length, 2);
  rain.update(1.5, { intensity: 0.8, center: [1, 0, -2] });
  assert.equal(rain.group.visible, true);
  rain.update(1.5, { intensity: 0 });
  assert.equal(rain.group.visible, false);
  rain.dispose();
});

test('createDustMotes builds finite single-draw quads tagged sky/vfx', () => {
  const motes = createDustMotes({ count: 32, center: [0, 1.2, 0] });
  assert.equal(motes.mesh.userData.sky, true);
  assert.equal(motes.mesh.userData.vfx, true);
  assert.equal(motes.mesh.frustumCulled, false);
  motes.update(3.2, { intensity: 0.7 });
  assert.equal(motes.mesh.visible, true);
  for (const v of motes.mesh.geometry.attributes.position.array) {
    assert.ok(Number.isFinite(v));
  }
  motes.update(3.2, { active: false });
  assert.equal(motes.mesh.visible, false);
  motes.dispose();
});

test('createLightShaft tags sky/vfx and toggles visibility cleanly', () => {
  const shaft = createLightShaft({ topRadius: 0.12, bottomRadius: 1.4, height: 3.2 });
  assert.equal(shaft.mesh.userData.sky, true);
  assert.equal(shaft.mesh.userData.vfx, true);
  shaft.setIntensity(0.5);
  assert.equal(shaft.mesh.visible, true);
  shaft.setIntensity(0);
  assert.equal(shaft.mesh.visible, false);
  shaft.dispose();
});
