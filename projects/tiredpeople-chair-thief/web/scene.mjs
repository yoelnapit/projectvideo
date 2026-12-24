import * as T from './lib/three.module.js';
import {loadActor} from './glb-actor.js';
import {raniDriver,reachWrist,inspectHands} from './rani-motion.js';
import {petDriver,petStep} from './pet-motion.js';
import {storybookLight} from './anime-look.js';
import {paintedVista,makeGhibliSkyTex} from './ghibli-env.js';
import {createFinish} from './finish.js';
import {inspectBlocking,inspectMeshSet,motionAudit} from './stage-clearance.js';
import {dressCast,inspectNeckline} from './cast-design.js';
import {shoeShadows,createContactShadows} from './contact-shadow.js';

const tl=await(await fetch('timeline.json')).json();
const W=+(new URLSearchParams(location.search).get('w')||1080),H=Math.round(W*16/9);
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion();
const ss=(f,a,b)=>T.MathUtils.smootherstep(f,a,b),ll=T.MathUtils.lerp,sin=Math.sin,cos=Math.cos,PI=Math.PI;
const gs=(f,c,s)=>Math.exp(-(((f-c)/s)**2));
const scene=new T.Scene(),r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(W,H,false);document.body.appendChild(r.domElement);
const P=new T.PerspectiveCamera(44,W/H,.025,36),post=createFinish(r,W,H);
const rig=storybookLight(scene,r,{mood:'golden',span:3.05,mapSize:1536});
rig.key.position.set(-2.98,3.58,3.61);rig.key.target.position.set(.22,.3,.11);rig.key.color.set('#ffe2bb');rig.key.intensity=2.13;
rig.key.shadow.bias=-.00019;rig.key.shadow.normalBias=.015;
rig.fill.color.set('#e4e3f4');rig.fill.groundColor.set('#84614f');rig.fill.intensity=.86;
rig.rim.color.set('#ffe1b7');rig.rim.intensity=.54;rig.bounce.intensity=.22;
rig.look.inkStrength=.151;rig.look.creaseStrength=.16;rig.look.film=.22;rig.look.cinf=.61;rig.look.vig=.16;
scene.background=new T.Color('#aca48d');
const rand=(()=>{let q=83125;return()=>((q=(1664525*q+1013904223)>>>0)/4294967296);})();
function tex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,r.capabilities.getMaxAnisotropy());return t;}
function woodTex(bg,dark,light){return tex(220,102,(d,w,h)=>{
 d.fillStyle=bg;d.fillRect(0,0,w,h);
 for(let i=0;i<1300;i++){d.fillStyle=(i%3?dark:light);d.fillRect(rand()*w,rand()*h,.8+rand()*80,.15+rand()*.85);}
 for(let i=0;i<13;i++){const y=rand()*h;d.beginPath();d.moveTo(-10,y);d.bezierCurveTo(34,y+(rand()-.5)*7,132,y+(rand()-.5)*7,244,y);d.lineWidth=.36+rand()*.65;d.strokeStyle=dark;d.stroke();}
 });}
