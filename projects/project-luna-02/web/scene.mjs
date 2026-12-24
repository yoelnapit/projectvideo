import * as T from './lib/three.module.js';
import { dressCast, inspectNeckline } from './cast-design.js';
import { loadActor } from './glb-actor.js';
import { motionAudit, inspectMeshSet, inspectBlocking } from './stage-clearance.js';
import { standingPose, inspectHands, raniDriver, naturalWalkPose, walkProfile, reachWrist } from './rani-motion.js';
import { shoeShadows } from './contact-shadow.js';
import { createFinish } from './finish.js';
import { loadTextiles } from './textile-maps.js';
import { storybookLight, animeOutline } from './anime-look.js';
import { buildWorkshop } from './luna-workshop.mjs';

const width = Number(new URLSearchParams(location.search).get('w')) || 1080;
const height = Math.round(width * 16 / 9);
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(width, height, false);
document.body.appendChild(renderer.domElement);

const scene = new T.Scene();
const camera = new T.PerspectiveCamera(36, width / height, 0.06, 80);

// Load Raka with home wardrobe + LATEST 1024x1024 seamless textile maps!
const actor0 = await loadActor(scene, './Raka.glb');
const cast = [{ name: 'Raka-0', actor: actor0, human: true }];
const timeline = await (await fetch('./timeline.json')).json();
dressCast(cast, { original: false, wardrobe: timeline.wardrobe });

const w = buildWorkshop(scene);
const rig = storybookLight(scene, renderer, { mood: 'golden', span: 3.4, mapSize: 2048 });
const { look, finish } = rig;
// Soft, crisp, film-grade settings (no heavy outlines, no mushy blur!)
rig.key.position.set(-1.8, 3.8, -3.2);
rig.key.target.position.set(0, 0.8, 0.6);
rig.key.shadow.bias = -0.00018;
rig.key.shadow.normalBias = 0.009;
look.inkStrength = 0.088;
look.creaseStrength = 0.085;
look.cinf = 0.35;
look.film = 0.145;
look.vig = 0.105;
look.halation = 0.10;

await loadTextiles(cast, renderer);
finish(actor0.root, { bands: 4 });
animeOutline(actor0.root, { thickness: 0.00085, color: look.ink });

const post = createFinish(renderer, width, height);
const feetShade = shoeShadows(scene, cast);
const drive = raniDriver(actor0);
const specs = walkProfile(actor0);
const root = actor0.root;
const V = T.Vector3;
const { sin, cos, PI } = Math;
const S = (t, a, b) => T.MathUtils.smootherstep(t, a, b);
const mix = T.MathUtils.lerp;
const pulse = (t, a, b, c, d) => S(t, a, b) * (1 - S(t, c, d));

// Ambient floating warm dust motes inside the garage (no hard-edged cone beam!)

