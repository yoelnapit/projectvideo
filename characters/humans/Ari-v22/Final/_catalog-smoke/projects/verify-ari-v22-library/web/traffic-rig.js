import * as T from './lib/three.module.js';
import {M,clamp,lerp} from './motion.js';
import {projectContactToCard} from './direction.js';

/** Lane motion is keyed in world space. A shot samples the same state as any other camera. */
export function vehicleTrack(keys){
  return time=>{
    const index=keys.findIndex(key=>key[0]>time);
    if(index===0)return keys[0].slice(1);
    if(index<0)return keys.at(-1).slice(1);
    const a=keys[index-1],b=keys[index],u=clamp((time-a[0])/(b[0]-a[0]),0,1);
    const travel=b[4]==='linear'?u:M.smooth(u);
    const yawDelta=Math.atan2(Math.sin(b[3]-a[3]),Math.cos(b[3]-a[3]));
    return [lerp(a[1],b[1],travel),lerp(a[2],b[2],travel),a[3]+yawDelta*travel];
  };
}

/** Conservative oriented footprint test. A hull includes wheels and mirror overhang. */
export function inspectTraffic(vehicles,margin=.035){
  const hulls=vehicles.map(({node,half,name,occupant})=>{
    node.updateWorldMatrix(true,false);
    const c=node.getWorldPosition(new T.Vector3()), q=node.getWorldQuaternion(new T.Quaternion());
    const axes=[[1,0,0],[0,0,1]].map(a=>new T.Vector3(...a).applyQuaternion(q));
    return {name,c,axes,half,occupant,node};
  });
  const issues=[];
  for(const h of hulls)if(!h.occupant||h.occupant.parent!==h.node||!h.occupant.visible)issues.push(h.name+' missing occupant');
  const extent=(h,axis)=>h.half.reduce((r,v,i)=>r+v*Math.abs(h.axes[i].dot(axis)),0);
  for(let i=0;i<hulls.length;i++)for(let j=i+1;j<hulls.length;j++){
    const a=hulls[i],b=hulls[j],delta=b.c.clone().sub(a.c);
    const separated=[...a.axes,...b.axes].some(axis=>Math.abs(delta.dot(axis))>=extent(a,axis)+extent(b,axis)+margin);
    if(!separated)issues.push(a.name+' intersects '+b.name);
  }
  return issues;
}

/** Resolve which direction a participant must look in the current drawing. */
export function screenEyeline(from,to,camera){
  const a=from.clone().project(camera),b=to.clone().project(camera);
  return {side:b.x<a.x?-1:1,look:clamp(Math.abs(b.x-a.x)*2.8,.28,1),lift:clamp((b.y-a.y)*.65,-.2,.2)};
}

export function projectVehicleContacts(node,sockets,camera,card,pixels){
  return Object.fromEntries(Object.entries(sockets).map(([name,xyz])=>{
    const world=node.localToWorld(new T.Vector3(...xyz));
    const p=projectContactToCard(world.toArray(),camera,card,{width:pixels[0],height:pixels[1]});
    return [name,{world,ink:[p.x,p.y]}];
  }));
}
