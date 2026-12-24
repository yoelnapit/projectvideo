import * as T from './lib/three.module.js';
import { loadActor } from './glb-actor.js';
import { raniDriver, naturalWalkPose } from './rani-motion.js';
import { animeLight, animeOutline } from './anime-look.js';
import { createGhibliWorld } from './ghibli-env.js';
import { createFinish } from './finish.js';

const params = new URLSearchParams(location.search);
const width = Number(params.get('w')) || 1080;
const height = Math.round(width * 16 / 9);

const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(width, height, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new T.Scene();
const camera = new T.PerspectiveCamera(34, width / height, 0.1, 140);

// 1) Painterly Studio Ghibli countryside world (gouache sky/clouds, aerial hills, cottage, foliage, wildflowers, sunbeams)
const world = createGhibliWorld(scene, { mood: 'golden', pathWidth: 2.25 });
const { finish, look } = animeLight(scene, renderer, {
  mood: 'golden',
  keyIntensity: 1.72,
  rimIntensity: 0.92,
});

// 2) Load Hana & Sora walking naturally side by side
const hana = await loadActor(scene, './Hana.glb');
const sora = await loadActor(scene, './Sora.glb');
hana.root.position.set(-0.36, 0, 0);
sora.root.position.set( 0.36, 0, 0);

const poseHana = raniDriver(hana);
const poseSora = raniDriver(sora);

finish(scene);
const flatFaceMats = new Set(['Ivory', 'WarmBrownIris', 'WarmAmberIris', 'AmberRing', 'Pupil', 'Catchlight', 'LidCrease', 'WarmLip', 'MouthLine', 'WarmEspresso']);
for (const actor of [hana, sora]) {
  for (const m of actor.meshes) {
    if (flatFaceMats.has(m.material?.name)) m.userData.ndSkip = true;
  }
}
// Crisp ink outline ONLY on the two characters (keeps painterly Ghibli background soft & watercolor-like!)
animeOutline(hana.root, { thickness: 0.0019, color: look.ink });
animeOutline(sora.root, { thickness: 0.0019, color: look.ink });
const post = createFinish(renderer, width, height);

// 3) Graceful 6-second Ghibli stroll & warm greeting (180 frames @ 30fps)
const smooth = (v, a, b) => T.MathUtils.smoothstep(v, a, b);
const pulse = (f, a, b, c) => smooth(f, a, b) - smooth(f, b, c);

function applyFrame(frame) {
  const f = T.MathUtils.clamp(frame, 0, 179);
  const sec = f / 30;
  world.update(sec);

  const glanceAtEachOther = pulse(f, 24, 54, 86);
  const waveHana = smooth(f, 118, 140) - smooth(f, 168, 179) * 0.20;
  const waveSora = smooth(f, 124, 146) - smooth(f, 170, 179) * 0.20;
  const beatH = (f - 136) * 0.26;
  const beatS = (f - 142) * 0.25;

  const hp = naturalWalkPose({
    f,
    startFrame: 0,
    endFrame: 112,
    zStart: -1.10,
    steps: 4,
    stepLen: 0.28,
    lift: 0.056,
    armRelax: -0.34,
    armSwing: 0.38,
    smile: 0.32 + 0.62 * smooth(f, 102, 128),
    blinkFrames: [34, 96, 152],
    lookYaw: 0.24 * glanceAtEachOther + 0.05 * waveHana,
  });
  hp.roll += 0.06 * waveHana;
  hp.arms.L.swing = hp.arms.L.swing * (1 - waveHana) + 0.30 * waveHana;
  hp.arms.L.raise = hp.arms.L.raise * (1 - waveHana) + 0.72 * waveHana;
  hp.arms.L.bend = hp.arms.L.bend * (1 - waveHana) + 0.78 * waveHana;
  hp.arms.L.fold = hp.arms.L.fold * (1 - waveHana) + (1.35 + 0.14 * Math.sin(beatH)) * waveHana;
  hp.arms.L.turn = hp.arms.L.turn * (1 - waveHana) + 1.25 * waveHana;
  hp.arms.L.wave = waveHana * (0.16 + 0.28 * Math.sin(beatH - 0.4));

  const sp = naturalWalkPose({
    f,
    startFrame: 8,
    endFrame: 120,
    zStart: -1.14,
    steps: 4,
    stepLen: 0.28,
    lift: 0.056,
    armRelax: -0.35,
    armSwing: 0.40,
    smile: 0.26 + 0.58 * smooth(f, 108, 134),
    blinkFrames: [44, 108, 160],
    lookYaw: -0.24 * glanceAtEachOther - 0.05 * waveSora,
  });
  sp.roll -= 0.055 * waveSora;
  sp.arms.R.swing = sp.arms.R.swing * (1 - waveSora) + 0.30 * waveSora;
  sp.arms.R.raise = sp.arms.R.raise * (1 - waveSora) + 0.70 * waveSora;
  sp.arms.R.bend = sp.arms.R.bend * (1 - waveSora) + 0.76 * waveSora;
  sp.arms.R.fold = sp.arms.R.fold * (1 - waveSora) + (1.32 + 0.14 * Math.sin(beatS)) * waveSora;
  sp.arms.R.turn = sp.arms.R.turn * (1 - waveSora) + 1.22 * waveSora;
  sp.arms.R.wave = waveSora * (0.16 + 0.26 * Math.sin(beatS - 0.4));

  const issues = [...poseHana(hp), ...poseSora(sp)];

  // Cinematic Ghibli 3/4 side-front tracking arc -> gentle centered hero composition showing sky, clouds, cottage, & full stride!
  const arc = smooth(f, 0, 138);
  const midZ = (hp.travel + sp.travel) * 0.5;
  camera.position.set(
    1.45 * (1 - arc) + 0.12 * arc,
    1.08 + 0.04 * arc,
    midZ + 3.55 * (1 - arc) + 3.35 * arc,
  );
  camera.lookAt(0, 1.02 + 0.04 * arc, midZ - 0.15);
  return issues;
}

window.renderFrame = async (frame = 0) => {
  applyFrame(frame);
  post.render(scene, camera, look);
};

window.inspectFrame = (frame = 0) => applyFrame(frame);
window.ready = true;
