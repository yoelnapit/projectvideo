import * as T from './lib/three.module.js';
import { GLTFLoader } from './lib/GLTFLoader.js';
import { dressCast, inspectNeckline } from './cast-design.js';
import { loadActor } from './glb-actor.js';
import { motionAudit, inspectMeshSet, inspectBlocking } from './stage-clearance.js';
import { inspectLocomotion, inspectComposition } from './locomotion-audit.js';
import { loadMocapClip, applyMocapOverlay } from './mocap-layer.js';
import { loadPbrMaterial, applyWorldScaleUv } from './pbr-materials.js';
import { seatContacts, inspectSeatedPose, seatedIdlePose } from './seated-rig.js';
import { createSmokeRibbon } from './vfx-smoke.js';
import { createRain, createDustMotes, createLightShaft, createBokehLights } from './vfx-atmosphere.js';
import { createPuddle } from './vfx-water.js';
import { solveBody } from './body-control.js';
import { inspectMouth } from './mouth-surface.js';
import { actingCue, validatePerformance } from './gesture.js';
import { standingPose, blinkAt, inspectHands, raniDriver, reachWrist } from './rani-motion.js';
import { shoeShadows } from './contact-shadow.js';
import { createFinish } from './finish.js';
import { HAND_PRESETS, applyTiredfolksPreset } from './tiredfolks-presets.js';

const width = Number(new URLSearchParams(location.search).get('w')) || 1080;
const height = Math.round(width * 16 / 9);
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(width, height, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
document.body.appendChild(renderer.domElement);

const scene = new T.Scene();
scene.background = new T.Color('#162033');
scene.fog = new T.FogExp2('#162033', 0.052);
const camera = new T.PerspectiveCamera(40, width / height, 0.08, 120);
const timeline = await (await fetch('./timeline.json')).json();

const gltfLoader = new GLTFLoader();
const [bento, idleClip, tableG, chairG, mugG, lampG] = await Promise.all([
  loadActor(scene, './Bento-V15.glb'),
  loadMocapClip('idle', './motion/'),
  gltfLoader.loadAsync('./cafe_table.glb'),
  gltfLoader.loadAsync('./cafe_chair.glb'),
  gltfLoader.loadAsync('./coffee_mug.glb'),
  gltfLoader.loadAsync('./streetlamp.glb'),
]);

const cast = [{ name: 'Bento-V15-0', actor: bento, human: true }];
const humans = cast;
dressCast(cast, { original: timeline.design === 'original' });
const post = createFinish(renderer, width, height);

// Universal CC0 Poly Haven PBR photo-scans
const [tileMat, asphaltMat, plasterMat, innerPlasterMat, woodMat, darkWoodMat, metalMat] = await Promise.all([
  loadPbrMaterial('tile', { color: 0x9b9288, normalScale: 0.72, roughness: 0.64 }),
  loadPbrMaterial('asphalt', { color: 0x3b4454, normalScale: 0.85, roughness: 0.34 }),
  loadPbrMaterial('plaster', { color: 0x625a54, normalScale: 0.65, roughness: 0.90 }),
  loadPbrMaterial('plaster', { color: 0xc29568, normalScale: 0.45, roughness: 0.88 }),
  loadPbrMaterial('wood', { color: 0x745539, normalScale: 0.75, roughness: 0.72 }),
  loadPbrMaterial('wood', { color: 0x3e2d20, normalScale: 0.72, roughness: 0.78 }),
  loadPbrMaterial('metal', { color: 0x4b5360, metalness: 0.74, roughness: 0.34 }),
]);

// --- Sky Dome (userData.sky = true skips ink outlines) ---
const skyMesh = new T.Mesh(
  new T.SphereGeometry(65, 28, 20),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new T.Color('#0a1322') },
      uMid: { value: new T.Color('#192842') },
      uHorizon: { value: new T.Color('#304361') },
    },
    vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uTop, uMid, uHorizon;
      varying vec3 vPos;
      void main(){
        float h = clamp(normalize(vPos).y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uTop, smoothstep(0.28, 0.88, h));
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
);
skyMesh.userData.sky = true;
scene.add(skyMesh);

