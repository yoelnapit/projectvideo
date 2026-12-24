import * as T from './lib/three.module.js';
import { GLTFLoader } from './lib/GLTFLoader.js';
import { dressCast, inspectNeckline } from './cast-design.js';
import { loadActor } from './glb-actor.js';
import { motionAudit, inspectMeshSet, inspectBlocking } from './stage-clearance.js';
import { inspectLocomotion, inspectComposition } from './locomotion-audit.js';
import { loadMocapClip, applyMocapOverlay } from './mocap-layer.js';
import { loadPbrMaterial, applyWorldScaleUv } from './pbr-materials.js';
import { seatContacts, inspectSeatedPose } from './seated-rig.js';
import { createSmokeRibbon } from './vfx-smoke.js';
import { createRain, createDustMotes, createLightShaft } from './vfx-atmosphere.js';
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
renderer.toneMappingExposure = 1.12;
document.body.appendChild(renderer.domElement);

const scene = new T.Scene();
scene.background = new T.Color('#1d2738');
scene.fog = new T.FogExp2('#1e293d', 0.048);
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

// Universal CC0 Poly Haven PBR photo-scan materials (no plastic flat boxes)
const [tileMat, asphaltMat, plasterMat, woodMat, metalMat] = await Promise.all([
  loadPbrMaterial('tile', { color: 0xa69d92, normalScale: 0.72, roughness: 0.72 }),
  loadPbrMaterial('asphalt', { color: 0x454d5b, normalScale: 0.85, roughness: 0.42 }),
  loadPbrMaterial('plaster', { color: 0x90887e, normalScale: 0.65 }),
  loadPbrMaterial('wood', { color: 0x6f553d, normalScale: 0.75 }),
  loadPbrMaterial('metal', { color: 0x565d68, metalness: 0.72, roughness: 0.36 }),
]);

