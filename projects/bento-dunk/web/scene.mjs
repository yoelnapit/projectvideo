import * as T from './lib/three.module.js';
import { loadActor } from './glb-actor.js';
import { raniDriver, reachWrist, inspectHands, standingPose } from './rani-motion.js';
import { stageLanes, solveBody } from './body-control.js';
import { performanceTrack, secondary, atmosphere } from './performance-layer.js';
import { artDirection } from './art-direction.js';
import { storybookLight } from './anime-look.js';
import { paintedVista } from './ghibli-env.js';
import { createFinish } from './finish.js';
import { createContactShadows } from './contact-shadow.js';
import { inspectBlocking, inspectMeshSet, motionAudit } from './stage-clearance.js';
import { dressCast, inspectNeckline } from './cast-design.js';
import { validatePerformance } from './gesture.js';
import { createHand } from './bento-hand-local.mjs';
import { createSet } from './wobbly-room.mjs';

const TL = await (await fetch('timeline.json')).json();
const W = +(new URLSearchParams(location.search).get('w') || 1080);
const H = Math.round(W * 16 / 9);
const M = T.MathUtils;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const s = (f, a, b) => M.smootherstep(f, a, b);
const L = M.lerp;
const G = (t, m, w) => Math.exp(-(((t - m) / w) ** 2));
const pulse = (f, a, b, c, d) => s(f, a, b) * (1 - s(f, c, d));

const sc = new T.Scene();
const ren = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
ren.setSize(W, H, false);
document.body.appendChild(ren.domElement);

const cam = new T.PerspectiveCamera(36, W / H, 0.018, 26);
const post = createFinish(ren, W, H);

// Soft storybook lighting tuned cleanly to match the wobbly-table-v5 look
const rig = storybookLight(sc, ren, { mood: 'golden', span: 2.73, mapSize: 2048 });
rig.key.position.set(-2.15, 3.02, 1.32);
rig.key.target.position.set(0, 0.72, 0.25);
rig.key.color.set('#ffe6c4');
rig.key.intensity = 2.18;
rig.key.shadow.bias = -0.00016;
rig.key.shadow.normalBias = 0.008;
rig.fill.color.set('#e6f0ff');
rig.fill.groundColor.set('#a88976');
rig.fill.intensity = 1.15;
rig.rim.color.set('#fff0cf');
rig.rim.intensity = 0.42;
rig.bounce.intensity = 0.30;
rig.look.inkStrength = 0.080;
rig.look.creaseStrength = 0.080;
rig.look.cinf = 0;
rig.look.film = 0.135;
rig.look.vig = 0.105;
sc.background = new T.Color('#d4cab6');

const set = createSet(T, sc, rig, cam, W);
const { g, bx, cy, ell, M: mat, add } = set.tool;
const vista = paintedVista({ mood: 'golden', seed: 4281, width: 1.71, height: 1.15 });
vista.position.copy(set.windows.center).add(V(0, -0.58, 0.04));
sc.add(vista);

const skyCarrier = { skyDome: { material: new T.MeshBasicMaterial({ color: '#c4d9ec' }) } };
const grade = artDirection(sc, skyCarrier, rig, TL);

// Load Bento-V7 with canonical SoftPeach hand-island masking & articulated gloves
const B = await loadActor(sc, './Bento-V7.glb');
const b = B.bones;
const person = {
  actor: B,
  name: 'Bento-V7-0',
  radii: { neck: 0.046, head: 0.090, torso: 0.061, upperArm: 0.040, forearm: 0.024, palm: 0.017 },
};
const cast = [person];
validatePerformance(TL, [person.name]);
dressCast(cast, { original: true });

const legacy = B.meshes.find(z => z.material?.name === 'SoftPeach');
const skin = legacy.geometry;
const skinP = skin.attributes.position;
const oldSkinIndex = skin.index.array;
const keptSkin = [];
const legacyHandCutY = 0.87;
for (let i = 0; i < oldSkinIndex.length; i += 3) {
  const tri = [oldSkinIndex[i], oldSkinIndex[i + 1], oldSkinIndex[i + 2]];
  const glove = tri.map(j => skinP.getY(j) < legacyHandCutY);
  if (glove[0] !== glove[1] || glove[1] !== glove[2]) throw Error('Hand boundary intersects a canonical skin island');
  if (!glove[0]) keptSkin.push(...tri);
}
skin.setIndex(keptSkin);
skin.userData.surfaceVertices = Uint32Array.from(new Set(keptSkin));
rig.finish(B.root, { bands: 5 });

