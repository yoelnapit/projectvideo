import * as T from './lib/three.module.js';
import { loadActor } from './glb-actor.js';
import { raniDriver } from './rani-motion.js';
import { animeLight, animeSky, animeOutline } from './anime-look.js';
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
const camera = new T.PerspectiveCamera(34, width / height, 0.1, 120);

animeSky(scene, { mood: 'golden' });
const { finish, look } = animeLight(scene, renderer, {
  mood: 'golden',
  keyIntensity: 1.75,
  rimIntensity: 0.95,
});

// =============================================================================
// GHIBLI SUNLIT GARDEN & ROLLING MEADOW SET (Three.js)
// =============================================================================
const meadowMat = new T.MeshStandardMaterial({ color: '#78a852', roughness: 0.94 });
const hillMatA = new T.MeshStandardMaterial({ color: '#639447', roughness: 0.94 });
const hillMatB = new T.MeshStandardMaterial({ color: '#4d7c41', roughness: 0.94 });
const pathMat = new T.MeshStandardMaterial({ color: '#d7be95', roughness: 0.95 });
const stoneMat = new T.MeshStandardMaterial({ color: '#c4b69e', roughness: 0.90 });
const woodMat = new T.MeshStandardMaterial({ color: '#8f6542', roughness: 0.88 });
const trunkMat = new T.MeshStandardMaterial({ color: '#6a4a33', roughness: 0.92 });
const leafMat1 = new T.MeshStandardMaterial({ color: '#4f863f', roughness: 0.90 });
const leafMat2 = new T.MeshStandardMaterial({ color: '#6ba048', roughness: 0.90 });
const leafMat3 = new T.MeshStandardMaterial({ color: '#89b856', roughness: 0.90 });

