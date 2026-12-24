import * as T from './lib/three.module.js';
import {loadActor} from './glb-actor.js';
import {raniDriver,reachWrist,palmNormal,inspectHands,standingPose} from './rani-motion.js';
import {storybookLight} from './anime-look.js';
import {paintedVista} from './ghibli-env.js';
import {createFinish} from './finish.js';
import {filmLights} from './film-light.js';
import {artDirection} from './art-direction.js';
import {stageLanes,solveBody} from './body-control.js';
import {inspectMouth} from './mouth-surface.js';
import {createContactShadows} from './contact-shadow.js';
import {inspectBlocking,inspectMeshSet,motionAudit} from './stage-clearance.js';
import {dressCast,inspectNeckline} from './cast-design.js';
import {validatePerformance} from './gesture.js';
import {createSet} from './sticker-set.mjs';
import {createHand} from './bento-hand-local.mjs';
import {polygonSurface,inspectPair,liftPaper} from './sticker-signed-surface.mjs';
import {stickerAct} from './sticker-acting.mjs';
import {returnBeats} from './sticker-return.mjs';
import {storyClock,editClock,shakeBeat} from './sticker-shake.mjs';
const TL=await(await fetch('timeline.json')).json(),W=+(new URLSearchParams(location.search).get('w')||1080),Ht=Math.round(W*16/9);
const Tm=T.MathUtils,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion(),s=(f,a,b)=>Tm.smootherstep(f,a,b),lerp=Tm.lerp,gs=(f,c,r)=>Math.exp(-(((f-c)/r)**2));
const sc=new T.Scene(),ren=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});ren.setSize(W,Ht,false);document.body.appendChild(ren.domElement);
const cam=new T.PerspectiveCamera(36.5,W/Ht,.02,27),fin=createFinish(ren,W,Ht);
const light=storybookLight(sc,ren,{mood:'golden',span:2.30,mapSize:1536});
light.key.position.set(-2.21,3.37,1.34);light.key.target.position.set(.03,1.07,.29);light.key.color.set('#ffe5bd');light.key.intensity=2.26;
light.key.shadow.bias=-.00016;light.key.shadow.normalBias=.007;
light.fill.color.set('#dcedf4');light.fill.groundColor.set('#986f5e');light.fill.intensity=1.14;
light.rim.color.set('#fff1d8');light.rim.intensity=.42;light.bounce.intensity=.29;light.look.inkStrength=.09;light.look.creaseStrength=.103;
light.look.cinf=0;light.look.film=.146;light.look.vig=.13;sc.background=new T.Color('#b3a69a');
const set=createSet(T,sc,light,cam,W);
set.apple.position.x=.079;set.apple.position.z=.571;set.cutting.position.x=.091;set.cutting.position.z=.609;
const vista=paintedVista({mood:'golden',seed:3129,width:1.68,height:1.15});
vista.position.copy(set.windows.center).add(V(0,-.58,.064));sc.add(vista);
const B=await loadActor(sc,'./Bento-V7.glb'), bones=B.bones, cast=[{actor:B,name:'Bento-0'}];
validatePerformance(TL,cast.map(x=>x.name));dressCast(cast,{original:true});
const legacy=B.meshes.find(m=>m.material?.name==='SoftPeach'),face=B.meshes.find(m=>m.material?.name==='FacePeach');
if(!legacy||!face)throw Error('Expected Bento skin surfaces are not present');
// The asset faces positive Z, so the bone labels are opposite the physical left/right as seen from the front.
const anatomical={L:'R',R:'L'};const rigs=Object.fromEntries(['L','R'].map(side=>[side,createHand(B,anatomical[side],legacy.material)]));
// Keep the active Bento neck/rear skin and remove only the two old disconnected hand islands.
const oldGeom=legacy.geometry, oldPos=oldGeom.attributes.position, oldIx=oldGeom.index.array, stable=[];
for(let k=0;k<oldIx.length;k+=3){
 const ids=[oldIx[k],oldIx[k+1],oldIx[k+2]],old=ids.map(i=>oldPos.getY(i)<.87);
 if(old.some(v=>v!==old[0]))throw Error('Nonseparable canonical Bento hand island');
 if(!old[0])stable.push(...ids);
}
if(!stable.length||stable.length===oldIx.length)throw Error('Unexpected canonical Bento neck/hand partition');
oldGeom.setIndex(stable);oldGeom.userData.surfaceVertices=Uint32Array.from(new Set(stable));
legacy.visible=true;
const lightTL={...TL,set:'loft',weather:'clear',palette:'goldenMemories',gradeStrength:.55,quality:W<=540?'draft':'final'};
const envLight={ground:set.floor,solids:set.solids.map(o=>o.node),skyDome:{material:new T.MeshBasicMaterial({color:'#d5c7b6'})}};
const film=filmLights(sc,envLight,light,{blockers:set.solids},cast,lightTL);
light.key.position.set(-2.21,3.37,1.34);light.key.target.position.set(.03,1.07,.29);light.key.intensity=2.55;
light.rim.position.set(2.12,2.47,-2.35);
const style=artDirection(sc,envLight,light,lightTL);
window.probeStats=film.stats;
stageLanes(cast,TL,set.solids);
light.finish(B.root,{bands:5});
const drive=raniDriver(B),j=k=>bones[k].getWorldPosition(V()),frameDir=(x,y,z)=>V(x,y,z).applyQuaternion(bones.head.getWorldQuaternion(Q()));

const apX=set.apple.position.x,apZ=set.apple.position.z,appleY=set.apple.position.y,fruitO=set.apple.position.clone(),fruitN=V(.35,.51,.78).normalize();
sc.updateMatrixWorld(true);
function rayFruit(p,n){
 const cast=new T.Raycaster(p.clone().addScaledVector(n,.082),n.clone().negate(),.004,.16);
 return cast.intersectObject(set.fruit,false)[0]?.point;
}
const stamp=rayFruit(fruitO,fruitN);if(!stamp)throw Error('No apple peel surface');
const unitQ=(n0,u0)=>{
 const n=n0.clone().normalize(),y=u0.clone().addScaledVector(n,-u0.dot(n));
 if(y.lengthSq()<.005)y.copy(V(1,0,0)).addScaledVector(n,-n.x);
 y.normalize();const x=y.clone().cross(n).normalize();return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,n));
};
const baseArms={L:{swing:.24,bend:.30,raise:.090,turn:.22,gesture:'rest'},R:{swing:.25,bend:.35,raise:.090,turn:.17,gesture:'rest'}};
function body(f){
 const a=standingPose(B,f,{fps:30,seed:24});
 const focusApple=s(f,2,23)*(1-s(f,77,96)),trouble=s(f,87,121)*(1-s(f,134,159)),meet=s(f,142,176)*(1-s(f,211,231));
 const relief=s(f,203,228)*(1-s(f,253,275)),returnToApple=s(f,228,269),itch=s(f,272,291)*(1-s(f,336,359));
 const reflex=s(f,297,322)*(1-s(f,340,356)),calm=s(f,348,398),chore=s(f,401,466),last=s(f,458,499);
 B.root.position.set(-.012,0,.108);
 return {...a,frame:f,checkFloor:true, feet:{L:{z:.079,out:.013},R:{z:-.016,out:.020}},
  travel:.022+.049*focusApple+.029*meet+.013*returnToApple+.018*chore,
  drop:.021+.012*focusApple+.005*trouble+.007*meet-.008*reflex+.004*chore,
  shift:-.009+.031*focusApple+.021*trouble+.005*meet-.012*reflex+.020*chore,
  tilt:.050+.107*focusApple+.074*meet+.040*returnToApple-.016*reflex+.024*chore+.006*Math.sin(f*.066),
  twist:.061*focusApple+.029*trouble-.034*meet-.015*reflex-.029*chore,
  leanRoll:-.023*focusApple-.018*trouble+.014*meet+.036*reflex-.016*calm+.022*chore,
  yaw:-.03+.135*focusApple+.135*trouble+.050*meet+.113*relief+.098*returnToApple+.092*reflex-.036*calm+.086*chore-.027*last-.016*Math.sin(f*.066),
  pitch:.135+.180*focusApple+.082*trouble+.113*meet+.084*relief+.097*returnToApple+.046*itch-.073*reflex-.069*calm+.122*chore-.077*last+.012*Math.sin(f*.084),
  roll:-.017+.021*focusApple-.050*trouble-.010*meet-.021*relief+.046*reflex-.017*calm+.031*last,
  gaze:[.06+.158*focusApple+.22*trouble+.055*meet+.165*relief+.098*returnToApple-.092*reflex+.081*chore-.064*last,-.26-.16*focusApple-.129*trouble-.154*meet-.18*relief-.184*returnToApple-.051*itch+.064*reflex+.128*calm-.15*chore+.069*last],
  blink:Math.max(.76*gs(f,82,2.35),.74*gs(f,124,2.78),.83*gs(f,156,2.44),.79*gs(f,232,2.43),.90*gs(f,285,3.4),.43*gs(f,309,4.2),.66*gs(f,328,4.3),.78*gs(f,398,2.6),.76*gs(f,454,2.3)),
  smile:.012+.091*relief+.109*calm-.067*chore+.023*last,emotion:'neutral',arms:{L:{...baseArms.L},R:{...baseArms.R}}};
}

