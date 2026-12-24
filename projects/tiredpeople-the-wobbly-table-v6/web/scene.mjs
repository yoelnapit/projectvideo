
import * as T from './lib/three.module.js';
import {sourceAt} from './story-time.mjs';
import {loadActor} from './glb-actor.js';
import {raniDriver,reachWrist,palmNormal,inspectHands,standingPose} from './rani-motion.js';
import {stageLanes,solveBody} from './body-control.js';
import {performanceTrack,secondary,atmosphere} from './performance-layer.js';
import {artDirection} from './art-direction.js';
import {filmLights} from './film-light.js';
import {inspectMouth} from './mouth-surface.js';
import {storybookLight} from './anime-look.js';
import {paintedVista} from './ghibli-env.js';
import {createFinish} from './finish.js';
import {createContactShadows} from './contact-shadow.js';
import {inspectBlocking,inspectMeshSet,motionAudit} from './stage-clearance.js';
import {dressCast,inspectNeckline} from './cast-design.js';
import {validatePerformance} from './gesture.js';
import {createHand} from './bento-hand-local.mjs';
import {createSet} from './wobbly-room.mjs';

const TL=await(await fetch('timeline.json')).json(), W=+(new URLSearchParams(location.search).get('w')||1080), H=Math.round(W*16/9);
const M=T.MathUtils,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),s=(f,a,b)=>M.smootherstep(f,a,b),L=M.lerp,G=(t,m,w)=>Math.exp(-(((t-m)/w)**2));
const pulse=(f,a,b,c,d)=>s(f,a,b)*(1-s(f,c,d)),Q=()=>new T.Quaternion();
const tun=new URLSearchParams(location.search); let braceBench={};
const alt=(k,d)=>Object.hasOwn(braceBench,k)?braceBench[k]:tun.has(k)?+tun.get(k):d;
window.braceBench=o=>{braceBench=o??{}};
const sc=new T.Scene(), ren=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
ren.setSize(W,H,false);document.body.appendChild(ren.domElement);
const cam=new T.PerspectiveCamera(37,W/H,.018,26),post=createFinish(ren,W,H);
const rig=storybookLight(sc,ren,{mood:'golden',span:2.73,mapSize:2048});
rig.key.position.set(-2.24,3.06,1.17);rig.key.target.position.set(0,.61,.25);rig.key.color.set('#ffe6c4');rig.key.intensity=2.12;
rig.key.shadow.bias=-.00016;rig.key.shadow.normalBias=.008;
rig.fill.color.set('#e6f0ff');rig.fill.groundColor.set('#a58574');rig.fill.intensity=1.15;
rig.rim.color.set('#fff0cf');rig.rim.intensity=.37;rig.bounce.intensity=.29;
rig.look.inkStrength=.080;rig.look.creaseStrength=.08;rig.look.cinf=0;rig.look.film=.135;rig.look.vig=.102;
sc.background=new T.Color('#d4cab6');
const set=createSet(T,sc,rig,cam,W);
const {g,bx,cy,ell,M:mat,add,segment}=set.tool;
const vista=paintedVista({mood:'golden',seed:4279,width:1.71,height:1.15});
vista.position.copy(set.windows.center).add(V(0,-.58,.04));sc.add(vista);
const skyCarrier={skyDome:{material:new T.MeshBasicMaterial({color:'#c4d9ec'})}};

const B=await loadActor(sc,'./Bento-V7.glb'), b=B.bones, person={actor:B,name:'Bento-V7-0',radii:{neck:.046,head:.090,torso:.061,upperArm:.040,forearm:.024,palm:.017}},cast=[person];
validatePerformance(TL,[person.name]);dressCast(cast,{original:true});
const legacy=B.meshes.find(z=>z.material?.name==='SoftPeach');
// SoftPeach is one primitive for distinct hand, neck, and face islands in Bento V7.
 // Keep canonical neck + facial surfaces and cull only the two original hand islands
 // replaced by the local anatomically articulated glove. No persistent GLB change.