function threadTex(bg,light,dark){return tex(180,180,(c,w,h)=>{
 c.fillStyle=bg;c.fillRect(0,0,w,h);
 for(let i=0;i<3750;i++){c.fillStyle=i%2?light:dark;const x=rand()*w,y=rand()*h;
  if(i%3)c.fillRect(x,y,1+rand()*3,.4);else c.fillRect(x,y,.5,1+rand()*2.8);
 }});
}
const mat=(c,rr=.84,o={})=>new T.MeshStandardMaterial({color:c,roughness:rr,...o});
function rb(w,h,d,rad){
 const geo=new T.BoxGeometry(w,h,d,5,5,5),p=geo.attributes.position,n=geo.attributes.normal;
 const e=[w/2,h/2,d/2],r=Math.min(rad,...e.map(x=>x*.97)),inn=e.map(x=>x-r);
 for(let i=0;i<p.count;i++){
  const a=[p.getX(i),p.getY(i),p.getZ(i)],z=a.map((a,j)=>Math.max(-inn[j],Math.min(inn[j],a))),f=v(...a).sub(v(...z)).normalize();
  p.setXYZ(i,z[0]+r*f.x,z[1]+r*f.y,z[2]+r*f.z);n.setXYZ(i,f.x,f.y,f.z);
 }
 return geo;
}
const grp=(x,y,z,p=scene)=>{const o=new T.Group();o.position.set(x,y,z);p.add(o);return o;};
const mesh=(g,a,x,y,z,py=scene,cast=true)=>{const o=new T.Mesh(g,a);o.position.set(x,y,z);o.castShadow=cast;o.receiveShadow=true;py.add(o);return o;};
const box=(w,h,d,a,x,y,z,py=scene,rr=.006)=>mesh(rr?rb(w,h,d,rr):new T.BoxGeometry(w,h,d),a,x,y,z,py);
const sp=(s,a,x,y,z,py=scene)=>mesh(new T.SphereGeometry(s,18,14),a,x,y,z,py);
const cyl=(s,e,h,a,x,y,z,py=scene,n=25)=>mesh(new T.CylinderGeometry(s,e,h,n),a,x,y,z,py);
function tube(pts,r,a,py=scene){
 const t=new T.CatmullRomCurve3(pts.map(x=>Array.isArray(x)?v(...x):x));
 return mesh(new T.TubeGeometry(t,Math.max(12,pts.length*3),r,7,false),a,0,0,0,py);
}
function rod(a,b,r,m,py=scene){
 const dx=b.clone().sub(a),q=cyl(r,r,dx.length(),m,...a.clone().lerp(b,.5).toArray(),py,12);q.quaternion.setFromUnitVectors(v(0,1,0),dx.normalize());return q;
}
const wall=mat('#c2aa8b',.93,{map:threadTex('#f6e6ce','rgba(255,252,219,.28)','rgba(134,107,72,.10)')});
const offWhite=mat('#d0bc9c',.87),toneA=woodTex('#b68b66','rgba(67,43,33,.12)','rgba(255,224,187,.17)');
const floorM=['#bd9c7a','#cfae89','#bba185','#b79576','#c2a790','#c8a388'].map(c=>mat(c,.80,{map:toneA}));
const darkWood=mat('#d6a586',.76,{map:woodTex('#79543a','rgba(68,49,40,.27)','rgba(251,198,139,.15)')});
const chalk=mat('#dec49c',.80);
const windowDark=mat('#8d7158',.81);
const zWall=-1.12, winX=.28, xl=-.43, xr=.97, bottom=.837, top=2.15;
box(5,.94,.13,wall,.1,.39,zWall);box(5,1.25,.13,wall,.1,top+.626,zWall);
box(1.98,1.325,.13,wall,xl-.994,1.492,zWall);box(1.97,1.325,.13,wall,xr+.982,1.492,zWall);
box(.12,3.42,4.24,wall,-1.97,1.71,-.17);box(.12,3.42,4.24,wall,2.33,1.71,-.17);
box(4.98,.103,.053,offWhite,.12,.049,-1.035);
for(const x of [xl,xr])box(.080,1.42,.093,darkWood,x,1.492,-1.046);
for(const y of [top,bottom])box(1.475,.072,.093,darkWood,winX,y,-1.046);
box(1.56,.049,.195,chalk,winX,bottom-.021,-1.002);
const view=paintedVista({seed:242,city:false,mood:'golden',width:7.88,height:3.03});
view.position.set(.20,.37,-3.35);scene.add(view);
const skylight=mesh(new T.PlaneGeometry(9,4),new T.MeshBasicMaterial({map:makeGhibliSkyTex('golden'),depthWrite:true}),.39,1.94,-3.66);skylight.userData.ndSkip=true;
box(.032,1.302,.061,chalk,winX,1.492,-1.015);
box(1.331,.037,.037,chalk,winX,1.477,-1.018);
const glass=new T.MeshBasicMaterial({color:'#f5efca',transparent:true,opacity:.074,depthWrite:false,premultipliedAlpha:false});
const gwin=mesh(new T.PlaneGeometry(1.338,1.263),glass,winX,1.493,-1.038,scene,false);gwin.userData.ndSkip=true;
box(4.94,.078,5.7,floorM[0],.15,-.049,.79);
for(let i=0;i<21;i++)for(let k=0;k<6;k++){
 const x=-2.25+k*.86+(i%2)*.38, z=-1.06+i*.218;
 box(.849,.015,.213,floorM[(rand()*floorM.length)|0],x,-.010,z,scene,.002);
}
const F0=.007,CS=.385,CX=.48,CZ=-.174,BX=-.545,BZ=.358;
const rug=tex(256,240,(c,w,h)=>{
 c.fillStyle='#9a6c57';c.fillRect(0,0,w,h);c.fillStyle='#ad8268';c.fillRect(12,11,w-24,h-22);c.lineWidth=2.8;
 c.strokeStyle='#d2af8a';c.strokeRect(15,15,w-30,h-30);c.strokeRect(20,20,w-40,h-40);
 for(let a=0;a<8;a++)for(let b=0;b<6;b++){
  const x=31+a*28,y=34+b*34+((a%2)?10:0);
  c.strokeStyle=((a+b)%2)?'#c5a088':'#976952';c.beginPath();c.moveTo(x,y-8);c.lineTo(x+12,y);c.lineTo(x,y+8);c.lineTo(x-12,y);c.closePath();c.stroke();
  c.fillStyle='#d1a17b';c.fillRect(x-1,y-1,2,2);
 }
 for(let j=0;j<8740;j++){c.fillStyle=j%3?'rgba(248,232,206,.11)':'rgba(101,70,47,.13)';c.fillRect(rand()*w,rand()*h,1.2+rand()*4,.37);}
});
box(2.48,.010,1.72,mat('#f5ebd9',.95,{map:rug}),.18,.002,.49,scene,.014);
for(let i=0;i<59;i++){
 const x=-1.04+i*.0416;
 rod(v(x,.004,1.348),v(x+.005*(rand()-.5),.003,1.381+rand()*.022),.0023,chalk);
}
const moss=mat('#eff3df',.94,{map:threadTex('#6b837c','rgba(232,229,204,.21)','rgba(45,61,56,.18)')});
const mossDark=mat('#869b8d',.93,{map:threadTex('#54726b','rgba(219,217,195,.21)','rgba(30,60,56,.19)')});
const piping=mat('#536c64',.94);
const chair=grp(CX,0,CZ);
const blocks=[];
function record(o,name){o.geometry.computeBoundingBox();const {min,max}=o.geometry.boundingBox;blocks.push({node:o,name,min:min.toArray(),max:max.toArray()});}
const seatBase=box(.730,.108,.674,mossDark,0,.293,0,chair,.045);
const seat=box(.728,.073,.662,moss,0,CS-.0365,.009,chair,.033);
const back=box(.742,.642,.117,mossDark,0,.683,-.308,chair,.044);back.rotation.x=-.115;
const backPillow=box(.699,.531,.095,moss,0,.704,-.261,chair,.043);backPillow.rotation.x=-.107;
record(back,'chair back');record(seatBase,'lower seat frame');
for(const x of [-.332,.332])for(const z of [-.266,.266])rod(v(x*.99,.254,z),v(x*1.092,.010,z*1.14),.024,darkWood,chair);
for(const x of [-.390,.390]){
 const arm=box(.071,.046,.296,darkWood,x,.502,-.131,chair,.018);
 rod(v(x,.466,-.013),v(x,.199,.099),.021,darkWood,chair);
 rod(v(x,.473,-.262),v(x,.278,-.283),.020,darkWood,chair);record(arm,'armrest '+String(x));
}
function ellipse(rx,rz,y,n=26){return Array.from({length:n+1},(_,i)=>[rx*sin(tau(i/n)),y,rz*cos(tau(i/n))]);}function tau(x){return 2*PI*x;}
tube(ellipse(.348,.310,CS-.022),.0043,piping,chair);
for(const x of [-.156,0,.156]){const b=sp(.011,piping,x,.701,-.207,chair);b.scale.set(.82,1,.26);}
const bed=grp(BX,F0,BZ);
const cord=mat('#86725f',.90);
const bedTop=mat('#e1c39c',.94,{map:threadTex('#bb966d','rgba(233,217,185,.17)','rgba(121,92,67,.16)')});
const bedOuter=mat('#d4b68f',.94,{map:threadTex('#916e60','rgba(238,214,172,.19)','rgba(115,65,51,.16)')});
const pillow=sp(1,bedTop,0,.046,0,bed);pillow.scale.set(.356,.049,.277);
const basin=sp(1,bedOuter,0,.046,0,bed);basin.scale.set(.397,.046,.309);
const Arc=[];
for(let i=0;i<37;i++){const a=tau(i/36);Arc.push([.373*sin(a),.079+.049*(1-ss(cos(a),.50,.98)),.281*cos(a)]);}
tube(Arc,.051,bedOuter,bed);tube(Arc.map(a=>[a[0]*1.028,a[1]-.016,a[2]*1.034]),.011,cord,bed);
const markPaw=mat('#715848',.92);
const pp=grp(-.075,.096,.065,bed);
const p0=sp(.032,markPaw,0,0,0,pp);p0.scale.set(1.02,.13,.77);
for(const [x,z] of [[-.032,.025],[-.011,.036],[.013,.035],[.031,.021]]){const a=sp(.010,markPaw,x,-.0008,z,pp);a.scale.y=.27;}
const bowl=grp(-.932,F0,.652);
const porcelain=mat('#8ba8a3',.45),rimMat=mat('#e6dbc1',.48);
cyl(.085,.060,.039,porcelain,0,.024,0,bowl);
cyl(.075,.072,.009,mat('#6d8883',.48),0,.044,0,bowl);
tube(ellipse(.080,.080,.047,22),.004,rimMat,bowl);


