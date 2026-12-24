import * as T from './lib/three.module.js';
const C=T.MathUtils.clamp,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),L=T.MathUtils.lerp;
export const s=(f,a,b)=>T.MathUtils.smootherstep(f,a,b);
export const p=(f,a,b,c,d)=>s(f,a,b)*(1-s(f,c,d));
export const g=(f,x,w)=>Math.exp(-(((f-x)/w)**2));
export const curve=(keys,f)=>{
 if(f<=keys[0][0])return keys[0][1]; if(f>=keys.at(-1)[0])return keys.at(-1)[1];
 const j=keys.findIndex(k=>k[0]>=f),[x,a]=keys[j-1],[y,b]=keys[j],h=y-x,u=(f-x)/h;
 const slope=k=>k>0&&k<keys.length?(keys[k][1]-keys[k-1][1])/(keys[k][0]-keys[k-1][0]):0;
 const m=k=>{const a=slope(k),b=slope(k+1);return a*b<=0?0:Math.sign(a)*Math.min(2*Math.abs(a),2*Math.abs(b),Math.abs(a+b)*.5);};
 return (2*u**3-3*u*u+1)*a+(u**3-2*u*u+u)*h*m(j-1)+(-2*u**3+3*u*u)*b+(u**3-u*u)*h*m(j);
};
const bx=[[0,-.220],[14,-.200],[25,-.195],[40,-.218],[65,-.214],[84,-.180],[106,-.096],[124,-.094],[149,-.127],[173,-.165],[235,-.20],[271,-.210],[291,-.330],[321,-.695],[344,-.818],[365,-.846],[380,-.833],[398,-.813],[428,-.797],[460,-.831],[518,-.824],[563,-.855],[606,-.850]];
const bz=[[0,-1.292],[10,-.960],[19,-.679],[26,-.484],[30,-.459],[35,-.474],[45,-.505],[65,-.529],[80,-.547],[102,-.743],[117,-.818],[126,-.809],[136,-.718],[149,-.557],[157,-.487],[170,-.529],[244,-.504],[265,-.533],[290,-.653],[322,-.817],[349,-.785],[370,-.815],[394,-.777],[423,-.732],[460,-.804],[520,-.788],[570,-.815],[606,-.821]];
const bh=[[0,.097],[19,.023],[34,.055],[72,-.023],[112,.19],[138,.080],[162,-.14],[211,-.097],[235,-.103],[262,-.154],[277,-.187],[297,-.310],[315,-.311],[344,-.135],[363,.25],[375,.33],[391,.27],[417,.233],[451,.154],[489,.243],[540,.191],[580,.152],[606,.157]];
const ax=[[0,3.91],[205,3.91],[218,3.81],[233,3.57],[247,3.21],[260,2.75],[274,2.14],[285,1.70],[303,1.44],[341,.982],[372,.451],[400,.205],[428,.185],[455,.157],[485,.001],[516,-.214],[550,-.31],[606,-.33]];
const az=[[0,-5.64],[205,-5.64],[218,-5.53],[233,-5.39],[247,-5.24],[260,-5.11],[274,-4.83],[285,-4.57],[303,-3.98],[326,-3.018],[346,-2.206],[363,-1.620],[384,-.851],[401,-.211],[423,.652],[450,1.766],[480,2.797],[516,3.906],[552,4.30],[606,4.30]];
const ah=[[0,-.96],[242,-.96],[273,-.95],[297,-.49],[303,-.36],[347,-.42],[366,-.40],[394,-.11],[412,-.022],[440,-.049],[463,-.16],[515,-.19],[548,-.035],[606,0]];
const cfg=[{x:bx,z:bz,h:bh},{x:ax,z:az,h:ah}];
export const path=(i,f)=>({x:curve(cfg[i].x,f),z:curve(cfg[i].z,f),yaw:curve(cfg[i].h,f)});
export const leaves=f=>.852*(s(f,376,407)-s(f,432,458));
export const beats={stop:28,retryStop:155,check:[178,239],doorOpen:376,doorEnd:407,doorClose:432,doorClosed:458,ariAcross:419,lastBrake:464,finalRelease:487};
const phases=[
 {L:[[11,28],[81,102],[152,170],[285,302],[321,342],[352,364]],
  R:[[0,13],[33,50],[100,116],[128,153],[269,287],[301,320],[337,354]]},
 {L:[[203,218],[233,247],[260,274],[286,300],[313,327],[342,356],[369,384],[397,412],[425,440],[454,469],[483,499],[514,529],[543,558]],
  R:[[218,233],[247,260],[274,286],[300,314],[327,343],[356,370],[384,398],[412,426],[440,455],[469,484],[499,515],[529,544],[557,574]]}
];
const anchors=phases.map((ph,i)=>Object.fromEntries(Object.entries(ph).map(([side,r])=>{
 const dir=side==='L'?-1:1,sign=i?.107:.104;
 const q=path(i,0);
 const fixed=(x,z,yaw=0)=>({x,z,yaw,sole:0,pitch:0});
 const a=[fixed(q.x+dir*sign,q.z+(i?(side==='R'?.170:-.105):(side==='R'?-.178:.100)),q.yaw)];
 for(const [start,end] of r){
  const t=path(i,end),ahead=path(i,end+(i?7:6)),before=path(i,end-4),endId=r.at(-1)[1];
  let dx=ahead.x-before.x,dz=ahead.z-before.z; const l=Math.hypot(dx,dz);
  const step=Math.min(i?.186:.132,l*(i?.41:.34));
  if(l>1e-5){dx/=l;dz/=l;}else dx=dz=0;
  let x=t.x+dir*sign*Math.cos(t.yaw)+dx*step,z=t.z-dir*sign*Math.sin(t.yaw)+dz*step;
  let yaw=t.yaw+dir*.062;
  if(!i){
    if(end===13){x=-.081;z=-.673;yaw=.102;} if(end===28){x=-.306;z=-.319;yaw=-.13;} if(end===50){x=-.086;z=-.615;yaw=.060;}
    if(end===102){x=-.252;z=-.850;yaw=-.158;} if(end===116){x=.041;z=-.880;yaw=.096;}
    if(end===153){x=-.007;z=-.359;yaw=.075;} if(end===170){x=-.275;z=-.589;yaw=-.11;}
    if(end===287){x=-.091;z=-.713;yaw=-.16;} if(end===302){x=-.697;z=-.711;yaw=-.25;} if(end===320){x=-.478;z=-.911;yaw=-.23;} if(end===342){x=-.907;z=-.664;yaw=-.104;} if(end===354){x=-.718;z=-.830;yaw=.21;}
    if(end===364){x=-.928;z=-.695;yaw=.23;}
  }
  if(i&&side==='R'&&end===260){x-=.087;z+=.062;} if(i&&side==='L'&&end===274){x-=.074;z+=.057;} if(i&&side==='L'&&end===327){z+=.149;x-=.049;} if(i&&end===endId){x=t.x+dir*sign;z=t.z+(side==='L'?0:.056);}
  a.push(fixed(x,z,yaw));
 }
 return [side,a];
})));
export function footPath(i,f){
 const sums={sway:0,dip:0,phase:0};
 for(const side of ['L','R']){
  let foot=anchors[i][side][0],sideSign=side==='L'?-1:1;
  for(const [j,[start,end]] of phases[i][side].entries()){
   const next=anchors[i][side][j+1];if(f<=start)break;
   if(f>=end){foot=next;continue;}
   const t=C((f-start)/(end-start),0,1),arc=Math.sin(Math.PI*t)**1.52,step=T.MathUtils.smoothstep(t,0,1);
   const pace=Math.hypot(next.x-foot.x,next.z-foot.z),lift=(i?.055:end<=50?.052:end<=170?.036:.047)*C(.50+pace*1.50,.51,1.46);
   const stride=curve([[0,0],[.17,.04],[.4,.33],[.69,.81],[.90,.988],[1,1]],t);
   const yaw=L(foot.yaw,next.yaw,step);
   foot={x:L(foot.x,next.x,stride)+sideSign*arc*.015*Math.cos(yaw),z:L(foot.z,next.z,stride)-sideSign*arc*.015*Math.sin(yaw),yaw,
      sole:lift*arc,pitch:arc*(.178*g(t,.19,.227)-.133*g(t,.80,.19))};
   sums.sway+=arc*sideSign; sums.dip+=arc;
   sums.phase+=arc*sideSign;break;
  }
  sums[side]=foot;
 }
 return sums;
}
export const plants=phases.flatMap((v,i)=>Object.entries(v).flatMap(([side,r])=>r.map(([a,f])=>({actor:i,side,f})))).sort((a,b)=>a.f-b.f);