const skin=legacy.geometry,skinP=skin.attributes.position,oldSkinIndex=skin.index.array;
const keptSkin=[],legacyHandCutY=.87;
for(let i=0;i<oldSkinIndex.length;i+=3){
 const tri=[oldSkinIndex[i],oldSkinIndex[i+1],oldSkinIndex[i+2]];
 const glove=tri.map(j=>skinP.getY(j)<legacyHandCutY);
 if(glove[0]!==glove[1]||glove[1]!==glove[2])throw Error('Hand boundary intersects a canonical skin island');
 if(!glove[0])keptSkin.push(...tri);
}
if(!keptSkin.length||keptSkin.length===oldSkinIndex.length)throw Error('Unexpected source skin layout');
skin.setIndex(keptSkin);
skin.userData.surfaceVertices=Uint32Array.from(new Set(keptSkin));
rig.finish(B.root,{bands:5});
const filmTL={...TL,palette:'amberInterior',gradeStrength:.57,quality:W<=540?'draft':'final'};
const lightWorld={...skyCarrier,ground:set.ground,solids:set.staticBounce};
const film=filmLights(sc,lightWorld,rig,{blockers:[]},cast,filmTL);
window.probeStats=film.stats;
// The kitchen window is the motivated key; keep it front-side for readable contacts and lids.
rig.key.position.set(-2.36,3.14,1.36);rig.key.target.position.set(.01,.66,.25);
rig.key.intensity=2.61;rig.key.shadow.intensity=.78;
rig.fill.intensity=1.03;rig.bounce.intensity=.24;rig.rim.position.set(1.93,2.4,-2.36);rig.rim.intensity=.38;
const grade=artDirection(sc,lightWorld,rig,filmTL);
const act=raniDriver(B), track=performanceTrack(person,TL,null,0), clothMotion=secondary(B),weather=atmosphere(sc,TL,cast), jp=(k)=>b[k].getWorldPosition(V());
const sid={left:'R',right:'L'}, hands=Object.fromEntries(Object.entries(sid).map(([k,v])=>[k,createHand(B,v,legacy.material)]));
const mainSolids=[],nearSeat=[];
function keep(node,name,list=mainSolids){
 node.geometry.computeBoundingBox();const b=node.geometry.boundingBox;
 list.push({node,min:b.min.toArray(),max:b.max.toArray(),name});return node;
}
const warmWood=mat('#e6c5a0',.67,{map:set.mats.oak.map}),legPaint=mat('#677d70',.72,{map:set.mats.cab.map});
const legEdge=mat('#d6bc92',.58),cupTone=mat('#b25d44',.37),cupLip=mat('#e6b58c',.43),cupInside=mat('#ab592e',.72);
const height=.777,front=.166,back=.846,tx0=-.435,tx1=.435,nz=.232,fz=.775, gap=.045;
const tableA=V(tx1,0,nz),tableB=V(tx0,0,fz),tableAxis=tableB.clone().sub(tableA).normalize();
const tablePivot=g(tableA.x,0,tableA.z), table=g(-tableA.x,0,-tableA.z,tablePivot);
const tableFeet=[];
const tX=.0,tZ=.537;
const ttop=keep(bx(.998,.052,.624,warmWood,tX,height-.026,tZ,table,.015),'table top');
keep(bx(.872,.088,.052,legPaint,0,.694,nz+.017,table,.006),'table front apron');
bx(.891,.083,.046,legPaint,0,.695,fz-.023,table,.006);
for(const x of [tx0+.023,tx1-.023])bx(.046,.084,.497,legPaint,x,.695,.506,table,.005);
for(const x of [tx0,tx1])for(const z of [nz,fz]){
 const short=x<0&&z===nz, bottom=short?gap:0;
 keep(bx(.062,.718-bottom,.062,legPaint,x,(.718+bottom)/2,z,table,.008),short?'short table leg':'table leg');
 bx(.068,.010,.068,legEdge,x,bottom+.008,z,table,.004);
 tableFeet.push({x,z,bottom,short});
}
const cupHomeX=-.123,cupHomeZ=.315,cup=g(cupHomeX,height,cupHomeZ,table);
const lathe=(shape,m,p)=>add(new T.LatheGeometry(shape.map(([r,y])=>new T.Vector2(r,y)),42),m,0,0,0,p);
lathe([[.015,.001],[.036,.001],[.043,.006],[.046,.015],[.051,.099],[.048,.104],[.044,.101],[.044,.090],[.040,.015],[.016,.008]],cupTone,cup);
const rim=add(new T.TorusGeometry(.0471,.00225,10,48),cupLip,0,.1015,0,cup);rim.rotation.x=Math.PI/2;
const handle=add(new T.TorusGeometry(.032,.006,12,34),cupTone,.065,.059,0,cup);
handle.scale.set(.89,1.04,1);
const tea=cy(.043,.042,.0015,cupInside,0,.088,0,cup,42);
const teaGlint=add(new T.TorusGeometry(.031,.0007,7,28,1.15),mat('#edb287',.37),-.007,.0896,0,cup);teaGlint.rotation.x=-Math.PI/2;
const plate=g(.103,height,.395,table);
lathe([[.02,.001],[.079,.001],[.115,.010],[.121,.020],[.114,.025],[.102,.021],[.075,.010],[.023,.006]],mat('#ede1ad',.29),plate);
const toast=mat('#bc8245',.83,{map:set.mats.oak.map}),dark=mat('#875431',.85),butter=mat('#ffd37a',.67);
const t1=bx(.118,.016,.085,dark,.018,.020,.012,plate,.009);t1.rotation.y=.29;
const t2=bx(.108,.010,.076,toast,.018,.030,.012,plate,.013);t2.rotation.y=.29;
const t3=bx(.029,.006,.024,butter,.018,.037,.020,plate,.004);t3.rotation.y=-.37;
const nook=mat('#e6dbc0',.80);
const napkin=bx(.138,.006,.090,nook,.318,height+.005,.596,table,.003);napkin.rotation.y=-.2;
const forkMat=mat('#a1a194',.25,{metalness:.57});
bx(.012,.003,.138,forkMat,.302,height+.011,.423,table,.004);
for(let i=0;i<4;i++)bx(.003,.003,.044,forkMat,.295+.005*i,height+.011,.487,table,.001);
const wedgeStart=V(tx0,0,nz-.173),wedgeEnd=V(tx0,0,nz-.008),wedge=g(...wedgeStart.toArray());
const shimSide=mat('#d99738',.66),shimTop=mat('#edb852',.55);
const wedgeVerts=new Float32Array([
 -.039,0,-.105, .039,0,-.105, .039,0,.071, -.039,0,.071,
 -.039,.025,-.105, .039,.025,-.105, .039,gap,.000, -.039,gap,.000,
 -.039,gap,.071, .039,gap,.071]);
