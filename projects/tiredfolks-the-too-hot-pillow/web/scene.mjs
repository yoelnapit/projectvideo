import * as T from './lib/three.module.js';
import {loadActor} from './glb-actor.js';
import {raniDriver,reachWrist,palmNormal,inspectHands,standingPose} from './rani-motion.js';
import {stageLanes,solveBody} from './body-control.js';
import {performanceTrack} from './performance-layer.js';
import {storybookLight} from './anime-look.js';
import {artDirection} from './art-direction.js';
import {filmLights} from './film-light.js';
import {createFinish} from './finish.js';
import {dressCast,inspectNeckline} from './cast-design.js';
import {inspectMouth} from './mouth-surface.js';
import {inspectBlocking,inspectMeshSet,motionAudit} from './stage-clearance.js';
import {validatePerformance} from './gesture.js';
import {createHand} from './bento-hand-local.mjs';
import {bedroom} from './bedroom.mjs';

const TL=await(await fetch('timeline.json')).json();
const W=+(new URLSearchParams(location.search).get('w')||1080),H=Math.round(W*16/9);
const M=T.MathUtils,v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),s=(f,a,b)=>M.smootherstep(f,a,b),L=M.lerp;
const pulse=(f,a,b,c,d)=>s(f,a,b)*(1-s(f,c,d)),g=(f,a,b)=>Math.exp(-(((f-a)/b)**2)),C=(n,a=-1,b=1)=>M.clamp(n,a,b);
const sc=new T.Scene(), ren=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
ren.setSize(W,H,false);document.body.appendChild(ren.domElement);
const cam=new T.PerspectiveCamera(38,W/H,.018,25),post=createFinish(ren,W,H);
const light=storybookLight(sc,ren,{mood:'dusk',span:2.28,mapSize:2048});
sc.background=new T.Color('#353c59');
const beam={at:{value:2.4},gain:{value:0}};
const set=bedroom(sc,light,beam);
const B=await loadActor(sc,'./Bento-V7.glb'), b=B.bones, j=(named)=>b[named].getWorldPosition(v());
const cast=[{actor:B,name:'Bento-V7-0',radii:{neck:.047,head:.143,torso:.075,upperArm:.038,forearm:.027,palm:.017}}];
validatePerformance(TL,cast.map(i=>i.name));dressCast(cast,{original:true});
const legacy=B.meshes.find(o=>o.material.name==='SoftPeach');
const HN=legacy.geometry.index.array,P0=legacy.geometry.attributes.position,ki=[];
for(let i=0;i<HN.length;i+=3){
 const x=[HN[i],HN[i+1],HN[i+2]],region=x.map(j=>P0.getY(j)<.87);
 if(region.some(v=>v!==region[0]))throw Error('Unexpected Bento neck and arm islands');
 if(!region[0])ki.push(...x);
}
if(!ki.length||ki.length===HN.length)throw Error('Bento canonical skin partition mismatch');
legacy.geometry.setIndex(ki);legacy.geometry.userData.surfaceVertices=Uint32Array.from(new Set(ki));
for(const o of B.meshes)if(/Boot|Buckle|OatSock/.test(o.material.name))o.visible=false;
const wholeBootless=(o)=>!(/Boot|Buckle|OatSock/.test(o.material.name));
const filmTL={...TL,quality:W<=540?'draft':'final',palette:'blueHour',gradeStrength:.38};
const skyCarrier={material:new T.MeshBasicMaterial({color:'#677da2'})};
const filmWorld={skyDome:skyCarrier,solids:set.stat,ground:set.floor};
const film=filmLights(sc,filmWorld,light,{blockers:[]},cast,filmTL);
light.key.position.set(.98,2.64,-1.70);light.key.target.position.set(-.054,.82,-.52);
light.key.intensity=2.44;light.key.color.set('#a6c8fb');light.key.shadow.normalBias=.008;
light.key.shadow.bias=-.00016;light.key.shadow.radius=2.1;
light.fill.intensity=1.44;light.fill.color.set('#a9afc9');light.fill.groundColor.set('#6b647d');
light.rim.position.set(-1.25,1.56,.18);light.rim.color.set('#d0a381');light.rim.intensity=.52;
light.bounce.intensity=.39;light.bounce.color.set('#8999bf');
light.look.inkStrength=.072;light.look.creaseStrength=.072;light.look.film=.105;light.look.vig=.132;
light.look.cinf=0;light.look.dof=.31;
const grade=artDirection(sc,filmWorld,light,filmTL);
window.probeStats=film.stats;
light.finish(B.root,{bands:5});
for(const o of B.meshes)if(/FacePeach|SoftPeach|WarmEspresso|WarmAmberIris|Ivory|WalnutHair|Pupil|Bento \| charcoal/.test(o.material.name))set.sun(o.material,.91);
const hands={L:createHand(B,'L',legacy.material),R:createHand(B,'R',legacy.material)};
for(const side of ['L','R'])set.sun(hands[side].mesh.material,.83);
const drive=raniDriver(B);
const track=performanceTrack(cast[0],TL,null,0);
const skullRest=b.head.position.clone(),spineRest=b.spine.position.clone();

