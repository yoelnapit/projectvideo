import test from 'node:test';
import assert from 'node:assert/strict';
import { TIREDFOLKS_LIGHT_PRESETS, HAND_PRESETS, applyTiredfolksPreset } from '../engine/tiredfolks-presets.js';

test('HAND_PRESETS contains valid 5-finger curls in [0, 1] including pinchGrip', () => {
  assert.ok(Array.isArray(HAND_PRESETS.pinchGrip));
  for (const [name, curls] of Object.entries(HAND_PRESETS)) {
    assert.equal(curls.length, 5, `${name} must have 5 finger values`);
    for (const v of curls) {
      assert.ok(Number.isFinite(v) && v >= 0 && v <= 1, `${name} curl out of range: ${v}`);
    }
  }
});

test('applyTiredfolksPreset updates lights, background, exposure, and look grade', () => {
  const mkLight = () => ({
    intensity: 0,
    color: { hex: 0, setHex(v) { this.hex = v; } },
    groundColor: { hex: 0, setHex(v) { this.hex = v; } },
    position: { xyz: null, set(...a) { this.xyz = a; } },
  });
  const scene = { background: { val: '', set(v) { this.val = v; } } };
  const renderer = { toneMappingExposure: 1 };
  const look = { sat: 1, vig: 0 };
  const hemi = mkLight(), key = mkLight(), rim = mkLight(), fill = mkLight();

  for (const name of Object.keys(TIREDFOLKS_LIGHT_PRESETS)) {
    const p = applyTiredfolksPreset(name, { scene, renderer, hemi, key, rim, fill, look });
    assert.equal(scene.background.val, p.background);
    assert.equal(renderer.toneMappingExposure, p.exposure);
    assert.equal(key.intensity, p.key.intensity);
    assert.equal(look.sat, p.grade.sat);
    assert.equal(look.vig, p.grade.vig);
  }
  assert.throws(() => applyTiredfolksPreset('nonexistent', { scene }));
});