const wg=new T.BufferGeometry();wg.setAttribute('position',new T.BufferAttribute(wedgeVerts,3));
wg.setIndex([0,1,2,0,2,3,0,4,5,0,5,1,0,3,8,0,8,7,0,7,4,1,5,6,1,6,9,1,9,2,3,2,9,3,9,8,4,7,6,4,6,5,7,8,9,7,9,6]);wg.computeVertexNormals();
const wedgeSolid=add(wg,shimTop,0,0,0,wedge);

const chairAdvance=.138,chairZ=-.484+chairAdvance,chairH=.392,chairX=.001,cxL=-.228,cxR=.228,czA=chairZ-.018,czBack=chairZ-.159,czB=czBack-.130,chairGap=.043;
const chairA=V(cxR*.69,0,czA),chairB=V(cxL,0,czB),chairAxis=chairB.clone().sub(chairA).normalize();
const chairPivot=g(chairA.x,0,chairA.z),chair=g(-chairA.x,0,-chairA.z,chairPivot);
const chairSole=[];
const seatWood=mat('#bf8061',.67,{map:set.mats.oak.map}), seatColor=mat('#597f79',.76),seatPiping=mat('#3d5e5b');
const seatSupport=keep(bx(.465,.045,.434,seatWood,chairX,chairH-.034,chairZ,chair,.010),'chair seat core',nearSeat);
const chairFootTrim=mat('#c39364',.73);
const seatCushion=bx(.454,.037,.421,seatColor,chairX,chairH-.0185,chairZ,chair,.015);
bx(.444,.009,.418,seatPiping,chairX,chairH-.031,chairZ,chair,.010);
for(const x of [cxL,cxR])for(const z of [czA,czB]){
 const short=x<0&&z===czA,bottom=short?chairGap:0,hh=z===czB?.901:chairH-.037,ax=z===czA?x*.69:x;
 if(z===czA){
  const a=V(ax,bottom+.007,z),b=V(x*.705,hh,z-.076),c=a.clone().lerp(b,.5),v=b.clone().sub(a);
  const leg=keep(bx(.047,v.length(),.053,seatWood,c.x,c.y,c.z,chair,.008),'chair front foot',nearSeat);
  leg.quaternion.setFromUnitVectors(V(0,1,0),v.normalize());
 }else{
  const a=V(x,.007,z),b=V(x,hh,czBack),c=a.clone().lerp(b,.5),v=b.clone().sub(a);
  const leg=keep(bx(.054,v.length(),.053,seatWood,c.x,c.y,c.z,chair,.008),'chair rear post',nearSeat);
  leg.quaternion.setFromUnitVectors(V(0,1,0),v.normalize());
 }
 bx(.058,.015,.057,chairFootTrim,ax,bottom+.009,z,chair,.003);
 chairSole.push({x:ax,z,bottom,short});
}
keep(bx(.433,.096,.042,seatWood,chairX,.848,czBack-.024,chair,.013),'chair back rail',nearSeat);
bx(.425,.038,.037,seatWood,chairX,.677,czBack-.019,chair,.007);
for(const x of [-.112,-.02,.075,.154])bx(.030,.173,.025,seatWood,x,.749,czBack-.020,chair,.006);
for(const x of [cxL,cxR]){
 const a=V(x,.174,czB+.024),b=V(x*.697,.174,czA-.036),v=b.clone().sub(a),m=a.clone().lerp(b,.5);
 bx(.034,.043,v.length(),seatWood,m.x,m.y,m.z,chair,.007).rotation.y=Math.atan2(v.x,v.z);
}
const groundShadows=createContactShadows(10,{width:.220,depth:.168,opacity:.52,spreadHeight:.12});
groundShadows.forEach(c=>sc.add(c.mesh));

