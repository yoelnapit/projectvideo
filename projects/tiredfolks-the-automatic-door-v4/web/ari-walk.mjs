import {MathUtils,Vector3} from './lib/three.module.js';
import {curve,s,p,g} from './door-motion.mjs';

const K=MathUtils.clamp,L=MathUtils.lerp,V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const X=[[0,3.91],[202,3.91],[220,3.68],[241,3.17],[262,2.59],[279,2.13],[300,1.64],[320,1.21],[343,.78],[363,.45],[384,.213],[407,.159],[423,.145],[448,.095],[474,-.062],[510,-.223],[548,-.284],[565,-.283],[606,-.283]];
const Z=[[0,-5.64],[202,-5.64],[220,-5.42],[241,-4.97],[262,-4.39],[279,-3.97],[300,-3.42],[320,-2.83],[343,-2.15],[363,-1.55],[384,-.943],[407,-.225],[423,.251],[448,1.000],[474,1.796],[510,2.887],[548,4.018],[565,4.290],[606,4.290]];
export const AriPlants={
 L:[216,244,273,302,330,359,388,417,446,476,506,535,562],
 R:[230,258,287,316,345,373,403,432,460,491,520,549,574]
};
export const arn=f=>{
 const F=K(f,207,557),dx=curve(X,F+5)-curve(X,F-5),dz=curve(Z,F+5)-curve(Z,F-5);
 return {x:curve(X,f),z:curve(Z,f),yaw:Math.atan2(dx,dz),speed:15*Math.hypot(curve(X,f+1)-curve(X,f-1),curve(Z,f+1)-curve(Z,f-1))};
};
export function calibrateAriFoot(actor){
 const mesh=actor.meshes.find(m=>m.material.name==='BootSole');
 if(!mesh)throw Error('Ari BootSole expected');
 actor.root.updateWorldMatrix(true,true);
 const q=actor.bones.footL.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
 const b=mesh.geometry.attributes.position,n=V(),actual=new Map();
 for(let i=0;i<b.count;i++){
  if(b.getX(i)>=0)continue;
  mesh.getVertexPosition(i,n).applyMatrix4(q);
  const k=Math.round(n.z*2500); if(!actual.has(k)||n.y<actual.get(k)[0])actual.set(k,[n.y,n.z]);
 }
 const cross=[...actual.values()];if(cross.length<20)throw Error('Ari sole cross-section calibration too sparse');
 return cross;
}
export function ariSolver(cross){
 const height=Math.min(...cross.map(v=>v[0])),heelPitch=-.119,toePitch=.235;
 function rocker(ang){
  const si=Math.sin(ang),co=Math.cos(ang), c=ang>=0?[height+.0055,.153]:[height+.0065,-.086];
  const ground=Math.min(...cross.map(([y,z])=>y*co-z*si));
  return {dy:height-ground,dz:c[1]*(1-co)-c[0]*si};
 }
 const at=(v,ang,tag)=>{
  const r=rocker(ang),x=v.x+Math.sin(v.yaw)*r.dz,z=v.z+Math.cos(v.yaw)*r.dz;
  return {flatX:v.x,flatZ:v.z,x,z,sole:r.dy,pitch:ang,yaw:v.yaw,grounded:true,phase:tag};
 };
 const candidate=(side,f,lead=4.2)=>{
  const u=arn(f+lead),v=arn(f),q=side==='L'?-1:1,d=.093+.008*K(v.speed,.1,1);
  return {x:u.x+q*d*Math.cos(v.yaw),z:u.z-q*d*Math.sin(v.yaw),yaw:v.yaw+q*.058};
 };
 const goals={};
 for(const side of ['L','R']){
  const fs=AriPlants[side],q=side==='L'?-1:1;
  goals[side]=[{f:-100,value:candidate(side,0,0),swing:-100},
    ...fs.map((f,i)=>({f,swing:f-(i%2?13.46:13.66),value:candidate(side,f,i===0?3:i===fs.length-1?0:f<325?6.45:6.42+.41*Math.sin(f*.081+(side==='L'?.7:2.1)))}))];
 }
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 const take=(side,f)=>{
   const steps=goals[side],i=Math.max(0,steps.findLastIndex(v=>v.f<=f)),last=steps[i],next=steps[i+1];
   if(!next)return at(last.value,0,'flat');
   const active=i>0&&dist(last.value,next.value)>.094;
   const toe=active?toePitch:0;
   const hp=i>0&&dist(last.value,steps[i-1].value)>.085?heelPitch:0;
   if(f<next.swing){
     const load=4.3+(side==='L'?.34:.02),unload=5.67+(side==='R'?.40:.16);
     const e=(n)=>.5-.5*Math.cos(Math.PI*K(n,0,1));
     if(f<last.f+load&&hp!==0)return at(last.value,hp*(1-e((f-last.f)/load)),'heel');
     if(f>next.swing-unload&&toe!==0)return at(last.value,toe*e((f-next.swing+unload)/unload),'toe');
     return at(last.value,0,'flat');
   }
   const a=at(last.value,toe,'toe'),b=at(next.value,heelPitch,'heel'),t=K((f-next.swing)/(next.f-next.swing),0,1);
   const d=dist(last.value,next.value),altitude=(next.f<321?.045:.0315)*K(.70+d*.49,.67,1.15);
   const u=curve([[0,0],[.18,.065],[.395,.320],[.63,.636],[.78,.831],[.91,.971],[1,1]],t);
   const ang=curve([[0,toe],[.18,.164],[.43,.061],[.68,-.059],[.87,-.106],[1,heelPitch]],t);
   const loft=altitude*Math.sin(Math.PI*t)**1.77+(next.f>322?.010*g(t,.78,.205)*Math.sin(Math.PI*t)**2:0),wa=L(a.yaw,b.yaw,s(t,0,1));
   const sideEase=(side==='L'?-1:1)*.009*Math.sin(Math.PI*t)**1.7;
   const r=rocker(ang);
   // Interpolate the boot's floor anchor and add the calibrated rotational offset.
   const floorX=L(last.value.x,next.value.x,u),floorZ=L(last.value.z,next.value.z,u);
   return {flatX:floorX,flatZ:floorZ,x:floorX+Math.sin(wa)*r.dz+sideEase*Math.cos(wa),
    z:floorZ+Math.cos(wa)*r.dz-sideEase*Math.sin(wa),sole:r.dy+loft,pitch:ang,yaw:wa,grounded:false,phase:'swing',loft,progress:t};
 };
 return f=>{
  const fs=AriPlants.L,idx=fs.findLastIndex(v=>v<=f);
  const whole=idx<0?(f-fs[0])/(fs[1]-fs[0]):idx>=fs.length-1?idx+(f-fs.at(-1))/29:idx+(f-fs[idx])/(fs[idx+1]-fs[idx]);
  const unit=curve(fs.map((k,j)=>[k,j]),f);
  const ph=2*Math.PI*(f<fs[0]||f>fs.at(-1)?whole:unit),the=Math.cos(ph-.28),q=Math.sin(ph-.19);
  const av=p(f,203,236,549,572),t=f/30;
  return {L:take('L',f),R:take('R',f),ph,opp:the*av,av,sway:(-.019*Math.cos(ph+.58)+.004*Math.sin(ph*2+.32))*av,
     pelvisRoll:(.032*Math.sin(ph+.16)+.004*Math.sin(2*ph+.35))*av, twist:.083*q*av,
     vertical:.0047*Math.cos(2*ph-.62)*av,
     lean:.042+(.013*Math.sin(2*ph-.41)+.005*Math.sin(ph+.22))*av,
     yaw:.039*Math.sin(ph-.50)*av,
     pitch:.010*Math.cos(2*ph-.20)*av,
     arm(side,base){
      const h=side==='R'?1:-1,k=(side==='R'?.17:-.04),h1=h*(.88*Math.cos(ph-.31+k)+.12*Math.cos(ph*2+.42))*av,lag=h*Math.sin(ph-.07+k)*av;
      const independent=(side==='R'?.021:.018)*Math.sin(t*3.27+h*.91)*av;
      return {...base,raise:base.raise+.026*Math.abs(h1)+independent, bend:.172+.118*Math.max(0,h1)+.028*Math.max(0,-lag),
        swing:(side==='R'?.251:.207)*h1+independent,turn:-.095+.125*lag,wave:-.027+.061*lag,pitch:.036*h1,
        fingers:[.22,.19,.26,.34,.42].map((a,j)=>a+.026*h1*Math.sin(j+.28))};
     }};
 };
}