// Clean starry night title card ("PROJECT LUNA / DAY 02")
const titleScene = new T.Scene();
const titleCam = new T.OrthographicCamera(-0.5, 0.5, 8 / 9, -8 / 9, 0.01, 10);
titleCam.position.z = 2;
titleScene.background = new T.Color(0x050b1f);
const tcCanvas = document.createElement('canvas');
tcCanvas.width = 1080; tcCanvas.height = 1920;
const tc = tcCanvas.getContext('2d');
const bg = tc.createRadialGradient(540, 820, 30, 540, 920, 1080);
bg.addColorStop(0, '#192b4c'); bg.addColorStop(1, '#040814');
tc.fillStyle = bg; tc.fillRect(0, 0, 1080, 1920);
let sSeed = 9182;
const sRand = () => ((sSeed = (Math.imul(sSeed, 1664525) + 1013904223) >>> 0) / 4294967296);
for (let i = 0; i < 360; i++) {
  tc.fillStyle = `rgba(255,238,195,${0.25 + sRand() * 0.7})`;
  tc.beginPath(); tc.arc(sRand() * 1080, sRand() * 1920, 0.7 + sRand() * 2.0, 0, PI * 2); tc.fill();
}
tc.fillStyle = '#ffe39e'; tc.beginPath(); tc.arc(540, 748, 66, 0, PI * 2); tc.fill();
tc.fillStyle = '#172947'; tc.beginPath(); tc.arc(566, 728, 62, 0, PI * 2); tc.fill();
tc.textAlign = 'center';
tc.fillStyle = '#fff0c6'; tc.font = '76px Georgia'; tc.fillText('PROJECT LUNA', 540, 976);
tc.font = '32px Georgia'; tc.fillText('D A Y   0 2', 540, 1068);
tc.fillRect(268, 1056, 120, 1.5); tc.fillRect(692, 1056, 120, 1.5);
const titleTex = new T.CanvasTexture(tcCanvas);
titleTex.colorSpace = T.SRGBColorSpace;
const titleMat = new T.MeshBasicMaterial({ map: titleTex, transparent: true, opacity: 1 });
const titleCard = new T.Mesh(new T.PlaneGeometry(1, 16 / 9), titleMat);
titleCard.userData.nd = true;
titleScene.add(titleCard);
const sparkGeo = new T.SphereGeometry(1, 8, 6);
const sparkMat = new T.MeshBasicMaterial({ color: '#ffe5a3' });
const titleSparks = Array.from({ length: 44 }, (_, j) => {
  const m = new T.Mesh(sparkGeo, sparkMat);
  m.position.set(sRand() * 0.9 - 0.45, (sRand() > 0.5 ? 1 : -1) * (0.28 + 0.52 * sRand()), 0.08 + sRand() * 0.72);
  m.scale.setScalar(0.002 + sRand() * 0.0025);
  m.userData.phase = j * 0.73;
  titleScene.add(m);
  return m;
});

const blinkTimes = [1.8, 4.9, 7.6, 10.4, 13.8, 17.5, 21.0, 24.5, 28.1, 32.3, 36.2, 40.5, 44.8, 48.2, 52.0, 56.4, 60.2, 63.8, 67.6, 71.2, 74.9, 78.6, 82.2];

