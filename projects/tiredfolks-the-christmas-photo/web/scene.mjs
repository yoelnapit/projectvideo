
import * as T from './lib/three.module.js';
import {loadActor} from './glb-actor.js';
import {raniDriver,standingPose,naturalWalkPose,walkProfile,reachWrist,inspectHands,blinkAt} from './rani-motion.js';
import {stageLanes,solveBody} from './body-control.js';
import {performanceTrack,secondary,atmosphere} from './performance-layer.js';
import {artDirection} from './art-direction.js';
import {storybookLight} from './anime-look.js';
import {createFinish} from './finish.js';
import {dressCast,inspectNeckline} from './cast-design.js';
import {inspectBlocking,inspectMeshSet,motionAudit} from './stage-clearance.js';
import {createContactShadows} from './contact-shadow.js';
import {validatePerformance} from './gesture.js';
import {createHand} from './bento-hand-local.mjs';
import {christmasRoom} from './christmas-room.mjs';

const TL=await (await fetch('timeline.json')).json(), W=+(new URLSearchParams(location.search).get('w')||1080),H=Math.round(W*16/9);
const M=T.MathUtils,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion();
const S=(x,a,b)=>M.smootherstep(x,a,b),L=M.lerp,P=(f,a,b,c,d)=>S(f,a,b)*(1-S(f,c,d)),G=(f,c,w)=>Math.exp(-((f-c)**2)/(w*w));
const ren=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
ren.setSize(W,H,false);document.body.appendChild(ren.domElement);
const sc=new T.Scene(),cam=new T.PerspectiveCamera(42,W/H,.014,18),photoCam=new T.PerspectiveCamera(64.0,W/H,.014,18),post=createFinish(ren,W,H);
const rig=storybookLight(sc,ren,{mood:'golden',span:3.16,mapSize:2048}); 
sc.background=new T.Color('#29263b');rig.key.position.set(-1.36,2.61,1.90);rig.key.target.position.set(.28,.74,-.26);
rig.key.color.set('#ffdcaf');rig.key.intensity=2.17;rig.key.shadow.normalBias=.008;rig.key.shadow.bias=-.00013;
rig.fill.color.set('#acccf5');rig.fill.groundColor.set('#785366');rig.fill.intensity=.93;rig.rim.color.set('#bed7ff');rig.rim.intensity=.66;rig.bounce.intensity=.27;
rig.look.inkStrength=.086;rig.look.creaseStrength=.062;rig.look.halation=.08;rig.look.sat=1.035;rig.look.film=.115;rig.look.vig=.145;
const room=christmasRoom(T,sc,cam),{mesh,group,mat,bead,rounded}=room;
const skylight={skyDome:{material:new T.MeshBasicMaterial({color:'#23314f'})}};
const shade=artDirection(sc,skylight,rig,TL);
const B=await loadActor(sc,'./Bento-V7.glb'),b=B.bones,person={actor:B,name:'Bento-V7-0',radii:{neck:.040,head:.085,torso:.056,upperArm:.036,forearm:.022,palm:.015}},cast=[person];
dressCast(cast,{original:true});validatePerformance(TL,[person.name]);
// Preserve original canonical neck and facial pieces; replace only the disconnected legacy hands.
const skin=B.meshes.find(o=>o.material.name==='SoftPeach'),geom=skin.geometry,pos=geom.attributes.position,ix=geom.index.array,keep=[];
for(let k=0;k<ix.length;k+=3){const t=[ix[k],ix[k+1],ix[k+2]],flags=t.map(a=>pos.getY(a)<.87);
 if(flags.some(v=>v!==flags[0]))throw Error('Original hand island is not separable');
 if(!flags[0])keep.push(...t);}
