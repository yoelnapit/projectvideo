import * as T from './lib/three.module.js';
import {V,Q,S,holdU,holdV} from './action-v3.mjs';
const PI=Math.PI,clamp=T.MathUtils.clamp,mix=T.MathUtils.lerp;
const random=seed=>{let n=seed;return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);};
function paint(back){
 const r=random(back?503:114),canvas=document.createElement('canvas'),w=896,h=1280;
 canvas.width=w;canvas.height=h;const c=canvas.getContext('2d');
 let g=c.createLinearGradient(0,0,w,h);
 g.addColorStop(0,'#ec956b');g.addColorStop(.42,'#ca5a46');g.addColorStop(.81,'#ad493e');g.addColorStop(1,'#7a3236');
 c.fillStyle=g;c.fillRect(0,0,w,h);
 c.fillStyle='#2e5659';c.beginPath();c.moveTo(0,273);c.bezierCurveTo(w*.38,307,w*.68,201,w,214);
 c.lineTo(w,925);c.bezierCurveTo(w*.61,853,w*.37,1041,0,929);c.closePath();c.fill();
 c.fillStyle='#e6ca93';c.beginPath();c.moveTo(0,295);c.bezierCurveTo(w*.41,337,w*.65,221,w,238);
 c.lineTo(w,266);c.bezierCurveTo(w*.64,250,w*.38,366,0,322);c.closePath();c.fill();
 c.beginPath();c.moveTo(0,906);c.bezierCurveTo(w*.36,1001,w*.63,823,w,893);
 c.lineTo(w,914);c.bezierCurveTo(w*.66,846,w*.38,1024,0,927);c.closePath();c.fill();
 c.strokeStyle='rgba(243,199,144,.22)';c.lineWidth=3;
 for(let j=0;j<8;j++){c.beginPath();c.moveTo(0,990+j*13);c.quadraticCurveTo(w*.55,1075+j*8,w,936+j*15);c.stroke();}
 if(!back){
  c.save();c.translate(w*.51,h*.49);c.rotate(-.13);
  c.fillStyle='#387679';c.strokeStyle='#e1c894';c.lineWidth=6;
  c.beginPath();c.ellipse(0,0,301,206,0,0,PI*2);c.fill();c.stroke();
  c.strokeStyle='rgba(247,229,169,.68)';c.lineWidth=2;
  c.beginPath();c.ellipse(0,0,278,181,0,0,PI*2);c.stroke();
  for(const [x,y,a,s,hue] of [[2,-31,-.57,1.14,'#f9d88d'],[-83,32,-.12,.78,'#f2bf76'],[86,40,.62,.71,'#f7c576']]){
   c.save();c.translate(x,y);c.rotate(a);c.scale(s,s);
   c.fillStyle='rgba(10,58,55,.37)';c.beginPath();c.ellipse(5,53,112,28,.14,0,2*PI);c.fill();
   g=c.createLinearGradient(0,-54,0,60);g.addColorStop(0,hue);g.addColorStop(.48,'#f0b75d');g.addColorStop(1,'#c97436');
   c.fillStyle=g;c.beginPath();c.moveTo(-102,22);c.bezierCurveTo(-102,-43,-32,-78,54,-51);c.bezierCurveTo(88,-39,121,0,104,36);
   c.bezierCurveTo(72,60,4,73,-64,53);c.bezierCurveTo(-85,45,-95,38,-102,22);c.fill();
   c.strokeStyle='rgba(146,79,41,.25)';c.lineWidth=5;
   for(let i=0;i<7;i++){const p=-93+i*25;c.beginPath();c.moveTo(p+6,48);c.quadraticCurveTo(p+13,4,p+19,-41);c.stroke();}
   for(let i=0;i<25;i++){
    c.fillStyle=i%2?'rgba(250,221,174,.44)':'rgba(151,97,50,.29)';
    c.beginPath();c.ellipse((r()-.5)*154,(r()-.47)*57,1+r()*3,1+r()*1.5,r()*4,0,PI*2);c.fill();
   }c.restore();
  }
  c.restore();
 } else {
  c.fillStyle='#e9cda3';c.beginPath();c.roundRect(197,378,502,323,26);c.fill();
  c.fillStyle='rgba(48,66,61,.46)';
  for(let i=0;i<9;i++)c.fillRect(229,418+i*25,210+Math.round(r()*197),7);
  c.fillStyle='rgba(40,43,39,.51)';
  for(let i=0;i<27;i++){const x=571+i*3.6;c.fillRect(x,646,2+r()*1.2,25);}
 }
 for(let j=0;j<680;j++){
  c.fillStyle=r()<.4?'rgba(48,24,26,.048)':'rgba(255,234,185,.062)';
  c.fillRect(r()*w,r()*h,.6+r()*3,.5+r()*2);
 }
 for(const y of [0,h-46]){
  c.fillStyle=y?'#9f4640':'#bd5b4d';c.fillRect(0,y,w,46);
  for(let x=1;x<w;x+=7+r()*4){
   c.fillStyle='rgba(255,228,186,.115)';c.fillRect(x,y+3,2,38);
   c.fillStyle='rgba(72,32,43,.153)';c.fillRect(x+3,y+3,2,39);
  }
  c.fillStyle='rgba(246,221,178,.47)';c.fillRect(0,y+7,w,2);c.fillRect(0,y+35,w,1.5);
 }
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=5;return t;
}
function foilLighting(ren){
 const p=new T.PMREMGenerator(ren),sc=new T.Scene();sc.background=new T.Color('#777374');
 function card(rgb,x,y,z,w,h){
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:rgb,side:T.DoubleSide}));
  m.position.set(x,y,z);m.lookAt(0,0,0);sc.add(m);
 }
 card(new T.Color(2.4,2.1,1.77),-3,2.4,2.4,3.4,2.7);
 card(new T.Color(1.38,1.71,1.82),2.9,1.1,1,1.3,3.6);
 card(new T.Color(.38,.47,.48),.4,-2,-2,3.1,2.0);
 card(new T.Color(1.4,1.0,.61),-2.0,.17,-2,1.0,2.5);
 const rt=p.fromScene(sc,.08,.024,40);
 p.dispose();return rt.texture;
}
function grid(nx,ny,reverse=false,uvFlip=false){
 const g=new T.BufferGeometry(),p=[],uv=[],idx=[];
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
  p.push(0,0,0);uv.push(uvFlip?1-i/nx:i/nx,1-j/ny);
  if(i<nx&&j<ny){const l=j*(nx+1)+i,n=l+nx+1;
   if(!reverse)idx.push(l,n,l+1,n,n+1,l+1);else idx.push(l,l+1,n,n,l+1,n+1);}
 }
 g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.attributes.position.setUsage(T.DynamicDrawUsage);
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));return {g,nx,ny};
}
function update(grid,fn){
 const {g,nx,ny}=grid,p=g.attributes.position;
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
  const a=fn(i/nx,j/ny);p.setXYZ(j*(nx+1)+i,a.x,a.y,a.z);
 }
 p.needsUpdate=true;g.computeVertexNormals();g.boundingSphere=null;g.boundingBox=null;
}
export const cert={radius:.0048,halfLength:.014};
export function splitFactor(d,u){
 const at=.43, path=Math.abs(u-at)/(u<at?.46:.60);
 const gone=S(d.front,path*.81+.01,path*.81+.17);
 return gone*(Math.sin(clamp(u,0,1)*PI)**.72);
}
function bare(d,u,v,back){
 const span=.222+Math.sin(v*PI)*.015-.047*v*v+.007*d.tension*(1-v);
 const x=(u-.5)*span,side=back?-1:1,sh=Math.sin(clamp(u,0,1)*PI)**.68;
 const petal=.0010*Math.sin(u*85+1.1)+.0011*Math.sin(u*143+.8)+.00082*Math.sin(u*311-.25);
 const arch=.005*(1-Math.abs(u*2-1)**2)*(1-v)**5 + .0021*Math.sin(u*18)*v**7;
 const v0=.224*v+arch+(Math.cos(u*11+.35)*.0024+petal)*(1-v)**13;
 const p=d.center.clone().addScaledVector(d.X,x).addScaledVector(d.d,v0);
 const baseH=(.0379+.0044*Math.cos(PI*(u-.5)))*Math.sin(PI*(v*.98+.004))**.69;
 const pleat=sh*Math.sin(v*PI)*(.0033*Math.sin(u*35+v*10)+.0021*Math.sin(u*97-v*16))*(1-.67*d.tension);
 const flange=.00028*Math.sin(u*221+v*24)*Math.exp(-23*v);
 const hole=splitFactor(d,u)*(back?d.backDepth:d.frontDepth)*Math.exp(-8.4*v);
 const gussetGhost=.0027*Math.sin(PI*v)*(Math.exp(-13*u)+Math.exp(-13*(1-u)))*(.68+.32*Math.cos(11*v));
 const material=sh*baseH*(1-.29*d.brace*v)*(1-.12*d.tension);
 p.addScaledVector(d.N,side*(material+flange+hole+.00094)+pleat+gussetGhost);
 return p;
}
export function bagPoint(d,u,v,back){
 const p=bare(d,u,v,back),fh=back?holdU.back:holdU.front,delta=back?d.Badjust:d.Fadjust;
 const pinch=Math.exp(-(((u-fh)/.145)**2)-(((v-holdV)/.083)**2));
 // Transfer the exact commanded grip point through its finger-sized
 // corner-fold; shape elsewhere carries the compliant loose wrapper.
 if(delta)p.addScaledVector(delta,pinch);
 const strain=d.foilFold*(1-S(u,.09,.30))*S(v,.025,.095)*(1-S(v,.211,.48));
 p.addScaledVector(d.X,.019*strain).addScaledVector(d.N,-.030*strain);
 // Thin folded base yields upward and outward on real countertop contact.
 const clear=p.y-.8700,c=.005;
 if(v>.52&&p.z>.396&&clear<c){
  const lift=clear<=-c?-clear:(c-clear)**2/(4*c);
  p.y+=lift;p.z+=lift*(.16+.16*sideRaw(back));p.x+=lift*(u-.52)*.28;
 }
 return p;
}
function sideRaw(back){return back?-1:1;}
export function prepared(d){
 d.Fadjust=d.rawFront.clone().sub(bare(d,holdU.front,holdV,false));
 d.Badjust=d.rawBack.clone().sub(bare(d,holdU.back,holdV,true));
 return d;
}
export function mouthPoint(d,u,back){
 return bagPoint(d,u,0,back);
}
export function bagRig(sc,ren){
 const envMap=foilLighting(ren);
 const outer=[false,true].map(b=>new T.MeshPhysicalMaterial({
  map:paint(b),roughness:b?.55:.47,metalness:.27,clearcoat:.19,clearcoatRoughness:.58,
  envMap,envMapIntensity:.44,side:T.FrontSide
 }));
 const innerMat=new T.MeshStandardMaterial({color:'#e1dfd4',roughness:.49,metalness:.61,envMap,envMapIntensity:.82,side:T.BackSide});
 const seamMat=new T.MeshStandardMaterial({color:'#bd7960',roughness:.61,metalness:.22,envMap,envMapIntensity:.40,side:T.DoubleSide});
 const foldMat=new T.MeshStandardMaterial({color:'#c07c61',roughness:.52,metalness:.24,envMap,envMapIntensity:.42});
 const outside=[grid(44,42,false),grid(44,42,true,true)];
 function mesh(o,m){
  const a=new T.Mesh(o.g??o,m);a.frustumCulled=false;a.castShadow=true;a.receiveShadow=true;sc.add(a);return a;
 }
 const skins=outside.map((g,i)=>mesh(g,outer[i]));
 outside.forEach(g=>mesh(g,innerMat));
 const gusset=[grid(42,5),grid(42,5),grid(44,6)];gusset.forEach(g=>mesh(g,seamMat));
 // Welded cap is topologically present only while a given foil interval is
 // still bonded. It has no actor ownership and cannot become a tear strip.
 const sealingWeb=grid(58,1), seal=mesh(sealingWeb,seamMat);
 const seam=Object.fromEntries(['R','L'].map(k=>{
  const o=mesh(new T.CylinderGeometry(cert.radius,cert.radius,2*cert.halfLength,18,2),foldMat);
  o.castShadow=true;o.name=k==='R'?'Front lip finger fold':'Back lip finger fold';return [k,o];
 }));
 function sample(d,rails){
  outside.forEach((g,i)=>update(g,(u,v)=>bagPoint(d,u,v,!!i)));
  for(const [i,g] of gusset.entries())update(g,(u,v)=>{
   const a=i<2?bagPoint(d,i,u,false):bagPoint(d,u,1,false);
   const b=i<2?bagPoint(d,i,u,true):bagPoint(d,u,1,true);
   const crease=.0068*Math.sin(v*PI)*Math.sin(u*PI)**.70*(.9-.24*d.tension);
   if(i<2)return a.lerp(b,v).addScaledVector(d.X,(i===0?1:-1)*crease).addScaledVector(d.d,.0018*Math.sin(v*PI));
   return a.lerp(b,v).addScaledVector(d.d,-.21*crease);
  });
  update(sealingWeb,(u,v)=>mouthPoint(d,u,false).lerp(mouthPoint(d,u,true),v));
  const I=[],m=sealingWeb.nx,n=m+1;
  for(let k=0;k<m;k++){
   const u=(k+.5)/m;
   if(splitFactor(d,u)>.21)continue;
   I.push(k,k+n,k+1,k+n,k+n+1,k+1);
  }
  sealingWeb.g.setIndex(I);seal.visible=!!I.length;
  for(const k of ['R','L']){
   const rail=rails[k];
   seam[k].position.copy(rail.center);
   if(k==='R'&&d.f>290)seam[k].quaternion.setFromUnitVectors(V(0,1,0),d.X);
   else seam[k].quaternion.setFromUnitVectors(V(0,1,0),rail.axis);
   seam[k].updateMatrixWorld();
  }
 }
 return {sample,skins,seam,cert,bagPoint};
}
