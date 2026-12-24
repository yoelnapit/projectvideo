
import * as T from './lib/three.module.js';
import {loadActor} from './glb-actor.js';
import {raniDriver,reachWrist,palmNormal,inspectHands,standingPose,blinkAt} from './rani-motion.js';
import {storybookLight} from './anime-look.js';
import {paintedVista,makeGhibliSkyTex} from './ghibli-env.js';
import {createFinish} from './finish.js';
import {createContactShadows} from './contact-shadow.js';
import {inspectBlocking,inspectMeshSet,motionAudit} from './stage-clearance.js';
import {dressCast,inspectNeckline} from './cast-design.js';
import {validatePerformance} from './gesture.js';
import {directShots,inspectShot} from './direction.js';
import {furnish} from './spoon-set.mjs';
import {bowlAndSoup} from './soup.mjs';
import {makeCounterAct} from './counter-v4.mjs';
import {makeLever} from './lever-v3.mjs';

const TL=await(await fetch('timeline.json')).json(), W=+(new URLSearchParams(location.search).get('w')||1080),H=Math.round(W*16/9);
const E=TL.sourceEvents||TL.events,v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),q=()=>new T.Quaternion();
const ss=(f,a,b)=>T.MathUtils.smootherstep(f,a,b),l=T.MathUtils.lerp, pi=Math.PI,gs=(f,x,c)=>Math.exp(-(((f-x)/c)**2));
const S=new T.Scene(),R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(W,H,false);document.body.appendChild(R.domElement);
const C=new T.PerspectiveCamera(43,W/H,.016,20),post=createFinish(R,W,H);
const L=storybookLight(S,R,{mood:'golden',span:2.56,mapSize:1536});
L.key.position.set(-2.57,3.67,2.52);L.key.target.position.set(.15,.72,.26);L.key.color.set('#ffe8c7');L.key.intensity=2.01;
L.key.shadow.bias=-.00014;L.key.shadow.normalBias=.010;
L.fill.color.set('#e4eeef');L.fill.groundColor.set('#83634e');L.fill.intensity=1.05;
L.rim.color.set('#ffe6bd');L.rim.intensity=.39;L.bounce.intensity=.28;L.look.inkStrength=.125;L.look.creaseStrength=.13;L.look.cinf=.66;L.look.film=.20;L.look.vig=.14;
S.background=new T.Color('#cbb695');
let seed=42637;
const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function textu(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;}
function nTex(bg,linear=false){return textu(192,144,(k,w,h)=>{
  k.fillStyle=bg;k.fillRect(0,0,w,h);
  for(let i=0;i<3000;i++){k.fillStyle=i%3?'rgba(76,49,28,.075)':'rgba(255,241,217,.115)';k.fillRect(rnd()*w,rnd()*h,linear?1+rnd()*37:1+rnd()*6,.4+rnd()*.95);}
  if(linear)for(let i=0;i<12;i++){const y=rnd()*h;k.strokeStyle='rgba(92,61,49,.11)';k.beginPath();k.moveTo(-11,y);k.bezierCurveTo(66,y+7,114,y-4,203,y);k.lineWidth=.58;k.stroke();}
});}
const mat=(c,r=.84,o={})=>new T.MeshStandardMaterial({color:c,roughness:r,...o});
const group=(x,y,z,p=S)=>{const g=new T.Group();g.position.set(x,y,z);p.add(g);return g;};
const mesh=(g,m,x,y,z,p=S,cast=true)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=cast;o.receiveShadow=true;p.add(o);return o;};
function rounded(w,h,d,rad){
 const g=new T.BoxGeometry(w,h,d,4,4,4),p=g.attributes.position,n=g.attributes.normal,e=[w/2,h/2,d/2],r=Math.min(rad,...e.map(x=>x*.97)),inr=e.map(x=>x-r);
 for(let i=0;i<p.count;i++){const a=[p.getX(i),p.getY(i),p.getZ(i)],b=a.map((t,j)=>Math.max(-inr[j],Math.min(inr[j],t))),u=v(...a).sub(v(...b)).normalize();p.setXYZ(i,b[0]+r*u.x,b[1]+r*u.y,b[2]+r*u.z);n.setXYZ(i,u.x,u.y,u.z);}
 return g;
}
const box=(w,h,d,m,x,y,z,p=S,k=.006)=>mesh(k?rounded(w,h,d,k):new T.BoxGeometry(w,h,d),m,x,y,z,p);
const sp=(r,m,x,y,z,p=S)=>mesh(new T.SphereGeometry(r,16,11),m,x,y,z,p);
const cy=(t,b,h,m,x,y,z,p=S,k=24)=>mesh(new T.CylinderGeometry(t,b,h,k),m,x,y,z,p);
const tube=(a,r,m,p=S)=>mesh(new T.TubeGeometry(new T.CatmullRomCurve3(a.map(x=>Array.isArray(x)?v(...x):x)),Math.max(16,a.length*3),r,7,false),m,0,0,0,p);
function rod(a,b,r,m,p=S){const d=b.clone().sub(a),o=cy(r,r,d.length(),m,...a.clone().lerp(b,.5).toArray(),p,10);o.quaternion.setFromUnitVectors(v(0,1,0),d.normalize());return o;}
const solids=[];
function record(o,k){o.geometry.computeBoundingBox();const b=o.geometry.boundingBox;solids.push({node:o,min:b.min.toArray(),max:b.max.toArray(),name:k});}
const HLP={v,mat,group,mesh,box,sp,cy,tube,rod,textu,nTex,S,rnd,record};
const set=furnish(T,HLP),meal=bowlAndSoup(T,HLP),bowl=meal.body;