const act = raniDriver(B);
const track = performanceTrack(person, TL, null, 0);
const clothMotion = secondary(B);
const weather = atmosphere(sc, TL, cast);
const jp = k => b[k].getWorldPosition(V());
const sid = { left: 'R', right: 'L' };
const hands = Object.fromEntries(Object.entries(sid).map(([k, v]) => [k, createHand(B, v, legacy.material)]));

const mainSolids = [];
const nearSeat = [];
function keep(node, name, list = mainSolids) {
  node.geometry.computeBoundingBox();
  const bb = node.geometry.boundingBox;
  list.push({ node, min: bb.min.toArray(), max: bb.max.toArray(), name });
  return node;
}

// --- Breakfast Table (rock solid, warm oak grain + sage apron/legs) ---
const warmWood = mat('#e6c5a0', 0.66, { map: set.mats.oak.map });
const legPaint = mat('#677d70', 0.72, { map: set.mats.cab.map });
const legEdge = mat('#d6bc92', 0.58);
const height = 0.777;
const tx0 = -0.435, tx1 = 0.435, nz = 0.145, fz = 0.685;
const table = g(0, 0, 0);
const tableFeet = [];
keep(bx(0.998, 0.052, 0.624, warmWood, 0, height - 0.026, 0.425, table, 0.015), 'table top');
keep(bx(0.872, 0.088, 0.052, legPaint, 0, 0.694, nz + 0.017, table, 0.006), 'table front apron');
bx(0.891, 0.083, 0.046, legPaint, 0, 0.695, fz - 0.023, table, 0.006);
for (const x of [tx0 + 0.023, tx1 - 0.023]) bx(0.046, 0.084, 0.497, legPaint, x, 0.695, 0.416, table, 0.005);
for (const x of [tx0, tx1]) {
  for (const z of [nz, fz]) {
    keep(bx(0.062, 0.718, 0.062, legPaint, x, 0.359, z, table, 0.008), 'table leg');
    bx(0.068, 0.010, 0.068, legEdge, x, 0.008, z, table, 0.004);
    tableFeet.push({ x, z, bottom: 0 });
  }
}

// --- Terracotta Tea Mug (narrow mouth r=0.044 so whole 0.136m biscuit CANNOT fit!) ---
const cupTone = mat('#b25d44', 0.36);
const cupLip = mat('#e6b58c', 0.42);
const cupInside = mat('#9e4e24', 0.28);
const cupX = -0.125, cupZ = 0.215;
const cup = g(cupX, height, cupZ, table);
const lathe = (shape, m, p) => add(new T.LatheGeometry(shape.map(([r, y]) => new T.Vector2(r, y)), 42), m, 0, 0, 0, p);
lathe([[0.015, 0.001], [0.036, 0.001], [0.043, 0.006], [0.046, 0.015], [0.051, 0.099], [0.048, 0.104], [0.044, 0.101], [0.044, 0.090], [0.040, 0.015], [0.016, 0.008]], cupTone, cup);
const rim = add(new T.TorusGeometry(0.0471, 0.00225, 10, 48), cupLip, 0, 0.1015, 0, cup);
rim.rotation.x = Math.PI / 2;
const handle = add(new T.TorusGeometry(0.032, 0.006, 12, 34), cupTone, 0.065, 0.059, 0, cup);
handle.scale.set(0.89, 1.04, 1);
const teaY = 0.088;
const tea = cy(0.043, 0.042, 0.0015, cupInside, 0, teaY, 0, cup, 42);
const teaGlint = add(new T.TorusGeometry(0.031, 0.0007, 7, 28, 1.15), mat('#f2be92', 0.35), -0.007, teaY + 0.0016, 0, cup);
teaGlint.rotation.x = -Math.PI / 2;

