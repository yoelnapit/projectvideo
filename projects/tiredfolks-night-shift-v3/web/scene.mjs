import * as T from './lib/three.module.js';
import { loadActor } from './glb-actor.js';
import { raniDriver,reachWrist,planWalk,naturalWalkPose,attentionPose,inspectHands,palmNormal } from './rani-motion.js';
import { storybookLight } from './anime-look.js';
import { createGhibliWorld,paintedVista } from './ghibli-env.js';
import { cameraRail } from './camera-direction.js';
import { createFinish } from './finish.js';
import { inspectBlocking,inspectMeshSet } from './stage-clearance.js';

const tl=await(await fetch('./timeline.json')).json(),W=Number(new URLSearchParams(location.search).get('w'))||720,H=Math.round(W*16/9);
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(W,H,false);document.body.appendChild(renderer.domElement);
const P=new T.PerspectiveCamera(37,W/H,.035,95),v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const night=new T.Scene(),day=new T.Scene(),post=createFinish(renderer,W,H),Q=()=>new T.Quaternion();
const step=(f,a,b)=>T.MathUtils.smootherstep(f,a,b),pulse=(f,k,s)=>Math.exp(-(((f-k)/s)**2));
const mat=(c,p={})=>new T.MeshStandardMaterial({color:c,roughness:.86,...p});
const solid=(c,p={})=>new T.MeshBasicMaterial({color:c,...p});
const add=(s,g,m,x,y,z,casts=true)=>{const o=new T.Mesh(g,m);s.add(o);o.position.set(x,y,z);o.castShadow=casts;o.receiveShadow=true;return o};
const box=(s,m,x,y,z,w,h,d,casts=true)=>add(s,new T.BoxGeometry(w,h,d),m,x,y,z,casts);
function rbox(s,m,x,y,z,w,h,d,r,casts=true){
 const g=new T.BoxGeometry(w,h,d,8,8,8),a=g.attributes.position,o=v();
 for(let i=0;i<a.count;i++){o.fromBufferAttribute(a,i);const p=v(Math.max(-w/2+r,Math.min(w/2-r,o.x)),Math.max(-h/2+r,Math.min(h/2-r,o.y)),Math.max(-d/2+r,Math.min(d/2-r,o.z)));o.sub(p).normalize().multiplyScalar(r).add(p);a.setXYZ(i,o.x,o.y,o.z)}
 g.computeVertexNormals();return add(s,g,m,x,y,z,casts);
}
function blocker(node,name,arr){node.geometry.computeBoundingBox();const {min,max}=node.geometry.boundingBox;arr.push({node,name,min:min.toArray(),max:max.toArray()});return node}
function tex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
let seed=4301;function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
const softWood=tex(256,256,(c,w,h)=>{c.fillStyle='#82644f';c.fillRect(0,0,w,h);for(let i=0;i<850;i++){c.fillStyle=i%3?'rgba(55,38,32,.09)':'rgba(234,182,122,.11)';c.fillRect(rand()*w,rand()*h,10+rand()*86,.5+rand()*2)}});
const flannel=tex(256,256,(c,w,h)=>{c.fillStyle='#526371';c.fillRect(0,0,w,h);for(let i=0;i<8;i++){let j=i*32;c.fillStyle=i%2?'rgba(175,183,172,.13)':'rgba(26,41,48,.19)';c.fillRect(j,0,17,h);c.fillRect(0,j,w,17)}for(let i=0;i<2700;i++){c.fillStyle=i%3?'rgba(201,199,189,.06)':'rgba(12,19,34,.11)';c.fillRect(rand()*w,rand()*h,2,1)}});
function plaque(s,m,x,y,z,w,h){const o=add(s,new T.PlaneGeometry(w,h),m,x,y,z,false);o.userData.ndSkip=true;return o}
function camera(keys){return cameraRail(keys.map(k=>({frame:k[0],position:k[1],target:k[2],fov:k[3]})))}
function light(s,mood,zz){const r=storybookLight(s,renderer,{mood,span:zz,mapSize:1024});r.look.cinf=.7;r.look.film=.38;r.look.inkStrength=.20;r.look.creaseStrength=.12;r.look.sat=1.03;r.look.vig=.14;return r}
const lN=light(night,'night',2.30),lD=light(day,'golden',3.15);
lN.key.position.set(-2.1,2.90,2.42);lN.key.target.position.set(0,.90,.05);lN.key.color.set('#accbf6');lN.key.intensity=1.42;lN.fill.intensity=.72;lN.fill.color.set('#91aecf');lN.fill.groundColor.set('#454e65');lN.rim.color.set('#6c99cb');lN.rim.intensity=.91;lN.bounce.color.set('#f6ba93');lN.bounce.intensity=.44;lN.look.vig=.20;lN.look.film=.29;
lD.key.position.set(-4.2,4.7,3.1);lD.key.intensity=1.88;lD.fill.intensity=.93;lD.rim.intensity=.74;lD.key.shadow.normalBias=.018;
const projectKey=new T.PointLight('#d9e9bf',0,3.2,1.55);projectKey.position.set(-.51,.61,.62);night.add(projectKey);
const warm=new T.PointLight('#ffb375',.64,2.35,1.28);warm.position.set(-.58,.48,.40);night.add(warm);
const cold=new T.PointLight('#9ac7ff',.37,4.4,1.75);cold.position.set(-1.25,1.77,-1.03);night.add(cold);
const B0=await loadActor(night,'./Bento-V4.glb'),B=await loadActor(day,'./Bento-V4.glb'),A=await loadActor(day,'./Ari.glb'),Hana=await loadActor(day,'./Hana.glb');
lN.finish(B0.root,{bands:5});for(const o of [B,A,Hana])lD.finish(o.root,{bands:5});
const nightCast=[{actor:B0,name:'Bento',human:true}],dayCast=[{actor:B,name:'Bento',human:true},{actor:A,name:'Ari',human:true},{actor:Hana,name:'Hana',human:true}],nSolid=[],dSolid=[];
const d0=raniDriver(B0),db=raniDriver(B),da=raniDriver(A),dh=raniDriver(Hana);
night.background=new T.Color('#283444');night.fog=new T.Fog('#29394d',4,13);
const veneer=mat('#ffffff',{map:softWood}),linen=mat('#ffffff',{map:flannel}),wall=mat('#465665'),dusty=mat('#59737f'),bedDark=mat('#334951'),drk=mat('#252b35'),paper=mat('#ded4a6');
box(night,mat('#584f49'),0,-.058,-.16,6,.115,6,false);
box(night,wall,0,1.40,-1.30,5,2.81,.065,false);
box(night,mat('#384957'),0,.08,-1.25,5,.16,.038);
const glass=tex(540,450,(c,w,h)=>{let g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#15273f');g.addColorStop(1,'#40586f');c.fillStyle=g;c.fillRect(0,0,w,h);for(let i=0;i<58;i++){c.fillStyle=i%3?'#779cc0':'#c5d6d7';let x=rand()*w,y=rand()*h*.76;c.fillRect(x,y,i%13?.8:2,i%13?.8:2)}c.fillStyle='#d9dbba';c.beginPath();c.arc(133,92,25,0,7);c.fill();c.fillStyle='#1a2d46';c.beginPath();c.arc(142,82,23,0,7);c.fill();});
plaque(night,solid('#ffffff',{map:glass}),-1.04,1.47,-1.259,.86,1.03);
const view=paintedVista({city:true,mood:'night',width:7,height:3.2,seed:84});view.scale.set(.127,.30,.023);view.position.set(-1.04,.944,-1.247);night.add(view);
for(const x of [-1.48,-1.041,-.61])box(night,veneer,x,1.47,-1.218,.040,1.09,.058);
for(const y of [.944,1.396,1.994])box(night,veneer,-1.04,y,-1.218,.90,.039,.060);
rbox(night,veneer,.20,.205,-.49,1.14,.36,1.40,.035);rbox(night,dusty,.20,.358,-.51,1.10,.155,1.36,.055);rbox(night,bedDark,.18,.505,-1.10,1.15,.71,.094,.04);
const cover=rbox(night,linen,.35,.432,-.50,.82,.065,1.18,.026);cover.rotation.y=-.024;
const bedSkirt=rbox(night,linen,.48,.329,.066,.44,.209,.060,.024);bedSkirt.rotation.z=.073;
rbox(night,mat('#868b86'),.18,.498,-.83,.55,.185,.46,.068).rotation.y=.161;
rbox(night,mat('#627e84'),.54,.482,-.81,.31,.131,.37,.046).rotation.y=-.09;
const table=blocker(rbox(night,veneer,-.52,.233,.26,.38,.512,.36,.022),'nightstand',nSolid);
box(night,drk,-.52,.325,.447,.293,.012,.011);rbox(night,mat('#6d6a65'),-.52,.291,.454,.118,.019,.025,.006);
const clocktex=tex(525,176,(c,w,h)=>{c.fillStyle='#282a2d';c.fillRect(0,0,w,h);c.fillStyle='#241f21';c.fillRect(9,10,w-18,h-20);c.fillStyle='#fb966f';c.font='bold 116px Consolas, monospace';c.fillText('3:07',22,132);c.font='bold 40px Consolas, monospace';c.fillText('AM',373,124)});
rbox(night,drk,-.448,.518,.455,.278,.092,.102,.013);plaque(night,solid('#ffffff',{map:clocktex}),-.448,.521,.508,.247,.077);
const pm=mat('#5d6970'),lens=solid('#607f89'),projector=rbox(night,pm,-.648,.555,.259,.166,.123,.226,.014);
projector.rotation.y=-.24;
const len=add(night,new T.CylinderGeometry(.041,.041,.012,22),lens,-.615,.581,.145,false);len.rotation.x=-Math.PI/2;
for(let i=0;i<5;i++){const g=box(night,drk,-.702+i*.019,.617,.285,.007,.004,.101);g.rotation.y=-.24}
const panel=plaque(night,mat('#b9b395'),.34,1.348,-1.241,1.236,.704);panel.receiveShadow=false;
box(night,veneer,.34,1.712,-1.212,1.29,.027,.032);
const slideCanvas=document.createElement('canvas');slideCanvas.width=1080;slideCanvas.height=630;const slideCtx=slideCanvas.getContext('2d'),slideTex=new T.CanvasTexture(slideCanvas);slideTex.colorSpace=T.SRGBColorSpace;
const slideMat=solid('#ffffff',{map:slideTex,transparent:true,opacity:0,depthWrite:false}),slide=plaque(night,slideMat,.34,1.348,-1.234,1.226,.695);
let prevSlide=-1;
function drawSlide(id){if(id===prevSlide)return;prevSlide=id;
 const c=slideCtx,w=1080,h=630;c.clearRect(0,0,w,h);
 c.fillStyle='#d7d2a5';c.fillRect(0,0,w,h);
 c.fillStyle='#293b37';c.strokeStyle='#5d6b56';c.lineWidth=3;c.strokeRect(45,45,990,540);
 c.beginPath();c.moveTo(76,151);c.lineTo(1004,151);c.moveTo(76,488);c.lineTo(1004,488);c.stroke();
 c.textAlign='center';c.font='bold 34px Consolas, monospace';c.fillText(id===1?'MEMORY  01 / 347':'MEMORY  02 / 347',540,117);
 c.font=id===1?'bold 137px Georgia':'bold 106px Georgia';c.fillText(id===1?'THE WAVE':'NEXT SLIDE',540,386);
 c.font='bold 44px Consolas, monospace';c.fillText(id===1?'3:07 AM':'2 / 347',540,550);
 slideTex.needsUpdate=true;
}
const beamAnchor=v(-.615,.581,.139),screenV=v(.34,1.348,-1.231);
const beam=new T.Group(),beamMats=[];
for(const [spin,strength] of [[.10,.069],[1.29,.042],[-.82,.035]]){
 const side=v(.58*Math.cos(spin),.322*Math.sin(spin),0);
 const a=beamAnchor.clone().lerp(screenV,.018),b=screenV.clone();
 const points=[a.clone().addScaledVector(side,-.018),a.clone().addScaledVector(side,.018),b.clone().sub(side),b.clone().add(side)];
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points.flatMap(i=>i.toArray()),3));g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,1,1,1],2));g.setIndex([0,1,2,1,3,2]);g.computeBoundingSphere();
 const m=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{uFade:{value:0},uStrength:{value:strength}},
 vertexShader:'varying vec2 vBeam; void main(){vBeam=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec2 vBeam;uniform float uFade;uniform float uStrength;void main(){float edge=1.-smoothstep(.10,.5,abs(vBeam.x-.5));float fades=smoothstep(0.,.14,vBeam.y)*(1.-smoothstep(.78,1.,vBeam.y));float op=uFade*uStrength*pow(edge,1.23)*fades;gl_FragColor=vec4(.96,.83,.62,op);}'});
 const mesh=new T.Mesh(g,m);mesh.userData.ndSkip=true;mesh.renderOrder=6;beam.add(mesh);beamMats.push(m);
}
night.add(beam);
const drift=new Float32Array(120),driftBasis=[];
for(let i=0;i<40;i++)driftBasis.push([.10+.83*rand(),(rand()-.5)*.58,(rand()-.5)*.51]);
const specksG=new T.BufferGeometry();specksG.setAttribute('position',new T.BufferAttribute(drift,3));
const dustMap=tex(32,32,(c,w,h)=>{const g=c.createRadialGradient(16,16,0,16,16,15);g.addColorStop(0,'rgba(255,255,230,.94)');g.addColorStop(.42,'rgba(255,255,230,.63)');g.addColorStop(1,'rgba(255,255,230,0)');c.fillStyle=g;c.fillRect(0,0,w,h)});
const specks=new T.Points(specksG,new T.PointsMaterial({size:.008,map:dustMap,color:'#fff5df',opacity:.19,transparent:true,depthWrite:false}));specks.userData.ndSkip=true;specks.frustumCulled=false;night.add(specks);