const propTerra=mat('#b77359',.83),ceramic=mat('#a4a48b',.78),paper=mat('#ddd0b3',.91);
const shelf=grp(-.94,0,-.815);
box(.598,.043,.274,darkWood,0,.672,0,shelf);
for(const x of [-.257,.257])for(const z of [-.11,.11])rod(v(x,.651,z),v(x,.016,z),.017,darkWood,shelf);
box(.58,.024,.255,darkWood,0,.239,0,shelf);
const books=['#735f52','#8e8b64','#8e765e','#ac846f','#798475'].map(c=>mat(c,.9));
for(let i=0;i<7;i++){const h=.117+.075*rand();box(.036,h,.16,books[i%books.length],-.229+.048*i,.253+h/2,.009,shelf,.003);}
box(.184,.026,.132,paper,.151,.259,.016,shelf,.003);
box(.191,.028,.141,books[1],.165,.282,.014,shelf,.003);
const book=box(.171,.026,.138,books[4],.163,.307,.018,shelf,.003);book.rotation.y=-.13;
const pot=cyl(.118,.087,.139,propTerra,-.10,.766,0,shelf);
cyl(.126,.122,.022,propTerra,-.100,.837,0,shelf);cyl(.109,.110,.010,mat('#5c4d40'),-.100,.846,0,shelf);
const plant=grp(-.10,.851,0,shelf);
const lv=['#718365','#4f6b54','#8b9470','#819054'].map(c=>mat(c,.93));
for(let j=0;j<14;j++){
 const x=(rand()-.5)*.389,z=(rand()-.5)*.308,y=.197+.18*rand();
 rod(v(0,0,0),v(x,y,z),.0036,lv[j%4],plant);
 for(let k=0;k<2;k++){
  const q=.59+k*.25,sg=(j%2?-1:1),a=sp(.064,lv[(j+k)%4],x*q+sg*.024,y*q,z*q,plant);a.scale.set(1.12,.21,.62);a.rotation.set(.2*(j-7),j*.44,sg*(.38+.046*j));
 }
}
const vase=cyl(.05,.064,.16,ceramic,.168,.772,-.016,shelf);
cyl(.036,.051,.045,ceramic,.168,.864,-.016,shelf);
const lamp=grp(1.167,0,-.745);
cyl(.136,.159,.025,darkWood,0,.021,0,lamp);
cyl(.015,.019,1.19,darkWood,0,.606,0,lamp,16);
const shade=mat('#f1d5af',.91,{emissive:'#c9a26b',emissiveIntensity:.12,side:T.DoubleSide});
const lampshade=mesh(new T.CylinderGeometry(.117,.213,.244,32,8,true),shade,0,1.287,0,lamp);
tube(ellipse(.117,.117,1.409),.007,ceramic,lamp);tube(ellipse(.213,.213,1.166),.007,ceramic,lamp);
const candle=new T.PointLight('#ffce84',.78,2.8,1.9);candle.position.set(1.167,1.219,-.745);scene.add(candle);
const couchSide=grp(1.80,F0,-.15);
box(.600,.041,.644,darkWood,0,.366,0,couchSide,.017);
for(const x of [-.228,.228])for(const z of [-.25,.25])rod(v(x,.346,z),v(x*1.06,.011,z*1.10),.021,darkWood,couchSide);
box(.295,.037,.190,books[3],.05,.411,-.135,couchSide,.006);
box(.276,.021,.199,paper,.052,.436,-.158,couchSide,.004);
const cup=grp(-.12,.396,.126,couchSide);
cyl(.055,.045,.077,porcelain,0,.039,0,cup);
cyl(.047,.046,.005,mat('#765231',.82),0,.073,0,cup);
tube([[.039,.066,.017],[.076,.060,.024],[.078,.032,.028],[.046,.022,.016]],.009,porcelain,cup);
const cream=mat('#e2d8b0',.96);
for(let j=0;j<3;j++){
 const a=box(.31,.247,.026,darkWood,-.90-j*.327,1.59+(j%2)*.16,zWall+.082);
 box(.274,.214,.026,cream,a.position.x,a.position.y,a.position.z+.011);
 const ink=mat(j%2?'#bcb38f':'#a9a989',.87);
 for(let i=0;i<4;i++){const q=sp(.032+rand()*.028,ink,a.position.x-.079+i*.052,a.position.y-.031+rand()*.056,a.position.z+.028);q.scale.set(1,.63,.078);}
}
const B=await loadActor(scene,'./Bento-V7.glb'), M=await loadActor(scene,'./Miso.glb');
const cast=[{actor:B,name:'Bento-0'}]; dressCast(cast,{original:true});
rig.finish(B.root,{bands:5});
for(const part of M.meshes.filter(o=>/^Fang/.test(o.name)))part.visible=false;
rig.finish(M.root,{bands:6});
const hpose=raniDriver(B), cpose=petDriver(M,'Miso');
const aud=motionAudit(),shoe=shoeShadows(scene,cast,{floorAt:()=>F0,opacity:.44});
const animalShadow=createContactShadows(4,{width:.126,depth:.124,opacity:.60,spreadHeight:.16});
for(const a of animalShadow)scene.add(a.mesh);
const acc=tl.fps;
const CUT={closer:114, bed:221, hesitate:266, payoff:303, end:435, leap:47, paws:71, settle:119};
const runCycles=3,yawRun= -1.89,runDist=.532, jumpDist=.385;
const heading=v(sin(yawRun),0,cos(yawRun));
const seatCat=v(CX+.108,CS-.008,CZ+.078);
const curveEnd=seatCat.clone().addScaledVector(heading,-jumpDist);
const catStart=curveEnd.clone().addScaledVector(heading,-runDist);catStart.y=F0;
const BHead=()=>B.bones.head.localToWorld(v(0,.16,.082));
const abs=n=>B.bones[n].getWorldPosition(v());
const cushionP=seat.geometry.attributes.position,seatSaved=new Float32Array(cushionP.array);
function shadeChair(weight,contact){
 const c=seat.worldToLocal(contact.clone());
 for(let i=0;i<cushionP.count;i++){
  const x=seatSaved[i*3],y=seatSaved[i*3+1],z=seatSaved[i*3+2];
  const h=ss(y,.001,.029)*Math.exp(-((x-c.x)**2/.063+(z-c.z)**2/.051));
  cushionP.setY(i,y-.0116*weight*h);
 }
 cushionP.needsUpdate=true;seat.geometry.computeVertexNormals();
}
const bedP=pillow.geometry.attributes.position,savedBed=new Float32Array(bedP.array);
function shadeBed(f){
 const sit=f>=CUT.payoff ? .84+.04*sin((f-CUT.payoff)*.13)*Math.exp(-(((f-CUT.payoff)/16)**2)):0;
 for(let i=0;i<bedP.count;i++){
  const x=savedBed[3*i],y=savedBed[3*i+1],z=savedBed[3*i+2];
  const w=Math.exp(-((x+.17)**2/.35+(z+.28)**2/.32))*ss(y,.28,.93);
  bedP.setY(i,y-.22*sit*w);
 }
 bedP.needsUpdate=true;pillow.geometry.computeVertexNormals();
}
function human(f){
 const J=f>=CUT.payoff;
 const start=ss(f,-14,39), leanSit=ss(f,0,44);
 const catchStop=gs(f,56,11),freeze=ss(f,49,75)*(1-ss(f,131,171));
 const lookCat=ss(f,50,101)*(1-ss(f,176,211));
 const down=ss(f,177,223)*(1-ss(f,275,284)),surrender=ss(f,267,299);
 const decay=f-CUT.payoff,rest=.010*sin(.146*decay)*Math.exp(-Math.max(0,decay)*.052), endGaze=ss(f,357,386)*(1-ss(f,394,415));
 const preSpine=.103+.15*leanSit+.062*freeze-.057*ss(f,128,192);
 const blink=[34,102,151,199,278,338,388,413].reduce((s,c)=>Math.max(s,gs(f,c,2.9)),0);
 const foot = J?{L:{z:.387,lift:0,out:.138},R:{z:.412,lift:0,out:.144}}:{L:{z:.098,lift:0,out:.005},R:{z:.143,lift:0,out:.014}};
 B.root.position.set(J?BX-.014:CX-.236,F0,J?BZ-.094:.430);
 B.root.rotation.y=J?.071:.172;
 const q={
  frame:f,feet:foot,
  drop:J?.555+rest:.045+.147*start+.021*freeze-.085*ss(f,135,191),
  shift:J?-.012+.007*endGaze:.015-.037*freeze+.018*sin(f*.054)*ss(f,109,129),
  travel:J?-.105-.015*rest:-.014-.123*leanSit+.031*catchStop-.035*ss(f,111,157)+.033*ss(f,176,209),
  tilt:J?.214+.030*endGaze:preSpine+.051*catchStop,
  twist:J?.03+.238*endGaze:.011+.307*lookCat-.258*down-.089*surrender,
  pelvisRoll:J?-.028:.043*lookCat-.021*down,
  pelvisYaw:J?0:.061*freeze-.069*down,
  yaw:J?.14+1.033*endGaze:.054+1.166*lookCat-.962*down-.13*surrender,
  pitch:J?.108-.082*endGaze+.014*sin(f*.033):.143+.175*lookCat+.395*down-.096*catchStop,
  roll:J?-.074+.098*endGaze:-.02-.17*lookCat+.081*down,
  blink, gaze:J?[.41*endGaze,-.06]:[.25*lookCat-.43*down,-.14-.27*down],
  smile:J?0:.37*(1-ss(f,38,67)),emotion:J||surrender>.4?'tired':catchStop>.47?'surprised':down>.32?'curious':'neutral',
  arms:{L:J?{swing:.52,bend:.83,raise:.13,turn:.24,wave:.12,pitch:.02,gesture:'rest'}:{swing:.065+.32*leanSit+.14*catchStop,bend:.18+.26*leanSit+.17*freeze,raise:-.055+.08*catchStop,turn:.11,wave:.033,gesture:freeze>.3?'open':'rest',weight:.62},
        R:J?{swing:.46,bend:.88,raise:.19,turn:.27,wave:.15,pitch:.02,gesture:'rest'}:{swing:.085+.38*leanSit+.14*catchStop,bend:.19+.26*leanSit+.13*freeze,raise:-.055+.095*catchStop,turn:.12,wave:.032,gesture:freeze>.3?'open':'rest',weight:.67}}
 };
 let result=hpose(q);
 scene.updateMatrixWorld(true);
 if(J) for(const side of ['L','R']){
  const sg=side==='L'?-1:1;
  const k=abs('shin'+side),t=v(k.x+sg*.07,k.y+.129,k.z+.029),pole=v(BX+sg*.326,B.bones.hips.getWorldPosition(v()).y+.15,BZ+.239);
  result.push(...reachWrist(B,side,t,pole,.022));
 }
 if(!J) for(const side of ['L','R']){
  const sg=side==='L'?-1:1, a=abs('hand'+side), knee=abs('shin'+side);
  const weight=ss(f,1,29)*(1-ss(f,143,186));
  const bend=v(knee.x+sg*.068,knee.y+.247+.052*catchStop,knee.z+.142+.056*catchStop);
  const pole=v(abs('hips').x+sg*.295,.79,.493);
  if(weight>0)result.push(...reachWrist(B,side,a.lerp(bend,weight),pole,.024));
 }
 scene.updateMatrixWorld(true);
 return {issues:result,pelvis:abs('hips'),head:BHead(),knees:['shinL','shinR'].map(abs), move:J?'bed':'interrupted',endGaze};
}
function feline(f){
 const t=f/acc;
 const start=CUT.leap,end=CUT.paws;
 let sample;
 if(f<start){
  const progress=Math.min(1,f/start);
  sample=cpose({mode:'run',progress,time:t,cycles:runCycles,distance:runDist/.72,origin:catStart,yaw:yawRun,emotion:'alert',nod:-.021,wag:.18,turn:.08});
 }else if(f<end){
  const u=(f-start)/(end-start),air=T.MathUtils.clamp((u-.19)/.61,0,1);
  const move=.132*ss(f,start+4,end-3);
  const rise=(CS-F0-.006)*ss(u,.18,.79)+.085*sin(PI*air)**2;
  const orig=curveEnd.clone().setY(F0+rise).addScaledVector(heading,move);
  sample=cpose({mode:'jump',progress:u,time:t,origin:orig,yaw:yawRun,wag:.22,turn:.06,emotion:'alert',nod:-.062});
 }else{
  const a=ss(f,end,end+17), progress=ss(f,end+9,CUT.settle),droop=.0116*ss(f,end+2,end+19);
  const cush=seatCat.clone().setY(CS-.006-droop);
  // Deliberate pivot on the cushion (not a camera trick). Turn from the approach line to face the room.
  const turning=f<end+20;
  sample=cpose({mode:turning?'stand':f<CUT.settle?'settle':'sit',progress:turning?a:progress,time:t,origin:cush,yaw:turning?yawRun:yawRun+1.97,pivot:turning?1.97:0,wag:.2,turn:0,
      emotion:f>=CUT.settle?'happy':'neutral', nod:f>=CUT.settle?.038+.022*gs(f,384,15):-.045,blink: f>=CUT.settle?.07+.79*gs(f,321,4)+.87*gs(f,390,7):null});
 }
 const settle=ss(f,end,end+19);
 let checkSurfaces=[];
 for(const [i,k] of ['L','R','hindL','hindR'].entries()){
  const a=sample.feet[k],top=f>=end?CS-.011*settle:F0;
  const shutter=f<start||f>=end;
  animalShadow[i].mesh.visible=shutter;
  if(shutter)animalShadow[i].place(a.toArray(),top);
  checkSurfaces.push(a.y-top);
 }
 shadeChair(settle,M.root.position);
 return {data:sample,surface:checkSurfaces,air:f>=start&&f<end,seat:f>=end};
}


