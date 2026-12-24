import * as T from './lib/three.module.js';

import {loadActor} from './glb-actor.js';
import {raniDriver, reachWrist, planWalk, naturalWalkPose, palmNormal,inspectHands} from './rani-motion.js';
import {storybookLight} from './anime-look.js';
import {createGhibliWorld,paintedVista,makeGhibliSkyTex,makeGouacheGrassTex,makeGouachePathTex} from './ghibli-env.js';
import {createFinish} from './finish.js';
import {inspectBlocking,inspectMeshSet,motionAudit,inspectLabels} from './stage-clearance.js';
import {dressCast,inspectNeckline} from './cast-design.js';
import {shoeShadows,createContactShadows} from './contact-shadow.js';

const tl=await(await fetch('./timeline.json')).json();
const W=+(new URLSearchParams(location.search).get('w')||1080), H=Math.round(W*16/9);
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),q=()=>new T.Quaternion(),m4=()=>new T.Matrix4();
const ss=(f,a,b)=>T.MathUtils.smootherstep(f,a,b),L=T.MathUtils.lerp; const gs=(f,c,s)=>Math.exp(-(((f-c)/s)**2));
const scene=new T.Scene(), renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(W,H,false);document.body.appendChild(renderer.domElement);
const C=new T.PerspectiveCamera(43,W/H,.026,64),post=createFinish(renderer,W,H);
const lit=storybookLight(scene,renderer,{mood:'golden',span:4.5,mapSize:1536});
lit.key.position.set(3.7,5.8,5.3);lit.key.target.position.set(.46,.16,.35);lit.key.color.set('#ffe1b1');lit.key.intensity=2.04;lit.key.shadow.bias=-.00020;lit.key.shadow.normalBias=.019;
lit.fill.color.set('#d3e2f5');lit.fill.groundColor.set('#796553');lit.fill.intensity=.81;
lit.bounce.intensity=.21;lit.rim.color.set('#ffd99d');lit.rim.intensity=.36;
lit.look.cinf=.67;lit.look.film=.28;lit.look.inkStrength=.15;lit.look.creaseStrength=.17;lit.look.vig=.20;
scene.fog=new T.FogExp2('#d2b799',.033);
const sky=new T.Mesh(new T.SphereGeometry(57,36,24),new T.MeshBasicMaterial({map:makeGhibliSkyTex('golden'),side:T.BackSide,depthWrite:false,fog:false}));sky.userData.sky=true;sky.userData.ndSkip=true;scene.add(sky);
const view=paintedVista({seed:81,width:34,height:8});view.position.set(4,-1.58,-11);scene.add(view);
const ACTOR='Bento-V7.glb', actor=await loadActor(scene,'./'+ACTOR), drive=raniDriver(actor), b=actor.bones, cast=[{actor,name:'Bento-0'}];
actor.root.position.x=.018;
dressCast(cast,{original:true});lit.finish(actor.root,{bands:5});
const shadowFeet=shoeShadows(scene,cast,{opacity:.41});
const pos=x=>b[x].getWorldPosition(v());
const skin=actor.meshes.find(x=>x.isSkinnedMesh&&x.material?.name==='SoftPeach');
const wool=actor.meshes.find(x=>x.material?.name==='Bento charcoal rib');
if(!skin||!wool) throw Error('Calibrated Bento hand/wardrobe absent');
const walk=planWalk(actor,{distance:1.16,frames:125,startFrame:0,zStart:-.18,lead:'R',sustain:true});
const blockers=[];
let randSeed=41983;
const rand=()=>{randSeed=(Math.imul(randSeed,1664525)+1013904223)>>>0;return randSeed/4294967296;};
const mat=(c,r=.82,o={})=>new T.MeshStandardMaterial({color:c,roughness:r,...o});
function grain(color,kind='paper'){
 const a=document.createElement('canvas');a.width=a.height=128;const d=a.getContext('2d');d.fillStyle=color;d.fillRect(0,0,128,128);
 for(let i=0;i<2700;i++){const x=rand()*128,y=rand()*128;d.fillStyle=rand()<.52?'rgba(49,33,24,.10)':'rgba(255,245,217,.14)';d.fillRect(x,y,kind==='wood'?1+rand()*24:1+rand()*3,kind==='wood'?.2+rand()*.7:.4+rand()*.9);}
 if(kind==='wood'){for(let i=0;i<9;i++){const y=rand()*128;d.beginPath();d.moveTo(-4,y);d.bezierCurveTo(35,y+6,95,y-6,132,y);d.strokeStyle='rgba(72,32,19,.13)';d.stroke();}}
 const t=new T.CanvasTexture(a);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),8);return t;
}
const group=(x,y,z,p=scene)=>{const i=new T.Group();i.position.set(x,y,z);p.add(i);return i;};
const obj=(g,a,x,y,z,p=scene,shade=true)=>{const o=new T.Mesh(g,a);o.position.set(x,y,z);o.castShadow=shade;o.receiveShadow=shade;p.add(o);return o;};
function rounded(w,h,d,r){
  const g=new T.BoxGeometry(w,h,d,4,4,4), p=g.attributes.position, n=g.attributes.normal, e=[w/2,h/2,d/2],c=e.map(a=>a-Math.min(r,w*.49,h*.49,d*.49)),s=p.count;
  r=Math.min(r,w*.49,h*.49,d*.49);
  for(let i=0;i<s;i++){const a=[p.getX(i),p.getY(i),p.getZ(i)], u=a.map((z,j)=>Math.abs(z/e[j])>.98?Math.sign(z)*e[j]:Math.sign(z)*Math.max(0,(Math.abs(z)/e[j])*e[j]+Math.min(r,e[j]*.34)*Math.abs(z/e[j]))), k=u.map((z,j)=>Math.max(-c[j],Math.min(c[j],z))), m=v(...u).sub(v(...k)).normalize();p.setXYZ(i,k[0]+r*m.x,k[1]+r*m.y,k[2]+r*m.z);n.setXYZ(i,m.x,m.y,m.z);}
  return g;
}
function RoundedBoxGeometry(w,h,d,_c,r){return rounded(w,h,d,r);}
const box=(w,h,d,a,x,y,z,p=scene,r=.006)=>obj(r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),a,x,y,z,p);
const sp=(r,a,x,y,z,p=scene)=>obj(new T.SphereGeometry(r,16,12),a,x,y,z,p);
const cylinder=(r1,r2,h,a,x,y,z,p=scene,n=22)=>obj(new T.CylinderGeometry(r1,r2,h,n),a,x,y,z,p);
function tube(coords,r,a,p=scene,n=22){
 const c=new T.CatmullRomCurve3(coords.map(a=>Array.isArray(a)?v(...a):a));
 return obj(new T.TubeGeometry(c,n,r,7,false),a,0,0,0,p);
}
function rail(a,b,r,mt,p=scene){
 const o=cylinder(r,r,a.distanceTo(b),mt,...a.clone().lerp(b,.5).toArray(),p,14);
 o.quaternion.setFromUnitVectors(v(0,1,0),b.clone().sub(a).normalize());return o;
}
const bounds=(node,name)=>{node.geometry.computeBoundingBox();const {min,max}=node.geometry.boundingBox;blockers.push({name,node,min:min.toArray(),max:max.toArray()});};
const wood=mat('#f9eed9',.92,{map:grain('#d8ac88','wood')});
const trim=mat('#dbcdbc',.86);
const stained=mat('#fff4dd',.73,{map:grain('#a75342','wood')});
const stainedInset=mat('#d79576',.81,{map:grain('#955445','wood')});
const basin=mat('#fff6e9',.97,{map:makeGouacheGrassTex()});
const ground=obj(new T.PlaneGeometry(54,54),basin,0,-.02,0);ground.rotation.x=-Math.PI/2;ground.castShadow=false;
const lane=obj(new T.PlaneGeometry(7.95,14),mat('#d1c5b6',.96,{map:makeGouachePathTex()}),2.97,-.013,-2.4);lane.rotation.x=-Math.PI/2;lane.castShadow=false;
const walkStone=['#b6a99d','#ab9d90','#91877f','#a9998c','#b8a99a'].map(x=>mat(x,.93)); 
for(let ri=0;ri<15;ri++)for(let col=0;col<5;col++){
 const z=-2.8+ri*.48, x=-.42+col*.279+((ri%2)?-.085:0);
 const j=box(.274,.033,.468,walkStone[(rand()*walkStone.length)|0],x,-.018,z,scene,.009);j.rotation.y=.006*(rand()-.5);
}
const DX=-.63,HINGEZ=2.15,LOCZ=1.197,LY=.945;
const jamb=group(DX,0,0);
for(let i=0;i<15;i++){
 const y=.076+i*.175;
 for(const [z,w] of [[-1.68,5.23],[3.64,2.92]]){
  box(.10,.168,w,wood,-.056,y,z,jamb,.009);
 }
 if(y>1.96)box(.10,.167,1.25,wood,-.056,y,1.55,jamb);
}
box(.25,.056,1.28,walkStone[0],-.723,.012,1.55);
for(const z of [.91,2.19])box(.151,2.12,.094,trim,-.687,1.073,z);
box(.153,.095,1.36,trim,-.687,2.148,1.55);
const leftWall=box(.1,2.1,5.22,wood,-.74,1,-1.70);leftWall.visible=false;bounds(leftWall,'front siding before jamb');
const rightWall=box(.1,2.1,2.89,wood,-.74,1,3.64);rightWall.visible=false;bounds(rightWall,'front siding after jamb');
const door=group(DX,.02,HINGEZ);
const leaf=box(.054,2.043,1.199,stained,0,1.02,-.609,door);bounds(leaf,'hinged front door');
for(const [y,h] of [[.382,.57],[1.03,.48],[1.61,.46]]){
 box(.023,h,1.005,stainedInset,.028,y,-.604,door,.013);
 box(.024,h-.065,.944,stained,.037,y,-.604,door,.014);
 for(const dz of [-.432,.432])box(.023,h-.106,.010,stainedInset,.05,y,-.604+dz,door,.004);
}
const lockMetal=mat('#957450',.37,{metalness:.62}), lockRim=mat('#d3a261',.38,{metalness:.48});
const lockBody=box(.026,.138,.055,lockMetal,.046,LY-.02,LOCZ-HINGEZ,door,.012);
const lockRing=cylinder(.031,.031,.018,lockRim,.066,LY-.02,LOCZ-HINGEZ,door);lockRing.rotation.z=Math.PI/2;
const lockHole=box(.005,.017,.0047,mat('#362623',.78),.077,LY-.02,LOCZ-HINGEZ,door,.001);
const handle=cylinder(.023,.027,.077,lockRim,.085,LY+.055-.02,LOCZ-HINGEZ,door);handle.rotation.z=Math.PI/2;
const warmFlo=mat('#9c7554',.77), warmWall=mat('#756356',.92), interior=group(-.87,0,1.54);
box(2.6,.067,1.32,warmFlo,-1.23,.014,0,interior);
box(.13,2.10,1.69,warmWall,-2.49,1.07,0,interior);
for(let i=0;i<10;i++)box(.012,.003,1.20,walkStone[2],-.11-i*.24,.05,0,interior,.001);
const bulb=new T.PointLight('#ffd68a',1.1,3,1.9);bulb.position.set(-1.42,1.64,1.74);scene.add(bulb);
const rainTrim=mat('#69554b',.9);
box(.82,.08,1.86,rainTrim,-.79,2.23,1.55);box(.055,.13,1.94,trim,-.367,2.16,1.55);
const lampG=group(-.527,1.72,.67);
box(.05,.11,.095,lockMetal,0,0,0,lampG);
rail(v(.01,0,0),v(.17,0,0),.014,lockMetal,lampG);
const lampGlass=mat('#f5cb91',.52,{emissive:'#d99d4a',emissiveIntensity:.17});
box(.14,.204,.151,lampGlass,.168,-.116,0,lampG,.031);
for(const y of [-.23,-.007])cylinder(y<-.12?.070:.102,.087,.038,lockMetal,.170,y,0,lampG,6);
for(const a of [0,1,2,3])rail(v(.11+(a%2)*.119,-.22,-.068+(a>1?.136:0)),v(.11+(a%2)*.119,-.022,-.068+(a>1?.136:0)),.006,lockMetal,lampG);
const shadows=createContactShadows(2,{width:1.85,depth:3.35,opacity:.44,spreadHeight:.28});
const clay=mat('#a35b43',.94),darkEarth=mat('#413228',1);
const leaves=['#547261','#5f7753','#7e8e59','#42634c','#9b9f63'].map(c=>mat(c,.94));
function shrub(x,y,z,s=1,pot=false,r=0){
 const G=group(x,y,z);G.rotation.y=r;
 if(pot){cylinder(.167*s,.116*s,.213*s,clay,0,.107*s,0,G);cylinder(.176*s,.17*s,.042*s,clay,0,.218*s,0,G);cylinder(.163*s,.163*s,.012*s,darkEarth,0,.227*s,0,G);}
 const start=pot?.231*s:0;
 for(let i=0;i<10;i++){
  const ax=(rand()-.5)*.46*s,az=(rand()-.5)*.55*s,h=(.21+rand()*.23)*s;
  rail(v(0,start,0),v(ax,start+h,az),.0065*s,leaves[3],G);
  for(let k=0;k<3;k++){
   const f=.42+k*.25,d=(k%2===0?1:-1);const ln=sp((.075+rand()*.043)*s,leaves[(rand()*leaves.length)|0],ax*f+d*.06*s,start+h*f,az*f,G);
   ln.scale.set(1.26,.27,.68);ln.rotation.set((rand()-.5)*1.1,rand()*6,-d*.53-.28);
  }
 }
 return G;
}
shrub(-.504,0,.36,.89,true,.4);shrub(-.66,0,2.56,1.12,true,-.4);shrub(2.83,-.006,-.55,1.4);shrub(2.96,-.015,1.0,1.35);
for(let i=0;i<8;i++)shrub(3.36+rand()*1.68,-.015,-2.9+rand()*6.0,.78+rand()*.62);
const smallStone=mat('#9a8574',.98);
for(let i=0;i<30;i++){ const x=.86+rand()*.24,z=-2.4+rand()*6;const r=.005+rand()*.011;const o=sp(r,smallStone,x,-.003,z);o.scale.set(1.7,.47,.9);}
const binsMat=mat('#673e26',.95);
const turf=box(.44,.012,.71,mat('#86584d',.98,{map:grain('#997057')}),-.36,.003,1.55,scene,.004);
for(let i=0;i<9;i++)box(.37,.003,.011,binsMat,-.36,.011,1.23+i*.079,scene,.001);


