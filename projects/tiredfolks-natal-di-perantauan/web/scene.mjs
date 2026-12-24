
import * as T from './lib/three.module.js';
import {loadActor} from './glb-actor.js';
import {raniDriver,standingPose,reachWrist,inspectHands,blinkAt,attentionPose} from './rani-motion.js';
import {stageLanes,solveBody} from './body-control.js';
import {performanceTrack,secondary,atmosphere} from './performance-layer.js';
import {garmentTrack} from './motion-dynamics.js';
import {artDirection} from './art-direction.js';
import {filmLights} from './film-light.js';
import {storybookLight,animeOutline} from './anime-look.js';
import {createFinish} from './finish.js';
import {dressCast,inspectNeckline} from './cast-design.js';
import {inspectBlocking,inspectMeshSet,motionAudit,inspectSightlines} from './stage-clearance.js';
import {createContactShadows} from './contact-shadow.js';
import {validatePerformance} from './gesture.js';
import {inspectMouth} from './mouth-surface.js';
import {createHand} from './bento-hand-local.mjs';
import {buildHome,buildKos} from './natal-sets.mjs';
const TL=await (await fetch('./timeline.json')).json(),M=T.MathUtils;
const W=+(new URLSearchParams(location.search).get('w')||1080),Ht=Math.round(W*16/9);
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion(),L=M.lerp,S=M.smootherstep,
 P=(f,a,b,c,d)=>S(f,a,b)*(1-S(f,c,d)),G=(f,c,w)=>Math.exp(-((f-c)**2)/(w*w));
