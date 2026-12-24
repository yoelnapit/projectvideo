import * as T from './lib/three.module.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const sRGB=T.SRGBColorSpace;
function coat(kind,base,repeatX=1,repeatY=1){
 const c=document.createElement('canvas');c.width=c.height=256;
 const x=c.getContext('2d');x.fillStyle=base;x.fillRect(0,0,256,256);
 let seed=5621;
 const r=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<1520;i++){
   x.fillStyle=r()>.55?'rgba(255,246,234,.041)':'rgba(19,30,32,.033)';
   const a=r()*256,b=r()*256,w=kind==='wood'?r()*95+3:r()*5+1;
   x.fillRect(a,b,w,kind==='wood'?.42+r()*.72:1+r()*1.8);
 }
 if(kind==='stone'){
  x.strokeStyle='rgba(226,236,232,.074)';x.lineWidth=1;
  for(let i=0;i<38;i++){const a=r()*256,b=r()*256;x.beginPath();x.moveTo(a,b);x.quadraticCurveTo(a+22,b-2,a+35,b+4);x.stroke();}
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=sRGB;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(repeatX,repeatY);tex.anisotropy=8;
 return tex;
}
function shadowTexture(){
 const c=document.createElement('canvas');c.width=c.height=96;
 const x=c.getContext('2d'),g=x.createRadialGradient(48,48,4,48,48,46);
 [[0,'rgba(22,29,41,.54)'],[.48,'rgba(24,32,45,.265)'],[.78,'rgba(28,35,46,.105)'],[1,'rgba(30,34,43,0)']].forEach(([k,v])=>g.addColorStop(k,v));
 x.fillStyle=g;x.fillRect(0,0,96,96);return new T.CanvasTexture(c);
}
export function buildEntry(sc){
 let seed=10287;const r=()=>{seed=(1103515245*seed+12345)>>>0;return seed/4294967296;};
 const m=(c,rough=.82,more={})=>new T.MeshStandardMaterial({color:c,roughness:rough,...more});
 const teal=m('#284c4c',.46,{metalness:.34}),tealDeep=m('#22404b',.53,{metalness:.22}),bronze=m('#ad7e4d',.44,{metalness:.42});
 const metal=m('#80999b',.40,{metalness:.59}),rub=m('#202d32',.83),cream=m('#ead5a8',.88),plaster=m('#d9af86',.93,{map:coat('stone','#fff7e4')});
 const plasterDark=m('#ac795d',.96,{map:coat('stone','#eac9b1')});
 const wood=m('#ab6f39',.78,{map:coat('wood','#f9e0bb',1,1)}),woodLite=m('#c48548',.78,{map:coat('wood','#fff2de')});
 const coaster=m('#c3d1b1',.90),insideTile=m('#c5b096',.93,{map:coat('stone','#eee3c5',5,5)});
 const street=m('#818e91',.95,{map:coat('stone','#e1e9e5',3,3)}),stone=m('#a6b1ad',.91,{map:coat('stone','#edf0e5')});
 const solid=[],ob=[];
 const set=new T.Group();sc.add(set);
 function put(n,X,Y,Z,ma,parent=set,cast=false,receive=true){
  const o=new T.Mesh(n,ma);o.position.set(X,Y,Z);o.castShadow=cast;o.receiveShadow=receive;parent.add(o);return o;
 }
 function box(w,h,d,x,y,z,ma,parent=set,cast=false){
  return put(new T.BoxGeometry(w,h,d),x,y,z,ma,parent,cast);
 }
 const floor=box(11,.14,13,0,-.076,-3.66,street);
 box(6.06,.14,7,0,-.077,3.74,insideTile);
 const grout=m('#747e79',.99),gWarm=m('#ab9a82',.98);
 for(let j=0;j<15;j++){
  const z=-.20-j*.52;box(10,.0013,.009,0,-.0055,z,grout);
  for(let x=-4.6;x<5.1;x+=.84)box(.007,.0012,.516,x+((j%2)*.42),-.0054,z-.26,grout);
 }
 for(let j=0;j<11;j++){
  const z=.52+j*.58;box(6,.0012,.006,0,-.0059,z,gWarm);
  for(let x=-2.94;x<=3.05;x+=.55)box(.005,.0011,.58,x,-.0056,z+.29,gWarm);
 }
 const curb=box(9,.065,.22,0,-.045,-5.95,stone);box(12,.008,3,0,-.068,-7.47,tealDeep);
 const fZ=.064;
 // Slender full wall supports. Sliders run in a separate front channel from the sidelights.
 for(const x of [-2.63,2.63]){
  const z=.105;
  box(.83,2.83,.35,x,1.41,z,plaster,set,true);
  box(.88,.143,.396,x,.07,z,plasterDark);
  box(.057,2.71,.10,x+(x<0?.395:-.395),1.38,-.100,bronze);
  box(.836,.038,.369,x,2.40,z,plasterDark);
  const lamp=new T.Group();lamp.position.set(x,2.07,-.105);set.add(lamp);
  box(.105,.265,.047,0,0,0,rub,lamp);
  put(new T.CylinderGeometry(.093,.113,.186,16),0,-.008,-.092,m('#ffe6a5',.63,{emissive:'#f8b95c',emissiveIntensity:.9}),lamp);
  put(new T.CylinderGeometry(.135,.103,.041,18),0,.102,-.093,bronze,lamp,true);
  put(new T.CylinderGeometry(.128,.112,.032,18),0,-.112,-.093,tealDeep,lamp);
 }
 box(6.10,.53,.53,0,2.92,.127,plaster,set,true);
 box(5.87,.117,.62,0,2.685,.057,tealDeep,set,true);
 box(5.74,.038,.65,0,2.603,.032,bronze);
 const sill=box(4.34,.016,.234,0,.002,.10,teal,set);sill.receiveShadow=true;
 for(const z of [-.049,.009,.090,.151,.220])box(4.31,.002,.009,0,.012,z,metal);
 for(const x of [-2.171,-.910,.910,2.171]){
  box(.038,2.448,.111,x,1.243,.143,teal,set,true);
 }
 box(4.34,.101,.201,0,2.50,.078,tealDeep,set,true);
 box(4.34,.019,.213,0,2.447,.069,bronze);
 box(4.38,.031,.179,0,2.420,.123,metal);
 const sensor=m('#212a33',.45,{metalness:.32});
 box(.238,.081,.101,0,2.378,-.069,sensor,set,true);
 box(.142,.024,.015,0,2.374,-.128,m('#344e58',.38));
 const diode=m('#805f47',.49,{emissive:'#755330',emissiveIntensity:.35});
 box(.019,.011,.004,.056,2.373,-.137,diode);
 const glass=m('#afcecb',.30,{transparent:true,opacity:.106,depthWrite:false,metalness:.23,side:T.DoubleSide});
 const fx=m('#91a5a2',.23,{transparent:true,opacity:.145,depthWrite:false,side:T.DoubleSide});
 const decals=m('#dfdcba',.87,{transparent:true,opacity:.65,depthWrite:false,side:T.DoubleSide});
 const aqua=m('#b8dbcf',.84,{transparent:true,opacity:.29,depthWrite:false,side:T.DoubleSide});
 const bsm=m('#efe1b5',.81,{transparent:true,opacity:.83,depthWrite:false,side:T.DoubleSide});
 const thin=m('#d6ece8',.71,{transparent:true,opacity:.057,depthWrite:false,side:T.DoubleSide});
 const luminous=m('#a6cad1',.57,{transparent:true,opacity:.086,depthWrite:false,side:T.DoubleSide,emissive:'#8bb9c4',emissiveIntensity:.07});
 function streak(group,pts,yOffset,z,mat){
  const shape=new T.Shape();pts.forEach(([x,y],i)=>i?shape.lineTo(x,y+yOffset):shape.moveTo(x,y+yOffset));shape.closePath();
  const no=put(new T.ShapeGeometry(shape),0,0,z,mat,group);no.renderOrder=5;
 }
 function glazing(width,CX,z,active,side=1){
  const q=new T.Group();q.position.set(CX,0,z);set.add(q);
  const g=put(new T.PlaneGeometry(width-.036,2.294),0,1.226,0,active?glass:fx,q);g.renderOrder=4;
  const stem=.031;
  for(const [dx,y,w,h] of [[(-width+stem)*.5,1.23,stem,2.388],[(width-stem)*.5,1.23,stem,2.388],[0,.05,width,.045],[0,2.413,width,.025]]){
   box(w,h,.044,dx,y,0,teal,q,true);
   if(w<.07)box(.005,h-.019,.003,dx-.009,y,-.0235,metal,q);
  }
  // Frosted impact/safety band and leaf logo on the two moving glass leaves.
  const bar=put(new T.PlaneGeometry(width-.053,.043),0,1.042,-.012,active?decals:aqua,q);bar.renderOrder=6;
  const bar2=put(new T.PlaneGeometry(width-.053,.012),0,1.002,-.012,active?aqua:decals,q);bar2.renderOrder=6;
  const mark=put(new T.RingGeometry(.077,.084,48),active?.115*side:0,1.246,-.014,active?bsm:aqua,q);mark.renderOrder=7;
  const leaf=new T.Shape();
  leaf.moveTo(-.038,-.030);leaf.bezierCurveTo(-.052,.015,.024,.043,.040,.036);leaf.bezierCurveTo(.045,.003,.011,-.050,-.038,-.030);
  const logo=put(new T.ShapeGeometry(leaf),active?.115*side:0,1.246,-.015,active?bsm:aqua,q);logo.renderOrder=7;
  const n=width*.5-.032;
  for(const [a,b,c] of [[-.62,.057,0],[-.31,.022,.28],[.09,.035,-.35]]){
   const x1=n*a,y1=1.53+c,y2=2.17+c*.42,x2=x1+.17;
   streak(q,[[x1,y1],[x2,y2],[x2+b,y2],[x1+b,y1]],0,-.012,thin);
  }
  if(active){const z=-.013;streak(q,[[-n,1.88],[n,2.11],[n,2.143],[-n,1.919]],0,z,luminous);streak(q,[[-n,.426],[n,.315],[n,.320],[-n,.437]],0,z,thin);}
  return q;
 }
 glazing(1.255,-1.539,.145,false,-1);glazing(1.255,1.539,.145,false,1);
 const doorL=glazing(.91,-.455,0,true,-1),doorR=glazing(.91,.455,0,true,1);
 const open=f=>{doorL.position.x=-.455-f;doorR.position.x=.455+f;diode.color.set(f>.015?'#a9d4af':'#805b3f');diode.emissive.set(f>.015?'#9bcd9b':'#755330');diode.emissiveIntensity=f>.015?1.1:.35;};
 // Static architecture below the awning, warm side depth and storage beyond.
 for(const x of [-3.07,3.07]){
  box(.22,2.92,7.05,x,1.43,3.79,plaster,set,true);
  box(.267,.155,6.97,x,.078,3.80,plasterDark);
  const bx=(x<0?-2.57:2.57);
  const rackMat=x<0?wood:woodLite;
  box(.56,.089,3.35,bx,.47,3.13,rackMat,set,true);
  box(.56,.084,3.35,bx,.99,3.13,rackMat,set,true);
  box(.58,.082,3.39,bx,1.51,3.13,rackMat,set,true);
  box(.57,.083,3.36,bx,2.06,3.13,rackMat,set,true);
  for(const j of [1.48,2.55,3.67,4.78])box(.06,2.04,.060,bx,1.04,j,tealDeep,set,true);
  const fruit=['#b26842','#e0a249','#a9ac62','#af5850','#df9556'].map(c=>m(c,.86,{map:coat('wood','#f7d5b8')}));
  for(let shelf=0;shelf<3;shelf++) for(let k=0;k<6;k++){
   const j=1.61+k*.591+(r()-.5)*.13,h=.52+shelf*.52;
   if((k+shelf+x)>9||r()<.15)continue;
   const crate=box(.361,.094,.428,bx,h+.049,j,woodLite,set,true);
   box(.368,.022,.444,bx,h+.108,j,wood,set,true);
   for(let i=0;i<7;i++){
    const x0=bx+(r()-.5)*.24,z0=j+(r()-.5)*.31,y=h+.12+r()*.083;
    const mesh=put(new T.IcosahedronGeometry(.064+r()*.035,1),x0,y,z0,fruit[(i+shelf+k)%fruit.length],set,true);
    mesh.scale.set(1,.85+r()*.33,1);
   }
  }
 }
 const back=m('#8faaa0',.87,{map:coat('stone','#e7e6d8',3,2)});
 box(6.35,3.0,.22,0,1.45,7.14,back,set,true);
 for(const x of [-1.44,0,1.44]){box(1.365,.081,.179,x,1.49,7.004,woodLite);box(.070,1.87,.207,x-.662,1.17,7.015,tealDeep);}
 for(const x of [-.96,-.46,.39,1.03])box(.161,.21,.195,x,1.64,6.89,coaster);
 box(1.06,.715,.52,-1.21,.356,2.50,wood,set,true);box(1.081,.033,.55,-1.21,.730,2.50,woodLite,set,true);
 for(let i=0;i<7;i++){const xx=-1.65+i*.143;box(.008,.522,.006,xx,.369,2.228,bronze);}
 const jars=['#ceb186','#8bafa1','#c28354'];for(let i=0;i<9;i++){const x=-1.65+(i%5)*.211,z=2.38+Math.floor(i/5)*.22;const j=m(jars[i%3],.66);put(new T.CylinderGeometry(.064,.068,.143,16),x,.818,z,j,set,true);put(new T.CylinderGeometry(.068,.068,.022,16),x,.900,z,bronze,set,true);}
 box(6.21,.17,7.0,0,3.06,3.67,plaster);
 for(let i=0;i<4;i++){
  const z=1.35+i*1.48;
  const warm=m('#f2d499',.51,{emissive:'#f2b96c',emissiveIntensity:1.0});
  const x=(i%2?.73:-.88);
  box(.018,.39,.018,x,2.765,z,bronze);
  put(new T.CylinderGeometry(.139,.246,.138,20,1,true),x,2.565,z,tealDeep);
  put(new T.SphereGeometry(.085,16,10),x,2.53,z,warm);
  const l=new T.PointLight(i<2?'#ffc78c':'#ffdfa9',i<2?10:13,6.6,1.86);l.position.set(x,2.43,z);sc.add(l);
 }
 const mat=new T.MeshStandardMaterial({color:'#857a62',roughness:.94,map:coat('stone','#f8e4be',2,1)});
 box(1.61,.005,1.32,0,.001,.960,mat);
 for(let j=0;j<12;j++)box(1.59,.001,.007,0,.004,.31+j*.108,m(j%2?'#7c7a65':'#a6947b'));
 box(.05,.006,1.31,-.79,.002,.96,rub);box(.05,.006,1.31,.79,.002,.96,rub);
 const plantT=['#518170','#759873','#396753','#657e57','#87a267'].map(c=>m(c,.87,{side:T.DoubleSide}));
 function plant(x,z,y=0,sz=1){
  const group=new T.Group();group.position.set(x,y,z);group.scale.setScalar(sz);set.add(group);
  put(new T.CylinderGeometry(.241,.164,.281,18),0,.141,0,plasterDark,group,true);
  put(new T.CylinderGeometry(.251,.251,.045,20),0,.282,0,bronze,group,true);
  put(new T.CylinderGeometry(.214,.212,.016,14),0,.304,0,rub,group);
  for(let i=0;i<21;i++){
   const a=i*2.40+.2,r0=.10+r()*.21,ht=.45+r()*.41;
   const a0=V(r0*.19*Math.cos(a),.285,r0*.19*Math.sin(a)),b=V(r0*Math.cos(a),ht,r0*Math.sin(a));
   const mid=a0.clone().lerp(b,.5),seg=put(new T.CylinderGeometry(.007,.011,a0.distanceTo(b),6),mid.x,mid.y,mid.z,plantT[i%5],group);
   seg.quaternion.setFromUnitVectors(V(0,1,0),b.clone().sub(a0).normalize());
   const el=put(new T.SphereGeometry(.089,9,6),b.x,b.y,b.z,plantT[(i+2)%5],group,true);
   el.scale.set(.64,1.77,.20);el.rotation.set(.6,a,a*.23);
  }
 }
 plant(-2.09,-.66,0,.78);plant(2.06,-.46,0,.99);plant(1.38,2.42,0,.77);
 // Neighborhood across oblique viewpoints, not a flat black void.
 for(let i=0;i<9;i++){
  const x=-7.5+i*1.94, h=2.23+r()*2.13,off=r()*.58;
  const wall=m(new T.Color().setHSL(.15+r()*.28,.17,.49+r()*.14),.95);
  box(1.75,h,.69,x,h*.5,-7.87-off,wall);
  for(let y=0;y<Math.floor(h/.84);y++){
   if(y===0)continue;
   const cold=m('#4f636a',.71,{emissive:'#41483b',emissiveIntensity:.18+r()*.39});
   for(const q of [-.37,.37]){box(.33,.42,.042,x+q,y*.81,-7.50-off,cold);box(.401,.033,.058,x+q,y*.81-.238,-7.477-off,stone);}
  }
 }
 for(let i=0;i<5;i++){
  const z=-1.14-i*1.34,h=2.51+r()*1.53,at=-5.58+r()*.21;
  const streetWall=m(new T.Color().setHSL(.47+r()*.07,.12+.071*r(),.57+r()*.07),.95,{map:coat('stone','#e2e4df')});
  box(.37,h,1.22,at,h*.5,z,streetWall);
  box(.40,.13,1.23,at,.102,z,tealDeep);box(.45,.121,1.25,at,h-.14,z,stone);
  for(let j=0;j<3;j++){
   const y=.86+j*.75;if(y>h-.26)continue;
   box(.062,.443,.287,at+.200,y,z+.24,tealDeep);
   box(.059,.443,.292,at+.200,y,z-.24,m('#768889',.78,{emissive:'#526e68',emissiveIntensity:.18}));
   box(.075,.023,.697,at+.204,y-.235,z,stone);
  }
 }
 plant(-4.11,-2.38,0,1.15);plant(-4.21,-4.19,0,1.37);
 for(let i=0;i<9;i++){const x=-3.9+i*.873,y=3.05;
  const z0=-.44;const z1=-.12;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([
   x,y,z1,x+.849,y,z1,x+.849,y-.32,z0,x,y-.32,z0,x+.849,y-.32,z0,x+.849,y-.41,z0,x,y-.41,z0],3));g.setIndex([0,1,2,0,2,3,3,4,5,3,5,6]);g.computeVertexNormals();
  const ma=m(i%2?'#dbb777':'#9e674c',.96,{side:T.DoubleSide,map:coat('wood','#f7e2c7')});put(g,0,0,0,ma,set,true);
 }
 // Cross-street bays, raised sills and recessed doors give the sidewalk a readable depth ladder.
 const soot=m('#46585d',.91),dressed=m('#b49e83',.91,{map:coat('stone','#e9e7d9',2,2)});
 const sage=m('#64827d',.88),distGlass=m('#586d70',.46,{metalness:.33}), streetGold=m('#ccb283',.76);
 const bulbLite=m('#dec68b',.72,{emissive:'#9d773b',emissiveIntensity:.13});
 const jamb=m('#778378',.89,{map:coat('stone','#dcdacf',2,2)}), iron=m('#59646c',.58,{metalness:.41});
 for(let i=0;i<8;i++){
  const x=-6.7+i*1.83,z=-7.17+(i%3)*.105, w=1.56,h=2.44+(i%3)*.14;
  box(w,.048,.232,x,h,z,dressed);
  box(w,.13,.189,x,.204,z,soot);
  box(.042,h,.181,x-w*.49,h*.50,z,jamb);
  box(.041,h,.181,x+w*.49,h*.5,z,jamb);
  const tone=[soot,sage,jamb,streetGold][i%4];
  box(w*.86,.765,.045,x,1.070,z+.014,soot);
  for(const a of [-.53,-.18,.19,.53])box(.029,.768,.043,x+a,1.070,z+.044,tone);
  for(const c of [-1,1]){
   box(.348,.685,.029,x+c*.247,1.049,z+.020,distGlass);
   box(.31,.079,.017,x+c*.248,1.228,z+.038,bulbLite);
  }
  box(w*.80,.058,.135,x,.666,z+.032,dressed);
  box(w*.85,.089,.298,x,1.54,z+.073,tone);
  if(i%3!==1){
   box(1.07,.054,.255,x,h+.062,z+.165,dressed);
   box(.91,.272,.023,x,h+.164,z+.277,iron);
   for(let j=0;j<7;j++)box(.010,.267,.022,x-.442+j*.147,h+.165,z+.295,dressed);
  }
 }
 const linePaint=m('#c4bb9b',.94);
 for(let x=-5.5;x<=5.5;x+=.51)box(.233,.0012,.074,x,-.057,-6.147,linePaint);
 // Decorative sidewalk patch, seams and drain kept clear of both choreographed feet lanes.
 for(let j=0;j<10;j++){
   const x=-4.99+j*.43,z=-4.11-j*.175;
   const tile=box(.408,.002,.48,x,-.0043,z,j%3?jamb:dressed);tile.rotation.y=.025;
 }
 box(.43,.005,.171,-1.94,-.004,-3.11,soot);
 for(let q=0;q<9;q++)box(.011,.002,.130,-2.128+q*.048,-.0007,-3.11,iron);
 for(const [x,z] of [[-3.51,-2.18],[-3.75,-5.15]]){
  put(new T.CylinderGeometry(.063,.083,.75,12),x,.376,z,iron,set,true);
  put(new T.SphereGeometry(.073,12,6),x,.744,z,dressed,set,true);
  box(.078,.485,.075,x,.378,z,jamb);
 }
 const outsideRail=m('#3d5a58',.68,{metalness:.36});
 const rack=box(.43,.078,1.38,-3.193,.44,-.78,wood,set,true);
 box(.415,.067,1.36,-3.193,.60,-.99,woodLite,set,true);
 for(const z of [-1.27,-.29])box(.069,.422,.056,-3.195,.22,z,outsideRail,set,true);
 for(const dz of [-.16,.12]){
  box(.26,.223,.25,-2.83,.111,-1.13+dz,wood,set,true);
  box(.263,.017,.264,-2.83,.229,-1.13+dz,woodLite,set,true);
  for(let j=0;j<3;j++)box(.008,.169,.203,-2.965,.113,-1.226+dz+j*.079,bronze);
 }
 // Soft fixed window-bounce tint rather than opaque glass; subtle color near the shop pool.
 const col=new T.Color('#efc688');
 const pool=new T.PointLight(col,2.2,2.2,2);pool.position.set(0,2.42,-.57);sc.add(pool);
 const oc=shadowTexture();function shadow(){
  const mo=new T.MeshBasicMaterial({map:oc,transparent:true,depthWrite:false,opacity:.46,polygonOffset:true,polygonOffsetFactor:-2});
  const mesh=put(new T.PlaneGeometry(.68,.48),0,.007,0,mo);mesh.rotation.x=-Math.PI/2;return mesh;
 }
 solid.push({min:[-2.36,0,.074],max:[-.910,2.54,.193]},{min:[.910,0,.074],max:[2.36,2.54,.193]});
 return {floor,set,doorL,doorR,open,solid,shadow,diode};
}
