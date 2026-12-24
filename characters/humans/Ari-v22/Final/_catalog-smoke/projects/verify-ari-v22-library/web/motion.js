// Motion helpers: smooth, continuous, "animated" movement for cameras and cards.
// Import in story.js:  import { M } from './motion.js';
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
export const ramp = (f, a, b) => clamp((f - a) / (b - a));
export const M = {
  smooth: (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); },           // smootherstep (glides)
  easeOut: (t) => 1 - Math.pow(1 - clamp(t), 3),                                          // fast start, soft land (reference "burst" moves)
  easeIn: (t) => Math.pow(clamp(t), 3),
  back: (t, s = 1.7) => { t = clamp(t) - 1; return t * t * ((s + 1) * t + s) + 1; },        // overshoot then settle (pops, arrivals)
  anticip: (t, s = 0.12) => { t = clamp(t); return t < 0.25 ? -s * Math.sin(t / 0.25 * Math.PI) : M.back((t - 0.25) / 0.75); }, // wind-up then go
  spring: (t, freq = 3, damp = 5) => { t = Math.max(0, t); return 1 - Math.exp(-damp * t) * Math.cos(freq * 2 * Math.PI * t); },  // settle wobble (t in s)
};
/** Centripetal Catmull-Rom through 3D points; u in [0,1] over the whole path (constant-ish speed). */
export const spline = (pts, u) => {
  const n = pts.length - 1, x = clamp(u) * n, i = Math.min(n - 1, Math.floor(x)), t = x - i;
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
  return p1.map((_, k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t));
};
/** Camera from keys {f,pos,look,fov,roll,ease?}. 3+ keys inside one glide use a spline (no corners).
 *  Every hold creeps (push-in) so nothing ever freezes; add kicks for impacts. */
export const camFromKeys = (K, f, { creep = 0.0012, kicks = [] } = {}) => {
  let c;
  if (f <= K[0].f) c = { ...K[0] };
  else if (f >= K[K.length - 1].f) c = { ...K[K.length - 1] };
  else {
    const i = K.findIndex((k, j) => f >= k.f && f <= K[j + 1].f), a = K[i], b = K[i + 1];
    const ease = M[b.ease || 'smooth'], t = ease((f - a.f) / (b.f - a.f));
    if (b.path) { // optional via-points for curved moves: b.path = [[x,y,z], ...]
      const pts = [a.pos, ...b.path, b.pos]; c = { pos: spline(pts, t), look: lerp3(a.look, b.look, t), fov: lerp(a.fov, b.fov, t), roll: lerp(a.roll || 0, b.roll || 0, t) };
    } else c = { pos: lerp3(a.pos, b.pos, t), look: lerp3(a.look, b.look, t), fov: lerp(a.fov, b.fov, t), roll: lerp(a.roll || 0, b.roll || 0, t) };
  }
  c.fov *= 1 - creep * Math.max(0, f - K[0].f) * 0.15; // gentle push-in during holds
  for (const k of kicks) { const d = f - k.f; if (d >= 0 && d < 7) { const s = (d % 2 ? -1 : 1) * k.a * (1 - d / 7); c.look = [c.look[0], c.look[1] + s * 3, c.look[2] + s * 2]; c.roll = (c.roll || 0) + s * 20; } }
  return c;
};
/** Idle life for a card: breathing bob + small sway, deterministic per seed. Use on EVERY on-screen character. */
export const idle = (f, seed = 1) => ({
  bob: 0.006 * Math.sin((f + seed * 11) * 0.11),
  tilt: 1.2 * Math.sin((f + seed * 7) * 0.05),
  headTilt: 1.5 * Math.sin((f + seed * 5) * 0.037 + 1),
});
/** Blink: 4-frame lid every 0.5-2.3 s. */
export const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 0.5 : ph < 4 ? 1 : 0; };
/** Walk: phase for step cycles + planted travel. speed m/s, stride m. */
export const walk = (f, f0, speed = 1.1, stride = 0.8) => { const t = Math.max(0, f - f0) / 30; return { dist: t * speed, phase: (t * speed / (2 * stride)) % 1 }; };
/** Round values used in card keys so canvas redraws happen only when the pose visibly changes. */
export const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;

/** Compile timed numeric channels once. Frames can be sampled in any order.
 * Keys are [frame, value, incoming ease]. Duplicate values create acting holds. */