const ren=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
ren.setSize(W,Ht,false);document.body.appendChild(ren.domElement);
const homeS=new T.Scene(),kosS=new T.Scene();homeS.background=new T.Color('#342939');kosS.background=new T.Color('#252e47');
const H=buildHome(homeS),K=buildKos(kosS);
const cam=new T.PerspectiveCamera(43,W/Ht,.017,22),hCam=new T.PerspectiveCamera(52,.56,.024,14),kCam=new T.PerspectiveCamera(45,.56,.025,12);
const post=createFinish(ren,W,Ht);
const [B,I,F]=await Promise.all([loadActor(kosS,'./Bento-V7.glb'),loadActor(homeS,'./Ibu.glb'),loadActor(homeS,'./Hana.glb')]);
const person=(a,n)=>({actor:a,name:n,human:true,radii:{head:.086,torso:.056,upperArm:.033,forearm:.021,palm:.013,thigh:.048,shin:.035,shoe:.033}});
const bP=person(B,'Bento-V7-0'),hP=[person(I,'Ibu-1'),person(F,'Hana-2')],all=[bP,...hP];dressCast(all,{original:true});validatePerformance(TL,all.map(a=>a.name));
const make=(sc,set,mood,palette,group)=>{
 const draft=W<=540;
 const light=storybookLight(sc,ren,{mood,span:3.31,mapSize:draft?1024:2048});
 for(const m of group){light.finish(m.actor.root,{bands:5});animeOutline(m.actor.root,{thickness:.00114,color:light.look.ink});}
 const t={...TL,mood,palette,gradeStrength:palette==='amberInterior'?.65:.69,quality:draft?'draft':'final'};
 const world={solids:set.fixed,ground:set.floor,skyDome:{material:new T.MeshBasicMaterial({color:'#7b8da9'})}};
 const film=filmLights(sc,world,light,{blockers:set.solids},group,t);
 const warm=mood==='golden',a=light.key,target=a.target;
 a.position.set(warm?-1.204:-.652,warm?2.69:2.24,warm?1.72:1.05);target.position.set(warm?-.26:.038,.86,-.36);
 a.intensity=warm?2.56:1.82;a.color.set(warm?'#ffd5a0':'#d3ddff');a.shadow.normalBias=.0063;a.shadow.bias=-.00015;
 light.fill.intensity=warm?.81:.74;light.fill.color.set(warm?'#c1c9e4':'#9db6df');light.fill.groundColor.set(warm?'#ad7161':'#5a516c');
 light.rim.position.set(warm?1.1:.93,warm?1.9:1.76,-1.29);light.rim.intensity=warm?.573:.828;light.rim.color.set(warm?'#fac483':'#9cb8fa');
 light.bounce.intensity=warm?.52:.245;
 Object.assign(light.look,{inkStrength: .086, creaseStrength:.060, sat:warm?1.065:.924, film:.11,vig:.15});
 const art=artDirection(sc,world,light,t);
 return {light,film,art,cast:group,sc,set};
};
const home=make(homeS,H,'golden','amberInterior',hP),kos=make(kosS,K,'night','lonelyCity',[bP]);
window.probeStats={home:home.film.stats,kos:kos.film.stats};
// Isolate the original neck/head surfaces. Only the old disconnected hands change in this staged performance.
const skin=B.meshes.find(o=>o.material.name==='SoftPeach'),geo=skin.geometry,pos=geo.attributes.position,ix=geo.index.array,kep=[];
for(let i=0;i<ix.length;i+=3){const tri=[ix[i],ix[i+1],ix[i+2]],v=tri.map(x=>pos.getY(x)<.87);if(v.some(t=>t!==v[0]))throw Error('Nonseparable Bento hand');if(!v[0])kep.push(...tri);}
if(!kep.length||kep.length===ix.length)throw Error('Unexpected Bento hand partition');geo.setIndex(kep);geo.userData.surfaceVertices=Uint32Array.from(new Set(kep));
const hands={L:createHand(B,'L',skin.material),R:createHand(B,'R',skin.material)};
const shape={
 loose:{thumb:[.15,.21,.135,-.097,.05],index:[.16,.19,.12,-.024],middle:[.25,.24,.16,.014],ring:[.33,.30,.20,.066],little:[.40,.38,.22,.104]},
 lift:{thumb:[.19,.21,.16,-.08,.04],index:[.105,.14,.12,-.04],middle:[.16,.19,.14,.018],ring:[.22,.23,.18,.06],little:[.32,.30,.18,.112]},
 fork:{thumb:[.52,.33,.21,.18,.16],index:[.39,.30,.14,-.065],middle:[.40,.46,.27,.042],ring:[.50,.52,.34,.10],little:[.64,.57,.39,.148]}
};
const blend=(a,b,t)=>Object.fromEntries(Object.keys(a).map(k=>[k,[0,1,2,3,4].map(i=>L(a[k]?.[i]??0,b[k]?.[i]??0,t))]));
const R=new Map(all.map((p,i)=>[p.actor,{driver:raniDriver(p.actor),track:performanceTrack(p,TL,null,i),cloth:secondary(p.actor),garment:garmentTrack(p,TL)}]));
stageLanes(hP,TL,H.solids);stageLanes([bP],TL,K.solids);
const takeHome=atmosphere(homeS,TL,hP),takeKos=atmosphere(kosS,TL,[bP]),move=motionAudit(),targets=[];
const grounded=new Map();
for(const p of all){const sc=p===bP?kosS:homeS;const spots=createContactShadows(2,{width:.185,depth:.145,opacity:.57});spots.forEach(o=>sc.add(o.mesh));grounded.set(p.actor,spots);}
const Kshot=new T.WebGLRenderTarget(270,480,{colorSpace:T.SRGBColorSpace,depthBuffer:true});
const Hshot=new T.WebGLRenderTarget(270,480,{colorSpace:T.SRGBColorSpace,depthBuffer:true});
const ui=document.createElement('canvas');ui.width=270;ui.height=480;const ctx=ui.getContext('2d');const callIcon=new T.CanvasTexture(ui);callIcon.colorSpace=T.SRGBColorSpace;
function icon(){
 ctx.fillStyle='#1b2234';ctx.fillRect(0,0,270,480);
 const g=ctx.createRadialGradient(135,215,22,135,215,180);g.addColorStop(0,'#344453');g.addColorStop(1,'rgba(53,70,79,0)');ctx.fillStyle=g;ctx.fillRect(0,0,270,480);
 ctx.fillStyle='#b0595b';ctx.beginPath();ctx.arc(135,238,44,0,2*Math.PI);ctx.fill();
 ctx.fillStyle='#f1e2d1';ctx.beginPath();ctx.moveTo(102,238);ctx.quadraticCurveTo(133,216,168,237);ctx.lineTo(163,249);ctx.quadraticCurveTo(157,253,151,245);ctx.quadraticCurveTo(134,239,119,246);ctx.quadraticCurveTo(113,255,107,249);ctx.closePath();ctx.fill();
 callIcon.needsUpdate=true;
}
icon();
const baseCall=H.call.g.position.clone(),baseChair=H.seat.g.position.clone(),baseGlass=H.glassA.g.position.clone();
const restF=K.fork.position.clone(),restFQ=K.fork.quaternion.clone();
const at=(actor,n)=>actor.bones[n].getWorldPosition(V());
const clock=(f,id)=>TL.shots.find(i=>f>=i.start&&f<i.end)??TL.shots.at(-1);
const aim=(c,p,q,fov)=>{c.position.copy(p);c.lookAt(q);c.fov=fov;c.updateProjectionMatrix();c.updateMatrixWorld(true);};
const add=(x,a,b,w)=>x.clone().lerp(a,w).add(b);
const aL=(p,side)=>p.bones['hand'+side].position.clone().normalize();
const handPt=(p,s,l=.061)=>p.bones['hand'+s].localToWorld(aL(p,s).multiplyScalar(l));
function nReach(p,s,mark,goal,pole,ramp=1){
 const bone=p.bones['hand'+s],joints=[p.bones['arm'+s],p.bones['elbow'+s],bone],base=joints.map(x=>x.quaternion.clone());
 const get=typeof mark==='function'?mark:()=>handPt(p,s,mark);
 let out=[];
 for(let i=0;i<22;i++){const delta=goal.clone().sub(get());if(delta.lengthSq()<1.14e-6)break;out=reachWrist(p,s,at(p,'hand'+s).addScaledVector(delta,.56),pole,.021);bone.updateWorldMatrix(true,false);}
 if(ramp<.996){
  joints.forEach((n,j)=>n.quaternion.copy(base[j].slerp(n.quaternion,ramp)));
  bone.updateWorldMatrix(true,false);
  out=reachWrist(p,s,at(p,'hand'+s),at(p,'elbow'+s),.019);
 }
 return out;
}
function baseline(actor,f,s={}){
 const n=R.get(actor),base=standingPose(actor,f,{fps:30,seed:TL.seed});
 return {...base,frame:f,checkFloor:true,...s};
}
function doPose(actor, f, pose, blendWind){
 const {driver,track,cloth,garment}=R.get(actor),b=track(pose,f);
 const issues=solveBody(actor,driver,b);
 cloth(f/30,blendWind*.12+garment(f));
 const sp=grounded.get(actor);
 for(const [j,s] of ['L','R'].entries()){const w=at(actor,'foot'+s);sp[j].place([w.x,.003,w.z+.032],actor.plants[s]?.lift??0);}
 return issues;
}
function homeStage(f,deep=false){
 const issues=[];
 const slide=S(f,2,24),phoneSet=S(f,16,40),release=S(f,40,54),lift=P(f,92,118,147,171),thanks=P(f,154,168,197,213),bye=P(f,190,206,220,237);
 H.seat.g.position.copy(baseChair).add(V(.012*slide,0,.141*slide-.006*G(f,26,3)));
 H.seat.g.rotation.y=-.09+.061*slide;
 H.call.g.position.copy(baseCall).add(V(-.018*(1-phoneSet),.056*(1-phoneSet),-.075*(1-phoneSet)));
 H.call.g.rotation.set(.060*(1-phoneSet),-1.14-.15*(1-phoneSet),-.067*(1-phoneSet));
 H.tr.pulse(f);
 I.root.position.set(.144,.003,-.915);I.root.rotation.y=.205;
 F.root.position.set(-.531,.004,.681);F.root.rotation.y=1.38;
 homeS.updateMatrixWorld(true);
 const phoneHead=H.call.g.localToWorld(V(.005,.087,.014));
 const pull=1-S(f,26,43);
 const phoneLean=.80*P(f,-21,4,44,65),turnLook=S(f,31,70);
 let ai=baseline(I,f,{travel:.146*phoneLean,drop:.016+.034*phoneLean,shift:.029*phoneLean,tilt:.042+.163*phoneLean+.025*lift,
  twist:.23*phoneLean+.058*lift,yaw:-.075,pitch:.224+.05*phoneLean,roll:-.043+.075*thanks,
  smile:.055+.34*P(f,51,110,195,228),blink:blinkAt(f/30,2)*.86,gaze:[.298,-.23],
  arms:{L:{raise:.18+.12*thanks,bend:.21+.17*thanks,swing:-.24,turn:-.27,pitch:-.03},R:{raise:.19+.33*phoneLean+.53*bye,bend:.19+.47*phoneLean+.42*bye,swing:-.19+.30*phoneLean+.21*bye,fold:.33*bye,turn:-.17-.24*phoneLean+.70*bye,pitch:.04,wave:.086*bye*Math.sin(f*.31)}}});
 ai=attentionPose(I,ai,phoneHead,f,{start:22,duration:57,reactionSmile:ai.smile});
 let af=baseline(F,f,{travel:.018+.023*pull,drop:.021+.024*pull,shift:.011*pull,tilt:.052+.168*pull+.049*thanks,
  twist:-.053*pull-.084*bye,yaw:-.12-.09*pull,pitch:.107+.028*pull,roll:.033+.071*thanks-.044*bye,
  smile:.093+.41*P(f,41,109,176,219),blink:blinkAt(f/30,4)*.85,gaze:[.27,-.19],
  arms:{L:{raise:.17+.25*pull,bend:.32+.44*pull,swing:.19+.19*pull,turn:-.18-.38*pull,pitch:.02},
   R:{raise:.14+.53*bye,bend:.25+.54*bye,swing:-.47+.44*bye,fold:.70*bye,turn:-.1+.88*bye,wave:.07*bye*Math.sin((f-211)*.32)}}});
 af=attentionPose(F,af,phoneHead,f,{start:22,duration:46,reactionSmile:af.smile});
 issues.push(...doPose(I,f,ai,takeHome(f,{focus:'Ibu-1'})),...doPose(F,f,af,takeHome(f,{focus:'Hana-2'})));
 const chairMark=H.seat.g.localToWorld(H.seat.grip.clone().add(V(-.024,.040+(f>24?.046*G(f,30,4.5):0),-.013)));
 if(pull>.003)issues.push(...nReach(F,'L',.067,chairMark,at(F,'armL').add(V(.081,-.169,.128)),pull));
 const idleF=1,shoulder=at(F,'armR');
 const free=shoulder.clone().add(V(.023,-.314,-.101)),freePole=shoulder.clone().add(V(-.023,-.139,-.154));
 free.z=Math.max(free.z,.464);freePole.z=Math.max(freePole.z,.447);
 if(idleF>.002)issues.push(...nReach(F,'R',.039,free,freePole,idleF));

 const contact=H.call.g.localToWorld(V(.064,.028,-.010));
 const takeAway=S(f,40,56),retract=1-S(f,53,65);
 if(retract>.002){
  const gripTarget=contact.clone().lerp(V(.327,1.032,-.646),takeAway);
  issues.push(...nReach(I,'R',.065,gripTarget,V(.397,1.133,-.722),retract));
 }
 if(phoneLean>.001){
  const arm=at(I,'armL'),standby=arm.clone().add(V(-.104,-.342,-.031));
  issues.push(...nReach(I,'L',.045,standby,arm.clone().add(V(-.159,-.179,-.067)),S(phoneLean,0,.22)));
 }
 const gPoint=H.glassA.g.localToWorld(V(.020,.051,0));
 homeS.updateMatrixWorld(true);
 if(deep){
  if(f<=24&&handPt(F,'L',.067).distanceTo(chairMark)>.025)issues.push('Chair grasp missed');
  if(f>=15&&f<=40&&handPt(I,'R',.065).distanceTo(contact)>.025)issues.push('Phone grip missed');
 }
 return {issues,chair:chairMark,phone:contact,glass:gPoint,pull,release,glassRaise:lift,chairGap:handPt(F,'L',.067).distanceTo(chairMark),phoneGap:handPt(I,'R',.065).distanceTo(contact)};
}
function bowlFork(f,lip){
 const fork=K.fork,after=f>=484;
 const dip=V(.195,.858,-.065),ready=V(.246,.901,-.104);
 const angle1=Q().setFromEuler(new T.Euler(-.69,.16,.075,'YXZ'));
 const qUp=Q().setFromUnitVectors(V(0,0,-1),V(-.31,-.16,-.938).normalize());
 const qB=Q().setFromUnitVectors(V(0,0,-1),V(-.285,.433,-.855).normalize());
 const high=lip.clone().sub(V(0,.006,-.081).applyQuaternion(qB)).add(V(0,-.006,.014));
 const lift=S(f,485,520),lower=S(f,539,578);
 const a=dip.clone().lerp(high,lift).lerp(ready,lower);
 if(after){fork.position.copy(a);fork.quaternion.copy(angle1.clone().slerp(qB,lift).slerp(qUp,lower));}
 else{fork.position.copy(restF);fork.quaternion.copy(restFQ);}
 K.bite.visible=f>=485&&f<532;
 fork.updateMatrixWorld(true);
 return {reach:Number(after),bite:P(f,508,522,532,544),handle:fork.localToWorld(V(.010,.004,.043)),tines:fork.localToWorld(V(0,.005,-.081)),lip,lower};
}
function kosStage(f,deep=false){
 B.root.position.set(.030,.003,-.447);B.root.rotation.y=-.075;
 const Kphone=K.call.g.localToWorld(V(0,.062,.020));
 const early=P(f,71,104,156,185),bye=P(f,187,204,217,230);
 const soft=S(f,243,288)*(1-S(f,317,351)),lookN=S(f,350,409),receive=P(f,494,522,538,560),breath=.004*Math.sin(f*.115);
 let pose=baseline(B,f,{
  travel:-.052+.024*early+.039*lookN+.009*receive,drop:.194+breath+.012*soft,
  feet:{L:{z:.036,lift:0,out:.018},R:{z:.061,lift:0,out:.021}},
  tilt:.044+.045*early+.075*soft+.092*lookN+.041*receive,twist:-.065-.093*early+.117*lookN,
  shift:-.011-.022*soft+.016*receive,leanRoll:-.033-.061*soft+.052*lookN,
  pelvisYaw:.019,pelvisRoll:-.032,roll:.034+.059*soft-.051*lookN,
  yaw:-.20+.29*lookN,pitch:.120+.095*soft+.092*lookN-.078*receive,
  smile:.111+.293*early+.077*bye-.078*soft+.094*P(f,357,391,438,481)+.102*P(f,546,564,603,632),
  gaze:[-.28+.42*lookN,-.16-.11*lookN],blink:Math.max(.86*blinkAt(f/30,0),.80*G(f,252,3.4),.83*G(f,337,4.1),.69*G(f,547,4.4)),
  arms:{L:{raise:.115+.54*(early*.63+bye*.80),fold:.58*early+.856*bye,bend:.54+.56*early+.54*bye,turn:-.25+.84*bye+.58*early,swing:-.048+.165*early+.188*bye,pitch:.04,wave:-.063+.115*bye*Math.sin(f*.26)},
  R:{raise:.135+.29*lookN,bend:.49+.45*lookN,swing:.16+.15*lookN,turn:-.18-.34*lookN,wave:-.055}}
 });
 const target=Kphone.clone().lerp(V(.196,.817,-.116),lookN).lerp(V(.14,.99,-.102),receive*.36);
 const e=attentionPose(B,pose,target,f,{start:4,duration:37,reactionSmile:pose.smile});
 // Scene-specific gaze remains low and leads the slight head drift; preserve neck in profile.
 e.pitch=M.clamp(e.pitch,.11,.287);e.twist*=.71;e.pitch-=.07*receive;
 e.speech=[.18*receive,1];
 const issues=doPose(B,f,e,takeKos(f,{focus:'Bento-V7-0'}));
 const mouth= B.bones.head.localToWorld(V(.003,.127,.132));
 const fork=bowlFork(f,mouth);const hold=1;
 hands.L.pose(blend(shape.loose,shape.lift,.26*early+.74*bye));
 hands.R.pose(blend(shape.loose,shape.fork,fork.reach*hold));
 kosS.updateMatrixWorld(true);
 const marker=()=>hands.R.get('indexPad').p;
 const palm=()=>hands.R.get('palmPad').p;
 if(f<484){
  const h=at(B,'hips'),k=at(B,'shinR');
  const resting=h.clone().lerp(k,.66).add(V(.025,.135,.011));
  issues.push(...nReach(B,'R',palm,resting,V(.400,.754,-.570)));
 }else issues.push(...nReach(B,'R',marker,fork.handle,V(.391,.885,-.351)));
 K.vent(f);kosS.updateMatrixWorld(true);
 if(deep){
  if(f>=454&&f<=565&&fork.reach>.975&&marker().distanceTo(fork.handle)>.018)issues.push('Fork grip missed');
  if(f>=522&&f<=531&&fork.tines.distanceTo(fork.lip)>.028)issues.push('Fork missed mouth');
  if(fork.tines.y<.689)issues.push('Fork through desk');
 }
 return {issues,...fork,handGap:marker().distanceTo(fork.handle)};
}
function lighting(p,f,cut,camera){
 const a=p.light,old=a.look;
 p.art(f,cut.direction);
 p.film(f,cut.direction,camera);
 old.inkStrength=.083;old.creaseStrength=.060;
 old.halation*=.59;old.foc=0;old.focus=camera.position.distanceTo(p===home?at(I,'head').add(V(.0,.21,.11)):at(B,'head').add(V(0,.205,.092)));
 old.sharpen=.07;
}
function setupViews(){
 const kl=K.call.g.localToWorld(K.call.lens.clone()),hl=H.call.g.localToWorld(H.call.lens.clone());
 aim(kCam,kl,V(.017,1.166,-.326),63.0);
 aim(hCam,hl,V(-.357,1.211,-.453),56.5);
}
function stage(f,review=false){
 const cut=clock(f),hroom=f<251,p=hroom?home:kos;
 const A=hroom?homeStage(f,review):null,D=kosStage(f,review);
 setupViews();
 const t=S(f,cut.start,cut.end);
 if(cut.id===1)aim(cam,V(-.746-.035*t,1.612,2.522-.065*t),V(.020,.894,-.211),56.2);
 else if(cut.id===2)aim(cam,V(-.448+.031*t,1.257,.201-.063*t),V(.201,.883,-.302),39.5);
 else if(cut.id===3)aim(cam,V(-.036+.070*t,1.458,1.736-.095*t),V(-.049,1.100,-.393),50.5);
 else if(cut.id===4)aim(cam,V(-.423+.042*t,1.199,.126-.042*t),V(.222,.892,-.343),35.7);
 else if(cut.id===5){
  const q=S(f,265,338);
  cam.position.copy(kCam.position).add(V(-.028*q,.013*q,-.019*q));cam.quaternion.copy(kCam.quaternion);cam.fov=kCam.fov+.86*q;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
 }else if(cut.id===6)aim(cam,V(.877-.072*t,1.515,1.645-.118*t),V(-.210,.786,-.462),55.4);
 else aim(cam,V(.667-.028*t,1.255,.809-.045*t),V(.058,1.025,-.299),45.5);
 const issues=[];
 if(review){
  const human=p.cast,boxes=p.set.solids;
  issues.push(...(hroom?[...A.issues,...D.issues]:D.issues));
  for(const {actor} of human)issues.push(...inspectHands(actor),...inspectNeckline(actor),...inspectMouth(actor));
  issues.push(...inspectBlocking({humans:human,blockers:boxes,tolerance:.012}),...move(human,boxes,f,String(cut.id),30));
  if(f%4===0||(hroom&&f<=50)||(!hroom&&f>=444&&f<=538&&f%2===0))issues.push(...inspectMeshSet(human,boxes,.010));
  // These are a live 3D call from actual cast and matching room/cue, not a flat lookalike.
  const active=H.call.g.localToWorld(V(0,0,.014));const q=active.project(cam);
  if(hroom&&f<=40&&f>=9&&Math.abs(q.x)>1.03)issues.push('Opening call screen out of frame');
 }
 const pmeta=(q)=>q.clone().project(cam).toArray();
 return {f,cut:cut.id,p,A,D,issues,homeFrame:hroom,openPhone:pmeta(H.call.g.localToWorld(V(0,0,.012))),chair:pmeta(H.seat.g.localToWorld(V(0,.44,.14))),mother:pmeta(at(I,'head').add(V(.0,.176,.08))),
  bento:pmeta(at(B,'head').add(V(.0,.18,.07))),kosCup:pmeta(K.bowl.localToWorld(V(0,.10,0))),world:{mouth:D.lip.toArray(),tines:D.tines.toArray(),handGap:D.handGap}};
}
function rtImage(k,c,rt,f,cut,other){
 lighting(k,f,cut,c);const old=ren.getRenderTarget();other.display.visible=false;
 ren.setRenderTarget(rt);ren.render(k.sc,c);ren.setRenderTarget(old);other.display.visible=true;
}
const palette=new T.Color();
window.inspectFrame=f=>stage(f,true).issues;
window.detail=f=>{const d=stage(f,true);return {f:d.f,shot:d.cut,issues:d.issues,chairGap:d.A?.chairGap??null,phoneGap:d.A?.phoneGap??null,screen:d.openPhone,chair:d.chair,mother:d.mother,kosCup:d.kosCup,bento:d.bento,world:d.world};};
window.samplePlants=()=>all.flatMap(({actor,name})=>['L','R'].map(side=>({name,side,lift:actor.plants?.[side]?.lift??0,point:at(actor,'foot'+side).toArray(),distance:cam.position.distanceTo(actor.root.position)})));
window.renderFrame=(f,grade)=>{
 const d=stage(f),cut=clock(f);
 K.call.g.visible=cut.id!==5;K.call.support.visible=cut.id!==5;
 const disconnect=S(f,232,248);
 if(d.homeFrame){
  rtImage(kos,kCam,Kshot,f,cut,K.call);
  H.call.screen(disconnect>.961?callIcon:Kshot.texture);
  H.call.display.material.color.copy(palette.setRGB(1,1,1)).multiplyScalar(disconnect>.961?1:1-.91*disconnect);
  H.call.led.visible=f<246;
 }else{
  K.call.screen(callIcon,f<=291?'#c8d5da':'#4c535d');
  K.call.led.visible=false;
 }
 lighting(d.p,f,cut,cam);
 post.render(d.p.sc,cam,grade?{...d.p.light.look,...grade}:d.p.light.look);
};
// Aligned traces for local QA and bento-to-phone matching.
window.seatFit=f=>{
 stage(f);const den=B.meshes.find(m=>m.material.name==='Bento washed indigo denim');const a=den.geometry.attributes.position,v=V(),qr=K.seat.g.matrixWorld.clone().invert();
 let out={f,min:2,maxDepth:0,front:0,tail:0,central:0,hit:[]};
 for(let i=0;i<a.count;i++){den.getVertexPosition(i,v);den.localToWorld(v);v.applyMatrix4(qr);if(Math.abs(v.x)>.193||Math.abs(v.z)>.193||v.y>.391)continue;
 out.min=Math.min(out.min,v.y);if(v.y<.351){if(v.z<-.08)out.front++;else if(v.z>.09)out.tail++;else out.central++;if(out.hit.length<8)out.hit.push(v.toArray());}}
 out.hip=at(B,'hips').toArray();out.support=K.seat.g.position.toArray();return out;
};
window.ready=true;

