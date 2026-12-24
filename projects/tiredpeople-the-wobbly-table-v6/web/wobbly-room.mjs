export function createSet(T,S,L,C,W){
const v=(x,y,z)=>new T.Vector3(x,y,z);
let seed=56099;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const canvas=(w,h,fn)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const k=c.getContext('2d');fn(k,w,h);const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=8;return tx;};
const grain=(c,d,light,wood=false)=>canvas(320,220,(k,w,h)=>{
 k.fillStyle=c;k.fillRect(0,0,w,h);
 for(let i=0;i<3400;i++){k.fillStyle=i%3?d:light;k.fillRect(rand()*w,rand()*h,(wood?7:2)+rand()*(wood?49:2.2),.25+rand()*1.3);}
 if(wood)for(let y=3;y<220;y+=12){k.strokeStyle=d;k.lineWidth=.56;const z=rand()*9;k.beginPath();k.moveTo(-6,y);k.bezierCurveTo(78,y+6,144,y-z,327,y+5);k.stroke();}
});
const scaleTex=(t,u,v)=>{const b=t.clone();b.wrapS=b.wrapT=T.RepeatWrapping;b.repeat.set(u,v);b.needsUpdate=true;return b;};
const oak=grain('#a16d48','#432e2555','#e6b68d42',true),oldOak=grain('#7b5941','#35282044','#dec19656',true),sage=grain('#586a65','#253c3730','#f2ffdd35'),cream=grain('#d6c8af','#66543c3d','#ffffff42'),chalk=grain('#bba897','#5547392a','#ffeecb82');
const M=(color,roughness=.74,opts={})=>new T.MeshStandardMaterial({color,roughness,...opts});
const g=(x,y,z,p=S)=>{const n=new T.Group();n.position.set(x,y,z);p.add(n);return n;};
function add(geom,mat,x,y,z,parent=S,cast=true){
 const n=new T.Mesh(geom,mat);n.position.set(x,y,z);n.castShadow=cast;n.receiveShadow=true;parent.add(n);return n;
}
function softbox(w,h,d,r=.003){
 const g=new T.BoxGeometry(w,h,d,4,4,4),p=g.attributes.position,n=g.attributes.normal,e=[w/2,h/2,d/2],a=Math.min(r,...e.map(x=>x*.97)),inside=e.map(x=>x-a);
 for(let i=0;i<p.count;i++){
  const q=[p.getX(i),p.getY(i),p.getZ(i)],b=q.map((x,j)=>Math.max(-inside[j],Math.min(inside[j],x))),u=v(...q).sub(v(...b)).normalize();
  p.setXYZ(i,b[0]+a*u.x,b[1]+a*u.y,b[2]+a*u.z);n.setXYZ(i,u.x,u.y,u.z);
 }return g;
}
const bx=(w,h,d,mat,x,y,z,p=S,r=.008,cast=true)=>add(r?softbox(w,h,d,r):new T.BoxGeometry(w,h,d),mat,x,y,z,p,cast);
const cy=(rt,rb,h,m,x,y,z,p=S,n=32)=>add(new T.CylinderGeometry(rt,rb,h,n),m,x,y,z,p);
const ell=(dims,m,x,y,z,p=S,seg=24)=>{const o=add(new T.SphereGeometry(1,seg,15),m,x,y,z,p);o.scale.set(...dims);return o;};
const segment=(a,b,r,m,p=S)=>{const d=v(...b).sub(v(...a));const o=cy(r,r,d.length(),m,...v(...a).lerp(v(...b),.5).toArray(),p,8);o.quaternion.setFromUnitVectors(v(0,1,0),d.normalize());return o;};
const mats={
  oak:M('#fff',.66,{map:oak}),edge:M('#f0dfcc',.72,{map:oldOak}),cab:M('#e2e9df',.79,{map:sage}),
  brass:M('#ae8e51',.42,{metalness:.57}),counter:M('#f8f2e1',.70,{map:cream}),
  tile:M('#e9dcd2',.63,{map:chalk}),mortar:M('#ada396'),woodwork:M('#dfd0ac',.64,{map:cream}),
  red:M('#d18855'),stone:M('#9e9586',.79,{map:cream}),white:M('#ead8ad',.40)
};
const solids=[];
function keep(o,name){
 o.geometry.computeBoundingBox();const b=o.geometry.boundingBox;solids.push({node:o,min:b.min.toArray(),max:b.max.toArray(),name});return o;
}
const ground=M('#c5b8aa',.86,{map:scaleTex(chalk,8,7)});
const groundMesh=bx(14,.16,15,ground,0,-.082,0,S,0,false);
for(let x=-7;x<=7;x++)for(let z=-7;z<=7;z++){
 if((x+z)%4!==0)continue;bx(.39,.00022,.39,M((x+z)%3?'#a99f8f':'#b4a496',.94),x*.42,-.001,z*.42,S,0,false);
}
const wallz=-1.86;
const backWall=bx(9.5,3.9,.064,mats.mortar,0,1.9,wallz-.052,S,.005,false);
for(let j=0;j<7;j++)for(let i=0;i<22;i++){
 const x=(i-10)*.398+(j%2)*.199,y=.89+j*.153,wind=x<-0.95&&x>-2.76&&y>1.12&&y<2.45;
 if(wind)continue;
 bx(.393,.147,.016,mats.tile,x,y,wallz,S,.004);
}
const plaster=M('#d1c1a6',.96,{map:scaleTex(cream,4,3)});
bx(9.4,1.06,.11,plaster,-.04,2.48,wallz+.02,S,.01);
bx(.10,2.90,4.8,plaster,3.39,1.42,.42);
const kitchenZ=-1.48;
bx(6.50,.805,.58,mats.cab,.30,.401,kitchenZ);
const counter=bx(6.62,.055,.65,mats.counter,.30,.850,kitchenZ,S,.016);
bx(6.59,.041,.066,mats.woodwork,.30,.826,kitchenZ+.323);
for(let i=-7;i<8;i++){
 const x=i*.43+.15;
 bx(.418,.642,.033,mats.cab,x,.420,kitchenZ+.294,S,.007);
 bx(.350,.512,.022,M(i%3?'#647772':'#71817a',.83,{map:sage}),x,.445,kitchenZ+.316,S,.004);
 bx(.087,.016,.019,mats.brass,x,.673,kitchenZ+.350,S,.007);
}
const wpos=v(-1.79,1.83,wallz+.115);
bx(1.71,1.19,.020,new T.MeshBasicMaterial({color:'#afe0f2'}),...wpos.toArray(),S,0,false);
for(const x of [-.855,0,.855])bx(.057,1.27,.060,mats.woodwork,wpos.x+x,wpos.y,wpos.z+.030);
for(const y of [-.61,.0,.61])bx(1.75,.052,.061,mats.woodwork,wpos.x,wpos.y+y,wpos.z+.030);
bx(1.89,.046,.215,mats.woodwork,wpos.x,wpos.y-.632,wpos.z+.015);
const shelfY=1.55,shelfZ=-1.67;
bx(2.05,.038,.225,mats.edge,1.57,shelfY,shelfZ);
for(let i=0;i<3;i++){
 const x=.98+i*.182,y=shelfY+.109, jar=cy(.064,.069,.181,i%2?mats.white:M('#d1aa75',.36),x,y,shelfZ);
 cy(.071,.071,.033,mats.edge,x,y+.100,shelfZ);
}
const ceramic=(x,y,z,tint,p=S,scale=1)=>{
 const o=g(x,y,z,p);o.scale.setScalar(scale);
 const d=[[.028,0],[.046,.005],[.058,.022],[.055,.073],[.048,.104],[.044,.108],[.043,.098],[.046,.075],[.050,.020],[.027,.007]];
 add(new T.LatheGeometry(d.map(([r,h])=>new T.Vector2(r,h)),36),M(tint,.31),0,0,0,o);
 return o;
};
function plant(x,y,z,sc=1){
 const pot=ceramic(x,y,z,'#b77656',S,sc);
 ell([.041,.009,.041],M('#372919'),0,.092,0,pot);
 const colors=['#537b43','#698b4b','#3b6745','#9da16b'];
 for(let i=0;i<12;i++){
  const a=i*2.41,r=.061+rand()*.115,h=.16+rand()*.24,d=[Math.cos(a)*r,h,Math.sin(a)*r],tip=v(...d);
  segment([0,.093,0],d,.0024,M('#76935a'),pot);
  const blade=ell([.023,.0067,.076],M(colors[i%4],.86),d[0],d[1],d[2],pot);
  blade.quaternion.setFromUnitVectors(v(0,0,1),tip.clone().sub(v(0,.22,0)).normalize());
 }
}
plant(-1.26,1.22,wallz+.24,.9);plant(2.71,.876,kitchenZ+.19,1.5);
const board=bx(.430,.029,.314,mats.edge,1.77,.898,kitchenZ+.155,S,.009);
board.rotation.x=-.22;board.rotation.y=-.07;board.rotateX(.86);
const windows={center:wpos,left:wpos.x-.855,right:wpos.x+.855,bottom:wpos.y-.60,top:wpos.y+.60};
return {windows,solids,ground:groundMesh,staticBounce:[backWall,counter],tool:{add,g,bx,ell,cy,M,rand,canvas,segment},mats,ceramic};
}
