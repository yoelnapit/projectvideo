import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Scene, Group, Bone } from '../engine/lib/three.module.js';
import { loadActor } from '../engine/glb-actor.js';
import { raniDriver, planWalk, naturalWalkPose } from '../engine/rani-motion.js';
import { inspectLocomotion, inspectComposition, planWalkSequence } from '../engine/locomotion-audit.js';
import { applyMocapOverlay } from '../engine/mocap-layer.js';

function makeDummyHuman() {
  const root = new Group();
  const hips = new Bone(); hips.position.set(0, 0.9, 0);
  const footL = new Bone(); footL.position.set(-0.1, -0.9, 0);
  const footR = new Bone(); footR.position.set(0.1, -0.9, 0);
  hips.add(footL, footR);
  root.add(hips);
  return { root, bones: { hips, footL, footR } };
}

test('inspectLocomotion flags floor sliding without stepping', () => {
  const human = makeDummyHuman();
  const audit = inspectLocomotion({ windowFrames: 18 });
  const issues = [];
  for (let f = 0; f < 24; f++) {
    human.root.position.z = f * 0.015;
    human.root.updateMatrixWorld(true);
    issues.push(...audit([{ actor: human, name: 'Reza' }], f, 's1', 30));
  }
  assert.ok(issues.some(i => /sliding without stepping/i.test(i)), `Expected slide warning, got: ${issues}`);
});

test('inspectLocomotion flags locked pelvis and missing bob during walk', () => {
  const human = makeDummyHuman();
  const audit = inspectLocomotion({ windowFrames: 24 });
  const issues = [];
  for (let f = 0; f < 32; f++) {
    human.root.position.z = f * 0.018;
    const phase = (f / 8) * Math.PI;
    human.bones.footL.position.set(-0.1, -0.9 + Math.max(0, Math.sin(phase)) * 0.06, Math.cos(phase) * 0.14);
    human.bones.footR.position.set(0.1, -0.9 + Math.max(0, -Math.sin(phase)) * 0.06, -Math.cos(phase) * 0.14);
    human.root.updateMatrixWorld(true);
    issues.push(...audit([{ actor: human, name: 'Bento' }], f, 's1', 30));
  }
  assert.ok(issues.some(i => /locked pelvis/i.test(i)), `Expected locked pelvis warning, got: ${issues}`);
  assert.ok(issues.some(i => /missing weight transfer/i.test(i)), `Expected bob warning, got: ${issues}`);
});

test('inspectLocomotion flags robotic stop-start gait', () => {
  const human = makeDummyHuman();
  const audit = inspectLocomotion({ windowFrames: 24 });
  const issues = [];
  for (let f = 0; f < 36; f++) {
    // Pause completely every 6 frames mid-walk (robotic staccato stepping)
    const mod = f % 8;
    const stepBase = Math.floor(f / 8) * 0.16;
    const z = stepBase + (mod < 3 ? 0 : (mod - 3) * 0.032);
    human.root.position.z = z;
    human.bones.hips.rotation.y = Math.sin(f * 0.4) * 0.1;
    human.bones.hips.position.y = 0.9 + Math.sin(f * 0.8) * 0.02;
    const phase = (f / 4) * Math.PI;
    human.bones.footL.position.set(-0.1, -0.9 + Math.max(0, Math.sin(phase)) * 0.05, 0);
    human.bones.footR.position.set(0.1, -0.9 + Math.max(0, -Math.sin(phase)) * 0.05, 0);
    human.root.updateMatrixWorld(true);
    issues.push(...audit([{ actor: human, name: 'Bot' }], f, 's1', 30));
  }
  assert.ok(issues.some(i => /robotic stop-start/i.test(i)), `Expected stop-start warning, got: ${issues}`);
});

function stripTextures(buf) {
  const jl = buf.readUInt32LE(12);
  const g = JSON.parse(buf.subarray(20, 20 + jl).toString('utf8'));
  delete g.images;
  delete g.textures;
  delete g.samplers;
  for (const m of g.materials || []) {
    if (m.pbrMetallicRoughness) {
      delete m.pbrMetallicRoughness.baseColorTexture;
      delete m.pbrMetallicRoughness.metallicRoughnessTexture;
    }
    delete m.normalTexture;
    delete m.occlusionTexture;
    delete m.emissiveTexture;
  }
  const rest = buf.subarray(20 + jl);
  let jb = Buffer.from(JSON.stringify(g), 'utf8');
  const pad = (4 - (jb.length % 4)) % 4;
  if (pad) jb = Buffer.concat([jb, Buffer.alloc(pad, 0x20)]);
  const hdr = Buffer.alloc(20);
  hdr.writeUInt32LE(0x46546c67, 0);
  hdr.writeUInt32LE(2, 4);
  hdr.writeUInt32LE(20 + jb.length + rest.length, 8);
  hdr.writeUInt32LE(jb.length, 12);
  hdr.writeUInt32LE(0x4e4f534a, 16);
  return Buffer.concat([hdr, jb, rest]);
}

