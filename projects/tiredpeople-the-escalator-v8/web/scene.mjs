import * as T from './lib/three.module.js';
import {loadActor} from './glb-actor.js';
import {raniDriver,inspectHands,palmNormal,standingPose,blinkAt,planWalk,naturalWalkPose} from './rani-motion.js';
import {storybookLight,animeOutline} from './anime-look.js';
import {paintedVista,makeGhibliSkyTex} from './ghibli-env.js';
import {createFinish} from './finish.js';
import {createContactShadows} from './contact-shadow.js';
import {inspectBlocking,inspectMeshSet,motionAudit,inspectSightlines} from './stage-clearance.js';
import {dressCast,inspectNeckline} from './cast-design.js';
import {validatePerformance} from './gesture.js';
import {buildMachine,yAt,P,TOP,LAND,COMB,START,moveAt,stairZ} from './escalator.mjs';
import {stairPerformance,calibrate,planBodyGuide} from './stair-acting.mjs';
import {escalatorFace} from './escalator-face.mjs';
import {setShot} from './director.mjs';
const TL=await(await fetch('./timeline.json')).json(),W=+(new URLSearchParams(location.search).get('w')||1080),H=Math.round(W*16/9);
const S=new T.Scene(),R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(W,H,false);document.body.appendChild(R.domElement);
const C=new T.PerspectiveCamera(45,W/H,.06,85),post=createFinish(R,W,H);
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const L=storybookLight(S,R,{mood:'golden',span:6.6,mapSize:1536});
L.key.position.set(-5.55,9.45,-3.72);L.key.target.position.set(.15,1.48,-.40);L.key.color.set('#ffe7ca');L.key.intensity=2.28;
L.key.shadow.bias=-.0002;L.key.shadow.normalBias=.014;
L.fill.color.set('#e3f0e6');L.fill.groundColor.set('#807075');L.fill.intensity=1.18;
L.rim.color.set('#ffe1b2');L.rim.intensity=.56;L.bounce.intensity=.34;
L.look.inkStrength=.084;L.look.creaseStrength=.08;L.look.cinf=.48;L.look.film=.14;L.look.vig=.15;
S.background=new T.Color('#c9d9d0');S.fog=new T.Fog('#d2dcd0',11.4,35.5);
let seed=348583;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function canvas(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;}
const mat=(c,r=.8,m=.0,o={})=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,...o});
const mesh=(g,m,x=0,y=0,z=0,p=S,cast=true)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=cast;o.receiveShadow=true;p.add(o);return o;};
const box=(w,h,d,m,x,y,z,p=S,k=.0)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p);
function bar(a,b,r,m,p=S,n=12){const d=b.clone().sub(a),o=mesh(new T.CylinderGeometry(r,r,d.length(),n),m,...a.clone().lerp(b,.5).toArray(),p);o.quaternion.setFromUnitVectors(v(0,1,0),d.normalize());return o;}
function ribbon(xs,top,base,lo,hi,N,y,m){
 const arr=[],ids=[],x1=xs[0],x2=xs[1];
 for(let j=0;j<=N;j++){const z=T.MathUtils.lerp(lo,hi,j/N);arr.push(x1,y(z,top),z,x2,y(z,top),z,x2,y(z,base),z,x1,y(z,base),z);}
 for(let j=0;j<N;j++)for(let i=0;i<4;i++){const a=j*4+i,b=j*4+(i+1)%4;ids.push(a,a+4,b,b,a+4,b+4);}
 const g=new T.BufferGeometry();g.setIndex(ids);g.setAttribute('position',new T.Float32BufferAttribute(arr,3));g.computeVertexNormals();return mesh(g,m);
}
const K={mesh,box,bar,ribbon,mat,canvas,v,rnd,scene:S};
const machine=buildMachine(S,K);
import {buildHall} from './hall.mjs';
const hall=buildHall(K,{TOP:LAND,yAt,paintedVista,makeGhibliSkyTex});
const B=await loadActor(S,'./Bento-V7.glb'),cast=[{actor:B,name:'Bento-0'}];
dressCast(cast,{original:true});L.finish(B.root,{bands:5});animeOutline(B.root,{thickness:.0012,color:L.look.ink});
validatePerformance(TL,cast.map(c=>c.name));
const drive=raniDriver(B),shoe=calibrate(B,drive),tracker=planWalk(B,{...TL.walks['Bento-0'],fps:TL.fps,sustain:true});
const gaitAPI={standingPose,naturalWalkPose,blinkAt},guide=planBodyGuide(B,shoe,tracker,gaitAPI);
const actingFace=escalatorFace(B); const shadows=createContactShadows(2,{width:.30,depth:.35,opacity:.46,spreadHeight:.13});
shadows.forEach(sh=>S.add(sh.mesh));
const j=k=>B.bones[k].getWorldPosition(v());
const slides=motionAudit();
 let lastSamples=[];
 const naturalWall=.586, nativeParts=[];
 B.root.updateMatrixWorld(true);
 for(const m of B.meshes){
  const label=(m.material?.name??'')+' '+m.name;
  if(!m.isSkinnedMesh||!/Denim|Jeans|Boot|SoftPeach|Skin|Knit|Sleeve/i.test(label))continue;
  const N=m.geometry.attributes.position.count,step=Math.max(1,Math.floor(N/75));
  for(let i=Math.floor(step/3);i<N;i+=step){
   const pt=B.root.worldToLocal(m.localToWorld(m.getVertexPosition(i,v())));
   if(pt.y<1.28)nativeParts.push([m,i,label]);
  }
 }