const world=createGhibliWorld(day,{mood:'golden',seed:tl.seed,pathWidth:2.56});
day.fog.density=.027;
const macadam=mat('#bbaf8b'),curb=mat('#a29f91'),brick=mat('#a38b6a'),teal=mat('#45656a'),tile=mat('#91785f');
box(day,macadam,.23,-.026,-.76,3.14,.058,7.2,false);
for(let j=-6;j<=6;j++){box(day,curb,.18,-.001,j*.51,3.11,.008,.008,false)}
for(let j=-5;j<7;j++)box(day,curb,-1.42,.017,j*.37,.14,.042,.356,true);
box(day,brick,-1.92,1.58,-1.87,1.64,3.15,.51);
box(day,teal,-1.56,.99,-1.603,.66,1.96,.031);
box(day,veneer,-1.54,.078,-1.57,.78,.113,.118);
box(day,veneer,-1.90,1.98,-1.62,1.37,.084,.597);
const panelA=tex(300,140,(c,w,h)=>{c.fillStyle='#324f54';c.fillRect(0,0,w,h);c.strokeStyle='#c6af78';c.lineWidth=4;c.strokeRect(8,8,w-16,h-16);c.fillStyle='#eacb87';c.font='bold 72px Georgia';c.textAlign='center';c.fillText('14',w/2,100)});
plaque(day,solid('#fff',{map:panelA}),-1.48,1.745,-1.563,.21,.10);
for(let j=0;j<5;j++){rbox(day,mat(j%2?'#b27b53':'#927354'),-1.57-.19*(j%2),.115+(j>2?.22:0),-1.20-.33*(j>2),.155,.226,.151,.021)}
const planters=[];
function fern(x,z,sw){const g=new T.Group();g.position.set(x,0,z);day.add(g);add(g,new T.CylinderGeometry(.19,.15,.36,18),tile,0,.18,0);
 for(let i=0;i<15;i++){const t=i*2.3999,sz=.12+rand()*.17;const leaf=add(g,new T.SphereGeometry(1,9,6),mat(i%2?'#648663':'#8b995d'),Math.sin(t)*sz,.47+rand()*.24,Math.cos(t)*sz);leaf.scale.set(.052,.146,.015);leaf.rotation.set(.68*Math.cos(t),t,.69*Math.sin(t))}planters.push(g)}