// Route the existing original lid deltas to two channels at the dawn beat only.
// The canonical eye geometry/GLB is never changed; native mouth deformation stays untouched.
const lidMeshes=[];
for(const [o,bID] of B.morphs.get('Blink')??[]){
 const geo=o.geometry,pos=geo.attributes.position,properties=geo.morphAttributes;
 for(const channels of Object.values(properties)){
  const origin=channels[bID];if(!origin)continue;
  const base=origin.clone(),other=origin.clone();
  for(let i=0;i<origin.count;i++){
   const weight=s(pos.getX(i),-.030,.030);
   base.setXYZ(i,origin.getX(i)*(1-weight),origin.getY(i)*(1-weight),origin.getZ(i)*(1-weight));
   other.setXYZ(i,origin.getX(i)*weight,origin.getY(i)*weight,origin.getZ(i)*weight);
  }channels.push(base,other);
 }
 const n=o.morphTargetInfluences.length;
 o.morphTargetInfluences.push(0,0);
 lidMeshes.push({o,bID,n});
}
const ivory=B.meshes.filter(o=>o.material.name==='Ivory').map(o=>({o,origin:o.material.color.clone()}));
const headMaterials=/FacePeach|WalnutHair|Bento \| charcoal wool|Bento \| charcoal rib turnback/;
const headSample=B.meshes.filter(o=>headMaterials.test(o.material.name)).map(o=>{
 const p=o.geometry.attributes.position,r=[];
 for(let i=0;i<p.count;i+=8)if(p.getY(i)>1.159)r.push(i);
 return {o,r};
});
const blanketFront=B.meshes.filter(o=>/FacePeach|WalnutHair|Bento \| charcoal wool|Bento black wool|Bento washed indigo denim/.test(o.material.name)).map(o=>{
 const p=o.geometry.attributes.position,r=[];
 for(let i=0;i<p.count;i+=14)r.push(i);
 return {o,r};
});
const solids=[];
const limit=(o,name)=>{
 o.geometry.computeBoundingBox();const a=o.geometry.boundingBox;
 solids.push({node:o,name,min:a.min.toArray(),max:a.max.toArray()});
};
for(const o of sc.children)if(o.isMesh&&o.position.z<-1.12&&o.position.z>-1.25&&o.position.y>.61&&o.geometry.type==='BoxGeometry')limit(o,'headboard');
for(const o of set.side.children)if(o.isMesh&&o.geometry.type==='BoxGeometry'&&o.position.y<.50)limit(o,'nightstand');
stageLanes(cast,TL,solids);

