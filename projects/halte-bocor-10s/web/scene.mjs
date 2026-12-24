import * as T from './lib/three.module.js';
import {loadActor} from './glb-actor.js';
import {raniDriver,reachWrist} from './rani-motion.js';
import {createGhibliWorld} from './ghibli-env.js';
import {storybookLight} from './anime-look.js';
import {createFinish} from './finish.js';
import {cameraRail} from './camera-direction.js';
import {inspectBlocking,inspectMeshSet} from './stage-clearance.js';
import {createContactShadows} from './contact-shadow.js';
const timeline=await (await fetch('./timeline.json')).json();
const W=Number(new URLSearchParams(location.search).get('w'))||720,H=Math.round(W*16/9);
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(W,H,false);document.body.appendChild(renderer.domElement);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,W/H,.06,120),V=T.Vector3, v=(x,y,z)=>new V(x,y,z);
const world=createGhibliWorld(scene,{mood:'dusk',seed:timeline.seed});scene.fog=new T.FogExp2(0x9ca9a3,.13);
const rig=storybookLight(scene,renderer,{mood:'golden',mapSize:512});const {look}=rig;look.cinf=.8;look.focus=2.1;look.film=.47;look.sat=1.03;look.inkStrength=.27;look.creaseStrength=.17;
const actor=await loadActor(scene,'./Ari.glb');actor.root.position.x=-.18;actor.root.position.y=.012;rig.finish(actor.root,{bands:5});const drive=raniDriver(actor);
const cast=[{actor,name:'Ari',human:true}],post=createFinish(renderer,W,H), solid=[], contact=[],V2=T.Vector2;
function mat(c,props={}){return new T.MeshStandardMaterial({color:c,roughness:.82,...props})}
function mesh(geo,m,x,y,z,parent=scene){let q=new T.Mesh(geo,m);parent.add(q);q.position.set(x,y,z);q.receiveShadow=true;return q}
function box(x,y,z,w,h,d,m,tag){let q=mesh(new T.BoxGeometry(w,h,d),m,x,y,z);if(tag)solid.push({node:q,name:tag,min:[-w/2,-h/2,-d/2],max:[w/2,h/2,d/2]});return q}
function tex(w,h,draw){let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
function board(x,y,z,w,h,texture){const q=mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture}),x,y,z);q.userData.ndSkip=true;return q}
let seed=47311;function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
const timber=tex(256,128,(c,w,h)=>{c.fillStyle='#906645';c.fillRect(0,0,w,h);for(let i=0;i<1100;i++){c.fillStyle=i%3?'rgba(43,30,29,.06)':'rgba(255,221,158,.09)';c.fillRect(rand()*w,rand()*h,2+rand()*86,.6+rand()*1.3)}});
const pat=mat(0x3e6865),pat2=mat(0x203e40),wood=mat(0xffffff,{map:timber}),copper=mat(0xc9895a),iron=mat(0x4d605d);
const deck=box(0,-.055,-.38,4.4,.11,2.25,mat(0x8e897d));for(let i=-7;i<=7;i++)box(i*.35,-.0005,-.36,.006,.003,2.18,mat(0x616967));
for(const s of [-1,1]){box(s*1.14,1,-.6,.076,2,.085,pat,'post'+s);box(s*1.14,.1,-.595,.102,.19,.11,iron)}
box(0,1.94,-.22,2.56,.12,1.47,pat,'shelter roof');box(0,1.894,.53,2.61,.104,.06,pat2);box(0,1.905,.566,2.61,.012,.013,copper);
box(0,1.74,-.61,2.35,.12,.085,pat2);for(let k=0;k<4;k++)box(-.8+k*.55,1.858,-.2,.046,.055,1.4,wood);
for(let i=0;i<3;i++)box(0,.389,-.54+i*.084,2.13,.046,.072,wood,'seat slat'+i);
for(let i=0;i<2;i++)box(0,.59+i*.085,-.667,2.13,.071,.05,wood,'back slat'+i);
for(const s of [-1,1])box(s*.82,.2,-.476,.051,.37,.06,iron);
let sign=tex(640,195,(c,w,h)=>{c.fillStyle='#245555';c.fillRect(0,0,w,h);c.strokeStyle='#d9d3a6';c.lineWidth=6;c.strokeRect(9,9,w-18,h-18);c.fillStyle='#efdaa8';c.font='bold 42px Georgia';c.fillText('HALTE',37,69);c.font='bold 74px Georgia';c.fillText('KENANGA',34,144);c.fillStyle='#df9a56';c.fillRect(488,24,125,147);c.fillStyle='#254647';c.font='bold 79px Georgia';c.fillText('07',506,131)});
board(.52,1.635,-.541,.77,.235,sign);
const notice=tex(200,296,(c,w,h)=>{c.fillStyle='#d3c5a0';c.fillRect(0,0,w,h);c.fillStyle='#335a59';c.font='bold 22px Arial';c.fillText('RUTE 07',17,34);c.strokeStyle='#ab603c';c.lineWidth=7;c.beginPath();c.moveTo(39,62);c.lineTo(39,112);c.lineTo(98,167);c.lineTo(98,258);c.stroke();for(const [x,y] of [[39,65],[39,112],[98,167],[98,216],[98,255]]){c.fillStyle='#345e58';c.beginPath();c.arc(x,y,8,0,Math.PI*2);c.fill();c.fillStyle='#8b8b74';c.fillRect(x+16,y-3,35,4)}});box(-.77,1.13,-.619,.42,.63,.052,pat);board(-.77,1.13,-.587,.38,.576,notice);
const metal=mat(0xb8c6bc,{metalness:.5,roughness:.38});const cup=new T.Group();scene.add(cup);
const cupWall=mat(0xe29249,{metalness:.14,roughness:.37,side:T.DoubleSide});
let contour=[[.001,-.064],[.034,-.064],[.047,-.061],[.061,.041],[.0625,.058],[.057,.058],[.054,.044],[.044,-.038],[.001,-.038]].map(([x,y])=>new V2(x,y));
mesh(new T.LatheGeometry(contour,40),cupWall,0,0,0,cup);
const trim=mat(0x294342),water=mat(0x79ced1,{metalness:.2,roughness:.18});mesh(new T.TorusGeometry(.0602,.0035,8,45),trim,0,.056,0,cup).rotation.x=Math.PI/2;
mesh(new T.CylinderGeometry(.0519,.0519,.003,36),water,0,.028,0,cup);let cc=mesh(new T.TorusGeometry(.032,.0068,8,24),cupWall,-.061,0,0,cup);cc.scale.x=.85;
mesh(new T.TorusGeometry(.0495,.0018,8,40),trim,0,-.035,0,cup).rotation.x=Math.PI/2;
const grip=new T.Object3D();cup.add(grip);grip.position.set(-.150,-.005,.007);
const sDrop=mat(0x8bdbeb,{emissive:0x417884,emissiveIntensity:.40,metalness:.31,roughness:.18});
const glint=new T.MeshBasicMaterial({color:0xeafff5});
const arcG=new T.LatheGeometry([[.001,-.025],[.014,-.017],[.018,0],[.013,.015],[.002,.05]].map(([x,y])=>new V2(x,y)),16);
function createDrop(){const g=new T.Group();scene.add(g);mesh(arcG,sDrop,0,0,0,g);const sp=mesh(new T.SphereGeometry(.0038,7,5),glint,-.009,-.001,.013,g);sp.scale.y=1.8;return g}
const mainDrop=createDrop(),secondDrop=createDrop(),splash=new T.Group();scene.add(splash);
for(let i=0;i<9;i++){let q=mesh(new T.SphereGeometry(.008+(i%3)*.001,7,5),i%3?sDrop:glint,0,0,0,splash);q.scale.set(.70,1.35,.66)}
const ring=mesh(new T.TorusGeometry(.040,.0029,7,32),glint,0,0,0);ring.rotation.x=Math.PI/2;
const shadow=createContactShadows(2,{width:.3,depth:.21,opacity:.45});shadow.forEach(s=>scene.add(s.mesh));
const rainCount=188,rbuf=new Float32Array(rainCount*6),rainPts=[];for(let k=0;k<rainCount;k++)rainPts.push([rand()*6-3,rand()*3.5,-.90-3*rand(),.7+.9*rand()]);
let geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(rbuf,3));let rain=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xcdedf0,transparent:true,opacity:.32,depthWrite:false}));rain.frustumCulled=false;rain.userData.ndSkip=true;scene.add(rain);
const ease=(f,a,b)=>T.MathUtils.smootherstep(f,a,b),osc=(f,c,w)=>Math.exp(-((f-c)**2)/(w*w)),clamp=T.MathUtils.clamp;
const leak=v(.235,1.865,.235),front=actor.bones,marks=[[21,'ground',15],[55,'ground',15],[145,'cup',14],[174,'cup',14],[220,'shoulder',13]];
const cameras=[
 cameraRail([{frame:0,position:[.31,1.12,2.48],target:[.03,.90,.02],fov:44},{frame:85,position:[.23,1.13,2.25],target:[.035,.97,.02],fov:42}]),
 cameraRail([{frame:85,position:[.23,1.13,2.25],target:[.035,.97,.02],fov:42},{frame:151,position:[.19,1.18,1.98],target:[.027,1.02,.035],fov:42}]),
 cameraRail([{frame:152,position:[.41,1.36,1.00],target:[.14,1.01,.18],fov:36},{frame:191,position:[.405,1.35,.95],target:[.14,1.01,.18],fov:36}]),
 cameraRail([{frame:192,position:[.08,1.23,1.89],target:[-.125,1.20,.025],fov:42},{frame:299,position:[.00,1.24,1.82],target:[-.143,1.19,.025],fov:42}])];
