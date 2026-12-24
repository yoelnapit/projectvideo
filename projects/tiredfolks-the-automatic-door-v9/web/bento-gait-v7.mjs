import * as T from './lib/three.module.js';
import {curve,s,p,g} from './door-motion.mjs';
import {bentoNewFeet} from './bento-chase.mjs';
const C=T.MathUtils.clamp,L=T.MathUtils.lerp;
const schedule={L:[[11,28],[81,102],[152,170],[349,361],[371.3,383],[435.4,453]],R:[[0,13],[33,50],[102,117],[128,151],[361.2,371],[383.2,396],[419,435],[456,468]]};
const events=Object.entries(schedule).flatMap(([side,rows])=>rows.map(([a,f])=>({a,f,side}))).sort((l,r)=>l.f-r.f);
export function bentoArticulation(cross){
 const h=Math.min(...cross.map(v=>v[0]));
 const rocker=ang=>{
  const si=Math.sin(ang),co=Math.cos(ang),contact=ang>=0?[h+.005,.153]:[h+.006,-.087];
  return {dy:h-Math.min(...cross.map(([y,z])=>y*co-z*si)),dz:contact[1]*(1-co)-contact[0]*si};
 };
 return f=>{
  const raw=bentoNewFeet(f),result={...raw};let support=0,av=0;
  for(const side of ['L','R']){
   const row=schedule[side],base=raw[side];let pitch=0,active=0,swing=false,loft=0;
   for(const [a,b] of row){
    if(f>=a-4&&f<a){pitch=.095*s(f,a-4,a);active=s(f,a-4,a);}
    if(f>=a&&f<=b){const t=C((f-a)/(b-a),0,1);pitch=curve([[0,.095],[.22,.075],[.56,.018],[.85,-.045],[1,-.067]],t);loft=base.sole;swing=t>.001&&t<.999;active=1;support+=(side==='L'?1:-1)*Math.sin(Math.PI*t)**.75;}
    if(f>b&&f<=b+4.25){pitch=-.067*(1-s(f,b,b+4.25));active=1-s(f,b,b+4.25);}
   }
   // The swing lifts the sole above a calibrated heel or toe contact pivot.
   const r=rocker(pitch);
   result[side]={...base,flatX:base.x,flatZ:base.z,x:base.x+Math.sin(base.yaw)*r.dz,z:base.z+Math.cos(base.yaw)*r.dz,pitch,sole:Math.max(0,r.dy)+loft,grounded:!swing,loft};
   av=Math.max(av,active);
  }
  let i=events.findLastIndex(e=>e.f<=f);if(i<0)i=0;
  const a=events[i],b=events[Math.min(i+1,events.length-1)],phase=s(f,a.f,b.f||a.f+1),sign=a.side==='L'?-1:1;
  const next=b.side==='L'?-1:1;result.opp=L(sign,next,phase)*av;
  result.sway=support;result.av=av;
  return result;
 }
}