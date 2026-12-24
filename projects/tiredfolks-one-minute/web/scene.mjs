import * as T from './lib/three.module.js';
import { GLTFLoader } from './lib/GLTFLoader.js';
import { dressCast, inspectNeckline } from './cast-design.js';
import { loadActor } from './glb-actor.js';
import { motionAudit, inspectMeshSet, inspectBlocking } from './stage-clearance.js';
import { inspectLocomotion, inspectComposition } from './locomotion-audit.js';
import { loadMocapClip, applyMocapOverlay } from './mocap-layer.js';
import { solveBody } from './body-control.js';
import { inspectMouth } from './mouth-surface.js';
import { actingCue, validatePerformance } from './gesture.js';
import { standingPose, blinkAt, inspectHands, raniDriver, attentionPose, planWalk, naturalWalkPose } from './rani-motion.js';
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
const camera = new T.PerspectiveCamera(38, width / height, 0.08, 120);
const timeline = await (await fetch('./timeline.json')).json();

const bento = await loadActor(scene, './Bento-V15.glb');
const walkClip = await loadMocapClip('walk', './motion/');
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

// Load reusable beveled Blender 5.1 PBR environment assets (NO raw BoxGeometry hero props!)
const loader = new GLTFLoader();
const benchGltf = await loader.loadAsync('./park_bench.glb');
const bench = benchGltf.scene;
bench.position.set(0.0, 0.013, 0.72);
bench.rotation.y = Math.PI; // Curved seat faces -Z toward approaching Bento!
bench.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
scene.add(bench);

const lampGltf = await loader.loadAsync('./streetlamp.glb');
const lamp = lampGltf.scene;
lamp.position.set(-1.18, 0.013, 0.96); // Cleanly left of bench — zero tangent behind Bento's head!
lamp.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
const lampLight = new T.PointLight(0xffcb82, 6.2, 10.0, 1.45);
lampLight.position.set(0, 2.72, -0.05);
lamp.add(lampLight);
scene.add(lamp);

// Subtle warm rim pool grazing the beveled oak slats and Bento's shoulder
const warmGrazing = new T.SpotLight(0xffd699, 2.6, 5.8, Math.PI / 4.5, 0.72, 1.4);
warmGrazing.position.set(-1.12, 2.65, 0.85);
warmGrazing.target = bench;
scene.add(warmGrazing);

const blockers = [
  ...world.blockers,
  { name: 'bench', node: bench, min: [-0.78, 0, -0.26], max: [0.78, 0.88, 0.30] },
  { name: 'lamp', node: lamp, min: [-0.16, 0, -0.16], max: [0.16, 3.1, 0.16] },
];
const verticalProps = [
  { name: 'streetlamp', node: lamp, topY: 3.1 },
];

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

function stageFrame(frame) {
  const issues = [];
  const fps = timeline.fps;
  const seconds = frame / fps;
  world.update(seconds);

  bento.root.position.set(-0.08, 0.013, 0);
  bento.root.rotation.y = 0;

  // Base continuous naturalWalkPose + REAL CMU MoCap walk.json asymmetry overlay!
  const walkBase = naturalWalkPose({ ...walkPlan, f: frame, mood: 'calm', smile: 0 });
  const mocapWeight = 0.62 * (1 - smooth(frame, 185, 220));
  const pose = applyMocapOverlay(walkBase, walkClip, frame, fps, {
    weight: mocapWeight,
    fatigue: 0.28,
    loop: true,
    speed: 0.92,
  });

  // Gentle breathing once settled
  const idleBase = standingPose(bento, frame, { fps, index: 0, seed: timeline.seed });
  const settleW = smooth(frame, 195, 228);
  pose.blink = blinkAt(seconds, 0);
  if (settleW > 0) {
    pose.tilt = T.MathUtils.lerp(pose.tilt, idleBase.tilt + 0.045, settleW);
    pose.pitch = T.MathUtils.lerp(pose.pitch, idleBase.pitch + 0.03, settleW);
  }

  // Natural glance toward the warm hexagonal lantern and oak bench
  const lookTarget = frame < 260 ? new T.Vector3(0.42, 0.85, 0.82) : new T.Vector3(0.85, 1.38, 1.15);
  const attn = attentionPose(bento, pose, lookTarget, seconds * 30, { start: 130, duration: 30, reactionSmile: 0 });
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

  // 3 clean, distinct, unobstructed shots — wide establish -> medium 3/4 -> warm lantern close-up!
  const tShot = (a, b) => T.MathUtils.clamp((frame - a) / Math.max(1, b - a), 0, 1);
  if (frame < 135) {
    // Shot 1: Wide dusk establishing — BOTH Bento walking AND beveled PBR oak bench + warm streetlamp clearly inside frame!
    const u = tShot(0, 134);
    camera.position.set(T.MathUtils.lerp(-2.45, -2.15, u), 1.32, T.MathUtils.lerp(-3.95, -3.45, u));
    camera.fov = 45;
    camera.updateProjectionMatrix();
    camera.lookAt(-0.08, 0.76, -0.15 + u * 0.45);
  } else if (frame < 245) {
    // Shot 2: Clean unobstructed medium 3/4 on front side of curved oak bench & glowing streetlamp
    const u = tShot(135, 244);
    camera.position.set(T.MathUtils.lerp(-2.05, -1.78, u), 1.12, T.MathUtils.lerp(-0.98, -0.78, u));
    camera.fov = 42;
    camera.updateProjectionMatrix();
    camera.lookAt(0.08, 0.74, 0.18);
  } else {
    // Shot 3: Clean warm lantern portrait close-up payoff (no pole behind head!)
    const u = tShot(245, 359);
    const hp = bento.bones.head.getWorldPosition(new T.Vector3());
    camera.position.set(hp.x - 0.58 + u * 0.08, hp.y + 0.14, hp.z + 1.54);
    camera.fov = 33;
    camera.updateProjectionMatrix();
    camera.lookAt(hp.x + 0.04, hp.y + 0.11, hp.z);
  }

  return { issues, shot: timeline.shots.find(s => frame >= s.start && frame < s.end) };
}

window.inspectFrame = (frame) => {
  const { issues, shot } = stageFrame(frame);
  const out = [...issues];
  out.push(...inspectMouth(bento), ...inspectNeckline(bento), ...inspectHands(bento));
  out.push(...checkLocomotion(humans, frame, shot, timeline.fps));
  out.push(...inspectComposition(camera, humans, verticalProps));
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
