import {curve,s,p,path as inherited,footPath as inheritedFeet} from './door-motion.mjs';

const pivot=415, b0=inherited(0,pivot), f0=inheritedFeet(0,pivot);
const xx=[[415,b0.x],[419,-.688],[426,-.619],[435,-.493],[444,-.388],[453,-.27],[460,-.244],[480,-.244],[606,-.244]];
const zz=[[415,b0.z],[419,-.72],[426,-.691],[435,-.642],[444,-.573],[453,-.506],[460,-.49],[480,-.523],[606,-.523]];
const hh=[[415,b0.yaw],[419,.12],[426,.35],[435,.46],[444,.40],[453,.18],[468,.065],[606,.065]];
export const BentoFinish={shock:404,begin:419,close:458,brake:455,release:487,cut:491,turnAway:558};
export const BentoLastPlants=[{actor:0,side:'R',f:435},{actor:0,side:'L',f:453},{actor:0,side:'R',f:468}];
function settle(x,z,yaw){return {x,z,yaw,sole:0,pitch:0,grounded:true};}
const rest=(k)=>({...f0[k],grounded:true});
const clips={
 R:[{start:419,end:435,to:settle(-.278,-.766,.36),height:.053},
    {start:456,end:468,to:settle(-.084,-.63,.05),height:.033}],
 L:[{start:435.4,end:453,to:settle(-.391,-.459,.09),height:.055}]
};
const mix=(a,b,t)=>a+t*(b-a);
export const bentoNewPath=f=>f<pivot?inherited(0,f):({x:curve(xx,f),z:curve(zz,f),yaw:curve(hh,f)});
export function bentoNewFeet(f){
 if(f<pivot)return inheritedFeet(0,f);
 const y={L:rest('L'),R:rest('R'),sway:0,dip:0,phase:0};
 for(const k of ['L','R']){
  const v=k==='L'?-1:1;let prev=y[k];
  for(const {start,end,to,height} of clips[k]){
   if(f<start)break;
   if(f>=end){prev=to;continue;}
   const t=(f-start)/(end-start), arc=Math.sin(Math.PI*t)**1.67;
   const u=curve([[0,0],[.18,.060],[.43,.36],[.73,.824],[.93,.989],[1,1]],t),r=s(t,0,1);
   const sp=v*.015*arc,angle=mix(prev.yaw,to.yaw,r);
   prev={x:mix(prev.x,to.x,u)+sp*Math.cos(angle),z:mix(prev.z,to.z,u)-sp*Math.sin(angle), yaw:angle,sole:height*arc,pitch:.215*arc*(.90-1.84*t),grounded:false};
   y.sway+=arc*v;y.dip+=arc;y.phase+=arc*v;break;
  }
  y[k]=prev;
 }
 return y;
}
