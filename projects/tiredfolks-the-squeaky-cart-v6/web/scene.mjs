import * as T from './lib/three.module.js';
import {loadActor} from './glb-actor.js';
import {raniDriver,reachWrist,inspectHands,standingPose} from './rani-motion.js';
import {stageLanes,solveBody} from './body-control.js';
import {performanceTrack} from './performance-layer.js';
import {storybookLight} from './anime-look.js';
import {createFinish} from './finish.js';
import {filmLights} from './film-light.js';
import {artDirection} from './art-direction.js';
import {inspectBlocking,inspectMeshSet,motionAudit} from './stage-clearance.js';
import {dressCast,inspectNeckline} from './cast-design.js';
import {inspectMouth} from './mouth-surface.js';
import {validatePerformance} from './gesture.js';
import {createHand} from './bento-hand-local.mjs';
import {calibrateGrip} from './grip-local.mjs';
import {trolley,basketGrip} from './grip-poses.mjs';
import {buildMarket} from './market.mjs';
import {cartSurfaceAudit} from './cart-surface-audit.mjs';
import {bodyRoute,bodyTurn,cartRoute,wheelTrack,feet,thump,beats,basketHome,bumpPoint} from './cart-motion.mjs';

const TL=await(await fetch('timeline.json')).json();
const W=+(new URLSearchParams(location.search).get('w')||1080),H=Math.round(W*16/9);
const M=T.MathUtils,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),C=(x,a=0,b=1)=>M.clamp(x,a,b),L=M.lerp,S=(f,a,b)=>M.smootherstep(f,a,b),P=(f,a,b,c,d)=>S(f,a,b)*(1-S(f,c,d)),G=(f,a,w)=>Math.exp(-(((f-a)/w)**2));
const sc=new T.Scene(),ren=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
ren.setSize(W,H,false);document.body.appendChild(ren.domElement);
const cam=new T.PerspectiveCamera(44,W/H,.014,34),finish=createFinish(ren,W,H);
const light=storybookLight(sc,ren,{mood:'golden',span:4.0,mapSize:2048});
sc.background=new T.Color('#b3c2b1');
const room=buildMarket(sc);
const cast=[];
const B=await loadActor(sc,'./Bento-V7.glb'),b=B.bones,j=(k)=>b[k].getWorldPosition(V());
cast.push({actor:B,name:'Bento-V7-0',radii:{neck:.043,head:.089,torso:.051,upperArm:.036,forearm:.023,palm:.016}});
validatePerformance(TL,cast.map(o=>o.name));dressCast(cast,{original:true});
const skin=B.meshes.find(o=>o.material.name==='SoftPeach'),old=skin.geometry.index.array,verts=skin.geometry.attributes.position,retain=[];
for(let i=0;i<old.length;i+=3){const a=[old[i],old[i+1],old[i+2]],hand=a.map(n=>verts.getY(n)<.87);if(hand.some(x=>x!==hand[0]))throw Error('Mixed canonical neck/hand triangle');if(!hand[0])retain.push(...a);}
if(!retain.length||retain.length===old.length)throw Error('Unexpected canonical Bento skin layout');
skin.geometry.setIndex(retain);skin.geometry.userData.surfaceVertices=Uint32Array.from(new Set(retain));
const stanceB=[b.thighL.position.x+b.shinL.position.x+b.footL.position.x,b.thighR.position.x+b.shinR.position.x+b.footR.position.x];
const show={...TL,quality:W<=540?'draft':'final',gradeStrength:.53,palette:'goldenMemories'};
const world={skyDome:{material:new T.MeshBasicMaterial({color:'#d0dccb'})},solids:room.staticBounce,ground:room.floor};
const film=filmLights(sc,world,light,{blockers:[]},cast,show);
window.probeStats=film.stats;
light.key.position.set(-2.33,4.11,2.12);light.key.target.position.set(.0,.77,.63);light.key.intensity=2.64;light.key.color.set('#ffe4cb');
light.fill.intensity=1.28;light.fill.color.set('#d5e6ed');light.fill.groundColor.set('#ba9b88');
light.rim.position.set(2.07,2.92,-2.14);light.rim.intensity=.47;light.rim.color.set('#f0f3d7');light.bounce.intensity=.29;
light.key.shadow.normalBias=.011;light.key.shadow.bias=-.0002;light.look.inkStrength=.082;light.look.creaseStrength=.087;light.look.vig=.075;light.look.film=.087;light.look.cinf=0;light.look.dof=.17;
const grade=artDirection(sc,world,light,show);
light.finish(B.root,{bands:5});
const drive=raniDriver(B),track=performanceTrack(cast[0],TL,null,0);
const glove={L:createHand(B,'L',skin.material),R:createHand(B,'R',skin.material)};
const gripDefaults={lockGrip:true,smoothRelease:true,angleCart:-.58,cartX:.194,angleBag:.20,bagX:-.007,bagCuff:.012};
const gripOpts=()=>({...gripDefaults,...window.cartProbe});
const rolledCuffs=[];
for(const m of B.meshes){
 if(!m.isSkinnedMesh||!/black wool|charcoal rib$/.test(m.material.name))continue;
 const a=m.geometry.attributes.position;
 const axes={};const vv=V();
 for(const side of ['L','R']){
  const w=b['hand'+side].getWorldPosition(V()),e=b['elbow'+side].getWorldPosition(V());
  axes[side]={at:w,d:e.clone().sub(w).normalize(),basis:m.worldToLocal(e.clone()).sub(m.worldToLocal(w.clone())).normalize()};
 }
 const rows=[];
 for(let i=0;i<a.count;i++){
  const p=V().fromBufferAttribute(a,i),v=m.localToWorld(p.clone());
  for(const [side,c] of Object.entries(axes)){
   vv.copy(v).sub(c.at);const t=vv.dot(c.d),r=vv.addScaledVector(c.d,-t).length();
   if(t<-.048||t>.106||r>.083)continue;
   const w1=(1-S(t,.022,.099))*S(t,-.045,-.023)*(1-S(r,.053,.084));
   if(w1>.003){rows.push({i,side,p,basis:c.basis,w:w1});break;}
  }
 }
 if(rows.length)rolledCuffs.push({m,a,rows});
}
function clothClearGrip(cartAmt,bagAmt){
 let changed=false;
 for(const {m,a,rows} of rolledCuffs){
  for(const q of rows){
   const amount=(q.side==='L'?Math.max(cartAmt,bagAmt):cartAmt)*q.w;
   a.setXYZ(q.i,q.p.x+amount*q.basis.x,q.p.y+amount*q.basis.y,q.p.z+amount*q.basis.z);
  }
  a.needsUpdate=true;changed=true;
 }
 return changed;
}
window.gripClothInfo=()=>rolledCuffs.map(x=>({name:x.m.name,material:x.m.material.name,total:x.rows.length,bySide:[...new Set(x.rows.map(r=>r.side))],range:x.rows.slice(0,3).map(x=>[x.i,x.p.toArray(),x.basis.toArray()])}));
stageLanes(cast,TL,room.solids);
const mover=motionAudit(),surface=cartSurfaceAudit(B,glove,room);
const soles=B.meshes.filter(o=>/BootSole|BootLeather/.test(o.material.name)).map(o=>{
 const p=o.geometry.attributes.position, ids={L:[],R:[]};
 for(let i=0;i<p.count;i+=3)ids[p.getX(i)<0?'L':'R'].push(i);
 return {o,ids};
});
const contacts=['indexPad','middlePad','ringPad','thumbPad'];
const idle={thumb:[.13,.23,.15,-.08,.06],index:[.19,.22,.12,-.038],middle:[.29,.31,.18,.027],ring:[.39,.33,.20,.07],little:[.43,.41,.23,.113]};
const bar={thumb:[.40,.41,.34,-.050,.403],index:[.58,.99,.68,-.065,.06],middle:[.66,1.12,.72,.015],ring:[.68,1.09,.82,.076],little:[.68,1.05,.82,.121]};
const gripShape=(k)=>Object.fromEntries(Object.entries(idle).map(([n,vals])=>[n,[0,1,2,3,4].map(i=>L(vals[i]||0,bar[n][i]||0,k))]));
const blue=room.blue,basket=room.handheld;
const frameMax=TL.frames-1;
function placeCart(item,which,f){
 const k=cartRoute(which,f);item.C.position.set(k.x,0,k.z);item.C.rotation.y=k.h;
 for(const w of item.wheels){
  w.caster.rotation.y=k.ang[w.i];
  w.rotor.rotation.x=wheelTrack[which][w.i][f];
 }
 item.C.updateWorldMatrix(true,true);
 return k;
}
function padPin(side,to,pole,w){
 const hand=glove[side],bn=b['hand'+side],goal=hand.get('middlePad').p.clone().lerp(to,w);
 const d=V(),q=V();let e=0;
 for(let i=0;i<16;i++){
  q.copy(hand.get('middlePad').p);d.copy(goal).sub(q);
  if(d.lengthSq()<8e-8)break;
  reachWrist(B,side,j('hand'+side).addScaledVector(d,.76),pole,.032);
  bn.updateWorldMatrix(true,true);hand.mesh.updateMatrixWorld(true);
 }
 const p=hand.get('middlePad').p;return {e:p.distanceTo(goal),p,goal};
}
function railGap(side,meta){
 const local=meta.node.matrixWorld.clone().invert(),j=V(),points=glove[side].surface();
 let best=Number.POSITIVE_INFINITY;
 for(const v of points){
  j.copy(v).applyMatrix4(local);
  const a=Math.abs(j.x)-meta.half,b=Math.hypot(j.y-meta.y,j.z-meta.z)-meta.rad;
  const gap=a>0||b>0?Math.hypot(Math.max(0,a),Math.max(0,b)):Math.max(a,b);
  if(gap<best)best=gap;
 }
 return best;
}
function gripWitness(h,meta){
 const worldToBar=meta.node.matrixWorld.clone().invert().multiply(h.mesh.matrixWorld),a=V(),med={};
 for(const [key,ids] of Object.entries(h.zoneIds)){
  let d=Infinity,q1=Infinity,q2=Infinity,angle=0,point=null;
  for(const i of ids){
   h.mesh.getVertexPosition(i,a).applyMatrix4(worldToBar);
   const X=Math.abs(a.x)-meta.half,Y=a.y-meta.y,Z=a.z-meta.z,A=Math.hypot(Y,Z)-meta.rad;
   const gap=X>0||A>0?Math.hypot(Math.max(0,X),Math.max(0,A)):Math.max(X,A);
   if(gap<d){q2=q1;q1=d;d=gap;angle=Math.atan2(Z,Y);point=a.toArray();}
   else if(gap<q1){q2=q1;q1=gap;}else if(gap<q2)q2=gap;
  }
  med[key]={min:d,near:q1,third:q2,angle,point};
 }
 return med;
}
function railFit(side,aim,pole,w,meta){
 let result=padPin(side,aim,pole,1),shift=0;
 if(w<.805)return result;
 const normal=V(0,.745,-.667).transformDirection(meta.node.matrixWorld);
 for(let i=0;i<6;i++){
  const d=railGap(side,meta),k=.0014-d;
  if(Math.abs(k)<.0013)break;
  const next=M.clamp(shift+M.clamp(k*.83,-.013,.013),-.025,.033);
  if(Math.abs(next-shift)<.00023)break;
  shift=next; const goal=aim.clone().addScaledVector(normal,shift*S(w,.807,.961));
  result=padPin(side,goal,pole,1);
 }
 return {...result,surfaceGap:railGap(side,meta)};
}
function fitLockedGrip(side,meta,f,baseAim,pole,wantBasket){
 const h=glove[side];h.resetOrientation();
 const bag=wantBasket;
 const profile=bag?basketGrip:trolley,cs=side==='R'?1:-1;
 const smoothRelease=!!gripOpts().smoothRelease;
 const cartClose=1-S(f,smoothRelease?314:315,smoothRelease?329:327),cartPin=1-S(f,smoothRelease?327:320,smoothRelease?338:331);
 const bagClose=S(f,smoothRelease?380:383,391),bagPin=S(f,357,smoothRelease?380:388);
 const w=bag?bagPin:cartPin,closure=bag?bagClose:cartClose;
 const trial=gripOpts();
 const open=Object.fromEntries(Object.entries(idle).map(([n])=>[n,
  n==='thumb'?[.15,.24,.16,-.09,.11]:[.10,.17,.10,idle[n][3]||0,0]]));
 const release=bag?S(f,365,383):1-S(f,314,326);
 const relaxed=bag?open:idle;
 h.pose(Object.fromEntries(Object.entries(relaxed).map(([n,a])=>[n,[0,1,2,3,4].map(i=>L(a[i]||0,profile.digits[n][i]||0,closure))])));
 if(w<.0002)return padPin(side,baseAim,pole,1);
 // Anatomy +Y follows the forearm, +Z is palm-in; mirror only thumb-to-little direction.
 const ang=bag?(trial.angleBag??1.02):(trial.angleCart??.32);
 const X=V(-cs*h.rf,0,0).transformDirection(meta.node.matrixWorld);
 const Y=V(0,-Math.sin(ang),Math.cos(ang)).transformDirection(meta.node.matrixWorld);
 const Z=V(0,-Math.cos(ang),-Math.sin(ang)).transformDirection(meta.node.matrixWorld);
 const Q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(X,Y,Z));
 const lateral=bag?(trial.bagX??-.007):cs*(trial.cartX??.179);
 const y=profile.y+(bag?(trial.bagCY??0):(trial.cartCY??0)),z=profile.z+(bag?(trial.bagCZ??0):(trial.cartCZ??0));
 const socket=meta.node.localToWorld(V(lateral,meta.y,meta.z));
 // Open grasp approaches from above/rear, then rotates and settles onto the same fixed socket.
 const guide=(bag?(smoothRelease?(trial.approach??.103):.035)*(1-closure):smoothRelease?(trial.withdraw??.083)*S(f,314,329):.020*S(f,317,328));
 const goal=socket.clone().add(bag?V(0,guide,-.11*guide).applyQuaternion(meta.node.getWorldQuaternion(new T.Quaternion())):smoothRelease?Z.clone().multiplyScalar(-guide):V(0,guide,-.10*guide).applyQuaternion(meta.node.getWorldQuaternion(new T.Quaternion())));
 // Anchor the palm cylinder, never a fingertip. Solve wrist position and palm roll separately.
 if(w<.9999)padPin(side,baseAim,pole,1);
 const idleWrist=j('hand'+side);
 const target=goal.clone().addScaledVector(Y,-y).addScaledVector(Z,-z);
 const requested=idleWrist.clone().lerp(target,w);
 reachWrist(B,side,requested,pole,.012);
 h.setWorldOrientation(Q,w);
 const actual=h.attach.localToWorld(V(0,y,z));
 return {e:j('hand'+side).distanceTo(requested),p:actual,goal,socket,anatomical:true,aWeight:w,held:closure};
}
function camera(f,k,actor,z){
 const target=V(actor.x,1.10,actor.z);
 let focus=V(actor.x,.99,actor.z), pos=V(), t=0;
 const aim=(a,b,v=0)=>{pos.copy(a);target.copy(b);cam.fov=v||43;};
 if(k.id===1){
  const tire=blue.wheels[0].rotor.getWorldPosition(V());
  aim(V(-1.320,1.25,1.376),V(.557,.754,-.699),48.2);
  focus=tire.clone().lerp(j('head'),.49);
 }else if(k.id===2){
  const tuck=S(f,32,128);
  aim(V(-1.146,1.372,1.260-.087*tuck),V(.568,.817,-.581+.012*tuck),46.9-1.3*tuck);
  focus=V(actor.x,.889,actor.z+.44);
 }else if(k.id===4){
  const advance=S(f,158,268);
  aim(V(-1.351,1.438,1.423+.488*advance),V(.547-.148*advance,.837,-.622+.486*advance),48.25);
  focus=j('head').lerp(blue.wheels[0].rotor.getWorldPosition(V()),.30);
 }else if(k.id===6){
  const advance=S(f,275,337);
  aim(V(-1.308,1.506,2.103+.31*advance),V(.410-.301*advance,.838,.185+.613*advance),48.9);
  focus=V(actor.x,.941,actor.z+.25);
 }else if(k.id===7){
  const t=S(f,408,448),pick=P(f,358,377,410,443); aim(V(-1.515+.21*pick,1.561+.10*pick,2.709+.12*t),V(-.564-.29*pick,.802,1.043+.295*t-.149*pick),47.8);
  focus=V(actor.x,.83,actor.z+.15);
 }else if(k.id===8){
  // Hold a low 3/4 view through the eye-line, loading foot, strike, and straight coast.
  const kc=window.cartProbe?.kickCam;
  if(kc)aim(V(...kc.slice(0,3)),V(...kc.slice(3,6)),kc[6]);
  else aim(V(-1.312,1.284,4.057),V(-.421,.728,1.895),48.4);
  focus=V(-.203,.777,1.645);
 }else{
  const a=S(f,531,611),u=S(f,539,611);
  aim(V(-1.192-.076*a,1.526+.054*a,3.453+1.025*u),V(-.603,.929,1.742+1.074*u),43.0);
  focus=j('head').add(V(0,.046,.013));
 }
 if(window.auditView==='reverse'){
   if(k.id===2||k.id===4||k.id===6){
    const item=blue;
    const h=item.C.localToWorld(V(0,item.handleY,item.handleZ));
    aim(h.clone().add(V(.731,.486,-.286)),h.clone().add(V(-.08,-.034,.091)),48.3);
    focus=h;
   }else if(f>=337&&f<447){
    aim(V(.715,1.334,1.582),V(-.663,.737,1.040),50.5);focus=V(actor.x,.82,actor.z);
   }else if(f>=447&&f<486){
    const q=blue.wheels[0].rotor.getWorldPosition(V());aim(q.clone().add(V(-.373,.334,-.538)),q.clone().add(V(-.083,.043,-.091)),53.5);focus=q;
   }else if(f>=486){
    aim(V(-1.266,1.218,2.008+.59*S(f,520,587)),V(-.271,.872,actor.z-.008),48.0);focus=V(actor.x,.96,actor.z);
   }
  }
 if(window.auditView?.startsWith('grip')){
  const onBasket=f>=372,side=window.auditView.endsWith('R')?1:-1;
  const node=onBasket?basket:blue.C,mx=onBasket?-.011:.179*side,my=onBasket?.428:blue.handleY,mz=onBasket?0:blue.handleZ;
  const anchor=node.localToWorld(V(mx,my,mz));
  const outer=window.auditView.includes('side'),delta=outer?V(side*.304,.122,.104):V(side*.082,.212,.354);
  aim(anchor.clone().add(delta.clone().transformDirection(node.matrixWorld).multiplyScalar(delta.length())),anchor.clone().add(V(0,.022,0)),39.0);
  focus=anchor;
 }
  cam.position.copy(pos);cam.lookAt(target);cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
 return cam.position.distanceTo(focus);
}
const faceAim=(x,y)=>[x,y];
let prior=null;
function stage(f,check=false){
 const shot=TL.shots.find(z=>f>=z.start&&f<z.end)??TL.shots.at(-1);
 const a=bodyRoute(f),q=placeCart(blue,'blue',f);
 const yaw=bodyTurn(f);
 const lowCatch=thump(f,28,5.8,10.5),first=P(f,56,77,85,107),pull=P(f,119,142,153,174);
 const driveAgain=P(f,180,220,240,262),exhale=P(f,251,274,285,315);
 const flex=.52*first-.51*pull+.26*driveAgain,again=.72*driveAgain-.19*pull;
 const glanceWheel=P(f,36,47,68,95)+.80*P(f,226,249,279,306);
 const annoy=.69*P(f,81,95,114,127)+.98*P(f,228,249,298,321);
 const rW=.35*P(f,64,81,88,105)+.72*pull,dW=.51*driveAgain+.37*exhale;
 const checkout=P(f,482,499,546,569),defeat=P(f,515,536,558,578),basketPick=P(f,354,386,391,420);
 const kickLook=P(f,438,451,481,491),loadLeft=P(f,452,467,478,494),kickTrip=P(f,461,468,472,478),impulse=thump(f,475,3.1,6.2),fume=P(f,439,455,471,484),surprised=P(f,480,493,509,526);
 const surprise=P(f,20,27,32,43),tired=P(f,526,545,560,570),sigh=P(f,538,549,554,567);
 const hold=1-S(f,315,330);
 if(gripOpts().lockGrip){
  const cc=(gripOpts().cartCuff??0)*(1-S(f,320,337)),bc=(gripOpts().bagCuff??0)*S(f,379,393);
  clothClearGrip(cc,bc);
 }
 const gripB=S(f,378,391),carry=S(f,392,413),react=thump(f,491,6.1,15),t=f/30;
 B.root.position.set(a.x,.002,a.z);B.root.rotation.y=yaw;sc.updateMatrixWorld(true);
 const footWorld=feet(f),options={};
 for(const [i,key] of ['L','R'].entries()){
  const F=footWorld[key],pt=B.root.worldToLocal(V(F.x,a.y??0,F.z)),sign=i?1:-1;
  options[key]={z:pt.z,out:sign*(pt.x-stanceB[i]),lift:F.h+.021*Math.abs(F.pitch),pitch:F.pitch};
 }
 const base=standingPose(B,f,{fps:30,seed:TL.seed});
 const idleSwing=Math.sin(t*Math.PI*2*.93),walk=a.pace;
 const torsoToCart=.057*hold+.110*lowCatch+.127*first-.097*pull+.083*driveAgain+.044*exhale;
 const bodyShift=.025*footWorld.sway+.031*again-.030*first+.024*pull-.019*gripB-.054*loadLeft;
 const bodyAhead=.022+.026*hold+.029*lowCatch+.045*first-.029*pull+.037*driveAgain+.027*basketPick-.047*kickTrip+.024*impulse;
 const rootKnee=Math.max(...['L','R'].map((k,i)=>{
  const foot=options[k],sign=i?1:-1;
  const dx=sign*(foot.out+Math.abs(b['shin'+k].position.x)+Math.abs(b['foot'+k].position.x))-bodyShift,dz=foot.z-bodyAhead;
  return .618-foot.lift-Math.sqrt(Math.max(.053,.6072**2-dx*dx-dz*dz));
 }));
 const baseDrop=.030+.010*hold+.038*lowCatch+.051*first-.014*pull+.024*driveAgain+.050*exhale+.052*basketPick+.029*defeat+.025*loadLeft;
 const safeDrop=Math.max(rootKnee,baseDrop)+.009*Math.exp(-(((rootKnee-baseDrop)/.032)**2));
 const pose=track({...base,frame:f,checkFloor:true,
   feet:options,drop:safeDrop,
   shift:bodyShift,
   travel:bodyAhead,
   tilt:.021+torsoToCart+.117*basketPick-.026*defeat-.144*kickTrip+.044*impulse,
   leanRoll:-.103*lowCatch-.067*first+.061*pull-.063*driveAgain+.090*basketPick+.028*defeat+.018*footWorld.sway-.116*loadLeft+.031*impulse,
   twist:.12*checkout-.092*basketPick+.081*again-.035*flex-.095*kickTrip+.134*impulse,
   yaw:-.21*glanceWheel+.13*pull-.16*driveAgain-.38*basketPick+.29*checkout+.075*defeat+.040*react+.392*kickLook,
   pitch:.062+.284*glanceWheel+.077*rW+.084*dW+.17*basketPick+.103*checkout+.235*kickLook-.008*defeat-.032*lowCatch-.068*pull+.053*exhale,
   roll:.031+.079*glanceWheel-.074*rW+.048*dW-.070*checkout-.047*defeat+.057*basketPick,
   blink:C(Math.max(.71*G(f,102,2.25),.83*G(f,151,2.16),.76*G(f,242,2.16),.66*G(f,345,2.16),.76*G(f,405,2.45),.85*G(f,509,2.18),.69*G(f,575,2.4))+ .10*defeat+.235*tired-.07*surprise+.07*fume-.12*surprised),
   smile:.023*(1-S(f,17,28))-.092*defeat-.116*annoy-.131*fume,
   gaze:faceAim(-.34*glanceWheel-.24*rW+.09*pull-.48*basketPick+.53*checkout+.25*kickLook,-.065-.62*glanceWheel-.23*rW-.28*dW-.38*basketPick-.26*checkout-.47*kickLook+.092*defeat),
   asymmetry:.031*idleSwing-.25*annoy+.22*defeat,
   face:{jaw:C(.64*lowCatch+.27*surprise+.14*pull+.22*exhale+.27*react+.46*sigh+.25*surprised,0,.78),
     browLiftL:.89*lowCatch+.26*surprise-.42*first+.18*pull-.50*annoy+.29*checkout-.67*defeat-.67*fume+.75*surprised,
     browLiftR:.72*lowCatch+.23*surprise-.36*first+.10*pull-.42*annoy+.34*react+.42*checkout-.12*defeat-.59*fume+.61*surprised,
     browTiltL:-.45*lowCatch+.54*first+.77*annoy+.83*defeat+.35*fume,browTiltR:-.39*lowCatch+.51*first+.61*annoy+.32*defeat,
     pucker:.19*surprise+.27*first+.19*annoy+.055*defeat-.07*sigh,width:-.40*lowCatch-.12*surprise-.09*sigh-.24*first-.22*annoy-.26*defeat,
     cornerL:-.62*annoy-.78*defeat-.62*fume,cornerR:-.53*annoy-.67*defeat-.54*fume,squint:.30*first+.50*annoy+.44*defeat+.24*fume},
   arms:{
    L:{raise:.10+.23*hold+.14*basketPick,bend:.23+.62*hold,swing:.09+.31*hold-.069*walk*idleSwing,turn:(window.cartProbe?.turnL??-.44)+.23*hold,wave:(window.cartProbe?.waveL??-.10)+.22*hold,pitch:(window.cartProbe?.pitchL??.09)+.07*hold},
    R:{raise:.14+.24*hold+.07*again,bend:.27+.63*hold,swing:.08+.33*hold+.087*walk*idleSwing,turn:(window.cartProbe?.turnR??-.44)+.23*hold,wave:(window.cartProbe?.waveR??-.10)+.22*hold,pitch:(window.cartProbe?.pitchR??.09)+.07*hold}
   }
 },f);
 const issues=solveBody(B,drive,pose);
 for(const side of ['L','R']){
  const foot=b['foot'+side], axis=V(0,1,0).applyQuaternion(foot.parent.getWorldQuaternion(new T.Quaternion()).invert()); foot.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis,footWorld[side].heading-yaw));
 }
 sc.updateMatrixWorld(true);
 const pinInfo={};let bagY=.416,bagZ=basketHome.z,bagX=basketHome.x;
 // Basket rises with the close hand, then its small trail follows gait, never changes scale.
 const bagLocal=B.root.localToWorld(V(-.463-.010*idleSwing*walk,.267,.092-.043*walk*idleSwing));
 bagX=L(basketHome.x,bagLocal.x,carry);
 bagY=L(.416,.267+.014*walk*Math.cos(t*4.9-.32)+.023*dW+.018*kickTrip-.017*impulse,carry)+.181*P(f,392,408,439,452)+.053*P(f,391,395,404,413);
 bagZ=L(basketHome.z,bagLocal.z,carry)+.065*P(f,402,414,431,443);
 basket.position.set(bagX,bagY,bagZ);
 basket.rotation.set(.050*walk*idleSwing*carry,L(.26,yaw+.035+.026*walk*Math.cos(t*5),carry),.031*walk*Math.sin(t*4.95+.59)*carry);
 basket.updateWorldMatrix(true,true);
 for(const side of ['L','R']){
  const sign=side==='L'?-1:1, wantBasket=side==='L'?Math.max(.72*basketPick,gripB):0;
  glove[side].pose(gripShape(Math.max(.96*hold,.99*gripB*(side==='L'))));
  const heldCart=blue;
  const weight=Math.max(hold,wantBasket);
  const c=window.cartProbe||{};
  const p=heldCart.C.localToWorld(V((c.gripX??.179)*sign,heldCart.handleY+(c.barY??.031),heldCart.handleZ+(c.barZ??-.023)));
  const pBag=basket.localToWorld(V(.007,.428+(c.bagY??.033),c.bagZ??-.021));
  const reach=p.clone().lerp(pBag,wantBasket);
  const rest=B.root.localToWorld(V(sign*(.234+(side==='L'?.014:0)),.542-.026*checkout+.013*walk*Math.cos(t*3.7),.034+sign*.058*walk*idleSwing-.046*checkout-(side==='R'?.074*kickTrip:0)));
  const aim=rest.clone().lerp(reach,weight);
  if(side==='R'){aim.y+=.077*kickTrip+.038*impulse;aim.x+=.051*kickTrip;}
  if(f>317&&f<355)aim.z-=.061*P(f,317,322,343,355)*(1-wantBasket);
  if(side==='L'){const bow=P(f,359,373,380,390);aim.x-=.081*bow;aim.y+=.037*bow;}
  const poleRelax=B.root.localToWorld(V(sign*.314,.806,-.113-.024*checkout));
  const poleGrip=V(a.x+sign*(.340+.052*again+.017*checkout),.900+.026*again,a.z-.105-.108*wantBasket);
  const pole=poleRelax.lerp(poleGrip,weight);
  const meta=wantBasket>hold?
    {node:basket,y:.428,z:0,half:.102,rad:.013}:
    {node:heldCart.C,y:heldCart.handleY,z:heldCart.handleZ,half:.282,rad:.019};
  if(gripOpts().lockGrip){
   const gripBag=side==='L'&&f>=351;
   const activeCart=f<(gripOpts().smoothRelease?338:331)&&f>=0;
   if(gripBag||activeCart)pinInfo[side]=fitLockedGrip(side,meta,f,rest,pole,gripBag);
   else {glove[side].resetOrientation();pinInfo[side]=padPin(side,rest,pole,1);}
  }else pinInfo[side]=railFit(side,aim,pole,weight,meta);
  if(check&&weight>.46)pinInfo[side].zones=gripWitness(glove[side],meta);
  if(check&&weight>.97&&pinInfo[side].e>.018)issues.push('Hand slides off '+(wantBasket>.8?'basket':'bar')+' '+side+' '+pinInfo[side].e.toFixed(3));
 }
 sc.updateMatrixWorld(true);
 const lookDepth=camera(f,shot,a,q.z);
 const dir={...shot.direction,focus:cast[0].name,exposure:shot.id===1||shot.id===8?1.064:1.0};
 grade(f,dir);film(f,dir,cam);light.look.focus=lookDepth;light.look.air=.009;light.look.halation*=.54;
 const probe={f,shot:shot.id,root:[a.x,.002,a.z],feet:footWorld,blue:q,hold,carry,glanceWheel,checkout,
   handL:pinInfo.L.p.toArray(),handR:pinInfo.R.p.toArray(),errL:pinInfo.L.e,errR:pinInfo.R.e,gripL:pinInfo.L.zones,gripR:pinInfo.R.zones,issues};
 if(check){
  issues.push(...inspectHands(B),...inspectNeckline(B),...inspectMouth(B),...inspectBlocking({humans:cast,blockers:room.solids,tolerance:.016}));
  if(f%4===0||carry>.9&&f<401)issues.push(...inspectMeshSet(cast,room.solids,.007));
  issues.push(...mover(cast,room.solids,f,''+shot.id,30));
  const pp=V(),w0=blue.wheels[0],hub=w0.rotor.getWorldPosition(V()),WQ=w0.caster.getWorldQuaternion(new T.Quaternion()).invert();
  let shoe=Infinity,clearance=Infinity;
  for(const {o,ids} of soles)for(const side of ['L','R']){
   for(const i of ids[side]){
    o.getVertexPosition(i,pp).applyMatrix4(o.matrixWorld);clearance=Math.min(clearance,pp.y);
    if(side==='R'&&f>=459&&f<=486){
     const dx=pp.clone().sub(hub).applyQuaternion(WQ),x=Math.abs(dx.x)-.0195,rad=Math.hypot(dx.y,dx.z)-blue.wheelR;
     shoe=Math.min(shoe,x>0||rad>0?Math.hypot(Math.max(0,x),Math.max(0,rad)):Math.max(x,rad));
    }
   }
  }
  probe.floor=clearance;probe.nudgeGap=Number.isFinite(shoe)?shoe:null;
  probe.surface=surface(f,{carry,hold});
  for(const [name,value] of Object.entries(probe.surface.hits)){
   const allowed=name.endsWith('.handle')&&/\.hand[LR]\./.test(name)?.0032:
      name==='teal.boot.tire'&&f>=473&&f<=476?.0042:
      name.endsWith('interior')?0:.00215;
   if(value.d<-allowed)issues.push('Surface '+name+' '+(-1000*value.d).toFixed(2)+' mm'+(value.interpolated?' between frames':''));
  }
  if(probe.surface.stand.pen>.00175)issues.push('Handbasket base crosses stand top '+(1000*probe.surface.stand.pen).toFixed(2)+' mm');
  if(hold>.984&&(!gripOpts().smoothRelease||f<=315)){
   const obj='teal';
   for(const side of ['L','R']){
    const gap=probe.surface.contact[obj+'.hand'+side+'.handle'];
    if(gap==null||gap>.007)issues.push('Cart skin does not meet handle '+side+' '+(1000*(gap??.1)).toFixed(2)+' mm');
   }
  }
  if(gripOpts().lockGrip&&(f<=314||f>=391)){
   // Three near surface points per digit, not one lucky vertex touching a tube.
   for(const side of f<=314?['L','R']:['L']){
    const q=pinInfo[side],g=q.zones;
    const label=f<=314?'cart '+side:'basket L';
    if(!g||!q.socket||q.p.distanceTo(q.socket)>.0040){issues.push('Grip anchor slipped '+label);continue;}
    const digits=['index','middle','ring','little'];
    if(g.palm.third>.004||g.thumb.third>.0047||digits.filter(n=>g[n].third<=.0052).length<4)issues.push('Grip floats '+label);
    if(!digits.some(n=>Math.cos(g[n].angle-g.thumb.angle)<-.40))issues.push('Thumb is not opposed '+label);
   }
  }
  if(carry>.19&&gripB>.98){
   const gap=probe.surface.contact['handbasket.handL.handle'];
   if(gap==null||gap>.007)issues.push('Carry grip missing handle '+(1000*(gap??.1)).toFixed(2)+' mm');
  }
  if(f===474&&shoe>.007)issues.push('Actual boot misses tire at intentional kick '+(1000*shoe).toFixed(2)+' mm');
  if(f>=473&&f<=476&&shoe<-.010)issues.push('Toe intersects swivel '+shoe.toFixed(3));
  if(f===beats.kick&&shoe>.016)issues.push('Kick misses front caster '+shoe.toFixed(3));
  if(clearance<-.013)issues.push('Actual skinned sole in floor '+clearance.toFixed(3));
  if(carry>.12){
   const h=B.root.worldToLocal(basket.position.clone());if(h.x>-.142&&Math.abs(h.z)<.235)issues.push('Basket crosses actor foot lane');
  }
  if(prior&&prior.f===f-1&&prior.shot===probe.shot){
   for(const n of ['handL','handR'])if(V(...prior[n]).distanceTo(V(...probe[n]))>.232)issues.push('Hand motion discontinuous '+n);
  }
  prior=probe;
 }
 return probe;
}
window.inspectFrame=f=>stage(f,true).issues;
window.cartDetail=f=>stage(f,true);
window.renderFrame=(f,col)=>{stage(f);finish.render(sc,cam,col?{...light.look,...col}:light.look);};
window.samplePlants=()=>['L','R'].map(side=>({name:cast[0].name,side,point:j('foot'+side).toArray(),lift:B.plants?.[side]?.lift??0,distance:cam.position.distanceTo(j('foot'+side))}));
window.calibrateGrip=(r)=>calibrateGrip(glove.R,r);
window.ready=true;