// Animated ripple rings + splash droplets for the PLOP at frame 284!
const rippleMat1 = new T.MeshBasicMaterial({ color: '#ffd9b0', transparent: true, opacity: 0, depthWrite: false });
const ripple1 = add(new T.TorusGeometry(0.016, 0.0018, 6, 32), rippleMat1, 0, teaY + 0.0025, 0, cup, false);
ripple1.rotation.x = Math.PI / 2;
const rippleMat2 = new T.MeshBasicMaterial({ color: '#ffe8cc', transparent: true, opacity: 0, depthWrite: false });
const ripple2 = add(new T.TorusGeometry(0.014, 0.0014, 6, 32), rippleMat2, 0, teaY + 0.0028, 0, cup, false);
ripple2.rotation.x = Math.PI / 2;
const dropMat = mat('#b6622f', 0.25);
const droplets = [0, 1, 2, 3].map(() => {
  const d = add(new T.SphereGeometry(0.0042, 10, 8), dropMat, 0, teaY, 0, cup, false);
  d.visible = false;
  return d;
});

// --- Cream Plate + Two-Half Chocolate-Dipped Biscuit ---
const plateX = 0.135, plateZ = 0.215;
const plate = g(plateX, height + 0.003, plateZ, table);
lathe([[0.02, 0.001], [0.079, 0.001], [0.115, 0.011], [0.121, 0.022], [0.114, 0.027], [0.102, 0.023], [0.075, 0.012], [0.023, 0.009], [0.0, 0.009]], mat('#ede1ad', 0.29), plate);

const biscuitMat = mat('#cf9757', 0.78, { map: set.mats.oak.map });
const chocMat = mat('#4e2b1d', 0.36);
const seamMat = mat('#a67038', 0.85);
const crumbMat = mat('#b67d42', 0.86);

function makeBiscuitHalf(sideSign) {
  // Each half is 0.068 wide x 0.014 tall x 0.044 deep (total = 0.136 m, wider than mug's 0.088 m opening!)
  const grp = g(0, 0, 0, sc);
  bx(0.068, 0.014, 0.044, biscuitMat, 0, 0, 0, grp, 0.004);
  // Rich dark chocolate glaze layer on the outer tip for unmistakable visual clarity
  bx(0.032, 0.016, 0.046, chocMat, sideSign * 0.020, 0.001, 0, grp, 0.004);
  // Subtle docking hole dots on biscuit face
  for (const dx of [-0.012, 0.004]) {
    for (const dz of [-0.010, 0.010]) {
      ell([0.0022, 0.0015, 0.0022], seamMat, -sideSign * dx, 0.0072, dz, grp, 8);
    }
  }
  return grp;
}
const halfL = makeBiscuitHalf(1);   // rests on right side of biscuit (+X local when viewed from Bento)
const halfR = makeBiscuitHalf(-1);  // Bento's right hand holds this half (world -X side closer to mug)

// Tiny biscuit crumbs falling when Bento snaps it at frame 210
const crumbs = [
  { vx: -0.025, vz: 0.018, dy: 0 },
  { vx: 0.022, vz: 0.015, dy: 0.01 },
  { vx: -0.008, vz: -0.024, dy: 0.005 },
  { vx: 0.015, vz: -0.012, dy: 0.015 },
].map(cfg => {
  const m = add(new T.BoxGeometry(0.006, 0.004, 0.005), crumbMat, 0, 0, 0, sc, true);
  m.visible = false;
  return { m, ...cfg };
});