// Separate edit time from the inherited contact clock. The longer struggle
// is NEW hand/body animation, not a slow-down of the V4 gestures.
function actionClock(e){
 if(e<=87)return e;if(e>=190)return e-53;
 const t=(e-87)/103;
 return 87+50*t+19*t*(1-t)*(1-2*t);
}
const pulse=(e,a,b,c,d)=>s(e,a,b)*(1-s(e,c,d));
function lookBusy(e,f){
 const b=returnBeats(e,{s,pulse,g:gs});
 const drift=e<=285?f:232+.13*(e-285);
 const st=body(drift);
 const study=pulse(e,74,91,127,141),grit=pulse(e,106,122,155,174),skeptic=pulse(e,159,177,200,213);
 const clean=pulse(e,253,271,292,315),see=s(e,297,317),cross=pulse(e,364,394,417,441);
 st.frame=e;
 st.tilt+=.058*study+.012*grit-.013*clean+.016*see+.039*cross+.055*b.breath+.036*b.settle;
 st.drop+=.006*study-.004*clean+.006*b.load+.008*cross+.019*b.breath+.021*b.settle;
 st.travel+=.017*study-.010*clean+.028*cross+.009*b.annoy;
 st.shift+=.017*grit-.021*see+.027*b.leftCheck;
 st.twist-=.087*see-.039*b.leftCheck;
 st.roll+=.031*skeptic-.037*clean+.047*see-.040*b.load-.041*b.leftCheck+.053*b.annoy;
 st.yaw+=.142*study+.128*grit+.093*clean-.250*see+.110*cross+.324*b.leftCheck;
 st.pitch+=.083*study+.079*grit-.064*clean+.058*see+.053*cross-.041*b.rightClean+.089*b.settle;
 st.blink=Math.max(st.blink,.66*gs(e,120,2.2),.72*gs(e,174,3),.63*gs(e,287,2.35),.75*gs(e,328,2.2),.78*gs(e,442,2.5),.84*gs(e,544,3.3));
 st.smile+=.059*clean-.026*grit-.032*skeptic-.031*b.load-.014*cross+.008*b.rightClean-.064*b.annoy;
 if(e>=88){
  const handLook=s(e,181,213),watchDrop=pulse(e,140,151,167,180),cleanLook=s(e,248,263),rightLook=s(e,279,291);
  st.target=V(.217-.113*handLook,1.061-.087*watchDrop+.021*handLook,.542+.041*watchDrop)
   .lerp(V(.173,1.072,.533),cleanLook)
   .lerp(V(-.222+b.shake,1.063+b.load*.013,.541),rightLook)
   .lerp(V(-.070,1.105,.543),cross)
   .lerp(V(-.190,1.085,.536),b.rightClean)
   .lerp(V(.167,1.015,.552),b.leftCheck);
 }
 return st;
}

drive(body(0));sc.updateMatrixWorld(true);
const cover=set.tool.canvas(352,248,(a,w,h)=>{
 const g=a.createLinearGradient(0,0,w,h);g.addColorStop(0,'#18b9ac');g.addColorStop(1,'#08777c');a.fillStyle=g;a.fillRect(0,0,w,h);
 a.strokeStyle='#e6faf0';a.lineWidth=9;a.beginPath();a.roundRect(17,13,w-34,h-26,66);a.stroke();
 a.fillStyle='#f7edab';a.beginPath();a.ellipse(w*.51,h*.52,w*.21,h*.267,-.22,0,Math.PI*2);a.fill();
 a.fillStyle='#0c7b69';a.beginPath();a.ellipse(w*.529,h*.48,13.3,46,-.66,0,Math.PI*2);a.fill();
 a.beginPath();a.ellipse(w*.486,h*.55,11.5,33.2,.65,0,Math.PI*2);a.fill();
});
const wid=.0355,hi=.0264,segX=16,segY=10,rest=[],UV=[],tri=[];
for(let y=0;y<=segY;y++)for(let x=0;x<=segX;x++){
 const u=x/segX*2-1,t=y/segY*2-1,ax=u*Math.sqrt(1-.32*t*t),ay=t*Math.sqrt(1-.32*u*u);
 rest.push(ax*wid*.5,ay*hi*.5,0);UV.push(.5+.5*ax,.5+.5*ay);
 if(x<segX&&y<segY){const a=x+y*(segX+1);tri.push(a,a+1,a+segX+1,a+1,a+segX+2,a+segX+1);}
}
const stickerGeo=new T.BufferGeometry();stickerGeo.setAttribute('position',new T.Float32BufferAttribute(rest,3));stickerGeo.setAttribute('uv',new T.Float32BufferAttribute(UV,2));stickerGeo.setIndex(tri);stickerGeo.computeVertexNormals();
const paper=new T.Mesh(stickerGeo,new T.MeshStandardMaterial({map:cover,roughness:.635,emissive:'#006f7e',emissiveIntensity:.14,side:T.FrontSide}));
paper.add(new T.Mesh(stickerGeo,new T.MeshStandardMaterial({color:'#45afae',roughness:.94,emissive:'#176c6b',emissiveIntensity:.22,side:T.BackSide})));paper.receiveShadow=true;sc.add(paper);
const startQ=unitQ(fruitN,V(0,1,0)),ps=stickerGeo.attributes.position;
const supports=createContactShadows(2,{width:.235,depth:.32,opacity:.50,spreadHeight:.13});supports.forEach(o=>sc.add(o.mesh));