if(!keep.length||keep.length===ix.length)throw Error('Wrong Bento bind shape');
geom.setIndex(keep);geom.userData.surfaceVertices=Uint32Array.from(new Set(keep));
rig.finish(B.root,{bands:5});
const drive=raniDriver(B),track=performanceTrack(person,TL,null,0),cloth=secondary(B),wind=atmosphere(sc,TL,cast),walk=walkProfile(B);
const side={right:'L',left:'R'};
const hands=Object.fromEntries(Object.entries(side).map(([k,v])=>[k,createHand(B,v,skin.material)]));
const p=(k)=>b[k].getWorldPosition(V()),poseShape={
 rest:{thumb:[.13,.18,.116,-.10,.08],index:[.14,.19,.107,-.035],middle:[.25,.28,.17,.016],ring:[.32,.33,.20,.061],little:[.41,.37,.22,.091]},
 tap:{thumb:[.36,.32,.276,-.17,.20],index:[.023,.057,.092,-.024],middle:[.48,.47,.377,.039],ring:[.59,.56,.43,.11],little:[.64,.58,.41,.14]},
 brace:{thumb:[.07,.07,.13,-.14,.15],index:[.09,.15,.13,-.036],middle:[.20,.22,.166,.024],ring:[.30,.25,.212,.069],little:[.35,.34,.215,.107]},
 pinch:{thumb:[.30,.28,.20,.11,.05],index:[.29,.23,.12,-.08],middle:[.31,.37,.23,.031],ring:[.41,.41,.27,.04],little:[.48,.43,.25,.132]},
};
const blend=(a,b,t)=>Object.fromEntries(Object.keys(a).map(k=>[k,[0,1,2,3,4].map(i=>L(a[k]?.[i]??0,b[k]?.[i]??0,t))]));
stageLanes(cast,TL,room.solids);
const shadows=createContactShadows(3,{width:.237,depth:.186,opacity:.53});shadows.forEach(q=>sc.add(q.mesh));
const dolly=(c,t,fov)=>{cam.position.copy(c);cam.lookAt(t);cam.fov=fov;};
photoCam.position.copy(room.lens);photoCam.lookAt(-.111,.944,-.56);photoCam.updateProjectionMatrix();photoCam.updateMatrixWorld(true);

// Red cap is an accessory over the canonical Bento beanie. Only the padded top flops.
const velvet=mat('#a63637',.92),polar=mat('#e4d3b4',.96),redShadow=mat('#8e2f37',.94);
const hat=group(),gcap=new T.BufferGeometry(),nU=40,nV=18,verts=new Float32Array((nU+1)*(nV+1)*3),ind=[];
for(let j=0;j<nV;j++)for(let i=0;i<nU;i++){const a=j*(nU+1)+i,d=a+nU+1;ind.push(a,d,a+1,a+1,d,d+1);}
gcap.setAttribute('position',new T.BufferAttribute(verts,3));gcap.setIndex(ind);
const cap=mesh(gcap,velvet,0,0,0,hat);cap.frustumCulled=false;cap.material.side=T.DoubleSide;
// Fitted red understitch fills the slouch hinge over the wool beanie; the outer cap remains loose.
const capLining=mesh(new T.SphereGeometry(1,42,19,0,Math.PI*2,0,Math.PI/2),velvet,0,.012,0,hat);
capLining.scale.set(.190,.163,.190);

