import { Vector3, Quaternion, MathUtils } from './lib/three.module.js';
import { planWalk, naturalWalkPose } from './rani-motion.js';

const { hypot, abs, atan2 } = Math;

function isVisible(node) {
  for (let o = node; o; o = o.parent) if (o.visible === false) return false;
  return true;
}

/**
 * Stateful per-frame locomotion naturalness auditor.
 * Complements motionAudit() (which checks extreme jumps/reversals/collisions) by catching
 * robotic animation defects:
 *  - floor sliding without stepping
 *  - double-foot hovering / floating sidesteps (measured against absolute floorY baseline)
 *  - stance-foot skating while translating
 *  - locked pelvis during walking
 *  - missing vertical weight bob
 *  - staccato stop-start pauses between footsteps
 */
export function inspectLocomotion({
  windowFrames = 24,
  slideDistM = 0.08,
  minStepLiftM = 0.012,
  walkCheckDistM = 0.25,
  minPelvisRotRad = 0.025,
  minVerticalBobM = 0.004,
  maxHoverM = 0.024,
  allowAirborne = false,
  floorAt = null,
} = {}) {
  const history = new WeakMap();
  const v = new Vector3();
  const q = new Quaternion();

  return (humans, frame, shot = null, fps = 30) => {
    const issues = [];
    for (const { actor, name } of humans) {
      if (!isVisible(actor.root)) {
        history.delete(actor);
        continue;
      }
      const hips = actor.bones?.hips;
      const footL = actor.bones?.footL;
      const footR = actor.bones?.footR;
      if (!hips || !footL || !footR) continue;

      const hp = hips.getWorldPosition(v).clone();
      const hq = hips.getWorldQuaternion(q).clone();
      const fL = footL.getWorldPosition(new Vector3());
      const fR = footR.getWorldPosition(new Vector3());
      const minFootY = Math.min(fL.y, fR.y);
      const liftL = fL.y - minFootY;
      const liftR = fR.y - minFootY;

      let state = history.get(actor);
      const sameShot = state && state.shot === shot && state.samples.length > 0
        && state.samples[state.samples.length - 1].frame === frame - 1;
      if (!sameShot) {
        state = { shot, samples: [], reported: new Set(), baseFloorY: minFootY, hoverStreak: 0 };
        history.set(actor, state);
      } else {
        // Track absolute lowest observed ankle baseline inside the shot (unless floorAt is provided)
        state.baseFloorY = Math.min(state.baseFloorY, minFootY);
      }

      const groundRefY = floorAt ? floorAt(hp.x, hp.z) : state.baseFloorY;
      const absHover = minFootY - groundRefY;
      const prev = state.samples[state.samples.length - 1];
      const speedXZ = prev ? hypot(hp.x - prev.hp.x, hp.z - prev.hp.z) * fps : 0;

      // 0) Double-foot hovering / floating sidestep (disabled only if allowAirborne=true for jumps/jog)
      if (!allowAirborne && !floorAt) {
        if (absHover > maxHoverM && speedXZ > 0.04) state.hoverStreak++;
        else state.hoverStreak = 0;
        if (state.hoverStreak >= 3 && !state.reported.has('hover')) {
          state.reported.add('hover');
          issues.push(`${name} hovering / both feet off ground (+${(absHover * 1000).toFixed(1)}mm above baseline)`);
        }
      }

      // 0b) Stance-foot skating: lower foot drags horizontally while character translates
      if (prev && absHover <= 0.012 && !state.reported.has('skate')) {
        const stanceKey = fL.y <= fR.y ? 'fL' : 'fR';
        const curFoot = stanceKey === 'fL' ? fL : fR;
        const prevFoot = stanceKey === 'fL' ? prev.fL : prev.fR;
        const footDrift = hypot(curFoot.x - prevFoot.x, curFoot.z - prevFoot.z);
        const hipDelta = hypot(hp.x - prev.hp.x, hp.z - prev.hp.z);
        if (hipDelta > 0.004 && footDrift > 0.014 && footDrift > hipDelta * 0.72) {
          state.reported.add('skate');
          issues.push(`${name} stance foot skating (${(footDrift * 1000).toFixed(1)}mm/frame on ${stanceKey === 'fL' ? 'footL' : 'footR'})`);
        }
      }

      state.samples.push({ frame, hp, hq, fL, fR, liftL, liftR, speedXZ });
      if (state.samples.length > windowFrames) state.samples.shift();
      if (state.samples.length < Math.min(12, windowFrames)) continue;

      const first = state.samples[0];
      const last = state.samples[state.samples.length - 1];
      const distXZ = hypot(last.hp.x - first.hp.x, last.hp.z - first.hp.z);

      // 1) Floor sliding without stepping: hips translate meaningfully while both feet stay flat
      if (distXZ >= slideDistM && !state.reported.has('slide')) {
        let maxLift = 0;
        let maxFootSepChange = 0;
        const startSep = hypot(first.fL.x - first.fR.x, first.fL.z - first.fR.z);
        for (const s of state.samples) {
          maxLift = Math.max(maxLift, s.liftL, s.liftR);
          const sep = hypot(s.fL.x - s.fR.x, s.fL.z - s.fR.z);
          maxFootSepChange = Math.max(maxFootSepChange, abs(sep - startSep));
        }
        if (maxLift < minStepLiftM && maxFootSepChange < 0.03) {
          state.reported.add('slide');
          issues.push(`${name} sliding without stepping (${(distXZ * 1000).toFixed(0)}mm travel, max foot lift ${(maxLift * 1000).toFixed(1)}mm)`);
        }
      }

      // 2) Locked pelvis & missing vertical weight transfer during sustained walk
      if (distXZ >= walkCheckDistM) {
        let maxPelvisRot = 0;
        let minY = Infinity, maxY = -Infinity;
        let peakSpeed = 0, stallCount = 0;
        const speeds = [];
        for (let i = 1; i < state.samples.length; i++) {
          const s = state.samples[i];
          maxPelvisRot = Math.max(maxPelvisRot, first.hq.angleTo(s.hq));
          minY = Math.min(minY, s.hp.y);
          maxY = Math.max(maxY, s.hp.y);
          peakSpeed = Math.max(peakSpeed, s.speedXZ);
          speeds.push(s.speedXZ);
        }
        if (maxPelvisRot < minPelvisRotRad && !state.reported.has('pelvis')) {
          state.reported.add('pelvis');
          issues.push(`${name} locked pelvis during walk (max hip rotation ${maxPelvisRot.toFixed(3)} rad < ${minPelvisRotRad})`);
        }
        if (maxY - minY < minVerticalBobM && !state.reported.has('bob')) {
          state.reported.add('bob');
          issues.push(`${name} missing weight transfer / vertical bob during walk (${((maxY - minY) * 1000).toFixed(1)}mm)`);
        }
        // 3) Staccato stop-start gait (mid-walk velocity stalls repeatedly)
        if (peakSpeed >= 0.25 && speeds.length >= 14 && !state.reported.has('stutter')) {
          const interior = speeds.slice(2, -2);
          let inStall = false;
          for (const sp of interior) {
            if (sp < peakSpeed * 0.14) {
              if (!inStall) { stallCount++; inStall = true; }
            } else if (sp > peakSpeed * 0.35) {
              inStall = false;
            }
          }
          if (stallCount >= 2) {
            state.reported.add('stutter');
            issues.push(`${name} robotic stop-start gait (mid-walk velocity stalled ${stallCount}x)`);
          }
        }
      }
    }
    return issues;
  };
}

