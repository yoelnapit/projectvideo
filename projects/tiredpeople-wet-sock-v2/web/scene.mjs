import * as T from './lib/three.module.js';
import {loadActor} from './glb-actor.js';
import {raniDriver,reachWrist,palmNormal,inspectHands,standingPose,blinkAt} from './rani-motion.js';
import {storybookLight} from './anime-look.js';
import {paintedVista,makeGhibliSkyTex} from './ghibli-env.js';
import {createFinish} from './finish.js';
import {createContactShadows} from './contact-shadow.js';
import {inspectBlocking,inspectMeshSet,motionAudit,humanVolumes,inspectStageClearance} from './stage-clearance.js';
import {dressCast,inspectNeckline} from './cast-design.js';
import {validatePerformance} from './gesture.js';
import {events as E, benchmark, chairDetails, poseOnTile, shoeV2} from './sock-choreography.mjs';
import {stageThinWater,wetTileSurface} from './wet-tile.mjs';

const TL=await(await fetch('timeline.json')).json(), W=+(new URLSearchParams(location.search).get('w')||1080),H=Math.round(W*16/9);
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),q=()=>new T.Quaternion();
const ss=(f,a,b)=>T.MathUtils.smootherstep(f,a,b), l=T.MathUtils.lerp, pi=Math.PI,gs=(f,x,c)=>Math.exp(-(((f-x)/c)**2));
const S=new T.Scene(),R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(W,H,false);document.body.appendChild(R.domElement);
const C=new T.PerspectiveCamera(45,W/H,.021,34), post=createFinish(R,W,H);
const L=storybookLight(S,R,{mood:'golden',span:2.75,mapSize:1536});
L.key.position.set(-2.25,4.09,3.5);L.key.target.position.set(.17,.39,.09);L.key.color.set('#ffe2b9');L.key.intensity=2.15;
L.key.shadow.bias=-.00019;L.key.shadow.normalBias=.013; L.fill.color.set('#e4eeee');L.fill.groundColor.set('#8b5f44');L.fill.intensity=.89;
L.rim.color.set('#ffe1b4');L.rim.intensity=.41;L.bounce.intensity=.21;L.look.inkStrength=.14;L.look.creaseStrength=.155;L.look.cinf=.66;L.look.film=.24;L.look.vig=.16;
S.background=new T.Color('#c4b49e');
let seed=69904; const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function textu(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;}
function nTex(bg,linear=false){
 return textu(192,144,(k,w,h)=>{
  k.fillStyle=bg;k.fillRect(0,0,w,h);
  for(let i=0;i<3400;i++){k.fillStyle=i%3?'rgba(73,47,23,.085)':'rgba(255,241,217,.13)';k.fillRect(rnd()*w,rnd()*h,linear?1+rnd()*37:1+rnd()*6,.4+rnd()*1.1);}
  for(let i=0;i<8;i++){const y=rnd()*h;k.strokeStyle='rgba(92,61,49,.10)';k.beginPath();k.moveTo(-11,y);k.bezierCurveTo(60,y+7,111,y-4,203,y);k.lineWidth=.64;k.stroke();}
 });
}
const mat=(c,r=.84,o={})=>new T.MeshStandardMaterial({color:c,roughness:r,...o});
const group=(x,y,z,p=S)=>{const g=new T.Group();g.position.set(x,y,z);p.add(g);return g;};
const mesh=(g,m,x,y,z,p=S,cast=true)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=cast;o.receiveShadow=true;p.add(o);return o;};
function round(w,h,d,rad){
 const g=new T.BoxGeometry(w,h,d,4,4,4),p=g.attributes.position,n=g.attributes.normal,e=[w/2,h/2,d/2],r=Math.min(rad,...e.map(x=>x*.97)),inr=e.map(x=>x-r);
 for(let i=0;i<p.count;i++){const a=[p.getX(i),p.getY(i),p.getZ(i)],b=a.map((t,j)=>Math.max(-inr[j],Math.min(inr[j],t))),u=v(...a).sub(v(...b)).normalize();p.setXYZ(i,b[0]+r*u.x,b[1]+r*u.y,b[2]+r*u.z);n.setXYZ(i,u.x,u.y,u.z);}
 return g;
}
const box=(w,h,d,m,x,y,z,p=S,k=.007)=>mesh(k?round(w,h,d,k):new T.BoxGeometry(w,h,d),m,x,y,z,p);
const sp=(r,m,x,y,z,p=S)=>mesh(new T.SphereGeometry(r,18,14),m,x,y,z,p);
const cy=(t,b,h,m,x,y,z,p=S,k=24)=>mesh(new T.CylinderGeometry(t,b,h,k),m,x,y,z,p);
function tube(a,r,m,p=S){return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(a.map(x=>Array.isArray(x)?v(...x):x)),Math.max(16,a.length*3),r,7,false),m,0,0,0,p);}
function rod(a,b,r,m,p=S){const d=b.clone().sub(a),o=cy(r,r,d.length(),m,...a.clone().lerp(b,.5).toArray(),p,12);o.quaternion.setFromUnitVectors(v(0,1,0),d.normalize());return o;}
const oak=mat('#e6bd97',.80,{map:nTex('#a47955',true)}), dark=mat('#775b45',.78,{map:nTex('#c2a18b',true)});
const plaster=mat('#ceb99b',.92,{map:nTex('#e7dcca')}), shade=mat('#c9b5a2',.86), ridge=mat('#ead0a5',.85), brass=mat('#b38962',.35,{metalness:.62}), woodLine=mat('#7d6455',.9);
const tileM=['#b89475','#bf997b','#c9a282','#a98261','#c8a07b','#c19b75'].map(c=>mat(c,.84,{map:nTex('#e0cab6')}));
const floor=box(5.0,.074,5.7,mat('#987760',.97),0,-.047,.20);
for(let z=-6;z<=8;z++)for(let x=-6;x<=6;x++){
 const o=box(.354,.014,.355,tileM[(rnd()*tileM.length)|0],x*.363,-.008,z*.363);
 o.rotation.y=.0018*(rnd()-.5);
}
const fY=0, bx=-1.081,bz=.412,workZ=-1.105;
box(4.99,1.183,.144,plaster,.005,.585,workZ);
box(4.99,1.232,.144,plaster,.005,2.551,workZ);
box(1.63,.909,.144,plaster,-1.70,1.649,workZ);
box(1.64,.909,.144,plaster,1.673,1.649,workZ);
box(.127,3.4,5.62,plaster,-2.38,1.7,.20);box(.127,3.4,5.62,plaster,2.5,1.7,.20);
const win=group(.027,1.655,-.999);
for(const x of [-.864,.864])box(.071,.963,.075,oak,x,0,0,win);
for(const y of [-.463,.462])box(1.798,.074,.076,oak,0,y,0,win);
box(.030,.875,.055,ridge,0,0,.012,win);box(1.68,.033,.052,ridge,0,.04,.012,win);
box(1.85,.058,.205,oak,.027,1.158,-.953);
const view=paintedVista({mood:'golden',seed:77,width:7.95,height:3.30});view.position.set(.19,.48,-3.82);S.add(view);
const sky=mesh(new T.PlaneGeometry(10,5),new T.MeshBasicMaterial({map:makeGhibliSkyTex('golden')}),.18,1.99,-4.39,S,false);sky.userData.ndSkip=true;
const cabinet=mat('#eee2bc',.86,{map:nTex('#709179',true)}),railM=mat('#d0d9bd',.85,{map:nTex('#5c7d68',true)});
const marble=mat('#d7d8c1',.44,{map:nTex('#e7dec9')});
const edges=mat('#567065',.90);
const cab=group(.195,.0,-.960);
const blocked=[];
function record(o,k){o.geometry.computeBoundingBox();const b=o.geometry.boundingBox;blocked.push({node:o,min:b.min.toArray(),max:b.max.toArray(),name:k});}
const cabBase=box(2.16,.749,.547,railM,0,.395,0,cab);record(cabBase,'cabinet front clearance');
const counter=box(2.229,.058,.641,marble,0,.795,0,cab,.016);record(counter,'kitchen counter');
for(const cx of [-.80,-.272,.262,.796]){
 box(.509,.540,.039,cabinet,cx,.346,.303,cab);
 box(.453,.478,.015,railM,cx,.350,.326,cab,.013);
 box(.415,.446,.024,cabinet,cx,.350,.331,cab,.014);
 box(.504,.129,.048,cabinet,cx,.684,.302,cab);
 const h=cx+.09*(Math.sign(cx));
 box(.130,.016,.018,brass,h,.695,.345,cab,.005);
 box(.133,.017,.017,brass,h,.529,.350,cab,.005);
}
box(2.115,.063,.090,edges,0,.038,.254,cab);box(2.209,.016,.061,ridge,0,.784,.322,cab,.004);
const sink=group(.561,.826,-.923);
const sinkMetal=mat('#a6ada0',.39,{metalness:.59}), sinkInside=mat('#657c74',.44);
box(.626,.014,.342,sinkMetal,0,.013,0,sink,.022);
box(.495,.014,.253,sinkInside,0,.020,0,sink,.020);
box(.461,.008,.226,sinkMetal,0,.020,0,sink,.014);
cy(.032,.036,.081,brass,-.037,.058,-.145,sink);
tube([[-.037,.069,-.145],[-.037,.22,-.148],[-.037,.279,-.136],[-.037,.293,-.047],[-.037,.257,-.017]],.019,brass,sink);
rod(v(.006,.065,-.143),v(.056,.094,-.142),.008,brass,sink);
const basket=group(1.163,.827,-.850);
cy(.162,.126,.092,mat('#c08554'),0,.048,0,basket);
for(let j=0;j<5;j++)cy(.165-j*.005,.165-j*.005,.006,brass,0,.097-j*.015,0,basket);
for(let j=0;j<7;j++){const a=j*1.39,fruit=sp(.038+rib(j)*.008,mat(j%2?'#cc8745':'#b97438'),.107*Math.cos(a),.104,.098*Math.sin(a),basket);fruit.scale.set(1,.92,1);}
function rib(x){ return rnd(); }
const mug=group(-.525,.826,-.841);
for(let j=0;j<2;j++){
 cy(.05,.039,.081,mat(j?'#9ca897':'#d5bb96',.44),j*.136,.042,0,mug);
 tube([[.044+j*.136,.073,.012],[.081+j*.136,.066,.020],[.081+j*.136,.032,.020],[.043+j*.136,.019,.012]],.006,brass,mug);
}
const towel=box(.252,.268,.016,mat('#be977e',.86,{map:nTex('#edd8bd')}),.790,.652,-.603);
towel.rotation.z=.076;
box(.257,.014,.025,mat('#bd765e'),towel.position.x,.543,towel.position.z);
const st=group(bx,.0,bz);
const bedSeat=.332;
const stool=box(.619,.047,.296,oak,0,bedSeat-.024,-.214,st,.018);
record(stool,'wood stool');
for(const x of [-.234,.234])for(const z of [-.191,.191])rod(v(x,.297,z*.736-.212),v(x*1.097,.001,z*.78-.212),.019,dark,st);
for(const zz of [-.195,.195])rod(v(-.212,.104,zz),v(.214,.104,zz),.012,oak,st);
const napkin=box(.359,.022,.126,mat('#997963',.935,{map:nTex('#cfb090')}),-.084,.337,-.189,st,.013);
const lightCeramic=mat('#9ea88d',.64);
const vase=cy(.153,.131,.41,lightCeramic,1.719,.224,-.69);cy(.162,.15,.058,ridge,1.719,.440,-.69);
const lobbyProps=group(1.74,.49,-.69);
for(let i=0;i<7;i++){const x=(rnd()-.5)*.299,y=.16+rnd()*.27,z=(rnd()-.5)*.29;
 rod(v(0,0,0),v(x,y,z),.0044,edges,lobbyProps);
 for(let j=0;j<2;j++){const a=sp(.067,mat((i+j)%2?'#647b5e':'#9e9d69'),x*.73+(j-.5)*.058,y*.76,z*.76,lobbyProps);a.scale.set(1,.24,.59);a.rotation.z=(j-.5)*1.2;}}