const ring=mesh(new T.TorusGeometry(.184,.024,13,64),polar,0,.002,0,hat);ring.rotation.x=Math.PI/2;ring.scale.set(1.089,1.041,1.14);
const pom=bead(.045,.042,.043,polar,0,0,0,hat);
for(let i=0;i<12;i++)bead(.017,.018,.018,polar,.035*Math.cos(i*2.399)*Math.sin(i),.028*Math.cos(i),.033*Math.sin(i*2.399)*Math.sin(i),pom).scale.multiplyScalar(20);
const collarJoin=new T.Euler();
function hatShape(slip,fix,frame){
 const e=slip*(1-.50*fix);
 const curve=new T.CatmullRomCurve3([V(),V(-.014,.091,.001),V(-.089-.029*e,.201-.067*e,.011+.011*e),
  V(-.175-.052*e,.240-.155*e,.008+.034*e),V(-.243-.036*e,.202-.252*e,.012+.075*e)]);
 const w=V(),t=V(),u=V(),v=V();for(let j=0;j<=nV;j++){
  const f=j/nV;curve.getPoint(f,w);curve.getTangent(f,t);
  u.crossVectors(t,V(0,0,1)).normalize();v.crossVectors(u,t).normalize();if(v.z<0)v.negate();
  const r=.184*(1-f)**.78+.005;
  for(let i=0;i<=nU;i++){const a=i/nU*2*Math.PI,amp=1+.045*Math.sin(5*a+f*5.3)+.032*Math.sin(8*a-f*3);
   const id=(j*(nU+1)+i)*3,tmp=w.clone().addScaledVector(u,r*Math.cos(a)*1.055*amp).addScaledVector(v,r*.966*Math.sin(a)*amp);
   verts.set(tmp.toArray(),id);}
 }
 gcap.attributes.position.needsUpdate=true;gcap.computeVertexNormals();
 pom.position.copy(curve.getPoint(1));
}
const panel=document.createElement('canvas');panel.width=260;panel.height=478;const ctx=panel.getContext('2d'),uiT=new T.CanvasTexture(panel);uiT.colorSpace=T.SRGBColorSpace;uiT.anisotropy=4;
room.phoneScreen.material.color.set('#ffffff');room.phoneScreen.material.map=uiT;
const photoRT=new T.WebGLRenderTarget(270,480,{colorSpace:T.SRGBColorSpace,depthBuffer:true});
let thumb=false,zLast=-99;
const clicks=[119,268,455],taps=[28,177,335];
const pulseBeep=[[34,63,84,102,110],[183,212,233,251,259],[343,381,408,438,446]];
function drawTimer(frame){
 const n=frame<148?0:frame<295?1:2,it=taps[n],shot=clicks[n],ph=M.clamp((frame-it)/(shot-it),0,1);
 const on=frame>=it&&frame<shot, hit=pulseBeep[n].some(a=>frame>=a&&frame<a+3);
 if(zLast===frame)return [ph,hit];zLast=frame;
 const g=ctx.createLinearGradient(0,0,260,478);g.addColorStop(0,'#233040');g.addColorStop(1,'#0a141e');ctx.fillStyle=g;ctx.fillRect(0,0,260,478);
 ctx.fillStyle='#1e2940';ctx.beginPath();ctx.roundRect(14,51,232,300,13);ctx.fill();
 ctx.fillStyle='#6a5754';ctx.beginPath();ctx.roundRect(108,214,99,67,7);ctx.fill();
 ctx.fillStyle='#485d53';for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(33-i*7,248+i*11);ctx.lineTo(67,128+i*30);ctx.lineTo(100+i*7,248+i*11);ctx.closePath();ctx.fill();}
 ctx.fillStyle='#f5d085';for(let i=0;i<13;i++){const a=i*2.39,r=10+i;ctx.beginPath();ctx.arc(66+r*Math.cos(a),171+i*6,1.5,0,7);ctx.fill();}
 ctx.strokeStyle='#aab7c455';ctx.lineWidth=1.7;
 for(const [x,y] of [[24,67],[235,67],[24,334],[235,334]]){const i=x===24?1:-1,j=y===67?1:-1;ctx.beginPath();ctx.moveTo(x+14*i,y);ctx.lineTo(x,y);ctx.lineTo(x,y+14*j);ctx.stroke();}
 const y=198,r=46;ctx.fillStyle=hit?'#38302bdb':'#111822d9';ctx.beginPath();ctx.arc(132,y,60,0,7);ctx.fill();
 ctx.strokeStyle=on?'#fdb469':'#e6dece';ctx.lineCap='round';ctx.lineWidth=6;ctx.beginPath();ctx.arc(132,y,r,-Math.PI/2,-Math.PI/2+2*Math.PI*(on?Math.max(.033,1-ph):.997));ctx.stroke();
 ctx.strokeStyle=on?'#ffdfb0':'#e5dfd0';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(132,y-20);ctx.lineTo(132,y+1);ctx.lineTo(146,y+7);ctx.stroke();ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(124,y-55);ctx.lineTo(140,y-55);ctx.stroke();
 for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(104+i*26,305,4.3,0,7);ctx.fillStyle=(on&&ph>(i+1)*.245)?'#485154':'#ffd48e';ctx.fill();}
 ctx.beginPath();ctx.arc(130,370,33,0,7);ctx.strokeStyle='#f0e5d4';ctx.lineWidth=3.5;ctx.stroke();ctx.beginPath();ctx.arc(130,370,26,0,7);ctx.fillStyle=on?'#ca825b':'#eee6d8';ctx.fill();
 uiT.needsUpdate=true;return [ph,hit];
}