test('naturalWalkPose + planWalkSequence passes inspectLocomotion on Reza-V9', async (t) => {
  const rezaPath = fileURLToPath(new URL('../../characters/humans/models/Reza-V9.glb', import.meta.url));
  const bytes = stripTextures(await readFile(rezaPath));
  t.mock.method(globalThis, 'fetch', async () => new Response(bytes));

  const scene = new Scene();
  const actor = await loadActor(scene, 'Reza-V9.glb');
  t.after(() => actor.dispose());
  const drive = raniDriver(actor);
  const audit = inspectLocomotion({ windowFrames: 24 });
  const seq = planWalkSequence(actor, [
    { startFrame: 0, endFrame: 90, from: [0, 0], to: [0, 1.1] },
    { startFrame: 90, endFrame: 165, from: [0, 1.1], to: [0.8, 1.1] },
  ], { fps: 30 });

  const issues = [];
  for (let f = 0; f < 160; f++) {
    const s = seq(f);
    drive(s.pose);
    actor.root.position.set(s.x, 0, s.z);
    actor.root.rotation.y = s.heading;
    actor.root.updateMatrixWorld(true);
    if (f >= 6 && f <= 84) {
      issues.push(...audit([{ actor, name: 'Reza-V9' }], f, 'walk1', 30));
    }
  }
  assert.deepEqual(issues, [], `Expected natural walk to pass cleanly, got: ${issues.join('; ')}`);
});

test('inspectLocomotion flags double-foot hovering / floating sidestep', () => {
  const human = makeDummyHuman();
  const audit = inspectLocomotion({ windowFrames: 24 });
  const issues = [];
  for (let f = 0; f < 20; f++) {
    // Ground baseline established on frames 0..4
    const liftBoth = f >= 5 && f <= 12 ? 0.048 : 0;
    human.root.position.x = f >= 5 ? (f - 5) * 0.025 : 0;
    human.bones.footL.position.set(-0.1, -0.9 + liftBoth, 0);
    human.bones.footR.position.set(0.1, -0.9 + liftBoth, 0);
    human.root.updateMatrixWorld(true);
    issues.push(...audit([{ actor: human, name: 'HoverBento' }], f, 'side', 30));
  }
  assert.ok(issues.some(i => /hovering \/ both feet off ground/i.test(i)), `Expected hover warning, got: ${issues}`);
});

test('inspectComposition catches vertical pole tangent directly behind head', async () => {
  const { PerspectiveCamera } = await import('../engine/lib/three.module.js');
  const cam = new PerspectiveCamera(40, 9 / 16, 0.1, 50);
  cam.position.set(0, 1.2, -3.0);
  cam.lookAt(0, 1.0, 0);
  cam.updateMatrixWorld(true);

  const root = new Group();
  const head = new Bone(); head.position.set(0, 1.0, 0);
  root.add(head);
  root.updateMatrixWorld(true);

  const pole = new Group();
  pole.position.set(0, 0, 1.5); // directly behind head!
  pole.updateMatrixWorld(true);

  const bad = inspectComposition(cam, [{ actor: { root, bones: { head } }, name: 'Bento' }], [{ name: 'lamp', node: pole, topY: 3.0 }]);
  assert.ok(bad.some(i => /head tangent behind vertical prop 'lamp'/i.test(i)), `Expected tangent error, got: ${bad}`);

  pole.position.x = 1.1; // cleanly off-axis
  pole.updateMatrixWorld(true);
  const good = inspectComposition(cam, [{ actor: { root, bones: { head } }, name: 'Bento' }], [{ name: 'lamp', node: pole, topY: 3.0 }]);
  assert.deepEqual(good, []);
});

test('applyMocapOverlay blends real CMU walk.json without altering foot contacts', async () => {
  const clip = JSON.parse(await readFile(fileURLToPath(new URL('../motion/walk.json', import.meta.url)), 'utf8'));
  const base = { tilt: 0, twist: 0, roll: 0, pitch: 0, yaw: 0, feet: { L: { z: 0.12, lift: 0 }, R: { z: -0.05, lift: 0.04 } }, arms: { L: { swing: 0, bend: 0.15 }, R: { swing: 0, bend: 0.15 } } };
  const mixed = applyMocapOverlay(base, clip, 10, 30, { weight: 0.6, fatigue: 0.25 });
  assert.deepEqual(mixed.feet, base.feet);
  assert.notEqual(mixed.twist, base.twist);
  assert.notEqual(mixed.arms.L.swing, base.arms.L.swing);
});