const shapes={
 rest:{thumb:[.14,.19,.13,-.11,.09],index:[.20,.23,.12,-.02],middle:[.26,.30,.18,0],ring:[.33,.38,.22,.04],little:[.40,.39,.23,.085]},
 open:{thumb:[.08,.05,.07,-.16,.03],index:[.16,.19,.10,-.08],middle:[.26,.24,.13,.01],ring:[.34,.32,.22,.06],little:[.41,.37,.23,.11]},
 pinch:{"thumb":[0.38159,0.416,0.094,0.22718,-0.090332],"index":[0.78,0.79362,0.60616,0.627607,0.026395],"middle":[0.500999,0.71,0.43,0.028546,0],"ring":[0.70353,0.72,0.44,0.053,0.074749],"little":[0.721162,0.7,0.4,0.208999,0.004979]},
 flick:{"thumb":[0.38,0.25,0.125,0.1,-0.19],"index":[0.46,0.64,0.27,-0.29,0.07],"middle":[0.48,0.55,0.31,0.04,0],"ring":[0.542388,0.731461,0.37,0.071,0.077974],"little":[0.65,0.64,0.31,0.218314,0]},
 tap:{thumb:[.315,.29,.14,-.09,-.04],index:[.082,.12,.055,-.04],middle:[.22,.25,.13,.023],ring:[.32,.34,.18,.061],little:[.43,.38,.22,.091]}
};
const passDigits={"thumb":[0.08,0.05,0.07,-0.16,0.03],"index":[0.196,0.244,0.1204,-0.1052,0],"middle":[0.633641,0.68,0.36,-0.10179,-0.089256],"ring":[0.653564,0.73337,0.39,0.161031,0.046877],"little":[0.619765,0.677926,0.42,0.217363,0]};
const blendShapes=(o,p,v)=>Object.fromEntries(Object.keys(o).map(k=>[k,[0,1,2,3,4].map(i=>lerp(o[k]?.[i]||0,p[k]?.[i]||0,v))]));
let controls={
 L:[[0,.20,.03,.03],[28,.39,-.13,.025],[44,.46,-.214,.06],[61,.38,.134,.075],[75,.23,.25,.08],[95,.18,.24,-.015],[113,.07,.13,-.14],[132,.20,.04,-.08],[156,.32,.22,-.06],[175,.32,.21,-.07],[196,.25,.10,-.055],[214,.15,.17,.07],[241,.25,.06,.033],[499,.28,.065,.024]],
 R:[[0,.24,.05,.05],[133,.24,.04,.039],[150,.49,.03,.12],[174,.74,.22,.20],[188,.67,.22,.16],[208,.42,.23,.15],[232,.33,.09,.06],[258,.27,.048,-.023],[287,.34,-.08,.012],[304,.53,.23,.10],[321,.62,.46,.16],[343,.58,.416,.16],[369,.38,.15,.07],[403,.22,.04,-.028],[499,.29,.04,.03]]
};

function ct(keys,f){
 let i=0;while(i+1<keys.length-1&&f>keys[i+1][0])i++;
 const [a,b]=[keys[i],keys[i+1]],pre=keys[i-1],after=keys[i+2],dt=b[0]-a[0],t=Tm.clamp((f-a[0])/dt,0,1);
 const harmonic=(p,q)=>p*q<=0?0:2*p*q/(p+q);
 const p=(j)=>{const d=(b[j]-a[j])/dt,l=pre?harmonic((a[j]-pre[j])/(a[0]-pre[0]),d):.65*d,r=after?harmonic(d,(after[j]-b[j])/(after[0]-b[0])):.65*d;
  return (2*t**3-3*t*t+1)*a[j]+(t**3-2*t*t+t)*l*dt+(-2*t**3+3*t*t)*b[j]+(t**3-t*t)*r*dt;};
 return {turn:p(1),wave:p(2),pitch:p(3)};

}
function fit(side,key,target,pole){let issue=[];const h=rigs[side],point=typeof key==="function"?key:()=>h.get(key).p;
 for(let i=0;i<12;i++){
  const d=target.clone().sub(point());if(d.lengthSq()<.000000035)break;
  const native=anatomical[side],q=j('hand'+native).addScaledVector(d,.90);issue=reachWrist(B,native,q,pole,.012);
  sc.updateMatrixWorld(true);
 }
 return {issue,miss:point().distanceTo(target)};
}
const mover=motionAudit(),member={actor:B,name:'Bento-0',radii:{neck:.050,head:.094,torso:.071,upperArm:.043,forearm:.030,palm:.018}};
function framing(e,w,delivery){
 const alt=new URLSearchParams(location.search).get('angle')==='b';
 if(e<27){
   cam.position.set(-.56,1.58,1.96);cam.lookAt(.030,1.160,.330);cam.fov=36.2;
 }else if(e<86){
   cam.position.set(-.287,1.367,1.442);cam.lookAt(.069,1.063,.515);cam.fov=34.95;
 }else if(delivery>=225&&delivery<290){
   // Observe the hinge in profile. The lens does not follow the wrists.
   cam.position.set(alt?-.917:-.752,alt?1.415:1.421,alt?1.393:1.489);
   cam.lookAt(-.228,1.103,.467);cam.fov=alt?41.0:39.4;
 }else if(delivery>=316&&delivery<360){
   // Same side of the eyeline, but high enough to see the bright edge
   // caught between the two actual contact pads instead of lining up fists.
   cam.position.set(alt?-.470:-.252,alt?1.711:1.661,alt?1.174:1.137);
   cam.lookAt(alt?-.091:-.084,1.053,.517);cam.fov=alt?35:33.8;
 }else if(e<516){
   // One observer at the worktop. Frame the body and resting forearm so this
   // looks like someone making a snack, not fingers presented to the camera.
   cam.position.set(alt?-.524:-.372,1.474,1.735);
   cam.lookAt(.010,1.135,.507);cam.fov=alt?42.1:41.9;
 }else{
   cam.position.set(-.265,1.356,1.643);cam.lookAt(.051,1.133,.483);cam.fov=39.1;
 }
 cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
 light.look.focus=cam.position.distanceTo(delivery>=225&&delivery<290?V(-.216,1.108,.486):delivery>=316&&delivery<360?V(-.081,1.054,.520):V(.012,e<86?1.045:1.135,e<86?.52:.42));
 return e<27?'snack':e<86?'paper-on-apple':delivery>=225&&delivery<290?'wrist-profile':delivery>=316&&delivery<360?'sticker-edge-insert':e<516?'one-tabletop-take':'surrender';
}

const skinNet=Object.fromEntries(['L','R'].map(k=>[k,polygonSurface(rigs[k].mesh,{hand:true,sampleStep:17})]));
const tipNet=Object.fromEntries(['L','R'].map(k=>[k,polygonSurface(rigs[k].mesh,{hand:true,filter:p=>p.y>.043,sampleStep:18})]));
const fruitNet=polygonSurface(set.fruit,{sampleStep:12});
const woolNet=B.meshes.filter(m=>/^Bento (black wool|charcoal rib)$/.test(m.material?.name??''))
 .map(o=>polygonSurface(o,{filter:p=>p.y>.82&&p.y<1.24,sampleStep:30})).filter(o=>o.triangleCount);
const act=stickerAct(B);
function tabFrame(p,n,away,d=.0105){
 const z=n.clone().normalize(),x=away.clone().addScaledVector(z,-away.dot(z));
 if(x.lengthSq()<.000001)x.copy(V(-1,0,0)).addScaledVector(z,z.x);
 x.normalize();const y=z.clone().cross(x).normalize();
 const q=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
 return {p:p.clone().addScaledVector(x,d).addScaledVector(z,.0018),q,n:z,x};
}
// A vertical separating plane for the full deformed hand skins/paper
// against the actual upper-face and brow vertices on EVERY audited frame.
// This is stronger than relying on a wrist distance or a no-contact cue.
const foreheadRanges=B.meshes.filter(m=>['FacePeach','WarmBrow'].includes(m.material?.name)).map(m=>{
 const p=m.geometry.attributes.position, ids=[];
 for(let i=0;i<p.count;i++)if(m.material.name==='WarmBrow'||p.getY(i)>=1.403)ids.push(i);
 return {m,ids};
});
if(!foreheadRanges.length||!foreheadRanges.some(a=>a.ids.length>30))throw Error('Actual forehead vertices were not found');
function foreheadProof(){
 let faceLo=Infinity,leftHi=-Infinity,rightHi=-Infinity,paperHi=-Infinity;
 const q=V();
 for(const {m,ids} of foreheadRanges)for(const i of ids)faceLo=Math.min(faceLo,m.getVertexPosition(i,q).applyMatrix4(m.matrixWorld).y);
 for(const [k,h] of Object.entries(rigs)){const m=h.mesh,p=m.geometry.attributes.position;let top=-Infinity;
  for(let i=0;i<p.count;i++)top=Math.max(top,m.getVertexPosition(i,q).applyMatrix4(m.matrixWorld).y);
  if(k==='L')leftHi=top;else rightHi=top;
 }
 for(let i=0;i<ps.count;i++)paperHi=Math.max(paperHi,q.fromBufferAttribute(ps,i).applyMatrix4(paper.matrixWorld).y);
 return {faceLo,leftHi,rightHi,paperHi,handGap:faceLo-Math.max(leftHi,rightHi),paperGap:faceLo-paperHi};
}