const car=group(1.93,0,-1.43);
const carPaint=mat('#3e7b78',.38,{metalness:.23});
const carBelow=mat('#245254',.65,{metalness:.18}),rubber=mat('#242e33',.93), carTrim=mat('#2a323b',.66),bright=mat('#dbcdb1',.36,{metalness:.48});
const carGlass=mat('#a5c6c4',.26,{transparent:true,opacity:.21,depthWrite:false,metalness:.35,side:T.DoubleSide});
const ghostReflection=new T.MeshBasicMaterial({color:'#d9ebdb',transparent:true,opacity:.13,depthWrite:false,side:T.DoubleSide});
function polygon(points,m,py=car) {
 const positions=[]; for(let i=1;i<points.length-1;i++)positions.push(...points[0],...points[i],...points[i+1]);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.computeVertexNormals();
 const o=obj(geo,m,0,0,0,py,false);o.receiveShadow=true;return o;
}
function bodyLoft(){
 const sections=[[-1.70,.64,.345,.62],[-1.56,.795,.281,.690],[-1.15,.815,.284,.749],[-.40,.826,.302,.797],[.93,.829,.302,.789],[1.43,.79,.310,.755],[1.62,.70,.397,.689]];
 const p=[],ix=[],norm=[];
 for(let i=0;i<sections.length;i++){
  const [z,w,lo,hi]=sections[i],h=(hi-lo);
  for(const [x,y] of [[-w*.86,lo],[-w*.97,lo+.10*h],[-w,lo+.35*h],[-w*.985,hi-.15*h],[-w*.90,hi],[-w*.70,hi+.011],[w*.70,hi+.011],[w*.90,hi],[w*.985,hi-.15*h],[w,lo+.35*h],[w*.97,lo+h*.10],[w*.86,lo]]){
   p.push(x,y,z);norm.push(v(x,y-(lo+hi)*.5,z*.07).normalize().toArray());
  }
  if(i>0)for(let j=0;j<12;j++){
   const A=(i-1)*12+j,B=(i-1)*12+(j+1)%12,Q=i*12+j,R=i*12+(j+1)%12;ix.push(A,Q,B,B,Q,R);
  }
 }
 for(let j=1;j<=10;j++){ix.push(0,j,j+1);ix.push(72,72+j+1,72+j);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(norm.flat(),3));g.setIndex(ix);
 const m=carPaint.clone();m.side=T.DoubleSide;return obj(g,m,0,0,0,car);
}
bodyLoft();
box(1.53,.126,.226,carBelow,0,.424,1.53,car,.061);
box(1.39,.066,.22,bright,0,.393,1.555,car,.031);
box(1.46,.103,.264,carBelow,0,.421,-1.54,car,.042);
const tyreShadow=shadows[0];scene.add(tyreShadow.mesh);tyreShadow.place([1.93,0,-1.43],-.009);
for(const [i,x] of [-.775,.775].entries()) for(const z of [-1.08,1.01]){
 const a=cylinder(.304,.304,.201,rubber,x,.301,z,car,32);a.rotation.z=Math.PI/2;
 const x2=x+(i?1:-1)*.107;
 const rim=cylinder(.201,.204,.021,bright,x2,.301,z,car,22);rim.rotation.z=Math.PI/2;
 const hub=cylinder(.064,.064,.028,carTrim,x2+(i?.021:-.021),.301,z,car,16);hub.rotation.z=Math.PI/2;
 for(let j=0;j<5;j++){
  const A=j*Math.PI*.40;const lug=cylinder(.024,.024,.020,carTrim,x2+(i?.017:-.017),.301+.12*Math.sin(A),z+.12*Math.cos(A),car,10);lug.rotation.z=Math.PI/2;
 }
}
const rear=[[-.669,.779,1.525],[.669,.779,1.525],[.544,1.224,1.099],[-.544,1.224,1.099]];
const wind=[[-.681,.795,-.83],[.681,.795,-.83],[.543,1.228,-.38],[-.543,1.228,-.38]];
box(1.148,.096,1.65,carPaint,0,1.265,.36,car,.044);
box(1.107,.033,1.47,carBelow,0,1.235,.35,car,.022);
for(const gg of [rear,wind]){
 const gl=polygon(gg,carGlass);gl.renderOrder=8;
 for(let i=0;i<4;i++) rail(v(...gg[i]),v(...gg[(i+1)%4]),i%2===0?.043:.045,carPaint,car);
}
for(const [lo,hi] of [[.24,.32],[.59,.623]]){
 const dot=(i,x)=>v(...rear[i]).lerp(v(...rear[i+1]),x).toArray();
 const b=dot(0,lo),c=dot(2,1-lo+.115),d=dot(2,1-hi+.115),a=dot(0,hi);
 const gl=polygon([b,a,d,c],ghostReflection);gl.position.z=.003;gl.renderOrder=9;
}
for(const sign of [-1,1]){
 const gg=[...wind.filter(a=>a[0]*sign>0),...rear.filter(a=>a[0]*sign>0)].sort((a,b)=>a[2]-b[2]);
 const points=sign>0?[gg[0],gg[1],gg[2],gg[3]]:[gg[3],gg[2],gg[1],gg[0]];
 const gl=polygon(points,carGlass);gl.renderOrder=8;
 for(let i=0;i<4;i++)rail(v(...points[i]),v(...points[(i+1)%4]),.037,carPaint,car);
 rail(v(sign*.687,.794,.20),v(sign*.552,1.227,.19),.032,carBelow,car);
 box(.04,.038,.15,bright,sign*.819,.728,.19,car,.011);
 box(.04,.038,.15,bright,sign*.820,.727,-.475,car,.011);
 tube([[sign*.81,.805,-.63],[sign*.94,.815,-.61],[sign*.99,.827,-.57]],.027,carBelow,car,9);
 box(.148,.077,.11,carPaint,sign*.994,.86,-.587,car,.034);
}
const muff=mat('#514b46',.93), darkSeat=mat('#354740',.90), upholstery=mat('#5f6d5d',.91);
box(1.327,.048,.945,muff,0,.756,.93,car,.016);
for(const x of [-.36,.36]){
 box(.625,.401,.095,darkSeat,x,.935,.417,car,.031);
 box(.53,.36,.038,upholstery,x,.925,.47,car,.03);
 box(.22,.15,.11,darkSeat,x,1.152,.42,car,.026);
}
const lamps=[];
for(const x of [-.602,.602]){
 box(.294,.127,.062,carTrim,x,.605,1.599,car,.021);
 const tail=mat('#ab5240',.42,{emissive:'#fc441e',emissiveIntensity:0});
 box(.264,.082,.058,tail,x,.613,1.631,car,.025);
 const turn=mat('#f19438',.43,{emissive:'#ffc459',emissiveIntensity:0});lamps.push(turn);
 box(.100,.041,.059,turn,x*1.116,.593,1.651,car,.010);
 box(.106,.012,.049,bright,x,.612,1.659,car,.004);
}
const plate=mat('#495657',.77,{map:grain('#bcad8b')});
box(.329,.121,.015,carTrim,0,.552,1.641,car,.016);box(.303,.093,.015,plate,0,.552,1.65,car,.01);
for(let x=-2;x<=2;x++)box(.029,.043,.006,carTrim,x*.032,.552,1.66,car,.001);
box(.168,.025,.017,bright,0,.724,1.57,car,.006);
const gloss=mat('#534941',.79);
tube([[-.381,.826,1.508],[-.053,.813,1.518],[.329,.822,1.504]],.009,gloss,car,13);
const brand=sp(.023,bright,0,.721,1.589,car);brand.scale.set(1,.71,.23);
function paper(c){return mat('#fff5e8',.96,{map:grain(c),side:T.DoubleSide});}
const paperM=[paper('#c98a49'),paper('#b78354'),paper('#d7a765'),paper('#a46141'),paper('#f5c93d')];
const ropeM=[mat('#986035',.98),mat('#815333',.94),mat('#af783d',.96),mat('#83472b',.93),mat('#b98229',.94)];
const fruit=[mat('#b64d26',.85),mat('#d07a3e',.79),mat('#e9ac5b',.86),mat('#67805a',.91),mat('#8aa464',.90)];
function grocery(id,py,x,y,z,w,h,d,{contents=true,useHandles=true}={}){
 const rig=group(x,y,z,py),paperGroup=group(0,0,0,rig), mt=paperM[id],rop=ropeM[id];
 const offset=.138, top=-offset, positions=[], uv=[], index=[];
 const P=[[-.45,-.50],[-.27,-.50],[.015,-.50],[.27,-.50],[.45,-.50],[.50,-.34],[.50,.02],[.50,.34],[.45,.50],[.27,.50],[.015,.50],[-.27,.50],[-.45,.50],[-.50,.34],[-.50,.02],[-.50,-.34]];
 for(let iy=0;iy<5;iy++)for(let j=0;j<P.length;j++){
   const [xx,zz]=P[j],fract=iy/4,bell=Math.sin(fract*Math.PI), rr=Math.sin(j*2.7+id*7.0+iy*.65);
   const yy=top-(1-fract)*h+(iy===4?.008*Math.sin(j*2.4+id):.005*Math.sin(j*2.1+iy));
   positions.push(xx*w*(.89+.12*fract+.075*bell+(j%4===2?.043*rr:0)),yy,zz*d*(.89+.12*fract+.066*bell+.035*rr));
   uv.push(j/P.length,fract);
   if(iy){const a=(iy-1)*P.length+j,b=(iy-1)*P.length+(j+1)%P.length,c=iy*P.length+j,d=iy*P.length+(j+1)%P.length;index.push(a,b,c,b,d,c);}
 }
 for(let j=1;j<P.length-1;j++)index.push(0,j+1,j);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();
 const body=obj(g,mt,0,0,0,paperGroup);
 const rim=[];
 for(let j=0;j<=P.length;j++){const p=(4*P.length+j%P.length)*3;rim.push(positions.slice(p,p+3));}
 tube(rim,.00235,mt,paperGroup,40);
 box(w*.83,.008,d*.82,mat(id===4?'#9b702e':'#765139',.98),0,top-.077,0,paperGroup,.005);
 for(const px of [-1,1]){
  tube([[px*w*.40,top-h+.016,d*.43],[px*w*.43,top-h*.65,d*.478],[px*w*.46,top-h*.18,d*.474],[px*w*.43,top-.018,d*.48]],.00105,rop,paperGroup,16);
 }
 if(contents){
  const nn=id===4?2:id%2?2:3;
  for(let j=0;j<nn;j++){
   const dx=w*(-.23+j*.23), yy=top-.025+rand()*.024,dz=d*(rand()-.5)*.34;
   const item=sp((id%2?.045:.047)+rand()*.012,fruit[(id+j)%3],dx,yy,dz,paperGroup);
   item.scale.set(.94,1+rand()*.14,.93);
   cylinder(.003,.004,.014,fruit[3],dx,yy+.050,dz,paperGroup,7);
  }
  if(id===1){const a=sp(.046,fruit[2],-.042,top+.007,-.022,paperGroup);a.scale.set(.61,2.38,.62);a.rotation.z=.19;}
  if(id===3||id===4){
   for(let j=0;j<4;j++){const jn=sp(.047,fruit[3+j%2],w*(.05+j*.06),top+.006+j*.013,-d*.14,paperGroup);jn.scale.set(.62,1.08,.47);jn.rotation.z=(j-1.6)*.31;}
  }
 }
 // Crown widths are tiny relative to the closed fist. The lower paper attachment points never move.
 const links=[];
 if(useHandles)for(const sign of [-1,1])for(const lr of [-1,1]){
  const base=v(lr*w*.252,top-.011,sign*d*.469);
  const coreMat=rop;
  const line=rail(v(),v(0,1,0),id===4?.0045:.00365,coreMat,rig);
  const shank=rail(v(),v(0,1,0),id===4?.0045:.00365,coreMat,rig);
  const notch=sp(id===4?.0045:.00365,coreMat,0,0,0,rig);
  links.push({line,shank,notch,base,sign,lr});
  box(.041,.038,.0022,mt,base.x,base.y-.004,base.z+sign*.003,paperGroup,.001);
 }
 function placeLink(mesh,U,V){const delta=V.clone().sub(U);mesh.scale.y=Math.max(delta.length(),.001);mesh.position.copy(U).lerp(V,.5);mesh.quaternion.setFromUnitVectors(v(0,1,0),delta.normalize());}
 function handles(delta=v(),pin=v(0,0,1)){
  let ends=[];
  for(const {line,shank,notch,base,sign,lr} of links){
   const end=delta.clone().addScaledVector(pin,lr*.0115).add(v(0,sign*.003,0));
   const elbow=end.clone().lerp(base,.362);elbow.x+=base.x*.101;elbow.z+=base.z*.072;
   placeLink(line,end,elbow); placeLink(shank,elbow,base);notch.position.copy(elbow);ends.push(end);
  }
  return ends;
 }
 handles();
 return {rig,body,paperGroup,handles,id,w,h,d};
}
const hiddenBag=grocery(4,car,-.043,1.116,1.093,.271,.227,.174,{contents:true});
hiddenBag.rig.rotation.y=-.14;
const bags=[
 {item:grocery(0,scene,0,0,0,.256,.276,.157),side:'R',off:v(.044,0,.087),roll:.10,yaw:.41,order:0},
 {item:grocery(1,scene,0,0,0,.231,.246,.141),side:'R',off:v(.057,-.048,-.088),roll:.12,yaw:-.29,order:1},
 {item:grocery(2,scene,0,0,0,.258,.295,.153),side:'L',off:v(-.020,-.013,.086),roll:-.08,yaw:-.20,order:2},
 {item:grocery(3,scene,0,0,0,.225,.249,.151),side:'R',off:v(.215,-.102,.050),roll:.39,yaw:-.03,order:3}
];
const key=group(0,0,0);const keyDark=mat('#855b41',.70), keySilver=mat('#ded9c1',.33,{metalness:.61});
const keyRing=obj(new T.TorusGeometry(.0215,.0025,8,24),keySilver,.010,-.003,0,key);keyRing.rotation.y=.19;
const keyFob=box(.035,.044,.012,carTrim,.033,-.025,.004,key,.005);
box(.019,.012,.002,mat('#797c69',.68),.033,-.018,.011,key,.002);
const shaft=box(.064,.014,.0059,keySilver,-.049,0,0,key,.0020);
box(.020,.021,.008,keyDark,-.012,0,0,key,.004);
for(let j=0;j<3;j++)box(.006,.0058,.006,keySilver,-.059-j*.008,-.0068+j*.001,0,key,.0007);
const tip=group(-.081,0,0,key);



