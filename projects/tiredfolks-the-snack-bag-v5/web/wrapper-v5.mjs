import * as T from './lib/three.module.js';
import {V,Q,S,holdU,holdV} from './action-v5.mjs';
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

const HALF=.00032;
export function prepared(d){return d;}
export function splitFactor(d,u){
 const r=Math.abs(u-.42)/(u<.42?.42:.58);
 return S(d.front,.14+.66*r,.37+.61*r);
}
export function bagPoint(d,u,v,back){
 const w=.167+.027*Math.sin(PI*v)-.019*v*v;
 const x=(u-.50)*w,p=d.center.clone().addScaledVector(d.X,x).addScaledVector(d.d,.178*v+.005*(1-v)**10*Math.sin(u*PI));
 const sw=Math.max(0,Math.sin(PI*u))**.72,sl=Math.sin(PI*(.004+.982*v))**.76,sgn=back?-1:1;
 const wrinkle=(.0017*Math.sin(u*34+v*12)+.0012*Math.cos(u*62-v*16))*sw*Math.sin(PI*v)*(1-.52*d.tension);
 const rim=.002+.0021*Math.sin(u*31+.2)*(1-v)**9;
 const sep=splitFactor(d,u)*d.aperture*.58*Math.exp(-4.5*v);
 const shoulder=.0046*(Math.exp(-u*24)+Math.exp(-(1-u)*24))*(1-v)**7;
 p.addScaledVector(d.N,sgn*(rim+sl*sw*.033*(1-.19*d.tension)+sep)+wrinkle+shoulder);
 return p;
}
export function mouthPoint(d,u,back){return bagPoint(d,u,0,back);}
export function gripPlane(d,k,frame,wrinkles=true){
 const back=k==='L', center=(k==='R'?d.rawFront:d.rawBack).clone();
 const q=frame?.normal?.clone()??d.N.clone(),q0=q.clone();
 const u=back?.967:.033,outer=back?.999:.001;
 // The free end is a narrow part of the heat seal above/outboard of the
 // inflated body. Its first run is flush with the corresponding foil rim.
 const root=mouthPoint(d,u,back),root1=bagPoint(d,outer,.030,back);
 const v=root.clone().sub(center).addScaledVector(q,-root.clone().sub(center).dot(q)).normalize();
 const side=v.clone().cross(q).normalize();
 if(v.lengthSq()<.2) v.copy(d.X).multiplyScalar(back?-1:1);
 return {center,normal:q,v,side,root,root1,half:Math.max(.001,(frame?.span??.0121)*.5-.00210),positive:k==='R'?1:-1};
}

export function tabPoint(g,u,v){
 const theta=u*2*PI,opt=(g.taperAngle??0)+.48;
 const tip=g.v.clone().multiplyScalar(Math.cos(opt)).addScaledVector(g.side,Math.sin(opt));
 const across=tip.clone().cross(g.normal).normalize();
 const r=g.root.clone().lerp(g.root1,.5),E=g.center.clone().addScaledVector(g.normal,-.00150);
 const C=E.clone().addScaledVector(tip,.023);
 const B=r.clone().lerp(C,.41);
 const k=Math.min(1,v/.81),i=1-k,p=r.multiplyScalar(i*i*i).addScaledVector(B,3*i*i*k).addScaledVector(C,3*i*k*k).addScaledVector(E,k*k*k);
 if(v>.81)p.addScaledVector(tip,-.0046*S(v,.81,1));
 const radius=S(v,.43,.79)*(1-S(v,.815,.995)),fold=.96+.052*Math.sin(3*theta+v*8)+.028*Math.cos(theta*5);
 const thickness=g.half*radius*fold+(1-radius)*.00042;
 const width=(.0034+.0024*(1-v))*(1-.26*radius)*(1-.965*S(v,.935,1));
 return p.addScaledVector(g.normal,Math.cos(theta)*thickness).addScaledVector(across,Math.sin(theta)*width);
}
export function bagRig(sc,ren){
 const envMap=foilLighting(ren);
 const outer=[false,true].map(b=>new T.MeshPhysicalMaterial({map:paint(b),roughness:b?.60:.52,metalness:.22,clearcoat:.13,
    clearcoatRoughness:.54,envMap,envMapIntensity:.35,side:T.FrontSide}));
 const seams=new T.MeshStandardMaterial({color:'#ab5848',roughness:.57,metalness:.19,envMap,envMapIntensity:.35,side:T.DoubleSide});
 const inner=new T.MeshStandardMaterial({color:'#d8cfc4',roughness:.50,metalness:.51,envMap,envMapIntensity:.68,side:T.BackSide});
 const tabTop=new T.MeshStandardMaterial({color:'#e6a88a',emissive:'#a95137',emissiveIntensity:.31,roughness:.51,metalness:.15,envMap,envMapIntensity:.55,side:T.DoubleSide});
 const mk=(g,mat,name)=>{
  const o=new T.Mesh(g.g,mat);o.name=name;o.frustumCulled=false;o.castShadow=true;o.receiveShadow=true;sc.add(o);return o;
 };
 const outside=[grid(44,42),grid(44,42,true,true)], skins=outside.map((g,k)=>mk(g,outer[k],k?'back-printed-skin':'front-printed-skin'));
 const linings=outside.map((g,k)=>mk(g,inner,k?'back-foil-lining':'front-foil-lining'));
 const gussets=[grid(42,5),grid(42,5),grid(44,6)],seamsM=gussets.map((g,k)=>mk(g,seams,['left-gusset','right-gusset','base-gusset'][k]));
 const weld=grid(58,1),lip=mk(weld,seams,'center-weld');
 const tabs={R:grid(14,30),L:grid(14,30)};
 const tabMeshes=Object.fromEntries(Object.entries(tabs).map(([k,g])=>[k,mk(g,tabTop,k==='R'?'front-foil-tab':'back-foil-tab')]));
 const sample=(d,rails)=>{
  outside.forEach((g,k)=>update(g,(u,v)=>bagPoint(d,u,v,!!k)));
  gussets.forEach((g,j)=>update(g,(u,v)=>{
   const a=j<2?bagPoint(d,j,u,false):bagPoint(d,u,1,false),b=j<2?bagPoint(d,j,u,true):bagPoint(d,u,1,true);
   const p=a.lerp(b,v),fold=.0043*Math.sin(v*PI)*Math.sin(u*PI);
   return j<2?p.addScaledVector(d.X,j? -fold:fold).addScaledVector(d.d,.0014*Math.sin(v*PI)):p.addScaledVector(d.d,-.20*fold);
  }));
  update(weld,(u,v)=>mouthPoint(d,u,false).lerp(mouthPoint(d,u,true),v));
  const ids=[],n=weld.nx;
  for(let k=0;k<n;k++)if(splitFactor(d,(k+.5)/n)<.36)ids.push(k,k+n+1,k+1,k+n+1,k+n+2,k+1);
  weld.g.setIndex(ids);lip.visible=!!ids.length;
  for(const k of ['R','L']){
   update(tabs[k],(u,v)=>tabPoint(rails[k],u,v));
  }
 };
 return {sample,skins,linings,tabMeshes,all:[...skins,...linings,...seamsM,lip,...Object.values(tabMeshes)]};
}