const X=v(1,0,0),Z=v(0,0,1),sleepQ=new T.Quaternion(),baseQ=new T.Quaternion(),restTip=v();
const mover=motionAudit(),blueSky=new T.Color('#353c59'),warmSky=new T.Color('#786e84');
const soft={thumb:[.18,.22,.12,-.13,.13],index:[.183,.21,.12,-.025],middle:[.23,.23,.16,.005],ring:[.33,.36,.17,.047],little:[.42,.37,.21,.089]};
const lock={thumb:[.34,.44,.23,-.031,.34],index:[.74,.80,.66,-.13],middle:[.85,.83,.78,.038],ring:[.82,.74,.73,.077],little:[.76,.72,.62,.15]};
const fabric={thumb:[.33,.30,.23,.091,.21],index:[.58,.79,.57,-.10],middle:[.66,.87,.61,.015],ring:[.60,.74,.60,.042],little:[.52,.60,.55,.11]};
const poseDigits=(a,t)=>Object.fromEntries(Object.entries(soft).map(([name,vals])=>[name,[0,1,2,3,4].map(i=>L(vals[i]??0,a[name][i]??0,t))]));
const flatAngle=(p)=>v(p.x,0,p.z).length();
let last=null;
function worldOffset(bone,delta){
 const x=bone.getWorldPosition(v()),y=x.clone().add(delta);
 return bone.parent.worldToLocal(y).sub(bone.parent.worldToLocal(x));
}
function alignHead(up,pTopShift){
 let low=Infinity,lp=null;
 const ip=set.P.matrixWorld.clone().invert(),p=v();
 for(const {o,r} of headSample){
  const f=ip.clone().multiply(o.matrixWorld);
  for(let j=0;j<r.length;j++){
   o.getVertexPosition(r[j],p).applyMatrix4(f);
   const k=(Math.abs(p.x/set.PW)**4.55+Math.abs(p.z/set.PD)**4.55)**(1/4.55);
   if(k>.97)continue;
   const h=set.padded(p.x,p.z,up,{amount:pTopShift,x:0,z:0});
   const gap=(p.y-h)*up;
   if(gap<low){low=gap;lp=p.clone();}
  }
 }
 return {gap:low,pt:lp&&set.P.localToWorld(lp)};
}
function upperBounds(){
 // Envelope from visible, posed skin, knit, hat and legs. Preserve soft clearance under the lifted cover.
 const table=Array.from({length:39},()=>Array(24).fill(.605));
 const p=v();
 for(const {o,r} of blanketFront){
  for(const i of r){
   o.getVertexPosition(i,p).applyMatrix4(o.matrixWorld);const a=Math.round((p.z+1.20)*16),b=Math.round((p.x+.70)*16);
   if(a<0||a>=39||b<0||b>=24)continue;
   table[a][b]=Math.max(table[a][b],p.y);
  }
 }
 const lut=table.map((row,j)=>row.map((_,k)=>{
  let y=.60;for(let a=Math.max(0,j-2);a<=Math.min(38,j+2);a++)for(let b=Math.max(0,k-2);b<=Math.min(23,k+2);b++)y=Math.max(y,table[a][b]);
  return y;
 }));
 return (z,x)=>{
  const fi=C((z+1.2)*16,0,37.9999),fj=C((x+.70)*16,0,22.9999),i=Math.floor(fi),j=Math.floor(fj);
  const t=fi-i,u=fj-j;
  return L(L(lut[i][j],lut[i][j+1],u),L(lut[i+1][j],lut[i+1][j+1],u),t);
 };
}
function maxHead(){
 let y=0;const p=v();for(const {o,r} of headSample){
  for(let n=0;n<r.length;n+=3)y=Math.max(y,o.getVertexPosition(r[n],p).applyMatrix4(o.matrixWorld).y);
 }return y;
}
function pin(side,which,target,pole,blend=1){
 const q=hands[side];const at=q.get(which).p.clone();
 const reachOn=at.lerp(target,blend),d=reachOn.clone().sub(q.get(which).p);let errors=[];
 const bone=b['hand'+side];
 for(let i=0;i<16&&d.lengthSq()>7.1e-7;i++){
  errors=reachWrist(B,side,j('hand'+side).addScaledVector(d,.64),pole,.030);
  bone.updateWorldMatrix(true,true);q.mesh.updateMatrixWorld(true);d.copy(reachOn).sub(q.get(which).p);
 }
 return {actual:q.get(which).p, target:reachOn, error:q.get(which).p.distanceTo(reachOn),errors};
}
const alt=(key,d)=>Number(window.pillowProbe?.[key]??d);window.pillowProbe={};

