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
const bx=[[0,-0.22],[14,-0.2],[28,-0.195],[50,-0.205],[80,-0.202],[117,-0.19],[170,-0.2],[325,-0.2],[343,-0.2],[350,-0.21],[359,-0.29],[365,-0.37],[373,-0.43],[381,-0.55],[389,-0.63],[396,-0.69],[419,-0.69],[606,-0.69]];
const bz=[[0,-1.292],[10,-0.96],[19,-0.679],[26,-0.484],[30,-0.459],[43,-0.5],[65,-0.51],[80,-0.52],[102,-0.6],[117,-0.655],[126,-0.655],[140,-0.61],[154,-0.515],[170,-0.525],[325,-0.525],[343,-0.525],[355,-0.55],[366,-0.60],[378,-0.66],[396,-0.72],[419,-0.72],[606,-0.72]];
const bh=[[0,0.06],[28,0.015],[50,0.015],[80,0.012],[117,0.02],[170,0.025],[325,0.025],[337,0.20],[347,0.54],[356,0.52],[366,0.30],[381,0.08],[395,0.025],[419,0.025],[606,0.025]];
const ax=[[0,3.91],[205,3.91],[218,3.81],[233,3.57],[247,3.21],[260,2.75],[274,2.14],[285,1.70],[303,1.44],[341,.982],[372,.451],[400,.205],[428,.185],[455,.157],[485,.001],[516,-.214],[550,-.31],[606,-.33]];
const az=[[0,-5.64],[205,-5.64],[218,-5.53],[233,-5.39],[247,-5.24],[260,-5.11],[274,-4.83],[285,-4.57],[303,-3.98],[326,-3.018],[346,-2.206],[363,-1.620],[384,-.851],[401,-.211],[423,.652],[450,1.766],[480,2.797],[516,3.906],[552,4.30],[606,4.30]];
const ah=[[0,-.96],[242,-.96],[273,-.95],[297,-.49],[303,-.36],[347,-.42],[366,-.40],[394,-.11],[412,-.022],[440,-.049],[463,-.16],[515,-.19],[548,-.035],[606,0]];
const cfg=[{x:bx,z:bz,h:bh},{x:ax,z:az,h:ah}];
export const path=(i,f)=>({x:curve(cfg[i].x,f),z:curve(cfg[i].z,f),yaw:curve(cfg[i].h,f)});
export const leaves=f=>.852*(s(f,376,407)-s(f,432,458));
export const beats={stop:28,retryStop:155,check:[178,239],doorOpen:376,doorEnd:407,doorClose:432,doorClosed:458,ariAcross:419,lastBrake:464,finalRelease:487};
const phases=[
 {L:[[11,28],[81,102],[152,170],[349,361],[371.3,383]],
  R:[[0,13],[33,50],[102,117],[128,151],[361.2,371],[383.2,396]]},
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
    if(end===13){x=-.081;z=-.673;yaw=.102;} if(end===28){x=-.306;z=-.374;yaw=-.10;} if(end===50){x=-.086;z=-.497;yaw=.055;}
    if(end===102){x=-.302;z=-.646;yaw=-.025;} if(end===117){x=-.087;z=-.695;yaw=.045;}
    if(end===151){x=-.086;z=-.467;yaw=.027;} if(end===170){x=-.302;z=-.551;yaw=-.035;}
    if(end===361){x=-.524;z=-.598;yaw=.22;} if(end===371){x=-.321;z=-.654;yaw=.18;} if(end===383){x=-.790;z=-.689;yaw=.11;} if(end===396){x=-.578;z=-.752;yaw=.08;}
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