const world = new T.Group();
scene.add(world);

// --- Covered Cafe Terrace & Wide Rain-Slicked Street ---
const terrace = new T.Mesh(applyWorldScaleUv(new T.BoxGeometry(8.4, 0.12, 3.6), 1.35), tileMat);
terrace.position.set(0, -0.06, -0.42);
terrace.receiveShadow = true;
world.add(terrace);

const street = new T.Mesh(applyWorldScaleUv(new T.PlaneGeometry(46, 36), 2.4), asphaltMat);
street.rotation.x = -Math.PI / 2;
street.position.set(-2.0, -0.008, 4.0);
street.receiveShadow = true;
world.add(street);

const curb = new T.Mesh(applyWorldScaleUv(new T.BoxGeometry(8.4, 0.045, 0.14), 1.2), metalMat);
curb.position.set(0, 0.015, 1.38);
curb.receiveShadow = true;
world.add(curb);

// --- REAL Recessed Cafe Facade & Warm Interior Behind Translucent Glass (NO flat sticker!) ---
const wallZ = -1.95;
const winLeft = -0.35, winRight = 2.05, winBot = 0.72, winTop = 2.38;
const winW = winRight - winLeft, winH = winTop - winBot;
const winCX = (winLeft + winRight) / 2, winCY = (winBot + winTop) / 2;

function addBox(w, h, d, x, y, z, mat, uvScale = 1.6, cast = false) {
  const m = new T.Mesh(applyWorldScaleUv(new T.BoxGeometry(w, h, d), uvScale), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  world.add(m);
  return m;
}
// Exterior facade surrounding the real window opening
addBox(4.0, 3.6, 0.22, -2.35, 1.8, wallZ, plasterMat, 2.0);        // left wall
addBox(2.2, 3.6, 0.22, 3.15, 1.8, wallZ, plasterMat, 2.0);         // right wall
addBox(winW, winBot, 0.22, winCX, winBot / 2, wallZ, plasterMat, 1.8); // dado under window
addBox(winW, 1.22, 0.22, winCX, winTop + 0.61, wallZ, plasterMat, 1.8); // header above window
// Dark walnut exterior wainscot trim & window frame
addBox(8.4, 0.68, 0.05, 0, 0.34, wallZ + 0.12, darkWoodMat, 1.4);
addBox(winW + 0.18, 0.09, 0.28, winCX, winBot, wallZ + 0.03, darkWoodMat, 1.2); // sill
addBox(winW + 0.18, 0.08, 0.26, winCX, winTop, wallZ + 0.02, darkWoodMat, 1.2); // top rail
addBox(0.08, winH, 0.26, winLeft, winCY, wallZ + 0.02, darkWoodMat, 1.2);
addBox(0.08, winH, 0.26, winRight, winCY, wallZ + 0.02, darkWoodMat, 1.2);
// Mullions
addBox(0.04, winH, 0.08, winCX, winCY, wallZ + 0.03, darkWoodMat, 1.0);
addBox(winW, 0.04, 0.08, winCX, winBot + winH * 0.56, wallZ + 0.03, darkWoodMat, 1.0);

// Warm recessed cafe interior (z = -2.15 .. -3.85)
const interiorBack = new T.Mesh(applyWorldScaleUv(new T.BoxGeometry(5.2, 3.4, 0.18), 1.8), innerPlasterMat);
interiorBack.position.set(0.85, 1.7, -3.85);
world.add(interiorBack);
addBox(5.2, 0.08, 2.2, 0.85, 0.04, -2.95, darkWoodMat, 1.4);  // floor
addBox(5.2, 0.10, 2.2, 0.85, 3.15, -2.95, darkWoodMat, 1.4);  // ceiling
addBox(0.14, 3.4, 2.2, -1.65, 1.7, -2.95, innerPlasterMat, 1.6); // left side interior wall
addBox(0.14, 3.4, 2.2, 3.25, 1.7, -2.95, innerPlasterMat, 1.6);  // right side interior wall

// Cafe counter + warm stocked shelves + ceramic bottles/jars (real interior silhouette!)
addBox(3.4, 0.92, 0.58, 0.95, 0.46, -2.85, darkWoodMat, 1.5);
addBox(3.48, 0.06, 0.64, 0.95, 0.95, -2.85, woodMat, 1.4);
for (const sy of [1.38, 1.84]) {
  addBox(2.9, 0.045, 0.28, 0.95, sy, -3.62, darkWoodMat, 1.3);
  for (let i = 0; i < 6; i++) {
    const bx = -0.25 + i * 0.46 + (Math.sin(i * 2.7 + sy) * 0.05);
    const bh = 0.16 + ((i * 7 + Math.round(sy * 10)) % 3) * 0.055;
    const br = 0.045 + ((i * 3) % 2) * 0.015;
    const jarMat = new T.MeshStandardMaterial({
      color: i % 2 === 0 ? '#d8b792' : '#583b28',
      roughness: i % 3 === 0 ? 0.22 : 0.65,
      metalness: i % 3 === 0 ? 0.15 : 0.0,
    });
    const jar = new T.Mesh(new T.CylinderGeometry(br * 0.85, br, bh, 12), jarMat);
    jar.position.set(bx, sy + 0.02 + bh / 2, -3.58);
    world.add(jar);
  }
}

// Two warm hanging brass pendant lamps inside the cafe!
const bulbMat = new T.MeshBasicMaterial({ color: '#ffe6b8' });
const shadeMat = new T.MeshStandardMaterial({ color: '#2b2420', roughness: 0.35, metalness: 0.72 });
for (const lx of [0.22, 1.42]) {
  const cord = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 1.05, 8), shadeMat);
  cord.position.set(lx, 2.62, -2.55);
  const shade = new T.Mesh(new T.ConeGeometry(0.18, 0.14, 20, 1, true), shadeMat);
  shade.material.side = T.DoubleSide;
  shade.position.set(lx, 2.08, -2.55);
  const bulb = new T.Mesh(new T.SphereGeometry(0.055, 14, 12), bulbMat);
  bulb.position.set(lx, 2.03, -2.55);
  world.add(cord, shade, bulb);
  const pLight = new T.PointLight(0xffcb82, 3.2, 6.2, 1.5);
  pLight.position.set(lx, 1.92, -2.45);
  world.add(pLight);
}

