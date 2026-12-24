import * as T from './lib/three.module.js';
const V=()=>new T.Vector3(), names=['thumb','index','middle','ring','little'];
// The grip is calibrated in anatomical palm space, before projecting it onto either actual handle.
export function calibrateGrip(hand,rad){
 const P=hand.mesh.geometry.attributes.position,S=hand.mesh.geometry.attributes.skinIndex;
 const all=Object.fromEntries([...names,'palm'].map(n=>[n,[]]));
 for(let i=0;i<P.count;i+=13){const n=S.getX(i);if(n){all[names[Math.ceil(n/3)-1]].push(i);}
  else if(P.getY(i)>.009&&P.getY(i)<.057&&P.getZ(i)>.003)all.palm.push(i);}
 const u=V(); let seed=76931;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const initial={thumb:[.48,.55,.46,-.14,.46],index:[.57,.97,.82,-.035,.05],middle:[.61,1.00,.91,.014,0],ring:[.69,.96,.91,.07,0],little:[.75,.94,.88,.12,0]};
 function curve(q,y,z,n){
   const near=[],ranges=[Infinity,Infinity,0,0];let angle=0;
   for(const i of hand.zoneIds[n]){
    hand.mesh.getVertexPosition(i,u);
    const a=u.y-y,b=u.z-z,r=Math.hypot(a,b)-rad;
    if(r<ranges[0]){ranges[0]=r;angle=Math.atan2(b,a);}
    if(r>-.003&&r<.006)near.push(r);
   }
   for(const i of all[n]){
    hand.mesh.getVertexPosition(i,u);
    const a=u.y-y,b=u.z-z,g=Math.hypot(a,b)-rad;
    ranges[1]=Math.min(ranges[1],g);
   }
   return {n:ranges[0],core:ranges[1],angle,near:near.length};
 }
 const list=[];
 for(const Y of [.040,.046,.052,.058,.064,.070])for(const Z of [rad+.011,rad+.016,rad+.021]){
  hand.pose(initial);
  const p=curve(null,Y,Z,'palm');
  if(p.n>.009||p.core<-.006)continue;
  const out={},gr={...initial};let total=0;
  for(const [j,name] of names.entries()){
   let best=null;
   const splay=initial[name][3],turn=initial[name][4];
   for(let i=0;i<345;i++){
    let q;
    if(i===0)q=initial[name];
    else if(i<180)q=j===0?[.13+1.04*rand(),.10+1.11*rand(),.08+1.01*rand(),-.56+.70*rand(),-.22+1.13*rand()]:
      [.06+1.06*rand(),.36+1.21*rand(),.17+1.25*rand(),splay+(.08*rand()-.04),turn];
    else q=best.q.map((x,k)=>j===0||k<3?Math.max(k<3?.015:-.65,Math.min(k<3?1.52:.99,x+(rand()-.5)*(.60*(1-(i-180)/180)+.011))):x);
    hand.pose({...gr,[name]:q});
    const v=curve(q,Y,Z,name),theta=v.angle;
    // Distal pads must actually come around the cylinder opposite the palm.
    const side=j===0?Math.max(0,Math.cos(theta)+.19):Math.max(0,.20-Math.sin(theta));
    const penalty=6.2*Math.max(0,-v.core-.002)+2.1*Math.abs(v.n-.0007)+.024*side+.000035*Math.max(0,18-v.near)
      +.0009*(j===0?Math.abs(q[3]+.15):Math.abs(q[0]-.61)+Math.abs(q[1]-.99));
    if(!best||penalty<best.penalty)best={q,penalty,...v};
   }
   out[name]=best;gr[name]=best.q;total+=best.penalty;
  }
  hand.pose(gr);
  list.push({y:Y,z:Z,palm:p,gr,out,value:total+2*Math.abs(p.n-.0006)+3*Math.max(0,-p.core-.0015)});
 }
 return list.sort((a,b)=>a.value-b.value).slice(0,6);
}
