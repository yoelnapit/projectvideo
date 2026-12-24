import * as T from './lib/three.module.js';
export function buildHall(K,{TOP,paintedVista,makeGhibliSkyTex}){
 const {scene:S,mesh,box,mat,bar,canvas,v,rnd}=K,g=new T.Group();S.add(g);
 const B=(w,h,d,m,x,y,z,shadow=false,p=g)=>{const q=box(w,h,d,m,x,y,z,p);q.castShadow=shadow;return q;};
 const mk=(c,r=.76,m=0,o={})=>mat(c,r,m,o),raw=(c)=>new T.MeshBasicMaterial({color:c});
 const tex=(color,tone,bright,grout=false)=>canvas(512,512,(c,w,h)=>{
  c.fillStyle=color;c.fillRect(0,0,w,h);
  for(let i=0;i<14000;i++){c.fillStyle=i%3?tone:bright;const x=rnd()*w,y=rnd()*h;c.fillRect(x,y,.45+rnd()*3,.5+rnd()*2.1);}
  for(let i=0;i<30;i++){const x=rnd()*w,y=rnd()*h,r=5+rnd()*50,b=c.createRadialGradient(x,y,0,x,y,r);b.addColorStop(0,tone);b.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=b;c.fillRect(x-r,y-r,r*2,r*2);}
  if(grout){c.strokeStyle='#8b8178';c.lineWidth=2;c.strokeRect(1,1,w-2,h-2);c.strokeStyle='rgba(255,234,197,.64)';c.lineWidth=1;c.strokeRect(4,4,w-8,h-8);}
 });
 const sand=tex('#ddd1b3','rgba(119,91,71,.11)','rgba(255,246,211,.23)');
 const tile=tex('#b4aa95','rgba(87,72,70,.13)','rgba(248,234,204,.32)',true);
 const slate=tex('#657e79','rgba(13,32,38,.12)','rgba(213,217,183,.16)');
 const tileMat=(x,z,tint)=>{const t=tile.clone();t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(x,z);t.needsUpdate=true;return mk(tint,.74,.03,{map:t});};
 const ivory=mk('#e8d8b8',.93,0,{map:sand}),terra=mk('#bc876d',.83,0,{map:sand}),olive=mk('#536f68',.72,.12,{map:slate});
 const brown=mk('#65443a',.74,.08),bronze=mk('#ae8b58',.54,.32),dark=mk('#293a3b',.79,.16);
 const shade=mk('#8c8174',.9),grout=mk('#5e7069',.82),blue=mk('#7f9b96',.86,0,{map:slate}),cream=mk('#f5deaf',.74,.11);
 const glow=mk('#f4ca86',.77,0,{emissive:'#e7ab65',emissiveIntensity:1.06});
 const red=mk('#ad6550',.9,0,{map:sand}),lumen=mk('#fff3c4',.8,0,{emissive:'#f0b275',emissiveIntensity:.68});
 const floor=tileMat(23,19,'#ddd2b8'),landMat=tileMat(12,9,'#e2d4b7');
 // Real split-level room, not a window card. The escalator arrives at continuous limestone.
 B(25,.25,31,floor,0,-.123,-4);B(11.4,.25,10,landMat,3.25,TOP-.125,7.359);
 B(7.39,.29,23.8,landMat,6.08,TOP-.145,-9.54);
 B(.124,.065,23.8,cream,2.358,TOP-.018,-9.54);
 B(.18,.33,23.8,olive,2.36,TOP-.23,-9.54);
 B(.29,.12,23.8,bronze,2.33,TOP-.40,-9.54);
 B(11.4,.038,.14,cream,3.25,TOP-.022,2.401);B(11.4,.19,.16,olive,3.25,TOP-.174,2.395);
 B(5.25,.30,27,ivory,9.1,5.705,-3.1);B(.26,.34,27,terra,6.447,5.704,-3.1);
 B(.30,.065,27,bronze,6.47,5.893,-3.1);
 B(.32,5.10,27,ivory,10.91,2.55,-3.5);
 B(.36,2.15,27,terra,10.85,6.32,-3.5);
 B(.35,.20,26.5,dark,3.56,8.60,-3.4);
 B(.30,.19,26.5,bronze,8.8,8.60,-3.4);
 function batch(geo,m,list){
  const q=new T.InstancedMesh(geo,m,list.length),M=new T.Matrix4(),a=new T.Quaternion(),p=v(),s=v();g.add(q);
  list.forEach((r,i)=>{p.set(...r.p);a.setFromEuler(new T.Euler(...(r.r??[0,0,0])));s.set(...(r.s??[1,1,1]));M.compose(p,a,s);q.setMatrixAt(i,M);});
  q.instanceMatrix.needsUpdate=true;q.receiveShadow=true;return q;
 }
 const posts=[],spindles=[],windowM=new T.MeshPhysicalMaterial({color:'#a6bcbc',transparent:true,opacity:.17,roughness:.32,depthWrite:false,side:T.DoubleSide});
 function rail(x,y,lo,hi,levels,glass=false){
  B(.052,.056,hi-lo,bronze,x,y+.94,(lo+hi)/2);B(.033,.039,hi-lo,olive,x,y+.13,(lo+hi)/2);
  for(let z=lo;z<hi+.11;z+=1.54) posts.push({p:[x,y+.48,Math.min(z,hi)]});
  if(glass)B(.018,.77,hi-lo,windowM,x,y+.532,(lo+hi)/2);
  else for(let z=lo+.18;z<hi;z+=.188)spindles.push({p:[x,y+.51,z]});
 }
 rail(2.36,TOP,-16.2,2.28,0,true);rail(6.45,5.858,-16.6,9.6,1,false);
 batch(new T.BoxGeometry(.038,.94,.046),dark,posts);
 batch(new T.CylinderGeometry(.009,.011,.775,7),olive,spindles);
 const sky=mesh(new T.PlaneGeometry(55,24),new T.MeshBasicMaterial({map:makeGhibliSkyTex('golden')}),16.4,8.94,-3.8,g,false);sky.rotation.y=-Math.PI/2;
 const city=paintedVista({city:true,mood:'golden',seed:4712,width:42,height:7.8});city.rotation.y=-Math.PI/2;city.position.set(14.6,6.5,-4.4);g.add(city);
 function arch(c,y,z,r,m,count=25){
  let last;for(let i=0;i<=count;i++){const t=Math.PI*i/count,p=v(c,y+Math.sin(t)*r,z-Math.cos(t)*r);
   if(last){const a=bar(last,p,.043,m,g,7);a.castShadow=false;}last=p;}
 }
 const slats=[],glares=[];
 for(let n=0;n<9;n++){
  const z=-14.9+n*3.25,center=z+1.625,top=7.475;
  B(.40,8.52,.39,ivory,10.69,4.28,z);
  B(.46,.27,.53,terra,10.61,.166,z);B(.43,.19,.49,cream,10.63,5.13,z);
  B(.27,3.78,2.99,n%3===2?blue:n%3===1?terra:olive,10.57,2.02,center);
  B(.12,2.85,2.57,n%3===1?bronze:dark,10.35,1.98,center);
  B(.057,2.65,2.33,n%3===1?glow:blue,10.27,1.98,center);
  for(let j=0;j<4;j++)slats.push({p:[10.19,1.98,center-1.05+j*.70]});
  B(.47,.1,2.95,cream,10.51,3.94,center);
  B(.38,.122,2.99,terra,10.46,4.38,center);
  B(.09,.045,2.85,dark,10.22,7.475,center);
  arch(10.30,7.47,center,1.42,bronze,20);
  for(const dz of [-.9,-.30,.30,.9])B(.055,1.05+Math.sqrt(1.40**2-dz**2),.028,dark,10.22,6.95+.50*Math.sqrt(1.40**2-dz**2),center+dz);
  if(n%2===1){B(.21,.12,2.15,lumen,10.49,4.28,center);B(.25,.11,1.86,olive,10.39,4.50,center);}
  if(n===3||n===6){
   for(let k=0;k<12;k++){const ad=n===3?terra:olive, z0=center-1.33+.24*k,q=B(.86,.08,.238,k%2?ad:cream,9.94,3.75,z0);q.rotation.z=.19; B(.057,.14,.238,k%2?ad:cream,9.51,3.595,z0);}
  }
 }
 batch(new T.BoxGeometry(.10,2.70,.051),brown,slats);

 // Glazed barrel vault, suspended shaded pendants, and framed cafe terrace give the hall a scale.
 const roofFrame=mk('#54756e',.70,.22),vaultGlass=new T.MeshPhysicalMaterial({color:'#cde4c6',transparent:true,opacity:.12,depthWrite:false,side:T.DoubleSide});
 for(const z of [-12,-8.9,-5.8,-2.7,.4,3.5,6.6,9.7]){
  let last;
  for(let j=0;j<=18;j++){const u=j/18,x=T.MathUtils.lerp(-5.40,11.2,u),y=7.85+2.3*Math.sin(Math.PI*u),p=v(x,y,z);if(last){const q=bar(last,p,.047,roofFrame,g,8);q.castShadow=false;}last=p;}
  if(z>-10&&z<7)for(const x of [4.1,7.95]){
   const y=7.46;
   B(.018,1.34,.018,dark,x,y+.75,z); const h=mesh(new T.ConeGeometry(.235,.21,24,1,true),bronze,x,y,z,g,false);h.material.side=T.DoubleSide;
   mesh(new T.SphereGeometry(.084,16,10),lumen,x,y-.078,z,g,false);
   mesh(new T.TorusGeometry(.225,.014,7,26),dark,x,y-.102,z,g,false).rotation.x=Math.PI/2;
  }
 }
 for(const x of [-2.6,1.2,5.4,9.3]){
  const y=7.85+2.3*Math.sin(Math.PI*(x+5.4)/16.6);
  B(.063,.081,24.8,roofFrame,x,y,-1.35);
  const gl=B(2.27,.019,24.6,vaultGlass,x+.86,y+.09,-1.35);gl.rotation.z=(x<4?.118:-.185);
 }
 for(const x of [3.3,5.4])for(const z of [-9.15,-3.10,3.2,8.4]){
  const yTop=z<2.2?TOP:5.85, h=yTop-.15;
  B(.29,h,.30,ivory,x,h*.5,z);B(.51,.15,.51,terra,x,.11,z);
  B(.39,.23,.39,olive,x,yTop-.40,z);
 }
 function bench(x,z,y,color){
  B(.52,.075,1.66,color,x,y+.45,z,true);B(.082,.31,1.64,brown,x+.248,y+.606,z);
  for(const a of [-.59,.59]){B(.052,.393,.070,dark,x-.17,y+.214,z+a);B(.052,.393,.070,dark,x+.17,y+.214,z+a);}
 }
 for(const [x,z,y] of [[4.26,-6.25,.002],[5.02,-.70,TOP],[4.64,5.7,TOP],[7.44,-5.4,5.86]])bench(x,z,y,brown);
 const leafMat=[mk('#617d55',.83,0,{side:T.DoubleSide}),mk('#8f9b5b',.78,0,{side:T.DoubleSide}),mk('#3b6050',.84,0,{side:T.DoubleSide}),mk('#b4a65c',.82,0,{side:T.DoubleSide})];
 const leafG=new T.BufferGeometry(),lp=[],li=[];
 for(let j=0;j<=14;j++){
  const u=j/14,ww=.29*Math.sin(Math.PI*(u**.85))**.82,curve=.21*u*u-.05*u;
  for(let k=0;k<5;k++){
   const cx=(k-2)/2;lp.push(ww*cx,u-.082*u*u*cx**2,curve+.079*(1-cx*cx)*Math.sin(Math.PI*u));
   if(j<14&&k<4){const at=j*5+k;li.push(at,at+1,at+5,at+1,at+6,at+5);}
  }
 }
 leafG.setAttribute('position',new T.Float32BufferAttribute(lp,3));leafG.setIndex(li);leafG.computeVertexNormals();
 const sprigs=leafMat.map(()=>[]), stems=[];
 function greens(x,z,y,size){
  const potW=.37*size,potH=.41*size;
  mesh(new T.CylinderGeometry(potW,potW*.77,potH,28),terra,x,y+potH*.5,z,g,false);
  mesh(new T.TorusGeometry(potW*.983,.034*size,9,30),cream,x,y+potH,z,g,false).rotation.x=Math.PI*.5;
  mesh(new T.CylinderGeometry(potW*.94,potW*.94,.045*size,24),brown,x,y+potH-.022,z,g,false);
  const group=v(x,y+potH,z);
  for(let i=0;i<28;i++){
   const a=i*2.39996,dy=(i<20?.95:1.24)+rnd()*.39,reach=(.29+rnd()*.39)*(i<20?1:.42),p=group.clone().add(v(Math.cos(a)*reach*size,dy*size*.61,Math.sin(a)*reach*size));
   if(i%3===0)bar(group.clone().add(v(0,.025,0)),p,.011*size,olive,g,5).castShadow=false;
   sprigs[i%4].push({p:p.toArray(),r:[.29+.73*rnd(),a,-.53+.95*rnd()],s:[size*(.45+rnd()*.30),size*(.51+rnd()*.39),size*.84]});
  }
 }
 for(const [x,z,y,s] of [[3.85,-8.2,0,1.20],[5.10,-3.65,0,1.10],[3.56,-4.9,TOP,1.17],[4.65,.45,TOP,1.19],[3.52,5.04,TOP,1.26],[5.08,9.3,TOP,.98],[7.32,-2.6,5.85,1.18],[7.82,4.7,5.85,1.08],[8.92,-6,TOP,1.19],[9.26,6.86,TOP,1.10]])greens(x,z,y,s);
 sprigs.forEach((a,i)=>batch(leafG,leafMat[i],a));
 // Identifiable atrium landmark. Clock face, engraved index ring and hands are all 3D.
 const clock=new T.Group();clock.position.set(3.62,5.11,-2.19);clock.rotation.y=-Math.PI*.5;g.add(clock);
 const disc=(r,m,z)=>{const a=mesh(new T.CylinderGeometry(r,r,.059,42),m,0,0,z,clock,false);a.rotation.x=Math.PI/2;return a;};
 disc(.404,bronze,0);disc(.354,cream,.036);mesh(new T.TorusGeometry(.319,.005,6,48),brown,0,0,.069,clock,false);
 for(let i=0;i<12;i++){const a=i*Math.PI/6,p=.286;B(.015,i%3===0?.050:.024,.009,dark,Math.sin(a)*p,Math.cos(a)*p,.073,false,clock).rotation.z=-a;}
 const hand=(a,len,w)=>{const h=B(w,len,.012,brown,Math.sin(a)*len*.43,Math.cos(a)*len*.43,.086,false,clock);h.rotation.z=-a;};
 hand(1.73,.24,.018);hand(.27,.175,.024);mesh(new T.SphereGeometry(.029,11,7),bronze,0,0,.10,clock,false);
 bar(v(3.62,5.49,-2.19),v(3.62,7.04,-2.19),.018,dark,g,7).castShadow=false;
 // A real recessed terrace: soft afternoon pools, ceramic service, brass luggage rack.
 const benchWood=mk('#9f6550',.78,0,{map:sand}),creamCup=mk('#dfcaa8',.71,.05),coffee=mk('#635047',.86),deep=mk('#2f4b4d',.85),roomLamp=mk('#fdf1c9',.7,0,{emissive:'#f4ad6e',emissiveIntensity:.83});
 function floorGhost(x,y,z,w,h){
  const t=canvas(96,96,(c,a,b)=>{const a0=c.createRadialGradient(48,48,3,48,48,45);
   a0.addColorStop(0,'rgba(56,43,39,.22)');a0.addColorStop(.48,'rgba(66,43,39,.10)');a0.addColorStop(1,'rgba(75,43,39,0)');
   c.fillStyle=a0;c.fillRect(0,0,a,b);});
  const q=mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,opacity:.78}),x,y+.004,z,g,false);
  q.rotation.x=-Math.PI*.5;
 }
 for(const [x,z] of [[5.40,-1.15],[5.82,.52],[6.00,4.76]]){
  const y=TOP;
  floorGhost(x,y,z,2.06,2.24);
  mesh(new T.CylinderGeometry(.47,.49,.062,30),benchWood,x,y+.72,z,g,false);
  mesh(new T.CylinderGeometry(.046,.079,.67,13),dark,x,y+.35,z,g,false);
  mesh(new T.CylinderGeometry(.242,.26,.052,22),dark,x,y+.029,z,g,false);
  for(const t of [.122,-.14]){
   const xx=x+t*.86,zz=z+t;
   mesh(new T.CylinderGeometry(.055,.047,.069,14),creamCup,xx,y+.788,zz,g,false);
   mesh(new T.CylinderGeometry(.043,.043,.004,13),coffee,xx,y+.823,zz,g,false);
   mesh(new T.TorusGeometry(.029,.006,6,14),creamCup,xx+.048,y+.792,zz,g,false);
  }
  for(const dz of [-.64,.64]){
   const zx=z+dz;B(.37,.045,.36,bronze,x,y+.44,zx);B(.354,.37,.039,deep,x,y+.61,zx+Math.sign(dz)*.17);
   for(const xx of [-.139,.139])for(const dzz of [-.137,.137])B(.027,.428,.026,dark,x+xx,y+.224,zx+dzz);
  }
 }
 floorGhost(4.55,TOP,.42,1.86,1.88);floorGhost(3.48,TOP,5.01,1.75,1.98);
 B(1.1,.90,3.18,olive,8.87,TOP+.46,.37);B(1.19,.089,3.37,dark,8.87,TOP+.947,.37);
 for(let i=0;i<10;i++)B(.041,.75,.035,bronze,8.30,TOP+.48,-1.04+i*.30);
 for(const z of [-.35,1.07]){
  const x=7.98,y=TOP+1.91;
  const lamp=mesh(new T.SphereGeometry(.075,16,11),roomLamp,x,y,z,g,false);lamp.scale.y=.74;
  const cap=mesh(new T.ConeGeometry(.168,.098,20,1,true),bronze,x,y+.052,z,g,false);cap.material.side=T.DoubleSide;
  bar(v(x,y+.094,z),v(x,y+1.43,z),.009,dark,g,7).castShadow=false;
 }
 for(const [x,z,y] of [[4.26,-6.25,0],[5.02,-.70,TOP],[4.64,5.7,TOP]])floorGhost(x,y,z,1.17,2.16);
 // Tiny dust flecks stay behind the action, inside illuminated air, not on the lens.
 const dust=[];for(let i=0;i<29;i++){dust.push({p:[2.0+rnd()*4.8,3.4+rnd()*4.0,-5.2+rnd()*9],s:[.57+rnd()*.43,.57+rnd()*.43,.57+rnd()*.43]});}
 const dustMat=new T.MeshBasicMaterial({color:'#ffd69b',transparent:true,opacity:.24,depthWrite:false});
 const D=batch(new T.SphereGeometry(.014,5,4),dustMat,dust);D.receiveShadow=false;
 return {frame(f){D.position.y=.018*Math.sin(f*.021);D.position.z=.039*Math.sin(f*.0101);}};
}