const rocked=(a,axis,pt,theta)=>pt.clone().sub(a).applyAxisAngle(axis,theta).add(a);
function rockLimit(a,axis,p){
 const sign=rocked(a,axis,p,.01).y<p.y?1:-1;
 let lo=0,hi=.25;
 for(let n=0;n<45;n++){const m=(lo+hi)/2;if(rocked(a,axis,p,sign*m).y>0)lo=m;else hi=m;}
 return sign*(lo+hi)*.5;
}
const tableAngle=rockLimit(tableA,tableAxis,V(tx0,gap,nz)),chairAngle=rockLimit(chairA,chairAxis,V(cxL*.69,chairGap,czA));
const moveAudit=motionAudit();let lastPressSurface=null;
const keyF=(f,keys)=>{for(let i=1;i<keys.length;i++)if(f<=keys[i][0])return L(keys[i-1][1],keys[i][1],s(f,keys[i-1][0],keys[i][0]));return keys.at(-1)[1]};
const tableKeys=[[0,0],[9,0],[14,.38],[19,1],[23,.87],[29,0],[34,.14],[43,.80],[47,.47],[53,0],[57,.125],[65,0],[539,0]];
const chairKeys=[[0,0],[427,0],[431,.13],[438,1],[441,.87],[448,.03],[454,.76],[462,.13],[470,.47],[478,.36],[489,.38],[539,.38]];
const shapes={
 rest:{thumb:[.13,.20,.115,-.10,.07],index:[.16,.21,.10,-.03],middle:[.248,.27,.15,.015],ring:[.31,.31,.19,.062],little:[.42,.35,.21,.104]},
 press:{thumb:[.16,.11,.08,-.12,.029],index:[.07,.12,.08,-.024],middle:[.11,.14,.10,.009],ring:[.19,.21,.19,.049],little:[.28,.29,.18,.092]},
 flat:{thumb:[.15,.12,.07,-.17,.12],index:[.153,.083,.060,-.065],middle:[.111,.039,.065,-.004],ring:[.072,.044,.081,.037],little:[.079,.062,.083,.079]},
 edge:{thumb:[.28,.37,.24,-.19,.07],index:[.36,.48,.33,-.023],middle:[.40,.56,.38,.009],ring:[.42,.61,.39,.045],little:[.49,.64,.40,.091]},
 grab:{thumb:[.38159,.416,.094,.22718,-.090332],index:[.78,.79362,.60616,.627607,.026395],middle:[.43,.51,.26,.028546,0],ring:[.56,.56,.32,.053,.0747],little:[.58,.53,.31,.159,.005]},
};
const mixShape=(a,b,t)=>Object.fromEntries(Object.keys(a).map(k=>[k,[0,1,2,3,4].map(i=>L(a[k]?.[i]??0,b[k]?.[i]??0,t))]));
function fitTip(side,marker,target,pole){
 let error=[];
 for(let i=0;i<13;i++){
  const q=hands[side].get(marker).p,delta=target.clone().sub(q);
  if(delta.lengthSq()<1.8e-7)break;
  error=reachWrist(B,sid[side],jp('hand'+sid[side]).addScaledVector(delta,.94),pole,.011);
  sc.updateMatrixWorld(true);
 }
 return {errors:error,gap:hands[side].get(marker).p.distanceTo(target)};
}
stageLanes(cast,TL,mainSolids);
const rootZ=-.303,rootY=.003;
const pelvisPad=-.085;
function stage(outF,check=false,full=false){
 const f=sourceAt(outF),st=TL.shots.find(q=>outF>=q.start&&outF<q.end)??TL.shots.at(-1);
 const rocking=keyF(f,tableKeys),cr=keyF(f,chairKeys);
 const gapFix=s(f,168,214),grip=pulse(f,154,168,215,228);
 tablePivot.quaternion.setFromAxisAngle(tableAxis,rocking*tableAngle);
 chairPivot.quaternion.setFromAxisAngle(chairAxis,cr*chairAngle);
 wedge.position.copy(wedgeStart).lerp(wedgeEnd,gapFix);
 const absorb=(start,k,d)=>f<=start?0:(1-Math.exp(-(f-start)*.5))*Math.exp(-(f-start)/d)*Math.sin((f-start)*k);
 const jostle=absorb(14,.76,11)+.59*absorb(38,.66,13);
 const cupRoll=.188*jostle,cupFore=-.068*absorb(15,.59,13);
 cup.rotation.set(cupFore,0,cupRoll);
 // Opposite edge of the rounded foot remains seated on the moving table.
 const nim=V(0,1,0).applyQuaternion(cup.quaternion);
 cup.position.set(cupHomeX,height+.036*Math.hypot(nim.x,nim.z),cupHomeZ);
 tea.rotation.x=-.83*cupFore-.27*tableAngle*Math.sin(f*.91)*(1-s(f,57,76));tea.rotation.z=-.87*cupRoll-.42*rocking*tableAngle;
 teaGlint.rotation.x=Math.PI/2+tea.rotation.x;teaGlint.rotation.y=tea.rotation.z;
 sc.updateMatrixWorld(true);
 const cBounce=V(0,chairH+.086,chairZ+.018), seatWorld=chair.localToWorld(cBounce.clone());
 const cDelta=seatWorld.clone().sub(cBounce);
 // One foot steps out, body follows, then the second foot catches up.
 // Out-values compensate root movement to keep the planted boot fixed.
 const sidestep=pulse(f,94,130,229,264),sideX=-.315*sidestep;
 const nearBase=pulse(f,93,109,247,263),nearStep=-.228*nearBase,farStep=-.312*pulse(f,111,130,230,246);
 const nearLift=.049*pulse(f,91,96,103,111)+.043*pulse(f,245,249,257,265);
 const farLift=.041*pulse(f,109,114,122,132)+.045*pulse(f,227,233,240,247);
 const liftOut=pulse(f,220,231,242,257);
 const squat=pulse(f,103,157,222,267),reachW=pulse(f,129,158,215,252);
 const sit=s(f,390,426),preSit=pulse(f,379,402,413,439),payoff=s(f,454,480);
 const startPress=pulse(f,0,10,45,70),test1=pulse(f,269,289,297,326),test2=0,tryTable=Math.max(startPress,test1);
 const loadFlat=pulse(f,283,292,304,325),flatOrient=pulse(f,269,288,311,327),relaxFace=pulse(f,310,342,393,416),alert=G(f,437,6.8),settleCheck=pulse(f,350,363,372,389),breatheOut=s(f,463,481),lateDown=s(f,462,482),lookBack=s(f,481,503);
 const seeLeg=s(f,50,93)*(1-s(f,227,259)), relief=pulse(f,326,349,424,440),oh=.94*G(f,439,6.4)+.31*G(f,453,5.4);
 const noticed=G(f,24,12),brace=G(f,438,6.5)+.29*G(f,453,6.3),chairLook=pulse(f,449,466,482,497),deflate=s(f,464,484),steady=pulse(f,133,151,218,232);
 const releaseChin=s(f,429,452),endEyeLead=pulse(f,447,463,483,502);
 const gripSeat=s(f,423,435),fingerSet=s(f,427,436),peakG=G(f,437.8,alt('gw',2.55)),seatTouch=chair.localToWorld(V(alt('x',-.2407)-alt('gx',.003)*peakG,alt('y',.365)+alt('gy',.013)*peakG,alt('z',-.392+chairAdvance)+alt('gz',-.015)*peakG));
 B.root.position.set(sideX,rootY,rootZ);
 const base=standingPose(B,f,{fps:30,seed:TL.seed});
 const pose=track({...base,frame:outF,checkFloor:true,drop:.038+.399*squat+.190*sit-sit*cDelta.y,
  shift:-.037*squat-.027*G(f,109,10)+.020*G(f,248,12)+sit*cDelta.x+.009*preSit-.009*brace,
  travel:.018+.069*startPress+.136*test1+.060*squat+.041*gapFix*pulse(f,148,167,217,246)-.109*pulse(f,215,222,228,244)+.051*pulse(f,222,228,234,246)+(-.176+chairAdvance)*sit+sit*cDelta.z,
  feet:{L:{z:.139-.063*nearBase+.027*pulse(f,91,97,103,111)+.098*s(f,380,397),out:.042-(nearStep-sideX),lift:nearLift+.022*pulse(f,375,381,390,399)},R:{z:.122+.101*s(f,373,386),out:.038+(farStep-sideX),lift:farLift+.019*pulse(f,370,375,382,388)}},
  tilt:.058+.126*startPress+.094*loadFlat+.609*squat+.244*preSit-.024*sit+.124*oh+.036*alert+.048*payoff+.023*settleCheck-.034*deflate,
  twist:-.034*tryTable-.070*squat+.079*oh+.069*chairLook,
  leanRoll:.629*squat+.383*pulse(f,219,230,237,250)-.272*brace+.055*payoff,
  pelvisRoll:.056*cr*sit,pelvisYaw:-.069*preSit+.035*oh,
  pitch:.196+.084*test1-.075*relaxFace+.235*seeLeg-.287*squat-.086*pulse(f,230,238,245,256)-.13*relief+.100*oh+.090*payoff+.102*noticed+.084*chairLook+.070*settleCheck+.060*lateDown-.051*lookBack-.126*releaseChin,
  yaw:-.118-.116*seeLeg-.495*squat-.204*pulse(f,215,222,232,245)+ .082*relief-.199*oh-.337*chairLook-.048*payoff+.064*settleCheck+.094*lookBack,
  roll:.023+.056*seeLeg+.343*squat +.144*pulse(f,215,222,233,245)-.069*oh+.036*payoff-.034*lateDown+.041*lookBack,
  gaze:[-.18-.13*seeLeg+.08*relief-.087*test1-.081*chairLook,-.16-.21*seeLeg-.155*test1-.12*payoff-.13*lateDown+.08*lookBack-.135*noticed-.12*chairLook-.129*endEyeLead+.074*alert],smile:.012+.20*relief+.128*relaxFace-.052*oh,
  blink:Math.max(.7*G(f,52,2.2),.76*G(f,114,2.4),.83*G(f,243,2.2),.72*G(f,354,2.2),.84*G(f,446,3.1),.51*G(f,495,2.45),.13*deflate),
  asymmetry:.105*lateDown-.035*relief,
  // Native lid/brow and continuous lip surface; no duplicate morph or direct brow transform.
  face:{
   browLiftL:(.007*seeLeg+.017*oh+.011*alert-.006*payoff+.007*noticed)/.009,
   browLiftR:(.012*oh+.013*alert+.002*payoff+.004*noticed)/.009,
   browTiltL:(-.148*payoff+.163*oh+.059*noticed-.041*relaxFace+.081*alert)/.16,
   browTiltR:(-.073*payoff+.109*oh-.037*relaxFace-.071*alert)/.16,
   jaw:.23*oh+.092*breatheOut,width:-.151*oh-.14*lateDown+.076*relief,
   pucker:.112*lateDown,cornerL:-.16*oh-.43*lateDown+.17*relief,
   cornerR:-.13*oh-.29*lateDown+.13*relief,cheekL:.11*relief,cheekR:.08*relief
  },
  arms:{L:{raise:.17+.145*reachW+.16*liftOut,bend:.33-.18*reachW+.39*liftOut+.45*tryTable,turn:L(L(L(-.22,.53,reachW),alt('tableTurn',-.76),flatOrient),alt('turn',-.18),gripSeat),wave:L(L(.034+.088*reachW,alt('tableWave',.34),flatOrient),alt('wave',.16),gripSeat),pitch:L(L(-.02,alt('tablePitch',0),flatOrient),alt('pitch',.05),gripSeat)},R:{swing:.48*steady,raise:.04+.165*steady+.14*test2+.11*liftOut,bend:.45+.44*steady+.36*test2+.22*liftOut,turn:.06,wave:.13,pitch:.04}}
 },f);
 const issues=solveBody(B,act,pose);
 const wind=weather(f,{focus:person.name});clothMotion(f/30,wind*.12);
 hands.right.pose(mixShape(mixShape(mixShape(mixShape(shapes.rest,shapes.press,startPress),shapes.flat,flatOrient),shapes.grab,grip),shapes.edge,fingerSet));
 hands.left.pose(mixShape(shapes.rest,shapes.press,.66*test2));
 sc.updateMatrixWorld(true);
 const palmat=table.localToWorld(V(-.307,height+.016,.259));
 let air=jp('handL').clone().lerp(V(-.289,.902,.115),.89*tryTable);
 if(startPress>.002){
  const k=hands.right.get('middlePad').p.clone().lerp(palmat,startPress);
  k.y+=.044*Math.sin(Math.PI*startPress);
  const sol=fitTip('right','middlePad',k,V(-.365,1.001,-.175));issues.push(...sol.errors);
 }
 let palmNormalDown=null,palmFlatY=null,padLevels={},tablePen=null,tableSkinNear=null,pressVertices=null;
 if(test1>.002){
  const hit=table.localToWorld(V(alt('tabX',-.272),height+alt('tabY',.0034),alt('tabZ',.246)));
  const rest=hands.right.get('palmPad').p.clone(), before=f<296;
  const drift=before?s(f,277,290):1-s(f,308,323);
  const level=before?s(f,271,280):1-s(f,316,326);
  const flatten=before?s(f,286,295):1-s(f,303,311);
  const aim=rest.clone().lerp(hit,drift);
  aim.y=L(rest.y,hit.y+.075*(1-flatten),level);
  const res=fitTip('right','palmPad',aim,V(alt('tabElX',-.403),alt('tabElY',.921),alt('tabElZ',-.116)));issues.push(...res.errors);
  palmNormalDown=-hands.right.get('palmPad').n.y;
  for(const k of ['palmPad','thumbPad','indexPad','middlePad','ringPad','littlePad']){const q=table.worldToLocal(hands.right.get(k).p.clone());padLevels[k]=q.y-height;}
  palmFlatY=padLevels.palmPad;
  let mn=Infinity;
  pressVertices=hands.right.surface().map(pt=>table.worldToLocal(pt));
  for(const pt of pressVertices){if(pt.x>-.498&&pt.x<.498&&pt.z>.225&&pt.z<.849)mn=Math.min(mn,pt.y-height);}
  tablePen=mn===Infinity?null:Math.min(0,mn);tableSkinNear=mn===Infinity?null:mn;
 }
 if(reachW>.003){
  const at=wedge.localToWorld(V(-.035,.041,-.091));
  const rest=hands.right.get('indexPad').p.clone();
  const target=f<=216?rest.clone().lerp(at,reachW)
    :at.clone().lerp(V(-.630,.217,.058),s(f,216,230)).lerp(rest,s(f,228,249));
  if(f<216)target.y+=.051*Math.sin(Math.PI*reachW);
  if(f>216)target.z-=.037*pulse(f,216,219,222,230);
  const pole=V(-.790,.304,.088).lerp(V(-.780,.409,-.172),s(f,216,241));
  const sol=fitTip('right','indexPad',target,pole);issues.push(...sol.errors);
 }
 if(test2>.003){
  const goal=table.localToWorld(V(.158,height+.018,.242)),target=hands.left.get('middlePad').p.clone().lerp(goal,.67*test2);
  target.y+=.034*Math.sin(.67*Math.PI*test2);
  const sol=fitTip('left','middlePad',target,V(.397,1.015,-.205));issues.push(...sol.errors);
 }
 if(sit>.001){
  const k=jp('hips'), restBack=s(f,444,464),a=V(-.207-.026*restBack,k.y-.031+.015*restBack,k.z+.249),z=V(.207,k.y-.035,k.z+.244);
  a.y+=.044*brace;a.x-=.080*brace;a.z-=.033*brace;z.y+=.032*brace;z.x+=.055*brace;
  for(const [side,t] of [['right',a],['left',z]]){
   const id=sid[side],start=jp('hand'+id).lerp(t,.95*sit);
   const p=V(side==='right'?-.374:.371,k.y+.090,k.z-.042);
   issues.push(...reachWrist(B,id,start,p,.014));sc.updateMatrixWorld(true);
  }
 }
 if(gripSeat>.001){
  const marker=tun.get('marker')||'middlePad';
  const z=hands.right.get(marker).p.clone().lerp(seatTouch,gripSeat);
  z.x-=.031*Math.sin(Math.PI*gripSeat);z.y+=.020*Math.sin(Math.PI*gripSeat);
  const sol=fitTip('right',marker,z,V(alt('elx',-.448),alt('ely',.558),alt('elz',-.527+chairAdvance))); issues.push(...sol.errors);
 }
 const ts=tableFeet.map(g=>table.localToWorld(V(g.x,g.bottom,g.z)));
 const cs=chairSole.map(g=>chair.localToWorld(V(g.x,g.bottom,g.z)));
 for(const [i,p] of [...ts,...cs,jp('footL'),jp('footR')].entries())
  groundShadows[i].place([p.x,.0013,p.z+(i>=8?.036:0)],i<8?Math.max(0,p.y):0);
 // Story time is distinct from native delivery-frame camera cuts.
 let opt=new URLSearchParams(location.search).get('angle')==='b';
 if(st.id===1){
  cam.position.set(opt?-1.420:-1.091,opt?1.263:1.330,opt?1.742:1.810);cam.lookAt(-.096,.929,.295);cam.fov=40.9;
 }else if(st.id===3||st.id===8){
  cam.position.set(-.965,1.358,1.819);cam.lookAt(-.048,.990,.214);cam.fov=37.1;
 }else if(st.id===7){
  cam.position.set(alt('tx',-1.10),alt('ty',1.271),alt('tz',1.036));cam.lookAt(-.214,.836,.409);cam.fov=35.5;
 }else if(st.id===2){
  cam.position.set(opt?-1.220:-1.122,opt?.37:.334,opt?.559:.535);cam.lookAt(-.432,.158,.105);cam.fov=41.7;
 }else if(st.id===5){
  // Low visual rhyme: chair heel bounces while the yellow table shim stays still.
  cam.position.set(opt?-2.08:-1.96,opt?.270:.242,opt?-.274:-.217);cam.lookAt(-.232,.158,-.059);cam.fov=49.3;
 }else if(st.id===6){
  cam.position.set(alt('endCamX',-1.98),alt('endCamY',1.005),alt('endCamZ',1.265));cam.lookAt(-.086,.769,.146);cam.fov=42.8;
 }else{
  cam.position.set(opt?-2.45:-2.02,opt?1.135:1.095,opt?1.098:1.238);cam.lookAt(-.086,.779,.146);cam.fov=42.8;
 }
 cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
 const lightCue={...st.direction,focus:person.name,exposure:st.id===2||st.id===5?1.06:st.id===6?1.012:1};
 grade(outF,lightCue);film(outF,lightCue,cam);rig.look.halation*=.50;
 rig.look.focus=cam.position.distanceTo(st.id===6?jp('head').add(V(0,.105,.041)):st.id===2?V(-.427,.052,.208):st.id===5?V(cxL*.69,.095,czA):st.id===7?V(-.264,.785,.384):[4,6].includes(st.id)?V(-.014,.756,-.154):V(-.055,.984,.245));
 const wTarget=wedge.localToWorld(V(-.035,.041,-.091)),pad=hands.right.get('indexPad').p;
 const pH=jp('hips'),h0=jp('head'),liftSeat=B.root.position.y+.682-pose.drop;
 const contactMarkers=['thumbPad','indexPad','middlePad','ringPad','littlePad','indexKnuckle'];
 const cg=V(),edgeSigns={},signedBox=(v,l,h)=>{const dx=Math.max(l[0]-v.x,0,v.x-h[0]),dy=Math.max(l[1]-v.y,0,v.y-h[1]),dz=Math.max(l[2]-v.z,0,v.z-h[2]);return dx||dy||dz?Math.hypot(dx,dy,dz):-Math.min(v.x-l[0],h[0]-v.x,v.y-l[1],h[1]-v.y,v.z-l[2],h[2]-v.z);};
 let seatPen=0,nearContact=Infinity,deepSeat=null;
 if(gripSeat>.001){for(const k of contactMarkers){const q=hands.right.get(k);const l=chair.worldToLocal(q.p.clone());edgeSigns[k]=l.toArray();}
  for(const p of hands.right.surface()){cg.copy(p);chair.worldToLocal(cg);const dis=Math.min(signedBox(cg,[-.2325,.3355,chairZ-.217],[.2325,.3805,chairZ+.217]),signedBox(cg,[-.227,.355,chairZ-.2105],[.227,.392,chairZ+.2105]));if(dis<seatPen){seatPen=dis;deepSeat=cg.toArray()}nearContact=Math.min(nearContact,Math.abs(dis));}
 }
 let mugBottom=Infinity;for(let i=0;i<24;i++){const a=i*Math.PI/12;const t=table.worldToLocal(cup.localToWorld(V(.036*Math.cos(a),.001,.036*Math.sin(a))));mugBottom=Math.min(mugBottom,t.y-height);}
 const bodyProbe={f:outF,sf:f,loadFlat,test1,palmNormalDown,palmFlatY,padLevels,tablePen,tableSkinNear,chairAdvance,cupReach:[jp('armL').distanceTo(cup.localToWorld(V(.059,.058,0))),jp('armL').distanceTo(jp('elbowL'))+jp('elbowL').distanceTo(jp('handL'))],cupRoll,mugBottom,gripSeat,seatPen,deepSeat,nearContact,edgeSigns,seatHand:jp('handL').toArray(),chairContact:seatTouch.toArray(),chairCam:seatTouch.clone().project(cam).toArray(),chairGap:Math.max(...cs.map(q=>q.y))-Math.min(...cs.map(q=>q.y)),shot:st.id,issues,rock:rocking,chair:cr,sit,squat,grip,press:tryTable,tableY:ts.map(q=>q.y),chairY:cs.map(q=>q.y),pad:pad.toArray(),gt:wTarget.toArray(),shimPos:wedge.position.toArray(),
 hips:pH.toArray(),head:h0.toArray(),hipsSeat:pH.y+pelvisPad-seatWorld.y+.086,seat:seatWorld.toArray(),soleL:jp('footL').toArray(),soleR:jp('footR').toArray(),
 cam:{leg:ts[0].clone().project(cam).toArray(),shim:wedge.position.clone().project(cam).toArray(),cup:cup.getWorldPosition(V()).project(cam).toArray(),hand:pad.clone().project(cam).toArray()},
 mindist:pad.distanceTo(wTarget),floorMin:null,wrist:jp('handL').toArray(),elbow:jp('elbowL').toArray(),shin:jp('shinL').toArray()};
 if(check){
  const mov=moveAudit(cast,mainSolids,outF,''+st.id,30);
  const coarse=inspectBlocking({humans:cast,blockers:mainSolids,tolerance:.012});
  const intentionalFlat=f>=289&&f<=311&&test1>.75;
  // A resting palm may intersect the conservative wrist/forearm capsules. Use the actual
  // deformed skin and sleeve meshes against the tabletop during this intended contact.
  const flatSolid=mainSolids.filter(x=>x.name==='table top');
  const truthfulFlat=intentionalFlat&&palmNormalDown>.89&&(tablePen??0)>=-.0038;
  const exactFlat=truthfulFlat?inspectMeshSet(cast,flatSolid,.004):[];
  let contactsSweep=true;
  if(truthfulFlat&&pressVertices&&lastPressSurface?.frame===outF-1){
   const p=V();
   outer:for(let i=0;i<pressVertices.length;i++){for(const a of [.20,.40,.60,.80]){p.copy(lastPressSurface.verts[i]).lerp(pressVertices[i],a);
    if(p.x>-.498&&p.x<.498&&p.z>.225&&p.z<.849&&p.y<height-.0038){contactsSweep=false;break outer;}
   }}
  }
  if(!contactsSweep)issues.push('Between-frame pressing hand crosses true tabletop plane');
  lastPressSurface=pressVertices?{frame:outF,verts:pressVertices}:null;
  issues.push(...inspectHands(B),...inspectNeckline(B),...inspectMouth(B),
   ...coarse.filter(i=>!(truthfulFlat&&!exactFlat.length&&/\.(forearmL|palmL) intersects table top/.test(i))),
   ...exactFlat,...mov.filter(i=>!(truthfulFlat&&contactsSweep&&!exactFlat.length&&/ handL crosses table top$/.test(i))));
  if(full&&(outF%3===0||reachW>.96||sit>.97))issues.push(...inspectMeshSet(cast,mainSolids,.008),...inspectMeshSet(cast,nearSeat.filter(x=>x.name!=='chair seat core'),.010));
  if(f<427&&cr>1e-6)issues.push('Chair wobbles before weight arrives');
  if(mugBottom<-.0015||mugBottom>.003)issues.push('Cup foot not resting on tabletop');
  if(f>=214&&rocking>1e-6)issues.push('Table moved after shim');
  if(Math.min(...bodyProbe.tableY,...bodyProbe.chairY)<-.0006)issues.push('Calculated foot enters floor');
  if(f>=168&&f<=216&&bodyProbe.mindist>.009)issues.push('Grip misses wedge '+(1000*bodyProbe.mindist).toFixed(1)+'mm');
  if(f>=214&&wTarget.z>wedgeEnd.z)issues.push('Shim not seated');
  let minY=Infinity;for(const side of ['right','left'])for(const pt of hands[side].surface())minY=Math.min(minY,pt.y);
  bodyProbe.floorMin=minY;if(minY<-.003)issues.push('Hand clips floor '+(1000*minY).toFixed(1)+'mm');
  if(test1>.05&&tablePen!==null&&tablePen<-.0038)issues.push('Test hand clips tabletop '+(-1000*tablePen).toFixed(1)+' mm');
  if(f>=295&&f<=305&&test1>.985&&((tableSkinNear??1)>.012||palmNormalDown<.89))issues.push('Flat press is not grounded');
  if(gripSeat>.52&&seatPen<-.0048)issues.push('Hand intersects upholstery by '+(-1000*seatPen).toFixed(1)+' mm');
  if(gripSeat>.985&&nearContact>.009)issues.push('Brace loses physical seat contact');
  if(f>=428&&(Math.abs(bodyProbe.hipsSeat)>.038))issues.push('Pelvis not supported by seat '+(1000*bodyProbe.hipsSeat).toFixed(1)+'mm');
 }
 return bodyProbe;
}
window.inspectFrame=f=>stage(f,true,true).issues;
window.detail=f=>stage(f,true,false);
window.tableTrial=f=>stage(f,false,false);
window.renderFrame=(f,c)=>{stage(f);post.render(sc,cam,c?{...rig.look,...c}:rig.look);};
window.samplePlants=()=>['L','R'].map(side=>({name:person.name,side,lift:B.plants[side]?.lift??0,point:jp('foot'+side).toArray(),distance:cam.position.distanceTo(B.root.position)}));
window.ready=true;

