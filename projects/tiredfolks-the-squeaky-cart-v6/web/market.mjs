import * as T from './lib/three.module.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),M=T.MathUtils;
export function buildMarket(sc){
 let seed=689271;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const mesh=(q,m,x,y,z,p=sc,shadow=true)=>{const n=new T.Mesh(q,m);n.position.set(x,y,z);p.add(n);n.castShadow=shadow;n.receiveShadow=true;return n;};
 const gr=(p=sc,x=0,y=0,z=0)=>{const q=new T.Group();q.position.set(x,y,z);p.add(q);return q;};
 const mt=(c,r=.74,extra={})=>new T.MeshStandardMaterial({color:c,roughness:r,...extra});
 const cp=(w,h,fn)=>{const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const z=new T.CanvasTexture(c);z.colorSpace=T.SRGBColorSpace;z.anisotropy=4;return z;};
 const floorTex=cp(768,640,(g,w,h)=>{
  const bg=g.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#d3c6b9');bg.addColorStop(.47,'#bdad9c');bg.addColorStop(1,'#d2c4b7');g.fillStyle=bg;g.fillRect(0,0,w,h);
  for(let j=0;j<8700;j++){const x=rnd()*w,y=rnd()*h,r=.18+rnd()*1.64;g.fillStyle=['#c7af9f80','#faf1d079','#836e686b','#5b6d7565','#d7c5ad50'][j%5];g.beginPath();g.ellipse(x,y,r*(.8+rnd()),r*.57,rnd()*6.29,0,6.29);g.fill();}
  for(let j=0;j<180;j++){g.fillStyle='#a7918250';g.fillRect(rnd()*w,rnd()*h,2+rnd()*9,.45+rnd()*1.7);}
 });
 floorTex.wrapS=floorTex.wrapT=T.RepeatWrapping;floorTex.repeat.set(6,8);
 const woodTex=cp(384,230,(c,w,h)=>{
  c.fillStyle='#ae815d';c.fillRect(0,0,w,h);for(let j=0;j<220;j++){c.strokeStyle=['#4f3b3540','#7b544159','#e7b48c65'][j%3];let y=rnd()*h;c.lineWidth=.31+rnd()*1.25;c.beginPath();c.moveTo(-5,y);c.bezierCurveTo(113,y-4+rnd()*7,258,y-7+rnd()*12,w+4,y);c.stroke();}
 });
 const metal=mt('#a7b1b5',.37,{metalness:.49}),dark=mt('#5f696b',.45,{metalness:.48}),rubber=mt('#303536',.94),tread=mt('#666567',.82),tireTip=mt('#d9ad5c',.76),wood=mt('#e3bb94',.79,{map:woodTex}),woodDark=mt('#a87e5f',.86,{map:woodTex}),deep=mt('#626d61',.80),trims=mt('#dde4d2',.65),cabin=mt('#aab6a0',.80);
 const solids=[],staticBounce=[];
 function rb(w,h,d,r){
  const q=new T.BoxGeometry(w,h,d,4,4,4),p=q.attributes.position,n=q.attributes.normal,ex=[w/2-r,h/2-r,d/2-r];
  for(let i=0;i<p.count;i++){const a=V().fromBufferAttribute(p,i),b=V(...a.toArray().map((u,j)=>M.clamp(u,-ex[j],ex[j]))),nrm=a.sub(b).normalize(); b.addScaledVector(nrm,r);p.setXYZ(i,b.x,b.y,b.z);n.setXYZ(i,nrm.x,nrm.y,nrm.z);}
  return q;
 }
 const box=(w,h,d,r,m,x,y,z,p=sc,shadow=true)=>mesh(r?rb(w,h,d,r):new T.BoxGeometry(w,h,d),m,x,y,z,p,shadow);
 const cyl=(r1,r2,h,m,x,y,z,p=sc,k=20)=>mesh(new T.CylinderGeometry(r1,r2,h,k),m,x,y,z,p);
 const tube=(a,b,r,m,p=sc,shadow=true,k=9)=>{
  const l=V(...a),u=V(...b),v=u.clone().sub(l);a=l.clone().lerp(u,.5);
  const n=mesh(new T.CylinderGeometry(r,r,v.length(),k),m,a.x,a.y,a.z,p,shadow);
  n.quaternion.setFromUnitVectors(V(0,1,0),v.normalize());return n;
 };
 const torus=(r,t,m,x,y,z,p=sc)=>mesh(new T.TorusGeometry(r,t,8,31),m,x,y,z,p);
 const sphere=(rx,ry,rz,m,x,y,z,p=sc,phi=15)=>{const n=mesh(new T.SphereGeometry(1,phi,11),m,x,y,z,p);n.scale.set(rx,ry,rz);return n;};
 const solid=(n,name)=>{n.geometry.computeBoundingBox();const q=n.geometry.boundingBox;solids.push({node:n,name,min:q.min.toArray(),max:q.max.toArray()});return n;};
 const front=mt('#ead5b7',.77);const glass=mt('#bbcdd3',.54,{transparent:true,opacity:.23,depthWrite:false});
 const accent=mt('#bb7863',.82),off=mt('#d9c5a8',.82),paint=mt('#bdc5b0',.88);
 const floor=box(11,.09,18,0,mt('#f1ebdc',.63,{map:floorTex}),0,-.047,1.54,sc,false);
 const grout=mt('#a89b8e',.91);
 for(let i=-7;i<8;i++)box(.007,.002,13,0,grout,i*.748,-.0005,1.76,sc,false);
 for(let k=-7;k<11;k++)box(10,.002,.006,0,grout,0,-.00025,k*.824,sc,false);
 for(const side of [-1,1]){
  const x=side*1.75-(side<0?.31:0);
  const b=solid(box(.78,.661,7.47,.023,woodDark,x,.355,2.31),'produce island '+side); staticBounce.push(b);
  box(.81,.045,7.51,.011,wood,x,.699,2.31);
  box(.797,.060,7.51,.017,deep,x,.151,2.31);
  for(let j=0;j<9;j++){
   const z=-.931+j*.823;
   if(side===-1&&j===3)continue;
   const c=gr(sc,x,.715,z);c.rotation.y=.025*(rnd()-.5);
   box(.732,.067,.746,.010,woodDark,0,.021,0,c);
   const cr=gr(c,0,.081,-.013); cr.rotation.x=-side*.033;
   box(.692,.085,.035,.008,wood,0,.066,.352,cr);
   box(.692,.119,.032,.007,wood,0,.072,-.348,cr);
   for(const sign of [-1,1])box(.035,.104,.686,.006,wood,.35*sign,.068,0,cr);
   const produce=[
    ['#d78d51','#df9e59','#c47342'],['#9d9d61','#a4ad64','#718450'],
    ['#be7060','#be5e4f','#d7846f'],['#d0ac53','#e0bf6d','#b89c4b'],
    ['#647768','#7b8d59','#54684a'],['#b18b70','#a77763','#9b6d5d']
   ];
   const pal=produce[(j+(side===1?3:0))%produce.length].map(c=>mt(c,.84));
   const stem=mt('#646745',.88);
   for(let a=0;a<5;a++)for(let b=0;b<5;b++){
    const f=(.79+.35*rnd())*.063,px=(a-2)*.122+(rnd()-.5)*.023,pz=(b-2)*.126+(rnd()-.5)*.021;
    const long=(j+Math.sign(side)+9)%4===0;
    const o=sphere(f*(long?1.39:1),.80*f,f,pal[(a+b)%3],px,.047+.043*(1-(Math.abs(b-2)+Math.abs(a-2))*.14),pz,cr,12);
    o.rotation.set((rnd()-.5)*.9,rnd()*6.283,(rnd()-.5)*.59);
    if((a+b)%3===0)tube([0,.73,0],[.13,1.17,-.07],.035,stem,o,false,5);
   }
   const clip=box(.101,.058,.015,.003,trims,0,.076,.376,cr);
   box(.064,.004,.004,.001,accent,-.003,.082,.384,cr);
  }
 }
 // Recessed shelving and a bright end window, leaving the whole aisle safe.
 for(const side of [-1,1]){
  const x=side*2.67;
  solid(box(.068,3.03,10,0,paint,x,1.5,2.45,sc,false),'grocery side wall '+side);
  for(let j=0;j<5;j++){
   const z=-1.94+j*2.15;
   box(.061,2.75,.083,.006,cabin,side*2.51,1.379,z);
   for(const y of [.40,.91,1.41,1.89,2.37]){
    box(.48,.049,2.04,.008,off,side*2.55,y,z+.97);
    box(.023,.044,2.04,.005,accent,side*2.28,y-.004,z+.97);
    for(let k=0;k<9;k++){
     const h=.13+rnd()*.15, w=.099+rnd()*.070,a=mt(['#718f83','#cfaa70','#e1c08c','#adb9aa','#af433a','#9d7867','#d2a275'][(j+k)%7],.72);
     const q=box(.125,h,w,.012,a,side*2.45,y+.031+h/2,z+.12+k*.213);
     q.rotation.y=(rnd()-.5)*.105;
     box(.003,.041,w*.77,.001,trims,side*2.383,y+.08+(k%2)*.026,z+.12+k*.213);
    }
   }
  }
 }
 box(5.44,3.08,.09,0,front,0,1.49,6.20,sc,false);
 const bright=new T.MeshBasicMaterial({color:'#cbdce0'});
 for(let j=-2;j<=2;j++){
  box(.941,1.76,.018,0,bright,j*.97,1.808,6.133,sc,false);
  box(.043,1.85,.048,.003,cabin,j*.97-.478,1.807,6.099);
  box(.942,.039,.055,.004,trims,j*.97,1.631,6.077);
 }
 box(5.3,.08,.082,.011,wood,0,.91,6.105);
 for(let j=-1;j<3;j++){
  const z=j*2.50+.65;
  box(5.44,.107,.13,.011,off,0,2.84,z);
  box(4.15,.077,.095,.014,deep,0,2.765,z);
  box(4.077,.013,.072,.005,new T.MeshBasicMaterial({color:'#fff0cc'}),0,2.719,z);
 }
 // Rear checkout/entry: real glazing divided by painted wood, abstract tree bokeh beyond.
  const zRear=-3.48;
  box(5.40,2.82,.061,.009,front,0,1.42,zRear,sc,false);
  const outdoor=cp(512,300,(c,w,h)=>{
   const sky=c.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#c4d9e0');sky.addColorStop(.78,'#cbd4b3');sky.addColorStop(1,'#a5b29a');c.fillStyle=sky;c.fillRect(0,0,w,h);
   for(let i=0;i<61;i++){
    const x=rnd()*w,y=129+rnd()*142,r=9+rnd()*45;c.globalAlpha=.09+rnd()*.17;c.fillStyle=['#82956e','#748d83','#a2b88f','#e1dab0'][i%4];c.beginPath();c.ellipse(x,y,r,r*.75,rnd()*2,0,6.29);c.fill();
   }
   c.globalAlpha=1;
  });
  const outside=new T.MeshBasicMaterial({map:outdoor,toneMapped:false}); 
  mesh(new T.PlaneGeometry(3.69,1.72),outside,-.024,1.634,zRear+.056,sc,false);
  for(const px of [-1.85,-.93,0,.93,1.85])box(.047,1.831,.097,.009,cabin,px,1.635,zRear+.088);
  for(const py of [.752,1.496,2.502])box(3.77,.043,.103,.009,cabin,0,py,zRear+.096);
  box(4.63,.059,.28,.015,wood,0,.729,zRear+.117);
  const cash=gr(sc,1.682,0,-2.729);
  box(.837,.815,.487,.024,woodDark,0,.412,0,cash);
  box(.862,.063,.548,.015,deep,0,.831,0,cash);
  box(.282,.062,.185,.011,cabin,.185,.887,-.097,cash);
  box(.144,.171,.037,.009,metal,.188,1.056,-.094,cash).rotation.x=-.23;
  for(const s of [-1,1])for(let j=0;j<2;j++){
   const y=.24+j*.177, xx=s*1.91;
   box(.45,.160,.40,.015,j?wood:woodDark,xx,y,-2.28);
   box(.293,.033,.022,.008,deep,xx,y+.020,-2.069);
  }
  // Nonbranded store banner with only a fruit-shaped relief, no writing.
 const emblem=gr(sc,-1.38,2.18,4.13);
 box(.683,.411,.027,.013,off,0,0,0,emblem);sphere(.112,.095,.022,accent,-.049,-.021,-.028,emblem);
 sphere(.102,.088,.021,accent,.054,-.023,-.028,emblem);
 tube([.026,.05,-.045],[.051,.129,-.045],.012,woodDark,emblem);
 sphere(.079,.026,.010,deep,.103,.112,-.050,emblem).rotation.z=.47;

 const handleY=.958,handleZ=-.557, wheelR=.063;
 const wheelSites=[[-.225,.418],[.225,.418],[-.218,-.370],[.218,-.370]];
 function cart(color,name){
  const C=gr(sc);C.name=name;const coated=mt(color,.47),tray=mt(color,.47);
  const loop=(ring,r,m)=>{
   for(let i=0;i<ring.length;i++)tube(ring[i],ring[(i+1)%ring.length],r,m,C);
  };
  const ring=(w,lo,hi,y)=>[[-w,y,lo],[w,y,lo],[w,y,hi],[-w,y,hi]];
  loop(ring(.279,-.459,.487,.898),.011,metal);
  loop(ring(.238,-.358,.431,.441),.010,metal);
  loop(ring(.243,-.415,.463,.197),.016,metal);
  const bands=[.491,.55,.609,.667,.727,.786,.846];
  for(const y of bands){
   const k=(y-.441)/(.898-.441);
   loop(ring(M.lerp(.238,.279,k),M.lerp(-.358,-.459,k),M.lerp(.431,.487,k),y),.0045,metal);
  }
  for(const sign of [-1,1]){
   for(let z=0;z<12;z++){
    const u=z/11;
    tube([sign*.238,.439,M.lerp(-.358,.431,u)],[sign*.279,.898,M.lerp(-.459,.487,u)],.0044,metal,C);
   }
   for(const signZ of [0,1]){
    for(let k=0;k<11;k++){
     const t=(k/10*2-1);
     tube([.238*t,.441,signZ?.431:-.358],[.279*t,.898,signZ?.487:-.459],.0045,metal,C);
    }
   }
   tube([sign*.235,.193,-.407],[sign*.258,.898,-.455],.015,metal,C);
   tube([sign*.258,.899,-.455],[sign*.258,handleY,handleZ],.015,metal,C);
   tube([sign*.240,.206,.466],[sign*.231,.437,.419],.016,metal,C);
  }
  tube([-.282,handleY,handleZ],[.282,handleY,handleZ],.019,coated,C,true,24).name="push-bar";
  tube([-.223,.215,-.418],[.221,.215,.457],.012,metal,C);
  tube([.223,.215,-.418],[-.221,.215,.457],.012,metal,C);
  for(let j=0;j<10;j++)tube([-.225+j*.05,.439,-.354],[-.225+j*.05,.439,.435],.0045,metal,C);
  box(.471,.027,.055,.009,tray,0,.892,.492,C);box(.463,.025,.064,.008,tray,0,.447,.440,C);
  const wheels=[];
  for(const [i,[x,z]] of wheelSites.entries()){
   const n=gr(C,x,0,z), caster=gr(n), rotor=gr(caster,0,wheelR,-.043);
   cyl(.025,.026,.065,dark,0,.163,0,n);cyl(.032,.032,.016,metal,0,.137,0,n);
   tube([-.030,.143,-.011],[-.030,.066,-.043],.011,dark,caster);
   tube([.030,.143,-.011],[.030,.066,-.043],.011,dark,caster);
   tube([-.032,.077,-.043],[.032,.077,-.043],.012,dark,caster);
   const tire=cyl(wheelR,wheelR,.038,rubber,0,0,0,rotor,34);tire.rotation.z=Math.PI/2;
   for(const X of [-.0195,.0195]){
    const hub=cyl(.035,.035,.006,metal,X,0,0,rotor,24);hub.rotation.z=Math.PI/2;
    const trim=torus(.052,.0031,tread,X,0,0,rotor);trim.rotation.y=Math.PI/2;
    box(.0024,.011,.024,.0008,tireTip,X+Math.sign(X)*.0013,.043,-.003,rotor);
    if(i===0) box(.002,.0085,.033,.0014,coated,X+Math.sign(X)*.0041,-.006,.008,rotor);
   }
   wheels.push({n,caster,rotor,i,x,z});
  }
  return {C,wheels,color,handleY,handleZ,wheelR};
 }
 const blue=cart('#448886','Bento’s only trolley');
 // Removable handbasket, with a raised hollow handle that aligns to a real pad.
 const yellow=mt('#d5a853',.61),gold=mt('#a98443',.65);
 function basket(){
  const p=gr(sc);box(.357,.020,.256,.009,gold,0,.016,0,p);
  const R=[[ -.212,.236,-.140],[.212,.236,-.140],[.212,.236,.140],[-.212,.236,.140]];
  for(let i=0;i<4;i++)tube(R[i],R[(i+1)%4],.011,yellow,p);
  for(const side of [-1,1]){
   for(let j=0;j<13;j++){
    const q=(j/12-.5)*.414;
    tube([q*.93,.019,side*.128],[q,.228,side*.139],.0069,yellow,p);
   }
   for(let j=0;j<8;j++){
    const q=(j/7-.5)*.265;
    tube([side*.178,.019,q*.96],[side*.208,.230,q],.0075,yellow,p);
   }
   tube([side*.196,.23,0],[side*.157,.395,0],.012,dark,p);
   tube([side*.155,.395,0],[side*.097,.428,0],.012,dark,p);
  }
  tube([-.102,.428,0],[.102,.428,0],.013,deep,p,true,19).name="basket-grip";
  return p;
 }
 // Basket stand stands next to, not inside, the walking lane.
 const stand=gr(sc,-1.316,0,1.153);
 solid(box(.392,.399,.418,.019,deep,0,.21,0,stand),'handbasket stand');
 box(.413,.035,.441,.013,wood,0,.404,0,stand);
 const spare=basket();spare.position.set(-1.60,.713,1.29);spare.rotation.y=.24;
 const handheld=basket();handheld.position.set(-1.316,.416,1.153);handheld.rotation.y=.22;
 return {blue,handheld,floor,staticBounce,solids,box,mt,V,wheelSites};
}