let prevMotion=null;
function narrow(e,f,delivery){
 const peel=f>=26&&f<=80,swap=f>=144&&f<=222,end=e>=293&&e<=476, other=f>=91&&f<=135;
 const m={};
 const largest=(reports)=>reports.reduce((a,b)=>b&&b.depth>a.depth?b:a,{depth:0,hits:0,worst:null});
 if(peel||e>=292&&e<=479)m.apple=largest((peel?['L']:['L','R']).map(k=>inspectPair(skinNet[k],fruitNet,e,{max:.013,keep:p=>p.raw.y>.023})));
 if(swap||end){
  m.cross=largest(['L','R'].map(k=>inspectPair(skinNet[k],skinNet[k==='L'?'R':'L'],f,{max:.011,keep:p=>p.raw.y>.021})));
  m.knit=largest(['L','R'].flatMap(k=>woolNet.map(o=>inspectPair(skinNet[k],o,f,{max:.0068,keep:p=>p.raw.y>.007}))));
 }
 if(peel||swap||end||other){
  const k=peel||other?['L']:['L','R'];
  m.digits=largest(k.map(a=>inspectPair(tipNet[a],tipNet[a],f,{same:true,max:.0085,keep:p=>p.raw.y>.066})));
 }
 const at=['L','R'].map(x=>j('hand'+anatomical[x]));
 const v=prevMotion&&prevMotion.f===delivery-1?at.map((p,i)=>p.clone().sub(prevMotion.at[i])):null;
 m.wristStep=v?.map(x=>x.length());
 m.wristChange=v&&prevMotion.v?v.map((p,i)=>p.clone().sub(prevMotion.v[i]).length()):null;
 prevMotion={f:delivery,at,v};return m;
}

let tweak={};
const supportCloth=B.meshes.filter(m=>/^Bento (black wool|charcoal rib)$/.test(m.material?.name)).map(m=>{
 const a=m.geometry.attributes.position,ix=[];
 for(let i=0;i<a.count;i+=4)if(a.getX(i)<-.157&&a.getY(i)>.56&&a.getY(i)<1.27)ix.push(i);
 return {m,ix};
});
function tableSafety(side,tipName,target,pole,result){
 if(side!=='R')return result;
 // Use the garment vertices, not a bare wrist marker: a heavy sleeve sits
 // on the edge before the skin reaches it. Keep cloth and wood separate.
 for(let round=0;round<3;round++){
  let lift=0;const v=V();
  for(const {m,ix} of supportCloth)for(const k of ix){
   m.getVertexPosition(k,v).applyMatrix4(m.matrixWorld);
   if(v.z<.481||v.z>1.155||v.x<-.62||v.x>.16)continue;
   const gate=s(v.z,.481,.500);
   lift=Math.max(lift,(set.topY+.0017-v.y)*gate);
  }
  for(const v of rigs.R.surface())if(v.z>.491&&v.z<1.148)lift=Math.max(lift,set.topY+.0015-v.y);
  if(lift<.00075)break;
  target.y+=Math.min(.040,1.015*lift);result=fit(side,tipName,target,pole);
 }
 return result;
}
function restSupport(side,tipName,target,pole,act){
 const h=rigs[side];let result=fit(side,tipName,target,pole);
 if(act>.001)for(let i=0;i<3;i++){
   let lo=Infinity;
   for(const v of h.surface())if(v.z>.489&&v.z<1.13)lo=Math.min(lo,v.y);
   if(!Number.isFinite(lo))break;
   const dy=act*Tm.clamp(set.topY+.0027-lo,-.011,.063);
   if(Math.abs(dy)<.00063)break;
   target.y+=dy;result=fit(side,tipName,target,pole);
 }
 return tableSafety(side,tipName,target,pole,result);
}

// At the ordinary apple check, fit the closest live skinned pad to the
// actual fruit (not a bone point). Let other fingers stay out of the skin.
function appleFit(seed,target,pole,activity,effectiveAppleFrame){
 let solve=seed, signed=null, nearGroup=null;
 if(activity<.001)return {solve,signed};
 const ang=set.apple.rotation.y, yAxis=V(0,1,0);
 for(let n=0;n<4;n++){
  const sample=[];
  for(const pt of rigs.L.surface()){
   const d=pt.clone().sub(fruitO),v=d.clone().applyAxisAngle(yAxis,-ang),y=v.y/.061;
   if(Math.abs(y)>1.4||d.x<-.012||d.lengthSq()>.0169)continue;
   const sy=Tm.clamp(y,-1.36,1.36),k=1.026+.18*sy-.072*sy*sy;
   const est=(Math.hypot(v.x/(.061*k),v.y/.0608,v.z/(.057*k))-1)*.060;
   sample.push({d,est,pt});
  }
  if(!sample.length)break;
  const rays=sample.sort((a,b)=>a.est-b.est).slice(0,7).map(x=>{
   const dir=x.d.normalize(),hit=rayFruit(fruitO,dir);
   return hit?{dir,gap:x.pt.clone().sub(hit).dot(dir)}:null;
  }).filter(Boolean).sort((a,b)=>a.gap-b.gap);
  if(!rays.length)break;
  const nearest=rays[0];signed=nearest.gap;
  const wants=.0032+.0083*(1-activity);
  if(signed>wants&&activity<.84)break;
  const delta=(wants-signed)*.92;if(Math.abs(delta)<.0010)break;
  const nudge=nearest.dir.clone().multiplyScalar(Tm.clamp(delta,-.013,.021));nudge.y=Math.max(-.002,nudge.y);
  target.add(nudge);solve=restSupport('L','indexSide',target,pole,s(effectiveAppleFrame,296,328));
 }
 return {solve,signed};
}