/**
 * Composition guard detecting vertical background poles/trunks creating an awkward tangent
 * straight behind the center of a character's head (the "antenna" defect).
 *
 * verticalProps: [{ name, node, baseY?, topY? }]
 */
export function inspectComposition(camera, humans, verticalProps = [], { maxNdcX = 0.065 } = {}) {
  camera.updateMatrixWorld(true);
  const issues = [];
  const camPos = camera.getWorldPosition(new Vector3());
  for (const { actor, name } of humans) {
    if (!isVisible(actor.root) || !actor.bones?.head) continue;
    const headW = actor.bones.head.getWorldPosition(new Vector3()).add(new Vector3(0, 0.17, 0));
    const headDist = camPos.distanceTo(headW);
    const headNdc = headW.clone().project(camera);
    if (abs(headNdc.x) > 1.05 || abs(headNdc.y) > 1.05 || headNdc.z > 1 || headNdc.z < -1) continue;

    for (const prop of verticalProps) {
      if (!prop?.node || !isVisible(prop.node)) continue;
      const pBase = prop.node.getWorldPosition(new Vector3());
      const propDist = camPos.distanceTo(pBase);
      if (propDist <= headDist + 0.05) continue; // only flag poles BEHIND the head
      const pTop = pBase.clone(); pTop.y += prop.topY ?? 2.6;
      const bNdc = pBase.clone().project(camera);
      const tNdc = pTop.clone().project(camera);
      const yLo = Math.min(bNdc.y, tNdc.y), yHi = Math.max(bNdc.y, tNdc.y);
      if (headNdc.y < yLo || headNdc.y > yHi) continue;
      const u = MathUtils.clamp((headNdc.y - bNdc.y) / (tNdc.y - bNdc.y || 1e-6), 0, 1);
      const poleX = MathUtils.lerp(bNdc.x, tNdc.x, u);
      if (abs(poleX - headNdc.x) < maxNdcX) {
        issues.push(`${name} head tangent behind vertical prop '${prop.name}' (dx=${abs(poleX - headNdc.x).toFixed(3)} NDC)`);
      }
    }
  }
  return issues;
}