// --- Crafted Wooden & Sage Cushion Chair ---
const chairAdvance = 0.138, chairZ = -0.484 + chairAdvance, chairH = 0.392, chairX = 0.001;
const cxL = -0.228, cxR = 0.228, czA = chairZ - 0.018, czBack = chairZ - 0.159, czB = czBack - 0.130;
const chair = g(0, 0, 0);
const chairSole = [];
const seatWood = mat('#bf8061', 0.67, { map: set.mats.oak.map });
const seatColor = mat('#597f79', 0.76);
const seatPiping = mat('#3d5e5b');
keep(bx(0.465, 0.045, 0.434, seatWood, chairX, chairH - 0.034, chairZ, chair, 0.010), 'chair seat core', nearSeat);
bx(0.454, 0.037, 0.421, seatColor, chairX, chairH - 0.0185, chairZ, chair, 0.015);
bx(0.444, 0.009, 0.418, seatPiping, chairX, chairH - 0.031, chairZ, chair, 0.010);
const chairFootTrim = mat('#c39364', 0.73);
for (const x of [cxL, cxR]) {
  for (const z of [czA, czB]) {
    const hh = z === czB ? 0.901 : chairH - 0.037;
    const ax = z === czA ? x * 0.69 : x;
    if (z === czA) {
      const a = V(ax, 0.007, z), bb = V(x * 0.705, hh, z - 0.076), c = a.clone().lerp(bb, 0.5), v = bb.clone().sub(a);
      const leg = keep(bx(0.047, v.length(), 0.053, seatWood, c.x, c.y, c.z, chair, 0.008), 'chair front foot', nearSeat);
      leg.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize());
    } else {
      const a = V(x, 0.007, z), bb = V(x, hh, czBack), c = a.clone().lerp(bb, 0.5), v = bb.clone().sub(a);
      const leg = keep(bx(0.054, v.length(), 0.053, seatWood, c.x, c.y, c.z, chair, 0.008), 'chair rear post', nearSeat);
      leg.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize());
    }
    bx(0.058, 0.015, 0.057, chairFootTrim, ax, 0.009, z, chair, 0.003);
    chairSole.push({ x: ax, z, bottom: 0 });
  }
}
keep(bx(0.433, 0.096, 0.042, seatWood, chairX, 0.848, czBack - 0.024, chair, 0.013), 'chair back rail', nearSeat);
bx(0.425, 0.038, 0.037, seatWood, chairX, 0.677, czBack - 0.019, chair, 0.007);
for (const x of [-0.112, -0.02, 0.075, 0.154]) bx(0.030, 0.173, 0.025, seatWood, x, 0.749, czBack - 0.020, chair, 0.006);
for (const x of [cxL, cxR]) {
  const a = V(x, 0.174, czB + 0.024), bb = V(x * 0.697, 0.174, czA - 0.036), v = bb.clone().sub(a), m = a.clone().lerp(bb, 0.5);
  bx(0.034, 0.043, v.length(), seatWood, m.x, m.y, m.z, chair, 0.007).rotation.y = Math.atan2(v.x, v.z);
}

const groundShadows = createContactShadows(10, { width: 0.220, depth: 0.168, opacity: 0.52, spreadHeight: 0.12 });
groundShadows.forEach(c => sc.add(c.mesh));

const shapes = {
  rest: { thumb: [0.13, 0.20, 0.115, -0.10, 0.07], index: [0.16, 0.21, 0.10, -0.03], middle: [0.248, 0.27, 0.15, 0.015], ring: [0.31, 0.31, 0.19, 0.062], little: [0.42, 0.35, 0.21, 0.104] },
  pinch: { thumb: [0.42, 0.38, 0.14, -0.12, 0.04], index: [0.58, 0.42, 0.22, -0.02], middle: [0.54, 0.38, 0.20, 0.02], ring: [0.48, 0.40, 0.25, 0.06], little: [0.52, 0.42, 0.28, 0.09] },
  open: { thumb: [0.06, 0.08, 0.04, -0.18, 0.08], index: [0.05, 0.06, 0.03, -0.06], middle: [0.04, 0.05, 0.03, 0.0], ring: [0.06, 0.07, 0.04, 0.04], little: [0.08, 0.09, 0.05, 0.07] },
};
const mixShape = (a, b, t) => Object.fromEntries(Object.keys(a).map(k => [k, [0, 1, 2, 3, 4].map(i => L(a[k]?.[i] ?? 0, b[k]?.[i] ?? 0, t))]));

function fitTip(side, marker, target, pole) {
  let error = [];
  for (let i = 0; i < 12; i++) {
    const q = hands[side].get(marker).p;
    const delta = target.clone().sub(q);
    if (delta.lengthSq() < 2.2e-7) break;
    error = reachWrist(B, sid[side], jp('hand' + sid[side]).addScaledVector(delta, 0.92), pole, 0.011);
    sc.updateMatrixWorld(true);
  }
  return { errors: error, gap: hands[side].get(marker).p.distanceTo(target) };
}