fern(1.35,-1.70,1);fern(-1.22,-.90,-1);

const gait=planWalk(A,{distance:1.36,frames:114,startFrame:80,zStart:0,lead:'L',smile:.58,armSwing:.31});
const rails=[
 camera([[0,[-.474,1.21,1.57],[-.989,1.148,-.58],42],[53,[-.456,1.216,1.79],[-.944,1.143,-.572],42],[105,[-.413,1.223,1.895],[-.861,1.131,-.545],42]]),
 camera([[106,[.059,1.122,3.97],[.010,1.025,-.23],48],[151,[.199,1.12,3.71],[.156,1.035,-.236],45],[217,[.216,1.13,3.64],[.230,1.036,-.25],44]]),
 camera([[218,[-.245,1.232,2.09],[-.526,1.179,.255],41],[259,[-.267,1.226,2.023],[-.515,1.157,.255],41],[329,[-.326,1.22,1.899],[-.491,1.145,.255],37]])
];
const nightRails=[
camera([[0,[-.478,.641,1.513],[-.449,.649,.50],34],[23,[-.441,.628,1.451],[-.445,.655,.50],34]]),
camera([[24,[-.195,1.23,2.52],[.13,1.058,.156],43],[52,[-.159,1.243,2.43],[.132,1.080,.165],42],[104,[-.127,1.23,2.341],[.139,1.091,.167],42]]),
camera([[105,[.326,1.404,-.073],[.34,1.359,-1.24],91],[129,[.334,1.396,-.128],[.34,1.355,-1.24],91]]),
camera([[460,[-.191,1.238,2.42],[.134,1.094,.151],42],[503,[-.144,1.233,2.342],[.140,1.075,.154],42],[517,[-.138,1.227,2.322],[.136,1.071,.153],41]]),
camera([[518,[.326,1.404,-.073],[.34,1.359,-1.24],91],[575,[.334,1.396,-.133],[.34,1.355,-1.24],91]]),
camera([[576,[-.517,.653,1.571],[-.453,.644,.50],34],[599,[-.4795,.642,1.515],[-.4492,.6487,.50],34]])
];