const B=await loadActor(S,'./Bento-V7.glb');const bones=B.bones;
const cast=[{actor:B,name:'Bento-0'}];validatePerformance(TL,cast.map(p=>p.name)); dressCast(cast,{original:true});
const hidden=B.meshes.filter(m=>/^(OatSock|BootSole|BootLeather|BootTrim|BootLace|BuckleBrass)$/.test(m.material?.name));
if(hidden.length<4)throw Error('Did not find the original closed footwear');
for(const m of hidden)m.visible=false;
L.finish(B.root,{bands:5});
const drive=raniDriver(B),j=k=>bones[k].getWorldPosition(v());
const socks={},bare={};
const knit=textu(256,256,(d,w,h)=>{
 d.fillStyle='#f2e5c9';d.fillRect(0,0,w,h);
 for(let i=0;i<128;i++){
  const x=i*2; d.fillStyle=i%2?'rgba(92,76,55,.15)':'rgba(255,255,241,.33)';d.fillRect(x,0,.60,h);
  for(let j=0;j<12;j++){d.fillStyle='rgba(86,78,56,.08)';d.fillRect(x+(j%2)*.32,j*22+i%4,.62,1.2);}
 }
 for(let y=234;y<240;y++){d.fillStyle='#8ca3a1';d.fillRect(0,y,w,1);}
 d.fillStyle='#aeb8ac';d.fillRect(0,228,w,2);
 for(let j=0;j<8000;j++){d.fillStyle=j%2?'rgba(116,94,63,.09)':'rgba(255,252,226,.24)';d.fillRect(rnd()*w,rnd()*h,.6,.99);}
});
knit.flipY=true;
const skinM=mat('#d4a081',.85);
const dryColor=new T.Color('#fbefdf'),wetColor=new T.Color('#53666c');
const N=32;
const guide=shoeV2();
function footGeometry(side,shaped=true){
 const sg=side==='L'?-1:1,rows=[],verts=[],uv=[],inds=[],colors=[];
 for(let i=0;i<guide.length;i++){
  const a=guide[i],nx=i===0?a:guide[i-1], n2=guide[Math.min(guide.length-1,i+1)];
  const t=v(0,n2[0]-nx[0],n2[1]-nx[1]).normalize();
  const ny=t.z,nz=-t.y;
  const out=[];
  for(let k=0;k<N;k++){
   const h=Math.PI*2*k/N,xx=Math.cos(h),rs=Math.sin(h);
   const oval=1+(.036*Math.cos(h*3)+.023*Math.sin(h*5))*ss(i,9,16);
   const x=(a[2]*xx+.004*sg*ss(i,9,15))*oval*(shaped?1:.895);
   let y=Math.max(shaped?-.0847:-.0851,a[0]+a[3]*rs*ny*(shaped?1:.89));
   if(shaped&&i>=8&&i<=14){const sole=ss(-rs,.44,.91)*(i===8?.54:i===14?.76:1); y=l(y,-.0847,sole);}
   const z=a[1]+a[3]*rs*nz*(shaped?1:.92);
   out.push(v(x,y,z));verts.push(x,y,z);uv.push(k/N,i/(guide.length-1));colors.push(1,1,1);
  }
  rows.push(out);
  if(i>0)for(let k=0;k<N;k++){
   const a0=(i-1)*N+k,b0=(i-1)*N+(k+1)%N,c0=i*N+k,d0=i*N+(k+1)%N;
   inds.push(a0,b0,c0,b0,d0,c0);
  }
 }
 for(let k=1;k<N-1;k++)inds.push((guide.length-1)*N,(guide.length-1)*N+k+1,(guide.length-1)*N+k);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(inds);g.computeVertexNormals();
 return {g,rows};
}
S.updateMatrixWorld(true);
const denim=B.meshes.find(m=>m.material?.name==='Bento washed indigo denim');
const bind=denim.bindMatrix.clone();
for(const side of ['L','R']){
 const bone=bones['foot'+side],shin=bones['shin'+side];const ft=denim.skeleton.bones.indexOf(bone),sh=denim.skeleton.bones.indexOf(shin);
 if(ft<0||sh<0)throw Error('Missing true sock anchor');
 const foot=bone.matrixWorld.clone();
 for(const mode of ['sock','skin']){
  const shaped=mode==='sock',{g,rows}=footGeometry(side,shaped);
  const p=g.attributes.position,si=[],we=[];
  for(let i=0;i<p.count;i++){
   const original=v().fromBufferAttribute(p,i);
   const world=original.clone().applyMatrix4(foot);
   // Sock upper transitions to the shin. The sole stays entirely foot-weighted.
   const blend=ss(original.y,.046,.177);
   si.push(ft,sh,0,0);we.push(1-blend,blend,0,0);
   p.setXYZ(i,world.x,world.y,world.z);
  }
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(si,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(we,4));
  const m=shaped?mat('#ffffff',.96,{map:knit,vertexColors:true,side:T.DoubleSide}):skinM;
  const skin=new T.SkinnedMesh(g,m);
  skin.name='isolated-'+mode+'-'+side;skin.bind(denim.skeleton,bind);skin.frustumCulled=false;skin.castShadow=skin.receiveShadow=true;S.add(skin);
  (shaped?socks:bare)[side]={m:skin,rows,full:g.index.count,material:m,cut:0,previous:null};
 }
}
const uvB=socks.L.m.geometry.attributes.uv;
function moisture(o,level, side, prop=false){
 if(o.previous===level)return;
 o.previous=level;
 const attr=o.m.geometry.attributes.color,rows=o.rows;
 for(let i=0;i<attr.count;i++){
  const row=Math.floor(i/N),k=i%N,X=rows[row][k].x,y=rows[row][k].y,z=rows[row][k].z;
  const d=side==='L'?1:-1;
  const surge=Math.sin(i*.63)*.017+Math.cos(y*224+z*28)*.011;
  const w=(1-ss(y+X*.67*d+surge,.007+level*.023,.038+level*.024))*ss(z+surge,.018,.075+.022*(1-level));
  const toe=gs(z,.118,.089)*(.38+.62*ss(-y,-.022,.061));
  const wear=Math.min(1,Math.max(w,toe*.65)*level*.93);
  const n=Math.sin(i*13.56)*.018;
  const c=dryColor.clone().lerp(wetColor,wear).multiplyScalar(1+n);
  attr.setXYZ(i,c.r,c.g,c.b);
 }
 attr.needsUpdate=true;
}
function sliceSock(o,ring){
 const j=Math.max(0,Math.min(guide.length-2,Math.floor(ring)));
 const start=j*N*6;o.m.geometry.setDrawRange(start,o.full-start);o.cut=j;
}
function pat(m,ring,i){
 const index=Math.min(guide.length-1,Math.max(0,Math.round(ring)))*N+(i+N)%N;
 return m.localToWorld(m.getVertexPosition(index,v()));
}
const rimWet=mat('#788382',.93),rimClean=mat('#e4ddd0',.99);
const collar=socks.L;
const seam=mesh(new T.TorusGeometry(.037,.0048,9,24),rimWet,0,0,0,S);
const sockShadow=createContactShadows(2,{width:.29,depth:.326,opacity:.50,spreadHeight:.132});
for(const c of sockShadow)S.add(c.mesh);
function floatingCloth(name,wet){
 const {g,rows}=footGeometry('L',true);
 const m=mat('#fffefa',.97,{map:knit,vertexColors:true,side:T.DoubleSide});
 const prop=group(0,0,0), raw=mesh(g,m,0,0,0,prop);
 raw.name=name;
 const a={m:raw,rows,full:g.index.count,material:m,previous:null};
 moisture(a,wet?1:0,'L',true);
 const pos=g.attributes.position;
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
  pos.setXYZ(i,x*(.92+.12*Math.sin(i*.49)),y*.78+.011*Math.sin(z*42+x*46),z*.83);
 }
 pos.needsUpdate=true;g.computeVertexNormals();
 return {prop,raw,rim:v(0,.144,-.009)};
}
const discarded=floatingCloth('previous damp sock',true), fresh=floatingCloth('new clean replacement',false); discarded.raw.material.color.set('#c6c8b8');
const tile=v(0,0,.083),water2=stageThinWater(S,R,tile,TL.fps); const arc=water2.arc; wetTileSurface(tileM,tile);
const F={wetL:30,landL:35,cutFace:77,change:133,off:175,grabFresh:183,toe:204,onto:229,back:243,leftAcross:308,wetR:350,landR:355,endReveal:395,finish:459};
const dirKer=v(0,0,1);
const pinchMesh=B.meshes.find(m=>m.material?.name==='SoftPeach'||m.material?.name==='SoftPeach coat');
const grip={};
if(!pinchMesh)throw Error('Hand mesh was not loaded');
for(const side of ['L','R']){
 const w=bones['hand'+side],n=w.getWorldPosition(v()),long=w.position.clone().normalize();
 const thumb=v(0,0,1).addScaledVector(long,-long.z).normalize(),normal=long.clone().cross(thumb).multiplyScalar(side==='R'?1:-1);
 const candidates=[[Infinity,-1],[Infinity,-1]],a=pinchMesh.geometry.attributes.position;
 for(let i=0;i<a.count;i++){
  const local=v().fromBufferAttribute(a,i).sub(n),l=local.dot(long),u=local.dot(thumb),d=local.dot(normal);
  if(l<0||l>.120||Math.abs(u)>.067||Math.abs(d)>.043)continue;
  [[.051,.049,.013],[.085,.017,.018]].forEach(([Y,X,Z],k)=>{const cost=(Y-l)**2+(X-u)**2+(Z-d)**2;if(cost<candidates[k][0])candidates[k]=[cost,i];});
 }
 if(candidates.some(x=>x[1]<0))throw Error('Cannot find native pressure pad');
 grip[side]=candidates.map(x=>x[1]);
}
const finger=(s,i)=>pinchMesh.localToWorld(pinchMesh.getVertexPosition(grip[s][i],v()));
const handMid=s=>finger(s,0).lerp(finger(s,1),.51);
function setFeet(f,chair){
 const event=F;
 if(chair) return {L:{z:.226,lift:.237+ .013*gs(f,178,8),pitch:-.28+.065*ss(f,211,229),out:.064},R:{z:.386,lift:0,pitch:0,out:.039}};
 if(f<F.change){
   const a=ss(f,7,event.landL),off=ss(f,48,73), lift=.083*Math.sin(pi*a)**2 + .112*off - .023*ss(f,106,130);
   return { L:{z:l(-.448,-.028,a)-.111*off,lift,pitch:.10*Math.sin(pi*a)**2-.17*off,out:.009},
     R:{z:-.321,lift:0,pitch:0,out:.015}};
 }
 const hover=ss(f,248,273),across=ss(f,286,event.leftAcross),trail=ss(f,322,event.landR),fuzz=ss(f,376,393);
 return {L:{z:l(-.435,-.04,hover)+.335*across,lift:.149*hover*(1-across),pitch:-.11*hover*(1-across),out:.010},
    R:{z:l(-.321,-.030,trail)-.207*fuzz,lift:.095*Math.sin(pi*trail)**2+.144*fuzz*(1-ss(f,400,416)),pitch:.119*Math.sin(pi*trail)**2-.146*fuzz*(1-ss(f,400,416)),out:.007}};
}
function bendPose(f,master=f){
 const chair=master>=E.bench&&master<E.back;
 const motionIdle=standingPose(B,master,{fps:TL.fps,seed:TL.seed,index:0});
 if(!chair){
  B.root.position.set(0,0,0);B.root.rotation.y=0;
  const custom=[15,55,101,129,382,417,461,520,550,607,636].reduce((t,k)=>Math.max(t,gs(master,k,k===607?4:2.8)),0);
  const blink=Math.max(.44*blinkAt(master/TL.fps),custom);
  const pose=poseOnTile(master,motionIdle,blink,v);
  const issues=drive(pose);S.updateMatrixWorld(true);
  return {issues,chair:false,head:bones.head.localToWorld(v(0,.156,.089)),root:B.root.position.clone(),units:pose.feet};
 }
 const ft=setFeet(f,true);
 const control=chairDetails(master);
 ft.L.z=control.z;ft.L.lift=.007+(ft.L.lift-.008)*control.lift;ft.L.pitch*=control.lift;
 const later=false;
 const anticipate=ss(f,4,28),first=gs(f,43,9),damp=ss(f,46,74),double=gs(f,358,10),defeat=ss(f,378,426);
 const over=ss(f,247,307),snap=ss(f,357,388),out=ss(f,411,446);
 const changeFocus=gs(f,160,17)+.72*gs(f,220,22);
 const micro=standingPose(B,f,{fps:TL.fps,seed:TL.seed,index:0});
 const quiet=ss(f,421,446);
 const blink=Math.max(.51*blinkAt(f/TL.fps),[27,53,109,155,199,252,323,366,422,443].reduce((z,p)=>Math.max(z,gs(f,p,2.6)),0));
 const attitude=chair?'focused':defeat>.56?'tired':Math.max(first,double)>.60?'surprised':damp>.55?'concerned':'neutral';
 const center=chair?bx:0;
 B.root.position.set(center,0,chair?bz:0);B.root.rotation.y=chair?.083:0;
 const stage={
  feet:ft, frame:f, drop:chair?.292+.007*changeFocus:later?.024+.071*over+.052*double+.018*defeat:.028+.039*anticipate+.041*damp,
  tilt:chair?.65+.047*changeFocus:later?.060+.16*over+.090*double-.087*out:.07+.13*anticipate+.18*first+.10*damp,
  shift:chair?-.041+.012*ss(f,169,185):later?-.021+.042*ss(f,300,343)-.027*double:.011-.044*anticipate+.048*damp,
  travel:chair?-.102:later?-.318+.296*over+.088*trailCurve(f):-.303+.210*anticipate-.025*damp,
  twist:chair?-.176-.033*changeFocus:later?-.124*over+.140*snap:.074-.133*damp,
  pelvisYaw:chair?-.087:later?.035*over:0,
  pelvisRoll:chair?.033:later?-.049*over+.068*double:-.029*anticipate+.054*first,
  yaw:chair?-.30:later?-.154*over+.232*snap-.059*out+quiet*.52*micro.yaw:-.096-.25*damp,
  pitch:chair?.608:later?.164+.31*over+.34*snap-.50*out:.105+.13*anticipate+.32*first+.245*damp,
  roll:chair?.081:later?-.079*over+.090*snap-.065*defeat+quiet*.64*micro.roll:.04+.089*first+.056*damp,
  smile:chair?0:.17*(1-ss(f,22,39)), emotion:attitude,blink,gaze:chair?[-.39,-.43]:later?[-.31*over+.42*snap,-.34*over-.34*snap+.48*out]:[-.30*damp,-.34*first-.46*damp],
  arms:{
    L:chair?{swing:.594,bend:.744,raise:.13,turn:.14,wave:.14,pitch:.012,gesture:'pinch',weight:.9}:{swing:.032+.14*first+.135*over,bend:.22+.37*first+.12*over,raise:.012+.095*first+.09*over,turn:.05+over*.12,wave:.06,gesture:'rest'},
    R:chair?{swing:.56,bend:.80,raise:.16,turn:.21,wave:.21,pitch:-.07,gesture:'pinch',weight:.87}:{swing:.052+.115*first+.20*over,bend:.25+.31*first+.13*over,raise:.022+.090*first+.08*over,turn:.05+over*.09,wave:.08,gesture:'rest'},
  }
 };
 const issues=drive(stage);S.updateMatrixWorld(true);
 return {issues,chair,head:bones.head.localToWorld(v(0,.156,.089)),root:B.root.position.clone(),units:ft};
}
function trailCurve(f){return ss(f,323,357)-.4*ss(f,364,390);}
const restCloth=v(bx-.029,.034,bz+.338);
const newAt=v(bx+.225,.370,bz-.09);
function F0(){return .026}
const events=[];
function arrange(f,base,master=f){
 const chair=base.chair;
 let ring=0, overlay=false, tissue=true,wL=ss(master,E.wetLeft+1,E.wetLeft+8)*(1-ss(f,F.toe-3,F.toe));
 if(chair){
  if(f<F.off){ring=15*(ss(f,146,173));overlay=f>=145;}
  else if(f<F.toe){ring=15;tissue=false;overlay=true;}
  else {ring=15*(1-ss(f,F.toe,F.onto));overlay=f<F.onto-1;}
 }
 const active=(chair&&f>=F.toe)||(f>=F.back);
 if(active)wL=0;
 sliceSock(socks.L,ring);socks.L.m.visible=tissue;
 bare.L.m.visible=overlay;
 bare.R.m.visible=false;socks.R.m.visible=true;
 moisture(socks.L,wL,'L');moisture(socks.R,ss(master,E.wetRight+1,E.wetRight+8),'R');
 seam.visible=chair&&overlay&&tissue&&ring<14.6;
 const phase=chair?ss(f,F.toe-2,F.onto):0;
 const cuff=pat(socks.L.m,ring,0).lerp(pat(socks.L.m,ring,16),.5);
 if(seam.visible){
  const foot=bones.footL.getWorldQuaternion(q());
  seam.position.copy(cuff);seam.quaternion.copy(foot).multiply(q().setFromAxisAngle(v(1,0,0),ring<8?pi/2:0));
  seam.material=active?rimClean:rimWet;
  seam.scale.set(.98+.12*gs(ring,5.2,4),1,.84);
 }
 const toeCenter=pat(socks.L.m,15,0).lerp(pat(socks.L.m,15,16),.5);
 const nextRest=v(newAt.x,newAt.y,newAt.z);
 const leftWrist=j('handL'),rightWrist=j('handR');
 const dampProp=f>=F.off, heldOld=f>=F.off&&f<=186, heldNew=chair&&f>=190&&f<F.toe;
 discarded.prop.visible=dampProp;
 fresh.prop.visible=((!active&&!chair)||chair&&f<F.toe);
 fresh.prop.position.copy(nextRest);fresh.prop.rotation.set(1.52,-.23,-.28,'YXZ');
 let goals={}, distances={},late=false;
 if(chair){
  if(f< F.off){
   const wag=ss(f,136,147);
   const primary=pat(socks.L.m,Math.min(ring,14),16).lerp(cuff,.12).add(v(-.010,.033,-.011));
   const assist=pat(socks.L.m,Math.min(ring+1,15),6).add(v(.036,.046,.002));
   goals={L:{p:primary,weight:wag},R:{p:j('shinL').clone().add(v(.051,.090,.033)),weight:wag*.72}};
  }else if(f<=188){
   const feel=ss(f,178,186);
   const atToe=pat(socks.L.m,14,16).lerp(pat(socks.L.m,14,0),.063).add(v(-.010,.033,-.011));
   const lower=atToe.clone().lerp(restCloth.clone().add(v(0,.071,.0)),feel);
   const weight=1-ss(f,177,188);
   goals={L:{p:lower,weight},R:{p:j('shinL').clone().add(v(.051,.090,.033)),weight:weight*.72}};
  }else if(f< F.toe){
   const carry=ss(f,189,201),p=nextRest.clone().lerp(toeCenter.clone().add(v(-.012,.037,.018)),carry);
   goals={L:{p,weight:carry*.95},R:{p:j('shinL').clone().add(v(.051,.090,.033)),weight:carry*.68}};
  }else{
   const heal=ss(f,F.toe,F.toe+7);
   const a=1-ss(f,F.onto+1,F.onto+11);
   const touch=pat(socks.L.m,Math.max(ring,1),15).lerp(cuff,.27).add(v(-.017,.034,-.018));
   const p=toeCenter.clone().add(v(-.012,.037,.018)).lerp(touch,heal);
   goals={L:{p,weight:a*l(.95,1,heal)},R:{p:j('shinL').clone().add(v(.051,.090,.033)),weight:a*.68}};
  }
  for(const [s,k] of Object.entries(goals)){
   if(k.weight<.009)continue;
   const sig=s==='L'?-1:1;
   const point=handMid(s).lerp(k.p,k.weight),pole=v(bx+sig*.31,.701,bz+.265);
   for(let i=0;i<4;i++){
    const d=point.clone().sub(handMid(s)),w=j('hand'+s).add(d.multiplyScalar(i===0?.98:1.025));
    const ir=reachWrist(B,s,w,pole,.025);
    if(i===3)base.issues.push(...ir);
    S.updateMatrixWorld(true);
   }
   distances[s]=handMid(s).distanceTo(k.p);
  }
 }
 if(dampProp){
  const k=ss(f,179,190);
  discarded.prop.rotation.set(l(-.15,1.542,k),l(.10,-.49,k),l(.30,-.10,k),'YXZ');
  const toss=restCloth.clone().add(v(0,.023*(gs(f,186,4)),0));
  const hang=heldOld?handMid('L').sub(discarded.rim.clone().applyQuaternion(discarded.prop.quaternion)):toss;
  discarded.prop.position.copy(hang.lerp(toss,k));
  if(f>=190)discarded.prop.scale.set(.90,.83,.154);else discarded.prop.scale.set(l(1,.90,k),l(1,.83,k),l(1,.154,k));
 }
 if(heldNew){
  fresh.prop.rotation.set(l(1.52,-.38,ss(f,189,202)),.11,-.12,'YXZ');
  const blend=ss(f,189,197);
  fresh.prop.position.copy(nextRest).lerp(handMid('L').sub(fresh.rim.clone().applyQuaternion(fresh.prop.quaternion)),blend);
 }
 return {ring,distances,wL,wR:ss(master,E.wetRight+1,E.wetRight+8),cuff,toeCenter,overlay};
}
function camera(f,b){
 const lock=(p,at,angle)=>{C.position.copy(p);C.lookAt(at);C.fov=angle;C.updateProjectionMatrix();C.updateMatrixWorld(true);L.look.focus=C.position.distanceTo(at);};
 if(f<E.reaction || (f>=E.below&&f<E.ending)){
  const t=f>=E.below?ss(f,E.below,E.ending):ss(f,0,E.reaction),slow=(f>=E.below?1:0);
  const u=T.MathUtils.clamp((f-398)/58,0,1),lookAhead=slow?Math.pow(Math.sin(pi*u),1.35):0; lock(v(1.042+.044*t+.043*lookAhead,.48+.022*t-.021*lookAhead,1.674-.08*t-.101*lookAhead),v(-.012-.012*lookAhead,.177+.014*slow,.035+.021*slow),38.9);
  return slow?'wrong-foot':'first-wet-step';
 }
 if(f<E.bench){const t=ss(f,E.reaction,E.bench);lock(v(1.135-.143*t,1.409-.098*t,2.328-.12*t),v(-.036-.076*t,.805,b.head.z+.103),40.6);return 'wet-reaction';}
 if(f<E.removeWide){const t=ss(f,E.bench,E.removeWide);lock(v(bx+.80-.06*t,1.225-.061*t,bz+1.895-.080*t),v(bx-.026,.657-.068*t,bz+.225),40.1);return 'sit-and-prepare';}
 if(f<E.freshCut){const t=ss(f,E.removeWide,E.freshCut);lock(v(bx+.742,.627,bz+1.178-.046*t),v(bx+.012,.311,bz+.317),43.5);return 'remove-damp';}
 if(f<E.back){const t=ss(f,E.freshCut,E.back);lock(v(bx+.656-.016*t,.642+.035*t,bz+1.163-.055*t),v(bx+.002,.302+.012*t,bz+.319),43.5);return 'put-clean-on';}
 if(f<E.below){const t=ss(f,E.back,E.below);lock(v(1.155-.069*t,1.309-.031*t,2.369-.136*t),v(.020,.833,b.head.z+.181),41.7);return 'thinking-twice';}
 const t=ss(f,E.ending,E.frames);
 lock(v(1.390-.117*t,1.43-.092*t,2.310-.20*t),v(.048+.027*t,.826+.061*t,.19),41.2);return 'deadpan';
}

