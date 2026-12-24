import * as T from './lib/three.module.js';
import { continuousTrack } from './motion.js';

/** A single same-shot rail with a shared clock for framing and position. */
export function cameraRail(keys) {
  if(!keys.length)throw Error('Camera rail needs keys.');
  const position=[0,1,2].map(i=>continuousTrack(keys.map(k=>[k.frame,k.position[i]])));
  const target=[0,1,2].map(i=>continuousTrack(keys.map(k=>[k.frame,k.target[i]])));
  const lens=continuousTrack(keys.map(k=>[k.frame,k.fov]));
  return (camera,frame)=>{
    camera.position.set(...position.map(track=>track(frame)));
    camera.lookAt(...target.map(track=>track(frame)));
    camera.fov=lens(frame);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };
}

/** Verify coverage for a rectangular opaque polygon, given its ordered world corners. */
export function coversFrame(camera, corners, overscan=.02) {
  camera.updateWorldMatrix(true,false);
  const points=corners.map(p=>new T.Vector3(...p).applyMatrix4(camera.matrixWorldInverse));
  if(points.length!==4||points.some(p=>p.z>=-camera.near||p.z<=-camera.far))return false;
  const projected=points.map(p=>p.applyMatrix4(camera.projectionMatrix));
  const cross=(a,b,x,y)=>(b.x-a.x)*(y-a.y)-(b.y-a.y)*(x-a.x);
  const turns=projected.map((a,i)=>{
    const b=projected[(i+1)%4], c=projected[(i+2)%4];
    return cross(a,b,c.x,c.y);
  });
  if(!turns.every(v=>v>1e-8)&&!turns.every(v=>v< -1e-8))return false;
  const s=1+overscan;
  return [[-s,-s],[s,-s],[s,s],[-s,s]].every(([x,y])=>{
    const sides=projected.map((a,i)=>{
      const b=projected[(i+1)%4];
      return cross(a,b,x,y);
    });
    return sides.every(v=>v>=0)||sides.every(v=>v<=0);
  });
}

import { inspectShot } from './direction.js';

// Vertical field of view, dolly fraction, horizontal arc in degrees, elevation.
const coverage = {
  establish: [42, .055, 6, 8],
  dialogue: [31, 0, 0, 2],
  reaction: [24, .11, 2, 0],
  reveal: [35, .08, 13, 4],
  insert: [26, .045, 0, 16],
  farewell: [37, -.16, -5, 6],
};

function compose(camera, subjects, plan, progress, blockers) {
  const {fov, yaw, arc, elevation, dolly, margin, lead, focusOn} = plan;
  const points = Object.values(subjects).map(s => new T.Vector3(...s.point));
  if (!points.length || points.some(p => !p.toArray().every(Number.isFinite))) {
    throw Error('Expected finite world anchors for camera direction');
  }
  const center = new T.Box3().setFromPoints(points).getCenter(new T.Vector3());
  const beat = T.MathUtils.smootherstep(progress, 0, 1);
  const azimuth = T.MathUtils.degToRad(yaw + arc * (beat - .5));
  const polar = T.MathUtils.degToRad(90 - elevation);
  const back = new T.Vector3().setFromSphericalCoords(1, polar, azimuth);
  const right = new T.Vector3().crossVectors(camera.up, back).normalize();
  const up = new T.Vector3().crossVectors(back, right);
  const tangent = Math.tan(T.MathUtils.degToRad(fov/2)) / camera.zoom;
  const safeX = tangent * camera.aspect * (1 - margin - Math.abs(lead));
  const safeY = tangent * (1 - margin);
  let distance = plan.minDistance;
  for (const point of points) {
    const offset = point.clone().sub(center);
    distance = Math.max(distance, offset.dot(back) + Math.max(
      camera.near * 2, Math.abs(offset.dot(right))/safeX, Math.abs(offset.dot(up))/safeY));
  }
  // Leave room for the whole move even at the tight end of the dolly.
  distance *= 1 + Math.max(0, dolly) - dolly * beat;
  center.addScaledVector(right, lead * tangent * camera.aspect * distance);
  camera.position.copy(center).addScaledVector(back, distance);
  camera.lookAt(center);
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  const required = Object.keys(subjects);
  const issues = inspectShot({required}, camera, subjects, blockers, {margin:margin*.5});
  const focusPoint = name => {
    if (!subjects[name]) throw Error('Unknown focus anchor: '+name);
    return -new T.Vector3(...subjects[name].point).applyMatrix4(camera.matrixWorldInverse).z;
  };
  const focus = focusOn ? focusPoint(focusOn) : distance;
  const rack = plan.rackTo ? T.MathUtils.smootherstep(progress,.3,.74) : 0;
  return {issues, distance, focus:plan.rackTo ? T.MathUtils.lerp(focus,focusPoint(plan.rackTo),rack) : focus};
}