// --- Night Rain Sky Dome (tagged userData.sky = true to bypass finish.js ink!) ---
const skyMesh = new T.Mesh(
  new T.SphereGeometry(65, 28, 20),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new T.Color('#0c1524') },
      uMid: { value: new T.Color('#1d2b44') },
      uHorizon: { value: new T.Color('#344662') },
    },
    vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uTop, uMid, uHorizon;
      varying vec3 vPos;
      void main(){
        float h = clamp(normalize(vPos).y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.25, h));
        col = mix(col, uTop, smoothstep(0.25, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
);
skyMesh.userData.sky = true;
scene.add(skyMesh);

// --- Covered Cafe Terrace & Rain-Slicked Street ---
const env = new T.Group();
scene.add(env);

// Terrace floor under awning (z: -2.4 .. 1.4)
const terrace = new T.Mesh(applyWorldScaleUv(new T.BoxGeometry(7.2, 0.12, 3.8), 1.4), tileMat);
terrace.position.set(0, -0.06, -0.5);
terrace.receiveShadow = true;
env.add(terrace);

// Wet street beyond curb (z: 1.4 .. 18.0)
const street = new T.Mesh(applyWorldScaleUv(new T.PlaneGeometry(24, 18), 2.4), asphaltMat);
street.rotation.x = -Math.PI / 2;
street.position.set(0, -0.008, 10.4);
street.receiveShadow = true;
env.add(street);

// Curb trim along terrace edge
const curb = new T.Mesh(applyWorldScaleUv(new T.BoxGeometry(7.2, 0.04, 0.14), 1.2), metalMat);
curb.position.set(0, 0.012, 1.38);
curb.receiveShadow = true;
env.add(curb);

// Back facade wall (warm muted plaster behind Bento)
const backWall = new T.Mesh(applyWorldScaleUv(new T.BoxGeometry(7.2, 3.6, 0.22), 2.2), plasterMat);
backWall.position.set(0, 1.8, -2.0);
backWall.receiveShadow = true;
env.add(backWall);

// Warm recessed cafe window glow behind-right (tells location story cleanly without distracting face)
const winFrame = new T.Mesh(applyWorldScaleUv(new T.BoxGeometry(2.15, 1.72, 0.08), 1.4), woodMat);
winFrame.position.set(1.25, 1.45, -1.87);
env.add(winFrame);
const winGlass = new T.Mesh(
  new T.PlaneGeometry(1.92, 1.48),
  new T.MeshBasicMaterial({ color: '#ffcb88', fog: false })
);
winGlass.position.set(1.25, 1.45, -1.82);
env.add(winGlass);
// Window muntin crossbars
const mV = new T.Mesh(new T.BoxGeometry(0.045, 1.50, 0.06), woodMat);
mV.position.set(1.25, 1.45, -1.81);
const mH = new T.Mesh(new T.BoxGeometry(1.94, 0.045, 0.06), woodMat);
mH.position.set(1.25, 1.48, -1.81);
env.add(mV, mH);

// Left structural pillar & overhead timber awning (creates warm refuge vs rain outside)
const pillar = new T.Mesh(applyWorldScaleUv(new T.BoxGeometry(0.18, 2.85, 0.18), 1.2), plasterMat);
pillar.position.set(-1.75, 1.425, 1.15);
pillar.castShadow = pillar.receiveShadow = true;
env.add(pillar);

const awning = new T.Mesh(applyWorldScaleUv(new T.BoxGeometry(7.2, 0.12, 3.65), 1.8), woodMat);
awning.position.set(0, 2.75, -0.35);
awning.rotation.x = 0.08;
awning.castShadow = awning.receiveShadow = true;
env.add(awning);

// --- Ground & Place ALL 4 Beveled Blender PBR Props via Exact World Bounding Boxes ---
function groundProp(obj, targetY = 0) {
  obj.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(obj);
  obj.position.y += targetY - box.min.y;
  obj.updateMatrixWorld(true);
  obj.traverse(o => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  return new T.Box3().setFromObject(obj);
}

const chair = chairG.scene;
chair.position.set(0, 0, -0.24);
chair.rotation.y = 0; // backrest sits cleanly behind Bento's torso
scene.add(chair);
const chairBox = groundProp(chair, 0);

const table = tableG.scene;
table.position.set(0.0, 0, 0.50);
scene.add(table);
const tableBox = groundProp(table, 0);

const mug = mugG.scene;
mug.position.set(0.21, 0, 0.44);
mug.rotation.y = -0.55;
scene.add(mug);
const mugBox = groundProp(mug, tableBox.max.y);

const lamp = lampG.scene;
lamp.scale.setScalar(1.48); // classic streetlamp glowing on wet street
lamp.position.set(1.55, 0, 2.05);
scene.add(lamp);
const lampBox = groundProp(lamp, -0.008);

// --- ALL 3 New Universal Zero-History GPU VFX Modules! ---
// 1) Continuous curling coffee steam ribbon from exact mug top
const steamPos = new T.Vector3(
  (mugBox.min.x + mugBox.max.x) / 2,
  mugBox.max.y - 0.004,
  (mugBox.min.z + mugBox.max.z) / 2
);
const coffeeSteam = createSmokeRibbon({
  segments: 48,
  height: 0.42,
  baseWidth: 0.012,
  endWidth: 0.068,
  curlAmp: 0.032,
  color: 0xf4eadc,
  tipTint: 0xffd7a4,
  tipStrength: 0.22,
  opacity: 0.44,
  flowSpeed: 0.65,
  wind: new T.Vector3(0.06, 0, 0.02),
  dualStrand: true,
  seed: 3.7,
});
scene.add(coffeeSteam.group);

// 2) Delicate anime-style rain falling beyond terrace overhang + ground ripples!
const rain = createRain({
  count: 340,
  area: [10, 5.4, 6.2],
  floorY: -0.004,
  speed: 8.2,
  streakLength: 0.54,
  streakWidth: 0.0018,
  wind: [0.42, 0, 0.16],
  color: 0xc2d6ee,
  opacity: 0.30,
  ripples: true,
  rippleCount: 52,
  rippleRadius: 0.16,
  seed: 7.2,
});
scene.add(rain.group);

// 3) Warm floating dust motes glowing underneath the cafe terrace awning
const dust = createDustMotes({
  count: 58,
  center: [0.25, 1.35, 0.15],
  radius: [1.8, 0.95, 1.35],
  size: 0.020,
  color: 0xffe4b8,
  opacity: 0.46,
  speed: 0.26,
  seed: 12.1,
});
scene.add(dust.mesh);

// 4) Soft golden volumetric light cone from streetlamp lantern
const lampShaft = createLightShaft({
  topRadius: 0.16,
  bottomRadius: 1.55,
  height: Math.max(2.0, lampBox.max.y - 0.18),
  color: 0xffcf8b,
  opacity: 0.16,
});
lampShaft.mesh.position.set(lamp.position.x, lampBox.max.y - 0.22, lamp.position.z);
scene.add(lampShaft.mesh);

// 5) Rain-rippled wet asphalt puddle reflecting night sky right in foreground of Shot 1
const puddle = createPuddle({
  radius: 1.35,
  y: -0.002,
  position: [0.35, -0.002, 2.75],
  baseColor: 0x162235,
  skyColor: 0x6c8bb5,
  opacity: 0.72,
  rainIntensity: 0.75,
  seed: 4.8,
});
scene.add(puddle.mesh);

// --- Moody Rainy-Dusk Lighting (preset + warm cafe key + streetlamp bounce) ---
const hemi = new T.HemisphereLight(0x6e85ad, 0x26211d, 0.95);
const key = new T.DirectionalLight(0xffd2a0, 2.0);
key.position.set(1.6, 3.4, 2.2);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.near = 0.4; key.shadow.camera.far = 14;
key.shadow.camera.left = -3.2; key.shadow.camera.right = 3.2;
key.shadow.camera.top = 3.0; key.shadow.camera.bottom = -1.2;
key.shadow.bias = -0.0007;
key.shadow.normalBias = 0.016;
const rim = new T.DirectionalLight(0x88b4ff, 1.35);
rim.position.set(-2.2, 2.3, 3.6);
const fill = new T.DirectionalLight(0x687da2, 0.65);
fill.position.set(1.6, 1.4, 2.4);
scene.add(hemi, key, rim, fill);

const look = { sat: 1.0, vig: 0.14, cinf: 0.0 };
applyTiredfolksPreset(timeline.lightPreset, { scene, renderer, hemi, key, rim, fill, look });

const cafeLampLight = new T.PointLight(0xffc985, 1.85, 4.6, 1.8);
cafeLampLight.position.set(0.55, 2.1, -0.35);
const streetLampLight = new T.PointLight(0xffc87d, 2.4, 7.5, 1.7);
streetLampLight.position.set(lamp.position.x, lampBox.max.y - 0.18, lamp.position.z);
scene.add(cafeLampLight, streetLampLight);

const blockers = [
  { name: 'tableTop', node: table, min: [-0.34, tableBox.max.y - 0.04, -0.34], max: [0.34, tableBox.max.y, 0.34] },
  { name: 'chairBack', node: chair, min: [-0.20, 0.60, -0.22], max: [0.20, 0.82, -0.17] },
  { name: 'pillar', node: pillar, min: [-0.09, -1.425, -0.09], max: [0.09, 1.425, 0.09] },
];

const drive = raniDriver(bento);
validatePerformance(timeline, ['Bento-V15-0']);
const contactLight = shoeShadows(scene, humans, { floorAt: () => 0.0 });
const inspectMotion = motionAudit();
const checkLocomotion = inspectLocomotion();
const chairContacts = seatContacts(chair, { seatHeight: 0.45, frontEdge: 0.20, hipWidth: 0.22, soleSpread: 0.26, floor: 0 });
const poles = [{ name: 'pillar', node: pillar, topY: 2.85 }, { name: 'lamp', node: lamp, topY: lampBox.max.y }];

// Compute exact seated drop once from Bento's native hip rest height so trousers meet cafe_chair top cleanly
const seatedDrop = Math.max(0.08, (bento.bones.hips.userData.restHeight ?? 0.56) - 0.485);

const smooth = (x, a, b) => {
  const t = T.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const envelope = (f, a, b, c, d) => smooth(f, a, b) * (1 - smooth(f, c, d));

function stageFrame(frame) {
  const issues = [];
  const fps = timeline.fps;
  const seconds = frame / fps;

  // Bento seated squarely on cafe_chair front edge facing +Z (back clear of chair backrest!)
  bento.root.position.set(0.0, 0.0, -0.06);
  bento.root.rotation.y = 0;

  const base = standingPose(bento, frame, { fps, index: 0, seed: timeline.seed });
  const pose = applyMocapOverlay(base, idleClip, frame, fps, {
    weight: 0.36,
    fatigue: 0.38,
    speed: 0.52,
    loop: true,
  });

  // Grounded seated posture using real IK foot targets forward of chair front edge
  pose.drop = seatedDrop;
  pose.feet = {
    L: { x: -0.115, z: 0.30, lift: 0, pitch: 0 },
    R: { x: 0.115, z: 0.32, lift: 0, pitch: 0 },
  };
  pose.blink = blinkAt(seconds, 0);
  pose.yaw += -0.08 + 0.14 * Math.sin(seconds * 0.42);
  pose.pitch += 0.10 + 0.04 * Math.cos(seconds * 0.36);

  // Subtle right-hand reach toward the warm mug in Shot 2 (frames 138..246)
  const reachW = envelope(frame, 138, 174, 212, 246);
  pose.arms = {
    L: { ...pose.arms.L, raise: 0.02, out: -0.04, swing: 0.34, bend: 0.78, fingers: HAND_PRESETS.relaxed },
    R: {
      ...pose.arms.R,
      raise: 0.04 + 0.22 * reachW,
      out: -0.04 + 0.14 * reachW,
      swing: 0.36 + 0.10 * reachW,
      bend: 0.78 - 0.16 * reachW,
      fingers: reachW > 0.3 ? HAND_PRESETS.holdCup : HAND_PRESETS.relaxed,
    },
  };

  const cued = actingCue(pose, timeline.acting['Bento-V15-0'], frame, fps);
  issues.push(...solveBody(bento, drive, cued));
  bento.root.updateMatrixWorld(true);

  if (reachW > 0.01) {
    const startW = bento.bones.handR.getWorldPosition(new T.Vector3());
    const mugRestTarget = new T.Vector3(mug.position.x + 0.06, tableBox.max.y + 0.098, mug.position.z - 0.06);
    const pole = bento.root.localToWorld(new T.Vector3(0.46, 0.94, 0.14));
    const goal = startW.clone().lerp(mugRestTarget, reachW * 0.86);
    // Arc clearly UP over the beveled tabletop edge on both lift and return so palmR never grazes tableTop!
    const arcLift = Math.sin(Math.min(1, reachW) * Math.PI) * 0.085;
    goal.y = Math.max(goal.y + arcLift, tableBox.max.y + 0.082 * Math.min(1, reachW * 1.65));
    issues.push(...reachWrist(bento, 'R', goal, pole, 0.090));
    bento.root.updateMatrixWorld(true);
  }

  // Update ALL 3 zero-history GPU VFX modules deterministically
  coffeeSteam.update(steamPos, seconds, { intensity: 1.0 });
  rain.update(seconds, { intensity: 1.0, center: [0, 0, 4.4] });
  dust.update(seconds, { intensity: 0.95 });
  puddle.update(seconds, { rainIntensity: 0.78 });
  lampShaft.setIntensity(0.95 + 0.05 * Math.sin(seconds * 1.4));

  contactLight();

  // --- 3 Melancholic 1080x1920 Music-Video Shots (mug steam kept cleanly off Bento's eyes!) ---
  const tShot = (a, b) => T.MathUtils.clamp((frame - a) / Math.max(1, b - a), 0, 1);
  if (frame < 120) {
    // Shot 1: Wide street-side establishing from -X across rain puddle (mug steam clear of eyes!)
    const u = tShot(0, 119);
    camera.position.set(-0.92 + u * 0.16, 1.12, 4.30 - u * 0.36);
    camera.fov = 46;
    camera.updateProjectionMatrix();
    camera.lookAt(0.08, 0.88, 0.15);
  } else if (frame < 250) {
    // Shot 2: Moody side-profile medium with steaming coffee mug & rain behind
    const u = tShot(120, 249);
    camera.position.set(1.88 - u * 0.12, 1.06, 0.56 + u * 0.08);
    camera.fov = 42;
    camera.updateProjectionMatrix();
    camera.lookAt(0.02, 0.82, 0.20);
  } else {
    // Shot 3: Intimate slow push-in close-up from -X side so mug steam frames beside cheek, never over eye!
    const u = tShot(250, 359);
    const hp = bento.bones.head.getWorldPosition(new T.Vector3());
    camera.position.set(hp.x - 0.58 + u * 0.10, hp.y + 0.14, hp.z + 1.50 - u * 0.20);
    camera.fov = 36;
    camera.updateProjectionMatrix();
    camera.lookAt(hp.x + 0.04, hp.y + 0.11, hp.z);
  }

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
