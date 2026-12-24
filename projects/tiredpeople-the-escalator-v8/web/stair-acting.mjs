import * as T from './lib/three.module.js';
import {START,TOP,LAND,COMB,P,moveAt,yAt,stairZ} from './escalator.mjs';
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), ss=(x,a=0,b=1)=>T.MathUtils.smootherstep(x,a,b),lerp=T.MathUtils.lerp,pi=Math.PI;
const times=[123,151,176,200,223,247,272,299,325,351,372];
export const CONTACTS=times.slice(1);
const heights=z=>z>=COMB?LAND+.001:yAt(z)+.002;
const footZ=i=>i===8?2.595:i===9?2.885:i===10?2.940:i===6?stairZ(i)-.044:stairZ(i);
const cy=[heights(footZ(0)),...Array.from({length:10},(_,i)=>(heights(footZ(i))+heights(footZ(i+1)))*.5)];
const cz=[START,...Array.from({length:10},(_,i)=>(footZ(i)+footZ(i+1))*.5)];
function locomote(t,i,vals){
 const dt=times[i+1]-times[i],sec=j=>(vals[j+1]-vals[j])/(times[j+1]-times[j]);
 const d=j=>{if(j===0||j===10)return 0;const a=sec(j-1),b=sec(j);return a*b>0?2*a*b/(a+b):0;};
 const t2=t*t,t3=t2*t;return (2*t3-3*t2+1)*vals[i]+(t3-2*t2+t)*dt*d(i)+(-2*t3+3*t2)*vals[i+1]+(t3-t2)*dt*d(i+1);
}
export function calibrate(B,drive){
 const segments={L:[],R:[]};
 const boot=B.meshes.filter(m=>/BootSole/.test(m.material?.name));
 if(!boot.length)throw Error('Missing native sole mesh');
 drive({feet:{L:{},R:{}}});B.root.updateMatrixWorld(true);
 const rest={L:B.bones.footL.getWorldPosition(v()),R:B.bones.footR.getWorldPosition(v())},sc=B.profile?.scale??1;
 for(const m of boot){
  const n=m.geometry.attributes.position.count;
  for(let i=0;i<n;i+=2){
   const p=m.localToWorld(m.getVertexPosition(i,v())),side=p.x<0?'L':'R';
   if(p.distanceTo(rest[side])<.32*sc)segments[side].push({m,i,p});
  }
 }
 for(const s of ['L','R']){
  const a=segments[s],low=Math.min(...a.map(x=>x.p.y)); 
  if(!Number.isFinite(low))throw Error('Failed to calibrate native boot '+s);
  const ground=a.filter(x=>x.p.y<low+.0125*sc);
  segments[s]=ground;
 }
 const lows=Object.fromEntries(Object.entries(segments).map(([s,g])=>[s,Math.min(...g.map(x=>x.p.y))]));
 const dz=(side,angle)=>{
  let low=Infinity;
  const sn=Math.sin(angle),co=Math.cos(angle),ankle=rest[side];
  for(const {p} of segments[side])low=Math.min(low,ankle.y+(p.y-ankle.y)*co-(p.z-ankle.z)*sn);
  return low;
 };
 const skinned=side=>segments[side].map(({m,i})=>m.localToWorld(m.getVertexPosition(i,v())));
  const edge={};
 for(const s of ['L','R'])edge[s]={toe:segments[s].reduce((a,b)=>a.p.z>b.p.z?a:b),heel:segments[s].reduce((a,b)=>a.p.z<b.p.z?a:b)};
 const pivot=(s,ang,cap)=>{
  const d=edge[s][cap].p.clone().sub(rest[s]);return d.z-d.y*Math.sin(ang)-d.z*Math.cos(ang);
 };
 const contact=(s,cap)=>edge[s][cap].m.localToWorld(edge[s][cap].m.getVertexPosition(edge[s][cap].i,v()));
 return {lows,dz,skinned,pivot,contact,counts:Object.values(segments).map(x=>x.length)};
}
function cruise(t,a,b){
 const s=T.MathUtils.clamp((t-a)/(b-a),0,1),k=.285;
 const area=x=>x**3-.5*x**4;
 return s<k?k*area(s/k)/(1-k):s>1-k?1-k*area((1-s)/k)/(1-k):(s-.5*k)/(1-k);
}
function walkTargets(f,shoe){
 let i=0;
 while(i<times.length-2&&f>=times[i+1])i++;
 const t=T.MathUtils.clamp((f-times[i])/(times[i+1]-times[i]),0,1);
 const s=i%2?'L':'R',o=i%2?'R':'L',old=Math.max(0,i-1),held=i,goal=i+1;
 const z0=footZ(old)+(old===0?(s==='L'?.042:-.025):0),z1=footZ(goal),zh=footZ(held),y0=heights(footZ(old)),y1=heights(z1),yh=heights(zh);
 // Shift onto the other boot first; then pivot around the toe before releasing.
 // The forward pass starts after lift, and the foot rotates onto a held heel.
 const flat=i>=8, u=cruise(t,i===1?.270:s==='L'?.204:.191,flat?.870:.899),z=lerp(z0,z1,u);
 const toeAngle=(flat?.175:s==='L'?i===1?.214:.246:.203)*ss(t,.022,s==='L'?.143:.125)*(1-ss(t,.144,s==='L'?.452:.397));
 const heelAngle=-(flat?.134:.128)*ss(t,.643,.860)*(1-ss(t,.891,.990));
 const pitch=toeAngle+heelAngle;
 const toeHold=1-ss(t,.131,.291),heelHold=ss(t,.835,.891);
 const rollZ=toeHold*shoe.pivot(s,pitch,'toe')+heelHold*shoe.pivot(s,pitch,'heel');
 const yEarly=(i===0?lerp(y0,y1,ss(t,.129,.466)):lerp(y0,yh,ss(t,.129,i===1?.446:.451))+(y1-yh)*ss(t,.310,.667));
 const clearance=(flat?.050:i>=5?.060:i===1?.082:.069)*ss(t,.133,i===1?.424:.397)*(1-ss(t,.659,.903));
 const isToe=t<=.129,isHeel=t>=.904;
 const feet={};
 feet[s]={z:z+rollZ,zRef:z,y:yEarly+clearance,pitch,rollZ,contact:isToe?'toe':isHeel?'heel':'swing',
   plant:isToe||isHeel,lift:isToe||isHeel?0:Math.max(.017,clearance)};
 feet[o]={z:zh+(held===0?.042:0),zRef:zh+(held===0?.042:0),y:yh,pitch:0,rollZ:0,contact:'full',plant:true,lift:0};
 const zBody=locomote(t,i,cz)+(flat?.009:.022+.005*Math.sin(i*1.61))*Math.sin(pi*t)**2;
 const yBody=locomote(t,i,cy)+(flat?.004:.009)*Math.sin(pi*t)**2;
 const load=(o==='R'?1:-1)*(flat?.62:1)*ss(t,.00,flat?.224:.205)*(1-ss(t,.64,1));
 const coast=ss(f,123,149)*(1-ss(f,344,372));
 return {feet,zBody,yBody,t,i,load,coast};
}