function stageFrame(frame) {
  const issues = [];
  const t = frame / 30;
  const shot = timeline.shots.find(q => frame >= q.start && frame < q.end) ?? timeline.shots.at(-1);
  const id = shot.id;
  const u = (frame - shot.start) / Math.max(1, shot.end - shot.start);
  const e = S(u, 0, 1);
  const E = (a, b) => S(t, a, b);

  // --- Smooth 4-Act Day -> Sunset -> Starry Night Atmosphere ---
  const toDusk = E(40, 61);
  const toNight = E(60, 74);
  w.skyMorning.visible = toNight < 0.99;
  w.skyDusk.visible = toDusk > 0.01 && toNight < 0.99;
  w.skyDusk.material.opacity = toDusk;
  w.skyDusk.material.transparent = true;
  w.skyNight.visible = toNight > 0.01;
  w.skyNight.material.opacity = toNight;
  w.skyNight.material.transparent = true;
  w.vistaDay.visible = t < 66;
  w.vistaNight.visible = t >= 66;
  w.moon.visible = t >= 66;

  scene.background = new T.Color('#8ec2dc').lerp(new T.Color('#c8866c'), toDusk).lerp(new T.Color('#131f3f'), toNight);
  rig.key.color.set('#ffe7c2').lerp(new T.Color('#ffb578'), toDusk).lerp(new T.Color('#8fb2f0'), toNight);
  rig.key.intensity = mix(mix(2.25, 1.85, toDusk), 1.05, toNight);
  rig.fill.intensity = mix(mix(1.18, 0.95, toDusk), 0.72, toNight);
  rig.rim.color.set('#fff1d4').lerp(new T.Color('#b6d4ff'), toNight);
  rig.rim.intensity = mix(0.45, 0.85, toNight);
  w.workLight.intensity = 3.2 * E(58.5, 62.0);

  // Floating sunlit dust motes
  w.motes.forEach((m, i) => {
    m.visible = toNight < 0.85 || i % 2 === 0;
    m.position.y = m.userData.baseY + 0.14 * sin(t * 0.45 + i * 2.1);
  });

  // --- Animated Props & Continuity State ---
  w.door.position.y = 2.86 * E(2.6, 5.2);
  w.clutter.forEach((obj, i) => { obj.visible = t < 38.0 + (i % 3) * 1.8; });
  w.piles.forEach((obj, i) => { obj.visible = t < (i % 2 === 0 ? 37.5 : 42.2) + (2 - (Math.floor(i / 2) % 3)) * 0.9; });
  w.junkProps.forEach((obj, i) => { obj.visible = t < 41.0 + (i % 2) * 1.4; });

  w.island.visible = ['boxes', 'fan', 'wire'].includes(id);
  w.smallBox.visible = id === 'boxes';
  w.fan.visible = id === 'fan';
  w.cable.visible = id === 'wire';
  w.bigBox.visible = id === 'carry';

  w.broom.visible = t >= 29.8 && t < 46.2;
  w.dustpan.visible = t >= 42.0 && t < 46.2;
  const sweep = sin((t - 34.0) * 4.2);
  const swActive = E(33.8, 35.0) * (1 - E(42.5, 43.2));
  w.broom.position.set(0.36 - 0.18 * E(31.0, 33.0) + swActive * 0.12 * sweep, 0, -0.78);
  w.broom.rotation.z = 0.12 + 0.12 * sweep * swActive;
  w.broom.rotation.x = -0.09 * swActive;
  w.dustpan.position.y = 0.36 * E(43.8, 45.2);
  w.dustpan.rotation.z = -0.58 * E(44.2, 45.3);
  w.dust.forEach((d, i) => {
    d.visible = t < 44.5;
    d.position.x = mix(0.08 + 0.42 * sin(i * 3.7), 0.56, E(41.5, 44.0));
    d.position.z = mix(-0.88 + 0.14 * cos(i * 2.1), -0.72, E(41.5, 44.0));
  });

  // Workbench reveals clean behind cleared boxes, wobbles, then gets leveled by yellow shim!
  w.work.visible = t >= 45.0;
  w.work.position.z = 1.62 - 0.30 * E(48.8, 51.4);
  const wobbleWave = id === 'wobble' ? 0.032 * sin((t - 52.0) * 9.5) * pulse(t, 52.0, 52.5, 55.2, 55.8) : 0;
  w.work.rotation.z = wobbleWave;
  w.shim.visible = t >= 55.6;
  w.shim.position.set(0.24 - 0.42 * E(56.0, 58.1), 0.0235, 1.58);

  // Notebook, supplies & cardboard rocket model assembly
  w.book.visible = t >= 63.4;
  w.bookLid.visible = t < 65.0;
  w.bookLid.rotation.z = 2.95 * E(64.0, 64.9);
  w.supplies.visible = t >= 63.4;
  w.sheet.visible = t >= 66.5 && t < 68.0;
  w.rocket.visible = t >= 67.6;
  w.tube.scale.y = 0.22 + 0.78 * E(67.6, 69.0);
  w.tube.position.y = 0.118 * w.tube.scale.y;
  w.nose.visible = t >= 69.5;
  w.nose.position.y = 0.295 + 0.12 * (1 - E(69.5, 70.4));
  w.fins.forEach((f, j) => {
    const startT = 68.5 + j * 0.28;
    f.visible = t >= startT;
    f.position.x = 0.10 * (1 - E(startT, startT + 0.45));
  });
  w.trim.visible = t >= 70.3;

  // --- Character Blocking, Camera Framing & Expressive Acting ---
  let x = 0, z = -1.35, turn = 0;
  let pitch = 0.06, yaw = 0.06 * sin(t * 1.4), roll = 0.015 * sin(t * 2.1), tilt = 0.03;
  let smile = 0.08, emotion = 'neutral', walk = null, drop = 0;
  let cam = [0.6, 1.4, 1.6], aim = [0, 1.1, -1.0], fov = 38;
  const hands = {};
  const view = (p, q, f = 38) => { cam = p; aim = q; fov = f; };
  const grip = (k, a, str = 0.65, weight = 1) => { hands[k] = { a, str, weight }; };
  const pair = (cx, y, cz, r = 0.20, wgt = 1) => { grip('L', [cx - r, y, cz], 0.62, wgt); grip('R', [cx + r, y, cz], 0.62, wgt); };

  if (id === 'ambition') {
    // Crisp golden morning exterior shot: 3/4 front-profile view of Raka's determined smile beside the closed garage door!
    x = -0.22; z = -3.02; turn = 0.58; smile = 0.68; pitch = -0.06 + 0.08 * e;
    view([1.18 - 0.12 * e, 1.24, -2.62], [-0.18, 1.18, -2.98], 42);
  } else if (id === 'shutter') {
    // Dynamic 3/4 low-to-mid tracking behind/beside Raka pushing the garage door open!
    z = -2.78; turn = 0.15; pitch = -0.06; smile = 0.48 * (1 - e * 0.5);
    grip('R', [0.36, 1.06 + 0.24 * e, -2.30], 0.52, 1 - E(4.6, 5.2));
    view([1.28, 1.12 + 0.12 * e, -4.15], [0, 1.12, -2.42], 44);
  } else if (id === 'chaos') {
    // Sweeping wide interior reveal showing ALL the garage clutter + morning light shaft!
    z = -2.92;
    view([-0.42 + 0.34 * e, 1.56, -2.10], [0.18, 0.72, 0.72], 56);
  } else if (id === 'stunned') {
    // Crisp expressive reaction close-up with generous headroom
    z = -2.72; smile = 0.35 * (1 - E(8.9, 9.8)); emotion = t > 9.6 ? 'worried' : 'neutral';
    pitch = 0.04; roll = -0.08 * e;
    view([0.52 - 0.18 * e, 1.38, -1.52], [0, 1.26, -2.72], 36);
  } else if (id === 'boxes') {
    // Distinct HIGH-RIGHT 3/4 angle inspecting cardboard box
    x = -0.54; z = -1.52; tilt = 0.12; pitch = 0.16; emotion = 'focused';
    const lift = S(u, 0.10, 0.45) * (1 - S(u, 0.72, 1));
    w.smallBox.position.set(0, 0.79 + lift * 0.19, -0.02);
    w.smallBox.rotation.y = 0.25 * lift * sin(u * 4.5);
    pair(x, 0.82 + lift * 0.19, -1.06, 0.17);
    view([0.48 - 0.16 * e, 1.56, 0.18], [x + 0.04, 1.06, -1.24], 39);
  } else if (id === 'fan') {
    // Distinct LOW-LEFT 3/4 angle inspecting broken vintage fan!
    x = -0.54; z = -1.52; tilt = 0.10; pitch = 0.12; emotion = 'worried';
    const lift = S(u, 0.08, 0.44) * (1 - S(u, 0.74, 1));
    w.fan.position.set(0, 0.89 + lift * 0.20, -0.04);
    w.fan.rotation.z = 0.18 * sin(u * 5.0) * lift;
    pair(x, 0.90 + lift * 0.20, -1.08, 0.21);
    view([-1.32 + 0.18 * e, 1.16, -0.02], [x + 0.02, 1.06, -1.20], 39);
  } else if (id === 'wire') {
    // Distinct TIGHT FRONT-3/4 angle holding tangled cable up puzzled!
    x = -0.54; z = -1.52; tilt = 0.06; pitch = 0.08; emotion = 'surprised'; roll = 0.09 * sin(u * PI);
    const lift = S(u, 0.10, 0.48);
    w.cable.position.set(0, 0.84 + lift * 0.22, -0.04);
    pair(x, 0.88 + lift * 0.22, -1.08, 0.16);
    view([-0.08 + 0.22 * e, 1.32, 0.08], [x, 1.12, -1.32], 36);
  } else if (id === 'carry') {
    // Smooth natural walk cycle carrying box OUT toward the sunlit driveway!
    z = -1.05; turn = PI;
    walk = naturalWalkPose({ f: frame, startFrame: shot.start, endFrame: shot.end, steps: 7, stepLen: 0.40, zStart: 0, ...specs, mood: 'calm' });
    w.bigBox.position.set(0, 0.90 + 0.018 * sin(t * 7.5), z - walk.travel - 0.36);
    pair(0, w.bigBox.position.y + 0.02, w.bigBox.position.z + 0.08, -0.24);
    view([1.15, 1.48, -3.55 - 0.85 * e], [0, 1.02, z - walk.travel], 44);
  } else if (id === 'resolve') {
    // Determined calm reaction close-up deciding to clean up
    x = 0.0; z = -1.25; emotion = 'focused'; smile = 0.28 * e; pitch = 0.03;
    view([-0.68 + 0.16 * e, 1.36, -0.18], [0.02, 1.24, -1.25], 35);
  } else if (id === 'broom_pick') {
    // Clean 3/4 side view gripping the pine broom handle directly in local space
    x = 0.08; z = -1.24; emotion = 'neutral'; tilt = 0.02; pitch = 0.04;
    w.broom.updateMatrixWorld(true);
    const topG = w.broom.localToWorld(new V(0, 0.90, 0));
    const lowG = w.broom.localToWorld(new V(0, 0.68, 0));
    const wt = E(30.4, 31.8);
    grip('R', [topG.x, topG.y, topG.z], 0.85, wt * 0.85);
    grip('L', [lowG.x, lowG.y, lowG.z], 0.85, wt * E(31.2, 32.5) * 0.85);
    view([1.02, 1.28, -0.02], [0.18, 1.04, -1.02], 40);
  } else if (id === 'sweep_wide') {
    // Wide open 3/4 sweep shot: Raka's face AND both hands gripping the tilted broom stay crystal clear!
    x = 0.06; z = -1.26; emotion = 'neutral'; tilt = 0.04; pitch = -0.02; roll = 0.012 * sweep;
    w.broom.updateMatrixWorld(true);
    const topG = w.broom.localToWorld(new V(0, 0.98, 0));
    const lowG = w.broom.localToWorld(new V(0, 0.72, 0));
    grip('R', [topG.x, topG.y, topG.z], 0.90, 0.95);
    grip('L', [lowG.x, lowG.y, lowG.z], 0.90, 0.95);
    view([1.08 - 0.16 * e, 1.28, 0.72], [0.16, 0.78, -0.96], 46);
  } else if (id === 'sweep_low') {
    // Crisp low ground-level shot watching layered golden bristles sweep dust flecks!
    x = 0.06; z = -1.26; emotion = 'neutral'; tilt = 0.04; pitch = -0.02;
    w.broom.updateMatrixWorld(true);
    const topG = w.broom.localToWorld(new V(0, 0.98, 0));
    const lowG = w.broom.localToWorld(new V(0, 0.72, 0));
    grip('R', [topG.x, topG.y, topG.z], 0.90, 0.95);
    grip('L', [lowG.x, lowG.y, lowG.z], 0.90, 0.95);
    view([0.78, 0.34, -0.10], [0.22 + 0.14 * sweep, 0.16, -0.82], 42);
  } else if (id === 'dustpan') {
    // Neat side angle lifting dustpan cleanly
    x = 0.04; z = -1.22; emotion = 'focused';
    view([1.18, 0.74, -0.10], [0.46, 0.32 + w.dustpan.position.y * 0.5, -0.76], 40);
  } else if (id === 'floor_clear') {
    // Satisfied wide reveal of the spotless cleared concrete floor + sunlit garage!
    x = -0.68; z = -0.85; turn = 0.65; smile = 0.62; pitch = 0.02;
    view([0.46, 1.48, -2.55], [-0.12, 0.86, 0.85], 50);
  } else if (id === 'find_table') {
    // Golden-hour reveal of the oak workbench waiting behind cleared space
    x = -0.84; z = w.work.position.z - 0.62; emotion = 'surprised'; smile = 0.42 * e;
    view([0.52, 1.46, 3.12], [-0.82, 0.96, 1.38], 44);
  } else if (id === 'wobble') {
    // Close 3/4 view pressing down on the wobbly oak workbench with generous headroom!
    x = -0.84; z = 0.70; tilt = 0.14 + 0.028 * sin(t * 9.5); pitch = 0.18; emotion = 'worried';
    pair(x, 0.84, 1.00, 0.28);
    view([0.24, 1.32, 2.52], [x, 1.08, 1.18], 45);
  } else if (id === 'shim_slide') {
    // Low grounded shot echoing wobbly-table-v5: yellow wooden shim sliding under the short leg!
    x = 0.38; z = 1.28; turn = -PI / 2; drop = 0.38; tilt = 0.68; pitch = 0.12;
    grip('R', [w.shim.position.x + 0.10, 0.08, 1.58], 0.45);
    view([0.32, 0.24, 2.52], [-0.18, 0.14, 1.58], 38);
  } else if (id === 'level') {
    // Rock-solid test press + bright proud grin!
    x = -0.84; z = 0.70; tilt = 0.10; smile = 0.78 * e; emotion = 'neutral'; pitch = 0.05;
    pair(x, 0.83, 1.00, 0.28);
    view([0.12, 1.28, 2.26], [x, 1.18, 1.02], 38);
  } else if (id === 'shoe_lesson') {
    // Clean nod back to Episode 01's leaning shoe rack & red shoe!
    x = -0.84; z = 0.70; smile = 0.65;
    view([0.28, 0.68, 1.98], [0.62, 0.34, 0.22], 44);
  } else if (id === 'notebook') {
    // Crisp angled overhead insert showcasing the ENTIRE high-res PROJECT LUNA blueprint!
    x = -0.84; z = 0.70; pitch = 0.20;
    grip('L', [-1.14, 0.86, 1.14], 0.35);
    view([-1.20 + 0.06 * e, 1.88, 1.62], [-1.16, 0.82, 1.32], 46);
  } else if (id === 'build_model') {
    // Dynamic 3/4 workbench montage under warm pendant light as rocket model comes together!
    x = -0.84; z = 0.70; tilt = 0.03; pitch = 0.02; emotion = 'neutral';
    grip('R', [-0.52, 0.90 + 0.04 * sin(u * PI * 3), 1.18], 0.52);
    grip('L', [-0.82, 0.88, 1.14], 0.40);
    view([-0.04 - 0.14 * e, 1.32, 2.08], [-0.72, 0.96, 1.32], 40);
  } else if (id === 'pride') {
    // Warm golden lamp reaction smiling down at the finished cardboard rocket!
    x = -0.84; z = 0.70; smile = 0.85; emotion = 'neutral'; pitch = 0.08; yaw = 0.16;
    view([0.04, 1.28, 1.94], [-0.78, 1.24, 0.80], 35);
  } else if (id === 'rocket_hero') {
    // STUNNING low-angle hero shot of the cardboard rocket with NO head obstructing it!
    x = -1.42; z = 0.76; turn = 0.45; smile = 0.72;
    view([-0.92 + 0.12 * e, 0.96, 2.08], [-0.65, 0.96, 1.32], 32);
  } else if (id === 'ant_size') {
    // Warm humorous pullback comparing Raka beside the tiny cardboard rocket!
    x = -0.96; z = 0.70; smile = 0.76; pitch = 0.12; yaw = 0.18;
    view([0.28 + 0.12 * e, 1.44, 2.74], [-0.76, 1.04, 1.12], 42);
  } else if (id === 'moon_look') {
    // UNOBSTRUCTED Ghibli payoff: Raka smiling UP on the right, BIG FULL MOON glowing clean on the left!
    x = 0.34; z = -1.78; turn = 2.52; pitch = -0.22; yaw = -0.18; smile = 0.65;
    view([-0.34, 1.26, -0.32], [0.10, 1.56, -5.8], 49);
  }

  root.position.set(x, 0, z);
  root.rotation.y = turn;
  root.visible = id !== 'title';

  const pose = walk ?? standingPose(actor0, frame, { seed: 4202 });
  if (drop) {
    pose.drop = drop;
    pose.feet = { L: { z: -0.20, lift: 0 }, R: { z: -0.14, lift: 0 } };
  }
  for (const [k, h] of Object.entries(hands)) {
    pose.arms[k].grip = h.str * h.weight;
  }
  const blink = Math.max(0, ...blinkTimes.map(v => 1 - Math.abs(t - v) * 9));
  issues.push(...drive({
    ...pose, frame,
    pitch: Math.min(0.24, Math.max(-0.26, pitch)) + 0.010 * sin(t * 3.5),
    tilt, yaw, roll, emotion, smile, blink,
    gaze: [0.10 * sin(t * 1.8), -pitch * 0.5],
  }));

  root.updateMatrixWorld(true);
  for (const [k, h] of Object.entries(hands)) {
    const bone = actor0.bones['hand' + k];
    const p = bone.getWorldPosition(new V()).lerp(new V(...h.a), h.weight);
    const pole = root.localToWorld(new V(k === 'L' ? -0.66 : 0.66, 0.72, -0.14));
    reachWrist(actor0, k, p, pole);
  }

  scene.updateMatrixWorld(true);
  feetShade();

  camera.position.set(...cam);
  camera.position.x += 0.024 * sin(PI * u);
  camera.fov = fov;
  camera.lookAt(...aim);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  look.focus = camera.position.distanceTo(new V(...aim));

  return { issues, blockers: [], contacts: [], extra: [], labels: [], faces: [] };
}

