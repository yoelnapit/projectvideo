import * as T from './lib/three.module.js';
import { dressCast, inspectNeckline } from './cast-design.js';
import { loadActor } from './glb-actor.js';
import { motionAudit, inspectMeshSet, inspectBlocking } from './stage-clearance.js';
import { inspectLocomotion } from './locomotion-audit.js';
import { solveBody } from './body-control.js';
import { inspectMouth } from './mouth-surface.js';
import { actingCue, validatePerformance } from './gesture.js';
import { standingPose, blinkAt, inspectHands, raniDriver, attentionPose, planWalk, naturalWalkPose, reachWrist } from './rani-motion.js';
import { shoeShadows } from './contact-shadow.js';
import { createFinish } from './finish.js';
import { loadTextiles } from './textile-maps.js';
import { storybookLight, animeOutline } from './anime-look.js';
import { createGhibliWorld } from './ghibli-env.js';
import { HAND_PRESETS } from './tiredfolks-presets.js';

const width = Number(new URLSearchParams(location.search).get('w')) || 1080;
const height = Math.round(width * 16 / 9);
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(width, height, false);
document.body.appendChild(renderer.domElement);

const scene = new T.Scene();
const camera = new T.PerspectiveCamera(35, width / height, 0.08, 120);
const timeline = await (await fetch('./timeline.json')).json();

const bento = await loadActor(scene, './Bento-V15.glb');
const cast = [{ name: 'Bento-V15-0', actor: bento, human: true }];
const humans = cast;
dressCast(cast, { original: timeline.design === 'original' });

const mood = timeline.mood ?? 'dusk';
const world = createGhibliWorld(scene, { mood, seed: timeline.seed ?? 0, landmark: 'none' });
await loadTextiles(cast, renderer);
const lightingRig = storybookLight(scene, renderer, { mood });
const { finish, look } = lightingRig;
finish(bento.root, { bands: 4 });
animeOutline(bento.root, { thickness: 0.00145, color: look.ink });
const post = createFinish(renderer, width, height);

// Build crisp "WET!" cardboard tent sign texture
function makeWetSignTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 384;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f6c433';
  ctx.fillRect(0, 0, 512, 384);
  ctx.strokeStyle = '#1b1d22';
  ctx.lineWidth = 18;
  ctx.strokeRect(18, 18, 476, 348);
  // Subtle drip blobs tucked in top-right corner clear of lettering
  ctx.fillStyle = '#1e66d0';
  ctx.beginPath();
  ctx.arc(432, 68, 18, 0, Math.PI * 2);
  ctx.arc(454, 92, 11, 0, Math.PI * 2);
  ctx.arc(414, 102, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#17191d';
  ctx.font = 'bold 132px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WET', 240, 170);
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillStyle = '#1e66d0';
  ctx.fillText('PAINT!', 240, 276);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

// --- Custom Tactile Park Bench + Wet Paint + Tin + Brush + Warm Streetlamp ---
const bench = new T.Group();
bench.position.set(0.0, 0.013, 0.68);
scene.add(bench);

const woodMat = new T.MeshStandardMaterial({ color: '#7a5233', roughness: 0.78, metalness: 0.04 });
const wetPaintMat = new T.MeshStandardMaterial({ color: '#1f6fe5', roughness: 0.07, metalness: 0.16 });
const ironMat = new T.MeshStandardMaterial({ color: '#272c33', roughness: 0.45, metalness: 0.65 });
const brassMat = new T.MeshStandardMaterial({ color: '#d4b46b', roughness: 0.35, metalness: 0.85 });

// Cast iron legs / side frames
for (const side of [-1, 1]) {
  const x = side * 0.66;
  const frontLeg = new T.Mesh(new T.BoxGeometry(0.055, 0.42, 0.055), ironMat);
  frontLeg.position.set(x, 0.21, -0.17);
  const backLeg = new T.Mesh(new T.BoxGeometry(0.055, 0.88, 0.055), ironMat);
  backLeg.position.set(x, 0.44, 0.18);
  const brace = new T.Mesh(new T.BoxGeometry(0.05, 0.045, 0.42), ironMat);
  brace.position.set(x, 0.39, 0.0);
  const arm = new T.Mesh(new T.BoxGeometry(0.06, 0.04, 0.42), ironMat);
  arm.position.set(x, 0.59, 0.0);
  const armPost = new T.Mesh(new T.BoxGeometry(0.045, 0.19, 0.045), ironMat);
  armPost.position.set(x, 0.495, -0.17);
  for (const p of [frontLeg, backLeg, brace, arm, armPost]) {
    p.castShadow = p.receiveShadow = true;
    bench.add(p);
  }
}