const pineShade=mat('#79604e',.91,{map:grain('#c9967d','wood')});
const warmRail=mat('#b98f66',.86,{map:grain('#b88862','wood')});
box(2.62,2.16,.086,pineShade,-1.23,1.07,-.668,interior);
box(2.62,2.16,.086,pineShade,-1.23,1.07,.668,interior);
box(2.64,.115,1.36,warmWall,-1.23,2.095,0,interior);
for(const j of [-1,1]){
 box(2.58,.080,.036,warmRail,-1.23,.085,j*.614,interior);
 box(2.58,.043,.040,warmRail,-1.23,.733,j*.613,interior);
 box(2.58,.026,.023,warmRail,-1.23,1.037,j*.618,interior);
}
for(const x of [-.30,-.58,-.86,-1.14,-1.42,-1.70,-2.0])box(.014,.609,.034,warmRail,x,.397,-.614,interior);
box(.10,.455,.310,warmRail,-1.261,1.39,-.609,interior,.004);
box(.116,.399,.265,mat('#7d8470',.96),-1.261,1.39,-.594,interior,.006);
const bench=group(-1.115,.008,.450,interior);
box(.527,.057,.322,warmRail,0,.402,0,bench,.009);
for(const bx of [-.224,.224])for(const bz of [-.12,.12])box(.038,.387,.031,warmRail,bx,.197,bz,bench,.004);