// Flat ground meadow (y = 0)
const ground = new T.Mesh(new T.PlaneGeometry(60, 60), meadowMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Cozy sunlit garden footpath along Z
const pathMesh = new T.Mesh(new T.PlaneGeometry(1.55, 18), pathMat);
pathMesh.rotation.x = -Math.PI / 2;
pathMesh.position.set(0, 0.004, -2.0);
pathMesh.receiveShadow = true;
scene.add(pathMesh);

// Stepping stones along the path
for (let i = 0; i < 14; i++) {
  const z = -6.5 + i * 0.72;
  const x = Math.sin(i * 1.1) * 0.16;
  const st = new T.Mesh(new T.CylinderGeometry(0.24 + (i % 3) * 0.04, 0.27, 0.024, 14), stoneMat);
  st.scale.set(1.25, 1, 0.85);
  st.position.set(x, 0.006, z);
  st.receiveShadow = true;
  scene.add(st);
}

// Rolling Ghibli background hills
const hills = [
  [-5.5, -1.6, -15, 9.5, 4.2, 6.5, hillMatA],
  [ 6.2, -1.5, -17, 11.0, 4.8, 7.0, hillMatA],
  [ 0.0, -2.2, -24, 18.0, 6.5, 9.0, hillMatB],
];
for (const [x, y, z, sx, sy, sz, m] of hills) {
  const h = new T.Mesh(new T.SphereGeometry(1, 24, 16), m);
  h.scale.set(sx, sy, sz);
  h.position.set(x, y, z);
  scene.add(h);
}

// Cozy rustic wooden garden fence on both sides
for (const side of [-1, 1]) {
  const x = side * 1.65;
  for (let i = 0; i < 9; i++) {
    const post = new T.Mesh(new T.BoxGeometry(0.08, 0.78, 0.08), woodMat);
    post.position.set(x, 0.39, -6.2 + i * 1.15);
    post.castShadow = true;
    scene.add(post);
  }
  for (const ry of [0.28, 0.58]) {
    const rail = new T.Mesh(new T.BoxGeometry(0.05, 0.06, 9.5), woodMat);
    rail.position.set(x, ry, -1.6);
    rail.castShadow = true;
    scene.add(rail);
  }
}

// Stylized Ghibli multi-puff trees
function addGhibliTree(x, z, scale = 1.0) {
  const g = new T.Group();
  const trunk = new T.Mesh(new T.CylinderGeometry(0.14 * scale, 0.22 * scale, 2.2 * scale, 12), trunkMat);
  trunk.position.y = 1.1 * scale;
  trunk.castShadow = true;
  g.add(trunk);

  const puffs = [
    [ 0.0,  2.45,  0.0, 1.05, leafMat2],
    [-0.65, 2.15,  0.2, 0.78, leafMat1],
    [ 0.68, 2.20, -0.1, 0.80, leafMat2],
    [ 0.15, 2.95,  0.1, 0.72, leafMat3],
    [-0.30, 2.55, -0.5, 0.75, leafMat1],
  ];
  for (const [px, py, pz, r, m] of puffs) {
    const puff = new T.Mesh(new T.SphereGeometry(r * scale, 16, 14), m);
    puff.position.set(px * scale, py * scale, pz * scale);
    puff.scale.set(1.12, 0.88, 1.05);
    puff.castShadow = true;
    g.add(puff);
  }
  g.position.set(x, 0, z);
  scene.add(g);
}

addGhibliTree(-3.4, -4.5, 1.15);
addGhibliTree( 3.6, -5.8, 1.25);
addGhibliTree(-4.8, -10.5, 1.55);
addGhibliTree( 5.2, -11.5, 1.45);
addGhibliTree(-1.8, -13.5, 1.35);

// Wildflower clusters & grass tufts bordering the footpath
const flowerColors = ['#fff5d6', '#ffd257', '#f5a9b8', '#c6b5f5'];
const flowerMats = flowerColors.map(c => new T.MeshStandardMaterial({ color: c, roughness: 0.75 }));
const stemMat = new T.MeshStandardMaterial({ color: '#4d7d38', roughness: 0.90 });

for (let i = 0; i < 42; i++) {
  const side = i % 2 === 0 ? -1 : 1;
  const z = -5.5 + (i / 42) * 8.2;
  const x = side * (0.95 + ((i * 37) % 100) / 100 * 1.45);
  const h = 0.14 + ((i * 19) % 10) * 0.014;
  const stem = new T.Mesh(new T.CylinderGeometry(0.01, 0.014, h, 5), stemMat);
  stem.position.set(x, h * 0.5, z);
  scene.add(stem);
  const bloom = new T.Mesh(new T.SphereGeometry(0.042, 8, 8), flowerMats[i % flowerMats.length]);
  bloom.scale.set(1.2, 0.65, 1.2);
  bloom.position.set(x, h + 0.015, z);
  scene.add(bloom);
}

// Floating golden sunlit pollen motes (kept gracefully to sides/sky so Hana's face stays 100% clear!)
const moteMat = new T.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.72 });
const motes = [];
for (let i = 0; i < 20; i++) {
  const m = new T.Mesh(new T.SphereGeometry(0.011 + (i % 3) * 0.004, 6, 6), moteMat);
  const side = i % 2 === 0 ? -1 : 1;
  const bx = side * (0.95 + ((i * 53) % 100) / 100 * 1.45);
  const by = 0.75 + ((i * 29) % 100) / 100 * 1.75;
  const bz = -3.8 + ((i * 71) % 100) / 100 * 4.2;
  m.position.set(bx, by, bz);
  m.userData = { bx, by, bz, ph: i * 0.75, ndSkip: true };
  scene.add(m);
  motes.push(m);
}

// =============================================================================
// LOAD HANA + ANIME CEL LOOK + CLEAN SCREEN-SPACE INK LINEWORK
// =============================================================================
const hana = await loadActor(scene, './Hana.glb');
const poseHana = raniDriver(hana);

finish(scene);
// Skip inverted-hull outline on flat face-detail discs (eyes/lips/brows) so Catchlight & Iris stay crystal clear!
const flatFaceMats = new Set(['Ivory', 'WarmBrownIris', 'AmberRing', 'Pupil', 'Catchlight', 'LidCrease', 'WarmLip', 'MouthLine', 'WarmEspresso']);
for (const m of hana.meshes) {
  if (flatFaceMats.has(m.material?.name)) m.userData.ndSkip = true;
}
animeOutline(scene, { thickness: 0.0020, color: look.ink });
const post = createFinish(renderer, width, height);

// =============================================================================
// CHOREOGRAPHY: 6s (180 frames @ 30fps)
// 0..84  : Hana walks naturally forward along the sunlit stone path
// 84..108: Smooth settle, gentle head turn toward camera, warm smile
// 108..179: Joyful friendly wave + soft head tilt + natural blinks + camera dolly-in
// =============================================================================
const smooth = (v, a, b) => T.MathUtils.smoothstep(v, a, b);
const pulse = (f, a, b, c) => smooth(f, a, b) - smooth(f, b, c);

