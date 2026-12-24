/**
 * Lightweight CMU MoCap overlay loader, blender & crossfader for ProjectVideo human rigs.
 * Uses real recorded human motion clips staged from `kit/motion/` (`walk`, `walk_casual`,
 * `jog`, `idle`, `turn`, `wave`, `lift`, `sit`) to break up robotic procedural sine-wave
 * symmetry in spine, head, hips, and arm counter-swing while preserving exact planted-foot
 * IK contacts from `naturalWalkPose()` / `standingPose()`.
 */
const clipCache = new Map();

export async function loadMocapClip(name, baseUrl = './motion/') {
  const key = `${baseUrl}${name}.json`;
  if (clipCache.has(key)) return clipCache.get(key);
  const res = await fetch(key);
  if (!res.ok) throw Error(`Missing MoCap clip: ${key}`);
  const clip = await res.json();
  if (!clip?.samples?.length || !Number.isFinite(clip.hz)) throw Error(`Invalid MoCap clip: ${key}`);
  clipCache.set(key, clip);
  return clip;
}

function sampleRow(rows, t) {
  const n = rows.length;
  const i0 = Math.floor(t) % n;
  const i1 = (i0 + 1) % n;
  const u = t - Math.floor(t);
  return rows[i0].map((v, k) => v + (rows[i1][k] - v) * u);
}

function sampleClip(clip, frame, fps, { startFrame = 0, speed = 1.0, loop = true } = {}) {
  const elapsed = Math.max(0, (frame - startFrame) * (clip.hz / fps) * speed);
  const n = clip.samples.length;
  const t = loop ? elapsed % n : Math.min(n - 1, elapsed);
  return {
    s: sampleRow(clip.samples, t),
    b: clip.body?.length ? sampleRow(clip.body, t) : null,
  };
}

/**
 * Blends recorded CMU MoCap upper-body / spine / head / pelvis micro-asymmetry onto a base pose.
 * Never overrides foot planting coordinates (`feet.L/R.z`, `feet.L/R.lift`), keeping sole contact safe.
 */
export function applyMocapOverlay(pose, clip, frame, fps = 30, {
  weight = 0.55,
  startFrame = 0,
  speed = 1.0,
  loop = true,
  fatigue = 0,
} = {}) {
  if (!clip?.samples?.length || weight <= 0) return pose;
  const { s, b } = sampleClip(clip, frame, fps, { startFrame, speed, loop });
  return applyRawSample(pose, s, b, weight, fatigue);
}

/**
 * Smoothly crossfades between two CMU MoCap clips (`blend` in `0..1`: 0 = fromClip, 1 = toClip).
 * Ideal for seamless `walk -> turn -> idle -> sit` transitions with zero robotic snaps.
 */
export function crossfadeMocap(pose, fromClip, toClip, blend, frame, fps = 30, {
  weight = 0.55,
  fatigue = 0,
  fromOpts = {},
  toOpts = {},
} = {}) {
  if (weight <= 0) return pose;
  const u = Math.min(1, Math.max(0, blend));
  if (!fromClip?.samples?.length) return applyMocapOverlay(pose, toClip, frame, fps, { weight, fatigue, ...toOpts });
  if (!toClip?.samples?.length) return applyMocapOverlay(pose, fromClip, frame, fps, { weight, fatigue, ...fromOpts });
  const a = sampleClip(fromClip, frame, fps, fromOpts);
  const c = sampleClip(toClip, frame, fps, toOpts);
  const s = a.s.map((v, i) => v + (c.s[i] - v) * u);
  const b = (a.b && c.b) ? a.b.map((v, i) => v + (c.b[i] - v) * u) : (c.b || a.b);
  return applyRawSample(pose, s, b, weight, fatigue);
}

function applyRawSample(pose, s, b, weight, fatigue) {
  const out = {
    ...pose,
    tilt: (pose.tilt ?? 0) + (s[0] * 0.45 + fatigue * 0.09) * weight,
    twist: (pose.twist ?? 0) + s[1] * 0.55 * weight,
    roll: (pose.roll ?? 0) + s[2] * 0.45 * weight,
    pitch: (pose.pitch ?? 0) + (s[3] * 0.40 + fatigue * 0.06) * weight,
    yaw: (pose.yaw ?? 0) + s[4] * 0.40 * weight,
  };
  if (b) {
    out.pelvisYaw = (pose.pelvisYaw ?? 0) + b[1] * 0.55 * weight;
    out.pelvisRoll = (pose.pelvisRoll ?? 0) + b[2] * 0.45 * weight;
  }
  const baseL = pose.arms?.L ?? {};
  const baseR = pose.arms?.R ?? {};
  out.arms = {
    L: {
      ...baseL,
      swing: (baseL.swing ?? 0) + s[6] * 0.35 * weight,
      bend: (baseL.bend ?? 0.15) + (b ? Math.abs(b[8]) * 0.22 * weight : 0),
    },
    R: {
      ...baseR,
      swing: (baseR.swing ?? 0) + s[7] * 0.35 * weight,
      bend: (baseR.bend ?? 0.15) + (b ? Math.abs(b[16]) * 0.22 * weight : 0),
    },
  };
  return out;
}
