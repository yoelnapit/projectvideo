import * as T from './lib/three.module.js';
import { M, lerp, ramp } from './motion.js';

/** Timeline shots are contiguous half-open frame ranges with stable screen subjects. */
export function directShots(shots, frameCount) {
  if (!Number.isInteger(frameCount) || frameCount < 1 || !shots.length) throw Error('Empty shot plan.');
  let end = 0;
  const names = new Set();
  for (const shot of shots) {
    if (!shot.id || names.has(shot.id) || shot.from !== end
        || !Number.isInteger(shot.to) || shot.to <= shot.from
        || !Array.isArray(shot.required) || typeof shot.camera !== 'function') {
      throw Error('Invalid or discontinuous shot at frame ' + end);
    }
    names.add(shot.id);
    end = shot.to;
  }
  if (end !== frameCount) throw Error('Shot plan does not match picture duration.');
  return frame => {
    if (!Number.isInteger(frame)) throw RangeError('Expected an integer picture frame.');
    const shot = shots.find(shot => frame >= shot.from && frame < shot.to);
    if (!shot) throw RangeError('Picture frame outside shot plan: ' + frame);
    return shot;
  };
}

/** Each foot stays on the last landing until the next authored swing starts. */
export function groundTrack(start, landings, {swingSoftness=0}={}) {
  if(!(Number.isFinite(swingSoftness)&&swingSoftness>=0&&swingSoftness<=1))throw Error('Swing softness must be in [0,1].');
  const ease=u=>lerp(M.smooth(u),u**4*(35+u*(-84+u*(70-20*u))),swingSoftness);
  const valid = point => point?.length === 3 && point.every(Number.isFinite);
  if (!valid(start) || landings.some(({from, at, sole, lift, apex = .5}, i) =>
    !Number.isInteger(from) || !Number.isInteger(at) || from < (i ? landings[i - 1].at : 0)
    || at <= from || !(lift >= 0 && Number.isFinite(lift))
    || !(apex > 0 && apex < 1) || !valid(sole))) {
    throw Error('Invalid planted-foot track.');
  }
  return frame => {
    let previous = start;
    for (const {from, at, sole, lift, apex = .5} of landings) {
      if (frame <= from) return {sole: previous.slice(), planted: true};
      if (frame < at) {
        const phase = ramp(frame, from, at);
        const u = ease(phase);
        const point = previous.map((value, axis) => lerp(value, sole[axis], u));
        // Keep ground clearance even when the destination is on a higher tread.
        const heightPhase = phase <= apex ? phase/apex : (1-phase)/(1-apex);
        point[1] += lift * ease(heightPhase);
        return {sole: point, planted: false};
      }
      previous = sole;
    }
    return {sole: previous.slice(), planted: true};
  };
}

/** Find the canvas point with the same perspective projection as a world contact. */
export function projectContactToCard(point,camera,card,{width,height}){
  card.updateWorldMatrix(true,false);
  const eye=card.worldToLocal(camera.getWorldPosition(new T.Vector3()));
  const aim=card.worldToLocal(new T.Vector3(...point));
  const delta=aim.z-eye.z;
  if(Math.abs(delta)<1e-9)throw Error('Contact ray parallel to illustration card.');
  const t=-eye.z/delta;
  if(t<=0)throw Error('Contact projects behind the camera.');
  const local=eye.lerp(aim,t);
  const geo=card.geometry.parameters;
  return {x:width*(.5+local.x/geo.width),y:height*(.5-local.y/geo.height),
    projected:card.localToWorld(local.clone())};
}

/** Use the same swing interval for toe heading and planted world location. */
export function plantedHeading(initial, landings) {
  return frame=>{
    let held=initial;
    for(const {from,at,heading} of landings){
      if(frame<=from)return held;
      const delta=Math.atan2(Math.sin(heading-held),Math.cos(heading-held));
      if(frame<at)return held+delta*M.smooth(ramp(frame,from,at));
      held+=delta;
    }
    return held;
  };
}

function visibleTo(object, camera) {
  if (!object) return true;
  if (!object.layers.test(camera.layers)) return false;
  for (let node = object; node; node = node.parent) if (!node.visible) return false;
  return true;
}

/** Check named screen anchors and cast a ray against designated solid blockers. */
export function inspectShot(shot, camera, subjects, blockers = [], {margin=.035, tolerance=.018}={}) {
  const problems = [];
  const ray = new T.Raycaster();
  ray.layers.mask = camera.layers.mask;
  camera.updateWorldMatrix(true, false);
  const origin = camera.getWorldPosition(new T.Vector3());
  const obstacles = blockers.filter(o => visibleTo(o, camera));
  for (const obstacle of obstacles) obstacle.updateWorldMatrix(true, false);
  for (const name of shot.required) {
    const subject = subjects[name];
    if (subject?.point?.length !== 3 || !subject.point.every(Number.isFinite)
        || subject.visible === false || !visibleTo(subject.object, camera)) {
      problems.push(name + ' missing');
      continue;
    }
    const point = new T.Vector3(...subject.point);
    const clip = point.clone().project(camera);
    if (point.clone().applyMatrix4(camera.matrixWorldInverse).z >= -camera.near
        || Math.abs(clip.x) > 1 - margin || Math.abs(clip.y) > 1 - margin || clip.z > 1) {
      problems.push(name + ' outside safe frame');
      continue;
    }
    const toward = point.clone().sub(origin);
    ray.set(origin, toward.clone().normalize());
    ray.near = camera.near;
    ray.far = toward.length() - tolerance;
    const hit = ray.intersectObjects(obstacles, false)[0];
    if (hit) problems.push(name + ' occluded by ' + (hit.object.name || 'solid'));
  }
  return problems;
}