// Translucent tinted glass pane with soft rain-blue reflection glint (shows interior behind!)
const glassPane = new T.Mesh(
  new T.PlaneGeometry(winW, winH),
  new T.MeshStandardMaterial({
    color: 0xd0e4ff,
    transparent: true,
    opacity: 0.16,
    roughness: 0.08,
    metalness: 0.35,
    depthWrite: false,
  })
);
glassPane.position.set(winCX, winCY, wallZ + 0.04);
glassPane.userData.sky = true;
world.add(glassPane);

// Structural side pillar & overhead awning (castShadow = false prevents harsh 45° diagonal cut behind head!)
addBox(0.18, 2.85, 0.18, -1.85, 1.425, 1.15, plasterMat, 1.2, false);
const awning = new T.Mesh(applyWorldScaleUv(new T.BoxGeometry(8.4, 0.14, 3.55), 1.8), darkWoodMat);
awning.position.set(0, 2.78, -0.35);
awning.rotation.x = 0.07;
awning.castShadow = false;
awning.receiveShadow = true;
world.add(awning);

// Lived-in terrace prop: terracotta potted fern beside Bento (-X side)
const potMat = new T.MeshStandardMaterial({ color: '#7d4a36', roughness: 0.86 });
const pot = new T.Mesh(new T.CylinderGeometry(0.18, 0.13, 0.30, 18), potMat);
pot.position.set(-0.98, 0.15, -1.18);
pot.castShadow = pot.receiveShadow = true;
world.add(pot);
const leafMat = new T.MeshStandardMaterial({ color: '#2b4736', roughness: 0.72, side: T.DoubleSide });
for (let i = 0; i < 12; i++) {
  const ang = (i / 12) * Math.PI * 2 + 0.2;
  const leaf = new T.Mesh(new T.SphereGeometry(0.12, 8, 6), leafMat);
  leaf.scale.set(0.55, 0.22, 1.65);
  leaf.position.set(-0.98 + Math.cos(ang) * 0.13, 0.38 + (i % 3) * 0.06, -1.18 + Math.sin(ang) * 0.13);
  leaf.rotation.set(-0.35 + (i % 2) * 0.25, -ang + Math.PI / 2, 0);
  leaf.castShadow = true;
  world.add(leaf);
}

