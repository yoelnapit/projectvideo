
export function christmasRoom(T,sc,cam){
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), lights=[], solids=[];
 let seed=11821;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223)|0)>>>0;const R=()=>rnd()/4294967296;
 const mesh=(geo,mat,x,y,z,p=sc)=>{const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;p.add(o);return o;};
 const group=(x=0,y=0,z=0,p=sc)=>{const g=new T.Group();g.position.set(x,y,z);p.add(g);return g;};
 const tex=(w,h,fn)=>{const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;};
 const std=(c,r=.73,extra={})=>new T.MeshStandardMaterial({color:c,roughness:r,...extra});
 function box(w,h,d,m,x,y,z,p){return mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p);}
 function cyl(a,b,h,m,x,y,z,p,n=12){return mesh(new T.CylinderGeometry(a,b,h,n),m,x,y,z,p);}
 const bead=(a,b,c,m,x,y,z,p)=>{const o=mesh(new T.SphereGeometry(1,16,10),m,x,y,z,p);o.scale.set(a,b,c);return o;};
 const tor=(r,w,m,x,y,z,p,n=36)=>mesh(new T.TorusGeometry(r,w,8,n),m,x,y,z,p);
 const bar=(a,b,r,m,p=sc,n=10)=>{const d=b.clone().sub(a),v=a.clone().lerp(b,.5);const o=cyl(r,r,d.length(),m,...v.toArray(),p,n);o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o;};
 function tube(points,r,m,p,n=28){return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),n,r,6,false),m,0,0,0,p);}
 function rounded(w,h,d,r,m,x,y,z,p){
  const q=new T.Shape(), hx=w/2,hy=h/2; q.moveTo(-hx+r,-hy);q.lineTo(hx-r,-hy);q.quadraticCurveTo(hx,-hy,hx,-hy+r);
  q.lineTo(hx,hy-r);q.quadraticCurveTo(hx,hy,hx-r,hy);q.lineTo(-hx+r,hy);q.quadraticCurveTo(-hx,hy,-hx,hy-r);
  q.lineTo(-hx,-hy+r);q.quadraticCurveTo(-hx,-hy,-hx+r,-hy);
  const edge=Math.min(d*.24,r*.36);
  const g=new T.ExtrudeGeometry(q,{depth:d-2*edge,curveSegments:8,bevelEnabled:true,bevelThickness:edge,bevelSize:edge,bevelSegments:3,steps:1});
  g.translate(0,0,-d*.5+edge);g.computeVertexNormals();return mesh(g,m,x,y,z,p);
 }
 function wallpaper(){
  return tex(256,384,(ctx,w,h)=>{ctx.fillStyle='#514e54';ctx.fillRect(0,0,w,h);
  for(let i=0;i<10000;i++){ctx.fillStyle=i%2?'rgba(211,188,158,.024)':'rgba(15,24,43,.032)';ctx.fillRect(R()*w,R()*h,.35+R()*2.1,.4+R()*3);}
  for(let i=13;i<w;i+=30){ctx.strokeStyle='rgba(225,210,188,.07)';ctx.lineWidth=.5;ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,h);ctx.stroke();}
  });
 }
 const wt=wallpaper();wt.wrapS=wt.wrapT=T.RepeatWrapping;wt.repeat.set(4,2);
 const wall=std('#aeb0ad',.95,{map:wt}), rail=std('#503b35'),trim=std('#7c5550'),floor=std('#90664d');
 box(7.1,3.7,.12,wall,0,1.82,-2.04);box(.11,3.7,5.4,wall,-2.75,1.82,.58);box(.11,3.7,5.4,wall,2.75,1.82,.58);
 box(7,.098,.11,rail,0,.052,-1.93);box(7,.024,.16,trim,0,.104,-1.91);
 // Dress the wall that the side camera sees until the couch enters.
 const sideWall=group(-2.676,0,1.04);sideWall.rotation.y=Math.PI/2;
 box(4.33,.067,.026,trim,0,.062,.012,sideWall);
 box(4.33,.031,.025,trim,0,.782,.010,sideWall);
 const frameShade=std('#7a5a46',.61),silk=std('#988884',.89);
 const print=tex(260,344,(c,w,h)=>{
   const a=c.createLinearGradient(0,0,0,h);a.addColorStop(0,'#74848e');a.addColorStop(1,'#574d67');c.fillStyle=a;c.fillRect(0,0,w,h);
   c.fillStyle='#d9d1aa';c.beginPath();c.arc(w*.66,83,26,0,6.29);c.fill();
   for(let j=0;j<4;j++){c.fillStyle=['#8da0a5','#687c86','#4d6373','#657384'][j];c.beginPath();c.moveTo(0,168+j*39);
    for(let i=0;i<=16;i++)c.lineTo(i*w/16,177+j*30+(R()-.5)*(100-11*j));c.lineTo(w,h);c.lineTo(0,h);c.fill();}
   c.fillStyle='rgba(225,216,192,.48)';for(let i=0;i<69;i++)c.fillRect(R()*w,R()*190,1,1);
 });
 const frameArt=std('#e3d6c2',.90,{map:print});
 box(.452,.557,.022,frameShade,-.248,1.65,.023,sideWall);
 box(.404,.516,.015,silk,-.248,1.65,.040,sideWall);
 box(.357,.466,.012,frameArt,-.248,1.65,.050,sideWall);
 box(.261,.355,.025,frameShade,.169,1.491,.025,sideWall);
 box(.219,.310,.013,frameArt,.169,1.491,.046,sideWall);

 box(5.58,.10,5.8,floor,0,-.062,.49);
 const plankTex=tex(640,1024,(ctx,w,h)=>{for(let i=0;i<12;i++){
  const y=i*h/12,a=30+R()*17;
  ctx.fillStyle='hsl('+a+',23%,'+(40+R()*8)+'%)';ctx.fillRect(0,y,w,h/12);
  for(let k=0;k<80;k++){const q=y+R()*h/12;ctx.strokeStyle=k%2?'rgba(222,178,132,.12)':'rgba(70,45,23,.13)';
  ctx.lineWidth=.5+R();ctx.beginPath();ctx.moveTo(0,q);for(let v=40;v<w+1;v+=40)ctx.lineTo(v,q+R()*3);ctx.stroke();}
  ctx.fillStyle='rgba(21,18,20,.48)';ctx.fillRect(0,y,w,1.4);ctx.fillRect((i%3)*w/3,y,1.1,h/12);
 }});
 plankTex.wrapS=plankTex.wrapT=T.RepeatWrapping;plankTex.repeat.set(1.70,1.55);
 const floorTop=mesh(new T.PlaneGeometry(5.62,5.82),std('#c49b79',.79,{map:plankTex}),0,.001,.49);floorTop.rotation.x=-Math.PI/2;
 const rugT=tex(512,672,(c,w,h)=>{c.fillStyle='#9d8067';c.fillRect(0,0,w,h);for(let i=0;i<26000;i++){c.fillStyle=i%3===0?'rgba(241,217,163,.19)':'rgba(65,53,46,.15)'; c.fillRect(R()*w,R()*h,.65+R()*1.2,.4+R()*2);}
  c.strokeStyle='#d1ae7f';c.lineWidth=3;c.strokeRect(19,21,w-38,h-42);c.strokeStyle='#775940';c.lineWidth=5;c.strokeRect(26,28,w-52,h-56);
  c.fillStyle='rgba(232,192,134,.26)';for(let i=0;i<12;i++)for(let j=0;j<15;j++){let x=44+i*38,y=43+j*42;c.beginPath();c.moveTo(x,y-5);c.lineTo(x+5,y);c.lineTo(x,y+5);c.lineTo(x-5,y);c.fill();}
 });
 const rug=mesh(new T.PlaneGeometry(2.31,2.67),std('#e7c8a1',.97,{map:rugT}),0,.003,.44);rug.rotation.x=-Math.PI/2;
 const wx=.50,wy=1.75,wz=-1.945,ww=1.62,wh=1.52;
 const sky=tex(600,680,(c,w,h)=>{const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#0a1536');g.addColorStop(.47,'#233656');g.addColorStop(1,'#674c64');c.fillStyle=g;c.fillRect(0,0,w,h);
  const glow=c.createRadialGradient(410,123,4,410,123,175);glow.addColorStop(0,'rgba(143,175,212,.38)');glow.addColorStop(1,'rgba(90,129,170,0)');c.fillStyle=glow;c.fillRect(0,0,w,h);
  c.fillStyle='#e1e9e5';c.beginPath();c.arc(417,122,40,0,2*Math.PI);c.fill();
  for(let i=0;i<5;i++){c.strokeStyle='rgba(205,218,227,.08)';c.lineWidth=4+i*2;c.beginPath();c.ellipse(411,127,47+i*2,28+i*3,.23,0,6.29);c.stroke();}
  for(let i=0;i<77;i++){const x=R()*w,y=R()*h*.73;c.fillStyle='rgba(230,224,208,'+(.07+R()*.53)+')';c.beginPath();c.arc(x,y,.5+R()*1.15,0,6.29);c.fill();}
  for(let layer=0;layer<3;layer++){c.fillStyle=['#27324e','#18243d','#142237'][layer];c.fillRect(0,h*.83+layer*30,w,h*.17);
   for(let x=-25;x<w+20;x+=16+10*layer){const y=h*.79+layer*40+R()*65,r=7+R()*14+4*layer,ht=39+R()*69+layer*10;c.beginPath();c.moveTo(x,y-ht);c.lineTo(x-r,y);c.lineTo(x+r,y);c.fill();}}
 });
 const pane=mesh(new T.PlaneGeometry(ww,wh),new T.MeshBasicMaterial({map:sky,toneMapped:false}),wx,wy,wz+.026);pane.castShadow=false;
 const frame=std('#86614d'),mahogany=std('#b38463');
 for(const x of [wx-ww/2,wx+ww/2])box(.064,wh+.1,.065,frame,x,wy,wz+.049);
 for(const y of [wy-wh/2,wy+wh/2])box(ww+.10,.066,.086,frame,wx,y,wz+.049);
 box(.035,wh,.047,mahogany,wx+.035,wy,wz+.068);box(ww,.039,.047,mahogany,wx,wy+.025,wz+.068);
 box(ww+.21,.056,.26,trim,wx,wy-wh/2-.049,wz+.153);
 const curtain=std('#676280',.98),fringe=std('#c1996f');
 for(const side of [-1,1]){const cx=wx+side*(ww/2+.11);for(let j=0;j<9;j++){
  const q=bead(.068,1.07-j%2*.02,.068,curtain,cx+(j-4)*.052,1.493,wz+.15+.015*(j%3));q.castShadow=j%4===0;
 }bar(V(cx-.22,1.42,wz+.222),V(cx+.24,1.42,wz+.222),.012,fringe);}
 bar(V(wx-1.50,2.58,wz+.131),V(wx+1.50,2.58,wz+.131),.016,trim);
 const furniture=std('#4d4334'),brass=std('#b18951',.35,{metalness:.45});
 const stand=group(1.41,0,-.91);
 for(const x of [-.15,.15])for(const z of [-.115,.115])cyl(.017,.013,.565,furniture,x,.286,z,stand,9);
 cyl(.225,.206,.045,furniture,0,.576,0,stand,38);
 const cup=group(-.088,.600,.043,stand),cu=std('#ead4a5',.44),ivory=std('#d9c492',.63);
 cyl(.052,.034,.090,cu,0,.046,0,cup,22);const mugRim=tor(.049,.0035,ivory,0,.093,0,cup);mugRim.rotation.x=Math.PI/2;
 tor(.026,.007,cu,.057,.046,0,cup);
 cyl(.123,.145,.026,brass,.02,.614,-.07,stand,22);cyl(.014,.021,.93,brass,.02,1.076,-.07,stand,16);
 const lampT=tex(128,64,(c,w,h)=>{c.fillStyle='#e6aa63';c.fillRect(0,0,w,h);for(let i=0;i<w;i+=3){c.fillStyle=i%2?'rgba(236,178,102,.47)':'rgba(217,144,76,.37)';c.fillRect(i,0,1,h);}});
 const lamp=std('#fddba4',.89,{map:lampT,emissive:'#ffb46b',emissiveIntensity:.20,side:T.DoubleSide});
 const shade=mesh(new T.CylinderGeometry(.128,.209,.242,28,1,true),lamp,.02,1.604,-.07,stand);
 const glowLamp=new T.PointLight('#ffb46a',5.2,3.5,2);glowLamp.position.set(1.43,1.46,-.98);sc.add(glowLamp);
 const couch=group(.34,0,-.597);
 const weave=tex(280,256,(c,w,h)=>{c.fillStyle='#788c81';c.fillRect(0,0,w,h);for(let i=0;i<14000;i++){c.fillStyle=i%3===0?'rgba(210,217,194,.15)':'rgba(47,75,68,.13)';c.fillRect(R()*w,R()*h,.9+R()*2.3,.32+R());}});
 weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(2.5,2.2);
 const velvet=std('#62877d',.89,{map:weave}), cushion=std('#729487',.89,{map:weave}),edge=std('#638579'), red=std('#8d4543',.94,{map:weave}), oat=std('#d4b486',.91,{map:weave});
 rounded(1.76,.232,.674,.053,velvet,0,.215,-.02,couch);
 rounded(1.77,.290,.18,.069,velvet,0,.635,-.316,couch).rotation.x=-.105;
 for(const x of [-.876,.876])rounded(.193,.405,.707,.072,velvet,x,.391,-.035,couch);
 for(const x of [-.688,.688])for(const z of [-.252,.231])cyl(.033,.024,.147,furniture,x,.074,z,couch,14);
 const pads=[];for(const x of [-.412,.412]){
  const o=rounded(.811,.108,.565,.052,cushion,x,.326,.048,couch);pads.push(o);
  bar(V(x-.343,.369,.340),V(x+.344,.369,.340),.0057,edge,couch);
  rounded(.807,.355,.162,.071,cushion,x,.660,-.230,couch).rotation.x=-.125;
  for(const xx of [-.168,.168])bead(.015,.014,.006,edge,x+xx,.692,-.133,couch);
 }
 const accent=rounded(.340,.310,.137,.068,red,.620,.533,-.079,couch);accent.rotation.z=-.23;accent.rotation.x=-.20;
 const emb=group(0,0,.087,accent),stitch=std('#d4ba8d');
 for(let j=0;j<6;j++){const a=j*Math.PI/3;bar(V(0,0,0),V(.078*Math.cos(a),.078*Math.sin(a),0),.0027,stitch,emb,5);const h=V(.047*Math.cos(a),.047*Math.sin(a),0);
 for(const b of [-1,1])bar(h,h.clone().add(V(.022*Math.cos(a+1.1*b),.022*Math.sin(a+1.1*b),0)),.0019,stitch,emb,5);}
 const blanket=rounded(.30,.072,.42,.041,oat,-.806,.580,.014,couch);blanket.rotation.y=-.07;
 for(let i=0;i<7;i++)bar(V(-.95+i*.044,.567,.220),V(-.945+i*.044,.518,.231),.0017,oat,couch,5);
 const tree=group(-.82,0,-.95);cyl(.251,.210,.15,std('#7f5b42'),0,.078,0,tree,32);
 cyl(.045,.065,1.43,std('#534133'),0,.79,0,tree);
 const pineColors=['#294f44','#34594a','#416453','#497455','#527d55','#526847'].map(x=>new T.Color(x));
 const pine=new T.InstancedMesh(new T.ConeGeometry(1,1,5,1),std('#ffffff',.93),196);tree.add(pine);pine.castShadow=true;pine.receiveShadow=true;
 const twigGeo=new T.ConeGeometry(1,1,3,1),needles=new T.InstancedMesh(twigGeo,std('#ffffff',.91),6300);tree.add(needles);needles.castShadow=false;needles.receiveShadow=true;
 const dum=new T.Object3D(),Y=V(0,1,0);let p=0,k=0;
 for(let level=0;level<13;level++){
  const h=.255+level*.102,span=.475*(1-level/14)**.83,nb=level<8?16:13;
  for(let i=0;i<nb;i++){
   const q=i/nb*Math.PI*2+level*1.17+(R()-.5)*.20, radial=V(Math.cos(q),0,Math.sin(q)), tangent=V(-Math.sin(q),0,Math.cos(q));
   const a=V(0,h+.10,0),b=a.clone().addScaledVector(radial,span*(.824+.22*R())).add(V(0,-.09+.058*R(),0));const d=b.clone().sub(a);
   dum.position.copy(a.clone().lerp(b,.48));dum.quaternion.setFromUnitVectors(Y,d.clone().normalize());dum.scale.set(.052*(1-level/17),d.length(),.048*(1-level/17));dum.updateMatrix();pine.setMatrixAt(p,dum.matrix);pine.setColorAt(p++,pineColors[(level+i)%pineColors.length]);
   for(let j=0;j<30;j++){
    const u=.14+.84*R(),jitter=(R()-.5)*.082*(1-u*.57),v=a.clone().lerp(b,u).addScaledVector(tangent,jitter);
    const n=radial.clone().multiplyScalar(.74).addScaledVector(tangent,(R()-.5)*1.6).add(V(0,.10+(R()-.42)*1.27,0)).normalize();
    const l=.045+.084*R();dum.position.copy(v).addScaledVector(n,l*.28);dum.quaternion.setFromUnitVectors(Y,n);dum.scale.set(.006+.005*R(),l,.005+.004*R());dum.updateMatrix();needles.setMatrixAt(k,dum.matrix);needles.setColorAt(k++,pineColors[(i+j+level)%pineColors.length]);
   }
  }
 }
 pine.count=p;needles.count=k;
 const oldGold=std('#b58d54',.29,{metalness:.43}),cream=std('#d5c0a1',.32,{metalness:.17}),redB=std('#a43e36',.29,{metalness:.26});
 const ornaments=[redB,oldGold,cream,redB,cream];
 for(let i=0;i<29;i++){const n=i/29,angle=i*2.4+.13,h=.37+1.101*n,r=.461*(1-n*.89);const x=r*Math.cos(angle),z=r*Math.sin(angle);
  bead(.029,.036,.029,ornaments[i%5],x,h,z,tree);cyl(.009,.011,.01,oldGold,x,h+.039,z,tree,8);}
 const bulbs=[],smallMats=[];for(const col of ['#fff0a5','#ffd08a','#f48c60','#d4ebed'])smallMats.push(new T.MeshBasicMaterial({color:col,toneMapped:false}));
 for(let i=0;i<42;i++){const n=i/42,h=.355+1.19*n,a=2.71*i,r=.487*(1-.886*n);
  const o=bead(.010,.010,.011,smallMats[i%4],r*Math.cos(a),h,r*Math.sin(a),tree);o.castShadow=false;bulbs.push(o);}
 const star=new T.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.040:.091;if(i)star.lineTo(r*Math.cos(a),r*Math.sin(a));else star.moveTo(r*Math.cos(a),r*Math.sin(a));}star.closePath();
 mesh(new T.ExtrudeGeometry(star,{depth:.018,bevelEnabled:true,bevelThickness:.009,bevelSize:.005,bevelSegments:2,steps:1}),std('#f5c36a',.40,{emissive:'#ffab52',emissiveIntensity:.15}),0,1.641,.024,tree);
 [[-.85,.071,-.62,.22,.14,.161,'#a58451','#e4bc79'],[-1.045,.082,-.73,.21,.165,.206,'#7e443d','#d4bc88'],[-.61,.051,-.79,.21,.105,.180,'#46675d','#c5ad7f'],[-1.05,.047,-.54,.12,.095,.123,'#a08568','#83594d']].forEach(([x,y,z,w,h,d,c,r],j)=>{
  const o=group(x,y,z);o.rotation.y=.22*(j-1);const paper=std(c,.92),rib=std(r,.73);
  rounded(w,h,d,.007,paper,0,0,0,o);box(w+.004,.0018,.017,rib,0,h/2+.004,0,o);box(.020,.003,d+.004,rib,0,h/2+.005,0,o);
  box(.020,h+.003,.002,rib,0,0,d*.505,o);
  for(const sd of [-1,1])tube([V(0,h*.51,0),V(sd*.050,h*.51+.036,.006),V(sd*.044,h*.52+.018,.027),V(0,h*.51,0)],.005,rib,o,14);
 });
 const phone=group(-.11,0,1.735), holder=std('#343c43',.58),handMetal=std('#595859',.45,{metalness:.3});
 const top=V(0,1.128,0);
 for(const a of [Math.PI/2,Math.PI/2+2.094,Math.PI/2+4.188]){
  const a0=V(Math.cos(a)*.225,.018,Math.sin(a)*.225);bar(a0,V(0,.902,0),.014,holder,phone);bead(.021,.011,.021,holder,...a0.toArray(),phone);}
 cyl(.024,.031,.19,handMetal,0,.979,0,phone);
 cyl(.021,.023,.082,holder,0,1.088,-.002,phone,18);
 cyl(.013,.013,.039,handMetal,0,1.114,-.005,phone,18).rotation.z=Math.PI/2;
 const shell=rounded(.151,.266,.019,.018,holder,0,1.236,-.001,phone); 
 const phoneHolder=box(.173,.020,.033,holder,0,1.124,-.003,phone);
 for(const x of [-.081,.081])box(.016,.063,.042,holder,x,1.151,-.012,phone);
 const phoneScreen=mesh(new T.PlaneGeometry(.131,.242),new T.MeshBasicMaterial({color:'#13182e',side:T.DoubleSide,toneMapped:false}),0,1.236,-.0124,phone);phoneScreen.rotation.y=Math.PI;phoneScreen.castShadow=false;
 bead(.007,.007,.003,new T.MeshBasicMaterial({color:'#08090d'}),0,1.349,-.014,phone);
 const redLed=bead(.0046,.0046,.003,new T.MeshBasicMaterial({color:'#ffd693',toneMapped:false}),.057,1.351,-.014,phone);
 const screenButton=V(-.11,1.170,1.7226);
 const lens=V(-.11,1.340,1.712);
 const anchor=V(.22,.912,-.604);
 const dimMat=std('#738e8b',.63);
 solids.push({name:'sofa base',node:couch,min:[-.80,.095,-.349],max:[.80,.310,.319]});
 solids.push({name:'sofa back rail',node:couch,min:[-.805,.46,-.418],max:[.805,.810,-.291]});
 for(const x of [-.875,.875])solids.push({name:'side sofa arm',node:couch,min:[x-.091,.205,-.358],max:[x+.091,.601,.304]});
 solids.push({name:'tripod column',node:phone,min:[-.031,.883,-.031],max:[.031,1.075,.031]});
 solids.push({name:'tripod adapter',node:phone,min:[-.022,1.045,-.024],max:[.022,1.126,.022]});
 solids.push({name:'phone bottom clamp',node:phone,min:[-.0865,1.114,-.0195],max:[.0865,1.134,.0135]});
 function act(f,sit=0,timer=0){for(let i=0;i<bulbs.length;i++){const o=bulbs[i],m=.96+.14*Math.sin(i*1.31+f*.043);o.scale.set(.011*m,.011*m,.011*m);}pads[0].position.y=.326-.015*sit;redLed.visible=timer>.5;}
 return {V,group,mesh,box,cyl,bead,bar,rounded,tube,mat:std,couch,phone,phoneScreen,screenButton,lens,anchor,act,solids,shadowPlane:rug,bulbs,glowLamp};
}

