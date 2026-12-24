import * as T from './lib/three.module.js';
import { dressCast, inspectNeckline } from './cast-design.js';
import { loadActor } from './glb-actor.js';
import { motionAudit, inspectMeshSet, inspectBlocking } from './stage-clearance.js';
import { inspectLocomotion, inspectComposition } from './locomotion-audit.js';
import { loadMocapClip, applyMocapOverlay } from './mocap-layer.js';
import { loadPbrMaterial, applyWorldScaleUv } from './pbr-materials.js';
import { solveBody } from './body-control.js';
import { inspectMouth } from './mouth-surface.js';
import { actingCue, validatePerformance } from './gesture.js';
import { standingPose, blinkAt, inspectHands, raniDriver, reachWrist, palmNormal } from './rani-motion.js';
import { shoeShadows } from './contact-shadow.js';
import { createFinish } from './finish.js';
import { HAND_PRESETS } from './tiredfolks-presets.js';
import { createSmokeRibbon, createSmokePlume } from './vfx-smoke.js';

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
scene.background = new T.Color('#0c1729');
scene.fog = new T.FogExp2('#15243b', 0.032);
const camera = new T.PerspectiveCamera(38, width / height, 0.08, 180);
const timeline = await (await fetch('./timeline.json')).json();

const [bento, idleClip] = await Promise.all([
  loadActor(scene, './Bento-V15.glb'),
  loadMocapClip('idle', './motion/'),
]);
const cast = [{ name: 'Bento-V15-0', actor: bento, human: true }];
const humans = cast;
dressCast(cast, { original: timeline.design === 'original' });
const post = createFinish(renderer, width, height);

// Universal CC0 Poly Haven PBR wood & concrete materials
const [woodMat, darkWoodMat, ropeMat] = await Promise.all([
  loadPbrMaterial('wood', { color: 0x9c8269, normalScale: 0.90 }),
  loadPbrMaterial('wood', { color: 0x5c4b3c, normalScale: 0.85 }),
  loadPbrMaterial('concrete', { color: 0x7c7468, roughness: 0.95, normalScale: 0.70 }),
]);