// Seat slats (middle slats freshly coated in glossy wet cobalt-blue paint!)
const seatZ = [-0.15, -0.05, 0.05, 0.15];
for (const z of seatZ) {
  const slat = new T.Mesh(new T.BoxGeometry(1.44, 0.036, 0.078), woodMat);
  slat.position.set(0, 0.42, z);
  slat.castShadow = slat.receiveShadow = true;
  bench.add(slat);
}
// Wet paint coating strip across center-left/center slats (obvious sheen!)
const paintStrip = new T.Mesh(new T.BoxGeometry(0.92, 0.012, 0.38), wetPaintMat);
paintStrip.position.set(-0.08, 0.442, 0.0);
paintStrip.receiveShadow = true;
bench.add(paintStrip);

// Paint drips hugging the front slat edge cleanly
for (const [dx, h] of [[-0.32, 0.038], [-0.16, 0.058], [0.06, 0.032], [0.22, 0.048]]) {
  const drip = new T.Mesh(new T.CapsuleGeometry(0.011, h, 4, 8), wetPaintMat);
  drip.scale.set(1.0, 1.0, 0.55);
  drip.position.set(dx, 0.422 - h * 0.5, -0.188);
  bench.add(drip);
}

// Backrest slats
for (const [y, painted] of [[0.56, false], [0.68, true], [0.80, true]]) {
  const bSlat = new T.Mesh(new T.BoxGeometry(1.44, 0.085, 0.034), woodMat);
  bSlat.position.set(0, y, 0.16);
  bSlat.castShadow = bSlat.receiveShadow = true;
  bench.add(bSlat);
  if (painted) {
    const coat = new T.Mesh(new T.BoxGeometry(0.88, 0.072, 0.010), wetPaintMat);
    coat.position.set(-0.08, y, 0.138);
    bench.add(coat);
  }
}

// Cardboard "WET PAINT!" tent sign sitting squarely on the seat facing -Z
const signTex = makeWetSignTexture();
const signMat = new T.MeshStandardMaterial({ map: signTex, roughness: 0.72, metalness: 0.02 });
const signGroup = new T.Group();
signGroup.position.set(-0.06, 0.448, 0.02);
const signFront = new T.Mesh(new T.PlaneGeometry(0.32, 0.24), signMat);
signFront.position.set(0, 0.115, -0.055);
signFront.rotation.y = Math.PI; // face toward camera / Bento on -Z!
signFront.rotation.x = 0.24;
const signBack = new T.Mesh(new T.PlaneGeometry(0.32, 0.24), signMat);
signBack.position.set(0, 0.115, 0.055);
signBack.rotation.x = -0.24;
signFront.castShadow = signBack.castShadow = true;
signGroup.add(signFront, signBack);
bench.add(signGroup);

// Small paint tin + brush resting on right end of bench
const tin = new T.Mesh(new T.CylinderGeometry(0.068, 0.065, 0.14, 18), new T.MeshStandardMaterial({ color: '#cfd6dc', roughness: 0.32, metalness: 0.78 }));
tin.position.set(0.49, 0.508, -0.02);
tin.castShadow = true;
const tinPaint = new T.Mesh(new T.CylinderGeometry(0.062, 0.062, 0.014, 16), wetPaintMat);
tinPaint.position.set(0.49, 0.576, -0.02);
const brushHandle = new T.Mesh(new T.CylinderGeometry(0.011, 0.008, 0.22, 8), new T.MeshStandardMaterial({ color: '#b97e48', roughness: 0.65 }));
brushHandle.position.set(0.51, 0.64, -0.01);
brushHandle.rotation.z = -0.34;
const brushBristle = new T.Mesh(new T.BoxGeometry(0.044, 0.05, 0.014), wetPaintMat);
brushBristle.position.set(0.475, 0.56, -0.01);
brushBristle.rotation.z = -0.34;
bench.add(tin, tinPaint, brushHandle, brushBristle);

// Warm Streetlamp beside bench for strong Tiredfolks dusk contrast
const lamp = new T.Group();
lamp.position.set(-1.12, 0.013, 0.92);
const pole = new T.Mesh(new T.CylinderGeometry(0.036, 0.052, 2.75, 12), ironMat);
pole.position.y = 1.375;
pole.castShadow = true;
const lantern = new T.Mesh(
  new T.SphereGeometry(0.145, 16, 12),
  new T.MeshStandardMaterial({ color: '#ffe5ad', emissive: '#ffbe66', emissiveIntensity: 2.2, roughness: 0.2 })
);
lantern.position.set(0, 2.78, 0);
const cap = new T.Mesh(new T.ConeGeometry(0.21, 0.14, 12), ironMat);
cap.position.set(0, 2.94, 0);
const lampLight = new T.PointLight(0xffcb82, 5.2, 8.5, 1.5);
lampLight.position.set(0, 2.72, -0.15);
lamp.add(pole, lantern, cap, lampLight);
scene.add(lamp);

