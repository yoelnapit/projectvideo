import * as T from './lib/three.module.js';
import { animeLight, animeSky } from './anime-look.js';
import { actingBeat, castDesign } from './studio.js';
import { human } from './human.js';
import { createFinish } from './finish.js';
import { buildVerandaSet } from './set.mjs';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / Math.max(1e-6, b - a));
  return t * t * (3 - 2 * t);
};
const pulse = (x, a, b, c) => smooth(a, b, x) - smooth(b, c, x);

const w = Number(new URLSearchParams(location.search).get('w')) || 1080;
const h = Math.round((w * 16) / 9);
const renderer = new T.WebGLRenderer({
  canvas: document.querySelector('canvas'),
  antialias: true,
  preserveDrawingBuffer: true,
});
renderer.setSize(w, h);

const scene = new T.Scene();
const cam = new T.PerspectiveCamera(40, 9 / 16, 0.05, 80);
const light = animeLight(scene, renderer, { mood: 'golden', mapSize: 2048, span: 5.5 });
animeSky(scene, { mood: 'golden', radius: 44 });
const set = buildVerandaSet(scene);
light.finish(set.group, { bands: 3 });
const finish = createFinish(renderer, w, h);

// Stylised 3D Anime cast with articulated skeletons
const hana = human(scene, castDesign('host', {
  x: 0.42,
  side: -1,
  skin: '#fbd7bd',
  hair: '#3a2234',
  color: '#eb6e78',
  shoeColor: '#5c2c38',
  styleHair: 'bun',
  articulated: true,
}));
hana.base.position.z = -0.35;
light.finish(hana.base, { bands: 3 });

const sora = human(scene, castDesign('tenant', {
  x: -0.88,
  side: 1,
  skin: '#f7cfb2',
  hair: '#20263e',
  color: '#4e79c7',
  trousers: '#23293f',
  shoeColor: '#2d3345',
  articulated: true,
}));
sora.base.position.z = -0.15;
light.finish(sora.base, { bands: 3 });

const V = (x, y, z) => new T.Vector3(x, y, z);

/** Compute 4-cycle planted alternating foot steps along Sora's walking heading (-0.88,-0.55) -> (-0.46,-0.22). */
function soraWalkState(f) {
  const f0 = 12;
  const f1 = 104;
  if (f <= f0) {
    return { x: -0.88, z: -0.55, rotY: 0.94, walk: 0, stride: 0, dip: 0, steps: { [-1]: { x: 0, y: 0, z: 0 }, [1]: { x: 0, y: 0, z: 0 } } };
  }
  if (f >= f1) {
    const faceFront = smooth(f1, f1 + 26, f);
    return { x: -0.46, z: -0.22, rotY: 0.94 * (1 - faceFront) + 0.14 * faceFront, walk: 0, stride: 0, dip: 0, steps: { [-1]: { x: 0, y: 0, z: 0 }, [1]: { x: 0, y: 0, z: 0 } } };
  }
  const u = (f - f0) / (f1 - f0);
  const ease = u * u * (3 - 2 * u);
  const x = -0.88 + (-0.46 - (-0.88)) * ease;
  const z = -0.55 + (-0.22 - (-0.55)) * ease;
  const rotY = 0.94 * (1 - smooth(0.84, 1.0, u)) + 0.48 * smooth(0.84, 1.0, u);
  const cycles = 2.0;
  const phase = ease * cycles * Math.PI * 2;
  const walkBlend = smooth(0, 0.14, u) * (1 - smooth(0.84, 1.0, u));
  const swing = Math.sin(phase);

  const yL = Math.max(0, Math.sin(phase)) * 0.042 * walkBlend;
  const yR = Math.max(0, -Math.sin(phase)) * 0.042 * walkBlend;
  const stepZ = 0.14 * walkBlend;
  const dip = 0.015 * Math.abs(Math.cos(phase)) * walkBlend;
  return {
    x,
    z,
    rotY,
    walk: walkBlend,
    stride: swing,
    dip,
    steps: {
      [-1]: { x: -0.02 * walkBlend, y: yL, z: -swing * stepZ, roll: yL > 0.005 ? 0.14 : 0 },
      [1]: { x: 0.02 * walkBlend, y: yR, z: swing * stepZ, roll: yR > 0.005 ? 0.14 : 0 },
    },
  };
}