function solveTip(anatomy,marker,goal,pole){
 let e=[];
 const id=side[anatomy],n='hand'+id;for(let j=0;j<14;j++){
  const d=goal.clone().sub(hands[anatomy].get(marker).p);
  if(d.lengthSq()<1.9e-7)break;
  e=reachWrist(B,id,p(n).addScaledVector(d,.92),pole,.011);
  sc.updateMatrixWorld(true);
 }return e;
}
const stockWalk=[{start:43,end:98,d:1.221,steps:5,lead:'L',lift:.062},{start:193,end:239,d:1.245,steps:4,lead:'R',lift:.053},{start:354,end:419,d:1.18,steps:4,lead:'L',lift:.048}];
const dipTimes=[[104,136],[241,258],[421,445]];
const fotoN=[1,2,3];
const docRows=[];
function stage(outF,check=false,deep=false){
 const cut=TL.shots.find(i=>outF>=i.start&&outF<i.end)??TL.shots.at(-1);
 const freeze=cut.id===4||cut.id===8||cut.id===13;
 const f=freeze?(cut.id===4?119:cut.id===8?268:455):outF;
 const n=f<148?0:f<295?1:2, review=cut.id===12;
 const w=stockWalk[n],t=taps[n],flash=clicks[n];
 const start=t-14,release=t+11,tr=review?0:P(f,start,t-1,t+1,Math.min(w.start-1,release)),loading=review?0:P(f,start-4,t-1,t+3,w.start);
 const motion=f>=w.start&&f<w.end, served=f>=w.end&&!review;
 const [[sA,sB]]= [dipTimes[n]];
 const seat=served?S(f,sA,sB):0;
 const knee=served?P(f,sA-9,sA+4,sB-3,sB+14):0;
 const startle=n===0?G(f,119,5.1):n===1?G(f,266,6):0;
 const candid=n===2?P(f,426,445,470,479):0;
 const nod=review?P(outF,515,521,523,534):0;
 const warmLook=n===2?S(f,446,460):0;
 const flopping=n===1?S(f,247,258):0;
 const capReach=n===1?P(f,253,266,273,286):0;
 const capFix=n===1?S(f,266,276):0;
 B.root.position.set(.175,.007,1.23);B.root.rotation.set(0,review?-.065:0,0);
 const st=standingPose(B,f,{fps:TL.fps,seed:TL.seed});
 const step=naturalWalkPose({...walk, f, fps:30, startFrame:w.start, endFrame:w.end, zStart:0,steps:w.steps,
  stepLen:2*w.d/(w.steps-1),lift:w.lift,lead:w.lead,armSwing:n===2?.20:.35,mood:'calm',smile:0});
 const walkW=review?0:P(f,w.start-1,w.start+6,w.end-4,w.end+3),relax=P(f,w.start-2,w.start+9,w.end-1,w.end+13);
 // Backpedal with eyes on timer. Mirror the ground travel and heel/toe roll, not actor handedness.
 const feet={};
 for(const k of ['L','R']){const a=step.feet[k];feet[k]={z:review?.010:-a.z, lift:motion?a.lift:0,pitch:motion?-.48*a.pitch:0,out:.015};}
 const backup=review?0:-step.travel, floorLean=.038*knee-.018*seat;
 const bump=served&&f>sB?(.009*Math.exp(-(f-sB)/6.8)*Math.sin((f-sB)*.52))*seat:0;
 const breath=served?.004*Math.sin((f-sB)*.12):0;
 const raise=.11+ .24*loading+.16*G(f,w.end-25,13)*(n===2?.47:1)+.35*knee*(n===0?1:n===1?.69:.51)+.075*startle;
 const body=track({...st,frame:outF,checkFloor:true,feet,
  travel:backup-(.356+.031*candid)*seat-.038*knee+.06*loading+(review?.11:0),
  drop:L(st.drop,step.drop,walkW)+.224*seat+.025*knee*(1-.65*seat)+bump+.015*loading+(.014+.025*Number(n===1))*walkW,
  tilt:L(.023,step.tilt*.48+.049,walkW)+.145*loading+.22*knee-.122*seat-.076*candid+(.105*Number(n===0)+.024)*startle,
  twist:step.twist*walkW*.50-.085*loading+.031*knee-.224*startle*Number(n===0)-.036*candid,
  shift:step.shift*walkW+.015*loading-.021*seat-.049*candid,
  leanRoll:-.052*loading+.035*knee-.10*startle*Number(n===0)-.145*candid+.083*flopping,
  pelvisYaw:-.052*loading+.012*seat+walkW*step.pelvisYaw*.47,pelvisRoll:walkW*step.pelvisRoll+.035*candid,
  yaw:-.115*loading+.045*walkW-.052*seat-.193*startle*Number(n===0)-.16*flopping+.11*candid+(review?-.13:0),
  pitch:.038+.101*loading+.022*walkW+.025*knee-.101*startle+.033*seat+.056*candid-.036*warmLook+.138*nod+(review?.072:0),
  roll:-.015*loading-.048*capReach+.078*candid-.032*knee,
  gaze:[-.07-.22*loading+.21*flopping-.23*candid+(review?-.19:0),-.08-.23*loading+.19*startle-.16*flopping-.035*candid-.10*nod-(review?.21:0)],
  blink:Math.max(.83*blinkAt(f/30,1)*(1-.92*startle),.48*G(f,252,3.5),.72*G(f,441,5.3),.65*G(f,511,3.6)),
  smile:review?.022+.29*S(outF,500,523):.018+.09*S(f,239,247)*(n===1?1-S(f,248,260):0)+.238*candid+.066*warmLook,
  arms:{
   L:{raise:raise+.13*startle+.52*capReach, swing:-.58*loading+.59*knee-.13*seat+.70*capReach-step.arms.L.swing*walkW*.59,
      bend:.31+.60*loading+.45*knee+.57*capReach+.18*seat,turn:L(L(-.22,-.64,loading),.38,capReach),pitch:L(.036,.16,loading),wave:-.10+.31*capReach},
   R:{raise:.12+.22*knee*(n===0?1:n===1?.54:.36)+.24*startle, swing:.40*knee*(n===0?1:n===1?.44:.29)+.22*startle-.13*seat-step.arms.R.swing*walkW*.58,
      bend:.24+.30*knee+.17*seat+.22*startle,turn:-.07-.14*knee,pitch:.023,wave:.067+.048*knee}
  }
 },f);
 const issues=solveBody(B,drive,body);b.browL.position.y+=.014*startle+.009*flopping-.004*candid;b.browR.position.y+=.023*startle-.006*flopping;
 b.browL.rotation.z-=.124*startle-.089*candid;b.browR.rotation.z+=.104*startle+.064*flopping;
 cloth(f/30,wind(f,{focus:person.name})*.1);
 hands.right.pose(blend(blend(blend(poseShape.rest,poseShape.brace,knee),poseShape.tap,loading),poseShape.pinch,capReach));
 hands.left.pose(blend(poseShape.rest,poseShape.brace,knee));
 sc.updateMatrixWorld(true);
 const photoPhase=(f>=t&&f<flash)?1:0;
 room.act(f,seat,photoPhase*.55+(pulseBeep[n].some(a=>f>=a&&f<a+3)?.45:0));
 hat.visible=true;const wearing=n===1;capLining.visible=wearing;
 hatShape(flopping,capFix,f);
 if(wearing){
  hat.position.copy(b.head.localToWorld(V(0,.404,-.013)));
  collarJoin.set(.019,.026,.045+.28*flopping-.14*capFix,'YXZ');
  hat.quaternion.copy(b.head.getWorldQuaternion(Q())).multiply(Q().setFromEuler(collarJoin));
 }else{
  hat.position.copy(room.couch.localToWorld(V(-.759,.635,-.099)));
  collarJoin.set(-.38,.20,1.00,'YXZ');hat.quaternion.setFromEuler(collarJoin);
 }
 sc.updateMatrixWorld(true);
 const shotTap=room.screenButton.clone().add(V(0,0,-.0013));
 if(tr>.001){
  const joints=[b.armL,b.elbowL,b.handL],baseQ=joints.map(k=>k.quaternion.clone());
  const rest=hands.right.get('indexPad').p,r=Math.max(.84,tr),goal=rest.clone().lerp(shotTap,r);
  goal.y-=.021*Math.sin(Math.PI*r);
  issues.push(...solveTip('right','indexPad',goal,V(-.378,.902,1.409)));
  const approach=S(tr,0,.868);
  if(approach<.9999){
   joints.forEach((k,i)=>k.quaternion.copy(baseQ[i].slerp(k.quaternion,approach)));
   sc.updateMatrixWorld(true);
   const transitionPoint=p('handL'),transitionElbow=p('elbowL');
   issues.push(...reachWrist(B,'L',transitionPoint,transitionElbow,.012));
   sc.updateMatrixWorld(true);
  }
 }
 const hatTarget=hat.localToWorld(V(-.186,-.006,.091));
 if(capReach>.001){
  const rest=hands.right.get('indexPad').p,goal=rest.clone().lerp(hatTarget,capReach);
  goal.x-=.095*Math.sin(Math.PI*capReach);goal.z+=.043*Math.sin(Math.PI*capReach);
  issues.push(...solveTip('right','indexPad',goal,V(-.552,.911,-.151)));
 }
 // Keep rested forearms supported on the near thighs in the good photograph.
 if(candid>.50&&!review){
  for(const slot of ['right','left']){
   const id=side[slot],h=p('hips'),kn=p('shin'+id),y=slot==='right'?.150:.064,
         goal=h.clone().lerp(kn,slot==='right'?.77:.36).add(V(slot==='right'?-.035:.142,y,slot==='right'?.042:.054));
   const w=P(f,433,448,470,478)*.97,mark=hands[slot].get('palmPad').p,rest=mark.clone().lerp(goal,w);
   issues.push(...solveTip(slot,'palmPad',rest,V(slot==='right'?-.335:.659,h.y+.166,h.z-.046)));
  }
 }
 for(const [j,k] of ['footL','footR','hips'].entries()){const v=p(k); shadows[j].place([v.x,.005,v.z+(j===2?0:.037)],j===2?.11:feet[k.endsWith('L')?'L':'R'].lift);}
 const stId=cut.id;
 if([3,4,7,8,11,13].includes(stId)){
  cam.position.copy(photoCam.position);cam.quaternion.copy(photoCam.quaternion);cam.fov=photoCam.fov-(stId===13?.92*S(outF,541,598):0);
 }else if(stId===1||stId===5||stId===9){
  const z=S(f,cut.start,cut.end),left=stId===1;
  dolly(V(left?-.929:-.765,L(left?1.418:1.355,left?1.383:1.32,z),L(1.042,1.117,z)),V(-.059,1.213,1.642),left?33.8:34.9);
 }else if(stId===12){
  const z=S(outF,481,540);
  dolly(V(-.809-.022*z,1.556,1.017+.026*z),V(-.080-.034*z,1.269,1.627),42.4);
 }else{
  const z=S(f,cut.start,cut.end),fast=stId===2; 
  const x=fast?2.474:stId===6?2.469:2.419;
  dolly(V(x-.128*z,L(1.298,1.199,z),fast?1.080-.190*z:1.131-.308*z),V(-.062,.862,L(.916,-.131,z)),fast?52.2:50.5);
 }
 cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
 shade(outF,cut.direction);
 const cool=stId===2||stId===6;
 rig.look.focus=cam.position.distanceTo(stId===1||stId===5||stId===9||stId===12?shotTap:p('head').add(V(.0,-.095,.031)));
 rig.look.flash=outF===flash?.77:outF===flash+1?.31:0;
 if(stId===13||stId===4||stId===8){rig.look.printGrain=.040;rig.look.film=.18;rig.look.vig=.165;}else{rig.look.printGrain=0;rig.look.film=.115;rig.look.vig=.142;}
 const [countdown,beep]=drawTimer(f);
 const screen=room.phoneScreen.material;screen.map=review&&outF>=499&&thumb?photoRT.texture:uiT;
 const handNow=hands.right.get('indexPad').p,hip=p('hips');
 const contact={tap:handNow.distanceTo(shotTap),hat:handNow.distanceTo(hatTarget),tripodParts:room.solids.length};
 const cropPoint=(q)=>q.clone().project(cam).toArray();
 if(check){
  const foleyPose=[motion,feet.L.lift,feet.R.lift];
  const boxes=room.solids;
  issues.push(...inspectHands(B),...inspectNeckline(B),...inspectBlocking({humans:cast,blockers:boxes,tolerance:.011}),...move(cast,boxes,outF,String(cut.id),30));
  if(deep&&((outF%4===0)||tr>.92||capReach>.92))issues.push(...inspectMeshSet(cast,boxes,.009));
  if(tr>.975&&contact.tap>.010)issues.push('Finger missed screen at '+(contact.tap*1000).toFixed(2)+'mm');
  if(capReach>.98&&contact.hat>.012)issues.push('Finger missed hat at '+(contact.hat*1000).toFixed(2)+'mm');
  if(tr>.91){let cross=-1;for(const a of hands.right.surface())if(Math.abs(a.x-room.screenButton.x)<.059&&a.y>1.122&&a.y<1.348)cross=Math.max(cross,a.z-1.725);if(cross>.0048)issues.push('Finger through phone '+(1000*cross).toFixed(1)+'mm');}
  if(!review&&seat>.994&&Math.abs(hip.y-.080-(.388-.015*seat))>.034)issues.push('Seat support gap '+(hip.y-.080-(.388-.015*seat)).toFixed(3));
 }
 return {f:outF,s:f,shot:stId,capReach,tr,seat,loading,feet,hip:hip.toArray(),contact,issues,head:cropPoint(p('head').add(V(0,.23,.064))),hand:cropPoint(handNow),pom:cropPoint(hat.localToWorld(pom.position.clone())),stand:cropPoint(room.screenButton),palm:[...hands.right.get('palmPad').p.toArray()],neck:p('head').toArray()};
}
const move=motionAudit();
function ensurePhoto(){
 if(thumb)return;stage(455);
 const t=ren.getRenderTarget();ren.setRenderTarget(photoRT);ren.render(sc,photoCam);ren.setRenderTarget(t);thumb=true;
}
window.inspectFrame=f=>stage(f,true,true).issues;
window.detail=f=>stage(f,true,false);
window.renderFrame=(f,c)=>{if(f>=481&&f<541)ensurePhoto();stage(f);post.render(sc,cam,c?{...rig.look,...c,flash:rig.look.flash}:rig.look);};
window.samplePlants=()=>['L','R'].map(side=>({name:person.name,side,lift:B.plants[side]?.lift??0,point:p('foot'+side).toArray(),distance:cam.position.distanceTo(B.root.position)}));
window.ready=true;