const qp=new T.Quaternion(), fixes={};
if(nativeParts.length<48)throw Error('Missing sampled skinned mesh set for skirt and glass audit');
const castHands={L:[],R:[]};
for(const m of B.meshes){
 if(m.material?.name!=='SoftPeach'||!m.isSkinnedMesh)continue;
 const {skinIndex:k,skinWeight:w,position:a}=m.geometry.attributes;
 if(!k||!w)continue;
 for(let i=0;i<a.count;i+=9){
  const idx=[k.getX(i),k.getY(i),k.getZ(i),k.getW(i)], wt=[w.getX(i),w.getY(i),w.getZ(i),w.getW(i)];
  for(const side of ['L','R']){
   const weight=idx.reduce((sum,q,c)=>sum+(m.skeleton.bones[q]===B.bones['hand'+side]?wt[c]:0),0);
   if(weight>.64)castHands[side].push([m,i]);
  }
 }
}
if(castHands.L.length<15||castHands.R.length<15)throw Error('Missing actual hand surface samples');
const lineGap=(P,A,B,r)=>new T.Line3(A,B).closestPointToPoint(P,true,new T.Vector3()).distanceTo(P)-r;
function handClearances(f,M,issues){
 const torsoA=j('hips'),torsoB=B.bones.head.localToWorld(v(0,-.128,0)), samples={};
 for(const side of ['L','R']){
  const thigh=j('thigh'+side),knee=j('shin'+side),foot=j('foot'+side),hand=j('hand'+side);
  const inward=(side==='L'?1:-1)*palmNormal(B,side).x;
  let rail=Infinity,body=Infinity,reach=0;
  for(const [m,i] of castHands[side]){
   const p=m.localToWorld(m.getVertexPosition(i,v()));
   if(p.z>=machine.extents.lo&&p.z<2.27&&p.y>=yAt(p.z)-.07&&p.y<yAt(p.z)+.87)rail=Math.min(rail,.586-Math.abs(p.x));
   body=Math.min(body,lineGap(p,torsoA,torsoB,.143),lineGap(p,thigh,knee,.076),lineGap(p,knee,foot,.050));
   reach=Math.max(reach,p.distanceTo(hand));
  }
  if(rail<.014)issues.push('Actual fingers too close to glass/rail '+side);
  if(f>=140&&f<=308&&body<-.012)issues.push('Actual fingers may cross body proxy '+side);
  if(f>=140&&f<=308&&inward<.62)issues.push('Relaxed walking palm turns outward '+side);
  samples[side]={inward,rail:Number.isFinite(rail)?rail:null,body,reach,count:castHands[side].length};
 }
 M.hands=samples;
}
const angle=new URLSearchParams(location.search).get('angle');
const heroFace=[];
for(const m of B.meshes){
 if(m.material?.name!=='FacePeach')continue;
 const a=m.geometry.attributes.position;
 for(let i=0;i<a.count;i+=43)
  if(a.getY(i)>1.180&&a.getY(i)<1.540&&a.getZ(i)>.081)heroFace.push([m,i]);
}
if(heroFace.length<35)throw Error('Native face projection sample missing');
const warmth=(x,y,z,power)=>{
 const n=new T.PointLight('#f7dfbd',power,3.56,2);
 n.position.set(x,y,z);S.add(n);
};
warmth(-.78,3.08,-.13,.79);warmth(-.98,3.78,2.31,.96);