/**
 * Multi-waypoint walk sequence builder powered exclusively by planWalk() + naturalWalkPose().
 * Prevents custom makeGait() implementations that lock pelvis rotation or pause between steps.
 *
 * Each segment: { startFrame, endFrame, from: [x, z], to: [x, z], lead?, mood?, smile?, sustain? }
 */
export function planWalkSequence(actor, segments, { fps = 30 } = {}) {
  if (!Array.isArray(segments) || !segments.length) throw Error('planWalkSequence requires at least one segment');
  const planned = segments.map((seg, idx) => {
    const dx = seg.to[0] - seg.from[0];
    const dz = seg.to[1] - seg.from[1];
    const distance = hypot(dx, dz);
    const frames = Math.max(1, seg.endFrame - seg.startFrame);
    const heading = atan2(dx, dz);
    const plan = distance > 0.01
      ? planWalk(actor, {
          distance,
          frames,
          fps,
          startFrame: seg.startFrame,
          zStart: 0,
          lead: seg.lead ?? (idx % 2 ? 'L' : 'R'),
          sustain: seg.sustain ?? true,
        })
      : null;
    return { ...seg, dx, dz, distance, heading, plan };
  });

  return function sampleWalkSequence(frame) {
    let seg = planned[0];
    for (const s of planned) {
      if (frame >= s.startFrame) seg = s;
    }
    const clampedF = MathUtils.clamp(frame, seg.startFrame, seg.endFrame);
    if (!seg.plan) {
      return {
        x: seg.from[0],
        z: seg.from[1],
        heading: seg.heading,
        pose: naturalWalkPose({ f: clampedF, startFrame: seg.startFrame, endFrame: seg.endFrame, steps: 2, stepLen: 0.001, lift: 0, fps, mood: seg.mood ?? 'calm', smile: seg.smile ?? 0 }),
        walking: false,
      };
    }
    const pose = naturalWalkPose({
      ...seg.plan,
      f: clampedF,
      mood: seg.mood ?? 'calm',
      smile: seg.smile ?? 0,
    });
    const scale = actor.profile?.scale ?? 1;
    const t = MathUtils.clamp((pose.travel * scale) / seg.distance, 0, 1);
    return {
      x: MathUtils.lerp(seg.from[0], seg.to[0], t),
      z: MathUtils.lerp(seg.from[1], seg.to[1], t),
      heading: seg.heading,
      pose,
      walking: frame >= seg.startFrame && frame < seg.endFrame,
    };
  };
}
