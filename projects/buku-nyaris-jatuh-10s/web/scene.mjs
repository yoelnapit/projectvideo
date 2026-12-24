import * as T from './lib/three.module.js';
import {loadActor} from './glb-actor.js';
import {raniDriver,reachWrist} from './rani-motion.js';
import {storybookLight} from './anime-look.js';
import {createFinish} from './finish.js';
import {cameraRail} from './camera-direction.js';
import {inspectBlocking,inspectMeshSet} from './stage-clearance.js';
const timeline=await (await fetch('./timeline.json')).json();
const W=Number(new URLSearchParams(location.search).get('w'))||720,H=Math.round(W*16/9);
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(W,H,false);document.body.appendChild(r.domElement);
const s=new T.Scene(),cam=new T.PerspectiveCamera(37,W/H,.04,26),v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
s.background=new T.Color(0x60594e);
const sun=storybookLight(s,r,{mood:'golden',span:2.15,mapSize:1536,keyIntensity:1.86,rimIntensity:.64});
const {look}=sun;sun.key.position.set(-2.8,4.05,2.45);sun.key.target.position.set(.05,.66,0);sun.key.shadow.radius=3.0;sun.key.shadow.normalBias=.022;sun.key.shadow.bias=-.00048;
sun.fill.intensity=.95;sun.fill.color.set('#c4ddf3');sun.fill.groundColor.set('#ba9479');sun.bounce.intensity=.32;sun.rim.color.set('#e9aa70');
look.film=.46;look.cinf=.84;look.sat=1.04;look.inkStrength=.22;look.creaseStrength=.15;look.vig=.14;
const ari=await loadActor(s,'./Ari.glb');ari.root.position.set(-.125,.012,0);sun.finish(ari.root,{bands:6});
const drive=raniDriver(ari),b=ari.bones,handMesh=ari.meshes.find(x=>x.name==='Ari_connected_hand_R'),post=createFinish(r,W,H),humans=[{actor:ari,name:'Ari',human:true}],solids=[];
function mat(c,p={}){return new T.MeshStandardMaterial({color:c,roughness:.81,...p})}
function add(geo,m,x,y,z,p=s,casts=true){const q=new T.Mesh(geo,m);p.add(q);q.position.set(x,y,z);q.castShadow=casts;q.receiveShadow=true;return q}
function box(x,y,z,a,h,c,m,p=s,name=null,casts=true){const q=add(new T.BoxGeometry(a,h,c),m,x,y,z,p,casts);if(name)solids.push({name,node:q,min:[-a/2,-h/2,-c/2],max:[a/2,h/2,c/2]});return q}
function texture(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
let seed=14573;const rand=()=>(seed=(1103515245*seed+12345)>>>0)/4294967296;
const woodtex=texture(384,384,(c,w,h)=>{c.fillStyle='#946140';c.fillRect(0,0,w,h);for(let i=0;i<2900;i++){c.fillStyle=i%2?'rgba(67,36,26,.08)':'rgba(255,191,122,.13)';const x=rand()*w,y=rand()*h;c.fillRect(x,y,20+rand()*85,.65+rand()*1.7)}});
const wood=mat(0xffffff,{map:woodtex}),oak=mat(0x604838),slate=mat(0x385457),brass=mat(0xba884d,{metalness:.45,roughness:.43});
box(0,-.065,.02,7,.13,7,mat(0x876e5b),s,null,false);
box(0,1.75,-1.23,7,3.55,.055,mat(0x69817a),s,null,false);
box(-1.35,1.95,-1.189,1.5,2.15,.023,mat(0x7c8680),s,null,false);
const windowTex=texture(480,560,(c,w,h)=>{const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#bdd9dd');g.addColorStop(.57,'#ede4bc');g.addColorStop(1,'#778974');c.fillStyle=g;c.fillRect(0,0,w,h);
for(let i=0;i<38;i++){const x=rand()*w,y=320+rand()*180;const z=9+rand()*41;c.fillStyle=i%3?'rgba(71,126,106,.14)':'rgba(245,237,176,.35)';c.beginPath();c.arc(x,y,z,0,7);c.fill();}});
add(new T.PlaneGeometry(1.15,1.25),new T.MeshBasicMaterial({map:windowTex}),-.82,1.57,-1.177,s,false);
for(const x of [-1.405,-.82,-.235])box(x,1.57,-1.16,.033,1.30,.059,oak);
for(const y of [.93,1.54,2.207])box(-.82,y,-1.153,1.22,.036,.067,oak);
box(-.82,.925,-1.125,1.29,.045,.117,wood);
const shelve=mat(0x56625c);
for(const y of [.51,.89,1.28,1.65])box(.80,y,-1.041,1.33,.038,.324,shelve);
for(const x of [.14,1.46])box(x,1.09,-1.042,.052,1.15,.33,shelve);
for(let row=0;row<3;row++)for(let i=0;i<13;i++){
 const h=.135+rand()*.105,x=.21+i*.084+rand()*.012,y=[.51,.89,1.28][row]+.02+h*.5;
 const m=mat([0xb87453,0x657a72,0xad9f72,0x58676f,0x8a5750,0x788661][(i+row*2)%6]);
 box(x,y,-.965,.033+rand()*.040,h,.133,m);
 if(i%4!==0)box(x,y+.035,-.897,.022,.010,.001,brass);
}
const deskTop=.775,edge=.31,frontDepth=.147;
box(-.674,deskTop-.028,edge-frontDepth*.5,1.11,.056,frontDepth,wood,s,'desk slab');
box(-.674,deskTop-.068,.246,1.10,.020,.049,oak);
for(const x of [-1.136,-.533])box(x,.349,.184,.068,.700,.099,oak,s,'desk leg '+x);
const lap=mat(0xebd3aa);
const paperTex=texture(272,320,(c,w,h)=>{c.fillStyle='#ead6b7';c.fillRect(0,0,w,h);c.fillStyle='#755f4d';c.font='italic 28px Georgia';c.fillText('Catatan sore',32,63);c.fillStyle='rgba(95,98,91,.34)';for(let i=0;i<8;i++)c.fillRect(28,102+i*25,160+Math.round(rand()*65),2);});
const paper=add(new T.PlaneGeometry(.33,.184,16,5),mat(0xffffff,{map:paperTex,side:T.DoubleSide}),-.114,deskTop+.0014,.107,s,true);paper.rotation.x=-Math.PI/2;
const book=new T.Group();s.add(book);
const coverTex=texture(384,460,(c,w,h)=>{c.fillStyle='#276863';c.fillRect(0,0,w,h);c.strokeStyle='#c4ad77';c.lineWidth=3;c.strokeRect(22,25,w-44,h-50);c.strokeRect(29,32,w-58,h-64);c.fillStyle='#efd49a';c.textAlign='center';c.font='22px Georgia';c.fillText('CATATAN',w/2,127);c.font='bold 37px Georgia';c.fillText('SENJA',w/2,180);c.strokeStyle='#d7be85';c.lineWidth=3;c.beginPath();c.moveTo(82,307);c.lineTo(146,243);c.lineTo(199,292);c.lineTo(241,259);c.lineTo(303,306);c.stroke();c.beginPath();c.arc(225,238,13,0,7);c.stroke();c.font='15px Georgia';c.fillText('E D I S I   0 1',w/2,390);});
const pageTex=texture(128,128,(c,w,h)=>{c.fillStyle='#d7c6a1';c.fillRect(0,0,w,h);for(let i=0;i<31;i++){c.fillStyle=i%4?'rgba(82,65,52,.16)':'rgba(255,255,220,.44)';c.fillRect(0,4*i,w,1.1)}});
const bookMat=mat(0x296c64,{roughness:.71}),B={x:.109,y:.024,z:.096};
box(0,-.021,0,2*B.x,.006,2*B.z,bookMat,book);
box(0,.021,0,2*B.x,.006,2*B.z,bookMat,book);
box(-.101,0,0,.015,.045,.190,bookMat,book);
box(.002,0,0,.193,.036,.179,mat(0xffffff,{map:pageTex}),book);
const graphic=add(new T.PlaneGeometry(.196,.176),mat(0xffffff,{map:coverTex,roughness:.79}),.003,.02415,0,book);graphic.rotation.x=-Math.PI/2;
box(-.088,.02436,0,.0017,.0004,.174,brass,book);
const decor=new T.Group();s.add(decor);decor.position.set(-.679,deskTop,.058);
add(new T.CylinderGeometry(.065,.046,.098,18),mat(0xa66d50),0,.049,0,decor);add(new T.CylinderGeometry(.058,.058,.004,18),mat(0x58443a),0,.097,0,decor);
const leafMat=mat(0x5f815e,{side:T.DoubleSide});for(let i=0;i<13;i++){const theta=i*2.4,L=.10+rand()*.10,leaf=add(new T.SphereGeometry(1,11,8),leafMat,Math.cos(theta)*L*.32,.12+rand()*.12,Math.sin(theta)*L*.32,decor);leaf.scale.set(.025,.067,.0034);leaf.rotation.set(.44*Math.sin(theta),-theta,.56*Math.cos(theta));const stem=add(new T.CylinderGeometry(.0025,.0034,.13,5),mat(0x777a50),0,.148,0,decor);stem.rotation.z=.36*Math.sin(theta);}
const rails=[
 cameraRail([{frame:0,position:[.47,1.22,2.55],target:[-.13,.94,.02],fov:36},{frame:92,position:[.44,1.19,2.44],target:[-.115,.92,.035],fov:36}]),
 cameraRail([{frame:93,position:[.59,1.03,.97],target:[-.080,.795,.250],fov:42},{frame:112,position:[.62,.992,.99],target:[-.065,.792,.258],fov:42},{frame:136,position:[.655,.689,1.014],target:[.035,.749,.282],fov:41},{frame:181,position:[.687,.765,1.067],target:[.048,.80,.276],fov:41}]),
 cameraRail([{frame:182,position:[.39,1.21,1.71],target:[-.09,.995,.11],fov:39},{frame:299,position:[.31,1.235,1.63],target:[-.07,1.005,.11],fov:41}])];
const E=(f,a,z)=>T.MathUtils.smootherstep(f,a,z), pulse=(f,c,w)=>Math.exp(-(((f-c)/w)**2));
const catchQ=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(v(0,0,1),v(-.949,-.315,0).normalize(),v(.315,-.949,0).normalize()).transpose()), freeQ=new T.Quaternion().setFromEuler(new T.Euler(-.30,.01,.04));
const p=v(),inv=new T.Matrix4(),handToBook=new T.Matrix4(),q=new T.Quaternion(),qBook=new T.Quaternion(),qWt=new T.Quaternion();
let near=Infinity,intersect=0,restDrops=0;
function bookClearance(){inv.copy(book.matrixWorld).invert();handToBook.multiplyMatrices(inv,handMesh.matrixWorld);near=Infinity;intersect=0;
 const a=handMesh.geometry.attributes.position;
 for(let i=0;i<a.count;i+=2){handMesh.getVertexPosition(i,p).applyMatrix4(handToBook);if(Math.abs(p.x)<B.x-.003&&Math.abs(p.z)<B.z-.003){
   if(p.y>-B.y+.0018&&p.y<B.y-.0018)intersect++;
   if(p.y<=-B.y+.0018)near=Math.min(near,Math.abs(p.y+B.y));
 }}
}
const liftPoint=v(-.015,-.0493,-.078);
function stage(f){
 const ks=timeline.shots.findIndex(x=>f>=x.start&&f<x.end);
 const drag=E(f,49,115),burst=E(f,113,124),fall=E(f,124,135),catchBlend=E(f,116,134),raise=E(f,151,199),release=E(f,215,249);
 const glance=E(f,38,64),surprise=pulse(f,132,7),eyesBack=E(f,193,233);
 const z=.209+.049*drag+.040*burst-.018*raise-.054*release;
 const x=-.250+.176*drag+.142*burst+.020*raise+.03*release;
 book.position.set(x,.8018-.056*fall+.125*raise-.022*release,z);book.rotation.set(.031*burst+.105*fall-.200*raise+.066*release,.024-.15*raise+.113*release,.022*fall-.068*raise+.046*release);
 if(f<118){book.position.y=.8018;book.rotation.x=0;book.rotation.z=0}
 book.updateMatrixWorld(true);
 paper.position.z=.207+.030*E(f,48,107);paper.position.x=-.367+.071*E(f,49,108);paper.position.y=deskTop+.0014+.011*E(f,68,107)*(1-E(f,155,194));paper.rotation.z=-.071*E(f,54,108);
 const open=.22*(1-catchBlend)+.12*catchBlend;
 const pitch=.23*glance+.29*surprise-.32*eyesBack;
 const pose={drop:.031+.018*surprise+.0025*Math.sin(f*.065),shift:.007+.035*catchBlend-.015*release,feet:{L:{z:-.019},R:{z:.008}},
 tilt:.055+.064*surprise,twist:-.105*drag+.18*catchBlend-.035*release,yaw:.05+.18*catchBlend-.20*eyesBack,pitch,roll:-.028+.068*surprise-.059*eyesBack,
 blink:Math.max(...[21,80,146,205,268].map(c=>pulse(f,c,2.2))),smile:.05+.53*E(f,150,184)-.16*E(f,220,278),
 arms:{L:{raise:-.25,bend:.15},R:{raise:-.20,bend:.15}}};
 const issues=drive(pose);
 const paperReach=E(f,31,62)*(1-E(f,116,147));
 if(paperReach>.0002){
  const target=b.handL.getWorldPosition(v()).lerp(v(-.46+.118*drag,.990-.043*(E(f,55,70)-E(f,116,128))+.068*pulse(f,48,9),.035+.077*E(f,47,59)+.060*drag-.140*E(f,114,128)),paperReach);
  issues.push(...reachWrist(ari,'L',target,v(-.48,.61,-.16)));
  const restore=b.handL.getWorldQuaternion(new T.Quaternion());
  const aim=new T.Quaternion().setFromEuler(new T.Euler(-.90,.28,-.19));
  restore.slerp(aim,paperReach);
  b.handL.quaternion.copy(b.handL.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(restore));
  ari.express('GripL',.32*paperReach);
 }
 const approach=E(f,100,133);
 if(approach>.0002){
  const hold=book.localToWorld(liftPoint.clone()), wrist=b.handR.getWorldPosition(v());
  hold.y-=.086*(1-catchBlend);hold.z-=.026*(1-catchBlend);
  
  wrist.lerp(hold,approach);
  issues.push(...reachWrist(ari,'R',wrist,v(.33,.58,-.12)));
  const targetQ=book.getWorldQuaternion(qBook).multiply(catchQ);
  qWt.copy(freeQ).slerp(targetQ,approach);
  b.handR.quaternion.copy(b.handR.parent.getWorldQuaternion(q).invert().multiply(qWt));
 }
 ari.express('GripR',open);s.updateMatrixWorld(true);
 rails[ks](cam,f);look.focus=cam.position.distanceTo(ks===1?book.position:b.head.getWorldPosition(v()));
 return issues;
}
window.inspectFrame=f=>{
 const result=stage(f);bookClearance();
 if(intersect)result.push('book wall penetrated by Ari hand ('+intersect+' sampled vertices)');
 if(f>=135&&near>.006)result.push('support palm gap '+(near*1000).toFixed(1)+' mm');
 return [...result,...inspectMeshSet(humans,solids),...inspectBlocking({humans,blockers:solids})]
};
window.samplePlants=()=>Object.entries(ari.plants).map(([side,{lift}])=>({name:'Ari',side,lift,point:b['foot'+side].getWorldPosition(v()).toArray(),distance:cam.position.distanceTo(ari.root.position)}));
window.renderFrame=f=>{stage(f);post.render(s,cam,look)};window.ready=true;