function stage(f){
 const issues=[],offset=machine.frame(f);hall.frame(f);
 const d=stairPerformance(f,B,shoe,tracker,gaitAPI,guide);
 issues.push(...drive(d.pose)); const face=actingFace.stage(d.face);S.updateMatrixWorld(true);
 const view=setShot(C,f,angle),shot=view.id;
 const depthOf=q=>-q.clone().applyMatrix4(C.matrixWorldInverse).z;
 const eyes=B.bones.head.localToWorld(v(0,.17,.126)),floorFocus=f<200?v(.12,yAt(-.1)+.04,-.1):v(.04,yAt(1.77)+.02,1.77);
 L.look.focus=depthOf(view.mode==='pov'?floorFocus:view.mode==='face'?eyes:shot===0?j('hips'):eyes);
 L.look.cinf=view.mode==='face'?.205:view.mode==='pov'?.29:shot===0?.42:shot===2?.31:.27;
 const measurements={f,shot,coverage:view.mode,screen:{},offset,z:d.z,face,machine:machine.metrics(),camera:C.position.toArray(),hip:j('hips').toArray(),head:j('head').toArray(),lHand:j('handL').toArray(),rHand:j('handR').toArray(),forward:v(0,0,1).transformDirection(B.bones.head.matrixWorld).toArray(),feet:{}};
 if(view.mode==='face'){
  const box=new T.Box2(),mouth=B.bones.head.localToWorld(v(0,.065,.182)).project(C);
  for(const [o,i] of heroFace){const p=o.localToWorld(o.getVertexPosition(i,v())).project(C);box.expandByPoint(new T.Vector2(p.x,p.y));}
  const Lft=box.min.x,Rgt=box.max.x;
  measurements.faceBox=[Lft,box.min.y,Rgt,box.max.y];measurements.faceWidth=(Rgt-Lft)/2;
  const held=f>=99&&f<=121||f>=375&&f<=444;
  if(Lft<-.975||Rgt>.975||box.max.y>.992||box.min.y<-.98||measurements.faceWidth<(held?.34:.265)||measurements.faceWidth>.72)
   issues.push('Actual face outside close-shot legibility margin');
  if(Math.abs(mouth.x)>.86||Math.abs(mouth.y)>.83)issues.push('Lip action unreadable in close frame');
  const gaze=eyes.clone().sub(C.position).normalize().negate();
  measurements.eyeAxisSeparationDeg=180/Math.PI*Math.acos(T.MathUtils.clamp(gaze.dot(v(...measurements.forward)),-1,1));
 }
 for(const [i,s] of ['L','R'].entries()){
  const F=d.floors[s],p=j('foot'+s),floor=machine.surface(F.z,offset);
  const sh=shadows[i],shoeP=j('foot'+s).add(v(0,0,.049));
  const surfaceY=machine.surface(shoeP.z,offset);
  sh.place([shoeP.x,Math.max(shoeP.y-.074,surfaceY),shoeP.z],surfaceY);
  sh.mesh.material.opacity*=1-T.MathUtils.smoothstep(shoeP.y-surfaceY,.15,.29);
  const vertices=shoe.skinned(s),minY=Math.min(...vertices.map(p=>p.y));
  const worst=Math.min(...vertices.map(q=>q.y-machine.surface(q.z,offset)));
  const lo=Math.min(...vertices.map(q=>q.z)),hi=Math.max(...vertices.map(q=>q.z));
    const cap=['toe','heel'].includes(F.contact)?shoe.contact(s,F.contact):null;
  measurements.feet[s]={plant:F.plant,contact:F.contact??'full',rollOffset:F.rollZ??0,actualContact:cap?.toArray()??null,
    gap:minY-F.y,worst,z:F.z,low:lo,high:hi,foot:p.toArray(),surface:floor};
  if(worst<-.0085)issues.push('Native boot '+s+' below visible tread '+(worst*1000).toFixed(1)+'mm');
  if(F.plant&&Math.abs(minY-F.y-.0018)>.0065)issues.push('Planted boot '+s+' gap '+((minY-F.y)*1000).toFixed(1)+'mm');
  if((f<123||f>=372)&&Math.abs(p.z-F.z)>.0016)issues.push('Plant moves outside ride or stance trajectory '+s);
  if(f>=325&&lo<COMB+.016)issues.push('Landing boot not clear of comb '+s);
 }
 handClearances(f,measurements,issues);
 let sideClear=Infinity;
 for(const [m,i] of nativeParts){
  const w=m.localToWorld(m.getVertexPosition(i,v()));
  if(w.z>=machine.extents.lo&&w.z<2.271&&w.y<yAt(w.z)+.87&&w.y>yAt(w.z)-.09)
   sideClear=Math.min(sideClear,naturalWall-Math.abs(w.x));
 }
 measurements.cabinetSideClearance=Number.isFinite(sideClear)?sideClear:null;
 if(sideClear<-.002)issues.push('Skinned clothing or limb crosses the skirt or glass');
 if(measurements.machine.plateUnderpass<.0015||measurements.machine.ribToComb<.0015||measurements.machine.treadSeam<.004)
  issues.push('Machine assembly clearance below limit');
 const blockers=[{name:'far low side skirt',node:fixes.r??=(new T.Object3D()),min:[.59,-.15,-5.4],max:[.67,.074,2.04]},
  {name:'left end newel',node:fixes.l??=(new T.Object3D()),min:[-.728,TOP+.09,1.997],max:[-.586,TOP+.805,2.195]},
  {name:'right end newel',node:fixes.rn??=(new T.Object3D()),min:[.586,TOP+.09,1.997],max:[.728,TOP+.805,2.195]}];
 // Applied from calibrated geometric projection, rather than a notional stair floor.
 const anchors=[j('footL'),j('footR'),B.bones.head.localToWorld(v(0,.36,.08))];
 if(f>=325)anchors.push(v(-.25,TOP+.03,2.13),v(.37,yAt(1.71),1.71));
 for(const [i,a] of anchors.entries()){
  const u=a.clone().project(C);
  measurements.screen[i]=u.toArray();
  const vertical=shot===0?.97:.96,horizontal=shot===0?.97:.95;
  if(view.mode==='full'&&(i<3||shot===3)&& (Math.abs(u.x)>horizontal||Math.abs(u.y)>vertical))issues.push('Key contact/cast anchor not readable '+i);
  if(view.mode==='face'&&i===2&&(Math.abs(u.x)>.93||Math.abs(u.y)>.986))issues.push('Crown touches close-shot boundary');
 }
 lastSamples=['L','R'].map(side=>({name:'Bento-0',side,lift:d.floors[side].lift,point:measurements.feet[side].foot.map((p,i)=>p-(i===2?((f<=93?offset:0)+(measurements.feet[side].rollOffset??0)):0)),distance:C.position.distanceTo(B.root.position)})); return {issues,blockers,d,measurements};
}
window.samplePlants=()=>lastSamples;
window.inspectFrame=f=>{
 const {issues,blockers}=stage(f);
 return [...issues,...inspectNeckline(B),...inspectHands(B),...slides(cast,blockers,f,TL.shots.find(s=>f>=s.start&&f<s.end),TL.fps),
   ...inspectMeshSet(cast,blockers),...inspectBlocking({humans:cast,blockers}),...inspectSightlines(C,cast,[])];
};
window.renderFrame=f=>{stage(f);post.render(S,C,L.look);};
window.probe=f=>stage(f).measurements;
window.checkStage=true;window.calibration={vertexCounts:shoe.counts,min:shoe.lows,skinnedRailVertices:nativeParts.length,handVertices:[castHands.L.length,castHands.R.length],THREE:T.REVISION};window.ready=true;













