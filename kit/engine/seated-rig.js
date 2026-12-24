import * as T from './lib/three.module.js';
import {projectContactToCard} from './direction.js';

/** Chair anchors use +Z forward, Y up and metres. The pelvis mark denotes the
 * underside of the hips, and the sole marks sit on the floor. */
export function seatContacts(chair,{
  seatHeight,frontEdge,hipWidth=.24,hipDepth=.034,kneeReach=.16,soleSpread=.34,floor=0,
  heelOffset=-.074,toeOffset=.118,
}){
  const hip=new T.Vector3(0,seatHeight,hipDepth);
  const legs=[-1,1].map(side=>[
    new T.Vector3(side*hipWidth*.5,seatHeight+.034,hipDepth),
    new T.Vector3(side*hipWidth*.60,seatHeight+.035,frontEdge+kneeReach),
    new T.Vector3(side*soleSpread*.5,floor+.049,frontEdge+kneeReach+.065),
    new T.Vector3(side*soleSpread*.5,floor,frontEdge+kneeReach+.086),
  ]);
  chair.updateWorldMatrix(true,false);
  const footprints=legs.map(points=>{
    const sole=points[3];
    return [heelOffset,toeOffset].map(z=>chair.localToWorld(sole.clone().add(new T.Vector3(0,0,z))));
  });
  return {seat:chair.localToWorld(hip),legs:legs.map(points=>points.map(point=>chair.localToWorld(point.clone()))),footprints,
    blockers:{chair,seatHeight,frontEdge,floor}};
}

export function projectSeatedPose(contacts,camera,card,pixels){
  const project=anchor=>{
    const {x,y}=projectContactToCard(anchor.toArray(),camera,card,{width:pixels[0],height:pixels[1]});
    return [x,y];
  };
  return {seat:project(contacts.seat),legs:contacts.legs.map((points,i)=>{
    const [root,joint,tip,sole]=points.map(project);
    return {root,joint,tip,sole,footprint:contacts.footprints?.[i]?.map(project)};
  })};
}

/** Check that the painted shoe plane is on the visible side of the floor at
 * every planted heel and toe, while retaining their exact screen projection. */
export function inspectFootwearPlane(contacts,camera,card,pixels,minClearance=.002){
  const {chair,floor}=contacts.blockers;
  return contacts.footprints.flatMap(footprint=>footprint.flatMap(anchor=>{
    const {projected}=projectContactToCard(anchor.toArray(),camera,card,{width:pixels[0],height:pixels[1]});
    return chair.worldToLocal(projected).y<floor+minClearance?['Floor can occlude projected shoe']:[]; 
  }));
}

/** Check the supported thigh and ensure the shin/shoe clear the seat front. */
export function inspectSeatedPose({seat,legs,blockers,footprints=[]},radius=.033){
  const {chair,seatHeight,frontEdge,floor}=blockers;
  const local=point=>chair.worldToLocal(point.clone());
  const issues=[];
  if(Math.abs(local(seat).y-seatHeight)>.005)issues.push('Pelvis misses seat');
  for(const [hip,knee,ankle,sole] of legs.map(points=>points.map(local))){
    if(Math.min(hip.y,knee.y)-radius<seatHeight-.005)issues.push('Thigh intersects seat');
    if(Math.min(knee.z,ankle.z,sole.z)-radius<frontEdge)issues.push('Shin or shoe intersects seat front');
    if(Math.abs(sole.y-floor)>.005)issues.push('Sole misses floor');
  }
  for(const footprint of footprints){
    for(const end of footprint.map(local))if(Math.abs(end.y-floor)>.005)issues.push('Shoe footprint misses floor');
  }
  return issues;
}