const leaveTimes=[471,501,529,560];
const endFoot={R:[footZ(9),3.271,3.972],L:[footZ(10),3.624]};
function endWalk(f,shoe){
 let i=0;while(i<2&&f>=leaveTimes[i+1])i++;
 const t=T.MathUtils.clamp((f-leaveTimes[i])/(leaveTimes[i+1]-leaveTimes[i]),0,1);
 const s=i%2?'L':'R',o=i%2?'R':'L',y=LAND+.001,rank=i===2?1:0;
 const a=endFoot[s][rank],b=endFoot[s][rank+1],st=endFoot[o][i===0?0:1];
 const t0=i===0?.176:.122,t1=.896;
 const up=ss(t,.142,.405),dn=1-ss(t,.565,t1),step=cruise(t,t0,t1);
 const toe=(i===0?.112:.192)*ss(t,.013,.132)*(1-ss(t,.150,.448));
 const heel=-.126*ss(t,.64,.888)*(1-ss(t,.902,.995)),pitch=toe+heel;
 const rollZ=shoe.pivot(s,pitch,'toe')*(1-ss(t,.125,.284))+shoe.pivot(s,pitch,'heel')*ss(t,.832,.902);
 const height=(i===0?.042:.061)*up*dn,mode=t<=.141?'toe':t>=t1?'heel':'swing';
 const feet={[s]:{z:lerp(a,b,step)+rollZ,zRef:lerp(a,b,step),y:y+height,pitch,rollZ,contact:mode,plant:mode!=='swing',lift:mode==='swing'?height:0},
   [o]:{z:st,zRef:st,y,pitch:0,rollZ:0,contact:'full',plant:true,lift:0}};
 const easeStart=ss(f,462,491),load=(o==='R'?1:-1)*.64*ss(t,0,.22)*(1-ss(t,.62,1));
 const fElapsed=Math.max(0,f-471),vMax=.01095;
 const tVel=.5+.5*easeStart;
 const gz=(footZ(9)+footZ(10))*.5 + vMax*fElapsed*(.37+.63*ss(f,471,504))+.017*Math.sin(Math.PI*t)**2;
 return {feet,zBody:gz,yBody:y,t,i:10+i,load,coast:ss(f,466,501),end:true};
}
export function stairPerformance(f,B,shoe,tracker,engine,guide=null){
 const {standingPose,naturalWalkPose,blinkAt}=engine;
 const neutral=standingPose(B,f,{fps:30,index:0,seed:4813}),scale=B.profile?.scale??1;
 const os=moveAt(Math.min(f,93)), start=START+os, yd=yAt(start)+.002;
 const moving=f>=123&&f<372, leaving=f>=471, W=moving?walkTargets(f,shoe):leaving?endWalk(f,shoe):null;
 const finalR=footZ(9),finalL=footZ(10), finalZ=(finalR+finalL)*.5;
 const floors=f<123?{R:{z:start-.025,y:yd,pitch:0,plant:true,lift:0},L:{z:start+.042,y:yd,pitch:0,plant:true,lift:0}}:
  W?.feet??{R:{z:finalR,y:heights(finalR),pitch:0,plant:true,lift:0},L:{z:finalL,y:heights(finalL),pitch:0,plant:true,lift:0}};
 const base=W?.yBody??(f<123?yd:LAND+.001),z=W?.zBody??(f<123?start:finalZ);
 B.root.position.set(0,base,z);
 const feet={};
 for(const [side,F] of Object.entries(floors)){
  feet[side]={z:(F.z-z)/scale,lift:(F.y-base-shoe.dz(side,F.pitch)+.0018)/scale,pitch:F.pitch,out:.003};
 }
 const phase=W?(W.i+W.t):10;
 const n=moving?naturalWalkPose({...tracker,f:phase*100,startFrame:0,endFrame:1000,steps:10,armSwing:.38,mood:'neutral'}):leaving?naturalWalkPose({...tracker,f:(phase-10)*100,startFrame:0,endFrame:300,steps:3,armSwing:.24,mood:'neutral'}):neutral;
 const coast=W?.coast??0, flight=ss(f,125,150)*(1-ss(f,316,350)),load=W?.load??0;
 const inertia=ss(f,82,93)*(1-ss(f,95,111));
 const pop=ss(f,92,98)*(1-ss(f,115,128));
 const part=ss(f,96,101)*(1-ss(f,105,113)),fixedResolve=ss(f,114,129)*(1-ss(f,138,158));
 const stopTurn=ss(f,90,104)*(1-ss(f,111,133));
 const inspect=ss(f,93,108)*(1-ss(f,112,129));
 const stepPrep=ss(f,107,127)*(1-ss(f,130,145));
 const lookUp=ss(f,111,127)*(1-ss(f,133,165));
 const motorEar=ss(f,341,350)*(1-ss(f,355,373));
 const notice=ss(f,344,354)*(1-ss(f,358,371));
 const checkBack=ss(f,344,373)*(1-ss(f,448,482));
 const eyesBack=ss(f,340,352)*(1-ss(f,447,473));
 const release=ss(f,369,417),exhale=ss(f,413,430)*(1-ss(f,441,461));
 const tired=ss(f,391,421)*(1-ss(f,450,478));
 const skepticism=ss(f,371,384)*(1-ss(f,445,466)), breathOut=ss(f,417,435)*(1-ss(f,443,463));
  const elbowFollow=Math.sin(phase*pi-.58),breath=Math.sin(f*.112+.48),sub=Math.sin(f*.081+1.25);
 // Torso moves into the supporting hip before either shoulder lets the forearm pass.
 // Left/right keep separate lag and size so elbows do not read as an alternating clock.
 const leavingEffort=ss(f,467,503), effort=ss(f,119,148)*(1-ss(f,312,356))+.77*leavingEffort, forwardIntent=ss(f,112,137)*(1-ss(f,311,347))+.25*leavingEffort;
 const pelvisClock=phase*pi-.12, transfer=Math.sin(pelvisClock), turnShoulder=Math.sin(pelvisClock-.49);
 const trailingKick=effort*Math.sin(phase*2*pi-.69);
 const settle=ss(f,369,398)*(1-ss(f,466,490)),catchArm=ss(f,88,99)*(1-ss(f,104,121));
 const climbFlow=ss(f,123,148)*(1-ss(f,307,349));
 const a=side=>{
  const r=neutral.arms[side],q=n.arms[side],R=side==='R',sign=R?1:-1;
  // The leg in flight sends its opposite shoulder forward, then the elbow follows;
  // wrists make only a small lag. Each side has independent range and timing.
  const shoulderWave=-sign*Math.sin(phase*pi-(R?.73:.91));
  const foreWave=-sign*Math.sin(phase*pi-(R?1.00:1.21));
  const al=R?.135:.170, lead=Math.min(1,climbFlow+.77*leavingEffort);
  const softness=.023*Math.sin(phase*pi-.31+sign)+.008*Math.sin(phase*pi*2.0+.31);
  const relaxed=R?[.20,.26,.35,.43,.51]:[.21,.24,.34,.43,.51];
  const opened=[.08,.03,.04,.06,.09], catchWeight=(R?.48:.88)*catchArm;
  const fingers=relaxed.map((x,i)=>T.MathUtils.clamp(lerp(x+(i===0?.15:.65)*softness*lead,opened[i],catchWeight),0,1));
  return {...q,fingers,
   swing:lerp(r.swing,.011+.010*sign+al*shoulderWave,lead)+(R?.137:.447)*catchArm+(R?-.020:.033)*stepPrep+(R?.028:-.019)*checkBack,
   bend:lerp(r.bend,(R?.218:.249)+.052*foreWave+.024*Math.sin(phase*pi*2-.15),lead)+.038*stepPrep+(R?.121:.331)*catchArm-.019*exhale-.039*breathOut,
   raise:lerp(r.raise,r.raise+(R?.018:.028)+.021*Math.abs(shoulderWave),lead)+(R?.069:.115)*inertia+(R?.045:.075)*catchArm-.024*exhale-.019*breathOut,
   turn:lerp(-.068+.013*breath,(R?-.068:-.084)+.030*foreWave,lead)+.046*catchArm,
   pitch:.058*inertia+.025*foreWave*lead-.024*exhale,
   wave:.020*foreWave*lead+.009*softness+(R?-.019:.021)*catchArm};
 };
 const gaitCompression=(.011+.004*Math.cos(phase*pi+.61))*Math.sin(phase*pi+.48)**2;
 const easeDrop=W?(W.end?.010+.009*leavingEffort:W.i>=8?.029+.012*effort:.037+.70*gaitCompression*effort+.004*coast):.0045;
 const bridge=(f>=123&&f<141?-.029*(1-ss(f,123,141)):0)+(f>=310&&f<325?-.022*ss(f,310,325):0);
 const natural=blinkAt(f/30), authored=[45,116,189,258,302,408,467,513].reduce((a,k)=>Math.max(a,ss(f,k-3,k)*(1-ss(f,k,k+4))),0);
 const blink=Math.min(.94,.91*authored+.09*natural)*(1-.92*pop-.82*notice);
 const pose={...n,feet,travel:.046*inertia+.038*forwardIntent+.007*trailingKick+.013*stepPrep*(1-ss(f,127,148)),shift:lerp(neutral.shift,(.053*load+.012*transfer*effort),coast)-.032*stepPrep-.016*inspect+.024*inertia,
  drop:easeDrop+bridge+.035*inertia+.018*stepPrep+.008*inspect+.007*release*(1-.79*leavingEffort)+.013*settle+.0031*breath*release,
  pelvisYaw:.076*coast*Math.cos(pelvisClock)-.087*checkBack,pelvisRoll:-.053*load+.021*stepPrep-.025*inertia,
  tilt:neutral.tilt+.195*inertia+.039*catchArm+.152*forwardIntent+.018*trailingKick+.046*stepPrep+.042*inspect+.036*checkBack+.058*exhale+.078*breathOut,
  leanRoll:.079*load-.061*inertia+.038*stepPrep-.044*settle,
  twist:lerp(neutral.twist,n.twist,.34*coast)+.072*turnShoulder*effort-.143*stopTurn-.681*checkBack-.076*motorEar,
  yaw:neutral.yaw*.35-.15*(1-ss(f,52,80))-.57*stopTurn+.080*lookUp+.060*load-2.14*checkBack,
  pitch:neutral.pitch-.122*pop+.388*inspect-.097*lookUp+.114*effort+.161*checkBack+.043*tired+.007*eyesBack+.089*breathOut,
  roll:neutral.roll-.097*stopTurn+.037*load-.078*checkBack-.042*tired+.026*skepticism,
  gaze:[0,0],emotion:'neutral',smile:0,blink,
  checkFloor:f>=326,arms:{R:a('R'),L:a('L')}};
 const face={blink,pop,notice,down:inspect,back:eyesBack,tired,decision:stepPrep,lookUp,part,resolve:fixedResolve,skept:skepticism,breathOut};

 // The support hip descends smoothly whenever the pose would overextend
 // either actual thigh/shin chain with a locked lower tread.
 const b=B.bones; const rest=b.hips.userData.restHeight;
 const scaleBuild=B.profile?.dna?.build??1;
 const spread=pose.drop-.115*(scaleBuild-1)*T.MathUtils.smoothstep(pose.drop,.14,.31);
 const hrot=new T.Quaternion().setFromEuler(new T.Euler(0,pose.pelvisYaw,pose.pelvisRoll,'YXZ'));
 const capMin=(a,b,k)=>Math.min(a,b)-Math.max(0,k-Math.abs(a-b))**2/(4*k);
 let upper=base;
 for(const [s,F] of Object.entries(floors)){
  const a=b['thigh'+s].position.clone().applyQuaternion(hrot), shin=b['shin'+s].position,foot=b['foot'+s].position;
  const maxLen=Math.hypot(shin.z,shin.y)+Math.hypot(foot.z,foot.y)-.0092;
  const dz=F.z-z-(pose.travel??0)*scale-a.z;
  const dx=b['thigh'+s].position.x-a.x-(pose.shift??0)*scale+(shin.x+foot.x);
  const ankle=b.hips.userData.restHeight+b.shinL.position.y+b.footL.position.y+F.y-shoe.dz(s,F.pitch)+.0018;
  const maxBase=ankle+Math.sqrt(Math.max(.015,maxLen*maxLen-dz*dz-dx*dx))-rest-a.y+spread*scale;
  upper=capMin(upper,maxBase,.031);
 }
 // Damped whole-trajectory limit computed once from the real reach bounds.
 // It anticipates the upcoming step, unlike a per-frame snap to a leg maximum.
 if(guide&&f>=122&&f<=374)upper=Math.min(upper,guide[Math.round(f)]-rest+spread*scale);
 B.root.position.y=upper;
 for(const s of ['L','R'])pose.feet[s].lift+=(base-upper)/scale;
 return {pose,floors,base:upper,z,W,face,hipGuide:upper+rest-spread*scale};
}













export function planBodyGuide(B,shoe,tracker,engine){
 const raw=Array.from({length:440},(_,f)=>stairPerformance(f,B,shoe,tracker,engine).hipGuide);
 const pts=raw.map((origin,i)=>{
  if(i<116||i>385)return origin;
  let y=origin;
  for(let k=Math.max(0,i-14);k<=Math.min(raw.length-1,i+14);k++){
   const dt=Math.abs(k-i);
   y=Math.min(y,raw[k]+dt*(k<i?.025:.026));
  }
  return y;
 });
 const smoothed=pts.map((y,i)=>{
  if(i<117||i>384)return y;
  const weights=[1,4,8,13,16,13,8,4,1];return weights.reduce((s,w,k)=>s+w*pts[i+k-4],0)/68;
 });
 const residual=smoothed.map((v,i)=>Math.max(0,v-raw[i]));
 const safe=f=>Math.max(...residual.slice(Math.max(0,f-5),f+6).map((e,i)=>e*.72))+.0011;
 return raw.map((p,f)=>{
  const w=ss(f,119,135)*(1-ss(f,352,377));
  return p+(Math.min(p,smoothed[f]-safe(f))-p)*w;
 });
}