const handBasis={}, mark={}, sets={}, cuffSites={};
scene.updateMatrixWorld(true);
for(const side of ['L','R']){
 const H=b['hand'+side],sg=side==='L'?-1:1;
 const long=H.position.clone().normalize(),thumb=v(0,0,1).addScaledVector(long,-long.z).normalize(),normal=long.clone().cross(thumb).multiplyScalar(sg),zero=H.getWorldPosition(v());
 handBasis[side]={long,thumb,normal};
 const best=[[Infinity,-1],[Infinity,-1],[Infinity,-1],[Infinity,-1],[Infinity,-1]];
 const attr=skin.geometry.attributes.position, h=[];
 for(let i=0;i<attr.count;i++){
  const p=v().fromBufferAttribute(attr,i).sub(zero), l=p.dot(long),t=p.dot(thumb),n=p.dot(normal);
  if(l<-.02||l>.116||Math.abs(t)>.062||Math.abs(n)>.043)continue;
  if(i%13===0&&l>.023)h.push(i);
  const targets=[[.050,.050,.013],[.086,.015,.014],[.040,.008,.019],[.040,-.018,.019],[.072,-.019,.015]];
  targets.forEach((a,j)=>{const z=(l-a[0])**2+(t-a[1])**2+(n-a[2])**2;if(z<best[j][0])best[j]=[z,i];});
 }
 mark[side]=best.map(x=>x[1]);sets[side]=h;
 if(best.some(x=>x[1]<0)||h.length<45)throw Error('Could not calibrate Bento contact');
 cuffSites[side]=[];
 for(let i=0;i<wool.geometry.attributes.position.count;i+=3){
  const p=v().fromBufferAttribute(wool.geometry.attributes.position,i).sub(zero);
  const l=p.dot(long);if(l>-.065&&l<-.015&&Math.abs(p.dot(thumb))<.060&&Math.abs(p.dot(normal))<.049)cuffSites[side].push(i);
 }
}
function spot(which,side,j){const m=which===0?skin:wool;return m.localToWorld(m.getVertexPosition(j,v()));}
const digit=(side,j)=>spot(0,side,mark[side][j]);
function handContact(side){
 const inside=palmNormal(actor,side);
 // The handle crowns sit in the channel between curved fingers and the palm.
 return digit(side,2).lerp(digit(side,3),.54).addScaledVector(inside,.0053);
}
function pinch(){return digit('L',0).lerp(digit('L',1),.54);}
const gripNode={L:group(0,0,0),R:group(0,0,0)};
const keyMeet=group(0,0,0);
const clips={
 end:660, cut0:61,cut1:108,cut2:206,cut3:307,cut4:437,cut5:506,cut6:577,
 connect:236, turn:269, remove:292, leave:306, openStart:311, openEnd:396, stare:470, lock:532
};
const FT=clips;
const yawAt=(f)=>-.22*ss(f,95,165)+.23*ss(f,387,434)+.94*ss(f,450,486)-.68*ss(f,587,622);
function pose(f){
 const w=naturalWalkPose({...walk,f,blinkFrames:[]});
 const load=1-ss(f,82,124), wristWork=ss(f,149,184)*(1-ss(f,316,377));
 const slip=gs(f,14,10),catching=gs(f,26,9),heave=gs(f,159,22)+.62*gs(f,202,18);
 const soft=ss(f,385,413)*(1-ss(f,450,478)),notice=ss(f,452,475)*(1-ss(f,511,563));
 const defeat=ss(f,589,638), push=ss(f,302,331)*(1-ss(f,341,380));
 const blink=[25,86,149,201,351,409,473,598,626].reduce((z,c)=>Math.max(z,gs(f,c,c===626?4.6:2.25)),0);
 const shift=.021+ w.shift+.035*catching-.027*wristWork+.017*notice-.010*defeat;
 const drop=w.drop+.033*load+.019*catching+.018*heave+.020*push+.021*defeat;
 const tilt=.049+.054*load+.090*catching+.106*heave+.070*wristWork-.046*soft+.040*defeat;
 const twist=w.twist-.18*wristWork-.12*push+.27*notice+.13*ss(f,472,497)*(1-ss(f,581,621));
 const yaw=yawAt(f)-.22*wristWork-.19*push+.021*Math.sin(f*.061);
 const pitch=.027+.24*slip+.20*heave+.19*wristWork+.055*push-.080*soft-.14*notice+.069*defeat;
 const roll=.056*load+.15*catching+.094*wristWork-.047*soft-.06*notice-.045*defeat;
 const face=defeat>.39?'tired':notice>.45?'surprised':slip>.65?'surprised':wristWork>.55?'focused':'neutral';
 const res=drive({...w,shift,drop,tilt,twist,yaw,pitch,roll,blink,smile:.49*soft,emotion:face,
   gaze:[-.24*wristWork+.36*notice+.12*ss(f,433,463)-.24*defeat,-.29*slip-.19*wristWork+.08*notice],
   arms:{ L:{swing:.05+.36*wristWork+.08*push,raise:.030+.015*load+.025*heave,bend:.33+.25*wristWork+.08*catching,fold:.060,turn:.32-.22*wristWork,wave:-.08+.15*wristWork,pitch:.095, fingers:[.69,.77,.91,.94,.87]},
          R:{swing:.075+.055*heave+.24*catching+.067*notice,raise:.135+.022*load+.055*catching,bend:.31+.102*load+.40*catching,fold:.08,turn:.13-.15*catching,wave:-.03-.09*heave,pitch:-.04,gesture:'fist',weight:.91}}
 });
 scene.updateMatrixWorld(true);
 const meet=v(DX+.077,LY,LOCZ);
 const travel=ss(f,183,FT.connect)*(1-ss(f,FT.remove,FT.leave));
 const keyTurn=ss(f,241,258)-ss(f,279,FT.remove);
 if(travel>0){
  const home=pinch(),goal=v(meet.x+.0805,meet.y,meet.z);
  const touch=ss(f,229,FT.connect)*(1-ss(f,FT.remove,FT.leave));
  goal.x+=.034*(1-touch);goal.y-=.012*(1-touch);
  goal.y+=.006*(gs(f,211,7)-.5*gs(f,227,6))*(1-touch);
  const aim=home.clone().lerp(goal,travel);
  // Iteration is supported by the hand-space IK API; only native wrist controls move the joints.
  const pole=v(-.40,.717,.68);
  for(let i=0;i<4;i++){
   const delta=aim.clone().sub(pinch());
   const want=pos('handL').addScaledVector(delta,i===0?.97:1.03);
   const r=reachWrist(actor,'L',want,pole,.019);
   if(i===3)res.push(...r);
   scene.updateMatrixWorld(true);
  }
 }
 let doorGap=0;
 if(push>0&&f<365&&!travel){
  const clearance=Math.max(.006, .146*ss(f,331,350));
  const base=pos('handL'),aim=v(DX+.155+clearance,LY+.052,LOCZ+.063);
  const use=ss(f,311,329)*(1-ss(f,332,357));
  const next=base.clone().lerp(aim,use);
  res.push(...reachWrist(actor,'L',next,v(-.435,.849,.745),.015));
  scene.updateMatrixWorld(true);
  doorGap=digit('L',2).distanceTo(v(DX+.06,LY+.055,LOCZ));
 }
 let from=pinch();
 key.position.copy(from);
 const loose=b.handL.getWorldQuaternion(q()).multiply(q().setFromAxisAngle(v(0,0,1),.53+.09*Math.sin(f*.11)));
 const fixed=q().setFromAxisAngle(v(1,0,0),-.87*keyTurn);
 key.quaternion.copy(loose).slerp(fixed,ss(f,188,234)*(1-ss(f,293,312)));
 key.updateMatrixWorld(true);
 keyMeet.position.copy(meet);
 return {res,meet,travel,keyTurn,doorGap,head:pos('head').add(v(0,.144,.102))};
}
const sleeveMaterial=actor.meshes.find(x=>x.material?.name==='Bento black wool');
const allBagContacts=[];
function props(f){
 const contacts=[];
 let maxHandleGap=0,maxBagSway=0, minFloor=Infinity,minBody=Infinity;
 const coat=pos('hips');
 for(const side of ['R','L'])gripNode[side].position.copy(handContact(side));
 for(const {item,side,off,roll,yaw,order} of bags){
  const a=gripNode[side].position.clone();
  const t=f/30, w=(1-ss(f,101,143)), c=gs(f,21,9), s=side==='R'?1:-1;
  const turn=ss(f,184,222)*(1-ss(f,293,336))*(side==='L'?1:0);
  const home=off.clone();
  home.y-=.0105*ss(f,0,15)*(1-ss(f,16,35))*(order===3?5.7:1.8);
  home.z+=.035*w*Math.sin(t*6.18-order*.97)+.018*c;
  home.x+=s*.023*w*Math.sin(t*6.83-order*1.40)+s*.039*c+(side==='R'?.046:0);
  home.y+=.014*w*Math.sin(t*6.4-order*.58);
  home.x+=side==='L'?.23*turn+.15*ss(f,303,329)*(1-ss(f,350,390)):0;
  const rot=roll + s*(.14*gs(f,11,9)-.11*gs(f,28,9)) + .13*w*Math.sin(t*6.17-order*.54) + .025*Math.sin(t*2.76-order*.64);
  const pitch=.06+.13*w*Math.cos(t*7.0-order*.62)+.16*gs(f,22,9)-.04*gs(f,39,10)+.04*Math.sin(t*2.13);
  item.rig.position.copy(a).add(home);
  item.rig.rotation.set(pitch,yaw+.075*Math.sin(t*3.13)+.14*turn,rot,'YXZ'); item.rig.updateMatrixWorld(true);
  const H=b['hand'+side].getWorldQuaternion(q());
  const across=handBasis[side].thumb.clone().applyQuaternion(H), filter=item.rig.getWorldQuaternion(q()).invert();
  const endings=item.handles(item.rig.worldToLocal(a.clone()),across.applyQuaternion(filter));
  // Verify each visible strand crown against the independently sampled thumb-side/knuckle skinned pads.
  const pad=digit(side,2).lerp(digit(side,3),.54), finger=digit(side,4);
  const d=Math.max(...endings.map(e=>{
   const p=item.rig.localToWorld(e.clone());
   return Math.min(p.distanceTo(pad),p.distanceTo(finger));
  }));
  maxHandleGap=Math.max(maxHandleGap,d);
  item.rig.updateMatrixWorld();
  const far=item.rig.localToWorld(v(0,-.139-item.h,0));
  minFloor=Math.min(minFloor,far.y);
  minBody=Math.min(minBody,Math.hypot(far.x-coat.x,far.z-coat.z)-Math.min(.15,item.w*.45));
  maxBagSway=Math.max(maxBagSway,Math.abs(rot));
 }
 return {contacts,maxHandleGap,maxBagSway,minFloor,minBody};
}
function camera(f,p){
 const set=(a,b,c)=>{C.position.copy(a);C.lookAt(b);C.fov=c;C.updateProjectionMatrix();C.updateMatrixWorld(true);lit.look.focus=C.position.distanceTo(b);};
 const Z=b.hips.getWorldPosition(v()).z, eye=p.head;
 const c1=ss(f,0,FT.cut1),c2=ss(f,FT.cut1,FT.cut2),c3=ss(f,FT.cut2,FT.cut3),c4=ss(f,FT.cut3,FT.cut4),c5=ss(f,FT.cut4,FT.cut5),c6=ss(f,FT.cut5,FT.cut6),c7=ss(f,FT.cut6,655);
 if(f<FT.cut0){const a=v(1.66-.18*c1,1.17+.09*c1,Z+2.22-.16*c1);const g=v(.15,.745,Z+.006);set(a,g,43.1);return 'load';}
 if(f<FT.cut1){const tt=ss(f,FT.cut0,FT.cut1);const a=v(.76+.09*tt,1.64,3.70+.13*tt),g=v(.47,.739,.52+.076*tt);set(a,g,51.5);return 'geography';}
 if(f<FT.cut2){const a=v(2.014-.18*c2,1.18+.08*c2,2.845-.31*c2);const g=v(-.15,.90,.871+.04*c2);set(a,g,45);return 'at-door';}
 if(f<FT.cut3){const a=v(.01+.095*c3,1.179,1.624+.017*c3),g=v(-.443,.921,1.172);set(a,g,41.2);return 'lock-insert';}
 if(f<FT.cut4){const a=v(1.923-.12*c4,1.288,2.757-.17*c4),g=v(-.215,.930,.977);set(a,g,43);return 'door-opens';}
 if(f<FT.cut5){const a=v(.866-.09*c5,1.390,2.357-.115*c5),g=eye.clone().add(v(.05,-.047,.016));set(a,g,34.7);return 'notice';}
 if(f<FT.cut6){const a=v(1.49+.055*c6,1.32,2.45-.19*c6),g=v(1.94,.733,-.20);set(a,g,47.2);return 'reveal';}
 const a=v(.861-.069*c7,1.372,2.610-.122*c7),g=v(.105,1.092,Z+.101);set(a,g,34.5);return 'deadpan';
}
const auditMotion=motionAudit();
function stage(f){
 door.rotation.y=.010+.951*ss(f,FT.openStart,FT.openEnd);
 for(const a of lamps){const flash=Math.max(0,ss(f,FT.lock-2,FT.lock+1)-ss(f,FT.lock+7,FT.lock+11));a.emissiveIntensity=5.9*flash;}
 scene.updateMatrixWorld(true);
 const p=pose(f),pr=props(f);shadowFeet();
 const shot=camera(f,p);
 const t=tip.getWorldPosition(v()),g=t.distanceTo(p.meet), qBone=pos('handL');
 const world={frame:f,shot, lockPose:door.rotation.y, maxHandleGap:pr.maxHandleGap, minBagFloor:pr.minFloor, bagOuterClearance:pr.minBody, wristL:qBone.toArray(), wristR:pos('handR').toArray(), keyGap:g,
  pinDistance:pinch().distanceTo(key.position), kneeL:pos('shinL').toArray(), kneeR:pos('shinR').toArray(), head:p.head.toArray(), feetL:pos('footL').toArray(),feetR:pos('footR').toArray(), gaze:actor.bones.head.getWorldDirection(v()).toArray()};
 if(pr.maxHandleGap>.021)p.res.push('Loose grocery handle '+pr.maxHandleGap.toFixed(4));
 if(pr.minFloor<.030)p.res.push('Carried bag nearly intersects ground');
 if(f>=FT.connect&&f<=FT.remove&&g>.013)p.res.push('Key tip missed cylinder '+g.toFixed(4));
 if(![...t.toArray(),...qBone.toArray()].every(Number.isFinite))p.res.push('Nonfinite hand/prop transforms');
 return {issues:p.res, world,contacts:pr.contacts};
}
const smallCollisionRadii={palmL:.024,palmR:.027,head:.153,forearmL:.028,forearmR:.03,upperL:.037,upperR:.045};
const bodyChecks=[{...cast[0],radii:smallCollisionRadii}];
function stagedAudit(f, withMeshes){
 const a=stage(f), i=[...a.issues,...inspectHands(actor),...inspectNeckline(actor),...inspectBlocking({humans:bodyChecks,blockers,contacts:a.contacts}),...inspectLabels(C,[],[]),...auditMotion(bodyChecks,blockers,f,a.world.shot,tl.fps)];
 return {world:a.world,issues:[...i,...(withMeshes?inspectMeshSet(cast,blockers):[])]};
}
window.inspectFrame=f=>stagedAudit(f,true).issues;
window.renderFrame=f=>{stage(f);post.render(scene,C,lit.look);};
window.metrics=(f,withMeshes=false)=>stagedAudit(f,withMeshes);
window.samplePlants=()=>Object.entries(actor.plants||{}).map(([side,{lift}])=>({name:'Bento-0',side,lift,point:pos('foot'+side).toArray(),distance:C.position.distanceTo(actor.root.position)}));
window.provenance={asset:ACTOR,rig:Object.keys(actor.bones).length,three:T.REVISION,wardrobe:actor.meshes.map(m=>m.material?.name).filter(n=>/^Bento/.test(n??'')),handLandmarks:mark,cuffSampleCounts:[cuffSites.L.length,cuffSites.R.length],design:'original',engine:'native ProjectVideo 3'};
window.ready=true;