const RELAXED_FINGERS = [0.18, 0.28, 0.32, 0.36, 0.40];
const smooth01 = (x, a, b) => {
  const t = T.MathUtils.clamp((x - a) / Math.max(1e-6, b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * Staggered 5-finger interpolation `[thumb, index, middle, ring, little]` in `0..1`.
 * Slight per-digit timing offsets make grips unfold naturally instead of snapping in 1 frame.
 */
export function lerpFingers(from = RELAXED_FINGERS, to = RELAXED_FINGERS, t = 0) {
  const u = T.MathUtils.clamp(t, 0, 1);
  const delays = [0.12, 0.08, 0.04, 0.0, 0.02]; // pinky/ring lead gently like a real hand
  return from.map((v, i) => {
    const k = smooth01(u, delays[i], 0.88 + delays[i]);
    return T.MathUtils.lerp(v, to[i] ?? v, k);
  });
}

/**
 * Natural relaxed seated pose modifier layered ON TOP OF `standingPose()` / MoCap idle.
 * Preserves incoming arm offsets (never overwrites MoCap!) and introduces L/R asymmetry
 * so both arms never move in stiff mechanical symmetry.
 */
export function seatedIdlePose(basePose, {
  restHeight = 0.56,
  seatTop = 0.45,
  trouserClearance = 0.035,
  footSpread = 0.23,
  footZ = 0.31,
  hands = 'lap',
  seconds = 0,
  fatigue = 0.35,
} = {}) {
  const drop = Math.max(0.06, restHeight - (seatTop + trouserClearance));
  const f = Math.max(0, Math.min(1, fatigue));
  const breathL = Math.sin(seconds * 1.38) * 0.018;
  const breathR = Math.sin(seconds * 1.38 + 0.72) * 0.018;
  const microL = Math.sin(seconds * 0.71 + 0.4) * 0.016;
  const microR = Math.cos(seconds * 0.63 + 1.2) * 0.018;

  const target = hands === 'table'
    ? { raise: 0.16, out: -0.07, swing: 0.52, bend: 0.66, turn: -0.18 }
    : { raise: -0.15, out: -0.12, swing: 0.27, bend: 0.66, turn: -0.22 };

  const blendArm = (src, side, breath, micro) => {
    const asym = side === 'L' ? 1 : -1;
    // Preserve organic MoCap/standingPose deltas rather than wiping them out!
    const deltaRaise = T.MathUtils.clamp((src?.raise ?? 0) * 0.55, -0.14, 0.14);
    const deltaSwing = T.MathUtils.clamp((src?.swing ?? 0) * 0.45, -0.14, 0.14);
    const deltaBend = T.MathUtils.clamp((src?.bend ?? 0) * 0.30, -0.12, 0.12);
    const baseF = Array.isArray(src?.fingers) && src.fingers.length === 5 ? src.fingers : RELAXED_FINGERS;
    const fWave = Math.sin(seconds * 1.05 + (side === 'L' ? 0 : 1.7)) * 0.025;
    return {
      ...(src ?? {}),
      raise: target.raise + deltaRaise + breath + asym * 0.014,
      out: target.out + asym * 0.018 + micro * 0.45,
      swing: target.swing + deltaSwing + micro + (side === 'R' ? 0.032 : 0),
      bend: target.bend + deltaBend + asym * 0.035 + breath * 0.8,
      turn: target.turn + asym * 0.04 + micro * 0.5,
      fingers: baseF.map((v, i) => T.MathUtils.clamp(v * 0.65 + RELAXED_FINGERS[i] * 0.35 + fWave, 0, 1)),
    };
  };

  const halfX = footSpread * 0.5;
  return {
    ...basePose,
    drop,
    tilt: (basePose.tilt ?? 0) + 0.04 + 0.05 * f + breathL * 0.5,
    pitch: (basePose.pitch ?? 0) + 0.05 + 0.04 * f,
    feet: {
      L: { x: -halfX, z: footZ - 0.012, lift: 0, pitch: 0 },
      R: { x: halfX, z: footZ + 0.014, lift: 0, pitch: 0 },
    },
    arms: {
      L: blendArm(basePose.arms?.L, 'L', breathL, microL),
      R: blendArm(basePose.arms?.R, 'R', breathR, microR),
    },
  };
}

/**
 * Coordinated human reaching layer (eyes/head lead -> torso lean -> opposite-arm counterbalance
 * -> smooth staggered finger curl -> continuous cubic-bezier wrist arc with organic breathing hold).
 * Eliminates hydraulic "forklift crane" hand motion and 1-frame boolean finger snaps.
 */
export function planReachActing(basePose, {
  frame = 0,
  startFrame = 0,
  peakStart = 34,
  peakEnd = 74,
  endFrame = 112,
  fps = 30,
  side = 'R',
  targetFingers = RELAXED_FINGERS,
  leadFrames = 7,
  torsoLean = 0.09,
  headYaw = 0.0,
  headPitch = 0.14,
  armReach = { raise: 0.22, out: 0.06, swing: 0.50, bend: 0.62, turn: -0.26 },
  holdBreath = 0.008,
} = {}) {
  const opp = side === 'R' ? 'L' : 'R';
  const sign = side === 'R' ? 1 : -1;
  const seconds = frame / fps;

  // Anticipation: head/eyes lead ahead of the arm and settle gently after retract.
  const headW = smooth01(frame, startFrame - leadFrames, peakStart - Math.round(leadFrames * 0.4))
    * (1 - smooth01(frame, peakEnd + 2, endFrame + leadFrames));
  const armW = smooth01(frame, startFrame, peakStart) * (1 - smooth01(frame, peakEnd, endFrame));
  const fingerW = smooth01(frame, startFrame + 5, peakStart + 6) * (1 - smooth01(frame, peakEnd - 2, endFrame - 6));

  // Subtle breathing drift during peak hold so the hand never freezes dead like a statue!
  const holdOsc = armW * Math.sin(seconds * 1.9);
  const srcArm = basePose.arms?.[side] ?? {};
  const srcOpp = basePose.arms?.[opp] ?? {};
  const srcF = Array.isArray(srcArm.fingers) && srcArm.fingers.length === 5 ? srcArm.fingers : RELAXED_FINGERS;

  const arms = {
    ...(basePose.arms ?? {}),
    [side]: {
      ...srcArm,
      raise: T.MathUtils.lerp(srcArm.raise ?? 0, armReach.raise, armW) + holdOsc * 0.012,
      out: T.MathUtils.lerp(srcArm.out ?? 0, armReach.out, armW),
      swing: T.MathUtils.lerp(srcArm.swing ?? 0, armReach.swing, armW) + holdOsc * 0.010,
      bend: T.MathUtils.lerp(srcArm.bend ?? 0, armReach.bend, armW) - holdOsc * 0.012,
      turn: T.MathUtils.lerp(srcArm.turn ?? 0, armReach.turn ?? -0.22, armW),
      fingers: lerpFingers(srcF, targetFingers, fingerW),
    },
    // Subtle opposite-shoulder counterbalance so the body feels connected, never a stiff turret.
    [opp]: {
      ...srcOpp,
      raise: (srcOpp.raise ?? 0) - 0.032 * armW,
      swing: (srcOpp.swing ?? 0) + 0.028 * armW,
      bend: (srcOpp.bend ?? 0) + 0.035 * armW,
    },
  };

  const pose = {
    ...basePose,
    tilt: (basePose.tilt ?? 0) + torsoLean * armW,
    yaw: (basePose.yaw ?? 0) + (headYaw + sign * 0.06) * headW,
    pitch: (basePose.pitch ?? 0) + headPitch * headW,
    arms,
  };

  /** Smooth C1 cubic Bezier arc from rest hand position to target, clearing tabletop rim cleanly. */
  function wristArc(startPos, targetPos, { clearY = null, arcOut = 0.055, arcUp = 0.075 } = {}) {
    const p0 = startPos.clone();
    const p3 = targetPos.clone();
    const safeTop = clearY != null ? Math.max(p0.y, p3.y, clearY) : Math.max(p0.y, p3.y);
    // Natural sweeping curve out-and-over instead of a rigid vertical forklift lift!
    const p1 = p0.clone().lerp(p3, 0.32);
    p1.y = Math.max(p1.y, safeTop + arcUp * 0.72);
    p1.x += sign * arcOut;
    const p2 = p0.clone().lerp(p3, 0.72);
    p2.y = Math.max(p2.y, safeTop + arcUp * 0.36);
    p2.x += sign * arcOut * 0.45;
    const curve = new T.CubicBezierCurve3(p0, p1, p2, p3);
    const pt = curve.getPoint(T.MathUtils.clamp(armW, 0, 1));
    pt.y += holdOsc * holdBreath;
    return pt;
  }

  return { pose, armW, headW, fingerW, wristArc };
}
