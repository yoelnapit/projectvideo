import * as T from './lib/three.module.js';
import {loadActor} from './glb-actor.js';
import {raniDriver, reachWrist, palmNormal, inspectHands} from './rani-motion.js';
import {storybookLight} from './anime-look.js';
import {paintedVista} from './ghibli-env.js';
import {createFinish} from './finish.js';
import {cameraRail} from './camera-direction.js';
import {inspectBlocking,inspectMeshSet,motionAudit} from './stage-clearance.js';
import {dressCast,inspectNeckline} from './cast-design.js';

const tl=await(await fetch('./timeline.json')).json(), W=+(new URLSearchParams(location.search).get('w')||720), H=Math.round(W*16/9);
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), q=()=>new T.Quaternion(), M=()=>new T.Matrix4();
const ss=(f,a,b)=>T.MathUtils.smootherstep(f,a,b), gs=(a,k,b)=>Math.exp(-(((a-k)/b)**2)), L=T.MathUtils.lerp;
const s=new T.Scene(), rdr=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});rdr.setSize(W,H,false);document.body.appendChild(rdr.domElement);
const P=new T.PerspectiveCamera(45,W/H,.018,38), post=createFinish(rdr,W,H);
const lit=storybookLight(s,rdr,{mood:'golden',span:2.85,mapSize:1536});
lit.key.position.set(2.91,3.13,.44);lit.key.target.position.set(-.12,.77,.03);lit.key.color.set('#ffe3bd');lit.key.intensity=2.22;lit.key.shadow.bias=-.00019;lit.key.shadow.normalBias=.013;
lit.fill.color.set('#d4e4ef');lit.fill.groundColor.set('#664637');lit.fill.intensity=.79;lit.rim.color.set('#e8bf87');lit.rim.intensity=.49;
lit.bounce.color.set('#eab582');lit.bounce.intensity=.28;lit.look.cinf=.68;lit.look.film=.29;lit.look.inkStrength=.16;lit.look.creaseStrength=.14;lit.look.vig=.15;
s.background=new T.Color('#5c5861');s.fog=new T.Fog('#7a6568',5,15);
const CAST_ASSET='Bento-V7.glb'; const B=await loadActor(s,'./'+CAST_ASSET);
const handMesh=B.meshes.find(m=>m.isSkinnedMesh&&m.material?.name==='SoftPeach');
if(!handMesh)throw Error('Bento hand mesh not present');
handMesh.geometry=handMesh.geometry.clone();
dressCast([{actor:B,name:'Bento-0'}],{original:tl.design==='original'});
lit.finish(B.root,{bands:5});
const NO_AUTOCURL=Object.freeze([0,0,0,0,0]);
const drive=raniDriver(B);
const tanWaist=B.meshes.find(m=>m.isSkinnedMesh&&m.material?.name==='Bento washed indigo denim');
if(tanWaist){
 tanWaist.geometry=tanWaist.geometry.clone();
 const a=tanWaist.geometry.attributes.position;
 const size=new Float32Array(a.array);
 window.roomWaist=f=>{
  const seal=ss(f,352,396);
  for(let i=0;i<a.count;i++){
   const x=size[i*3],y=size[i*3+1],z=size[i*3+2];
   const w=seal*ss(y,.638,.735)*ss(z,-.061,.042);
   a.setXYZ(i,x*(1-.17*w),y-.012*w,z-.020*w);
  }
  a.needsUpdate=true;
 };
}
const mat=(c,p={})=>new T.MeshStandardMaterial({color:c,roughness:.74,...p});
const basic=(c,p={})=>new T.MeshBasicMaterial({color:c,...p});
const cloth=mat('#ae6554'), seam=mat('#784e42'), navy=mat('#3e5963'), wood=mat('#976452'), porcelain=mat('#eadac0'), hardware=mat('#d5ceae',{roughness:.34,metalness:.29});
const black=mat('#20272a',{roughness:.40}), dark=mat('#152830',{roughness:.36});
function add(g,m,xyz,parent=s,shadow=true){const n=new T.Mesh(g,m);n.position.copy(xyz);n.castShadow=shadow;n.receiveShadow=true;parent.add(n);return n;}
function box(m,x,y,z,w,h,d,parent=s,sh=true){return add(new T.BoxGeometry(w,h,d),m,v(x,y,z),parent,sh);}
function rb(m,x,y,z,w,h,d,r,parent=s){
 const g=new T.BoxGeometry(w,h,d,8,8,8),a=g.attributes.position,b=v();
 for(let i=0;i<a.count;i++){
  b.fromBufferAttribute(a,i);const p=v(Math.max(-w/2+r,Math.min(w/2-r,b.x)),Math.max(-h/2+r,Math.min(h/2-r,b.y)),Math.max(-d/2+r,Math.min(d/2-r,b.z)));
  b.sub(p).normalize().multiplyScalar(r).add(p); a.setXYZ(i,b.x,b.y,b.z);
 }g.computeVertexNormals();return add(g,m,v(x,y,z),parent);
}
let seed=165;function rnd(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
function tx(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=6;return t;}
const wallmap=tx(384,384,(c,w,h)=>{const grd=c.createLinearGradient(10,20,w,h);grd.addColorStop(0,'#d5c4a8');grd.addColorStop(1,'#c1ab91');c.fillStyle=grd;c.fillRect(0,0,w,h);for(let i=0;i<2600;i++){c.fillStyle=i%3?'rgba(255,239,204,.063)':'rgba(73,51,46,.050)';c.fillRect(rnd()*w,rnd()*h,1+rnd()*6,1+rnd()*3);}});
const upholstery=tx(384,384,(c,w,h)=>{c.fillStyle='#bd7967';c.fillRect(0,0,w,h);for(let y=0;y<h;y+=4){for(let x=0;x<w;x+=4){c.strokeStyle=(x+y)%8?'rgba(79,47,39,.22)':'rgba(236,190,162,.23)';c.beginPath();c.moveTo(x,y);c.lineTo(x+3,y+2);c.stroke();}}for(let i=0;i<1700;i++){c.fillStyle=i%3?'rgba(105,69,57,.17)':'rgba(247,185,160,.20)';c.fillRect(rnd()*w,rnd()*h,1+rnd()*5,1+rnd());}});
const woodtex=tx(512,256,(c,w,h)=>{c.fillStyle='#996d55';c.fillRect(0,0,w,h);for(let i=0;i<1400;i++){c.fillStyle=i%3?'rgba(80,50,40,.13)':'rgba(235,174,123,.17)';c.fillRect(rnd()*w,rnd()*h,20+rnd()*220,.5+rnd()*2)}});
cloth.map=upholstery;cloth.color.set('#ffffff');wood.map=woodtex;wood.color.set('#f5dec4');
const plaster=mat('#fffcee',{map:wallmap}), plinth=mat('#786052'), darkRug=mat('#496169',{roughness:.98});
box(plaster,1.15,1.46,-.94,4.15,2.94,.085);
box(plaster,-.842,1.47,-.019,.057,2.96,2.28);
const skirting=box(plinth,-.808,.057,-.02,.018,.114,2.26);
box(plinth,1.15,.057,-.886,4.2,.114,.039);
for(let i=0;i<18;i++)box(wood,-.75+i*.182,-.044,.055,.179,.085,5.18);
const rug=rb(darkRug,.35,.006,.991,2.13,.016,2.19,.006);
const rugstripe=mat('#adb8aa');for(let i=0;i<7;i++)box(rugstripe,.35,.014,1.91-i*.038,1.97,.001,.006,s,false);
const seats=[];
const base=rb(seam,.095,.203,-.315,1.465,.300,.769,.071);
for(const x of [-.51,.709])for(const z of [-.598,.011])rb(black,x,.124,z,.08,.22,.084,.022);
const cushion=rb(cloth,.093,.381,-.322,1.31,.123,.745,.054);
const frontseam=rb(seam,.091,.384,.051,1.22,.015,.009,.003);
const back=rb(cloth,.079,.654,-.660,1.43,.59,.193,.071);back.rotation.x=-.105;
const left=rb(cloth,-.572,.427,-.232,.162,.285,1.028,.061);
const right=rb(cloth,.761,.434,-.27,.171,.301,.928,.063);
const leanPillow=rb(cloth,.231,.731,-.458,.625,.435,.218,.073);
leanPillow.rotation.y=-.017;
const stripe=mat('#e3b46d');const throwp=rb(navy,.548,.584,-.41,.36,.31,.134,.062);throwp.rotation.z=.192;throwp.rotation.x=-.32;
const stripep=rb(stripe,.537,.586,-.337,.301,.024,.009,.004);stripep.rotation.z=.192;
const blanket=rb(navy,.67,.483,-.06,.17,.048,.42,.014);blanket.rotation.z=.1;
const edge=rb(navy,.753,.365,.136,.042,.226,.08,.016);edge.rotation.z=.151;
const leafm=[mat('#708665'),mat('#506b58'),mat('#9f9b5f')], pot=mat('#d7c1a2');
const stand=rb(wood,1.11,.465,-.455,.34,.061,.30,.021);
for(const x of [.98,1.24])for(const z of [-.55,-.36])box(wood,x,.223,z,.036,.44,.039);
add(new T.CylinderGeometry(.107,.072,.183,28),pot,v(1.11,.581,-.472));
for(let i=0;i<12;i++){const t=i*2.39996;const o=add(new T.SphereGeometry(1,12,8),leafm[i%3],v(1.11+.09*Math.cos(t),.73+(i%4)*.042,-.48+.085*Math.sin(t)));o.scale.set(.043,.106,.018);o.rotation.set(Math.sin(t)*.56,t,Math.cos(t)*.76);}
const gl=tx(560,530,(c,w,h)=>{const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#596f86');g.addColorStop(1,'#dca17a');c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#f1c78a';c.beginPath();c.arc(402,118,31,0,Math.PI*2);c.fill();});
const win=add(new T.PlaneGeometry(.95,.89),basic('#ffeddb',{map:gl}),v(.866,1.60,-.891),s,false);win.userData.ndSkip=true;
const vista=paintedVista({city:true,mood:'golden',width:6,height:3.2,seed:71});vista.position.set(.87,1.340,-.885);vista.scale.set(.157,.255,.012);s.add(vista);
for(const x of [.383,.875,1.352])box(wood,x,1.61,-.862,.042,.936,.045);
for(const y of [1.152,1.61,2.063])box(wood,.869,y,-.862,1.025,.043,.051);
const paint=tx(430,620,(c,w,h)=>{c.fillStyle='#dbc8a9';c.fillRect(0,0,w,h);c.fillStyle='#be795f';c.beginPath();c.arc(249,259,111,0,7);c.fill();c.fillStyle='#9b9a73';c.beginPath();c.moveTo(0,445);c.quadraticCurveTo(147,246,311,463);c.lineTo(w,480);c.lineTo(w,h);c.lineTo(0,h);c.fill();c.fillStyle='#6a8271';c.beginPath();c.moveTo(0,536);c.quadraticCurveTo(250,383,476,522);c.lineTo(w,h);c.lineTo(0,h);c.fill()});
const art=add(new T.PlaneGeometry(.272,.391),basic('#f3efe5',{map:paint}),v(-.395,1.50,-.888),s,false);art.userData.ndSkip=true;
for(const a of [-1,1]){box(wood,-.395+a*.143,1.50,-.860,.022,.412,.042);box(wood,-.395,1.50+a*.202,-.860,.303,.022,.042);}
const lamp=new T.PointLight('#ffbc72',.44,2.15,1.63);lamp.position.set(-.48,1.16,-.43);s.add(lamp);
const plate=v(-.801,.395,.493);
const socket=rb(porcelain,plate.x,plate.y,plate.z,.031,.104,.089,.010);
const inset=rb(mat('#c5af91'),-.780,plate.y,plate.z,.016,.075,.059,.006);
for(let i=-1;i<=1;i+=2)rb(black,-.770,plate.y,plate.z+i*.014,.006,.026,.012,.002);
const adapter=new T.Group();s.add(adapter);
rb(porcelain,.026,0,0,.056,.058,.058,.010,adapter);
for(const zz of [-.013,.013])rb(hardware,-.012,0,zz,.030,.016,.004,.0016,adapter);
rb(mat('#ded0b7'),.054,0,0,.021,.026,.026,.005,adapter);
const A0=v(-.768,.395,.493), ADSTART=v(.070,0,0);
const phone=new T.Group();s.add(phone);
const PW=.096,PH=.164,PD=.012;
rb(dark,0,0,0,PW,PH,PD,.0055,phone);
rb(black,0,0,-.006,PW-.006,PH-.005,.006,.0027,phone);
for(const xx of [-.037,.037])rb(mat('#354f58'),xx,0,0,.004,.144,.006,.002,phone);
rb(black,0,-PH/2-.001,0,.023,.004,.006,.0018,phone);
rb(black,.027,.052,-PD/2-.002,.027,.041,.006,.003,phone);
for(const yy of [.044,.059])add(new T.CylinderGeometry(.006,.006,.003,16),mat('#374658',{roughness:.22}),v(.028,yy,-.011),phone,false).rotation.x=Math.PI/2;
const cover=add(new T.PlaneGeometry(PW-.010,PH-.010),basic('#ffffff'),v(0,0,.00645),phone,false);cover.userData.ndSkip=true;
function ui(mode){
 return tx(384,688,(c,w,h)=>{
  const bg=c.createLinearGradient(0,0,0,h);
  bg.addColorStop(0,mode===0?'#132526':mode===1?'#0b362a':'#1a242c');bg.addColorStop(1,mode===0?'#1a313a':mode===1?'#123e37':'#111b21');c.fillStyle=bg;c.fillRect(0,0,w,h);
  c.fillStyle=mode===2?'#1a282f':'#101819';c.beginPath();c.roundRect(114,15,156,33,16);c.fill();
  if(mode===2){
    c.fillStyle='rgba(180,218,224,.08)';c.beginPath();c.moveTo(384,48);c.lineTo(384,257);c.lineTo(80,688);c.lineTo(0,688);c.lineTo(0,570);c.fill();return;
  }
  const ok=mode===1, col=ok?'#98e5ad':'#ffa492';c.strokeStyle=col;c.lineWidth=9;c.beginPath();c.roundRect(94,168,180,94,15);c.stroke();c.fillStyle=col;c.beginPath();c.roundRect(280,195,12,41,4);c.fill();
  if(!ok){c.beginPath();c.roundRect(105,180,9,68,5);c.fill();}
  else{c.beginPath();c.moveTo(194,176);c.lineTo(151,227);c.lineTo(176,227);c.lineTo(170,261);c.lineTo(214,208);c.lineTo(190,208);c.closePath();c.fill();}
  c.fillStyle=ok?'#e8ffea':'#fff6ec';c.textAlign='center';c.font='bold 129px Segoe UI';c.fillText('1%',192,407);
  c.fillStyle=ok?'#afe4ba':'#f0b0a1';c.font='29px Segoe UI';c.fillText(ok?'Charging':'Low battery',192,472);
  c.strokeStyle='#8fa39f';c.lineWidth=4;c.lineCap='round';c.beginPath();c.moveTo(153,652);c.lineTo(231,652);c.stroke();
 });
}
const FEED_AT=320;
const SWIPES=[[333,348,.012,.044],[357,376,.010,.041],[385,409,.008,.045]];
function hstroke(u){
 u=T.MathUtils.clamp(u,0,1);return u*u*(2.30-1.30*u);
}
function swipeAt(f){
 const first=SWIPES[0],last=SWIPES.at(-1);
 let y=L(.035,first[2],ss(f,323,first[0])),press=0,lift=.016,offset=0,reset=0;
 const wrap=ss(f,320,331)*(1-ss(f,414,435));
 for(let i=0;i<SWIPES.length;i++){
  const [a,b,y0,y1]=SWIPES[i],next=SWIPES[i+1];
  const range=y1-y0,t=(f-a)/(b-a),tau=3.1,over=Math.max(0,f-b),travel=hstroke(t);
  if(f>=a)offset+=range*4385*(travel+.70*tau/(b-a)*(1-Math.exp(-over/tau)));
  press=Math.max(press,ss(f,a-4.7,a)*(1-ss(f,b+.2,b+4.7)));
  if(f>=a&&f<=b)y=L(y0,y1,travel);
  if(f>b&&(!next||f<next[0])){
   reset=ss(f,b+.25,next?next[0]-1.25:last[1]+12);
   y=L(y1,next?next[2]:.040,reset);
  }
 }
 lift=L(.0126,0,press)+.0038*Math.sin(Math.PI*reset);
 return {y,press,lift,offset,wrap};
}
const feedCanvas=document.createElement('canvas');feedCanvas.width=384;feedCanvas.height=688;
const px=feedCanvas.getContext('2d');const feedTex=new T.CanvasTexture(feedCanvas);feedTex.colorSpace=T.SRGBColorSpace;feedTex.anisotropy=6;
const feedColors=[['#7ac4bf','#316d78','#e3c2a3'],['#d4adb7','#6d5578','#e3a776'],['#eab16e','#a55865','#f4dcb6'],['#8ebfbc','#427684','#bebb82'],['#cbc5ba','#6c776c','#d9b589']];
function picture(i,c,x,y,w,h){
 const cs=feedColors[i%feedColors.length],g=c.createLinearGradient(x,y,x+w,y+h);
 g.addColorStop(0,cs[0]);g.addColorStop(1,cs[1]);c.fillStyle=g;c.fillRect(x,y,w,h);
 c.fillStyle=cs[2];c.beginPath();c.arc(x+w*(i%2===0?.73:.31),y+h*.31,h*.17,0,7);c.fill();
 if(i%3===0){
   c.fillStyle='#223641';c.beginPath();c.ellipse(x+w*.50,y+h*.68,w*.13,h*.25,.09,0,7);c.fill();
   c.beginPath();c.moveTo(x+w*.39,y+h*.58);c.lineTo(x+w*.40,y+h*.29);c.lineTo(x+w*.50,y+h*.50);c.lineTo(x+w*.60,y+h*.30);c.lineTo(x+w*.60,y+h*.65);c.fill();
   c.fillStyle=cs[2];c.beginPath();c.arc(x+w*.47,y+h*.61,h*.020,0,7);c.arc(x+w*.53,y+h*.61,h*.020,0,7);c.fill();
 }else if(i%3===1){
   c.fillStyle='#302c49';c.beginPath();c.moveTo(x,y+h*.83);c.lineTo(x+w*.25,y+h*.47);c.lineTo(x+w*.44,y+h*.70);c.lineTo(x+w*.75,y+h*.44);c.lineTo(x+w,y+h*.63);c.lineTo(x+w,y+h);c.lineTo(x,y+h);c.fill();
   c.strokeStyle='#f0d7a5';c.lineWidth=7;c.beginPath();c.moveTo(x+w*.24,y+h*.77);c.quadraticCurveTo(x+w*.51,y+h*.47,x+w*.78,y+h*.77);c.stroke();
 }else{
   c.fillStyle='#304b4a';c.beginPath();c.moveTo(x+w*.51,y+h*.24);c.lineTo(x+w*.66,y+h*.49);c.lineTo(x+w*.51,y+h*.70);c.lineTo(x+w*.33,y+h*.49);c.closePath();c.fill();
   c.strokeStyle=cs[2];c.lineWidth=3;c.beginPath();c.moveTo(x+w*.51,y+h*.70);c.quadraticCurveTo(x+w*.62,y+h*.78,x+w*.55,y+h*.94);c.stroke();
 }
}
let feedOffset=Infinity;
function paintFeed(f){
 const pos=Math.round(swipeAt(f).offset*2)/2;if(pos===feedOffset)return;feedOffset=pos;
 px.fillStyle='#102732';px.fillRect(0,0,384,688);
 px.save();px.beginPath();px.rect(0,90,384,542);px.clip();
 for(let i=0;i<7;i++){const y=98+i*236-pos;if(y< -160||y>670)continue;
  px.fillStyle='#244450';px.beginPath();px.roundRect(21,y,342,218,15);px.fill();
  px.save();px.beginPath();px.roundRect(31,y+12,322,151,11);px.clip();picture(i,px,31,y+12,322,151);px.restore();
  px.fillStyle='#8bbab9';px.beginPath();px.arc(50,y+189,11,0,7);px.fill();px.fillStyle='#b5c3c3';px.fillRect(72,y+182,129+i%3*17,6);px.fillStyle='#64818a';px.fillRect(72,y+194,82+i%3*20,5);
  px.strokeStyle='#cc916c';px.lineWidth=2;px.beginPath();px.arc(324,y+187,9,0,7);px.stroke();
 }
 px.restore();
 px.fillStyle='#091b27';px.fillRect(0,0,384,83);px.fillRect(0,640,384,48);
 px.fillStyle='#f3dfc4';px.font='bold 28px Segoe UI';px.textAlign='left';px.fillText('For You',25,60);
 px.fillStyle='#74dc96';px.beginPath();px.roundRect(300,43,49,19,5);px.fill();px.fillRect(352,49,4,7);
 px.fillStyle='#134a3b';px.beginPath();px.moveTo(326,43);px.lineTo(317,54);px.lineTo(324,53);px.lineTo(321,62);px.lineTo(332,51);px.lineTo(327,51);px.closePath();px.fill();
 px.strokeStyle='#809a9b';px.lineWidth=4;px.lineCap='round';px.beginPath();px.moveTo(153,664);px.lineTo(231,664);px.stroke();
 feedTex.needsUpdate=true;
}
const modes=[ui(0),ui(1),ui(2),feedTex]; let screen=-1;
function mode(m){if(m===screen)return;screen=m;cover.material.map=modes[m];cover.material.needsUpdate=true;}
const conn=new T.Group();s.add(conn);
rb(porcelain,0,-.0015,0,.024,.023,.014,.0032,conn);
rb(hardware,0,.013,0,.016,.010,.008,.0028,conn);
rb(mat('#d9bb93'),0,-.017,0,.013,.016,.011,.003,conn);
const connectors={rest:v(-.548,.579,.262),port:v(0,-PH/2-.001,0),tip:v(0,.018,0),end:v(0,-.025,0)};
const cg=new T.BufferGeometry(),rings=45,radial=8,cpos=new Float32Array(rings*radial*3),cidx=[];
for(let i=0;i<rings-1;i++)for(let j=0;j<radial;j++){const a=i*radial+j,b=i*radial+(j+1)%radial;cidx.push(a,b,a+radial,b,b+radial,a+radial);}
cg.setAttribute('position',new T.BufferAttribute(cpos,3));cg.setIndex(cidx);
const cable=add(cg,mat('#f3d69b',{roughness:.58}),v(),s,true);cable.frustumCulled=false;
const flags={};const holders={actor:B,name:'Bento',radii:{palmL:.028,palmR:.028,forearmL:.031,forearmR:.031}};
const cast=[holders], blockers=[];
function register(name,node,w,h,d){blockers.push({name,node,min:[-w/2,-h/2,-d/2],max:[w/2,h/2,d/2]});}
register('wall',socket,.012,.086,.075);register('side wall fascia',skirting,.017,.111,2.23);
register('left armrest shell',left,.126,.214,.947);
register('right armrest',right,.158,.253,.900);
register('sofa back',back,1.40,.55,.125);

const bones=B.bones, hbase={};
s.updateMatrixWorld(true);
const attr=handMesh.geometry.attributes.position, saved=attr.array.slice(), gripVerts={L:[],R:[]},marks={L:[],R:[]};
for(const side of ['L','R']){
 const b=bones['hand'+side],sg=side==='R'?1:-1;
 const long=b.position.clone().normalize(), thumb=v(0,0,1).addScaledVector(long,-long.z).normalize(), normal=long.clone().cross(thumb).multiplyScalar(sg), zero=b.getWorldPosition(v());
 const best=[[Infinity,-1],[Infinity,-1],[Infinity,-1]];
 hbase[side]={long,thumb,normal,zero};
 for(let i=0;i<attr.count;i++){
  const p=v(saved[i*3],saved[i*3+1],saved[i*3+2]).sub(zero), l=p.dot(long),t=p.dot(thumb),n=p.dot(normal);
  if(l<-.024||l>.115||Math.abs(t)>.065||Math.abs(n)>.043)continue;
  gripVerts[side].push([i,l,t,n]);
  for(const [j,tar] of [[0,[.050,.050,.013]],[1,[.086,.015,.014]],[2,[.039,.002,.019]]]){
    const d=(l-tar[0])**2+(t-tar[1])**2+(n-tar[2])**2;
    if(d<best[j][0])best[j]=[d,i];
  }
 }
 marks[side]=best.map(x=>x[1]);if(marks[side].some(i=>i<0)||gripVerts[side].length<1000)throw Error('Missing skin contact anchors '+side);
}
function setFlex(side,value){
 const {long,thumb,normal,zero}=hbase[side],p=v();
 for(const [i,l,t,n] of gripVerts[side]){
   const isThumb=ss(t,.027,.047)*ss(l,.013,.048);
   const knuckle=Math.max(0,l-.045);
   const angle=value*(.14+ss(l,.047,.100)*1.04)*(1-isThumb);
   const ln=.045+knuckle*Math.cos(angle)-n*Math.sin(angle);
   const nn=knuckle*Math.sin(angle)+n*Math.cos(angle);
   const curl=ss(l,.040,.066);
   const lp=l+curl*(1-isThumb)*(ln-l)-.005*value*isThumb;
   const tp=t-value*isThumb*.019+.005*value*curl*(1-isThumb)*ss(t,-.018,.025);
   const np=n+curl*(1-isThumb)*(nn-n)+.015*value*isThumb;
   p.copy(zero).addScaledVector(long,lp).addScaledVector(thumb,tp).addScaledVector(normal,np);
   attr.setXYZ(i,p.x,p.y,p.z);
 }
}
const basisWorld=side=>{const b=bones['hand'+side],m=b.getWorldQuaternion(q()), hb=hbase[side];return{w:b.getWorldPosition(v()),l:hb.long.clone().applyQuaternion(m),t:hb.thumb.clone().applyQuaternion(m),n:hb.normal.clone().applyQuaternion(m)}};
function handVertex(side,k) {return handMesh.localToWorld(handMesh.getVertexPosition(marks[side][k],v()));}
function pinch() {return handVertex('L',0).lerp(handVertex('L',1),.5);}
function rollFor(k,want){
 const b=bones['hand'+k],axis=b.getWorldPosition(v()).sub(bones['elbow'+k].getWorldPosition(v())).normalize();
 const p=(x)=>x.clone().addScaledVector(axis,-x.dot(axis)).normalize(), x=p(palmNormal(B,k)),y=p(want);
 if(Math.min(x.lengthSq(),y.lengthSq())<.8)return 0;
 return T.MathUtils.clamp((k==='R'?-1:1)*Math.atan2(x.clone().cross(y).dot(axis),x.dot(y)),-1.27,1.29);
}

const wr0=v(.225,.728,.365), wrPlug=v(.086,.739,.388), wrRelax=v(.261,.799,.286),wrDead=v(.220,.815,.343),wrRise=v(.239,1.068,.445);
const leftRest=v(-.182,.538,.231),leftAir=v(-.270,.643,.337);
const baseAxis=v(-.11,.71,-.67).normalize(), leftAxis=v(.36,.71,.15).normalize();
function framePose(f){
 const bodyLead=ss(f,68,116)*(1-ss(f,189,250));
 const lean=ss(f,85,144)*(1-ss(f,184,247)), join=ss(f,201,268), relax=0;
 const scoot=ss(f,520,558), shiftForward=ss(f,542,582), clear=ss(f,568,612),settle=ss(f,604,626);
 const load=ss(f,538,563)*(1-ss(f,580,615)), anticipate=ss(f,531,551)*(1-ss(f,556,571));
 const dread=ss(f,445,478),hear=gs(f,424,8), still=ss(f,471,512);
 const seated=1-ss(f,570,595);
 B.root.position.set(0,.006,.002);B.root.rotation.y=0;
 const blink=Math.max(gs(f,25,2.9),gs(f,69,2.5),gs(f,126,2.4),gs(f,205,2.8),gs(f,304,2.8),gs(f,439,3.6),gs(f,495,4.4),gs(f,563,2.9),gs(f,612,3));
 const drop=.282+.009*lean+.018*load+.006*anticipate-.252*clear+.003*gs(f,616,4);
 const travel=-.074-.005*relax+.097*scoot+.140*shiftForward+.092*clear;
 const pose={drop, travel,shift:-.049*bodyLead+.037*relax-.039*load+.016*settle,
  feet:{L:{z:.273,out:.045},R:{z:.314,out:.043}},
  tilt:.055+.205*bodyLead+.116*join*(1-.87*relax)-.159*relax+.406*load+.177*shiftForward-.135*settle,
  twist:-.194*bodyLead+.067*relax+.046*load-.020*still,
  pelvisRoll:.087*bodyLead-.044*relax+.058*load-.071*settle,pelvisYaw:-.043*lean+.074*scoot-.041*settle,
  yaw:.35-.96*bodyLead-.31*join+.42*relax-.73*hear-.185*still+.038*load,
  pitch:.234+.091*bodyLead+.063*join-.128*relax-.129*hear+.145*dread-.315*still+.145*load-.086*settle,
  roll:.016+.107*bodyLead-.073*relax+.022*dread+.030*load,
  blink:Math.min(.97,blink),smile:.021+.53*ss(f,287,327)*(1-ss(f,416,454)),
  arms:{L:{raise:-.15,bend:.21,turn:0,pitch:.028},R:{raise:-.13,bend:.20,turn:0,pitch:.035}}};
 const rightW=wr0.clone().lerp(wrPlug,join).lerp(wrRelax,relax).lerp(wrDead,ss(f,444,480)).lerp(wrRise,clear);
 rightW.x-=.016*bodyLead;rightW.y+=(.0036-.0019*ss(f,320,346))*Math.sin(f*.052)+.018*load;rightW.z+=.052*shiftForward;
 const reach=ss(f,111,157)*(1-ss(f,308,349));
 const leftW=leftRest.clone().lerp(leftAir,reach).add(v(-.082*load,.031*load+.275*clear,.032*scoot+.103*shiftForward+.046*clear));
 const normalR=baseAxis.clone().lerp(v(-.06,.88,-.49),ss(f,318,390)*.42).normalize();
 const lPole=v(-.320,.523,.015).lerp(v(-.576,.694,.439),ss(f,108,147)*(1-ss(f,321,347))).add(v(-.035*load,.205*clear,.12*clear));
 const rPole=v(.534,.540,.097).lerp(v(.585,.575,.137),join).add(v(0,.168*clear,.098*clear)); 
 if(f>=318){
  const engage=ss(f,318,333);
  const look=ss(f,424,455)*(1-ss(f,513,555));
  const eyeLead=ss(f,421,440)*(1-ss(f,512,539));
  const shock=gs(f,418,6.8), deflate=ss(f,512,567), delayed=ss(f,524,584);
  const breath=Math.sin((f-537)*.075)*.0023*delayed;
  pose.drop=L(pose.drop,.282+.018*deflate+breath,engage);
  pose.travel=L(pose.travel,-.079+.027*deflate,engage);
  pose.shift=L(pose.shift,.037-.035*look-.012*deflate,ss(f,411,477));
  pose.tilt+=.038*shock;pose.tilt=L(pose.tilt,.010+.087*look+.226*deflate+breath,ss(f,413,493));
  pose.twist=L(pose.twist,-.285*look-.043*deflate,ss(f,418,475));
  pose.pelvisRoll=L(pose.pelvisRoll,-.040+.029*deflate,ss(f,423,479));
  pose.pelvisYaw*=1-ss(f,487,530);
  pose.yaw=L(pose.yaw,.27-1.23*look-.18*deflate+.035*gs(f,378,21),engage);
  pose.pitch=L(pose.pitch,.350-.15*shock+.05*look+.071*deflate+.026*gs(f,373,13),engage);
  pose.roll=L(pose.roll,-.019-.074*look+.064*deflate,engage);
  pose.gaze=[-.55*eyeLead,-.48-.22*deflate+.10*shock];
  pose.blink=Math.min(.96,Math.max(.085*engage+.24*delayed,gs(f,408,2.4)*.46,gs(f,423,3.0)*.77,gs(f,544,5.0)*.90,gs(f,594,3.8)*.68));
  pose.smile=.17*engage*(1-ss(f,405,421)); 
  const take=ss(f,412,429),lower=ss(f,525,575);
  rightW.copy(rightW.clone().lerp(wrRelax,take)).lerp(v(.202,.651,.314),lower);
  leftW.copy(leftW.clone().lerp(leftRest,take)).lerp(v(-.166,.505,.233),delayed);
  lPole.lerp(v(-.299,.516,.025),ss(f,421,458));
  rPole.lerp(v(.535,.517,.035),delayed);
 }

 if(f>=327){
  const slide=ss(f,333,400),body=ss(f,339,423),touch=ss(f,400,433);
  const sink=ss(f,516,585),relaxBreath=Math.sin((f-455)*.076)*.0024*ss(f,438,466);
  const glance=ss(f,424,458)*(1-ss(f,519,562)),easeBack=ss(f,424,456);
  pose.drop=.282-.007*slide+.006*body+.009*sink+relaxBreath;
  pose.travel=-.079-.053*slide-.014*body+.014*easeBack-.014*sink;
  pose.shift=.014*ss(f,327,350)+.122*slide+.012*body;
  pose.tilt=.171-.745*body-.022*touch+.012*gs(f,426,6)-.017*sink+.110*easeBack+relaxBreath;
  pose.twist=.021*slide-.083*body-.212*glance;
  pose.pelvisRoll=-.041*slide+.020*body;pose.pelvisYaw=.013*slide;
  pose.pitch=L(pose.pitch,.350-.152*body+.119*glance+.145*sink-.028*gs(f,423,7),ss(f,327,347));
  pose.yaw=L(pose.yaw,.26-.24*body-1.11*glance-.115*sink,ss(f,327,348));
  pose.roll=L(pose.roll,-.019+.057*slide-.043*glance+.047*sink,ss(f,327,350));
  pose.gaze=[-.62*ss(f,419,438)*(1-ss(f,514,549)),-.45+.20*body-.21*sink];
  if(f>339){leftW.lerp(v(-.132+.148*slide,.510-.015*body,.230-.086*body),ss(f,339,382));lPole.lerp(v(-.285+.14*body,.503,-.052-.106*body),ss(f,339,398));}
 }

 return {pose,rightW,leftW,normalR,normalL:leftAxis.clone(),lean,join,relax,dread,lPole,rPole,clear,seated};
}

function ridePhone(){
 const {w,l,t,n}=basisWorld('R');
 const up=v(.0,1,0).addScaledVector(n,-n.y).normalize(); const right=up.clone().cross(n).normalize();
 phone.position.copy(w).addScaledVector(l,.055).addScaledVector(t,.007).addScaledVector(n,.030).addScaledVector(right,.019);
 phone.quaternion.setFromRotationMatrix(M().makeBasis(right,up,n));
 phone.updateMatrixWorld(true);
 return {port:phone.localToWorld(connectors.port.clone()),up,screen:n.clone()};
}
const pickup=163, align=260, insert=282, leave=310, POWER=285;
const bonePos=(n)=>bones[n].getWorldPosition(v());
const elbowR=v(.585,.575,.137), elbowL=v(-.576,.694,.439);
const cRest=q().setFromAxisAngle(v(1,0,0),-Math.PI/2);
function setConnector(f,p){
 let t=ss(f,pickup,align);
 const settle=ss(f,align,insert), off=.048*(1-settle)-.0010*settle;
 const join=p.port.clone().addScaledVector(p.up,-(.018+off));
 const lift=gs(f,207,26)*.073;
 conn.position.copy(connectors.rest).lerp(join,t).add(v(0,lift,.040*gs(f,197,28)));
 conn.quaternion.copy(cRest).slerp(phone.quaternion,t);
 conn.updateMatrixWorld(true);
}
const thumbControlT=[.029,.037,.045,.054];
const holdRing=thumbControlT.map(t=>gripVerts.R.filter(([i,l,w,n])=>l>.026&&l<.068&&Math.abs(w-t)<.0029).map(p=>p[0]));
const mLocalToPhone=new T.Matrix4(),fromPhone=new T.Quaternion(), qThumb=q(), backZ=-.0096, glassZ=.00645;
const isInBody=p=>Math.abs(p.x)<.0464&&Math.abs(p.y)<.080&&p.z>-.00915&&p.z<glassZ-.00015;
const skinPhone=i=>handMesh.getVertexPosition(i,v()).applyMatrix4(mLocalToPhone);
const lerpGuide=(a,t)=>{let j=0;while(j<2&&t>thumbControlT[j+1])j++;const u=T.MathUtils.clamp((t-thumbControlT[j])/(thumbControlT[j+1]-thumbControlT[j]),0,1);return a[j].clone().lerp(a[j+1],u);};
const tangentGuide=(a,t)=>{const d=.0043;return lerpGuide(a,t+d).sub(lerpGuide(a,t-d)).normalize()};
function supportOffset(t){
 const a=[[-.052,.009],[-.034,.008],[-.023,.004],[-.016,.001],[-.009,-.004],[.005,-.0086],[.023,-.0089],[.029,-.0062],[.035,0]];
 for(let i=1;i<a.length;i++)if(t<=a[i][0])return L(a[i-1][1],a[i][1],ss(t,a[i-1][0],a[i][0]));
 return 0;
}
function fitPhoneHold(f){
 handMesh.updateWorldMatrix(true,false);
 mLocalToPhone.copy(phone.matrixWorld).invert().multiply(handMesh.matrixWorld);
 fromPhone.copy(bones.handR.getWorldQuaternion(q())).invert().multiply(phone.quaternion);
 const p0=v(),updates=[],bands=[Infinity,Infinity,Infinity,Infinity], diagnostics={penetration:0,thumbHit:0,caseTouch:0,back:[],offset:0,caseInset:0};
 const gesture=swipeAt(f),edge=ss(f,313,323)*(1-ss(f,438,451)),over=ss(f,323,332)*(1-ss(f,426,438)),overlap=ss(f,329,335)*(1-ss(f,414,423)),engaged=edge>.0001;
 const clip=.36;
 const source=holdRing.map(x=>x.reduce((acc,ind)=>acc.add(skinPhone(ind)),v()).multiplyScalar(1/Math.max(1,x.length)));
 // Three deform joints route around the bezel; the palm is held behind the phone.
 const angle=edge;
 const curve=[
  source[0].clone(),
  source[1].clone().lerp(v(-.0570,L(source[0].y,gesture.y,.31),-.0128),angle),
  source[2].clone().lerp(v(-.0550+.006*overlap,L(source[0].y,gesture.y,.71),-.014+(.0246+gesture.lift*.40)*over),angle),
  source[3].clone().lerp(v(-.059+(.0246-.010*(1-gesture.press))*overlap,gesture.y,-.015+(.0298+gesture.lift)*over),angle)
 ];
 let nearPad=Infinity, correction=0, maxAdjustment=0;
 const samples=[];
 for(const [i,l,t,n] of gripVerts.R){
  if(l<.020)continue;
  const p=skinPhone(i);p0.copy(p);
  const tw=ss(t,.027,.034)*ss(l,.021,.036);
  const isThumb=tw>.17;
  if(engaged&&tw>0){
   const a=lerpGuide(source,t),b=lerpGuide(curve,t),rt=tangentGuide(source,t),nt=tangentGuide(curve,t);
   const residual=p.clone().sub(a);
   if(Math.min(rt.lengthSq(),nt.lengthSq())>.2)residual.applyQuaternion(qThumb.setFromUnitVectors(rt,nt).slerp(q(),clip));
   p.lerp(b.add(residual),tw);
  }
  if(!engaged||tw<1){
   p.z+=supportOffset(t)*ss(l,.040,.075)*(1-tw*angle);
  }
  if(!isThumb||!engaged){
   if(Math.abs(p.x)<.0477&&Math.abs(p.y)<.081&&p.z>backZ){
    maxAdjustment=Math.max(maxAdjustment,p.z-backZ);p.z=backZ;
   }
  }else if(gesture.press>.35&&tw>.76&&t>.045&&p.x>-.040&&p.x<.039&&Math.abs(p.y)<.071){
   nearPad=Math.min(nearPad,p.z);
  }
  samples.push({i,l,t,tw,p,base:p0.clone(),thumb:isThumb});
 }
 // Pad presses against glass, and naturally separates for the return.
 if(engaged&&Number.isFinite(nearPad))correction=(glassZ+.00038-nearPad)*gesture.press;
 for(const {i,l,t,tw,p,base,thumb} of samples){
  if(engaged&&thumb){
   const faceZone=ss(p.x,-.048,-.043)*ss(t,.043,.047);
   p.z+=correction*faceZone*tw;
   if(Math.abs(p.y)<.081&&Math.abs(p.x)<.0475&&p.z>backZ&&p.z<glassZ+.00036){
    if(t<=.0335) p.z=backZ;
    else if(t>=.045&&base.x<-.013&&p.z>.0025) p.z=glassZ+.00036;
    else p.x=-.0486;
   }
   if(t>.045&&p.x>-.0425&&p.x<.0425&&Math.abs(p.y)<.075&&p.z>=glassZ){
    diagnostics.thumbHit=Math.max(diagnostics.thumbHit,1);
    diagnostics.caseTouch=Math.max(diagnostics.caseTouch,p.z<glassZ+.0022?1:0);
    diagnostics.thumbGap=Math.min(diagnostics.thumbGap??Infinity,p.z-glassZ);
   }
  }
  if(isInBody(p))diagnostics.penetration++;
  if(t<.029&&t>-.065&&l>.064&&Math.abs(p.x)<.042&&Math.abs(p.y)<.074&&p.z<=-.0093){
   const j=t<-.022?0:t<-.004?1:t<.014?2:3;
   bands[j]=Math.min(bands[j],-.0093-p.z);
  }
  const moved=p.sub(base);
  if(moved.lengthSq()>1.e-12){
   const loc=moved.applyQuaternion(fromPhone).add(v(attr.getX(i),attr.getY(i),attr.getZ(i)));
   updates.push([i,loc]);
  }
 }
 for(const [i,p] of updates)attr.setXYZ(i,p.x,p.y,p.z);
 attr.needsUpdate=true;
 const settledBack=[Infinity,Infinity,Infinity,Infinity];let actualBad=0,actualThumbBad=0,actualThumbGap=Infinity, actualContact=0, minRoute=Infinity;
 for(const {i,l,t,thumb} of samples){
  const p=skinPhone(i);
  if(isInBody(p)){actualBad++;if(thumb)actualThumbBad++;}
  if(l>.064&&t<.029&&Math.abs(p.x)<.041&&Math.abs(p.y)<.073&&p.z<=-.0089){
   const j=t<-.022?0:t<-.004?1:t<.014?2:3; settledBack[j]=Math.min(settledBack[j],Math.abs(p.z-backZ));
  }
  if(thumb&&t>.0448&&l>.031&&p.x>-.040&&p.x<.039&&Math.abs(p.y)<.071&&p.z>=glassZ-.0002){
   actualContact++;
   actualThumbGap=Math.min(actualThumbGap,p.z-glassZ);
  }
 }
 diagnostics.actual=actualBad;diagnostics.actualThumb=actualThumbBad;diagnostics.actualContact=actualContact;
 diagnostics.actualBack=settledBack.map(g=>Number.isFinite(g)?g:1);diagnostics.actualGlass=Number.isFinite(actualThumbGap)?actualThumbGap:1;

 const pad=skinPhone(marks.R[0]);
 diagnostics.contact=gesture.press;diagnostics.offset=gesture.offset;diagnostics.back=bands.map(x=>Number.isFinite(x)?x:1);diagnostics.caseInset=maxAdjustment;
 diagnostics.x=pad.x;diagnostics.y=pad.y;diagnostics.z=pad.z;
 flags.thumb=diagnostics;
}
let spineRef=null;
function solve(f,all=true){
 const {pose,rightW,leftW, normalR,normalL,dread,lPole,rPole}=framePose(f);
 const pinchIn=ss(f,149,166)*(1-ss(f,306,335));
 setFlex('L',.87*pinchIn+.25*ss(f,504,568));setFlex('R',.175);attr.needsUpdate=true;
 function run(rturn,lturn,wl,pole=lPole) {
  const pp={...pose,frame:f,arms:{L:{...pose.arms.L,turn:lturn,fingers:NO_AUTOCURL},R:{...pose.arms.R,turn:rturn,fingers:NO_AUTOCURL}}};
  const x=drive(pp);
  let wrist=rightW,poleR=rPole,wristL=wl,poleL=pole;
  if(spineRef&&f>326){
   // The upper arm softly hinges as the chest rotates, but the whole hold
   // follows chest translation; neither arm is extended to pull the cable.
   const chest=bones.spine.localToWorld(v(0,.218,0));
   const attach=ss(f,326,342),relax=ss(f,524,575),transfer=ss(f,330,352);
   wrist=rightW.clone().lerp(chest.clone().add(spineRef.rw).add(v(.007*relax,-.108*relax,-.016*relax)),attach);
   poleR=rPole.clone().lerp(chest.clone().add(spineRef.rp).add(v(.016*relax,-.058*relax,.016*relax)),attach);
   wristL=wl.clone().lerp(chest.clone().add(spineRef.lw).add(v(.010*relax,-.020*relax,-.008*relax)),transfer);
   poleL=pole.clone().lerp(chest.clone().add(spineRef.lpw),transfer);
  }
  x.push(...reachWrist(B,'R',wrist,poleR),...reachWrist(B,'L',wristL,poleL));
  return x;
 }
 run(0,0,leftW);
 const attachedNormal=spineRef&&f>326?normalR.clone().lerp(spineRef.nw.clone(),ss(f,326,342)).normalize():normalR;
 const rt=rollFor('R',attachedNormal);
 run(rt,0,leftW);
 const face=ridePhone();
 setConnector(f,face);
 if(!all)return face;
 const get=ss(f,110,pickup)*(1-ss(f,leave,334));
 const desired=conn.position.clone().add(v(0,.044*(1-ss(f,114,157)),-.019*(1-ss(f,113,157))));
 const pre=basisWorld('L');
 let aim=leftW.clone().lerp(desired.clone().sub(pre.l.clone().multiplyScalar(.059)).addScaledVector(pre.t,-.031).addScaledVector(pre.n,-.028),get);
 let lt=(.28+.13*ss(f,197,257))*get+(1-get)*.18,issues=[];
 if(get>.00001){
  for(let i=0;i<8;i++){
   issues=run(rt,lt,aim);
   s.updateMatrixWorld(true);
   const err=desired.clone().sub(pinch()).multiplyScalar(get*.56);
   if(i<7)aim.add(err);
  }
 }else issues=run(rt,.18,aim);
 fitPhoneHold(f);
 if(flags.thumb.actual>4)issues.push('Skinned support or thumb crossed the phone body');
 if(f>=333&&f<BLACK&&flags.thumb.contact>.86&&(flags.thumb.actualContact<1||flags.thumb.actualGlass>.0035))issues.push('Thumb pad lost actual glass contact');
 if(Math.max(...flags.thumb.actualBack)>.015)issues.push('A supporting finger slipped away from the phone');
 for(const [m,i] of B.morphs.get('Smile')??[])if(f>=413)m.morphTargetInfluences[i]=-.115*ss(f,418,438)-.042*ss(f,515,576);
 s.updateMatrixWorld(true);
 if(f>=pickup&&f<=leave){
  const dist=pinch().distanceTo(conn.position);
  if(dist>.012)issues.push('Pinch center gap '+(dist*1000).toFixed(1)+' mm');
 }
 return {face,issues};
}
{
 const sample=326;
 solve(sample,false);
 const qb=bones.spine.getWorldQuaternion(q());
 const chest=bones.spine.localToWorld(v(0,.218,0));
 spineRef={w:bones.spine.worldToLocal(bonePos('handR')),rw:bonePos('handR').sub(chest),rp:framePose(sample).rPole.clone().sub(chest),nw:palmNormal(B,'R').clone(),
  lw:leftRest.clone().sub(chest),lpw:v(-.320,.523,.015).sub(chest),q:qb};
}
let CABLE=.87, POP=408;
{
 const fixed=A0.clone().add(ADSTART);
 const lengthAt=f=>{const p=solve(f,false);return p.port.clone().addScaledVector(p.up,-.042).distanceTo(fixed);};
 CABLE=lengthAt(402)+.002;
 const guess=Array.from({length:80},(_,i)=>369+i).find(f=>lengthAt(f)>=CABLE);
 if(guess===undefined||guess<385||guess>431)throw Error('Cable did not reach physically authored pop');
 POP=guess;
}
const BLACK=POP+6;
// The trajectory is cached before rendering. Gravity is integrated in authored
// seconds; the cable is a unilateral constraint (it pulls, it never pushes).
const plugTrack=[];
const plugLocalCenter=v(.025,0,0), plugTail=v(.045,0,0), plugAxis=v(1,0,0);
const plugBbox=Array.from({length:8},(_,i)=>v(i&1?.041:-.052,i&2?.029:-.029,i&4?.029:-.029));
const extractFrames=4, clearPins=.035, dt=1/120, plugSteps=4;
const plugWorldFloor=.014, wallLimit=-.798, couchFront=.285;
const plugParts=[
 [v(.001,0,0),v(.018,.019,.019),.010],
 [v(-.037,0,-.013),v(.0134,.0064,.0004),.0016],
 [v(-.037,0,.013),v(.0134,.0064,.0004),.0016],
 [v(.029,0,0),v(.0055,.008,.008),.005]
];
function plugExtents(qq){
 const p=plugBbox.map(x=>x.clone().applyQuaternion(qq));
 const axes=[v(1,0,0).applyQuaternion(qq),v(0,1,0).applyQuaternion(qq),v(0,0,1).applyQuaternion(qq)];
 // Rounded boxes actually sit on their curved surface, not their invisible AABB corner.
 const loY=Math.min(...plugParts.map(([center,ext,r])=>center.clone().applyQuaternion(qq).y-Math.abs(axes[0].y)*ext.x-Math.abs(axes[1].y)*ext.y-Math.abs(axes[2].y)*ext.z-r));
 return {loY,loX:Math.min(...p.map(x=>x.x)),
         hiX:Math.max(...p.map(x=>x.x)),loZ:Math.min(...p.map(x=>x.z))};
}
{
 const pe=[];
 for(let f=POP;f<=631;f++) {
  const face=solve(f,false);
  pe.push(face.port.clone().addScaledVector(face.up,-.042));
 }
 const zero=A0.clone().add(plugLocalCenter);
 let pos=zero.clone(), velocity=v(), rot=q(), lengthError=0, restGrip=0, hit=-1;
 for(let i=0;i<=(630-POP)*plugSteps;i++){
  const f=i/plugSteps, j=Math.floor(f), end=pe[j].clone().lerp(pe[j+1],f-j);
  if(f<=extractFrames){
   const u=f/extractFrames;
   pos=zero.clone().add(v(clearPins*u**2.16,0,0));
   velocity.set((clearPins*2.16*30/extractFrames)*u**1.16,0,0);
  }else{
   const before=pos.clone();
   velocity.y-=9.81*dt;velocity.multiplyScalar(.9985);
   pos.addScaledVector(velocity,dt);
   const tcp=end.clone().sub(pos), norm=tcp.length(), taut=ss(norm+.045,CABLE-.012,CABLE+.020);
   // Socket releases along the prongs; only then does the block yaw and pitch.
   const flight=ss(f,extractFrames+.1,13.7);
   const launched=ss(f,extractFrames,extractFrames+2);
   const since=hit<0?0:Math.max(0,f-hit);
   const rebound=hit<0?0:Math.sin(since*.70)*Math.exp(-since*.19);
   const late=hit<0?0:ss(since,.1,4.8);
   const driven=plugAxis.clone().lerp(tcp.clone().normalize(),(.29+.62*taut)*launched).normalize();
   const target=q().setFromUnitVectors(plugAxis,driven);
   // Lopsided mass shows a readable tip, then a smaller opposite rock on impact.
   target.premultiply(q().setFromAxisAngle(v(0,0,1),-.79*flight*(1-late)+.48*rebound));
   target.multiply(q().setFromAxisAngle(plugAxis,.51*flight*(1-late)-.31*rebound));
   const along=v(tcp.x,0,tcp.z).normalize(),flat=q().setFromUnitVectors(plugAxis,along);
   target.slerp(flat,restGrip*(1-.28*taut)*(1-.70*Math.abs(rebound)));
   rot.slerp(target,hit<0?.22:.13);
   const ex=plugExtents(rot), floor=plugWorldFloor-ex.loY;
   let floorHit=false, wallHit=false, couchHit=false;
   for(let k=0;k<6;k++){
    const arm=plugTail.clone().applyQuaternion(rot), need=pos.clone().add(arm).sub(end);
    const dist=need.length(); if(dist>CABLE)pos.addScaledVector(need,-(dist-CABLE)/dist);
    if(pos.y<floor){pos.y=floor;floorHit=true;}
    if(pos.x+ex.loX<wallLimit){pos.x=wallLimit-ex.loX;wallHit=true;}
    if(pos.x+ex.hiX>-.655&&pos.z+ex.loZ<couchFront&&pos.y<.594){pos.z=couchFront-ex.loZ;couchHit=true;}
   }
   const impact=velocity.y;
   velocity.copy(pos).sub(before).multiplyScalar(1/dt);
   if(floorHit){
    if(hit<0){hit=f;}
    velocity.y=impact<-.40?-.265*impact:Math.max(0,velocity.y);
    const slip=Math.abs(impact)>.45?.79:.875-.14*restGrip;velocity.x*=slip;velocity.z*=slip;
   }
   restGrip=floorHit?Math.min(1,restGrip+.072):Math.max(0,restGrip-.042);
   if(wallHit&&velocity.x<0)velocity.x=0;
   if(couchHit&&velocity.z<0)velocity.z=0;
  }
  const ext=plugExtents(rot), arm=plugTail.clone().applyQuaternion(rot), origin=pos.clone().sub(plugLocalCenter.clone().applyQuaternion(rot));
  lengthError=Math.max(0,pos.clone().add(arm).distanceTo(end)-CABLE);
  plugTrack.push({origin,rot:rot.clone(), floorGap:pos.y+ext.loY-plugWorldFloor, wallGap:pos.x+ext.loX-wallLimit,
    sofaGap:pos.x+ext.hiX<=-.655||pos.y>=.594?1:pos.z+ext.loZ-couchFront, lengthError,hit});
 }
}
function placePlug(f){
 adapter.position.copy(A0);adapter.quaternion.identity();
 if(f<POP){flags.plug={floor:.35,wall:0,sofa:1,excess:0,pins:false};return;}
 const i=Math.min(plugTrack.length-1,(f-POP)*plugSteps), a=plugTrack[Math.floor(i)],b=plugTrack[Math.ceil(i)],u=i-Math.floor(i);
 adapter.position.copy(a.origin).lerp(b.origin,u);adapter.quaternion.copy(a.rot).slerp(b.rot,u);
 flags.plug={floor:L(a.floorGap,b.floorGap,u),wall:L(a.wallGap,b.wallGap,u),sofa:L(a.sofaGap,b.sofaGap,u),
   excess:L(a.lengthError,b.lengthError,u),hit:b.hit,angle:adapter.quaternion.toArray(),pins:f>=POP+extractFrames};
}
function shapeWire(a,b,len,f){
 const vec=b.clone().sub(a),d=vec.length(),direction=vec.clone().normalize();
 const falling=f>=POP;
 const bend=v(.05,-.76,.62).addScaledVector(direction,-v(.05,-.76,.62).dot(direction)).normalize();
 if(bend.lengthSq()<.45)bend.set(0,-1,0);
 const maxSag=falling?.74:Math.max(.025,Math.min((a.y+b.y)*.5-.075,.52));
 const sag=(h,t)=>h*4*t*(1-t);
 const slack=Math.max(0,len-d);
 const whip=Math.min(.058,.215*Math.sqrt(slack));
 const waveAxis=direction.clone().cross(bend).normalize();
 const hit=flags.plug?.hit??-1;
 const ep=f-POP-extractFrames, eh=hit<0?-1:f-POP-hit;
 const ripple=(u,age,speed,direction,decay)=>{
  if(age<=0||age>=28)return 0;
  const front=age*speed, x=(u-front)*8.4;
  const packet=Math.sin(x*1.49)*Math.exp(-x*x*.59);
  return direction*packet*4*u*(1-u)*ss(age,0,1.8)*Math.exp(-age*decay);
 };
 const clamped=(h,u)=>{
  const p=a.clone().lerp(b,u).addScaledVector(bend,sag(h,u));
  if(falling&&u>0&&u<1){
   const w1=ripple(u,ep,.054,1,.065),w2=ripple(u,eh,.072,-1,.081);
   p.addScaledVector(waveAxis,whip*(w1+1.06*w2));
   p.addScaledVector(bend,whip*(.64*w1-.50*w2));
   p.y=Math.max(.0175,p.y);
  }
  return p;
 };
 const candidate=(h)=>{let sum=0,last=a;for(let j=1;j<=28;j++){const p=clamped(h,j/28);sum+=p.distanceTo(last);last=p;}return sum;};
 let lo=0,hi=maxSag;for(let j=0;j<13;j++){const k=(lo+hi)*.5;if(candidate(k)>len)hi=k;else lo=k;}
 const h=(lo+hi)*.5;
 let gap=Infinity;
 for(let j=0;j<rings;j++){
  const u=j/(rings-1), c=clamped(h,u), t=falling?clamped(h,Math.min(1,u+.004)).sub(clamped(h,Math.max(0,u-.004))).normalize():vec.clone().addScaledVector(bend,h*4*(1-2*u)).normalize();
  gap=Math.min(gap,c.y-.00315);
  const normal=v(0,0,1).cross(t).normalize(), bin=t.clone().cross(normal).normalize();
  for(let k=0;k<radial;k++){
   const g=k*2*Math.PI/radial,p=c.clone().addScaledVector(normal,Math.cos(g)*.00315).addScaledVector(bin,Math.sin(g)*.00315);
   p.toArray(cpos,(j*radial+k)*3);
  }
 }
 cg.attributes.position.needsUpdate=true;cg.computeVertexNormals();
 flags.sag=h;flags.span=d;flags.wire={floor:gap,arc:candidate(h)};
}
const R=(k)=>cameraRail(k.map(x=>({frame:x[0],position:x[1],target:x[2],fov:x[3]})));
const establish=R([[55,[1.61,1.076,1.46],[-.014,.771,.017],41],[88,[1.56,1.071,1.46],[-.042,.776,.029],41],[142,[1.48,1.063,1.49],[-.073,.768,.044],41]]);
const reaching=R([[143,[-.254,.976,.978],[-.479,.625,.223],40],[169,[-.235,.952,.958],[-.456,.619,.218],39],[183,[-.189,.992,1.040],[-.390,.683,.243],40]]);
const guiding=R([[184,[.862,1.244,1.919],[-.055,.807,.287],39],[224,[.817,1.230,1.881],[-.026,.787,.300],39],[244,[.763,1.239,1.854],[-.002,.787,.321],39]]);
const eyeline=R([[426,[-.412,1.219,1.645],[.183,.903,-.143],38],[456,[-.457,1.176,1.578],[.157,.886,-.161],38],[476,[-.421,1.177,1.552],[.146,.878,-.169],38]]);
const absorbed=R([[351,[1.82,1.116,.931],[.124,.750,.067],45],[376,[1.82,1.101,.923],[.156,.744,-.005],45],[403,[1.80,1.084,.902],[.190,.735,-.079],45]]);
const revealed=R([[477,[-.193,.564,1.650],[-.519,.232,.506],51],[503,[-.187,.554,1.623],[-.512,.222,.493],50],[518,[-.180,.549,1.614],[-.511,.216,.490],50]]);
const resign=R([[519,[.458,1.254,1.621],[.155,.897,-.165],40],[551,[.461,1.237,1.611],[.163,.867,-.175],40],[590,[.471,1.220,1.592],[.164,.846,-.180],40],[629,[.474,1.218,1.579],[.167,.839,-.186],40]]);
function camera(f,face){
 let focus,fn;P.up.set(0,1,0);
 if(f>=351&&f<401){fn=absorbed;focus=phone.position.clone().lerp(bones.head.getWorldPosition(v()).add(v(0,.112,.086)),.54);flags.shot='absorbed';}
 else if(f<55||f>=244&&f<426){
  const plug=f>=244,k=f<55?ss(f,0,54):ss(f,244,319),engage=ss(f,321,357);
  let range=plug?.466:.431;range-=.020*k;range+=.060*engage;
  const c=phone.position.clone().addScaledVector(face.screen,range*1.08).add(v(plug?.070-.036*engage:-.034,plug?.138+.018*engage:.141,plug?.233+.022*engage:.211));
  focus=phone.position.clone();
  if(plug)focus.addScaledVector(face.up,-.013).lerp(conn.position,.21*(1-.72*engage));
  P.position.copy(c);P.up.copy(face.up);P.lookAt(focus);P.fov=39;P.updateProjectionMatrix();
  flags.shot='phone';
 }else if(f<143){fn=establish;focus=v(-.04,.79,.047);flags.shot='seat';}
 else if(f<184){fn=reaching;focus=conn.position.clone();flags.shot='reach';}
 else if(f<244){fn=guiding;focus=v(-.112,.741,.295);flags.shot='guide';}
 else if(f<477){fn=eyeline;focus=bones.head.getWorldPosition(v()).add(v(-.047,.128,.097));flags.shot='eyeline';}
 else if(f<519){fn=revealed;focus=adapter.position.clone().lerp(plate,.42);flags.shot='reveal';}
 else{fn=resign;focus=bones.head.getWorldPosition(v()).add(v(.02,.126,.135));flags.shot='resign';}
 if(fn)fn(P,f);P.updateMatrixWorld(true);
 lit.look.focus=Math.max(.19,-focus.applyMatrix4(P.matrixWorldInverse).z);
}

const CLOCK=[[0,0],[36,55],[114,143],[151,184],[204,244],[265,320],[353,403],[389,442],[416,485],[451,527],[570,630]];
function remap(f,inv=false){
 const p=inv?1:0, q=1-p;
 for(let i=1;i<CLOCK.length;i++){
  const a=CLOCK[i-1],b=CLOCK[i]; if(f<=b[p])return L(a[q],b[q],(f-a[p])/(b[p]-a[p]));
 }
 return CLOCK.at(-1)[q];
}


const seatBase=cushion.geometry.attributes.position.array.slice(), seatPos=cushion.geometry.attributes.position;
const sideSit=B.meshes.find(m=>m.isSkinnedMesh&&m.material?.name==='Bento washed indigo denim');
const sensor=[];
if(sideSit){
 const a=sideSit.geometry.attributes.position;
 for(let j=0;j<a.count;j++) {
   const xx=a.getX(j), y=a.getY(j), zz=a.getZ(j);
   if(Math.abs(xx)<.167&&y>.592&&y<.710&&zz<-.037)sensor.push(j);
 }
}
function weightCushion(f){
 const weight=.86+.106*ss(f,522,583);
 const cat=bones.hips.getWorldPosition(v());
 const support=cat.clone().add(v(0,-.084,-.036));
 const vals=[];
 for(let j=0;j<sensor.length;j+=Math.max(1,Math.floor(sensor.length/115))){
   const p=sideSit.localToWorld(sideSit.getVertexPosition(sensor[j],v()));
   if(Math.abs(p.x-cat.x)<.18&&p.z<.074&&p.z>-.286)vals.push(p.y);
 }
 vals.sort((a,b)=>a-b);
 const low=vals[Math.floor(vals.length*.14)]??support.y;
 /* Deform the occupied top in world contact space, leave the edges inflated. */
 cushion.position.y=.355;
 const center=Math.max(-.017,Math.min(.057,(.355+.0615)-(low+.002)));
 const depression=Math.max(.008,center)*weight;
 for(let j=0;j<seatPos.count;j++){
   const x=seatBase[j*3],y=seatBase[j*3+1],z=seatBase[j*3+2];
   const dx=x+cushion.position.x-cat.x,dz=z+cushion.position.z-cat.z+.037;
   const put=Math.exp(-(dx*dx/.086+dz*dz/.031))*ss(y,-.027,.057);
   seatPos.setXYZ(j,x,y-depression*put,z);
 }
 seatPos.needsUpdate=true;cushion.geometry.computeVertexNormals();cushion.updateMatrixWorld(true);
 flags.seat={low,top:cushion.position.y+.0615-depression,hip:cat.toArray(),weight};
 flags.feet={
   L:bones.footL.getWorldPosition(v()).toArray(),R:bones.footR.getWorldPosition(v()).toArray(),
   kneeL:bones.shinL.getWorldPosition(v()).toArray(),kneeR:bones.shinR.getWorldPosition(v()).toArray()
 };
}

const cushionBase=leanPillow.geometry.attributes.position.array.slice(), pillowPosition=leanPillow.geometry.attributes.position;
const sweater=B.meshes.find(m=>m.isSkinnedMesh&&m.material?.name==='Bento black wool');
const rearIds=[];
if(sweater){
 const a=sweater.geometry.attributes.position;
 for(let i=0;i<a.count;i++)if(Math.abs(a.getX(i))<.147&&a.getY(i)>.915&&a.getY(i)<1.090&&a.getZ(i)<-.049)rearIds.push(i);
}
function softenBack(f){
 const vals=[],rear=v();
 if(sweater) for(let k=0;k<rearIds.length;k+=Math.max(1,Math.floor(rearIds.length/225))){
  const p=sweater.getVertexPosition(rearIds[k],rear).applyMatrix4(sweater.matrixWorld);
  if(Math.abs(p.x-leanPillow.position.x)<.260&&Math.abs(p.y-leanPillow.position.y)<.163)vals.push([p.z,p.x,p.y]);
 }
 vals.sort((a,b)=>a[0]-b[0]);
 const p=vals[Math.floor(vals.length*.14)]??[.8,.15,.74];
 const front=leanPillow.position.z+.109,compression=Math.min(.064,Math.max(0,front-p[0]+.0015));
 for(let i=0;i<pillowPosition.count;i++){
  const x=cushionBase[i*3],y=cushionBase[i*3+1],z=cushionBase[i*3+2];
  const dx=x+leanPillow.position.x-p[1],dy=y+leanPillow.position.y-p[2];
  const mask=Math.exp(-(dx*dx/.052+dy*dy/.027))*ss(z,-.006,.067);
  pillowPosition.setXYZ(i,x,y,z-compression*mask);
 }
 pillowPosition.needsUpdate=true;leanPillow.geometry.computeVertexNormals();
 const wrist=bones.spine.worldToLocal(bonePos('handR'));
 const chest=bones.spine.localToWorld(v(0,.218,0)),head=bones.head.getWorldPosition(v());
 const upper=spineRef?bones.spine.getWorldQuaternion(q()).angleTo(spineRef.q):0;
 flags.lean={sample:vals.length,compression,gap:front-compression-p[0],back:p,chest:chest.toArray(),head:head.toArray(),wrist:wrist.toArray(),
   handOffset:spineRef?bonePos('handR').sub(chest).distanceTo(spineRef.rw):0,tilt:upper};
}
const clothProbe=B.meshes.find(m=>m.material?.name==='Bento charcoal rib');
if(!clothProbe||!sweater||!sideSit)throw Error('The Bento V7 production wardrobe was not loaded');
const wardrobeIds={L:[],R:[],collar:[]};
{
 const a=clothProbe.geometry.attributes.position;
 for(let i=0;i<a.count;i++){
  const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
  if(Math.abs(x)<.117&&y>1.112&&y<1.164&&z>-.085)wardrobeIds.collar.push(i);
  if(Math.abs(x)>.392&&y>.645&&y<.804)wardrobeIds[x<0?'L':'R'].push(i);
 }
 if(Object.values(wardrobeIds).some(a=>a.length<70))throw Error('Cannot calibrate the V7 cuff/collar probes');
}
function wardrobeProbe(){
 const b=clothProbe.matrixWorld;
 const sample=ids=>ids.filter((_,i)=>i%Math.max(1,Math.floor(ids.length/88))===0).map(i=>clothProbe.getVertexPosition(i,v()).applyMatrix4(b));
 const median=(a)=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
 const cuffs=Object.fromEntries(['L','R'].map(side=>{const j=bonePos('hand'+side),points=sample(wardrobeIds[side]),lens=points.map(p=>p.distanceTo(j));return[side,{median:median(lens),p90:lens[Math.floor(lens.length*.9)]}]}));
 const inv=phone.matrixWorld.clone().invert();
 const cuffInPhone=['L','R'].flatMap(side=>sample(wardrobeIds[side])).reduce((n,p)=>{
  p.applyMatrix4(inv);return n+(Math.abs(p.x)<.046&&Math.abs(p.y)<.080&&p.z>-.0081&&p.z<.0056?1:0);
 },0);
 const relative=sample(wardrobeIds.collar).map(p=>bones.spine.worldToLocal(p));
 return {cuffs,cuffInPhone, collar:{samples:relative.length, vertical:Math.max(...relative.map(p=>p.y))-Math.min(...relative.map(p=>p.y)),radius:median(relative.map(p=>Math.hypot(p.x,p.z)))}, counts:Object.fromEntries(Object.entries(wardrobeIds).map(([k,d])=>[k,d.length]))};
}
const sweepAudit=motionAudit();
function stage(f){
 window.roomWaist?.(f);
 const {face,issues}=solve(f);
 const tip=conn.localToWorld(connectors.tip.clone()), end=conn.localToWorld(connectors.end.clone());
 const fixed=A0.clone().add(ADSTART),toward=end.clone().sub(fixed),d=toward.length(),away=toward.normalize();
 placePlug(f);
 adapter.updateMatrixWorld(true);
 const a=adapter.localToWorld(ADSTART.clone());
 shapeWire(a,end,CABLE,f);
 if(f>=FEED_AT&&f<BLACK)paintFeed(f);
 mode(f>=BLACK?2:f>=FEED_AT?3:f>=POWER?1:0);
 flags.pop=Math.ceil(remap(POP,true));flags.black=Math.ceil(remap(BLACK,true));flags.power=Math.ceil(remap(POWER,true));flags.insert=Math.ceil(remap(insert,true));flags.tipGap=tip.distanceTo(face.port);flags.rawSpan=d;
 flags.rThumbHome=phone.worldToLocal(handVertex('R',0)).toArray(); flags.rPalm=phone.worldToLocal(handVertex('R',2)).toArray(); flags.n=face.screen.toArray();flags.up=face.up.toArray(); flags.skinThumb=handVertex('L',0).distanceTo(conn.position);flags.skinIndex=handVertex('L',1).distanceTo(conn.position);
 if(f>=insert&&tip.distanceTo(face.port)>.004)issues.push('USB tip departed intended port '+f);
 if(f>=pickup&&f<=leave&&Math.max(flags.skinThumb,flags.skinIndex)>.031)issues.push('Finger pads miss connector housing');
 if(f<POP&&adapter.position.distanceTo(A0)>.0001)issues.push('Adapter moved before cable taut');
 if(f>=POP&&f<POP+5&&screen!==3)issues.push('Display darkened before socket disconnection');
 if(f>=POP+extractFrames){
   if(flags.plug.wall<-.0015||flags.plug.floor<-.0015||flags.plug.sofa<-.0015)issues.push('Adapter crossed physical blocker');
   if(flags.plug.excess>.002)issues.push('Tether max span exceeded');
   if(flags.wire.floor<-.0015)issues.push('Post-release cable crossed floor');
   if(Math.abs(flags.wire.arc-CABLE)>.005)issues.push('Post-release cable length mismatch');
 }
 weightCushion(f);softenBack(f);camera(f,face);
 flags.garment=wardrobeProbe();
 if(flags.garment.cuffInPhone)issues.push('A fitted black wool cuff entered the phone case');
 if(f>=348&&f<=419&&flags.lean.handOffset>.009)issues.push('Phone reached relative to the torso');
 if(f>=POP&&f<=POP+2&&(flags.lean.compression<.004||flags.lean.tilt<.48))issues.push('Wall release did not coincide with weight on the sofa');
 if(f>=408&&flags.lean.gap<-.018)issues.push('Upper back penetrated the cushion support');
 flags.reveal=Math.ceil(remap(477,true));flags.look=Math.ceil(remap(426,true));flags.resign=Math.ceil(remap(519,true));
 if(f>=FEED_AT&&f<BLACK&&flags.shot==='reveal')issues.push('Outlet shown before the reaction');
 if(f>=419&&flags.seat.hip[1]>.455)issues.push('Bento left the cushion');
 return issues;
}
window.inspectFrame=f=>{const issues=stage(remap(f));
 return [...issues,...inspectHands(B),...inspectNeckline(B),...inspectBlocking({humans:cast,blockers}),...inspectMeshSet(cast,blockers),...sweepAudit(cast,blockers,f,flags.shot,tl.fps)];
};
window.renderFrame=f=>{stage(remap(f));post.render(s,P,lit.look);};
window.metrics=f=>{const i=stage(remap(f));return{f,flags:{...flags},cableLength:CABLE,screen,issues:i,phone:phone.position.toArray(),conn:conn.position.toArray(),adapter:adapter.position.toArray(),R:bones.handR.getWorldPosition(v()).toArray(),L:bones.handL.getWorldPosition(v()).toArray()}};
window.samplePlants=()=>Object.entries(B.plants||{}).map(([side,{lift}])=>({name:'Bento',side,lift,point:bonePos('foot'+side).toArray(),distance:P.position.distanceTo(B.root.position)}));
window.gripDump=f=>{
 stage(remap(f));
 const qp=phone.quaternion.clone().invert(),hh=bones.handR.getWorldQuaternion(q());
 return {f, mark:flags.thumb,orientation:new T.Matrix4().makeRotationFromQuaternion(qp.multiply(hh)).elements,
   hand:gripVerts.R.filter(([j,l,t,n])=>l>.018&&l<.120).filter((_,i)=>i%2===0).map(([j,l,t,n])=>{
    const a=phone.worldToLocal(handMesh.localToWorld(handMesh.getVertexPosition(j,v())));
    return [j,l,t,n,a.x,a.y,a.z];
   })};
};
window.provenance={asset:CAST_ASSET,three:T.REVISION,rig:Object.keys(B.bones).length,meshNodes:B.meshes.length,wardrobe:B.meshes.map(m=>m.material?.name).filter(n=>/^Bento/.test(n??'')),design:tl.design,handMethod:'V7 bind-space calibrated contact with native auto-curl neutral'};
window.ready=true;