// --- Distant City Silhouettes Across the Street (gives Shot 2 rich layered depth — NO empty blue void!) ---
const bldgMat = new T.MeshStandardMaterial({ color: 0x161f2f, roughness: 0.92 });
const winLitMat = new T.MeshBasicMaterial({ color: '#9c7244' });
const winCoolMat = new T.MeshBasicMaterial({ color: '#3b4e68' });
const silhouettes = [
  [-9.5, 4.2, -3.5, 3.8, 8.4, 3.2],
  [-9.8, 3.4, 0.6, 3.6, 6.8, 3.6],
  [-10.2, 5.1, 4.8, 4.2, 10.2, 3.8],
  [-5.5, 4.5, 11.5, 4.5, 9.0, 3.2],
  [0.5, 3.8, 12.2, 5.2, 7.6, 3.2],
];
for (const [bx, by, bz, bw, bh, bd] of silhouettes) {
  const b = new T.Mesh(new T.BoxGeometry(bw, bh, bd), bldgMat);
  b.position.set(bx, by - 0.1, bz);
  world.add(b);
  // Scattered dim glowing apartment windows facing the cafe
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 2; c++) {
      if ((Math.round(bx + bz + r * 3 + c * 5) & 1) === 0) continue;
      const wp = new T.Mesh(new T.PlaneGeometry(0.38, 0.52), (r + c) % 3 === 0 ? winCoolMat : winLitMat);
      if (bx < -7) {
        wp.rotation.y = Math.PI / 2;
        wp.position.set(bx + bw / 2 + 0.03, 1.3 + r * 1.45, bz - 0.7 + c * 1.3);
      } else {
        wp.rotation.y = Math.PI;
        wp.position.set(bx - 0.9 + c * 1.8, 1.4 + r * 1.4, bz - bd / 2 - 0.03);
      }
      world.add(wp);
    }
  }
}

// --- Ground & Place ALL 4 Beveled Blender PBR Props via Exact World Bounding Boxes ---
function groundProp(obj, targetY = 0) {
  obj.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(obj);
  obj.position.y += targetY - box.min.y;
  obj.updateMatrixWorld(true);
  obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return new T.Box3().setFromObject(obj);
}

const chair = chairG.scene;
chair.position.set(0, 0, -0.24);
chair.rotation.y = 0;
scene.add(chair);
groundProp(chair, 0);

const table = tableG.scene;
table.position.set(0.0, 0, 0.56);
scene.add(table);
const tableBox = groundProp(table, 0);

const mug = mugG.scene;
mug.position.set(0.21, 0, 0.44);
mug.rotation.y = -0.55;
scene.add(mug);
const mugBox = groundProp(mug, tableBox.max.y);

// Streetlamp softly framed across the rainy street behind Shot 2 profile!
const lamp = lampG.scene;
lamp.scale.setScalar(1.48);
lamp.position.set(-4.35, 0, -0.65);
scene.add(lamp);
const lampBox = groundProp(lamp, -0.008);

// --- ALL Zero-History GPU VFX Modules! ---
const steamPos = new T.Vector3(
  (mugBox.min.x + mugBox.max.x) / 2,
  mugBox.max.y - 0.004,
  (mugBox.min.z + mugBox.max.z) / 2
);
const coffeeSteam = createSmokeRibbon({
  segments: 48,
  height: 0.44,
  baseWidth: 0.011,
  endWidth: 0.068,
  curlAmp: 0.032,
  color: 0xf4eadc,
  tipTint: 0xffd7a4,
  tipStrength: 0.24,
  opacity: 0.42,
  flowSpeed: 0.65,
  wind: new T.Vector3(0.06, 0, 0.02),
  dualStrand: true,
  seed: 3.7,
});
scene.add(coffeeSteam.group);

