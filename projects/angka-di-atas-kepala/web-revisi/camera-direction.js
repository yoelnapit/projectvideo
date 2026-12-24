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