const blinkAt=(f,fs)=>Math.max(0,...fs.map(x=>pulse(f,x,2.0)));
const epos=(a,t=0)=>a.root.localToWorld(v(0,1.34,t+.08));
function rotatedFacing(a,side,want){
 const w=a.bones['hand'+side],e=a.bones['elbow'+side];
 const axis=w.getWorldPosition(v()).sub(e.getWorldPosition(v())).normalize();
 const proj=t=>t.clone().addScaledVector(axis,-t.dot(axis)).normalize();
 const n=proj(palmNormal(a,side)),dest=proj(want);
 if(n.lengthSq()<.9||dest.lengthSq()<.9)return 0;
 return T.MathUtils.clamp((side==='R'?-1:1)*Math.atan2(n.clone().cross(dest).dot(axis),n.dot(dest)),-1.27,1.29);
}
const handChecks=[];
function gesture(a,driver,pose,side,u,osc,travel,recipient,{x=.345,y=1.215,z=.154}={}){
 if(u<.0001)return driver(pose);
 const s=side==='R'?1:-1, relax=pose.arms[side];
 const opening={...relax,turn:0,pitch:.07*u+.26*osc,wave:(-.13+.27*osc)*u};
 const base={...pose,arms:{...pose.arms,[side]:opening}};
 driver(base);
 const w=a.bones['hand'+side],home=w.getWorldPosition(v());
 const high=a.root.localToWorld(v(s*(x+.032*osc),y+.017*osc,travel+z+.038*osc));
 const pole=a.root.localToWorld(v(s*.605,.875,travel+.075));
 const hand=home.lerp(high,u);
 const shoulder=a.bones['arm'+side].getWorldPosition(v()), elbow=a.bones['elbow'+side].getWorldPosition(v());
 const maxReach=shoulder.distanceTo(elbow)+elbow.distanceTo(w.getWorldPosition(v()))-.020;
 const ray=hand.clone().sub(shoulder),span=ray.length();
 if(span>maxReach-.035){const ramp=Math.min(1,(span-(maxReach-.035))/.07);const cushioned=maxReach-.035+.035*(2*ramp-ramp*ramp);hand.copy(shoulder).addScaledVector(ray,cushioned/span);}
 reachWrist(a,side,hand,pole);
 const toward=recipient.clone().sub(hand);
 toward.y=T.MathUtils.clamp(toward.y,-.11,.12);toward.normalize().add(v(0,.04,.30)).normalize();
 const turn=rotatedFacing(a,side,toward)*Math.min(1,u*1.36);
 const issues=driver({...base,arms:{...base.arms,[side]:{...opening,turn}}});
 issues.push(...reachWrist(a,side,hand,pole));
 handChecks.push({who:a===A?'Ari':a===B?'Bento':'Hana',side,u,align:palmNormal(a,side).dot(toward),hand:hand.toArray()});
 return issues;
}
let current=day,active=dayCast,liveSol=dSolid,currentLook=lD.look;
function street(f,id){
 current=day;active=dayCast;liveSol=dSolid;currentLook=lD.look;
 handChecks.length=0;const issues=[];
 const realize=step(f,197,233),deflate=step(f,223,274),avert=step(f,239,292);
 const aPose=naturalWalkPose({...gait,f}),travel=aPose.travel;
 B.root.position.set(-.444,.004,.258);B.root.rotation.y=-.26;
 A.root.position.set(-1.162,.004,-.716);A.root.rotation.y=1.531;
 Hana.root.position.set(.846,.004,-.662);Hana.root.rotation.y=-.97;
 const ae=epos(A,travel),he=epos(Hana);
 const helead=step(f,149,189);
 const down=v(-.80,.965,1.);
 const bLook=ae.clone().lerp(he,step(f,147,193)).lerp(down,avert);
 const glad=step(f,40,66);
 const bBase={drop:.020+.024*deflate+.003*Math.sin(f*.09),shift:.009-.019*deflate,feet:{L:{z:.007},R:{z:.026}},
  tilt:.008+.077*deflate,twist:.061*realize-.095*avert,pitch:.015+.05*deflate,roll:-.015+.071*avert,
  blink:Math.max(blinkAt(f,[14,49,89,129,163,211,285,319]),.94*pulse(f,251,4.1)),
  smile:.015+(.65*glad)*(1-realize),
  arms:{L:{raise:-.233,bend:.155,swing:.048},R:{raise:-.211,bend:.161,swing:.045}}};
 const bPose=attentionPose(B,bBase,bLook,f,{start:0,delay:0,duration:16});
 bPose.pitch+=.09*deflate;
 const bu=step(f,48,84)*(1-step(f,222,267));
 const ba=(Math.sin((f-78)*.225)+.19*Math.sin((f-78)*.40))*step(f,61,80)*(1-step(f,96,124));
 issues.push(...gesture(B,db,bPose,'L',bu,ba,0,ae.clone().lerp(he,step(f,151,191)).lerp(v(-.54,1.17,1.05),.56*realize),{x:.365,y:1.244-.049*realize,z:.168-.047*realize}));
 for(const [m,i] of B.morphs.get('Smile')??[]) if(deflate>0) m.morphTargetInfluences[i]=-.29*deflate;
 aPose.blink=blinkAt(f,[4,65,111,151,202,243,292]);
 aPose.smile=.38+.20*step(f,165,205);
 const aFace=attentionPose(A,aPose,he,f,{start:0,delay:0,duration:21});
 aFace.pitch+=.15*pulse(f,191,7)-.052*pulse(f,205,10);
 const au=step(f,8,27)*(1-step(f,48,75));
 const ag=(Math.sin((f-30)*.28)+.12*Math.sin((f-30)*.43))*step(f,16,31)*(1-step(f,40,57));
 issues.push(...gesture(A,da,aFace,'L',au,ag,travel,he,{x:.294,y:1.359,z:.207}));
 const hp={drop:.023+.006*pulse(f,191,12)+.002*Math.sin(f*.075),shift:.012-.013*helead,feet:{L:{z:-.016},R:{z:.020}},
  tilt:.012-.035*helead,pitch:-.019,roll:.036*helead,twist:-.07*helead,
  blink:blinkAt(f,[25,92,129,161,190,239,304]),smile:.025+.73*helead,arms:{L:{raise:-.225,bend:.146,swing:.031},R:{raise:-.244,bend:.156,swing:.042}}};
 const ha=attentionPose(Hana,hp,v(.98,1.14,.06).lerp(ae,helead),f,{start:121,delay:6,duration:26});
 ha.pitch+=.12*pulse(f,200,8)-.044*pulse(f,214,9);
 const hu=.86*step(f,176,196)*(1-step(f,212,239));
 const hw=.67*Math.sin((f-190)*.26)*step(f,188,198)*(1-step(f,211,230));
 issues.push(...gesture(Hana,dh,ha,'L',hu,hw,0,ae,{x:.334,y:1.199,z:.145}));
 world.update(f/30);
 rails[id](P,f);
 current.updateMatrixWorld(true);
 const lookAt=id===0?ae.clone().lerp(v(-.85,1.20,-.52),.09):id===1?ae.clone().lerp(he,.42):epos(B).clone().lerp(v(-.58,1.17,.29),.20);
 currentLook.focus=-lookAt.applyMatrix4(P.matrixWorldInverse).z;
 return issues;
}