window.probeSolid=(f)=>{stage(f);const out=[];for(const box of mainSolids.filter(x=>x.name==='table top'||x.name==='short table leg')){for(const m of B.meshes.filter(x=>x.visible && (/Beanie|Bento_V5_12/).test(x.name))){if(!m.geometry.attributes.position)continue;const p=V(),tf=box.node.matrixWorld.clone().invert().multiply(m.matrixWorld);let u=null,depth=0;for(let i=0;i<m.geometry.attributes.position.count;i++){m.getVertexPosition(i,p).applyMatrix4(tf); const g=Math.min(...box.min.map((lo,j)=>Math.min(p.getComponent(j)-lo,box.max[j]-p.getComponent(j))));if(g>depth){depth=g;u=p.toArray()}} if(depth>0)out.push({box:box.name,mesh:m.name,depth,local:u,world:box.node.localToWorld(V(...u)).toArray()})}}return out};

window.chairDiagnose=(f)=>{const r=stage(f,true,true), out=[];const a=V();
 for(const box of nearSeat.filter(b=>b.name!=='chair seat core')){
   B.root.traverse(m=>{if(!m.isMesh||!m.visible||m.userData.outline||!m.geometry.attributes.position)return;
    const tx=box.node.matrixWorld.clone().invert().multiply(m.matrixWorld); const ids=m.geometry.userData.surfaceVertices;
    let worst=0,bad=null;for(let i=0,n=ids?.length??m.geometry.attributes.position.count;i<n;i++){
      m.getVertexPosition(ids?ids[i]:i,a).applyMatrix4(tx);const D=Math.min(...box.min.map((v,j)=>Math.min(a.getComponent(j)-v,box.max[j]-a.getComponent(j))));if(D>worst){worst=D;bad=a.clone()}}
    if(worst>.004)out.push({mesh:m.name,mat:m.material?.name,part:box.name,depth:worst,mw:box.node.localToWorld(bad).toArray(),center:box.node.getWorldPosition(V()).toArray()});
   });
 }return {f,issues:r.issues,out,soleL:r.soleL,soleR:r.soleR,palmY:r.palmFlatY,skin:r.tableSkinNear,seatPen:r.seatPen};};