const leverV3=makeLever(T,{v,ss,set,fps:TL.fps});
const act=makeCounterAct(T,{v,ss,set,lever:leverV3});
const view=paintedVista({mood:'golden',seed:222,width:8.53,height:3.05});view.position.set(-.35,.76,-4.20);S.add(view);
mesh(new T.PlaneGeometry(11,5),new T.MeshBasicMaterial({map:makeGhibliSkyTex('golden')}),.11,2.14,-4.62,S,false);
const steamTex=textu(98,142,(d,w,h)=>{
 for(let i=0;i<6;i++){
 const x=w*.40+Math.sin(i*.96)*15,y=h*(.16+i*.137),r=13+i*2.5;
 const gr=d.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(252,246,228,.25)');gr.addColorStop(.48,'rgba(247,242,229,.09)');gr.addColorStop(1,'rgba(245,239,218,0)');d.fillStyle=gr;d.fillRect(x-r,y-r,r*2,r*2);
 }});
const steams=[];
for(let i=0;i<4;i++){const sp=new T.Sprite(new T.SpriteMaterial({map:steamTex,rotation:.12,opacity:.15,transparent:true,depthWrite:false,toneMapped:false}));S.add(sp);steams.push(sp);}
const B=await loadActor(S,'./Bento-V7.glb'), bones=B.bones,cast=[{actor:B,name:'Bento-0'}];
validatePerformance(TL,cast.map(p=>p.name));dressCast(cast,{original:true});L.finish(B.root,{bands:5});
const drive=raniDriver(B), j=k=>bones[k].getWorldPosition(v());
const bh=s=>bones['hand'+s], boneLocal=(n,d)=>bones[n].localToWorld(v(...d));
const cut=(f,a,b)=>ss(f,a,b);
const skin=B.meshes.find(m=>m.material?.name==='SoftPeach'||m.material?.name==='SoftPeach coat');
if(!skin)throw Error('Missing intended skin mesh for physical hand audit');
const marker={};
for(const side of ['L','R']){
 const w=bh(side),n=w.getWorldPosition(v()),long=w.position.clone().normalize(),thumb=v(0,0,1).addScaledVector(long,-long.z).normalize();
 const norm=long.clone().cross(thumb).multiplyScalar(side==='R'?1:-1);
 const candidates=[[Infinity,-1],[Infinity,-1],[Infinity,-1],[Infinity,-1],[Infinity,-1],[Infinity,-1]];
 const locations=[[.049,.043,.012],[.082,.016,.006],[.087,.001,.008],[.080,-.013,.008],[.072,-.022,.008],[.039,-.004,.011]];
 const A=skin.geometry.attributes.position; const subset=[];
 for(let i=0;i<A.count;i++){
  const d=v().fromBufferAttribute(A,i).sub(n),a=d.dot(long),b=d.dot(thumb),c=d.dot(norm);
  if(a<.017||a>.133||Math.abs(b)>.070||Math.abs(c)>.050)continue;
  if(i%7===0)subset.push(i);
  locations.forEach(([Y,X,Z],k)=>{const value=(Y-a)**2+(X-b)**2+(Z-c)**2;if(value<candidates[k][0])candidates[k]=[value,i];});
 }
 if(candidates.some(x=>x[1]<0))throw Error('Cannot find native hand markers');
 marker[side]={ix:candidates.map(x=>x[1]),subset};
}
const mark=(s,i)=>skin.localToWorld(skin.getVertexPosition(marker[s].ix[i],v()));
const palm=s=>mark(s,5);
const gripMid=s=>mark(s,0).lerp(mark(s,1),.52);
const shoes=createContactShadows(2,{width:.260,depth:.322,opacity:.42,spreadHeight:.115});
for(const sh of shoes)S.add(sh.mesh);
function actorPose(f,picture=f){
 const tablePhase=true;
 const after=f>=E.returnTable;
 const breath=.009*Math.sin(f*.049)+.005*Math.sin(f*.09+.6);
 const seek=cut(f,13,51),decision=cut(f,52,72);
 const searching=cut(f,87,106),stop=cut(f,136,160),notices=cut(f,231,260),reject=cut(f,300,379);
 const readFin=cut(f,420,449), gripping=cut(f,449,467), pickup=cut(f,469,503), sip=cut(f,511,543);
 const amazed=cut(f,567,588), relieve=cut(f,616,650);
 const tAngles=tablePhase?{tilt:after?.107+.16*gripping-.173*pickup-.025*sip+.032*amazed:.114+.036*seek-.067*decision,
     yaw:after?-.040-.087*relieve:.08-.43*seek+.42*decision,
     pitch:after?.225+.12*readFin-.15*pickup-.18*sip+.12*amazed-.084*relieve:.20+.12*seek-.24*decision,
     gaze:after?[.05+.32*relieve,-.22-.21*readFin+.24*pickup+.24*relieve]:[.13-.35*seek,-.19-.24*seek+.25*decision],
     roll:after?-.02+.037*amazed-.02*relieve:.015+.036*seek-.068*decision,
     twist:after?.012-.025*gripping+.042*amazed:.092*seek-.068*decision,
     drop:.277+.007*gripping-.006*pickup,
     smile:after?0:.075,
     emotion:after?(sip>.5?'tired':'neutral'):'curious'}:
    {tilt:.135+.172*searching-.097*stop+.048*notices-.084*reject,
     yaw:.08-.12*searching-.71*notices+.077*reject,
     pitch:.118+.237*stop-.124*notices+.036*reject,
     roll:.028-.079*notices+.067*reject,
     gaze:[-.035-.45*notices,-.24-.29*stop+.22*notices],
     twist:.02+.04*searching-.19*notices+.041*reject,
     drop:.015+.021*searching-.008*stop+.011*notices-.013*reject,smile:0,
     emotion:reject>.7?'tired':notices>.52?'concerned':'focused'};
 const feet=tablePhase?{L:{z:.260,lift:0,out:.010},R:{z:.238,lift:0,out:.022}}:
     {L:{z:.043,lift:0,out:.017},R:{z:-.018,lift:0,out:.023}};
 const float=after?.012*gs(f,464,35)-.016*gs(f,528,22):.015*decision;
 const blink=Math.max(.65*blinkAt(f/TL.fps),[44,71,128,187,224,274,309,383,440,551,595,633,651].reduce((x,y)=>Math.max(x,gs(f,y,y===551?7.5:2.6)),0));
 if(tablePhase){B.root.position.set(set.tx,.0,.109);B.root.rotation.y=0;}
 else if(f>=E.sinkInsert){B.root.position.set(.626,0,-.029);B.root.rotation.y=2.802;} else{B.root.position.set(.025,.0,.130);B.root.rotation.y=pi-.027;}
 const arms=tablePhase?{
 L:{swing:.165+.110*seek,bend:.43+.07*seek,raise:.05,turn:-.2,gesture:'rest'},
 R:{swing:.17+.085*seek,bend:.48+.09*seek,raise:.046,turn:-.13,gesture:'rest'}
 }:{L:{swing:.07,bend:.25+.05*notices,raise:.055,turn:.01,gesture:'rest'},
    R:{swing:.064+.23*searching,bend:.295+.12*searching,raise:.054,turn:.055,gesture:'rest'}};
 const getHand=(s)=>contactControls[f>=E.returnTable?'bowl':'drawer'][s];
 const blend=after?cut(f,434,E.graspBowl):tablePhase?0:cut(f,76,E.openStart-2)*(1-cut(f,E.releaseDrawer,E.releaseDrawer+16));
 for(const s of ['L','R']){
  if(!after&&s==='R')continue;
  const c=getHand(s);
  if(!c||blend<.003)continue;
  const curl=after?cut(f,440,E.graspBowl):cut(f,80,E.openStart);
  arms[s]={...arms[s],turn:l(arms[s].turn,c.turn,blend),pitch:l(0,c.pitch,blend),wave:l(0,c.wave,blend),
    gesture:after?'cup':'fist',weight:curl,fingers:c.curls.map(x=>l(.14,x,curl))};
 }
 const stage={
    frame:f,feet,travel:tablePhase?-.109+.012*gripping-.012*pickup:.019-.051*searching+.022*stop,
    shift:tablePhase?.010*decision+float:-.028*searching+.055*notices-.035*reject,
    pelvisYaw:tablePhase?.017*decision-.026*pickup:-.038*notices,
    pelvisRoll:tablePhase?.009*seek-.014*gripping:-.039*searching+.040*stop,
    ...tAngles,tilt:tAngles.tilt+breath,pitch:tAngles.pitch+breath*.62,blink,arms
 };
 if(picture<350){
   act.pose(picture,stage);
   // An unbroken shot needs a real handoff, not a concealed reset between
   // looking at the plates and bringing the arms in to take the bowl.
   if(picture>310){
     const k=cut(picture,310,350), dst=actorPose(E.returnTable,350).stage;
     for(const d of ['shift','travel','drop','tilt','twist','pelvisYaw','pelvisRoll','yaw','pitch','roll','blink','smile'])stage[d]=l(stage[d],dst[d],k);
     stage.gaze=stage.gaze.map((a,i)=>l(a,dst.gaze[i],k));
     for(const side of ['L','R']){
       for(const a of ['z','lift','out'])stage.feet[side][a]=l(stage.feet[side][a]??0,dst.feet[side][a]??0,k);
       for(const a of ['swing','bend','raise','turn','pitch','wave'])stage.arms[side][a]=l(stage.arms[side][a]??0,dst.arms[side][a]??0,k);
       if(k>.60){const ad=stage.arms[side];ad.gesture='rest';ad.weight=0;ad.fingers=undefined;}
     }
   }
 }

 if(after){
   const inspect=cut(f,419,451), lift=cut(f,473,535), end=cut(f,588,628);
   stage.pitch=.100+.19*inspect-.187*lift-.026*end+.007*Math.sin(f*.058);
   stage.yaw=-.035-.054*lift+.167*end;stage.roll=.007-.015*inspect+.020*end;
   stage.gaze=[.114-.135*lift+.18*end,-.238-.075*inspect+.270*lift+.097*end];
   stage.blink=Math.max(.84*gs(f,436,2.4),.78*gs(f,483,2.2),.83*gs(f,606,2.6),.70*gs(f,644,2.4));
   // Keep the approved original eye shape through the last beat; follow the bowl
   // with a quiet eye lead and then settle the head instead of driving a wink.
   if(f>=594){
     stage.blink=0;
     stage.gaze[0]+=.069*cut(f,618,638)-.091*cut(f,641,659);
     stage.yaw+=.041*cut(f,625,653);
   }
   stage.blink=Math.min(stage.blink,.085);stage.emotion='neutral';stage.smile=.067*end;
 }
 return {stage,blend,tablePhase,after,pickup,sip,direction:tablePhase?'table':f>=E.sinkInsert?'sink':'drawer'};
}
const contactControls={"drawer":{"L":{"turn":1.26,"pitch":0.028435678523033872,"wave":0.49980613376712435,"curls":[0.6,0.62,0.62,0.68,0.71]}},"bowl":{"R":{"turn":0.6022070981373545,"pitch":0.24884190663993355,"wave":0.1545757492639591,"curls":[0.8928152542805299,0.43386955267433075,0.8238244243627414,0.9185394308717919,0.39404401547070594],"x":0.15722352509580553,"y":0.06299783241445199,"z":0.019},"L":{"turn":0.5067077661787628,"pitch":0.23233494767611843,"wave":0.4097118455876595,"curls":[0.31970461765080693,0.13325722881257537,0.5636674991691487,0.7045483513662589,0.6808846977293493],"x":0.15698232333555823,"y":0.054480932844150814,"z":-0.01878390829805283}}};
// Palm centers lie outside the body of the bowl. Fingers must curl around the taper, not intersect it.
function bowlAnchor(side){const s=side==='L'?-1:1;const o=contactControls.bowl[side]; return bowl.localToWorld(v((o.x||.125)*s,o.y??.046,o.z??-.033));}
const serving=v(set.tx-.013,set.topY,.548);
const lipOffset=[0,.127,.132]; const lipMesh=B.meshes.find(m=>m.material?.name==='WarmLip'); const mouthLine=B.meshes.find(m=>m.material?.name==='MouthLine');
const bodyB=TL.shots.map((p,i)=>({...p,id:p.id||i+1,from:p.start,to:p.end,required:[],camera:()=>{}}));
directShots(bodyB,TL.frames);
const contactGraph=[];
const fitted={...cast[0],radii:{head:.143,body:.107,upperL:.035,upperR:.035,forearmL:.029,forearmR:.029,palmL:.024,palmR:.024,thighL:.042,thighR:.042,shinL:.037,shinR:.037,shoeL:.030,shoeR:.030}};
const sweep=motionAudit();
function applyProps(f,m,picture=f){
 const opened=0; const plate=leverV3.prop(picture);
 set.drawer.position.z=-.432+.273*opened*(1-cut(f,E.sinkInsert-1,E.sinkInsert));
 set.drawer.updateMatrixWorld(true);
 const guess=boneLocal('head',lipOffset); const lipPts=[lipMesh,mouthLine].filter(Boolean).map(o=>{const a=o.geometry.attributes.position,k=[];for(let i=0;i<a.count;i+=2)k.push(bones.head.worldToLocal(o.localToWorld(o.getVertexPosition(i,v()))));const mean=k.reduce((m,p)=>m+p.x,0)/k.length;const considered=k.filter(q=>Math.abs(q.x-mean)<.014); return considered.reduce((p,q)=>p.add(q),v()).multiplyScalar(1/Math.max(1,considered.length));}); const trueLip=lipPts.length===2?bones.head.localToWorld(lipPts[0].lerp(lipPts[1],.50)):guess;const reach=trueLip;
 const approach=cut(f,E.liftStart,E.sipTouch);
 const seal=cut(f,E.sipTouch-8,E.sipTouch+8)*(1-cut(f,E.releaseLip,E.releaseLip+11));
 const drink=cut(f,E.sipTouch+2,E.releaseLip);
 const lowered=cut(f,E.releaseLip,E.lowerEnd);
 const tilt=-.085*approach-.197*seal+.053*lowered;
 bowl.rotation.set(tilt, -.044*approach+.032*lowered, .007*Math.sin(f*.039)*approach,'YXZ');
 const rim=v(0,.085,-.116);
 const completed=reach.clone().sub(rim.clone().applyQuaternion(bowl.quaternion)).add(v(0,-.0009,.0046));
 const p=serving.clone().lerp(completed,approach);
 p.z-=.037*Math.sin(pi*approach);
 p.y+=.020*Math.sin(pi*approach);
 p.y-=.112*lowered;p.z+=.086*lowered;
 if(f<E.liftStart)p.copy(serving);
 bowl.position.copy(p);
 bowl.updateMatrixWorld(true);
 const soup=meal.level(f,tilt,drink);
 for(let i=0;i<steams.length;i++){
   const u=(f/87+i*.253)%1,o=steams[i],g=Math.sin(Math.PI*u)**1.1;
   o.visible=!(!m.tablePhase||m.sip>.98&&f<E.lowerEnd);
   o.position.set(p.x+.021*Math.sin(f*.044+i*1.6)+i*.011-.017,p.y+.115+.104*u,p.z+.015*Math.sin(f*.034+i));
   o.scale.set(.051+.021*u,.096+.055*u,1);o.material.opacity=.130*g*(1-.25*drink);o.material.rotation=.24*Math.sin(f*.025+i*3.8);
 }
 return {reach,guess,plate,lipEdge:bowl.localToWorld(rim.clone()),opened,soup,bowlPos:p,tilt};
}
function shaftContact(side){
 const center=v(0,.001,.032), h=[.0085,.003,.0695];
 const axis=(pt)=>[pt.x-center.x,pt.y-center.y,pt.z-center.z];
 const signed=(pt)=>{
  const a=axis(pt).map((x,i)=>Math.abs(x)-h[i]);
  return Math.hypot(...a.map(v=>Math.max(0,v)))+Math.min(0,Math.max(...a));
 };
 const digit=marker[side].ix.slice(0,2).map((_,i)=>set.dirty.worldToLocal(mark(side,i)));
 let nearest=[Infinity,Infinity],any=Infinity,depth=0;
 for(const ix of marker[side].subset){
   const k=set.dirty.worldToLocal(skin.localToWorld(skin.getVertexPosition(ix,v())));
   if(k.z<-.049||k.z>.115||Math.abs(k.x)>.079||Math.abs(k.y)>.10)continue;
   const distance=signed(k); any=Math.min(any,Math.abs(distance));depth=Math.max(depth,-distance);
   digit.forEach((u,i)=>{if(k.distanceTo(u)<.017)nearest[i]=Math.min(nearest[i],Math.abs(distance));});
 }
 const lanes=digit.map(d=>axis(d));
 const normals=lanes.map(k=>v(k[0],k[1]-0*k[2],0).normalize());
 return {nearest:nearest.map((d,i)=>Number.isFinite(d)?d:Math.abs(signed(digit[i]))),marks:digit.map(p=>p.toArray()),bracket:normals[0].dot(normals[1]),depth,any:Number.isFinite(any)?any:null};
}
function choiceHand(f,plans){
 const out={},issues=[];
 for(const [s,c] of Object.entries(plans)){
  if(!c)continue;
  const origin=gripMid(s).clone(),p=origin.clone().lerp(c.point,c.mix).add(v(0,c.arch*Math.sin(pi*c.mix),0));
  for(let i=0;i<4;i++){
    const aim=j('hand'+s).add(p.clone().sub(gripMid(s)).multiplyScalar(i===0?.96:1.01));
    const a=reachWrist(B,s,aim,c.pole,.026);
    if(i===3)issues.push(...a);
  }
  B.root.updateMatrixWorld(true);
  const marks=marker[s].ix.slice(0,5).map((_,i)=>mark(s,i));
  let nearest=Infinity,past=0;
  if(c.phase==='dirty-spoon'){
   for(const idx of marker[s].subset){
    const value=skin.localToWorld(skin.getVertexPosition(idx,v())),p=set.dirty.worldToLocal(value);
    if(p.z>.146||p.z<-.115||Math.abs(p.x)>.056||p.y>.12||p.y<-.025)continue;
    const shaft=p.z>-.038&&p.z<.101;
    if(shaft&&Math.abs(p.x)<.009&&p.y>-.002&&p.y<.007)past++;
    const oval=(p.x/.028)**2+((p.z+.069)/.040)**2;
    if(oval<.98&&p.y>.001&&p.y<.012)past++;
    const sr=shaft?Math.hypot(Math.max(0,Math.abs(p.x)-.008),Math.max(0,Math.abs(p.y-.003)-.004)):Infinity;
    const sp=Math.hypot(Math.max(0,Math.sqrt(oval)-1)*.030, Math.abs(p.y-.008));
    nearest=Math.min(nearest,sr,sp);
   }
   if(past>0)issues.push('Reaching hand crosses the dirty spoon solid');
   if(c.check&&nearest>.081)issues.push('Dirty spoon near reach has excessive gap');
  }
  const shaft=c.phase==='pull-spoon'?shaftContact(s):null; if(shaft?.depth>.0036)issues.push('Pinch penetrates spoon handle');if(shaft&&c.check&&(shaft.nearest.some(d=>d>.014)||shaft.bracket>.39))issues.push('Pinch pads fail to oppose and hold the spoon');out[s]={shaft,phase:c.phase,mix:c.mix,point:p.toArray(),target:c.point.toArray(),actual:gripMid(s).toArray(),gap:gripMid(s).distanceTo(p),nearest:Number.isFinite(nearest)?nearest:null,past,marks:marks.map(v=>v.toArray())};
 }
 return {out,issues};
}
function hands(f,m,bp,picture=f,pick=m.blend){
 const pending=act.hand(picture);if(pending)return choiceHand(picture,pending);
 const out={},issues=[];
 if(pick<.003)return {out,issues};
 for(const s of (m.after?['L','R']:['L'])){
  const sign=(s==='L'?-1:1);
  const goal=m.after?bowlAnchor(s):set.drawer.localToWorld(set.handle.clone().add(v(.007,.003,.004)));
  const contact=m.after?palm:gripMid;
  const posed=contact(s).clone();
  const arch=(m.after?.143:.013)*Math.sin(pi*pick)+(m.after?.077*cut(picture,369,378)*(1-cut(picture,384,407)):0);
  const target=posed.lerp(goal,pick).add(v(0,arch,0));
  const elbowPole=m.after?v(set.tx+sign*.37,.680+bp.bowlPos.y*.118,.245):
     v(.385,.576,.268);
  const baseW=j('hand'+s);
  for(let i=0;i<4;i++){
    const w=j('hand'+s).add(target.clone().sub(contact(s)).multiplyScalar(i?1.04:.99));
    const unresolved=reachWrist(B,s,w,elbowPole,.029);
    if(i===3)issues.push(...unresolved);
  }
  B.root.updateMatrixWorld(true);
  const norm=palmNormal(B,s);
  const interior=m.after?bowl.localToWorld(v(0,.051,-.016)).sub(goal).normalize():v(0,-.11,-.99).normalize();
  out[s]={gap:contact(s).distanceTo(goal),palm:norm.dot(interior),position:contact(s).toArray(),goal:goal.toArray(),wrist:j('hand'+s).toArray(),digits:marker[s].ix.slice(0,5).map((_,i)=>mark(s,i).toArray()),digitsLocal:marker[s].ix.slice(0,5).map((_,i)=>bowl.worldToLocal(mark(s,i)).toArray()),trueLocal:norm.clone().applyQuaternion(bowl.quaternion.clone().invert()).toArray(),trueNormals:norm.toArray(),wristTravel:j('hand'+s).distanceTo(baseW)};
 }
 return {out,issues};
}
function cam(f,b){
 const look=cut(f,56,151),choose=cut(f,278,372),drink=cut(f,414,535),end=cut(f,542,599);
 const breath=Math.sin(f*.027)*.0064,emptyHold=1-cut(f,45,111);
 const p=v(-1.790+.065*look+.184*drink+.025*end+.044*emptyHold,1.362-.037*look+.039*drink+.014*end,2.001-.050*look-.113*drink-.031*end);
 const at=v(set.tx-.225-.024*look+.009*choose+.030*drink+.048*emptyHold,.991-.020*look+.029*drink+.020*end,.455+.007*look+.012*drink);
 p.x+=breath+ .014*(f/599); p.y+=.0027*Math.sin(f*.044);
 C.position.copy(p);C.lookAt(at);C.fov=43.45+2.25*drink;C.updateProjectionMatrix();C.updateMatrixWorld(true);L.look.focus=C.position.distanceTo(at);
 return 'one-counter';
}
const knownShots=TL.shots;
function pIn3(p,node){const q=node.worldToLocal(v(...p));return q;}
function statsVerts(side){
 let depth=0,count=0;
 for(const index of marker[side].subset){
  const world=skin.localToWorld(skin.getVertexPosition(index,v()));
  const p=bowl.worldToLocal(world),r=Math.hypot(p.x,p.z);
  if(p.y<.024||p.y>.083||Math.abs(p.x)<.07)continue;
  const a=meal.innerRadius(p.y);
  if(a-r>0.0018){count++;depth=Math.max(depth,a-r);}
 }
 return {depth,count};
}
const skinFace=B.meshes.find(m=>m.material?.name==='FacePeach');
function cheekClearance(bp){
 if(!skinFace)return {depth:0,count:0};
 const a=skinFace.geometry.attributes.position;
 const lip=bp.reach;
 const outer=[[.013,.059],[.017,.068],[.025,.081],[.039,.095],[.057,.108],[.076,.118],[.082,.120],[.086,.119],[.087,.116]];
 const radius=(Y)=>{for(let j=1;j<outer.length;j++){const lo=outer[j-1],hi=outer[j];if(Y<=hi[0])return l(lo[1],hi[1],(Y-lo[0])/(hi[0]-lo[0]));}return .12;};
 let max=0,n=0,nearestLip=Infinity;for(const m of [lipMesh,mouthLine].filter(Boolean)){const p=m.geometry.attributes.position;for(let i=0;i<p.count;i+=2){const w=m.localToWorld(m.getVertexPosition(i,v())); if(w.distanceToSquared(lip)>.035*.035)continue;const q=bowl.worldToLocal(w);if(q.z<-.07)nearestLip=Math.min(nearestLip,Math.hypot(q.y-.0848,Math.hypot(q.x,q.z)-.1185));}}
 for(let i=0;i<a.count;i+=13){
   const w=skinFace.localToWorld(skinFace.getVertexPosition(i,v()));
   if(w.distanceToSquared(lip)>.024*.024&&w.distanceToSquared(lip)<.112*.112){
    const p=bowl.worldToLocal(w),rt=Math.hypot(p.x,p.z);
    if(p.y>.014&&p.y<.087){const D=radius(p.y)-rt;if(D>.002){max=Math.max(max,D);n++;}}
   }
 }
 return {depth:max,count:n,rimSurfaceGap:Number.isFinite(nearestLip)?nearestLip:null};
}
function stage(f,check=false,msh=false,opt=null){
 const pictureFrame=f;if(f>=350)f=419+(f-350)*(240/249);
 const m=actorPose(f,pictureFrame);
 if(opt)Object.assign(m.stage.arms[opt.s],opt.arm);
 const issues=drive(m.stage);S.updateMatrixWorld(true);
 const bp=applyProps(f,m,pictureFrame),hd=hands(f,m,bp,pictureFrame);issues.push(...hd.issues);
 S.updateMatrixWorld(true);
 const shot=cam(pictureFrame,bp);
 const read={spoon:set.dirty.localToWorld(v(0,.007,.072)).project(C).toArray(),
     scoop:set.dirty.localToWorld(v(0,.008,-.070)).project(C).toArray(),
     stack:set.plates[0].localToWorld(v(0,.034,.03)).project(C).toArray(),
     face:boneLocal('head',[0,.198,.122]).project(C).toArray(),
     hand:gripMid('L').project(C).toArray(), soup:bowl.localToWorld(v(0,.064,0)).project(C).toArray()};
 for(const [i,s] of ['L','R'].entries()){
   const x=j('foot'+s);
   shoes[i].place([x.x,.001,x.z+.040*(m.tablePhase?1:-1)],0);
 }
 const lipGap=bp.reach.distanceTo(bp.lipEdge);const cheeks=f>=E.sipTouch-7&&f<=E.releaseLip+5?cheekClearance(bp):null;
 const auditHands={}; if(m.after&&m.blend>.99){for(const s of ['L','R'])auditHands[s]=statsVerts(s);}
 if(check){
    issues.push(...inspectHands(B),...inspectNeckline(B),...inspectBlocking({humans:[fitted],blockers:solids}),...sweep([fitted],solids,pictureFrame,shot,TL.fps));
    if(msh)issues.push(...inspectMeshSet(cast,solids,.010));
    if(['spoon','scoop','face','stack','soup'].some(k=>!read[k]||Math.abs(read[k][0])>.963||Math.abs(read[k][1])>.957))issues.push('Keep all story anchors in the same frame');
    if(pictureFrame>=144&&pictureFrame<=265&&(!read.hand||Math.abs(read.hand[0])>.974||Math.abs(read.hand[1])>.959))issues.push('Keep the pinch and catch hand visible');
    if(pictureFrame>=155&&pictureFrame<=260&&(!(bp.plate.press>-.005)||bp.plate.press>.0028))issues.push('Scoop loses its wedged plate contact');
    if(f>=E.graspBowl&&m.after){
     for(const s of ['L','R']){
      if(!hd.out[s]||hd.out[s].gap>.021)issues.push('Bowl hand lost physical contact '+s);
      if(hd.out[s]?.palm<.15)issues.push('Palm turned away from bowl '+s);
      if(auditHands[s]?.depth>.014)issues.push('Bowl hand penetrates vessel '+s);
     }
    }
    if(cheeks?.depth>.0038)issues.push('Bowl intersects face away from lip');
    if(f>=E.sipTouch&&f<=E.releaseLip&&(lipGap>.014||!cheeks||cheeks.rimSurfaceGap===null||cheeks.rimSurfaceGap>.009))issues.push('Bowl rim misses lips');
    if(f>=E.liftStart&&bp.bowlPos.z>.414&&bp.bowlPos.y<set.topY-.001)issues.push('Bowl passes through tabletop');
 }
 return {issues,world:{f,pictureFrame,shot,read,plate:bp.plate,headControls:{pitch:m.stage.pitch,yaw:m.stage.yaw,roll:m.stage.roll,blink:m.stage.blink,face:m.stage.emotion},hands:hd.out,palms:auditHands,hips:j('hips').toArray(),head:j('head').toArray(),mouth:bp.reach.toArray(),guess:bp.guess.toArray(),rim:bp.lipEdge.toArray(),lipGap,cheeks,bowl:bp.bowlPos.toArray(),soup:bp.soup,tilt:bp.tilt,
    shoulders:['L','R'].map(s=>j('arm'+s).toArray()),ankles:['L','R'].map(s=>j('foot'+s).toArray()),open:bp.opened,mat:skin.material.name}};
}
window.inspectFrame=f=>stage(f,true,true).issues;
window.metrics=(f,msh=false)=>stage(f,true,msh);
window.contactsForQA=f=>{const st=stage(f);return st.world;}; window.renderFrame=f=>{stage(f);post.render(S,C,L.look);};
window.renderSide=f=>{const s=stage(f);const p=v(...s.world.mouth);
 if(f<400){C.position.set(1.39,1.29,-.30);C.lookAt(v(.18,.755,-.114));}
 else{C.position.set(.428,p.y+.03,p.z+.045);C.lookAt(v(set.tx,.93,p.z+.12));}
 C.fov=37;C.updateProjectionMatrix();C.updateMatrixWorld(true);L.look.focus=C.position.distanceTo(p);post.render(S,C,L.look);};