// Dense delicate backlit rain visible in BOTH Shot 1 AND Shot 2!
const rain = createRain({
  count: 520,
  area: [11, 5.6, 8.2],
  floorY: -0.004,
  speed: 8.6,
  streakLength: 0.58,
  streakWidth: 0.0014,
  wind: [0.46, 0, 0.14],
  color: 0xc8daf0,
  opacity: 0.34,
  ripples: true,
  rippleCount: 64,
  rippleRadius: 0.15,
  seed: 7.2,
});
scene.add(rain.group);

const dust = createDustMotes({
  count: 54,
  center: [0.35, 1.35, -0.25],
  radius: [1.85, 0.95, 1.4],
  size: 0.020,
  color: 0xffe4b8,
  opacity: 0.44,
  speed: 0.24,
  seed: 12.1,
});
scene.add(dust.mesh);

const lampShaft = createLightShaft({
  topRadius: 0.16,
  bottomRadius: 1.65,
  height: Math.max(2.0, lampBox.max.y - 0.12),
  color: 0xffcf8b,
  opacity: 0.18,
});
lampShaft.mesh.position.set(lamp.position.x, lampBox.max.y - 0.20, lamp.position.z);
scene.add(lampShaft.mesh);

// 50mm f/1.4 City Bokeh Lights across the rainy street behind Shot 2!
const streetBokeh = createBokehLights({
  count: 34,
  center: [-6.4, 1.65, 0.8],
  spread: [1.6, 1.5, 4.2],
  minRadius: 0.10,
  maxRadius: 0.38,
  palette: [0xffca7c, 0xffe1a6, 0xff9a5c, 0x7cb8ff],
  opacity: 0.48,
  seed: 14.3,
});
scene.add(streetBokeh.mesh);

// Warm subtle cafe interior bokeh behind Shot 3 close-up
const cafeBokeh = createBokehLights({
  positions: [
    [0.25, 1.85, -3.15],
    [1.35, 1.92, -3.05],
    [0.78, 1.42, -3.45],
    [1.75, 1.32, -3.42],
    [-0.12, 1.48, -3.38],
  ],
  minRadius: 0.12,
  maxRadius: 0.24,
  palette: [0xffd08c, 0xffe7b8, 0xffb36c],
  opacity: 0.26,
  seed: 5.9,
});
scene.add(cafeBokeh.mesh);

// Rain-rippled wet asphalt puddle + warm window reflection glow!
const puddle = createPuddle({
  radius: 1.48,
  y: -0.002,
  position: [0.38, -0.002, 2.55],
  baseColor: 0x162235,
  skyColor: 0x6280ab,
  opacity: 0.72,
  rainIntensity: 0.85,
  seed: 4.8,
});
scene.add(puddle.mesh);
const warmReflect = new T.Mesh(
  new T.PlaneGeometry(2.6, 2.2),
  new T.MeshBasicMaterial({
    map: (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
      g.addColorStop(0, 'rgba(255, 206, 132, 0.55)');
      g.addColorStop(0.5, 'rgba(255, 178, 96, 0.18)');
      g.addColorStop(1, 'rgba(255, 150, 70, 0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
      return new T.CanvasTexture(c);
    })(),
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.48,
  })
);
warmReflect.rotation.x = -Math.PI / 2;
warmReflect.position.set(0.65, -0.001, 2.38);
warmReflect.userData.sky = true;
scene.add(warmReflect);