// --- Sky Dome: Deep Blue-Hour Melancholic Gradient ---
const skyGeo = new T.SphereGeometry(95, 32, 24);
const skyMat = new T.ShaderMaterial({
  side: T.BackSide,
  depthWrite: false,
  uniforms: {
    uZenith: { value: new T.Color('#08101e') },
    uMid: { value: new T.Color('#192c47') },
    uHorizon: { value: new T.Color('#475c78') },
  },
  vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform vec3 uZenith, uMid, uHorizon;
    varying vec3 vPos;
    void main(){
      float h = clamp(normalize(vPos).y, 0.0, 1.0);
      vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
      col = mix(col, uZenith, smoothstep(0.28, 0.85, h));
      gl_FragColor = vec4(col, 1.0);
    }`,
});
const skyMesh = new T.Mesh(skyGeo, skyMat);
skyMesh.userData.sky = true;
scene.add(skyMesh);

// Soft glowing moon positioned cleanly in upper sky reflecting over the sea
const moon = new T.Mesh(
  new T.SphereGeometry(2.0, 24, 16),
  new T.MeshBasicMaterial({ color: '#eef4ff', fog: false })
);
moon.position.set(-1.6, 12.2, 58);
scene.add(moon);
const moonHalo = new T.Sprite(new T.SpriteMaterial({
  map: (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(205,226,255,0.55)');
    g.addColorStop(0.45, 'rgba(130,175,235,0.18)');
    g.addColorStop(1, 'rgba(80,120,180,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  })(),
  transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending,
}));
moonHalo.position.copy(moon.position);
moonHalo.scale.set(16, 16, 1);
scene.add(moonHalo);

// --- Animated GLSL Night Ocean with Moonlit Shimmer ---
const oceanGeo = new T.PlaneGeometry(160, 120, 80, 60);
oceanGeo.rotateX(-Math.PI / 2);
const oceanMat = new T.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uDeep: { value: new T.Color('#091526') },
    uShallow: { value: new T.Color('#19304d') },
    uMoonColor: { value: new T.Color('#d2e4ff') },
    uMoonDir: { value: new T.Vector3(-1.6, 12.2, 58).normalize() },
  },
  vertexShader: `
    uniform float uTime;
    varying vec3 vWorld;
    varying vec3 vNorm;
    void main() {
      vec3 p = position;
      float w1 = sin(p.x * 0.42 + uTime * 1.15) * 0.08;
      float w2 = cos(p.z * 0.58 - uTime * 0.88 + p.x * 0.14) * 0.06;
      float w3 = sin((p.x - p.z) * 0.95 + uTime * 1.65) * 0.025;
      p.y += w1 + w2 + w3;
      float dx = cos(p.x * 0.42 + uTime * 1.15) * 0.034 + cos((p.x - p.z) * 0.95 + uTime * 1.65) * 0.024;
      float dz = -sin(p.z * 0.58 - uTime * 0.88 + p.x * 0.14) * 0.035 - cos((p.x - p.z) * 0.95 + uTime * 1.65) * 0.024;
      vNorm = normalize(vec3(-dx, 1.0, -dz));
      vec4 wp = modelMatrix * vec4(p, 1.0);
      vWorld = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`,
  fragmentShader: `
    uniform vec3 uDeep, uShallow, uMoonColor, uMoonDir;
    varying vec3 vWorld;
    varying vec3 vNorm;
    void main() {
      vec3 V = normalize(cameraPosition - vWorld);
      vec3 N = normalize(vNorm);
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
      vec3 col = mix(uDeep, uShallow, fresnel);
      // Crisp broken moonlight reflection path shimmering across the water
      vec3 H = normalize(uMoonDir + V);
      float spec = pow(max(dot(N, H), 0.0), 96.0) * 1.55;
      float glow = pow(max(dot(N, H), 0.0), 16.0) * 0.28;
      col += uMoonColor * (spec + glow);
      // Subtle horizon mist fade matched cleanly to sky uHorizon (#475c78)
      float dist = length(vWorld.xz);
      col = mix(col, vec3(0.065, 0.108, 0.188), smoothstep(20.0, 68.0, dist));
      gl_FragColor = vec4(col, 1.0);
    }`,
});
const ocean = new T.Mesh(oceanGeo, oceanMat);
ocean.position.set(0, -0.78, 36);
ocean.userData.sky = true;
scene.add(ocean);

// Distant tiny harbor lights along horizon for subtle scale
const harborMat = new T.MeshBasicMaterial({ color: '#ffca7a', fog: false });
for (const [hx, hy, hz, r] of [[-18, -0.1, 46, 0.14], [-13, -0.2, 48, 0.10], [16, -0.05, 49, 0.16], [22, -0.15, 45, 0.11]]) {
  const b = new T.Mesh(new T.SphereGeometry(r, 8, 8), harborMat);
  b.position.set(hx, hy, hz);
  scene.add(b);
}

// --- Weathered Wooden Pier Deck + Pilings + Draped Rope Railings ---
const pier = new T.Group();
scene.add(pier);
const plankW = 2.45, plankD = 0.20, plankH = 0.055;
for (let z = -3.8; z <= 0.62; z += 0.225) {
  const geo = applyWorldScaleUv(new T.BoxGeometry(plankW, plankH, plankD), 0.95);
  const p = new T.Mesh(geo, woodMat);
  p.position.set(0, -plankH / 2 + (Math.sin(z * 11.3) * 0.002), z);
  p.receiveShadow = true;
  p.castShadow = false;
  pier.add(p);
}
// Sub-deck beams dropping into the dark sea
for (const bx of [-0.96, 0.96]) {
  const beam = new T.Mesh(applyWorldScaleUv(new T.BoxGeometry(0.16, 0.22, 4.8), 1.0), darkWoodMat);
  beam.position.set(bx, -0.16, -1.6);
  pier.add(beam);
}
// Corner & mid bollards (weathered wooden pilings)
const posts = [];
for (const px of [-1.05, 1.05]) {
  for (const pz of [-2.4, -0.95, 0.56]) {
    const h = pz > 0 ? 1.62 : 1.54;
    const postGeo = applyWorldScaleUv(new T.CylinderGeometry(0.088, 0.098, h, 14), 0.7);
    const post = new T.Mesh(postGeo, darkWoodMat);
    post.position.set(px, h / 2 - 0.80, pz);
    post.castShadow = post.receiveShadow = true;
    pier.add(post);
    posts.push({ name: `post_${px > 0 ? 'R' : 'L'}_${pz}`, node: post, topY: 0.95 });
  }
}
// Draped front rope railing (left post -> right post, gentle sag!) + side ropes
function addRope(a, b, sag = 0.09, r = 0.022) {
  const mid = a.clone().lerp(b, 0.5);
  mid.y -= sag;
  const curve = new T.CatmullRomCurve3([a, mid, b]);
  const mesh = new T.Mesh(new T.TubeGeometry(curve, 18, r, 8, false), ropeMat);
  mesh.castShadow = true;
  pier.add(mesh);
}
addRope(new T.Vector3(-1.05, 0.68, 0.56), new T.Vector3(1.05, 0.68, 0.56), 0.085, 0.024);
addRope(new T.Vector3(-1.05, 0.36, 0.56), new T.Vector3(1.05, 0.36, 0.56), 0.065, 0.020);
for (const sx of [-1.05, 1.05]) {
  addRope(new T.Vector3(sx, 0.68, -0.95), new T.Vector3(sx, 0.68, 0.56), 0.075, 0.022);
  addRope(new T.Vector3(sx, 0.68, -2.4), new T.Vector3(sx, 0.68, -0.95), 0.075, 0.022);
}

// --- Cigarette Prop positioned dynamically between REAL IndexMiddleR & MiddleMiddleR bones ---
const cigGroup = new T.Group();
const cigFilter = new T.Mesh(new T.CylinderGeometry(0.0042, 0.0042, 0.022, 12), new T.MeshStandardMaterial({ color: '#c9884a', roughness: 0.85 }));
cigFilter.position.y = 0.002; // filter rests right between index & middle fingers
const cigPaper = new T.Mesh(new T.CylinderGeometry(0.0040, 0.0040, 0.056, 12), new T.MeshStandardMaterial({ color: '#ece9e1', roughness: 0.82 }));
cigPaper.position.y = 0.041;
const emberMat = new T.MeshStandardMaterial({ color: '#ff7a2a', emissive: '#ff5d14', emissiveIntensity: 2.1, roughness: 0.6 });
const cigEmber = new T.Mesh(new T.CylinderGeometry(0.0042, 0.0039, 0.008, 12), emberMat);
cigEmber.position.y = 0.073;
cigGroup.add(cigFilter, cigPaper, cigEmber);
scene.add(cigGroup);

const emberLight = new T.PointLight(0xff8a3d, 0.032, 0.24, 2.6);
emberLight.position.set(0, 0.080, 0);
cigGroup.add(emberLight);

const _pIdx = new T.Vector3();
const _pMid = new T.Vector3();
const _pDistIdx = new T.Vector3();
const _pDistMid = new T.Vector3();
const _gripMid = new T.Vector3();
const _fingerDir = new T.Vector3();
const _axisY = new T.Vector3(0, 1, 0);
const _cigDir = new T.Vector3();
function attachCigaretteBetweenFingers(dragWeight = 0) {
  const b = bento.bones;
  if (!b.IndexMiddleR || !b.MiddleMiddleR || !b.IndexDistalR || !b.MiddleDistalR) return;
  b.IndexMiddleR.getWorldPosition(_pIdx);
  b.MiddleMiddleR.getWorldPosition(_pMid);
  b.IndexDistalR.getWorldPosition(_pDistIdx);
  b.MiddleDistalR.getWorldPosition(_pDistMid);
  // Midpoint right inside the crease between index & middle fingers
  _gripMid.addVectors(_pIdx, _pMid).multiplyScalar(0.28)
    .addScaledVector(_pDistIdx, 0.22)
    .addScaledVector(_pDistMid, 0.22);
  // Rest orientation: outward perpendicular to palm; Drag orientation: ember points cleanly outward (+Z) away from face!
  const palmIn = palmNormal(bento, 'R');
  _fingerDir.addVectors(_pDistIdx, _pDistMid).multiplyScalar(0.5).sub(_gripMid).normalize();
  const restDir = palmIn.clone().multiplyScalar(-0.92).addScaledVector(_fingerDir, 0.28).normalize();
  const dragDir = new T.Vector3(0.18, -0.06, 0.98).normalize();
  _cigDir.copy(restDir).lerp(dragDir, dragWeight).normalize();
  cigGroup.position.copy(_gripMid).addScaledVector(_cigDir, -0.012);
  cigGroup.quaternion.setFromUnitVectors(_axisY, _cigDir);
  cigGroup.updateMatrixWorld(true);
}

// --- Procedural GLSL Smoke (continuous dual-strand ember ribbon + FBM-eroded exhale plume) ---
const emberSmoke = createSmokeRibbon({
  segments: 56,
  height: 0.64,
  baseWidth: 0.0042,
  endWidth: 0.11,
  curlAmp: 0.095,
  color: 0xcbd9ea,
  tipTint: 0xffd2a8,
  tipStrength: 0.28,
  opacity: 0.54,
  flowSpeed: 0.78,
  wind: new T.Vector3(0.24, 0, 0.14),
  dualStrand: true,
  seed: 2.1,
});
scene.add(emberSmoke.group);

const exhaleSmoke = createSmokePlume({
  count: 38,
  color: 0xc7d7ea,
  maxOpacity: 0.30,
  baseSize: 0.036,
  endSize: 0.28,
  spread: 0.20,
  life: 2.65,
  drag: 1.75,
  buoyancy: 0.13,
  emitDuration: 1.05,
  startTime: 7.75,
  continuous: false,
  seed: 11.4,
});
scene.add(exhaleSmoke.mesh);

// --- Moody Blue-Hour Lighting (with smooth shadowBias to prevent cheek striping) ---
const hemi = new T.HemisphereLight(0x56749c, 0x161c26, 0.95);
const moonRim = new T.DirectionalLight(0xaad0ff, 2.25);
moonRim.position.set(1.2, 3.2, 5.5);
moonRim.castShadow = true;
moonRim.shadow.mapSize.set(1024, 1024);
moonRim.shadow.camera.near = 0.5; moonRim.shadow.camera.far = 14;
moonRim.shadow.camera.left = -2.2; moonRim.shadow.camera.right = 2.2;
moonRim.shadow.camera.top = 2.5; moonRim.shadow.camera.bottom = -1.0;
moonRim.shadow.bias = -0.0008;
moonRim.shadow.normalBias = 0.018;
const coolFill = new T.DirectionalLight(0x7c9ec8, 0.85);
coolFill.position.set(-2.5, 1.8, -2.5);
scene.add(hemi, moonRim, coolFill);

const look = { sat: 0.92, vig: 0.24, cinf: 0.0 };
const blockers = [
  { name: 'ropeFront', node: pier, min: [-1.05, 0.30, 0.52], max: [1.05, 0.72, 0.60] },
];

const drive = raniDriver(bento);
validatePerformance(timeline, ['Bento-V15-0']);
const contactLight = shoeShadows(scene, humans, { floorAt: () => 0.0 });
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
  oceanMat.uniforms.uTime.value = seconds;

  // Bento stands calmly facing OUT toward the ocean (+Z)
  bento.root.position.set(0.0, 0.0, 0.0);
  bento.root.rotation.y = 0;

  const base = standingPose(bento, frame, { fps, index: 0, seed: timeline.seed });
  const pose = applyMocapOverlay(base, idleClip, frame, fps, {
    weight: 0.42,
    fatigue: 0.36,
    speed: 0.55,
    loop: true,
  });
  pose.blink = blinkAt(seconds, 0);
  pose.yaw += 0.06 * Math.sin(seconds * 0.45);
  pose.pitch += 0.08 + 0.04 * Math.sin(seconds * 0.55); // gazing gently over horizon

  // Cigarette drag envelope (frames 165..245) — subtle realistic ember flare
  const drag = env(frame, 162, 198, 224, 258);
  emberMat.emissiveIntensity = 1.9 + 3.0 * Math.pow(drag, 1.4);
  emberLight.intensity = 0.032 + 0.13 * Math.pow(drag, 1.4);

  pose.arms = {
    L: { ...pose.arms.L, raise: -0.06, swing: 0.14, bend: 0.28, fingers: HAND_PRESETS.relaxed },
    R: { ...pose.arms.R, raise: 0.12 + 0.38 * drag, out: 0.10, swing: 0.24, bend: 0.42 + 0.42 * drag, turn: -0.55 - 0.35 * drag, fingers: [0.36, 0.08, 0.12, 0.56, 0.64] },
  };

  const cued = actingCue(pose, timeline.acting['Bento-V15-0'], frame, fps);
  issues.push(...solveBody(bento, drive, cued));
  bento.root.updateMatrixWorld(true);

  // Smoothly guide right hand & cigarette to mouth during the slow drag (palm clear of cheek!)
  if (drag > 0.01) {
    const handStart = bento.bones.handR.getWorldPosition(new T.Vector3());
    const mouthPos = bento.bones.head.localToWorld(new T.Vector3(0.085, 0.04, 0.245));
    const pole = bento.root.localToWorld(new T.Vector3(0.46, 0.92, 0.08));
    const target = handStart.clone().lerp(mouthPos, drag);
    issues.push(...reachWrist(bento, 'R', target, pole, 0.055));
    bento.root.updateMatrixWorld(true);
  }
  // Attach cigarette squarely between real Index & Middle fingers AFTER arm IK is solved!
  attachCigaretteBetweenFingers(drag);

  // Update continuous curling ember ribbon & FBM-eroded exhale plume (zero frame-order history!)
  const emberW = cigEmber.getWorldPosition(new T.Vector3());
  emberSmoke.update(emberW, seconds, {
    intensity: 0.88 + 0.22 * drag,
    wind: { x: 0.22 + 0.05 * Math.sin(seconds * 0.45), y: 0, z: 0.14 + 0.03 * Math.cos(seconds * 0.38) },
  });

  const mouthW = bento.bones.head.localToWorld(new T.Vector3(0.02, 0.055, 0.21));
  exhaleSmoke.update(mouthW, seconds, {
    intensity: 1.0,
    velocity: [-0.42, 0.12, 0.36],
    wind: [-0.14, 0.06, 0.10],
  });

  contactLight();

  // --- 3 Poetic, Music-Video-Ready Shots ---
  const tShot = (a, b) => T.MathUtils.clamp((frame - a) / Math.max(1, b - a), 0, 1);
  if (frame < 145) {
    // Shot 1: Wide poetic establishing from behind-left — Bento against vast moonlit ocean & pier!
    const u = tShot(0, 144);
    camera.position.set(-1.35 + u * 0.18, 1.18, -3.15 + u * 0.35);
    camera.fov = 44;
    camera.updateProjectionMatrix();
    camera.lookAt(0.05, 0.92, 1.2);
  } else if (frame < 275) {
    // Shot 2: Moody side-profile medium with full beanie headroom, glowing ember & drifting wisps!
    const u = tShot(145, 274);
    camera.position.set(1.98 - u * 0.16, 1.08, 0.14 + u * 0.12);
    camera.fov = 42;
    camera.updateProjectionMatrix();
    camera.lookAt(0.02, 0.90, 0.14);
  } else {
    // Shot 3: Slow push-in melancholic close-up from ocean side — moonlight rim, sad eyes, quiet stillness!
    const u = tShot(275, 419);
    const hp = bento.bones.head.getWorldPosition(new T.Vector3());
    camera.position.set(hp.x + 0.58 - u * 0.12, hp.y + 0.12, hp.z + 1.56 - u * 0.22);
    camera.fov = 35;
    camera.updateProjectionMatrix();
    camera.lookAt(hp.x, hp.y + 0.12, hp.z);
  }

  return { issues, shot: timeline.shots.find(s => frame >= s.start && frame < s.end) };
}

window.inspectFrame = (frame) => {
  const { issues, shot } = stageFrame(frame);
  const out = [...issues];
  out.push(...inspectMouth(bento), ...inspectNeckline(bento), ...inspectHands(bento));
  out.push(...checkLocomotion(humans, frame, shot, timeline.fps));
  out.push(...inspectComposition(camera, humans, posts));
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