let rightStickerBind,leftStickerBind,shakeStickerBind,wristAnchor,releaseAnchor;
const referenceBody=lookBusy(storyClock(230),actionClock(storyClock(230)));
function stage(delivery,check=false,meshCheck=false,bindOnly=false){
 const e=storyClock(delivery),f=actionClock(e),w=shakeBeat(delivery,{s,pulse,g:gs});
 const checkRight=pulse(delivery,351,368,377,388),seeLeft=s(delivery,382,401);
 const discover=pulse(delivery,392,403,412,426),annoy=s(delivery,414,439),settledAnnoy=s(delivery,432,452);
 const exhale=gs(delivery,443,9.5),shifts={checkRight,seeLeft,discover,annoy,settledAnnoy,exhale};
 const st=lookBusy(e,f);for(const side of ['L','R'])Object.assign(st.arms[anatomical[side]],ct(controls[side],f),tweak[side]?.arm);
 const b=returnBeats(e,{s,pulse,g:gs}),inspection=s(e,294,327),down=b.recede;
 const right=st.arms[anatomical.R];
 // He first checks the empty right hand. Only after tracking all the way
 // back to the left does the joke land, and then the shoulders go down.
 if(delivery>=345){
  const leftLook=V(.175,1.012,.573);
  st.target.lerp(V(-.199,1.018,.549),.89*checkRight).lerp(leftLook,seeLeft*.95);
  st.yaw=lerp(st.yaw,-.234,checkRight*.74);st.yaw=lerp(st.yaw,.325-.071*settledAnnoy,seeLeft*.83);
  st.pitch=lerp(st.pitch,.271,checkRight*.81);st.pitch+=.041*discover-.090*settledAnnoy-.105*s(delivery,412,449);
  st.roll+=.035*checkRight-.027*discover+.041*annoy;
  st.tilt+=.055*exhale+.030*settledAnnoy;st.drop+=.012*exhale+.010*settledAnnoy;
  st.travel+=.005*settledAnnoy;st.blink=Math.max(st.blink,.78*gs(delivery,437,2.05));
 }
 // Keep the early task expression soft, not the later payoff's scowl.
 st.smile=.017+.058*pulse(delivery,191,205,214,223)+.037*checkRight-.016*annoy;

 if(w.stay>.0001){
  // Brace the proximal chain but keep the eyes/face alive. The motion of
  // the hand is anatomical flexion, not a translation of the target.
  for(const k of ['tilt','leanRoll','shift','drop','travel','twist'])st[k]=lerp(st[k],referenceBody[k],w.hold);
  st.yaw-=.123*w.stay;st.pitch+=.104*w.rise+.032*w.check;
  st.target.lerp(V(-.203,1.013,.588),.87*w.stay);
  st.blink=Math.max(st.blink,.53*gs(delivery,278,2.15));
 }
 right.turn=lerp(right.turn,-.155,.93*inspection)+.185*inspection+.74*b.torq*(1-w.stay)-.044*down;
 right.wave=lerp(right.wave,-.153,.89*inspection)+.060*inspection+.43*b.torq*(1-w.stay);
 right.pitch=lerp(right.pitch,-.210,.89*inspection)-.103*inspection-.22*b.torq*(1-w.stay);
 right.turn=lerp(right.turn,-.58,w.hold);
 right.pitch=lerp(right.pitch,0,w.hold);
 right.wave=lerp(right.wave,w.wave,w.hold);
 const rightSteady=Math.max(pulse(e,52,78,176,202),.91*s(e,466,523));
  right.wave=lerp(right.wave,.190,rightSteady);right.turn=lerp(right.turn,.399,rightSteady);right.pitch=lerp(right.pitch,-.05,rightSteady);
  const leftControl=st.arms[anatomical.L],receiver=pulse(e,361,397,419,445);
 leftControl.turn=lerp(leftControl.turn,.49,receiver);leftControl.wave=lerp(leftControl.wave,.19,receiver);leftControl.pitch=lerp(leftControl.pitch,-.055,receiver);
  const foldAway=s(e,451,495);leftControl.turn=lerp(leftControl.turn,.076,foldAway);leftControl.pitch=lerp(leftControl.pitch,-.173,foldAway);leftControl.wave=lerp(leftControl.wave,-.035,foldAway);
 const facial=act(f,st,e,delivery,shifts),issues=solveBody(B,drive,st);sc.updateMatrixWorld(true);
 const rubA=pulse(e,97,108,112,119),rubB=pulse(e,121,129,132,138);
 const flick=pulse(e,147,158,163,176),kick=pulse(e,153,157,159,164);
 const takeApple=pulse(e,287,310,326,352),inspectFruit=pulse(e,309,317,324,331);
 const peachTurn=.132*s(e,307,326);
 set.apple.rotation.y=peachTurn;set.apple.updateMatrixWorld(true);

 const apin=s(f,29,45)*(1-s(f,69,92)),roll=s(f,89,105)*(1-s(f,117,138));
 const handoff=s(f,154,172)*(1-s(f,194,218)),part=s(f,193,218)*(1-s(f,225,244));
 const openClean=.67*pulse(e,251,267,277,298);
 const inWork=pulse(e,84,99,413,463);
  let aPose=blendShapes(shapes.open,shapes.pinch,apin);
 aPose=blendShapes(aPose,shapes.flick,roll*.44);aPose=blendShapes(aPose,shapes.pinch,.79*gs(f,109,4.9));
 aPose=blendShapes(aPose,shapes.tap,part*.68);for(const [i,n] of ["middle","ring","little"].entries()){const k=s(f,144,171)*(1-s(f,191,219));aPose[n]=aPose[n].map((value,j)=>lerp(value,passDigits[n][j],k));}
 if(e>=90&&e<=188){
  const inherited=aPose;
  const low=blendShapes(shapes.open,shapes.flick,Math.max(rubA,rubB)*.40+flick*.33);
  const squeeze=Math.max(rubA*.89,rubB*.97);aPose=blendShapes(low,shapes.pinch,squeeze);
  // Dislodge with the pad, then an isolated sideways flick, not the other fingers.
  aPose.index[3]+=.100*kick;aPose.index[1]-=.132*kick;aPose.index[2]-=.088*kick;
   aPose.thumb[2]+=.098*rubA+.053*rubB;
   aPose.thumb[4]-=.050*rubA+.023*rubB; aPose=blendShapes(inherited,aPose,pulse(e,90,99,179,188));
 }
 aPose=blendShapes(aPose,shapes.rest,s(f,224,252));aPose=blendShapes(aPose,shapes.open,.86*openClean);
 const holdApple={thumb:[.24,.23,.09,-.05,.02],index:[.132,.19,.082,-.065,.053],middle:[.27,.30,.18,.045,.035],ring:[.44,.43,.22,.074,.052],little:[.45,.44,.24,.13,.025]};
 aPose=blendShapes(aPose,holdApple,takeApple);
 aPose=blendShapes(aPose,shapes.pinch,b.grip);
 const keepLeft={thumb:[.21,.24,.12,-.095,.07],index:[.147,.166,.080,-.065,.028],middle:[.31,.32,.14,.028,.026],ring:[.41,.40,.20,.085,.038],little:[.49,.45,.23,.13,.032]};
 aPose=blendShapes(aPose,keepLeft,.81*b.leftReveal);
 let bPose=blendShapes(shapes.rest,shapes.open,s(f,133,160)*(1-s(f,258,281)));
 bPose=blendShapes(bPose,shapes.pinch,handoff);
 const rightTense={thumb:[.22,.22,.12,-.11,.064],index:[.145,.14,.086,-.08,.04],middle:[.31,.34,.149,.02,.018],ring:[.41,.39,.21,.084,.018],little:[.51,.43,.26,.13,.025]};
 bPose=blendShapes(bPose,rightTense,.75*inspection);
 const rollCheck=pulse(e,306,317,336,354);
 bPose=blendShapes(bPose,shapes.flick,.45*rollCheck*(1-w.stay));
  bPose.thumb[2]+=.065*b.scrunch*(1-w.stay);bPose.index[2]+=.084*b.scrunch*(1-w.stay);bPose.thumb[4]-=.05*b.scrunch*(1-w.stay);
  // Finger flexion follows the hand hinge by 1.4 frames. The bonded index
  // retains its own contact so the sticker cannot slide or rotate freely.
  const shakeHand={thumb:[.37,.29,.13,-.09,.034],index:[.24,.225,.105,-.094,.020],middle:[.48,.52,.28,.014],ring:[.54,.56,.32,.064],little:[.58,.56,.31,.081]};
  bPose=blendShapes(bPose,shakeHand,w.rise);
  const independent={middle:[w.middle,[.102,.178,.100]],ring:[w.ring,[.125,.202,.133]],little:[w.little,[.180,.263,.174]]};
  for(const [digit,[drag,arc]] of Object.entries(independent))for(let joint=0;joint<3;joint++)bPose[digit][joint]=Math.max(.035,bPose[digit][joint]+arc[joint]*drag*w.hold);
  bPose.thumb[1]+=.063*w.middle*w.hold;
 bPose=blendShapes(bPose,{...rightTense,middle:passDigits.middle,ring:passDigits.ring,little:passDigits.little},.83*pulse(e,360,393,422,442));
 bPose=blendShapes(bPose,shapes.open,Math.max(.43*b.rightClean,.46*pulse(e,419,431,440,464)));
  const relaxedRest={thumb:[.20,.10,.033,-.15,.061],index:[.153,.111,.054,-.05],middle:[.15,.18,.065,.022],ring:[.22,.22,.100,.055],little:[.34,.31,.155,.095]};
  bPose=blendShapes(bPose,relaxedRest,rightSteady);
 rigs.L.pose({...aPose,...tweak.L?.fingers});rigs.R.pose({...bPose,...tweak.R?.fingers});sc.updateMatrixWorld(true);

 const hard=stamp.clone(),peel=s(f,47,80);
 const l0=V(.487,.654,.371).lerp(V(.266,1.076,.416),s(f,6,33));
 const lp=l0.lerp(hard.clone().addScaledVector(fruitN,.011-.004*s(f,37,47)),s(f,21,43));
 lp.lerp(V(.180,1.106,.532),peel).lerp(V(.119,1.101,.526),s(f,128,165));
 lp.addScaledVector(fruitN,.022*gs(f,32,5.6)*(1-s(f,35,41))+.0055*gs(f,45,6.9)+.0071*gs(f,52,4.7));
 const lower=pulse(e,83,101,178,193),eyesBeforeFlick=pulse(e,131,150,173,183);
 lp.lerp(V(.213,1.014,.586),.92*lower);
  // The nail catches, fails, and the heel of the already-low hand barely moves.
  lp.x += .016*flick+.011*kick-.012*rubB+.004*gs(e,119,2.4);
  lp.z += .029*kick+.008*flick-.006*rubA+.005*gs(e,136,2.6);
  lp.y += .001*rubA-.005*rubB-.029*flick-.008*kick+.006*eyesBeforeFlick;
  lp.y += .024*pulse(e,150,156,160,166);
  // Lower the first handover as one task-oriented action; meeting point is
  // derived from the real fingertip and not from simultaneous key poses.
  lp.y -= .013*pulse(e,174,212,246,262);
  lp.y += .026*pulse(e,192,213,224,237);
  lp.z += .026*pulse(e,177,205,241,257);
 const leftClear=s(f,191,218);
 lp.lerp(V(.166,1.024,.531),leftClear).lerp(V(.173,.951,.569),s(f,221,249));lp.lerp(V(.173,1.043,.561),.82*openClean);
 const sideFruit=V(.78,.425,.365).normalize().applyAxisAngle(V(0,1,0),peachTurn*.65);
 const aimFruit=rayFruit(fruitO,sideFruit);
 if(!aimFruit)throw Error('Missing contact point on apple in work beat');
 lp.lerp(aimFruit.clone().addScaledVector(sideFruit,.0075-.003*inspectFruit),takeApple);
 
 const liftWeight=s(f,3,25),nativeOpen=liftWeight<1;
 const lPole=j('elbow'+anatomical.L).lerp(V(.377,.963,.218),s(f,5,25)).lerp(V(.416,.900,.281),.54*inWork);
 const raised=rigs.L.get('indexSide').p.lerp(lp,nativeOpen?s(f,3,24):1);
 let solveL=liftWeight<.0001?{issue:[],miss:0}:restSupport('L','indexSide',raised,lPole,Math.max(.25*lower,.89*s(f,218,244))*(1-takeApple));
 const actualFruit=appleFit(solveL,raised,lPole,takeApple,e);solveL=actualFruit.solve;
 let lPad=rigs.L.get('indexPad'),lSide=rigs.L.get('indexSide'),lThumb=rigs.L.get('thumbSide');
 let lShift=s(f,69,97),lN=lPad.n.clone().lerp(lSide.n,lShift).normalize();
 let lBase=lPad.p.clone().lerp(lSide.p,lShift);
 let Lmodel=tabFrame(lBase,lN,rigs.L.get('indexTip').p.sub(lBase),.0111);
 let lMid=Lmodel.p,hl=Lmodel.q;
 const tabToRight=Lmodel.x.clone().multiplyScalar(Lmodel.x.x>0?-1:1);
 const tipBridge=lMid.clone().addScaledVector(tabToRight,.01486).addScaledVector(lN,.00195);

 const bMove=s(f,135,172),become=s(f,186,211);
 let rp=V(-.273,.940,.603).lerp(tipBridge,bMove);rp.y-=.019*Math.sin(Math.PI*bMove);rp.z+=.039*Math.sin(Math.PI*bMove);
 rp.lerp(V(-.139,1.064,.543),become);
  rp.lerp(V(-.239,.967,.575),s(f,217,253));
  rp.lerp(V(-.230,1.007,.581),.92*inspection);
 rp.x+=.79*b.shake*(1-w.stay);rp.y+=.011*b.load*(1-w.stay)+.007*gs(e,325,4.6)*(1-w.stay);rp.z+=.014*b.load*(1-w.stay);
  // A single pre-shake arm placement. It never drives any of the three
  // snaps: their hinge is solved below around one world-space wrist point.
  rp.lerp(V(-.194,1.077,.583),w.rise);
  rp.lerp(V(-.087,1.049,.521),s(e,354,396));
  rp.add(V(-.005,.004,-.006).multiplyScalar(b.crease));
  rp.lerp(V(-.203,1.021,.544),b.recede);
  rp.addScaledVector(V(-.031,-.010,.005),pulse(e,419,433,453,468));
  rp.lerp(V(-.244,.939,.606),s(e,452,517));
  rp.y+=.010*pulse(e,184,190,195,204);
 // While the thumb/index pinch together, solve the contact on the pad, not at the wrist.
 const bKey=s(f,195,222);
 const taskPoint=()=>rigs.R.get('indexPad').p.lerp(rigs.R.get('indexSide').p,bKey);
 const pole=V(-.412,.930,.244).lerp(V(-.425,.941,.215),inspection).lerp(V(-.393,.994,.291),w.hold);
 const nativeR=anatomical.R;
 let solveR=restSupport('R',taskPoint,rp,pole,Math.max(1-s(f,124,148),.95*pulse(e,170,185,196,207),.96*pulse(e,265,293,312,330)*(1-w.rise),.95*s(e,462,514)));
 if(bindOnly==='wrist-anchor')return {p:j('hand'+nativeR),pole:pole.clone(),elbow:j('elbow'+nativeR),forearm:bones['elbow'+nativeR].getWorldQuaternion(Q())};
 if(w.hold>.00001){
   const follow=V(-.008*w.follow,.010*w.follow,-.005*w.follow).multiplyScalar(w.hold);
   const elbowFollow=V(-.014*w.follow,.013*w.follow,.009*w.follow).multiplyScalar(w.hold);
   const goal=j('hand'+nativeR).lerp(wristAnchor.p.clone().add(follow),w.hold),guide=pole.clone().lerp(wristAnchor.pole.clone().add(elbowFollow),w.hold);
   const issue=reachWrist(B,nativeR,goal,guide,.006);sc.updateMatrixWorld(true);
   solveR={issue,miss:j('hand'+nativeR).distanceTo(goal)};
 }
 const rPad=rigs.R.get('indexPad'),rSide=rigs.R.get('indexSide'),rThumb=rigs.R.get('thumbSide');
 const rB=rPad.p.clone().lerp(rSide.p,bKey),rN=rPad.n.clone().lerp(rSide.n,bKey).normalize();
 const Rmodel=tabFrame(rB,rN,rigs.R.get('indexTip').p.sub(rB),.0102);
 const toLeft=Rmodel.x.clone().multiplyScalar(Rmodel.x.x<0?-1:1);
 const edgeBack=Rmodel.p.clone().addScaledVector(toLeft,.01505-.0018*b.crease).addScaledVector(rN,.0021+.0012*b.crease);
 if(bindOnly==='caught-edge')return edgeBack.clone();
 let backMiss=null;
 if(e>=357){
  lShift=1-s(e,375,398)+s(e,416,446);
  const caughtEdge=edgeBack.clone().lerp(releaseAnchor,.97*s(e,418,426));
  const target=lSide.p.clone().lerp(caughtEdge,b.entry);
  target.y+=.084*Math.sin(Math.PI*b.entry)+.042*pulse(e,356,369,374,385);
   target.z-=.105*Math.sin(Math.PI*b.entry);
   target.lerp(V(.174,1.016,.574),b.leftReveal);
   target.y+=.083*Math.sin(Math.PI*b.leftReveal);
   target.z-=.042*Math.sin(Math.PI*b.leftReveal);
   target.lerp(V(.185,1.002,.581),.58*s(e,525,568));
  const point=()=>rigs.L.get('indexPad').p.lerp(rigs.L.get('indexSide').p,lShift);
  const elbow=V(.368,.891,.291).lerp(V(.400,.949,.224),s(e,378,407)*(1-s(e,439,464)));
  solveL=fit('L',point,target,elbow);
  lPad=rigs.L.get('indexPad');lSide=rigs.L.get('indexSide');lThumb=rigs.L.get('thumbSide');
  lN=lPad.n.clone().lerp(lSide.n,lShift).normalize();lBase=lPad.p.clone().lerp(lSide.p,lShift);
  Lmodel=tabFrame(lBase,lN,rigs.L.get('indexTip').p.sub(lBase),.0111);lMid=Lmodel.p;hl=Lmodel.q;
  backMiss=lPad.p.distanceTo(edgeBack);
 }
 // Both actual pinch sites support one continuous paper; after the right
 // edge lifts, gently roll it away from the old pad before the left withdraws.
 const carryBone=rigs.R.bones[6],carryQ=carryBone.getWorldQuaternion(Q());
 const leftBone=rigs.L.bones[6],leftQ=leftBone.getWorldQuaternion(Q());
 if(bindOnly==='right')return {pos:carryBone.worldToLocal(lMid.clone()),q:carryQ.clone().invert().multiply(hl)};
 if(bindOnly==='left')return {pos:leftBone.worldToLocal(Rmodel.p.clone()),q:leftQ.clone().invert().multiply(Rmodel.q)};
 if(bindOnly==='shake')return {pos:carryBone.worldToLocal(Rmodel.p.clone()),q:carryQ.clone().invert().multiply(Rmodel.q)};
 const transfer=s(f,179,187),rRelax=s(f,187,210);
 const carryMid=carryBone.localToWorld(rightStickerBind.pos.clone()),carryRot=carryQ.multiply(rightStickerBind.q);
 const rMid=carryMid.lerp(Rmodel.p,rRelax);
 const rPaperQ=carryRot.slerp(Rmodel.q,rRelax);
 if(w.lock>.00001){
  rMid.lerp(carryBone.localToWorld(shakeStickerBind.pos.clone()),w.lock);
  rPaperQ.slerp(carryBone.getWorldQuaternion(Q()).multiply(shakeStickerBind.q),w.lock);
 }
 const fromFruit=s(f,47,60);
 const takeBack=s(e,405,419),lRelax=s(e,421,450);
 const leftCarry=leftBone.localToWorld(leftStickerBind.pos.clone()).lerp(Lmodel.p,lRelax);
 const leftPaperQ=leftQ.multiply(leftStickerBind.q).slerp(Lmodel.q,lRelax);
 const real=hard.clone().addScaledVector(fruitN,.00106).lerp(lMid,fromFruit).lerp(rMid,transfer).lerp(leftCarry,takeBack);
 const rotation=startQ.clone().slerp(hl,fromFruit).slerp(rPaperQ,transfer).slerp(leftPaperQ,takeBack);
 const curl=.0068*rubA+.0104*rubB+.0074*kick+.0022*flick+.0018*(1-fromFruit)+.0057*Math.sin(Math.PI*fromFruit)+.0032*fromFruit+.0045*Math.sin(Math.PI*transfer)+.0053*Math.sin(Math.PI*takeBack)+.0046*b.scrunch*(1-w.stay)+.0070*b.crease+.0058*w.flutter;
 const caught=pulse(delivery,326,333,337,345);
 const curvature=.0024*(1-fromFruit)+.0014*rubB, tuck=b.crease;
 let cornerLift=0;
 paper.position.copy(real);paper.quaternion.copy(rotation);paper.updateMatrixWorld(true);
 for(let i=0;i<ps.count;i++){
  const x=rest[i*3],y=rest[i*3+1],a=x/(wid*.5),b=y/(hi*.5);
  const r=x>=0?1:-1;
   // Small angled crease on the free corner only, with a spring-back
   // after release; the attached mid-strip remains anchored to the finger.
   const creaseWing=.0034*caught*Math.max(0,-a-.20)**1.5*Math.max(0,b+.46);
   cornerLift=Math.max(cornerLift,creaseWing);
   const p=V(x*(1-.13*tuck*Math.abs(a)),y*(1-.09*tuck*Math.max(0,-a)),curl*Math.max(0,a+.23)**2-curvature*(.63*a*a+.59*b*b)+.0021*tuck*a*b+.0012*tuck*r*Math.abs(b)+creaseWing);
  ps.setXYZ(i,p.x,p.y,p.z);
 }
 let paperAudit=null;
 if(f>=39){
  const guard=e>=442?[tipNet.L]:e>=399?[tipNet.R,tipNet.L]:f<176?[tipNet.L]:f<=204?[tipNet.L,tipNet.R]:[tipNet.R];
  if(f<=54)guard.push(fruitNet);
  paperAudit=liftPaper(ps,paper,guard,f,Math.min(1,s(f,38,42))*(.0052+.0013*gs(f,181,6)+.0013*gs(e,411,7)));
 }
 ps.needsUpdate=true;stickerGeo.computeVertexNormals();

 const shot=framing(e,w,delivery);
 for(let i=0;i<2;i++){const k=j('foot'+['L','R'][i]);supports[i].place([k.x,.001,k.z+.045],0);}
 const project=p=>p.clone().project(cam).toArray();
 const read={sticker:project(real),left:project(lSide.p),right:project(rSide.p),eye:project(bones.head.localToWorld(V(0,.177,.15))),rpad:project(rPad.p),lpad:project(lPad.p),rWrist:project(j("hand"+anatomical.R)),rElbow:project(j('elbow'+anatomical.R))};
 const diag={missL:solveL.miss,missR:solveR.miss,lPinch:lPad.p.distanceTo(lThumb.p),rPinch:rPad.p.distanceTo(rThumb.p),
   crossoverGap:rPad.p.distanceTo(tipBridge),leftGap:lMid.distanceTo(real),rightGap:rB.distanceTo(real),rightEdgeGap:rMid.distanceTo(real),backMiss,owner:e>=419?"L":f>=187?"R":f>=60?"L":"apple",takeBack,
   table:Infinity,applePen:0, supports:{L:j('hand'+anatomical.L).toArray(),R:j('hand'+anatomical.R).toArray(),LE:j('elbow'+anatomical.L).toArray(),RE:j('elbow'+anatomical.R).toArray(),left:null,right:null,palmL:null,palmR:null},
   fingerSpan:lSide.p.distanceTo(rSide.p),facial,paper:paperAudit,story:{rubA,rubB,flick,kick,takeApple,peachTurn,actualFruitGap:actualFruit.signed,headPitch:st.pitch,headRoll:st.roll,shake:w,shifts,cornerLift,adhesiveLocal:carryBone.worldToLocal(real.clone()).toArray(),
   hinge:{elbow:j('elbow'+anatomical.R).toArray(),wrist:j('hand'+anatomical.R).toArray(),tip:rigs.R.get('indexTip').p.toArray(),palm:palmNormal(B,anatomical.R).toArray(),
     localQ:bones['hand'+anatomical.R].quaternion.toArray(),forearmQ:bones['elbow'+anatomical.R].getWorldQuaternion(Q()).toArray(),wave:right.wave,turn:right.turn,pitch:right.pitch}}};
 if(check){ diag.narrow=narrow(e,f,delivery);diag.forehead=foreheadProof();
  if(f>=177){
   const carrier=e>=419?'L':'R',net=tipNet[carrier];net.refresh(f);
   let spacing=Infinity,depth=0;const pv=V();
   for(let i=0;i<ps.count;i++){
    pv.fromBufferAttribute(ps,i).applyMatrix4(paper.matrixWorld);
    const near=net.nearest(pv,.014,-2,1);
    if(near){spacing=Math.min(spacing,near.distance);depth=Math.max(depth,-near.signed);}
   }
   diag.ownerPaperContact={carrier,gap:Number.isFinite(spacing)?spacing:null,depth};
   if(f>=188&&e<405||e>=419)if(!Number.isFinite(spacing)||spacing>.0055)issues.push(carrier+' index not carrying sticker edge');
  }
  if(e>=400&&e<=419&&diag.lPinch>.0048)issues.push('Left return pinch not closed');
  if(e>=400&&e<=418&&diag.backMiss>.0095)issues.push('Left return misses the free edge');
  if(!(diag.forehead.handGap>.060&&diag.forehead.paperGap>.060))issues.push('Hand or label lacks forehead separation');
  if((diag.narrow.cross?.depth??0)>.0045)issues.push('Hands intersect outside the intended pinch');
  if(e>=354&&e<=445&&(diag.narrow.apple?.depth??0)>.0038)issues.push('Receiving hand intersects the apple');
  issues.push(...solveL.issue,...solveR.issue,...inspectHands(B),...inspectNeckline(B),...inspectMouth(B),
    ...inspectBlocking({humans:[member],blockers:set.solids,tolerance:.008}),...mover([member],set.solids,delivery,shot,30));
  if(meshCheck&&(delivery%3===0||w.stay>.025||delivery>=316&&delivery<=353))issues.push(...inspectMeshSet(cast,set.solids,.005));
  if(diag.missL>.008||diag.missR>.008)issues.push('Articulated fingertip misses path '+(1000*Math.max(diag.missL,diag.missR)).toFixed(1)+'mm');
  if(f>=46&&f<=68&&diag.lPinch>.0043)issues.push('Left peel does not pinch '+(1000*diag.lPinch).toFixed(1)+'mm');
  if(f>=172&&f<=191&&diag.rPinch>.0043)issues.push('Right transfer does not pinch '+(1000*diag.rPinch).toFixed(1)+'mm');
  if(f>=172&&f<=186&&diag.crossoverGap>.007)issues.push('Right hand misses free edge '+(1000*diag.crossoverGap).toFixed(1)+'mm');
  if(f>=60&&f<=173&&diag.leftGap>.004)issues.push('Sticker loses left finger');
  if(f>=194&&e<405&&diag.rightEdgeGap>.004)issues.push('Sticker loses right finger');
  if(delivery>=230&&delivery<=280){
   if(Math.abs(read.rWrist[0])>.973||Math.abs(read.sticker[0])>.955||Math.abs(read.rElbow[0])>.990)issues.push('Wrist/finger/elbow outside profile');
   if(Math.abs(diag.story.hinge.turn+.58)>.001||Math.abs(diag.story.hinge.pitch)>.001||solveR.miss>.004||V(...diag.story.hinge.elbow).distanceTo(wristAnchor.elbow)>.018||V(...diag.story.hinge.wrist).distanceTo(wristAnchor.p)>.014||Q().fromArray(diag.story.hinge.forearmQ).angleTo(wristAnchor.forearm)>.095)issues.push('Forearm swings beyond soft follow allowance');
  }
  if(w.lock>.999){
   const pin=V(...diag.story.adhesiveLocal);
   if(pin.distanceTo(shakeStickerBind.pos)>.00012)issues.push('Adhesive slips from index binding');
   if(diag.owner!=='R')issues.push('Wrong sticker carrier during shakes');
  }
  for(const r of ((f>=155&&f<219||e>=388&&e<=448)?[read.sticker,read.lpad,read.rpad]:[read.sticker])){
   if(Math.abs(r[0])>.951||Math.abs(r[1])>.935)issues.push('Story contact outside frame');
  }
  for(const [side,h] of Object.entries(rigs)){
    const p=h.mesh.geometry.attributes.position;
    for(let a=0;a<p.count;a+=11)if(p.getY(a)>.003&&p.getY(a)<.032){
     const v=h.mesh.localToWorld(h.mesh.getVertexPosition(a,V()));
     if(v.z>.492&&v.z<1.15){const k='palm'+side;diag.supports[k]=Math.min(diag.supports[k]??Infinity,v.y-set.topY);}
    }
   }
   for(const [side,h] of Object.entries(rigs))for(const x of h.surface()){
   if(x.z>.492&&x.z<1.15){diag.table=Math.min(diag.table,x.y-set.topY);const k=side==='L'?'left':'right';diag.supports[k]=Math.min(diag.supports[k]??Infinity,x.y-set.topY);}
   const v=x.clone().sub(fruitO),y=v.y/.061,k=1.026+.18*y-.072*y*y;
   if(Math.abs(y)<1.3){const q=Math.hypot(v.x/(.061*k),y,v.z/(.057*k));diag.applePen=Math.max(diag.applePen,(1-q)*.055);}
  }
  if(diag.table<-.005)issues.push('Skinned hand below counter '+(1000*diag.table).toFixed(1)+'mm');
  if(diag.applePen>(f>=40&&f<=54?.0105:.0075))issues.push('Skinned hand enters apple '+(1000*diag.applePen).toFixed(1)+'mm');
 }
 return {f:delivery,storyFrame:e,actionFrame:f,shot,issues,diag,read,path:{left:lBase.toArray(),returnEdge:edgeBack.toArray(),leftN:lN.toArray(),right:rB.toArray(),rightN:rN.toArray(),print:Nout(rotation),label:real.toArray(),corner:tipBridge.toArray(),Lthumb:lThumb.p.toArray(),Rthumb:rThumb.p.toArray()}};
}
function Nout(q){return V(0,0,1).applyQuaternion(q).toArray();}