// --- Cinema Lighting: Soft Warm Wrap Key + Cool Rainy Fill (readable eyes, chin & black knit!) ---
const hemi = new T.HemisphereLight(0x88a8d4, 0x3b3129, 1.18);
const key = new T.DirectionalLight(0xffd6a6, 1.95);
key.position.set(1.8, 2.6, 1.6);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.near = 0.4; key.shadow.camera.far = 14;
key.shadow.camera.left = -3.2; key.shadow.camera.right = 3.2;
key.shadow.camera.top = 3.0; key.shadow.camera.bottom = -1.2;
key.shadow.bias = -0.0008;
key.shadow.normalBias = 0.018;
const rim = new T.DirectionalLight(0xa4caff, 1.85);
rim.position.set(-2.4, 2.4, -1.8);
const fill = new T.DirectionalLight(0x98b4d8, 1.05);
fill.position.set(-1.4, 1.6, 3.2);
scene.add(hemi, key, rim, fill);

const look = {
  sat: 0.98,
  vig: 0.22,
  cinematic: true,
  film: 0.34,
  halation: 0.24,
  printGrain: 0.016,
  inkStrength: 0.34,
  creaseStrength: 0.28,
  inkWidth: 1.35,
  cinf: 2.0,
  focus: 3.0,
};
// Soft face-kiss light inside the cafe window spill so eyes/chin read warmly in Shot 1 & Shot 3
const faceSpill = new T.PointLight(0xffd8a8, 1.45, 4.2, 1.8);
faceSpill.position.set(0.75, 1.45, 0.55);
const streetLampLight = new T.PointLight(0xffcb82, 3.2, 9.0, 1.6);
streetLampLight.position.set(lamp.position.x, lampBox.max.y - 0.16, lamp.position.z);
scene.add(faceSpill, streetLampLight);

const blockers = [
  { name: 'tableTop', node: table, min: [-0.34, tableBox.max.y - 0.04, -0.34], max: [0.34, tableBox.max.y, 0.34] },
  { name: 'chairBack', node: chair, min: [-0.20, 0.60, -0.22], max: [0.20, 0.82, -0.17] },
];

const drive = raniDriver(bento);
validatePerformance(timeline, ['Bento-V15-0']);
const contactLight = shoeShadows(scene, humans, { floorAt: () => 0.0 });
const inspectMotion = motionAudit();
const checkLocomotion = inspectLocomotion();
const chairContacts = seatContacts(chair, { seatHeight: 0.45, frontEdge: 0.20, hipWidth: 0.22, soleSpread: 0.26, floor: 0 });
const poles = [{ name: 'lamp', node: lamp, topY: lampBox.max.y }];