// Choose once per shot. Samples are world-space snapshots, never live pose mutations.
export function planShot(camera, samples, options={}) {
  const {intent='establish', angles=[0,-24,24,-45,45], side=0, blockers=[]} = options;
  if (!Object.hasOwn(coverage,intent) || !samples.length || !angles.length) throw Error('Invalid shot plan');
  const [fov,dolly,arc,elevation] = coverage[intent];
  const plan = {fov,dolly,arc,elevation,margin:.13,lead:0,minDistance:.65,...options};
  if (!(plan.margin>0 && plan.margin+Math.abs(plan.lead)<1 && plan.fov>0 && plan.fov<150 &&
        plan.minDistance>0 && Math.abs(plan.elevation)<89 && Math.abs(plan.arc)<180 &&
        Math.abs(plan.dolly)<1 && [-1,0,1].includes(side))) throw Error('Invalid framing constraints');
  const probe = camera.clone(false);
  let best;
  const tried=[]
  for (const yaw of angles) {
    if (!Number.isFinite(yaw)) throw Error('Invalid camera angle');
    // side refers to the sign of camera Z relative to a world-X action line.
    const axisAngle = Math.acos(T.MathUtils.clamp(side*Math.cos(T.MathUtils.degToRad(yaw)),-1,1));
    if (side && axisAngle + T.MathUtils.degToRad(Math.abs(plan.arc)/2) >= Math.PI/2) continue;
    const candidate = {...plan,yaw};
    // Fix the minimum fit for the entire arc to avoid breathing as silhouettes move.
    for (const [i,subjects] of samples.entries()) {
      const times = samples.length===1 ? [0,.5,1] : [i/(samples.length-1)];
      for(const t of times) {
        const fit=compose(probe,subjects,{...candidate,dolly:0},t,[]);
        candidate.minDistance=Math.max(candidate.minDistance,fit.distance);
      }
    }
    // Preserve a three-quarter view when coverage and eye separation are comparable.
    const preferred=options.preferredAngle ?? (intent==='insert'?0:intent==='reaction'?16:24)
    let score = Math.abs(Math.abs(yaw)-preferred)*.002;
    for (const [i,subjects] of samples.entries()) {
      const t = samples.length===1 ? .5 : i/(samples.length-1);
      if(samples.length===1) for(const edge of [0,.25,.75,1]){
        score+=100*compose(probe,subjects,candidate,edge,blockers).issues.length
      }
      const result = compose(probe,subjects,candidate,t,blockers);
      score += result.issues.length * 100;
      const faces = Object.values(subjects).filter(s=>s.face).map(s=>{
        const p=new T.Vector3(...s.point).project(probe);
        return new T.Vector2(p.x,p.y);
      });
      for (const [index,p] of faces.entries()) {
        for (const other of faces.slice(index+1)) score += Math.max(0,.52-p.distanceTo(other));
      }
    }
    if(Number.isFinite(options.previousYaw)){
      const gap=Math.abs(T.MathUtils.euclideanModulo(yaw-options.previousYaw+180,360)-180)
      score+=.15*Math.max(0,1-gap/30)
    }
    tried.push({yaw,score})
    if (!best || score<best.score) best={score, yaw, candidate};
  }
  if(!best&&options.autoRepair&&plan.arc){
    const retry=planShot(camera,samples,{...options,autoRepair:false,arc:0,dolly:0})
    return {...retry,repaired:true,originalScore:null}
  }
  if (!best) throw Error('No angle respects the action line');
  if(best.score>=100&&options.autoRepair){
    const retry=planShot(camera,samples,{...options,autoRepair:false,dolly:0,arc:0,margin:Math.min(.29,plan.margin+.045)})
    if(retry.score<best.score)return {...retry,repaired:true,originalScore:best.score}
  }
  return {
    tried,score:best.score,repaired:false,
    yaw:best.yaw,
    apply(target,subjects,progress,solids=blockers) {
      return compose(target,subjects,best.candidate,progress,solids);
    }
  };
}
