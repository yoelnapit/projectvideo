import {curve,s,p,path as inherited,footPath as inheritedFeet} from './door-motion.mjs';

const pivot=419, b0=inherited(0,pivot), f0=inheritedFeet(0,pivot);
const xx=[[419,b0.x],[426,-.805],[433,-.768],[440,-.639],[447,-.489],[455,-.355],[463,-.254],[469,-.224],[480,-.237],[495,-.244],[534,-.239],[562,-.255],[606,-.263]];
const zz=[[419,b0.z],[426,-.778],[433,-.768],[440,-.714],[447,-.655],[455,-.587],[463,-.503],[471,-.489],[482,-.513],[512,-.522],[547,-.537],[585,-.544],[606,-.547]];
const hh=[[419,b0.yaw],[426,.54],[439,.97],[446,.83],[455,.60],[463,.32],[476,.16],[490,.097],[524,.103],[559,.189],[588,.11],[606,.089]];
export const BentoFinish={shock:404,begin:419,close:458,brake:464,release:487,cut:491,turnAway:558};
export const BentoLastPlants=[{actor:0,side:'R',f:443},{actor:0,side:'L',f:463},{actor:0,side:'R',f:476}];
function settle(x,z,yaw){return {x,z,yaw,sole:0,pitch:0,grounded:true};}
const rest=(k)=>({...f0[k],grounded:true});
const clips={
 R:[{start:430,end:443,to:settle(-.407,-.647,.724),height:.073},
    {start:466,end:476,to:settle(-.094,-.648,.205),height:.035}],
 L:[{start:443.4,end:463,to:settle(-.302,-.428,.204),height:.066}]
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
