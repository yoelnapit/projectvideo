import {cameraRail} from './camera-direction.js';
import {yAt} from './escalator.mjs';
const at=(frame,position,target,fov)=>{
 const drop=(yAt(target[2])-.025)*(1-.523/.443);
 position[1]+=drop;target[1]+=drop;
 return {frame,position,target,fov};
};
const path=keys=>cameraRail(keys);
const wide=path([
 at(0,[-6.08,3.00,.61],[.10,2.68,-1.98],53),
 at(44,[-5.89,2.96,.79],[.01,2.67,-1.79],51.2),
 at(91,[-5.70,2.91,.87],[.00,2.59,-1.57],49.3)]);
const arrest=path([
 at(92,[-2.49,2.880,.877],[.016,2.597,-.472],27.5),
 at(108,[-2.48,2.873,.881],[.02,2.594,-.558],27.85),
 at(135,[-2.48,2.874,.922],[.006,2.574,-.468],27.5)]);
const climb=path([
 at(136,[-3.73,3.02,.54],[.00,2.46,-.53],41.1),
 at(174,[-3.70,3.26,1.03],[.04,2.76,.00],40.5),
 at(223,[-3.61,3.66,1.86],[.01,3.14,.77],39.4),
 at(271,[-3.72,3.91,2.59],[.01,3.42,1.56],38.2),
 at(315,[-3.70,4.03,3.27],[.01,3.45,2.19],37.8)]);
const arrival=path([
 at(316,[-3.75,4.02,3.52],[.03,3.40,2.32],40.8),
 at(347,[-3.85,4.02,3.67],[.00,3.41,2.52],40.8),
 at(358,[-3.85,4.02,3.67],[.00,3.41,2.52],40.8)]);
const restartFace=path([
 at(365,[-2.83,3.745,3.23],[.025,3.620,2.890],28.2),
 at(380,[-2.80,3.731,3.21],[.012,3.621,2.903],28.2),
 at(407,[-2.80,3.731,3.21],[.012,3.621,2.903],28.2),
 at(455,[-2.80,3.731,3.21],[.012,3.621,2.903],28.2)]);
const exit=path([
 at(456,[-3.87,4.00,3.73],[.00,3.40,2.60],40.1),
 at(479,[-3.89,4.00,3.74],[.00,3.41,2.64],39.7),
 at(505,[-3.89,3.99,3.78],[.04,3.42,2.86],40.4),
 at(535,[-3.95,3.97,3.95],[.08,3.40,3.24],41.8)]);
const povArrest=path([
 at(112,[-.595,2.703,-1.046],[.082,1.740,-.03],43.5),
 at(124,[-.59,2.698,-1.036],[.073,1.725,.035],43.5)]);
const povRestart=path([
 at(348,[-.617,3.774,3.19],[.055,2.660,1.37],40.5),
 at(364,[-.619,3.772,3.21],[.043,2.645,1.38],40.5)]);
const main=[wide,arrest,climb,arrival,povRestart,restartFace,exit];
export const cuts=[0,92,136,316,348,365,456,536];
export const shotOf=f=>Math.max(0,cuts.findLastIndex(n=>n<=f&&n<536));
export function setShot(camera,f,variant){
 const id=shotOf(f), alternative=variant==='b', altStall=alternative&&f>=112&&f<=124;
 const mode=altStall?'pov':id===4&&!alternative?'pov':id===1||id===5?'face':'full';
 const move=altStall?povArrest:id===4&&alternative?arrival:main[id];move(camera,f);
 return {id,mode};
}