export function poseTrack(keys) {
  if (!keys.length || keys.some(([f, v, ease], i) => !Number.isFinite(f) || !Number.isFinite(v)
    || (i && f <= keys[i - 1][0]) || (ease && !['smooth', 'easeIn', 'easeOut', 'linear', 'hold'].includes(ease)))) {
    throw new Error('Pose keys need increasing frames, finite values and a supported easing.');
  }
  return frame => {
    const next = keys.findIndex(([f]) => f > frame);
    if (next < 0) return keys[keys.length - 1][1];
    if (next === 0) return keys[0][1];
    const [start, from] = keys[next - 1];
    const [end, to, ease = 'smooth'] = keys[next];
    const u = (frame - start) / (end - start);
    return lerp(from, to, ease === 'hold' ? 0 : ease === 'linear' ? u : M[ease](u));
  };
}

/**
 * Shape-preserving cubic track. Successive keys along a motion share their
 * tangent, so a passing pose doesn't stop. Holds and reversals settle to rest.
 */
export function continuousTrack(keys) {
  if (!keys.length || keys.some(([frame, value], i) => !Number.isFinite(frame)
      || !Number.isFinite(value) || (i && frame <= keys[i-1][0]))) {
    throw Error('Continuous keys need increasing time and finite values.');
  }
  const times = keys.map(key => key[0]);
  const values = keys.map(key => key[1]);
  const spans = times.slice(1).map((time, i) => time-times[i]);
  const rates = spans.map((dt, i) => (values[i+1]-values[i])/dt);
  const tangents = keys.map((_, i) => {
    if (!i || i === keys.length-1 || rates[i-1]*rates[i] <= 0) return 0;
    const before = spans[i-1], after = spans[i];
    const left = 2*after+before, right = after+2*before;
    return (left+right)/(left/rates[i-1]+right/rates[i]);
  });
  return frame => {
    if (!Number.isFinite(frame)) throw Error('Expected a finite animation time.');
    if (frame <= times[0]) return values[0];
    if (frame >= times.at(-1)) return values.at(-1);
    let a = 0, b = times.length-1;
    while (b-a > 1) {
      const middle = (a+b) >>> 1;
      if (frame >= times[middle]) a = middle;
      else b = middle;
    }
    const u = (frame-times[a])/spans[a], v = 1-u;
    return lerp(values[a],values[b],u*u*(3-2*u))
      + spans[a]*u*v*(v*tangents[a]-u*tangents[b]);
  };
}

/** Compare adjacent motion samples in their native units per frame squared. */
export function motionSpikes(previous, current, next, limits) {
  return Object.entries(limits).flatMap(([name, limit]) => {
    const a = previous[name], b = current[name], c = next[name];
    if (!a || !b || !c || a.length !== b.length || b.length !== c.length
        || ![...a,...b,...c].every(Number.isFinite)) return [name + ' missing motion samples'];
    const acceleration = Math.hypot(...b.map((value, axis) => a[axis]-2*value+c[axis]));
    return acceleration > limit ? [name + ' abrupt acceleration ' + acceleration.toFixed(4)] : [];
  });
}

/** Precompute a first-order damping curve for deterministic out-of-order renders. */
export function dampedTrack(sample,frames,halfLifeFrames){
  if(!Number.isInteger(frames)||frames<1||!Number.isFinite(halfLifeFrames)||halfLifeFrames<0)throw Error('Invalid damping timing.');
  if(halfLifeFrames===0)return sample;
  const gain=1-Math.pow(.5,1/halfLifeFrames), values=[sample(0)];
  for(let f=1;f<frames;f++)values.push(lerp(values[f-1],sample(f),gain));
  return frame=>{
    const f=clamp(frame,0,frames-1), lo=Math.floor(f);
    return lerp(values[lo],values[Math.min(lo+1,frames-1)],f-lo);
  };
}

/** Solve a hand/foot target in the character plane. Report unreachable contact. */
export function solveLimb([sx, sy], [tx, ty], upper, lower, bend = 1) {
  if (!(upper > 0 && lower > 0)) throw new Error('Limb lengths must be positive.');
  const dx = tx - sx, dy = ty - sy, distance = Math.hypot(dx, dy);
  const span = clamp(distance, Math.abs(upper - lower), upper + lower);
  const ux = distance ? dx / distance : 1, uy = distance ? dy / distance : 0;
  const along = span ? (upper ** 2 - lower ** 2 + span ** 2) / (2 * span) : 0;
  const across = Math.sqrt(Math.max(0, upper ** 2 - along ** 2)) * Math.sign(bend || 1);
  return {
    joint: [sx + ux * along - uy * across, sy + uy * along + ux * across],
    tip: [sx + ux * span, sy + uy * span],
    miss: Math.abs(distance - span),
  };
}