stageLanes(cast, TL, mainSolids);
const moveAudit = motionAudit();
const rootZ = -0.303, rootY = 0.003;

// Biscuit anchor positions in world space
const plateRestPos = V(plateX, height + 0.022, plateZ);
const mugRimPos = V(cupX, height + 0.114, cupZ);
const holdCenterPos = V(0.01, height + 0.165, 0.155);
const dunkDipPos = V(cupX, height + 0.068, cupZ); // deep into tea!
const dunkLiftPos = V(cupX, height + 0.145, cupZ);

function stage(outF, check = false) {
  const f = outF;
  const st = TL.shots.find(q => f >= q.start && f < q.end) ?? TL.shots.at(-1);

  // Story beat curves (0..1)
  const reachPick = s(f, 18, 48);
  const liftToMug = s(f, 48, 80);
  const stuckWiggle = pulse(f, 82, 88, 128, 134);
  const stuckShake = stuckWiggle * Math.sin((f - 82) * 0.45);
  const pullToIdea = s(f, 132, 160);
  const aha = pulse(f, 152, 166, 195, 212);
  const snapPhase = s(f, 200, 214);
  const broken = f >= 210;
  const setHalfL = s(f, 216, 244);
  const moveToDunk = s(f, 240, 260);
  const dipDown = s(f, 260, 272);
  const liftBack = s(f, 272, 286);
  const dropped = f >= 282;
  const shock = pulse(f, 282, 288, 314, 326);
  const deadpan = s(f, 312, 336);
  const lookCam = s(f, 324, 344);
  const smug = pulse(f, 244, 256, 278, 284);

  B.root.position.set(0, rootY, rootZ);
  const base = standingPose(B, f, { fps: 30, seed: TL.seed });

  // Bento stays seated firmly in the chair throughout the entire short
  const pose = track({
    ...base,
    frame: outF,
    checkFloor: true,
    drop: 0.214,
    shift: 0,
    travel: 0.026,
    feet: {
      L: { z: 0.237, out: 0.042, lift: 0 },
      R: { z: 0.223, out: 0.038, lift: 0 },
    },
    tilt: 0.12 + 0.09 * reachPick + 0.06 * stuckWiggle - 0.05 * pullToIdea + 0.07 * moveToDunk - 0.08 * shock - 0.05 * deadpan,
    twist: -0.06 * reachPick + 0.05 * liftToMug + 0.03 * stuckShake,
    leanRoll: 0.06 * aha - 0.03 * deadpan,
    pelvisRoll: 0,
    pelvisYaw: 0,
    pitch: 0.14 + 0.08 * reachPick + 0.08 * stuckWiggle - 0.11 * aha + 0.08 * snapPhase + 0.06 * moveToDunk + 0.04 * shock + 0.10 * deadpan - 0.14 * lookCam,
    yaw: -0.14 * reachPick + 0.18 * liftToMug + 0.04 * stuckShake - 0.10 * aha + 0.05 * moveToDunk + 0.04 * deadpan - 0.08 * lookCam,
    roll: 0.03 * reachPick - 0.08 * stuckWiggle + 0.11 * aha - 0.04 * shock + 0.04 * deadpan,
    gaze: [
      L(L(-0.16, 0.12, liftToMug), -0.01, lookCam),
      L(L(L(-0.26, -0.22, stuckWiggle), 0.10, aha), 0.02, lookCam),
    ],
    smile: Math.max(0, Math.min(1, 0.14 * (1 - stuckWiggle) * (1 - shock) * (1 - deadpan) + 0.34 * aha + 0.28 * smug)),
    blink: Math.max(0.75 * G(f, 38, 2.2), 0.85 * G(f, 146, 2.3), 0.88 * G(f, 224, 2.2), 0.80 * G(f, 318, 2.5)),
    arms: {
      L: { raise: 0.12 + 0.18 * pullToIdea * (1 - setHalfL), bend: 0.36 + 0.28 * pullToIdea * (1 - setHalfL), turn: -0.18, wave: 0.14, pitch: 0.04 },
      R: { raise: 0.12 + 0.14 * liftToMug, bend: 0.36 + 0.22 * liftToMug, turn: 0.06, wave: 0.12, pitch: 0.04 },
    },
  }, f);

  const issues = solveBody(B, act, pose);

  // Expressive brow & cheek acting directly on bones!
  const bR = b.browL, bL = b.browR;
  // Stuck: furrowed confused brows. Aha: raised bright brows. Shock: high wide brows. Deadpan: drooping flat brows.
  bR.rotation.z += -0.14 * stuckWiggle - 0.06 * aha - 0.18 * shock + 0.19 * deadpan;
  bL.rotation.z += 0.12 * stuckWiggle + 0.08 * aha + 0.16 * shock - 0.16 * deadpan;
  bR.position.y += -0.004 * stuckWiggle + 0.014 * aha + 0.022 * shock - 0.008 * deadpan;
  bL.position.y += 0.006 * stuckWiggle + 0.014 * aha + 0.022 * shock - 0.006 * deadpan;

  const wind = weather(f, { focus: person.name });
  clothMotion(f / 30, wind * 0.12);

  // Articulated finger poses
  const rGrip = f >= 46 && f < 284 ? 1 : 0;
  const rOpenShock = pulse(f, 282, 290, 325, 345);
  hands.right.pose(mixShape(mixShape(shapes.rest, shapes.pinch, rGrip), shapes.open, rOpenShock));
  const lGrip = pulse(f, 175, 192, 238, 248);
  hands.left.pose(mixShape(shapes.rest, shapes.pinch, lGrip));
  sc.updateMatrixWorld(true);

  // Compute biscuit world position across every beat
  let biscuitPos = plateRestPos.clone();
  let biscuitRot = new T.Euler(0, 0, 0);

  if (f < 48) {
    biscuitPos.copy(plateRestPos);
  } else if (f < 82) {
    biscuitPos.lerpVectors(plateRestPos, mugRimPos, liftToMug);
    biscuitPos.y += 0.075 * Math.sin(Math.PI * liftToMug);
  } else if (f < 132) {
    // STUCK crosswise on top of the mug rim! Rocks left-right unsuccessfully
    biscuitPos.copy(mugRimPos);
    biscuitPos.y -= 0.006 * Math.abs(Math.sin((f - 82) * 0.35));
    biscuitRot.z = 0.16 * stuckShake;
  } else if (f < 210) {
    // Pulled cleanly into front view for the "Aha!" & snap
    biscuitPos.lerpVectors(mugRimPos, holdCenterPos, pullToIdea);
    biscuitRot.z = 0.05 * Math.sin(snapPhase * Math.PI * 3);
  }

  if (!broken) {
    // Whole biscuit = two halves joined tightly seam-to-seam (total width 0.136 m!)
    const q = new T.Quaternion().setFromEuler(biscuitRot);
    const offL = V(0.034, 0, 0).applyQuaternion(q);
    const offR = V(-0.034, 0, 0).applyQuaternion(q);
    halfL.position.copy(biscuitPos).add(offL);
    halfL.quaternion.copy(q);
    halfR.position.copy(biscuitPos).add(offR);
    halfR.quaternion.copy(q);
  } else {
    // Snapped! halfL separates neatly and is laid on the plate by Bento's left hand
    const lSplitStart = holdCenterPos.clone().add(V(0.044, 0, 0));
    const lPlateRest = plateRestPos.clone().add(V(0.024, 0.002, 0.01));
    halfL.position.lerpVectors(lSplitStart, lPlateRest, setHalfL);
    halfL.position.y += 0.03 * Math.sin(Math.PI * setHalfL);
    halfL.rotation.set(0, 0.18 * setHalfL, L(-0.26, 0, setHalfL));

    // halfR moves to the mug, dips smoothly vertically, then PLOPS into the tea at frame 282!
    if (!dropped) {
      const rSplitStart = holdCenterPos.clone().add(V(-0.044, 0, 0));
      const rAboveMug = V(cupX, height + 0.148, cupZ);
      let pos = rSplitStart.clone().lerp(rAboveMug, moveToDunk);
      if (f >= 260) pos.lerp(dunkDipPos, dipDown);
      if (f >= 272) pos.lerp(dunkLiftPos, liftBack);
      halfR.position.copy(pos);
      // Rotated upright/tilted to fit neatly INSIDE the narrow terracotta mug!
      halfR.rotation.set(0, 0, L(0.26, Math.PI * 0.44, moveToDunk));
      halfR.visible = true;
    } else {
      // PLOP! Falls into tea and disappears beneath the surface!
      const fallT = s(f, 282, 294);
      halfR.position.set(cupX, L(dunkLiftPos.y, height + 0.045, fallT), cupZ);
      halfR.rotation.set(0.3 * fallT, 0.2 * fallT, Math.PI * 0.44 + 0.6 * fallT);
      halfR.visible = f < 292;
    }
  }

  // Falling biscuit crumbs right at the snap (frames 210..230)
  for (const [i, c] of crumbs.entries()) {
    if (f >= 210 && f < 236) {
      const t = (f - 210) / 26;
      c.m.visible = true;
      c.m.position.set(
        holdCenterPos.x + c.vx * t * 1.4,
        Math.max(height + 0.008, holdCenterPos.y + c.dy - 0.34 * t * t),
        holdCenterPos.z + c.vz * t * 1.4
      );
      c.m.rotation.set(t * 4 + i, t * 3, t * 2);
    } else {
      c.m.visible = false;
    }
  }

  // Tea ripples & splash droplets right when halfR hits the tea (frames 284..322)
  const hitT = (f - 284) / 34;
  if (hitT > 0 && hitT < 1) {
    const sc1 = 0.6 + hitT * 2.0;
    ripple1.scale.set(sc1, sc1, 1);
    rippleMat1.opacity = (1 - hitT) * 0.85;
    const hitT2 = Math.max(0, (f - 288) / 30);
    ripple2.scale.set(0.45 + hitT2 * 2.0, 0.45 + hitT2 * 2.0, 1);
    rippleMat2.opacity = hitT2 > 0 ? (1 - hitT2) * 0.72 : 0;
  } else {
    rippleMat1.opacity = 0;
    rippleMat2.opacity = 0;
  }
  for (const [i, d] of droplets.entries()) {
    const dt = (f - 284) / 14;
    if (dt > 0 && dt < 1) {
      const a = i * (Math.PI / 2) + 0.4;
      d.visible = true;
      d.position.set(
        Math.cos(a) * (0.014 + 0.022 * dt),
        teaY + 0.055 * dt * (1 - dt) * 4,
        Math.sin(a) * (0.014 + 0.022 * dt)
      );
    } else {
      d.visible = false;
    }
  }

  // --- Physical Hand IK so Bento's fingers ACTUALLY grip the biscuit! ---
  // NOTE: In Bento's frame facing +Z, world -X is Bento's RIGHT hand (sid.right = 'L' bone)
  if (f >= 20) {
    const rWeight = s(f, 20, 46);
    const arcUp = f < 50 ? 0.095 * Math.sin(Math.PI * s(f, 20, 48)) : 0;
    const rGoal = !dropped
      ? halfR.position.clone().add(V(-0.024, 0.010 + arcUp, -0.012))
      : dunkLiftPos.clone().add(V(-0.028, 0.022, -0.015)).lerp(V(-0.19, height + 0.095, 0.12), deadpan * 0.65);
    const rCur = hands.right.get('indexPad').p.clone().lerp(rGoal, rWeight);
    const rPole = f < 54 ? V(-0.39, 1.08, 0.06) : V(-0.34, 0.98, -0.04);
    const rSol = fitTip('right', 'indexPad', rCur, rPole);
    issues.push(...rSol.errors);
  }
  if (f >= 164 && f < 252) {
    const lWeight = pulse(f, 164, 184, 240, 252);
    const lLiftClear = s(f, 232, 246) * 0.036;
    const lGoal = halfL.position.clone().add(V(0.026, 0.018 + lLiftClear, -0.012));
    const lCur = hands.left.get('indexPad').p.clone().lerp(lGoal, lWeight);
    const lSol = fitTip('left', 'indexPad', lCur, V(0.36, 0.98, -0.02));
    issues.push(...lSol.errors);
  }

  // Contact shadows on table legs, chair legs, and Bento's boots
  const ts = tableFeet.map(ft => table.localToWorld(V(ft.x, ft.bottom, ft.z)));
  const cs = chairSole.map(ft => chair.localToWorld(V(ft.x, ft.bottom, ft.z)));
  for (const [i, p] of [...ts, ...cs, jp('footL'), jp('footR')].entries()) {
    groundShadows[i].place([p.x, 0.0013, p.z + (i >= 8 ? 0.036 : 0)], i < 8 ? Math.max(0, p.y) : 0);
  }

  // --- Camera Direction (tight, warm, expressive framing on every beat!) ---
  if (st.id === 1) {
    // Warm 3/4 establishing shot showing Bento seated, mug, plate, and oversized biscuit
    const p = (f - st.start) / (st.end - st.start);
    cam.position.set(L(-0.88, -0.78, p), 1.24, L(1.48, 1.38, p));
    cam.lookAt(0.0, 0.94, 0.24);
    cam.fov = 38;
  } else if (st.id === 2) {
    // Close 3/4 on mug + Bento's confused reaction as biscuit gets STUCK on rim
    const p = (f - st.start) / (st.end - st.start);
    cam.position.set(L(-0.62, -0.56, p), 1.14, L(1.06, 0.98, p));
    cam.lookAt(-0.04, 0.93, 0.26);
    cam.fov = 36;
  } else if (st.id === 3) {
    // Bright "Aha!" reaction close-up on Bento's face & raised biscuit
    const p = (f - st.start) / (st.end - st.start);
    cam.position.set(L(0.42, 0.34, p), 1.16, L(1.12, 1.04, p));
    cam.lookAt(0.01, 0.98, 0.16);
    cam.fov = 35;
  } else if (st.id === 4) {
    // Crisp insert close-up showing the biscuit snap into two halves + falling crumbs
    const p = (f - st.start) / (st.end - st.start);
    cam.position.set(L(-0.30, -0.20, p), 1.19, L(1.16, 1.12, p));
    cam.lookAt(0.02, 0.94, 0.22);
    cam.fov = 37;
  } else if (st.id === 5) {
    // Smug dunk -> PLOP! Tight framing covering both Bento's smile/shock and the tea ripple!
    const p = (f - st.start) / (st.end - st.start);
    cam.position.set(L(-0.68, -0.60, p), 1.15, L(1.12, 1.04, p));
    cam.lookAt(-0.04, 0.93, 0.22);
    cam.fov = 36;
  } else {
    // Deadpan payoff: slow gentle push into Bento's betrayed stare straight to camera
    const p = (f - st.start) / (st.end - st.start);
    cam.position.set(L(-0.16, -0.08, p), L(1.14, 1.12, p), L(1.14, 1.02, p));
    cam.lookAt(-0.02, 1.00, 0.08);
    cam.fov = 37;
  }
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  grade(outF, st.direction);
  rig.look.focus = cam.position.distanceTo(st.id === 6 ? jp('head').add(V(0, 0.09, 0.05)) : V(-0.02, 0.92, 0.24));

  if (check) {
    const mov = moveAudit(cast, mainSolids, outF, '' + st.id, 30);
    issues.push(...inspectHands(B), ...inspectNeckline(B));
    issues.push(...mov);
    if (outF % 6 === 0) {
      const coarse = inspectBlocking({ humans: cast, blockers: mainSolids, tolerance: 0.015 });
      issues.push(...coarse.filter(i => !/forearmL|palmL|forearmR|palmR/.test(i)));
    }
  }
  return { issues };
}

window.inspectFrame = f => stage(f, true).issues;
window.renderFrame = (f, c) => {
  stage(f);
  post.render(sc, cam, c ? { ...rig.look, ...c } : rig.look);
};
window.samplePlants = () => ['L', 'R'].map(side => ({
  name: person.name,
  side,
  lift: B.plants[side]?.lift ?? 0,
  point: jp('foot' + side).toArray(),
  distance: cam.position.distanceTo(B.root.position),
}));
window.ready = true;