window.samplePlants=()=>Object.entries(B.plants||{}).map(([s,{lift}])=>({name:'Bento-0',side:s,lift,point:j('foot'+s).toArray(),distance:C.position.distanceTo(B.root.position)}));
window.provenance={cast:'Bento-V7.glb',bones:Object.keys(B.bones),three:T.REVISION,design:'original',scene:'Native Three.js, constructed practical props and actual native palm/wrist IK',skill:'ProjectVideo',materials:B.meshes.map(m=>m.material?.name)};
window.testArm=(f,s,arm)=>stage(f,false,false,{s,arm});
window.setControls=(phase,s,opt)=>Object.assign(contactControls[phase][s],opt);
window.getControls=()=>JSON.parse(JSON.stringify(contactControls));window.getLeverTune=()=>JSON.parse(JSON.stringify(leverV3.setCal));window.setLeverTune=o=>Object.assign(leverV3.setCal,o);window.neutralCal=()=>{stage(500);return {meshes:B.meshes.map(m=>({name:m.name,mat:m.material.name,n:m.geometry.attributes.position.count})),joints:Object.fromEntries(Object.keys(bones).map(k=>[k,j(k).toArray()]))}};
window.renderFaceQC=(f,angle)=>{stage(f);const face=boneLocal('head',[0,.159,.082]),os=bones.head.getWorldQuaternion(q());
 const a=angle*T.MathUtils.DEG2RAD,C2=C;
 C2.position.copy(face).add(v(1.34*Math.sin(a),.102,1.34*Math.cos(a)).applyQuaternion(os));C2.lookAt(face);
 C2.fov=22.5;C2.updateProjectionMatrix();C2.updateMatrixWorld(true);L.look.focus=C2.position.distanceTo(face);post.render(S,C2,L.look);
};
window.ready=true;


