function applyFrame(frame) {
  const f = T.MathUtils.clamp(frame, 0, 179);
  const sec = f / 30;

  // 4-step cute child walk cycle over frames 0..84 (21 frames per step, zero knee-through-skirt clipping!)
  const walkEnv = smooth(f, 0, 10) - smooth(f, 70, 86);
  const stepLen = 0.21;
  const s1 = smooth(f, 0, 21);
  const s2 = smooth(f, 21, 42);
  const s3 = smooth(f, 42, 63);
  const s4 = smooth(f, 63, 84);

  const zStart = -0.72;
  const rZ = zStart + stepLen * (0.5 * s1 + 1.0 * s3);
  const lZ = zStart + stepLen * (1.0 * s2 + 0.5 * s4);
  const rLift = 0.038 * (pulse(f, 0, 10.5, 21) + pulse(f, 42, 52.5, 63));
  const lLift = 0.038 * (pulse(f, 21, 31.5, 42) + pulse(f, 63, 73.5, 84));

  // Smooth pelvis travel matching planted feet (zero foot slip!)
  const tWalk = T.MathUtils.clamp(f, 0, 84) / 84;
  const travel = zStart + (stepLen * 1.5) * (tWalk * tWalk * (3 - 2 * tWalk) * 0.25 + tWalk * 0.75);
  const phase = Math.PI * f / 21;

  // Friendly wave from frame 102..179
  const wave = smooth(f, 100, 122) - smooth(f, 166, 179) * 0.25;
  const beat = (f - 118) * 0.30;

  // Natural curious glance during walk -> warm gaze at camera
  const glance = pulse(f, 18, 42, 68);
  const smile = 0.22 + 0.28 * glance + 0.72 * smooth(f, 88, 114);
  const blink = Math.max(
    pulse(f, 34, 37, 41),
    pulse(f, 92, 95, 99),
    pulse(f, 146, 149, 153),
  );

  const armSwing = walkEnv * 0.28 * Math.cos(phase - 0.15);

  const issues = poseHana({
    travel,
    drop: 0.012 + 0.012 * walkEnv * Math.cos(phase) ** 2,
    shift: -0.022 * walkEnv * Math.sin(phase + 0.15) - 0.012 * wave,
    feet: {
      R: { z: rZ, lift: rLift },
      L: { z: lZ, lift: lLift },
    },
    tilt: 0.035 * walkEnv + 0.012 * Math.sin(sec * 2.1),
    twist: 0.055 * walkEnv * Math.cos(phase) + 0.06 * glance - 0.04 * wave,
    yaw: 0.28 * glance - 0.08 * wave + 0.03 * Math.sin(sec * 1.6),
    pitch: -0.03 + 0.025 * Math.cos(sec * 1.9),
    roll: 0.05 * glance - 0.085 * wave + 0.018 * walkEnv * Math.sin(phase),
    blink,
    smile: Math.min(1.0, smile),
    arms: {
      L: {
        swing: -armSwing,
        bend: 0.16 + 0.06 * walkEnv,
        raise: -0.22 + 0.04 * wave,
      },
      R: {
        swing: armSwing * (1 - wave) + 0.15 * wave,
        bend: 0.16 + 0.06 * walkEnv + 0.45 * wave,
        raise: -0.22 * (1 - wave) + 1.05 * wave,
        fold: 1.08 * wave + 0.16 * wave * Math.sin(beat),
        turn: 1.25 * wave,
        wave: wave * (0.20 + 0.34 * Math.sin(beat - 0.4)),
      },
    },
  });

  // Gentle breeze on golden sunlit pollen motes
  for (const m of motes) {
    const { bx, by, bz, ph } = m.userData;
    m.position.set(
      bx + Math.sin(sec * 0.9 + ph) * 0.18,
      by + Math.sin(sec * 0.7 + ph * 1.3) * 0.12,
      bz + Math.cos(sec * 0.6 + ph) * 0.14,
    );
  }

  // Smooth cinematic dolly-in keeping Hana + waving hand framed with generous breathing room
  const dolly = smooth(f, 15, 135);
  camera.position.set(
    0.22 * (1 - dolly) + 0.10 * dolly,
    1.16 - 0.06 * dolly,
    2.90 - 0.62 * dolly,
  );
  camera.lookAt(0.05 * dolly, 0.90 + 0.05 * dolly, travel * 0.75);
  return issues;
}

window.renderFrame = async (frame = 0) => {
  applyFrame(frame);
  post.render(scene, camera, look);
};

window.inspectFrame = (frame = 0) => applyFrame(frame);

window.ready = true;