function stage(f){
 const shot=tl.shots.findIndex(k=>f>=k.start&&f<k.end);
 if(shot>=3&&shot<=5)return street(f-130,shot-3);
 current=night;active=nightCast;liveSol=nSolid;currentLook=lN.look;
 handChecks.length=0;
 const pre=f<130, k=pre?f:f-460, on=pre?step(f,49,55):step(f,497,504)*(1-step(f,573,582));
 const wake=pre?step(f,50,64):step(f,500,518),gaze=pre?step(f,63,84):step(f,501,519);
 const doze=pre?step(f,20,45)*(1-wake):.64*(1-step(f,487,512));
 const resigned=pre?0:step(f,466,488);
 B0.root.position.set(.239,.012,.154);B0.root.rotation.y=-.109;
 const issues=d0({drop:.253+.007*Math.sin(k*.084)+.009*resigned,shift:-.009+.011*wake,
  feet:{L:{z:.40},R:{z:.36,out:.022}},tilt:.168+.068*doze-.119*wake+.029*resigned,twist:-.10*gaze,
  yaw:-.055-.48*gaze+.13*resigned,pitch:.162+.242*doze-.313*wake+.064*resigned+.023*Math.sin(k*.096),roll:.043+.075*doze-.092*wake+.018*Math.sin(k*.061),
  blink:Math.min(.97,Math.max(.90*doze,blinkAt(f,[19,54,85,119,474,500,516,550]))),
  smile:0,
  arms:{L:{raise:-.30,bend:.31+.035*wake,swing:.24},R:{raise:-.28,bend:.26+.06*wake,swing:.31+.044*wake}}});
 for(const [m,i] of B0.morphs.get('Smile')??[]) m.morphTargetInfluences[i]=-.24-.11*resigned;
 lens.color.set('#637988').lerp(new T.Color('#f3edc6'),on);projectKey.intensity=on*2.97;
 slideMat.opacity=on;beamMats.forEach(m=>m.uniforms.uFade.value=on);specks.visible=on>.03;
 drawSlide(pre?1:2);
 for(let i=0;i<40;i++){
  const [j,u,w]=driftBasis[i],mid=beamAnchor.clone().lerp(screenV,j);
  drift.set([mid.x+j*u+.019*Math.sin(f*.052+i),mid.y+j*w+.028*Math.sin(f*.069+i*2),mid.z+.08*Math.cos(f*.06+i)],3*i);
 }
 specksG.attributes.position.needsUpdate=true;warm.intensity=.56+.15*on;
 const ni=shot<3?shot:shot-3;
 nightRails[ni](P,f);current.updateMatrixWorld(true);
 const focus=(ni===0||ni===5)?v(-.448,.521,.506):(ni===2||ni===4)?slide.position.clone():v(.224,1.24,.23);
 currentLook.focus=-focus.applyMatrix4(P.matrixWorldInverse).z;
 return issues;
}

window.inspectFrame=f=>{
 const issues=[...stage(f),...inspectMeshSet(active,liveSol),...inspectBlocking({humans:active,blockers:liveSol})];
 for(const {actor} of active)issues.push(...inspectHands(actor));
 return issues;
};
window.samplePlants=()=>active.flatMap(({actor,name})=>Object.entries(actor.plants||{}).map(([side,{lift}])=>({name,side,lift,point:actor.bones['foot'+side].getWorldPosition(v()).toArray(),distance:P.position.distanceTo(actor.root.position)})));
window.renderFrame=f=>{stage(f);post.render(current,P,currentLook)};
window.previewMetrics=f=>{stage(f);return JSON.parse(JSON.stringify(handChecks))};
window.ready=true;