function sample(f) {
  const t = f / 24;
  set.update(t);

  const wState = soraWalkState(f);
  sora.base.position.set(wState.x, 0, wState.z);
  sora.base.rotation.y = wState.rotY;

  // Hana watches sunset -> actingBeat anticipation turns head & body -> warm wave -> gazes out together
  const hTurn = actingBeat(f, 52, 22);
  const hWave = beatRatio(f, 88, 108, 134, 152);
  const hEndSettle = smooth(156, 186, f);

  const soraFaceX = wState.x + 0.08;
  const sunsetPt = V(0.45, 1.68, -6.0);
  const soraPt = V(soraFaceX, 1.62, -0.15);
  const hanaPt = V(0.42, 1.56, -0.35);

  // Smoothly turn Hana's gaze from sunset -> toward Sora -> back out to golden ocean
  const lookWeightSora = smooth(46, 68, f) * (1 - smooth(154, 178, f));
  const hanaLook = sunsetPt.clone().lerp(soraPt, lookWeightSora);
  const hanaWaveTarget = V(0.08, 1.46 + 0.04 * Math.sin(t * 7.5), 0.24);

  const hBlink = Math.max(pulse(f, 34, 37, 41), pulse(f, 128, 131, 135), pulse(f, 202, 205, 209));
  hana.pose({
    aim: 1,
    lookAt: hanaLook,
    target: hWave > 0.04 ? hanaWaveTarget : undefined,
    grip: hWave * 0.2,
    yaw: -0.65 * (1 - hTurn.head) + 0.35 * hEndSettle,
    pitch: -0.03 * Math.sin(t * 1.4),
    blink: hBlink,
    accent: 0.35 + 0.55 * smooth(80, 115, f),
    lean: 0.02 * Math.sin(t * 1.3),
    sway: 0.03 * Math.sin(t * 1.8),
    open: 0.08 + 0.25 * beatRatio(f, 92, 104, 128, 144),
    breath: 0.5 + 0.5 * Math.sin(t * 2.2),
    twist: 0.32 * hTurn.torso * (1 - hEndSettle),
    nod: -0.03 * hWave + 0.02 * hEndSettle,
    shoulderLift: 0.02 * hWave,
    steps: { [-1]: { x: 0, y: 0, z: 0 }, [1]: { x: 0, y: 0, z: 0 } },
  });

  // Sora walks in facing right -> turns forward -> greets Hana with friendly wave -> looks out toward sunset beside her
  const sWave = beatRatio(f, 118, 130, 148, 162);
  const sEndSettle = smooth(158, 188, f);
  const soraLook = hanaPt.clone().lerp(sunsetPt, sEndSettle * 0.85);
  const soraWaveTarget = V(-0.08, 1.50 + 0.04 * Math.cos(t * 7.2), 0.30);
  const sBlink = Math.max(pulse(f, 62, 65, 69), pulse(f, 148, 151, 155), pulse(f, 212, 215, 219));

  sora.pose({
    aim: 1,
    lookAt: soraLook,
    target: sWave > 0.04 ? soraWaveTarget : undefined,
    grip: sWave * 0.2,
    yaw: 0.52 * (1 - smooth(18, 112, f)) - 0.55 * sEndSettle,
    pitch: -0.025 * Math.cos(t * 1.5),
    blink: sBlink,
    accent: 0.4 + 0.5 * smooth(96, 126, f),
    lean: 0.025 * wState.walk + 0.015 * Math.sin(t * 1.4),
    sway: 0.025 * Math.cos(t * 1.7),
    open: 0.06 + 0.22 * beatRatio(f, 112, 122, 140, 154),
    breath: 0.5 + 0.5 * Math.cos(t * 2.1),
    walking: wState.walk,
    stride: wState.stride,
    dip: wState.dip,
    twist: -0.25 * sEndSettle,
    steps: wState.steps,
  });

  return { hana, sora, t, xSora: wState.x };
}

function beatRatio(f, a, b, c, d) {
  return smooth(a, b, f) - smooth(c, d, f);
}

/** 3-Shot Anime Camera Direction (Establishing -> Two-Shot Greeting -> Close-Up Sunset). */
function frameCamera(f, state) {
  let focus = 3.5;
  if (f < 84) {
    // Shot 1 (0..83): Establishing golden veranda tracking Sora approaching Hana
    const u = f / 84;
    cam.fov = 42;
    cam.position.set(-0.20 + 0.20 * u, 1.38, 4.65 - 0.35 * u);
    cam.lookAt(-0.14 + 0.14 * u, 1.15, -0.30);
    focus = cam.position.distanceTo(V(0.0, 1.25, -0.30));
  } else if (f < 162) {
    // Shot 2 (84..161): Medium two-shot greeting
    const u = (f - 84) / (162 - 84);
    cam.fov = 40;
    cam.position.set(0.0, 1.38 + 0.02 * u, 3.65 - 0.15 * u);
    cam.lookAt(0.0, 1.28, -0.25);
    focus = cam.position.distanceTo(V(0.0, 1.32, -0.25));
  } else {
    // Shot 3 (162..239): Intimate warm close-up push-in during sunset smile
    const u = smooth(162, 239, f);
    cam.fov = 38;
    cam.position.set(0.0, 1.48 + 0.02 * u, 2.95 - 0.20 * u);
    cam.lookAt(0.0, 1.44, -0.25);
    focus = cam.position.distanceTo(V(0.0, 1.46, -0.25));
  }
  cam.updateProjectionMatrix();
  return { focus, watch: [V(state.xSora, 1.52, -0.22), V(0.42, 1.48, -0.35)] };
}

function setFrame(f) {
  const state = sample(f);
  const { focus, watch } = frameCamera(f, state);
  const z = cam.position.z + cam.getWorldDirection(new T.Vector3()).z * focus;
  light.key.target.position.set(0, 1, z);
  light.key.position.set(-5.2, 5.1, z + 2.8);

  const issues = [...hana.garmentHits(), ...sora.garmentHits()];
  for (const anchor of watch) {
    const p = anchor.clone().project(cam);
    if (Math.abs(p.x) > 0.96 || Math.abs(p.y) > 0.96 || Math.abs(p.z) > 1) {
      issues.push(`subject out of frame at f=${f}`);
    }
  }
  return { focus, issues };
}

window.inspectFrame = (f) => setFrame(f).issues;
window.renderFrame = (f) => {
  const { focus } = setFrame(f);
  finish.render(scene, cam, { ...light.look, focus, cinf: 2.0 });
};
window.ready = true;