window.samplePlants = () => cast.flatMap(({ name, actor }) =>
  Object.entries(actor.plants || {}).map(([side, { lift }]) => ({
    name, side, lift,
    point: actor.bones['foot' + side].getWorldPosition(new T.Vector3()).toArray(),
    distance: camera.position.distanceTo(actor.root.getWorldPosition(new T.Vector3())),
  }))
);

const inspectMotion = motionAudit();
window.inspectFrame = frame => {
  const { issues, blockers, contacts, extra } = stageFrame(frame);
  issues.push(...[...inspectNeckline(actor0), ...inspectHands(actor0, actor0.palmTargets)].map(s => 'Raka-0 ' + s));
  return [...issues, ...inspectMotion(cast, blockers, frame, timeline.shots.find(s => frame >= s.start && frame < s.end), timeline.fps), ...inspectMeshSet(cast, blockers), ...inspectBlocking({ humans: cast, blockers, contacts, extra })];
};

window.renderFrame = f => {
  stageFrame(f);
  if (f >= 2512) {
    const fade = S(f, 2512, 2528) * (1 - S(f, 2572, 2586));
    titleMat.opacity = fade;
    titleCard.scale.setScalar(1 + 0.0004 * (f - 2512));
    titleSparks.forEach(sp => sp.scale.setScalar((0.0022 + 0.0014 * sin(sp.userData.phase + f * 0.08)) * fade));
    post.render(titleScene, titleCam, { ...look, focus: 2, cinf: 0, inkStrength: 0, creaseStrength: 0 });
  } else {
    post.render(scene, camera, { ...look, exposure: (look.exposure ?? 1) * (1 - S(f, 2504, 2512)) });
  }
};
window.ready = true;