wristAnchor=stage(230,false,false,'wrist-anchor');
rightStickerBind=stage(editClock(235),false,false,'right');releaseAnchor=stage(editClock(419),false,false,'caught-edge');leftStickerBind=stage(editClock(410),false,false,'left');shakeStickerBind=stage(231,false,false,'shake');
window.ready=true;
window.inspectFrame=f=>stage(f,true,true).issues;
window.contactsForQA=f=>stage(f,true,false);
window.frameHinge=f=>{const r=stage(f);return {f,hinge:r.diag.story.hinge,frame:r.read,label:r.path.label};};
window.frameMoment=f=>{const r=stage(f);return {f,read:r.read,path:r.path,hinge:r.diag.story.hinge,facial:r.diag.facial,shifts:r.diag.story.shifts,owner:r.diag.owner,cornerLift:r.diag.story.cornerLift,otherFingers:['middle','ring','little'].map((k,i)=>({tip:rigs.R.get(k+'Tip').p.toArray(),joint:rigs.R.bones[7+i*3].quaternion.toArray()})),chest:j('spine').toArray()};};
const direction={snack:'establish','paper-on-apple':'insert','wrist-profile':'insert','sticker-edge-insert':'insert','one-tabletop-take':'reaction',surrender:'reaction'};
window.renderFrame=(f,grade)=>{
 const r=stage(f),d={intent:direction[r.shot],focus:cast[0].name,grade:'warm',exposure:r.shot==='sticker-edge-insert'?1.025:1};
 style(f,d);film(f,d,cam);light.look.halation*=.55;
 fin.render(sc,cam,grade?{...light.look,...grade}:light.look);
};
window.samplePlants=()=>['L','R'].map(side=>({name:'Bento-0',side,lift:0,point:j('foot'+side).toArray(),distance:cam.position.distanceTo(B.root.position)}));
window.cal={ankles:['L','R'].map(side=>j('foot'+side).toArray()),hand:rigs.R.geometryStats,cast:'Bento V7',handRoles:anatomical,native:T.REVISION,fruit:stamp.toArray(),restHandBounds:rigs.R.mesh.geometry.boundingBox,legacySize:legacy.geometry.attributes.position.count};
window.tune=(f,o,check=false)=>{tweak=o;const z=stage(f,check);tweak={};return z;};
window.poses=()=>shapes;window.arms=()=>controls;window.setArm=o=>controls=o;
window.oppose=(o)=>{rigs.R.pose({...shapes.pinch,...o});sc.updateMatrixWorld(true);
 const a=rigs.R.get('indexPad'),b=rigs.R.get('thumbSide');
 return {d:a.p.distanceTo(b.p),a:a.n.dot(b.n),index:a.p.toArray(),thumb:b.p.toArray()};};