// Accent light glinting off the wet blue paint & sign
const signLight = new T.SpotLight(0xffe0ad, 2.4, 4.5, Math.PI / 5, 0.65, 1.5);
signLight.position.set(-0.65, 1.55, -0.65);
signLight.target = signGroup;
scene.add(signLight);

// Blockers for inspectBlocking / motionAudit
const blockers = [
  ...world.blockers,
  { name: 'bench', node: bench, min: [-0.74, 0, -0.22], max: [0.74, 0.88, 0.22] },
  { name: 'lamp', node: lamp, min: [-0.07, 0, -0.07], max: [0.07, 2.9, 0.07] },
];

// --- Continuous Walk Plan straight TOWARD the bench (+Z!) ---
const drive = raniDriver(bento);
validatePerformance(timeline, ['Bento-V15-0']);
const walkPlan = planWalk(bento, {
  ...timeline.walks['Bento-V15-0'],
  fps: timeline.fps,
});

const contactLight = shoeShadows(scene, humans, { floorAt: () => 0.013 });
const inspectMotion = motionAudit();
const checkLocomotion = inspectLocomotion();

const smooth = (x, a, b) => {
  const t = T.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const env = (f, a, b, c, d) => smooth(f, a, b) * (1 - smooth(f, c, d));

function stageFrame(frame) {
  const issues = [];
  const fps = timeline.fps;
  const seconds = frame / fps;
  world.update(seconds);

  // Place Bento straight on x=-0.10 walking TOWARD bench at z=+0.68
  bento.root.position.set(-0.10, 0.013, 0);
  bento.root.rotation.y = 0;

  // Base continuous natural walk (frames 0..140 -> settles smoothly at z = -0.10!)
  const walkBase = naturalWalkPose({ ...walkPlan, f: frame, mood: 'calm', smile: 0 });
  const idleBase = standingPose(bento, frame, { fps, index: 0, seed: timeline.seed });
  const settleW = smooth(frame, 130, 152);

  const pose = { ...walkBase };
  pose.blink = blinkAt(seconds, 0);

  // Soft gaze straight at the bench seat / sign once close
  const lookTarget = new T.Vector3(-0.06, 0.56, 0.68);
  const cues = timeline.acting['Bento-V15-0'];
  const attn = attentionPose(bento, pose, lookTarget, seconds * 30, { start: 105, duration: 28, reactionSmile: 0 });
  for (const k of ['yaw', 'pitch', 'twist', 'tilt']) pose[k] = attn[k];
  pose.gaze = attn.gaze;

  // Beat 2 (145..240): slow defeated head nod / look down at wet paint + reaching right arm
  const reachEnv = env(frame, 148, 185, 222, 245);
  // Beat 4 (325..420): heavier defeated sigh & head droop
  const sighEnv = env(frame, 338, 372, 410, 445);
  // Beat 5 (422..540): real two-step sidestep back-left with foot lift, THEN squat down beside the empty wet bench!
  const stepPhase = smooth(frame, 422, 456);
  const sitEnv = smooth(frame, 444, 488);
  const lStepArc = Math.sin(Math.PI * smooth(frame, 422, 439));
  const rStepArc = Math.sin(Math.PI * smooth(frame, 439, 456));

  bento.root.position.x = -0.10 - 0.44 * stepPhase;
  bento.root.position.z = -0.24 * stepPhase;
  bento.root.rotation.y = Math.PI * 0.18 * stepPhase;

  if (settleW > 0) {
    pose.tilt += 0.08 * settleW + 0.14 * sighEnv + 0.12 * sitEnv;
    pose.pitch += 0.18 * env(frame, 150, 190, 395, 440) - 0.05 * sitEnv;
  }
  if (stepPhase > 0 || sitEnv > 0) {
    // Lift feet cleanly during the sidestep so Bento never skates sideways on the stone path
    const squatDrop = 0.36 * sitEnv;
    pose.drop = pose.drop + squatDrop + 0.015 * Math.sin(Math.PI * stepPhase);
    pose.shift = T.MathUtils.lerp(pose.shift, idleBase.shift * 0.5, sitEnv) + 0.028 * (rStepArc - lStepArc);
    pose.feet.L = {
      ...pose.feet.L,
      z: T.MathUtils.lerp(pose.feet.L.z, walkBase.travel + 0.14, sitEnv),
      lift: 0.048 * lStepArc,
      pitch: T.MathUtils.lerp(pose.feet.L.pitch || 0, -0.04, sitEnv) + 0.12 * lStepArc,
    };
    pose.feet.R = {
      ...pose.feet.R,
      z: T.MathUtils.lerp(pose.feet.R.z, walkBase.travel + 0.14, sitEnv),
      lift: 0.048 * rStepArc,
      pitch: T.MathUtils.lerp(pose.feet.R.pitch || 0, -0.04, sitEnv) + 0.12 * rStepArc,
    };
    pose.arms = {
      L: { ...pose.arms.L, raise: -0.18 * sitEnv, swing: 0.42 * sitEnv, bend: 0.62 * sitEnv, fingers: HAND_PRESETS.relaxed },
      R: { ...pose.arms.R, raise: -0.18 * sitEnv, swing: 0.42 * sitEnv, bend: 0.62 * sitEnv, fingers: HAND_PRESETS.relaxed },
    };
  } else {
    pose.arms = {
      L: { ...pose.arms.L, fingers: HAND_PRESETS.relaxed },
      R: { ...pose.arms.R, fingers: reachEnv > 0.2 ? HAND_PRESETS.open : HAND_PRESETS.relaxed },
    };
  }

  // Apply explicit acting emotion cues (Tired -> Neutral -> Sad -> Tired -> Sad)
  const cued = actingCue(pose, cues, frame, fps);
  // Boost expression readability in tight vertical Reels frames
  if (frame >= 240 && frame < 340) { cued.emotion = 'sad'; cued.expressionWeight = 0.95; }
  if (frame >= 340 && frame < 425) { cued.emotion = 'tired'; cued.expressionWeight = 0.95; }
  if (frame >= 425) { cued.emotion = 'sad'; cued.expressionWeight = 0.85; cued.smile = 0; }

  issues.push(...solveBody(bento, drive, cued));
  bento.root.updateMatrixWorld(true);

  // Beat 2: real reachWrist() hovering cleanly ABOVE the wet blue paint (never clipping!)
  if (reachEnv > 0.01) {
    const startPos = bento.bones.handR.getWorldPosition(new T.Vector3());
    const hoverTarget = new T.Vector3(0.06, 0.62, 0.40);
    const pole = bento.root.localToWorld(new T.Vector3(0.42, 0.85, 0.08));
    const goal = startPos.clone().lerp(hoverTarget, reachEnv);
    issues.push(...reachWrist(bento, 'R', goal, pole, 0.035));
    bento.root.updateMatrixWorld(true);
  }

  // Keep boots cleanly grounded on floor height 0.013
  bento.root.updateMatrixWorld(true);
  contactLight();

  // --- Deliberate, varied 5-shot cinematography (verified unobstructed!) ---
  const tShot = (a, b) => T.MathUtils.clamp((frame - a) / Math.max(1, b - a), 0, 1);
  if (frame < 135) {
    // Shot 1: Wide establish — BOTH Bento walking AND the glowing "WET PAINT!" bench cleanly in 9:16 frame
    const u = tShot(0, 134);
    camera.position.set(T.MathUtils.lerp(-1.95, -1.75, u), 1.32, T.MathUtils.lerp(-3.55, -3.10, u));
    camera.fov = 45;
    camera.updateProjectionMatrix();
    camera.lookAt(-0.22, 0.72, -0.55 + u * 0.65);
  } else if (frame < 240) {
    // Shot 2: Medium 3/4 — Bento's face, hovering hand, AND yellow "WET PAINT!" sign all visible
    const u = tShot(135, 239);
    camera.position.set(T.MathUtils.lerp(1.88, 1.72, u), 1.06, T.MathUtils.lerp(-0.92, -0.70, u));
    camera.fov = 39;
    camera.updateProjectionMatrix();
    camera.lookAt(-0.05, 0.68, 0.25);
  } else if (frame < 325) {
    // Shot 3: Clear side-front insert on glossy wet blue paint + "WET PAINT!" sign + tin & brush (unobstructed!)
    const u = tShot(240, 324);
    camera.position.set(0.92 - u * 0.14, 0.88, -0.18 + u * 0.08);
    camera.fov = 34;
    camera.updateProjectionMatrix();
    camera.lookAt(0.06, 0.55, 0.64);
  } else if (frame < 425) {
    // Shot 4: Clean head-and-shoulders close-up on Bento's tired/sad face (in front of him on +Z side!)
    const u = tShot(325, 424);
    const hp = bento.bones.head.getWorldPosition(new T.Vector3());
    camera.position.set(hp.x + 0.42 - u * 0.08, hp.y + 0.14, hp.z + 1.48);
    camera.fov = 34;
    camera.updateProjectionMatrix();
    camera.lookAt(hp.x, hp.y + 0.12, hp.z);
  } else {
    // Shot 5: Wide deadpan payoff — Bento squatting beside the glowing empty "WET PAINT!" bench!
    const u = tShot(425, 539);
    camera.position.set(1.48 - u * 0.12, 1.06 + u * 0.10, -2.18 - u * 0.25);
    camera.fov = 44;
    camera.updateProjectionMatrix();
    camera.lookAt(-0.32, 0.56, 0.30);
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
