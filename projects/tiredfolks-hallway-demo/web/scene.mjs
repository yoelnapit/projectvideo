import * as T from './lib/three.module.js';
import { dressCast, inspectNeckline } from './cast-design.js';
import { loadActor } from './glb-actor.js';
import { motionAudit, inspectMeshSet, inspectBlocking } from './stage-clearance.js';
import { inspectLocomotion } from './locomotion-audit.js';
import { loadMocapClip, crossfadeMocap } from './mocap-layer.js';
import { loadPbrMaterial, applyWorldScaleUv } from './pbr-materials.js';
import { solveBody } from './body-control.js';
import { inspectMouth } from './mouth-surface.js';
import { actingCue, validatePerformance } from './gesture.js';
import { standingPose, blinkAt, inspectHands, raniDriver, attentionPose, planWalk, naturalWalkPose } from './rani-motion.js';
import { shoeShadows } from './contact-shadow.js';
import { createFinish } from './finish.js';
import { HAND_PRESETS, TIREDFOLKS_LIGHT_PRESETS } from './tiredfolks-presets.js';

const width = Number(new URLSearchParams(location.search).get('w')) || 1080;
const height = Math.round(width * 16 / 9);
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(width, height, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
document.body.appendChild(renderer.domElement);

const scene = new T.Scene();
scene.background = new T.Color('#181f24');
scene.fog = new T.Fog('#1c252b', 4.5, 13.5);
const camera = new T.PerspectiveCamera(38, width / height, 0.08, 40);
const timeline = await (await fetch('./timeline.json')).json();

// Load hero cast + REAL CMU MoCap clips (walk_casual -> idle crossfade!)
const [bento, walkClip, idleClip] = await Promise.all([
  loadActor(scene, './Bento-V15.glb'),
  loadMocapClip('walk_casual', './motion/'),
  loadMocapClip('idle', './motion/'),
]);
const cast = [{ name: 'Bento-V15-0', actor: bento, human: true }];
const humans = cast;
dressCast(cast, { original: timeline.design === 'original' });
const post = createFinish(renderer, width, height);

// Load universal CC0 Poly Haven PBR materials (ZERO untextured plastic surfaces!)
const [tileMat, wallMat, ceilMat, metalMat, woodMat, darkMetalMat] = await Promise.all([
  loadPbrMaterial('tile', { color: 0xdce4e8, roughness: 0.72, metalness: 0.04, normalScale: 0.65 }),
  loadPbrMaterial('plaster', { color: 0xd4d9d6, normalScale: 0.55 }),
  loadPbrMaterial('concrete', { color: 0xadb4b6, normalScale: 0.70 }),
  loadPbrMaterial('metal', { color: 0xc2c8cc, roughness: 0.62, metalness: 0.88, normalScale: 0.45 }),
  loadPbrMaterial('wood', { color: 0x8f6b4b, normalScale: 0.75 }),
  loadPbrMaterial('metal', { color: 0x4b5156, roughness: 0.72, metalness: 0.82, normalScale: 0.40 }),
]);

function makeBox(w, h, d, mat, tileM, x, y, z, shadow = true) {
  const geo = applyWorldScaleUv(new T.BoxGeometry(w, h, d), tileM);
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.receiveShadow = true;
  m.castShadow = shadow;
  scene.add(m);
  return m;
}

// --- Late-Night Institutional Corridor (built 100% with real CC0 Poly Haven PBR!) ---
const hallW = 2.65, hallH = 2.72, hallLen = 11.0, zMid = -1.6;
makeBox(hallW, 0.08, hallLen, tileMat, 1.35, 0, -0.04, zMid, false);            // glossy ceramic tile floor
makeBox(hallW, 0.12, hallLen, ceilMat, 1.8, 0, hallH + 0.06, zMid, false);     // worn concrete ceiling
const leftWall = makeBox(0.14, hallH, hallLen, wallMat, 1.9, -hallW / 2 - 0.07, hallH / 2, zMid, false);
const rightWall = makeBox(0.14, hallH, hallLen, wallMat, 1.9, hallW / 2 + 0.07, hallH / 2, zMid, false);
makeBox(hallW + 0.3, hallH + 0.2, 0.16, wallMat, 1.8, 0, hallH / 2, 1.65, false); // far end wall behind elevator
makeBox(hallW + 0.3, hallH + 0.2, 0.16, wallMat, 1.8, 0, hallH / 2, -7.1, false); // back wall behind camera

// Concrete baseboards & brushed-metal handrail along both walls
for (const side of [-1, 1]) {
  makeBox(0.04, 0.14, hallLen, ceilMat, 1.6, side * (hallW / 2 - 0.02), 0.07, zMid, false);
  makeBox(0.035, 0.055, hallLen, darkMetalMat, 1.2, side * (hallW / 2 - 0.04), 0.92, zMid, false);
}

// Brushed-metal elevator doors + wood-framed side noticeboard at far end (z = +1.56)
makeBox(1.56, 2.24, 0.06, darkMetalMat, 1.2, 0, 1.12, 1.54, false); // outer frame
makeBox(0.68, 2.12, 0.05, metalMat, 1.1, -0.35, 1.06, 1.51, false); // left door
makeBox(0.68, 2.12, 0.05, metalMat, 1.1, 0.35, 1.06, 1.51, false);  // right door
// Warm amber floor indicator strip & call button panel (sharp Tiredfolks cool-vs-warm contrast!)
const callPanel = makeBox(0.16, 0.34, 0.04, darkMetalMat, 0.8, 0.94, 0.96, 1.54, false);
const warmGlowMat = new T.MeshStandardMaterial({ color: '#ffd999', emissive: '#ffaa44', emissiveIntensity: 3.0, roughness: 0.2 });
const callLed = new T.Mesh(new T.BoxGeometry(0.05, 0.05, 0.02), warmGlowMat);
callLed.position.set(0.94, 0.96, 1.515);
scene.add(callLed);
const floorDisp = new T.Mesh(new T.BoxGeometry(0.32, 0.10, 0.03), warmGlowMat);
floorDisp.position.set(0, 2.34, 1.52);
scene.add(floorDisp);

// Wood-framed side door on left wall for architectural richness
makeBox(0.06, 2.12, 0.92, woodMat, 1.0, -hallW / 2 + 0.02, 1.06, -0.55, false);
makeBox(0.08, 0.06, 1.04, darkMetalMat, 1.0, -hallW / 2 + 0.02, 2.15, -0.55, false);

// Overhead sterile fluorescent light panels (~5400K) + warm amber elevator accent
const fluoMat = new T.MeshStandardMaterial({ color: '#eef7f4', emissive: '#d8f0ea', emissiveIntensity: 2.2, roughness: 0.3 });
for (const lz of [-3.2, -0.8, 1.0]) {
  const panel = new T.Mesh(new T.BoxGeometry(0.92, 0.04, 0.34), fluoMat);
  panel.position.set(0, hallH - 0.02, lz);
  scene.add(panel);
  const pl = new T.PointLight(0xd9eee9, lz === -0.8 ? 4.2 : 2.8, 7.2, 1.4);
  pl.position.set(0, hallH - 0.25, lz);
  scene.add(pl);
}

// Primary soft shadow-casting key light angled down the hall
const hemi = new T.HemisphereLight(0xbfd0cf, 0x3b4042, 0.95);
const keyLight = new T.DirectionalLight(0xeef6f4, 1.9);
keyLight.position.set(0.75, 2.65, -0.9);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.near = 0.5; keyLight.shadow.camera.far = 10;
keyLight.shadow.camera.left = -2.2; keyLight.shadow.camera.right = 2.2;
keyLight.shadow.camera.top = 2.6; keyLight.shadow.camera.bottom = -1.2;
keyLight.shadow.bias = -0.0004;
const warmElev = new T.PointLight(0xffb55c, 4.0, 5.5, 1.5);
warmElev.position.set(0.35, 1.85, 1.25);
scene.add(hemi, keyLight, warmElev);

const look = { ...TIREDFOLKS_LIGHT_PRESETS.overcastMorning.grade, sat: 0.94, vig: 0.16, cinf: 0.0 };

const blockers = [
  { name: 'leftWall', node: leftWall, min: [-0.08, -hallH / 2, -hallLen / 2], max: [0.08, hallH / 2, hallLen / 2] },
  { name: 'rightWall', node: rightWall, min: [-0.08, -hallH / 2, -hallLen / 2], max: [0.08, hallH / 2, hallLen / 2] },
];

const drive = raniDriver(bento);
validatePerformance(timeline, ['Bento-V15-0']);
const walkPlan = planWalk(bento, {
  ...timeline.walks['Bento-V15-0'],
  fps: timeline.fps,
});

const contactLight = shoeShadows(scene, humans, { floorAt: () => 0.0 });
const inspectMotion = motionAudit();
const checkLocomotion = inspectLocomotion();

const smooth = (x, a, b) => {
  const t = T.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function stageFrame(frame) {
  const issues = [];
  const fps = timeline.fps;
  const seconds = frame / fps;

  bento.root.position.set(0.0, 0.0, 0.0);
  bento.root.rotation.y = 0;

  // Base continuous naturalWalkPose + REAL CMU MoCap crossfade (walk_casual -> idle)!
  const walkBase = naturalWalkPose({ ...walkPlan, f: frame, mood: 'calm', smile: 0 });
  const fadeToIdle = smooth(frame, 155, 205);
  const pose = crossfadeMocap(walkBase, walkClip, idleClip, fadeToIdle, frame, fps, {
    weight: 0.58,
    fatigue: 0.30,
    fromOpts: { speed: 0.92, loop: true },
    toOpts: { speed: 0.75, loop: true },
  });
  pose.blink = blinkAt(seconds, 0);

  // Subtle head glance toward the glowing amber call button as Bento arrives
  const lookTarget = frame < 220 ? new T.Vector3(0.94, 0.96, 1.52) : new T.Vector3(0.15, 1.42, 1.52);
  const attn = attentionPose(bento, pose, lookTarget, seconds * 30, { start: 135, duration: 28, reactionSmile: 0 });
  for (const k of ['yaw', 'pitch', 'twist', 'tilt']) pose[k] = attn[k];
  pose.gaze = attn.gaze;

  pose.arms = {
    L: { ...pose.arms.L, fingers: HAND_PRESETS.relaxed },
    R: { ...pose.arms.R, fingers: HAND_PRESETS.relaxed },
  };

  const cued = actingCue(pose, timeline.acting['Bento-V15-0'], frame, fps);
  issues.push(...solveBody(bento, drive, cued));
  bento.root.updateMatrixWorld(true);
  contactLight();

  // 3 clean motivated shots inside the PBR corridor!
  const tShot = (a, b) => T.MathUtils.clamp((frame - a) / Math.max(1, b - a), 0, 1);
  if (frame < 120) {
    // Shot 1: Wide symmetrical deadpan corridor establishing shot — full body, glossy tiles & elevator doors!
    const u = tShot(0, 119);
    camera.position.set(0.0, 1.24, T.MathUtils.lerp(-5.35, -4.65, u));
    camera.fov = 46;
    camera.updateProjectionMatrix();
    camera.lookAt(0.0, 0.90, 1.5);
  } else if (frame < 215) {
    // Shot 2: Clean medium-wide 3/4 — full head-to-boot Bento arriving before the elevator & amber button
    const u = tShot(120, 214);
    camera.position.set(-1.08 + u * 0.14, 1.08, -2.55 + u * 0.25);
    camera.fov = 44;
    camera.updateProjectionMatrix();
    camera.lookAt(0.08, 0.85, 0.65);
  } else {
    // Shot 3: Tight close-up payoff INSIDE corridor (z < 1.44, clear of elevator doors at z=1.51!)
    const u = tShot(215, 299);
    const hp = bento.bones.head.getWorldPosition(new T.Vector3());
    const camZ = Math.min(1.40, hp.z + 1.26);
    camera.position.set(hp.x - 0.34 + u * 0.08, hp.y + 0.14, camZ);
    camera.fov = 39;
    camera.updateProjectionMatrix();
    camera.lookAt(hp.x + 0.02, hp.y + 0.12, hp.z);
  }

  return { issues, shot: timeline.shots.find(s => frame >= s.start && frame < s.end) };
}

window.inspectFrame = (frame) => {
  const { issues, shot } = stageFrame(frame);
  const out = [...issues];
  out.push(...inspectMouth(bento), ...inspectNeckline(bento), ...inspectHands(bento));
  out.push(...checkLocomotion(humans, frame, shot, timeline.fps));
  out.push(...inspectMotion(humans, blockers, frame, shot, timeline.fps));
  out.push(...inspectMeshSet(cast, blockers));
  out.push(...inspectBlocking({ humans, blockers, contacts: [], extra: [] }));
  return out;
};

window.renderFrame = (frame, grade) => {
  stageFrame(frame);
  post.render(scene, camera, { ...look, ...grade });
};

window.ready = true;