const shoulderKey=v(-.34,1.02,.02),wrist=v(0,0,0), hitPos=v(0,0,0);
function stage(f){const issues=[],hold=ease(f,75,132),sur=osc(f,224,6),af=ease(f,222,235),rel=ease(f,141,153),back=ease(f,254,278);
 const pitch=-.30*(ease(f,27,44)-ease(f,76,102))+.13*(ease(f,72,93)-ease(f,145,156))+.24*af*(1-back);
 const eyeX=.66*(ease(f,21,34)-ease(f,152,175))-.76*af*(1-back);
 const eyes=[eyeX,.93*(ease(f,21,38)-ease(f,76,97))-.68*(ease(f,121,144)-ease(f,152,164))-.88*af*(1-back)];
 const blink=Math.max(...[16,68,156,222,272].map(k=>osc(f,k,k===222?3.7:2.3)));
 const pose={drop:.023+.0025*Math.sin(f*.070)+.020*sur,shift:-.01+.012*hold-.014*sur,feet:{L:{z:-.015},R:{z:.015}},tilt:.019-.033*sur,
 twist:.04+.08*hold-.14*af*(1-back),yaw:.08+.26*(ease(f,24,44)-ease(f,111,139))-.83*af*(1-back),pitch,roll:.02-.13*af*(1-back)-.055*back,blink,smile:.08+.49*rel*(1-ease(f,214,225)),gaze:eyes,
 arms:{L:{raise:-.21,swing:.035+.20*sur,bend:.12+.18*sur},R:{raise:-.48,bend:.24,grip:.58}},emotion:sur>.2?'surprised':'curious'};
 issues.push(...drive(pose));const cupPos=v(.104+.131*hold,.68+.250*hold+.034*Math.sin(hold*Math.PI),.278-.043*hold);cupPos.y+=.003*Math.sin(f*.064)*(1-hold)+.006*sur;
 cup.position.copy(cupPos);cup.updateMatrixWorld(true);const ctrl=grip.getWorldPosition(wrist);issues.push(...reachWrist(actor,'R',ctrl,v(.35,.59,-.03)));
 const hq=new T.Quaternion().setFromEuler(new T.Euler(1.30,-.10,1.46,'XYZ'));front.handR.quaternion.copy(front.handR.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(hq));actor.express('GripR',.98);front.browL.rotation.z-=.09*af*(1-back);front.browR.position.y=front.browR.userData.y0??front.browR.position.y;front.browR.userData.y0=front.browR.position.y;front.browR.position.y+=.012*sur;actor.express('Blink',blink);scene.updateMatrixWorld(true);
 const pL=front.armL.getWorldPosition(new V());shoulderKey.copy(pL).add(v(-.037,.024,.025));
 for(let i=0;i<2;i++){let b=front[i?'footR':'footL'];shadow[i].place(b.getWorldPosition(new V()).toArray(),.004)}
 mainDrop.visible=false;secondDrop.visible=false;splash.visible=false;ring.visible=false;
 for(const [hit,type,len] of marks){const o=type==='shoulder'?secondDrop:mainDrop,from=type==='shoulder'?v(shoulderKey.x,1.855,shoulderKey.z):leak;
 const to=type==='ground'?v(leak.x,.016,leak.z):type==='cup'?v(cupPos.x,cupPos.y+.045,cupPos.z):shoulderKey;
 if(f>=hit-len-9&&f<hit){const fall=clamp((f-(hit-len))/len,0,1);o.visible=true;o.position.lerpVectors(from,to,fall*fall);let sz=.47+.53*ease(f,hit-len-9,hit-len);o.scale.set(sz*1.14,sz*(1.15+.24*fall),sz*1.14)}
 if(f>=hit&&f<hit+12){const a=(f-hit)/12;splash.visible=true;splash.position.copy(to);for(let i=0;i<splash.children.length;i++){let q=splash.children[i],turn=i*2.4,r=(.012+.087*a)*(i%2?.85:1);q.position.set(Math.cos(turn)*r,Math.sin(a*Math.PI)*(.054+(i%3)*.028)-.008*a,Math.sin(turn)*r);q.scale.setScalar(1-a)}if(type!=='shoulder'){ring.visible=true;ring.position.copy(to);ring.position.y+=.004;ring.scale.setScalar(type==='cup'?.18+.93*a:.4+2.8*a)}}
 }
 for(let k=0;k<rainPts.length;k++){let [x,y,z,s]=rainPts[k],yy=3.5-((y+f*.050*s)%3.5);rbuf.set([x+(3.5-yy)*.1,yy,z,x+(3.5-yy)*.1+.01,yy-.09*s,z],k*6)}geo.attributes.position.needsUpdate=true;
 const idx=timeline.shots.findIndex(s=>f>=s.start&&f<s.end);cameras[idx](camera,f);look.focus=camera.position.distanceTo(idx===2?cup.position:front.head.getWorldPosition(new V()));return issues}
scene.updateMatrixWorld(true);const contacts=[{name:'Ari enamel grip',from:front.handR,to:grip,maxGap:.012}];
window.samplePlants=()=>Object.entries(actor.plants||{}).map(([side,{lift}])=>({name:'Ari',side,lift,point:front['foot'+side].getWorldPosition(new V()).toArray(),distance:camera.position.distanceTo(actor.root.position)}));
window.inspectFrame=f=>[...stage(f),...inspectMeshSet(cast,solid),...inspectBlocking({humans:cast,blockers:solid,contacts})];
window.renderFrame=f=>{stage(f);post.render(scene,camera,look)};window.ready=true;