function camera(f,h,c){
 const use=(a,g,k)=>{P.position.copy(a);P.lookAt(g);P.fov=k;P.updateProjectionMatrix();P.updateMatrixWorld(true);rig.look.focus=P.position.distanceTo(g);};
 const fz=h.head.z,part=CUT;
 if(f<part.closer){
  const e=ss(f,0,part.closer);
  use(v(1.399+.106*e,1.453-.069*e,3.265-.313*e),v(.610-.226*e,.740-.055*e,.126),52.8-2.2*e);
  return 'steal';
 }
 if(f<part.bed){
  const e=ss(f,part.closer,part.bed);
  use(v(1.579+.060*e,1.283,2.526-.10*e),v(.383-.037*e,.733,.090),43.8);
  return 'frozen';
 }
 if(f<part.hesitate){
  const e=ss(f,part.bed,part.hesitate);
  use(v(-.351+.031*e,.934,1.629-.092*e),v(BX-.086,.133,BZ+.063),44.6);
  return 'bed';
 }
 if(f<part.payoff){
  const e=ss(f,part.hesitate,part.payoff);
  use(v(.895-.039*e,1.338,2.138-.068*e),v(.197,1.060,h.head.z+.014),40.6);
  return 'glance';
 }
 const e=ss(f,part.payoff,434);
 use(v(.578+.029*e,1.659-.094*e,3.934-.26*e),v(-.057,.590,.173),47.6);
 return 'payoff';
}
const pegs=[];
for(const m of M.meshes){
 if(!m.isSkinnedMesh||m.userData.outline||!/Chest|body|hip|Roll.*coll|Forepaw|toe/i.test(m.name))continue;
 const n=m.geometry.attributes.position.count, step=Math.ceil(n/180);
 const ids=Array.from({length:Math.floor(n/step)},(_,i)=>i*step);
 pegs.push([m,ids]);
}
function catBounds(){
 const min=v(Infinity,Infinity,Infinity),max=v(-Infinity,-Infinity,-Infinity);
 for(const [m,ids] of pegs)for(const i of ids){const p=m.localToWorld(m.getVertexPosition(i,v()));min.min(p);max.max(p);}
 return {lo:min.toArray(),hi:max.toArray(),n:pegs.length};
}
const smaller={...cast[0],radii:{head:.148,body:.114,palmL:.027,palmR:.027,forearmL:.032,forearmR:.032,shinL:.035,shinR:.035,thighL:.050,thighR:.050,shoeR:.036,shoeL:.036}};
function stage(f,doAudit=false,meshAudit=false){
 const c=feline(f), h=human(f);shadeBed(f);shoe();const shot=camera(f,h,c);
 const all=[...h.issues,...c.data.issues];
 const p=c.data,land=c.seat,flight=c.air;
 const hindStand=f>=CUT.paws&&f<CUT.settle;
 const Bdist=h.pelvis.distanceTo(M.root.position);
 const pawX=Object.values(p.feet).map(a=>a.x);
 const pawZ=Object.values(p.feet).map(a=>a.z);
 if(land&&([Math.min(...pawX),Math.max(...pawX)].some(a=>Math.abs(a-CX)>.341)||[Math.min(...pawZ),Math.max(...pawZ)].some(a=>Math.abs(a-CZ)>.313)))all.push('Cat paws beyond the physical cushion');
 if(Math.min(...c.surface)<-.035&&!flight)all.push('Paws under their support surface');
 if(land&&Math.min(...c.surface.slice(0,2))<-.024)all.push('Landing forepaw failed to bear on cushion');
 if(f>=48&&f<=113&&Bdist<.22)all.push('Human overlaps cat path');
 if(f>=CUT.payoff&&Math.abs(h.pelvis.x-BX)>.08)all.push('Bento missed the cat bed');
 if(doAudit){
  all.push(...inspectHands(B),...inspectNeckline(B),...inspectBlocking({humans:[smaller],blockers:blocks}),...aud([smaller],blocks,f,shot,acc));
  if(meshAudit){
    all.push(...inspectMeshSet(cast,blocks));
    if(f>=CUT.leap-4&&f<=CUT.settle)all.push(...inspectMeshSet([{actor:M,name:'Miso'}],blocks.filter(o=>o.name!=='lower seat frame'),.012));
  }
 }
 return {issues:all,world:{frame:f,shot,head:h.head.toArray(),hip:h.pelvis.toArray(),opening:f<CUT.closer,
  paws:Object.fromEntries(Object.entries(p.feet).map(([k,a])=>[k,a.toArray()])), surface:c.surface, Bdist,cat:M.root.position.toArray(),catHead:p.anchors.eyes.toArray(),body:doAudit?catBounds():{},flight,land,feet:[abs('footL').toArray(),abs('footR').toArray()]}};
}
window.inspectFrame=f=>stage(f,true,true).issues;
window.metrics=(f,doMesh)=>stage(f,true,doMesh);
window.renderFrame=f=>{stage(f);post.render(scene,P,rig.look);};
window.samplePlants=()=>Object.entries(B.plants||{}).map(([side,{lift}])=>({name:'Bento-0',side,lift,point:abs('foot'+side).toArray(),distance:P.position.distanceTo(B.root.position)}));
window.provenance={asset:'Bento-V7.glb',pet:'Miso.glb',rig:Object.keys(B.bones).length,petRig:Object.keys(M.bones).length,meshes:M.meshes.map(x=>[x.name,x.material.name]),three:T.REVISION,engine:'native ProjectVideo 3',design:'original'};
window.ready=true;





