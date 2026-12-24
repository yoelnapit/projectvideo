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
const red=room.red,blue=room.blue, basket=room.handheld;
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
function camera(f,k,actor,z){
 const target=V(actor.x,1.10,actor.z);
 let focus=V(actor.x,.99,actor.z), pos=V(), t=0;
 const aim=(a,b,v=0)=>{pos.copy(a);target.copy(b);cam.fov=v||43;};
 if(k.id===1){
  const tire=red.wheels[0].rotor.getWorldPosition(V()), n=S(f,0,36);
  aim(tire.clone().add(V(-.446,.151,-.274+.030*n)),tire.clone().add(V(.023,.055,.006)),43);
  focus=tire;
 }else if(k.id===2){
  t=S(f,37,104);aim(V(-1.27+.08*t,1.525,actor.z+1.906-.029*t),V(-.402,1.015,actor.z+.347),42);
  focus=j('head').add(V(.005,.12,.034));
 }else if(k.id===3){
  aim(V(-1.205,1.79,-.135),V(.104,.805,-1.229),49.5);
  focus=V(.00,.91,-1.248);
 }else if(k.id===4){
  const w=cartRoute('blue',f),a=S(f,175,312);
  aim(V(Math.min(-.85,w.x-1.098),1.825-.098*a,w.z+1.647),V((actor.x+w.x)*.5,.854,actor.z+.538),45.8);
  focus=V(actor.x,.964,actor.z+.308);
 }else if(k.id===5){
  const w=cartRoute('blue',f),t=S(f,207,230);
  aim(V(w.x-.87,.441+.099*t,w.z+.823),V(w.x-.178,.210,w.z+.332),46.5);
  focus=blue.wheels[0].rotor.getWorldPosition(V());
 }else if(k.id===6){
  const w=cartRoute('blue',f); aim(V(-1.105+.45*(w.x-.31),1.725,w.z+1.660),V(.53*actor.x+.47*w.x-.041,.884,actor.z+.465),47.4);
  focus=V(actor.x,.93,actor.z+.19);
 }else if(k.id===7){
  const w=cartRoute('blue',f),t=S(f,409,442);
  const pick=P(f,361,377,405,427); aim(V(-1.145+.22*pick,1.695,2.591+.12*t),V(-.634-.248*pick,.778,1.073+.29*t-.119*pick),49.8);
  focus=V(actor.x,.83,actor.z+.15);
 }else if(k.id===8){
  const hub=blue.wheels[0].rotor.getWorldPosition(V()),t=S(f,444,491);
  aim(hub.clone().add(V(.146-.018*t,.219,.723)),hub.clone().add(V(-.140,.056,-.112)),47);
  focus=hub;
 }else{
  const u=S(f,492,587),fixed=S(f,530,586);
  aim(V(-.300-.109*u,1.704+.015*u,3.411+1.175*fixed),V(actor.x+.119,.940,actor.z+.120),46.4);
  focus=j('head').add(V(0,.131,.042));
 }
 if(window.auditView==='reverse'){
   if(k.id===2||k.id===4||k.id===6){
    const item=k.id===2?red:blue;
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
  cam.position.copy(pos);cam.lookAt(target);cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
 return cam.position.distanceTo(focus);
}
const faceAim=(x,y)=>[x,y];
let prior=null;
function stage(f,check=false){
 const shot=TL.shots.find(z=>f>=z.start&&f<z.end)??TL.shots.at(-1);
 const a=bodyRoute(f),r=placeCart(red,'red',f),q=placeCart(blue,'blue',f);
 const yaw=bodyTurn(f),lowCatch=thump(f,46,5.5,13),flex=thump(f,210,7.4,13),again=thump(f,286,6.9,13);
 const glanceWheel=P(f,52,70,98,111),annoy=P(f,286,307,326,355),rW=P(f,199,221,227,245),dW=P(f,265,287,319,340);
 const checkout=P(f,454,478,520,536),defeat=P(f,483,506,525,542),basketPick=P(f,354,386,391,420);
 const onRed=1-S(f,89,103),onBlue=P(f,151,170,315,330),hold=Math.max(onRed,onBlue);
 const gripB=S(f,378,391),carry=S(f,392,413),react=thump(f,460,6.8,17),t=f/30;
 B.root.position.set(a.x,.002,a.z);B.root.rotation.y=yaw;sc.updateMatrixWorld(true);
 const footWorld=feet(f),options={};
 for(const [i,key] of ['L','R'].entries()){
  const F=footWorld[key],pt=B.root.worldToLocal(V(F.x,a.y??0,F.z)),sign=i?1:-1;
  options[key]={z:pt.z,out:sign*(pt.x-stanceB[i]),lift:F.h+.021*Math.abs(F.pitch),pitch:F.pitch};
 }
 const base=standingPose(B,f,{fps:30,seed:TL.seed});
 const idleSwing=Math.sin(t*Math.PI*2*.93),walk=a.pace;
 const torsoToCart=.067*hold+.094*lowCatch+.083*flex+.080*again;
 const bodyShift=.025*footWorld.sway+.023*again-.018*flex-.019*gripB;
 const bodyAhead=.022+.026*hold+.038*lowCatch+.026*flex+.027*again+.027*basketPick;
 const rootKnee=Math.max(...['L','R'].map((k,i)=>{
  const foot=options[k],sign=i?1:-1;
  const dx=sign*(foot.out+Math.abs(b['shin'+k].position.x)+Math.abs(b['foot'+k].position.x))-bodyShift,dz=foot.z-bodyAhead;
  return .618-foot.lift-Math.sqrt(Math.max(.053,.6072**2-dx*dx-dz*dz));
 }));
 const baseDrop=.030+.010*hold+.054*lowCatch+.019*flex+.029*again+.052*basketPick+.032*defeat;
 const safeDrop=Math.max(rootKnee,baseDrop)+.009*Math.exp(-(((rootKnee-baseDrop)/.032)**2));
 const pose=track({...base,frame:f,checkFloor:true,
   feet:options,drop:safeDrop,
   shift:.025*footWorld.sway+.023*again-.018*flex-.019*gripB,
   travel:.022+.026*hold+.038*lowCatch+.026*flex+.027*again+.027*basketPick,
   tilt:.021+torsoToCart+.117*basketPick-.026*defeat,
   leanRoll:-.090*lowCatch+.086*flex-.076*again+.090*basketPick+.028*defeat+.018*footWorld.sway,
   twist:.12*checkout-.092*basketPick+.081*again-.035*flex,
   yaw:.19*glanceWheel-.27*rW-.14*dW-.38*basketPick+.76*checkout+.13*defeat+.040*react,
   pitch:.081+.339*glanceWheel+.12*rW+.157*dW+.17*basketPick+.193*checkout+.041*defeat+.092*lowCatch,
   roll:.031+.079*glanceWheel-.074*rW+.048*dW-.070*checkout-.047*defeat+.057*basketPick,
   blink:C(Math.max(.71*G(f,102,2.25),.83*G(f,151,2.16),.76*G(f,242,2.16),.66*G(f,345,2.16),.76*G(f,405,2.45),.85*G(f,509,2.18),.69*G(f,557,2.4))+.10*defeat),
   smile:.008+.134*P(f,178,193,201,214)-.078*defeat-.067*annoy,
   gaze:faceAim(.17*glanceWheel-.37*rW-.22*dW-.48*basketPick+.36*checkout,-.09-.68*glanceWheel-.44*rW-.49*dW-.38*basketPick-.41*checkout+.092*defeat),
   asymmetry:.031*idleSwing-.25*annoy+.22*defeat,
   face:{jaw:.30*lowCatch+.19*flex+.16*again+.12*react,
     browLiftL:.93*lowCatch+.15*rW+.142*basketPick+.18*checkout-.58*defeat,
     browLiftR:.62*lowCatch+.45*flex+.32*react+.48*checkout+.15*defeat,
     browTiltL:-.62*lowCatch+.49*annoy+.83*defeat,browTiltR:-.47*lowCatch+.42*dW+.32*defeat,
     pucker:.12*annoy+.055*defeat,width:-.32*lowCatch-.16*annoy-.26*defeat, 
     cornerL:-.18*annoy-.78*defeat,cornerR:-.21*annoy-.67*defeat,squint:.19*annoy+.32*defeat},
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
 bagY=L(.416,.267+.014*walk*Math.cos(t*4.9-.32)+.023*dW,carry)+.181*P(f,392,408,439,452)+.053*P(f,391,395,404,413);
 bagZ=L(basketHome.z,bagLocal.z,carry)+.065*P(f,402,414,431,443);
 basket.position.set(bagX,bagY,bagZ);
 basket.rotation.set(.050*walk*idleSwing*carry,L(.26,yaw+.035+.026*walk*Math.cos(t*5),carry),.031*walk*Math.sin(t*4.95+.59)*carry);
 basket.updateWorldMatrix(true,true);
 for(const side of ['L','R']){
  const sign=side==='L'?-1:1, wantBasket=side==='L'?Math.max(.72*basketPick,gripB):0;
  glove[side].pose(gripShape(Math.max(.96*hold,.99*gripB*(side==='L'))));
  const heldCart=onRed>onBlue?red:blue;
  const weight=Math.max(hold,wantBasket);
  const c=window.cartProbe||{};
  const p=heldCart.C.localToWorld(V((c.gripX??.179)*sign,heldCart.handleY+(c.barY??.031),heldCart.handleZ+(c.barZ??-.023)));
  const pBag=basket.localToWorld(V(.007,.428+(c.bagY??.033),c.bagZ??-.021));
  const reach=p.clone().lerp(pBag,wantBasket);
  const rest=B.root.localToWorld(V(sign*(.234+(side==='L'?.014:0)),.542-.026*checkout+.013*walk*Math.cos(t*3.7),.034+sign*.058*walk*idleSwing-.046*checkout));
  const aim=rest.clone().lerp(reach,weight);
  if(side==='L'){const bow=P(f,359,373,380,390);aim.x-=.081*bow;aim.y+=.037*bow;}
  const poleRelax=B.root.localToWorld(V(sign*.314,.806,-.113-.024*checkout));
  const poleGrip=V(a.x+sign*(.340+.052*again+.017*checkout),.900+.026*again,a.z-.105-.108*wantBasket);
  const pole=poleRelax.lerp(poleGrip,weight);
  const meta=wantBasket>hold?
    {node:basket,y:.428,z:0,half:.102,rad:.013}:
    {node:heldCart.C,y:heldCart.handleY,z:heldCart.handleZ,half:.282,rad:.019};
  pinInfo[side]=railFit(side,aim,pole,weight,meta);
  if(check&&weight>.97&&pinInfo[side].e>.018)issues.push('Hand slides off '+(wantBasket>.8?'basket':'bar')+' '+side+' '+pinInfo[side].e.toFixed(3));
 }
 sc.updateMatrixWorld(true);
 const lookDepth=camera(f,shot,a,q.z);
 const dir={...shot.direction,focus:cast[0].name,exposure:shot.id===1||shot.id===8?1.064:1.0};
 grade(f,dir);film(f,dir,cam);light.look.focus=lookDepth;light.look.air=.009;light.look.halation*=.54;
 const probe={f,shot:shot.id,root:[a.x,.002,a.z],feet:footWorld,red:r,blue:q,hold,carry,glanceWheel,checkout,
   handL:pinInfo.L.p.toArray(),handR:pinInfo.R.p.toArray(),errL:pinInfo.L.e,errR:pinInfo.R.e,issues};
 if(check){
  issues.push(...inspectHands(B),...inspectNeckline(B),...inspectMouth(B),...inspectBlocking({humans:cast,blockers:room.solids,tolerance:.016}));
  if(f%4===0||carry>.9&&f<401)issues.push(...inspectMeshSet(cast,room.solids,.007));
  issues.push(...mover(cast,room.solids,f,''+shot.id,30));
  const pp=V(),w0=blue.wheels[0],hub=w0.rotor.getWorldPosition(V()),WQ=w0.caster.getWorldQuaternion(new T.Quaternion()).invert();
  let shoe=Infinity,clearance=Infinity;
  for(const {o,ids} of soles)for(const side of ['L','R']){
   for(const i of ids[side]){
    o.getVertexPosition(i,pp).applyMatrix4(o.matrixWorld);clearance=Math.min(clearance,pp.y);
    if(side==='R'&&f>=447&&f<=464){
     const dx=pp.clone().sub(hub).applyQuaternion(WQ),x=Math.abs(dx.x)-.0195,rad=Math.hypot(dx.y,dx.z)-blue.wheelR;
     shoe=Math.min(shoe,x>0||rad>0?Math.hypot(Math.max(0,x),Math.max(0,rad)):Math.max(x,rad));
    }
   }
  }
  probe.floor=clearance;probe.nudgeGap=Number.isFinite(shoe)?shoe:null;
  probe.surface=surface(f,{carry,hold});
  for(const [name,value] of Object.entries(probe.surface.hits)){
   const allowed=name.endsWith('.handle')&&/\.hand[LR]\./.test(name)?.0032:
      name==='teal.boot.tire'&&f>=452&&f<=461?.0032:
      name.endsWith('interior')?0:.00215;
   if(value.d<-allowed)issues.push('Surface '+name+' '+(-1000*value.d).toFixed(2)+' mm'+(value.interpolated?' between frames':''));
  }
  if(probe.surface.stand.pen>.00175)issues.push('Handbasket base crosses stand top '+(1000*probe.surface.stand.pen).toFixed(2)+' mm');
  if(hold>.984){
   const obj=onRed>onBlue?'red':'teal';
   for(const side of ['L','R']){
    const gap=probe.surface.contact[obj+'.hand'+side+'.handle'];
    if(gap==null||gap>.007)issues.push('Cart skin does not meet handle '+side+' '+(1000*(gap??.1)).toFixed(2)+' mm');
   }
  }
  if(carry>.19&&gripB>.98){
   const gap=probe.surface.contact['handbasket.handL.handle'];
   if(gap==null||gap>.007)issues.push('Carry grip missing handle '+(1000*(gap??.1)).toFixed(2)+' mm');
  }
  if(f===453&&shoe>.008)issues.push('Actual boot misses tire at brush '+(1000*shoe).toFixed(2)+' mm');
  if(f>=452&&f<=461&&shoe<-.015)issues.push('Toe intersects swivel '+shoe.toFixed(3));
  if(f===beats.brush&&shoe>.040)issues.push('Nudge misses front caster '+shoe.toFixed(3));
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
window.ready=true;