const smooth = (x, a, b) => {
  const t = T.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const envelope = (f, a, b, c, d) => smooth(f, a, b) * (1 - smooth(f, c, d));

function stageFrame(frame) {
  const issues = [];
  const fps = timeline.fps;
  const seconds = frame / fps;

  // Seated squarely on cafe_chair front edge facing +Z (back cleanly clear of backrest!)
  bento.root.position.set(0.0, 0.0, -0.06);
  bento.root.rotation.y = 0;

  const base = standingPose(bento, frame, { fps, index: 0, seed: timeline.seed });
  const mocap = applyMocapOverlay(base, idleClip, frame, fps, {
    weight: 0.34,
    fatigue: 0.40,
    speed: 0.50,
    loop: true,
  });

  // Natural seated idle posture (hands tucked cleanly in lap — ZERO outward T-pose doll arms!)
  const pose = seatedIdlePose(mocap, {
    restHeight: bento.bones.hips.userData.restHeight ?? 0.56,
    seatTop: 0.45,
    trouserClearance: 0.035,
    footSpread: 0.23,
    footZ: 0.31,
    hands: 'lap',
    seconds,
    fatigue: 0.42,
  });
  pose.blink = blinkAt(seconds, 0);
  pose.yaw += -0.06 + 0.12 * Math.sin(seconds * 0.42);
  pose.pitch += 0.06 + 0.03 * Math.cos(seconds * 0.36);

  // Subtle right-hand reach toward the warm mug in Shot 2 (frames 138..246)
  const reachW = envelope(frame, 138, 174, 212, 246);
  if (reachW > 0.01) {
    pose.arms.R = {
      ...pose.arms.R,
      raise: T.MathUtils.lerp(pose.arms.R.raise, 0.22, reachW),
      out: T.MathUtils.lerp(pose.arms.R.out, 0.06, reachW),
      swing: T.MathUtils.lerp(pose.arms.R.swing, 0.50, reachW),
      bend: T.MathUtils.lerp(pose.arms.R.bend, 0.62, reachW),
      fingers: reachW > 0.32 ? HAND_PRESETS.holdCup : pose.arms.R.fingers,
    };
  }

  const cued = actingCue(pose, timeline.acting['Bento-V15-0'], frame, fps);
  issues.push(...solveBody(bento, drive, cued));
  bento.root.updateMatrixWorld(true);

  if (reachW > 0.005) {
    const startW = bento.bones.handR.getWorldPosition(new T.Vector3());
    const mugRestTarget = new T.Vector3(mug.position.x + 0.055, tableBox.max.y + 0.115, mug.position.z - 0.06);
    const pole = bento.root.localToWorld(new T.Vector3(0.42, 0.99, 0.10));
    const tPos = smooth(reachW, 0.26, 0.90);
    const liftT = smooth(reachW, 0.0, 0.32) * (1 - smooth(reachW, 0.85, 1.0));
    const goal = startW.clone().lerp(mugRestTarget, tPos);
    goal.y += liftT * 0.21;
    issues.push(...reachWrist(bento, 'R', goal, pole, 0.105));
    bento.root.updateMatrixWorld(true);
  }

  // Update ALL zero-history GPU VFX modules
  coffeeSteam.update(steamPos, seconds, { intensity: 1.0 });
  rain.update(seconds, { intensity: 1.0, center: [-1.4, 0, 2.2] });
  dust.update(seconds, { intensity: 0.95 });
  puddle.update(seconds, { rainIntensity: 0.85 });
  streetBokeh.update(seconds, { intensity: 1.0 });
  cafeBokeh.update(seconds, { intensity: 1.0 });
  lampShaft.setIntensity(0.95 + 0.05 * Math.sin(seconds * 1.4));

  contactLight();

  // --- 3 Cinema 1080x1920 Shots with Real Active DOF Focus ---
  const tShot = (a, b) => T.MathUtils.clamp((frame - a) / Math.max(1, b - a), 0, 1);
  const hp = bento.bones.head.getWorldPosition(new T.Vector3());
  if (frame < 120) {
    // Shot 1: Wide street-side establishing — recessed cafe interior + puddle glow + rain
    const u = tShot(0, 119);
    camera.position.set(-0.92 + u * 0.16, 1.12, 4.18 - u * 0.34);
    camera.fov = 45;
    camera.updateProjectionMatrix();
    camera.lookAt(0.18, 0.94, -0.15);
    look.cinf = 1.4;
  } else if (frame < 250) {
    // Shot 2: Moody side-profile looking straight into rainy city street bokeh + streetlamp!
    const u = tShot(120, 249);
    camera.position.set(1.88 - u * 0.12, 1.08, 0.56 + u * 0.06);
    camera.fov = 42;
    camera.updateProjectionMatrix();
    camera.lookAt(-0.18, 0.88, 0.18);
    look.cinf = 3.2;
  } else {
    // Shot 3: Intimate push-in close-up — warm blurred cafe interior & pendant lamps behind!
    const u = tShot(250, 359);
    camera.position.set(hp.x - 0.54 + u * 0.10, hp.y + 0.14, hp.z + 1.48 - u * 0.20);
    camera.fov = 36;
    camera.updateProjectionMatrix();
    camera.lookAt(hp.x + 0.04, hp.y + 0.11, hp.z);
    look.cinf = 4.8;
  }
  look.focus = camera.position.distanceTo(hp);

  return { issues, shot: timeline.shots.find(s => frame >= s.start && frame < s.end) };
}

window.inspectFrame = (frame) => {
  const { issues, shot } = stageFrame(frame);
  const out = [...issues];
  out.push(...inspectMouth(bento), ...inspectNeckline(bento), ...inspectHands(bento));
  out.push(...inspectSeatedPose(chairContacts));
  out.push(...checkLocomotion(humans, frame, shot, timeline.fps));
  out.push(...inspectComposition(camera, humans, poles));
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