function within(x,z){
 let inside=false;
 const X=x-tile.x,Z=tile.z-z;
 for(let i=0,j=arc.length-1;i<arc.length;j=i++){
  const a=arc[i],b=arc[j];
  if((a.y>Z)!==(b.y>Z)&&(X<(b.x-a.x)*(Z-a.y)/(b.y-a.y)+a.x))inside=!inside;
 }return inside;
}
function measure(s,swap){
 const foot=socks[s].m, ankle=j('foot'+s);
 const min=v(Infinity,Infinity,Infinity),max=v(-Infinity,-Infinity,-Infinity);
 let depth=Infinity,points=0,contact=0,meshLow=Infinity;
 const at=[];
 for(let row=6;row<guide.length;row++)for(let i=0;i<N;i+=2){
  const p=pat(foot,row,i); min.min(p);max.max(p);
  if(p.y<meshLow)meshLow=p.y;
  if(within(p.x,p.z)){depth=Math.min(depth,p.y);if(p.y<.005)points++;}
  if(p.y<.0029)contact++;
  if(p.y<.015)at.push(p.toArray());
 }
 return {min:min.toArray(),max:max.toArray(),ankle:ankle.toArray(),depth:Number.isFinite(depth)?depth:null,water:points,support:contact,localLow:meshLow};
}
const fitted={...cast[0],radii:{head:.149,body:.114,upperL:.037,upperR:.037,forearmL:.032,forearmR:.032,palmL:.025,palmR:.025,thighL:.044,thighR:.045,shinL:.037,shinR:.037,shoeL:.025,shoeR:.025}};
const sweep=motionAudit();
const sceneData={};
function stage(f,check=false,msh=false){
 const benchF=benchmark(f),b=bendPose(benchF,f),prop=arrange(benchF,b,f);
 water2.hit(f,E.wetLeft,E.wetRight);const shot=camera(f,b);
 const out={L:measure('L',b.chair),R:measure('R',b.chair)};
 for(const [n,side] of ['L','R'].entries()){
  const a=out[side],spot=v((a.min[0]+a.max[0])*.5,a.min[1],(a.min[2]+a.max[2])*.5);
  sockShadow[n].place(spot.toArray(),0);let shadow=sockShadow[n].mesh;
  shadow.material.opacity*= b.chair?(side==='R'?.85:.16):1;
 }
 const issues=[...b.issues];
 if(Math.min(out.L.localLow,out.R.localLow)<-.013)issues.push('An actual sole goes beneath tile');
 if(f>=E.wetLeft&&f<E.wetLeft+6&&out.L.water<1)issues.push('Left foot did not touch physical water');
 if(f>=E.wetRight&&f<E.wetRight+6&&out.R.water<1)issues.push('Right foot did not touch physical water');
 if(f>=E.back&&f<E.ending&&out.L.water>2)issues.push('Left replacement accidentally touches puddle');
 if(f>=600&&out.R.water>0)issues.push('New right-foot water contact after final settle');
 if(f>=444&&f<=460&&out.L.depth!==null&&out.L.depth<.035)issues.push('Not enough lift over puddle');
 if(b.chair){
  if(benchF>=148&&benchF<=169&&prop.distances.L>.070)issues.push('L hand misses old sock');
  if(benchF>=210&&benchF<=225&&prop.distances.L>.068)issues.push('L hand misses new sock');
 }
 if(check){
  const relevant=b.chair?blocked:blocked.filter(x=>x.name!=='wood stool');
  const contactFurniture=relevant.filter(o=>o.name==='wood stool');
  const clearOther=relevant.filter(o=>o.name!=='wood stool');
  issues.push(...inspectHands(B),...inspectNeckline(B),...inspectBlocking({humans:[fitted],blockers:clearOther}),...sweep([fitted],clearOther,f,shot,TL.fps));
  if(b.chair){
   const volumes=humanVolumes(B,fitted.name,fitted.radii).map(c=>{
    if(c.part==='body'||c.part.startsWith('thigh'))return {...c,start:c.start.clone().lerp(c.end,c.part==='body'?.23:.65)};
    return c;
   });
   issues.push(...inspectStageClearance(volumes,contactFurniture,.008));
  }
  if(msh)issues.push(...inspectMeshSet(cast,relevant,.009));
 }
 const frame={f,benchF,shot,wet:{L:prop.wL,R:prop.wR},sole:out,ring:prop.ring,newVisible:fresh.prop.visible,discardVisible:discarded.prop.visible,
  grip:prop.distances,skinL:bare.L.m.visible,sockL:socks.L.m.visible,head:b.head.toArray(),root:b.root.toArray(),hips:j('hips').toArray(), puddle:tile.toArray()};
 return {issues,world:frame};
}
window.inspectFrame=f=>stage(f,true,true).issues;
window.metrics=(f,meshFlag=false)=>stage(f,true,meshFlag);
window.renderFrame=f=>{const state=stage(f);water2.reflect(C,(!['remove-damp','put-clean-on','sit-and-prepare'].includes(state.world.shot)));post.render(S,C,L.look);};
window.samplePlants=()=>Object.entries(B.plants||{}).map(([side,{lift}])=>({name:'Bento-0',side,lift,point:j('foot'+side).toArray(),distance:C.position.distanceTo(B.root.position)}));
window.renderSide=f=>{stage(f);C.position.set(1.443,.392,.676);C.lookAt(v(-.002,.126,.054));C.fov=35.6;C.updateProjectionMatrix();C.updateMatrixWorld(true);L.look.focus=C.position.distanceTo(v(0,.155,.075));water2.reflect(C,true);post.render(S,C,L.look);};
window.provenance={asset:'Bento-V7.glb',rig:Object.keys(B.bones).length,three:T.REVISION,registeredFoot:true,footwear:'V2 grounded low toe/heel sock surfaces; V7 original boots hidden only in this scene',water:'Stationary optically thin tile wetness, native mirror pass, tapered no-rim specular',timebase:TL.fps,puddle:tile.toArray(),design:'original'};
window.ready=true;