function stage(f,check=false){
 const shot=TL.shots.find(k=>f>=k.start&&f<k.end)??TL.shots.at(-1);
 const cheek1=s(f,1,20),hot=pulse(f,24,36,62,83),prop=pulse(f,77,111,153,188);
 const flip=s(f,114,157),returnRoom=s(f,150,179),swing=Math.sin(Math.PI*flip);
 const shiftOne=pulse(f,223,249,277,311),shiftTwo=pulse(f,306,337,357,388); 
 const attempt=.72*pulse(f,236,252,279,305)+.87*pulse(f,319,338,355,387);
 const quiet=s(f,361,417),closed=s(f,386,419),relief=pulse(f,177,194,231,248);
 const dawn=s(f,435,475),beamTravel=s(f,487,550),diss=s(f,535,555);
 const glance=pulse(f,538,558,577,595),lastLift=s(f,575,615),handRise=s(f,561,577);
 const gripL=pulse(f,87,112,155,184),gripR=pulse(f,96,116,128,140);

 const A=set.pivot, P=set.P;
 A.position.set(.019*prop+.057*shiftOne-.067*shiftTwo-.018*quiet,
   .641+(.117+.019*swing)*swing+.023*pulse(f,108,115,162,178),
   -.515-.204*returnRoom-.012*swing-.025*g(f,137,8.1)-.021*shiftOne+.012*shiftTwo);
 A.rotation.set(0,.075*shiftOne-.069*shiftTwo,.026*shiftOne-.034*shiftTwo);
 P.position.set(0,0,0);
 // Rotation about the line of the two hands on the front band, not the visual center.
 P.quaternion.setFromAxisAngle(X,Math.PI*flip);
 P.position.set(0,.103*Math.sin(Math.PI*flip),-.103*Math.cos(Math.PI*flip));
 sc.updateMatrixWorld(true);
 let compress=.021*cheek1*(1-prop)+.008*quiet;
 const pSide=flip>.5?-1:1;

 const roll=alt('bedRoll',.41)+.061*hot-.234*prop-.364*shiftOne+.313*shiftTwo+.028*quiet;
 B.root.quaternion.copy(sleepQ.setFromAxisAngle(Z,roll).multiply(baseQ.setFromAxisAngle(X,-Math.PI/2+.062+.179*prop)));
 B.root.position.set(-.015-.022*cheek1-.005*prop+.132*shiftOne-.057*shiftTwo-.018*quiet,
  alt('rootY',.671)+.067*prop+.014*shiftOne+.017*shiftTwo+.0035*Math.sin(f*.061),
  .685+.061*prop+.007*shiftOne+.018*shiftTwo-.019*quiet);
 b.head.position.copy(skullRest);b.spine.position.copy(spineRest);
 const base=standingPose(B,f,{fps:30,seed:TL.seed});
 const sn=.94*closed,squint=.20*hot+.08*attempt+.15*glance;
 const wb=Math.max(sn,.21+.41*hot+.32*attempt+.27*g(f,22,3.8), .68*g(f,213,2.8),.66*g(f,280,2.6),.59*g(f,356,2.8));
 const pose=track({...base,frame:f,checkFloor:false,drop:.028,shift:.010*shiftOne-.008*shiftTwo,travel:.012,
   tilt:alt('tilt',.338)+.252*prop+.071*shiftOne+.040*shiftTwo,
   twist:.072*shiftOne-.079*shiftTwo+.023*hot-.087*prop,
   leanRoll:.051*hot-.102*shiftOne+.084*shiftTwo,
   pitch:alt('headPitch',.354)+.294*prop-.097*cheek1+.062*hot+.09*shiftTwo-.034*quiet+.032*glance,
   yaw:-.076+.136*hot+.08*prop+.181*shiftOne-.16*shiftTwo-.048*glance,
   roll:.185+.104*hot-.242*prop-.212*shiftOne+.185*shiftTwo+.029*quiet,
   feet:{L:{z:.020+.028*shiftOne,out:.031,lift:.014,pitch:.14},R:{z:.035+.061*shiftTwo,out:.043,lift:.005,pitch:.21}},
   blink:C(wb,0,.974),smile:.21*relief-.12*hot,
   gaze:[.19-.45*hot-.28*prop+.23*shiftOne-.14*shiftTwo-.38*glance,-.25-.20*prop-.19*attempt+.34*glance],
   asymmetry:.15*hot-.19*attempt-.22*glance+.082*relief,
   face:{browLiftL:.365*hot+.198*attempt+.21*relief-.17*glance,browLiftR:.225*hot+.42*attempt+.18*relief+.26*glance,
    browTiltL:.45*hot+.17*attempt-.19*relief+.58*glance,browTiltR:.36*hot+.20*attempt-.25*relief+.38*glance,
    squint,jaw:.082*hot+.115*pulse(f,160,171,179,208)+.059*attempt-.047*glance,
    pucker:.125*hot+.11*attempt+.17*glance,width:-.14*hot-.11*attempt-.21*glance+.124*relief,
    cornerL:-.50*hot-.30*attempt-.37*glance+.44*relief,cornerR:-.31*hot-.33*attempt-.49*glance+.43*relief},
   arms:{L:{raise:.25+.19*prop,bend:.40+.27*prop,swing:.43+.40*prop,turn:alt('turnL',-.4)+.3*gripL,wave:.08-.11*gripL,pitch:.23},
         R:{raise:.24+.30*prop,bend:.49+.23*prop,swing:.44+.40*prop,turn:alt('turnR',-.41)+.19*gripR,wave:.07-.13*gripR,pitch:.19}}
 },f);
 const bodyIssues=solveBody(B,drive,pose);sc.updateMatrixWorld(true);
 for(const o of B.meshes)if(!wholeBootless(o))o.visible=false;
 for(const {o,bID,n} of lidMeshes){
  if(diss>0&&lastLift<.98){
   o.morphTargetInfluences[n]=C(L(.967,.22,glance),0,1);
   o.morphTargetInfluences[n+1]=C(L(.967,.86,glance),0,1);
   o.morphTargetInfluences[bID]=0;
  }else{o.morphTargetInfluences[n]=0;o.morphTargetInfluences[n+1]=0;}
 }
 for(const {o,origin} of ivory)if(diss>0&&glance>0)o.material.color.copy(origin).multiplyScalar(.67+.26*glance);
 const contactStage=1-prop;
 let head=alignHead(pSide,compress),goal=.069*(1-cheek1)+.017-hot*.017+.041*shiftOne+.032*shiftTwo-.016*quiet;
 let adjust=0;
 if(contactStage>.041&&head.pt){
  adjust=C((goal-head.gap)*contactStage,-.126,.256);
  b.spine.position.add(worldOffset(b.spine,v(0,adjust*.70,0))); B.root.updateWorldMatrix(true,true);
  b.head.position.add(worldOffset(b.head,v(0,adjust*.30,0))); B.root.updateWorldMatrix(true,true);
 }
 const holdClear=.047*g(f,138,9);b.head.position.add(worldOffset(b.head,v(-.017*g(f,138,9),.061*g(f,138,9),holdClear))); B.root.updateWorldMatrix(true,true);
 const at=head.pt??j('head').add(v(0,.030,-.16));
 set.compress(at,pSide,compress*(1-.68*prop));
 const upper=upperBounds(), height=maxHead();
 const endZ=L(.088,-.704,lastLift)+.013*Math.sin(f*.06)*(1-lastLift);
 const billow=pulse(f,576,593,606,619);
 const quiltTop=.696+.247*s(lastLift,.03,.91)+.042*billow-.015*s(lastLift,.88,1);
 const sheet=set.cover(lastLift,endZ,quiltTop,B.root.position.x,f,upper);
 const r={f,shot:shot.id,gripL,gripR,flip,prop,adjust,upper:height,pillowN:null,pillowPen:0,floor:1,grips:[],cover:0,issues:[],header:j('head').toArray()};
 for(const side of ['L','R']){
  const sign=side==='L'?-1:1,grip=side==='L'?gripL:gripR,grab=handRise*(side==='L'?(1-.72*s(f,604,614)):(1-.19*s(f,607,618)));
  const wakeSupport=.72*pulse(f,29,47,59,89)+.51*pulse(f,238,252,274,299)+.32*pulse(f,317,330,348,370);
  hands[side].pose(poseDigits(grab>.01?fabric:lock,Math.max(.94*grip,.93*grab)));
  const holdU=side==='L'?L(.241,.207,s(f,599,613)):.688;
  const rested=sheet.hem(holdU).add(v(side==='L'?-.024:0,.003,.085));
  const support=v(sign*(.378+.064*wakeSupport+.026*shiftTwo)+B.root.position.x*.19,.686+.037*wakeSupport+(side==='L'?.159*shiftTwo:0),
     -.181-.129*wakeSupport+.097*quiet+.045*shiftTwo);
  const target=grab>.01?support.clone().lerp(rested,s(f,561,571)).lerp(sheet.hem(holdU).add(v(0,.006,-.003)),grab).lerp(support,side==='L'?.56*s(f,606,619):0):support;
  // Thumb closes on the seam while the pad follows its real moving pivot.
  const upperX=.199,upperZ=.211;
  const pix= side==='L'?A.localToWorld(v(-alt('gripWidth',.341),alt('gripH',.009),alt('gripZ',.001)-.011)):
     P.localToWorld(v(upperX,set.padded(upperX,upperZ,1,{amount:0,x:0,z:0})+.004,upperZ));
  const actual=target.clone().lerp(pix,grip);
  const pole=v(sign*(.544+.12*grab)+B.root.position.x*.26,.709+.086*prop+.032*grab,.112+.082*quiet);
  let p=pin(side,'middlePad',actual,pole,.998);
  const braceIdle=side==='L'?pulse(f,296,314,353,374):0;
  if(braceIdle>.00001){
   const planted=v(-.387+.16*B.root.position.x,.770+.080*shiftTwo,-.130+.017*shiftTwo);
   const wrist=j('handL').lerp(planted,braceIdle);
   reachWrist(B,'L',wrist,v(-.733,1.124,-.276),.027);
   b.handL.updateWorldMatrix(true,true);hands.L.mesh.updateMatrixWorld(true);
   p={actual:hands.L.get('middlePad').p,target:actual,error:hands.L.get('middlePad').p.distanceTo(actual)};
  }
  r.grips.push({side,grip,grab,error:p.error,target:actual.toArray(),pad:p.actual.toArray(),wrist:j('hand'+side).toArray(),elbow:j('elbow'+side).toArray()});
  if(check&&grip>.975&&p.error>.016)r.issues.push('Pillow pinch pad misses seam '+side+' '+p.error.toFixed(3));
  if(check&&grab>.975&&p.error>.020)r.issues.push('Blanket hem grip misses '+side+' '+p.error.toFixed(3));
 }
 sc.updateMatrixWorld(true);
 const face= j('head').add(v(-.018,.120,-.131));
 function portrait(morning){
  const blend=morning?.17*glance:.07*hot;
  cam.position.set(-.848+.055*blend,1.864+.026*blend,-.273+.036*blend);cam.lookAt(-.098,.954+blend*.020,-.601);cam.fov=42.9;
 }
 if(shot.id===1)portrait(false);
 if(shot.id===2){
  const a=s(f,73,208);
  cam.position.set(-1.225-.068*a,1.890-.047*a,-.374-.084*a);cam.lookAt(-.088,.838,-.523);cam.fov=47.8;
  if(f>=106&&f<170) {
   cam.position.set(-1.027,2.021,-1.037);cam.lookAt(-.067,.740,-.554);cam.fov=46.8;
  }
 }
 if(shot.id===3){
  const a=s(f,221,430);cam.position.set(-1.25+.131*a,1.97-.032*a,-.304-.070*a);cam.lookAt(-.056,.864,-.536);cam.fov=42.9;
 }
 if(shot.id===4){
  cam.position.set(-.46,1.735,.33);cam.lookAt(.392,1.535,-1.303);cam.fov=42.4;
 }
 if(shot.id===5){portrait(true);const exit=s(f,572,606),creep=s(f,477,541);cam.position.lerp(v(-1.077,1.946,-.249),exit*.87);cam.position.x+=.029*creep*(1-.8*exit);cam.fov-=2.20*creep*(1-.79*exit);cam.lookAt(L(-.098,-.117,exit),L(.950,.895,exit),L(-.602,-.531,exit)+.014*creep*(1-exit));}
 cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
 const dir={...shot.direction,focus:cast[0].name,exposure:1.02+.073*dawn};grade(f,dir);
 light.key.color.lerp(new T.Color('#ffdda7'),.77*dawn);light.key.intensity*=.92+.32*dawn;
 light.rim.color.lerp(new T.Color('#f2a36e'),.59*dawn);light.fill.color.lerp(new T.Color('#d8b6ac'),.25*dawn);
 film(f,dir,cam);
 light.look.focus=cam.position.distanceTo(shot.id===4?set.window.getWorldPosition(v()):shot.id===2? v(.038,.777,-.53):face);
 light.look.gradeMix*=1-.62*dawn;light.look.halation*=.35+.14*dawn;light.look.air=.009;
 sc.background.copy(blueSky).lerp(warmSky,dawn);
 set.sky(dawn);
 beam.at.value=L(-1.12,alt('dawnStripe',-.916),beamTravel);
 beam.gain.value=.92*s(f,480,500);
 if(!check)return r;
 r.issues.push(...bodyIssues,...inspectHands(B),...inspectMouth(B),...inspectNeckline(B));
 r.issues.push(...inspectBlocking({humans:cast,blockers:solids,tolerance:.016}));
 if(f%4===0)r.issues.push(...inspectMeshSet(cast,solids,.008));
 r.issues.push(...mover(cast,solids,f,shot.id,30));
 const q=alignHead(pSide,compress*(1-.68*prop));r.pillowN=q.gap;
 const INV=set.P.matrixWorld.clone().invert();const p=v();
 let pillowPen=Infinity;for(const {o,r:indices} of headSample){
  const a=INV.clone().multiply(o.matrixWorld);
  for(let i=0;i<indices.length;i++){
   o.getVertexPosition(indices[i],p).applyMatrix4(a);
   const off=(Math.abs(p.x/set.PW)**4.55+Math.abs(p.z/set.PD)**4.55)**(1/4.55);
   if(off>.98)continue;
   const low=set.padded(p.x,p.z,-1,{amount:0,x:0,z:0}),hi=set.padded(p.x,p.z,1,{amount:0,x:0,z:0});
   if(p.y<hi&&p.y>low) pillowPen=Math.min(pillowPen,-Math.min(hi-p.y,p.y-low));
  }
 }
 r.pillowPen=Number.isFinite(pillowPen)?pillowPen:0;
 for(const side of ['L','R'])for(const pt of hands[side].surface()){
  r.floor=Math.min(r.floor,pt.y-set.mattressY);
 }
 if(r.floor<-.015)r.issues.push('Wrist or fingers penetrate mattress '+r.floor.toFixed(3));
 if(prop>.94&&flip>.11&&flip<.87&&r.pillowPen<-.030)r.issues.push('Head passes through the moving pillow '+r.pillowPen.toFixed(3));
 if(f>22&&f<74&&r.pillowN>.071)r.issues.push('Initial cheek does not settle '+r.pillowN.toFixed(3));
 if(lastLift>.25){
  for(let i=13;i<43;i+=2)for(let j=2;j<17;j+=2){
   const q=sheet.sheet(i/54,j/65);r.cover=Math.max(r.cover,upper(q.z,q.x)-q.y);
  }
  if(r.cover>.053)r.issues.push('Bed cover passes through head '+r.cover.toFixed(3));
 }
 if(last&&f===last.f+1){
   for(let i=0;i<r.grips.length;i++)if(v(...r.grips[i].pad).distanceTo(v(...last.grips[i].pad))>.219)r.issues.push('Pad jump');
 }
 last=r;
 return r;
}
window.inspectFrame=(f)=>stage(f,true).issues;
window.pillowDetail=(f)=>stage(f,true);
window.samplePlants=()=>[]; // stationary on the mattress; do not fabricate footstep Foley
window.renderFrame=(f,override)=>{stage(f);post.render(sc,cam,override?{...light.look,...override}:light.look);};
window.ready=true;



