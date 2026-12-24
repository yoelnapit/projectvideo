import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { BoxGeometry } from '../engine/lib/three.module.js';
import { PBR_PRESETS, applyWorldScaleUv } from '../engine/pbr-materials.js';
import { crossfadeMocap } from '../engine/mocap-layer.js';

test('all 6 universal CC0 PBR presets exist on disk in assets/textures/pbr', () => {
  for (const [name, p] of Object.entries(PBR_PRESETS)) {
    for (const [slot, ext] of Object.entries(p.ext)) {
      const f = fileURLToPath(new URL(`../../assets/textures/pbr/${p.id}/${slot}.${ext}`, import.meta.url));
      assert.ok(fs.existsSync(f), `Missing PBR map for ${name}/${slot}: ${f}`);
      assert.ok(fs.statSync(f).size > 5000, `Suspiciously tiny PBR map: ${f}`);
    }
  }
});

test('applyWorldScaleUv generates finite scaled UVs matching box dimensions', () => {
  const geo = new BoxGeometry(4, 2, 1);
  applyWorldScaleUv(geo, 2.0);
  const uv = geo.attributes.uv;
  assert.ok(uv && uv.count === geo.attributes.position.count);
  let maxAbs = 0;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    assert.ok(Number.isFinite(u) && Number.isFinite(v));
    maxAbs = Math.max(maxAbs, Math.abs(u), Math.abs(v));
  }
  assert.ok(maxAbs >= 0.9 && maxAbs <= 1.1, `Expected 4m box / 2m tile -> max UV ~1.0, got ${maxAbs}`);
});

test('all 8 CMU MoCap clips load cleanly and crossfadeMocap preserves foot contacts', async () => {
  const expected = ['walk', 'walk_casual', 'jog', 'idle', 'turn', 'wave', 'lift', 'sit'];
  const clips = {};
  for (const name of expected) {
    const p = fileURLToPath(new URL(`../motion/${name}.json`, import.meta.url));
    const data = JSON.parse(await readFile(p, 'utf8'));
    assert.ok(data.samples?.length > 10 && Number.isFinite(data.hz), `Invalid clip: ${name}`);
    clips[name] = data;
  }
  const base = { tilt: 0, twist: 0, roll: 0, pitch: 0, yaw: 0, feet: { L: { z: 0.1, lift: 0 }, R: { z: -0.1, lift: 0.03 } }, arms: { L: { swing: 0, bend: 0.15 }, R: { swing: 0, bend: 0.15 } } };
  const mid = crossfadeMocap(base, clips.walk, clips.idle, 0.5, 12, 30, { weight: 0.6 });
  assert.deepEqual(mid.feet, base.feet);
  assert.ok(Number.isFinite(mid.twist) && Number.isFinite(mid.arms.L.swing));
});

test('park_bench.glb FootPadF_0 aligns accurately beneath FrontLeg_0 bottom', () => {
  const p = fileURLToPath(new URL('../../assets/sets/park_bench.glb', import.meta.url));
  const b = fs.readFileSync(p);
  const g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'));
  const leg = g.nodes.find(n => n.name === 'FrontLeg_0');
  const pad = g.nodes.find(n => n.name === 'FootPadF_0');
  assert.ok(leg && pad);
  // Compute world Z of FrontLeg_0 bottom center (local y = -0.205) using its quaternion
  const [qx, qy, qz, qw] = leg.rotation || [0, 0, 0, 1];
  const vy = -0.205;
  const dz = 2 * (qy * (qx * 0 + qy * vy) + qz * (qw * 0) - qw * (qx * vy));
  const legBotZ = leg.translation[2] + (2 * (qy * qz + qw * qx) * vy);
  const diffMm = Math.abs(pad.translation[2] - legBotZ) * 1000;
  assert.ok(diffMm < 8, `FootPadF_0 misaligned from FrontLeg_0 bottom by ${diffMm.toFixed(1)}mm (padZ=${pad.translation[2]}, legBotZ=${legBotZ.toFixed(4)})`);
});
