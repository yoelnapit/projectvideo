import * as T from './lib/three.module.js';
class RoundedBoxGeometry extends T.BoxGeometry{
 constructor(x,y,z,segments=2,r=.01){
  super(x,y,z,4,4,4);
  const P=this.attributes.position,N=this.attributes.normal,p=new T.Vector3(),inner=new T.Vector3(x/2-r,y/2-r,z/2-r),q=new T.Vector3(),temp=new T.Vector3();
  for(let i=0;i<P.count;i++){
   temp.fromBufferAttribute(P,i);p.copy(temp).clamp(q.copy(inner).negate(),inner);
   temp.sub(p).normalize();p.addScaledVector(temp,r);
   P.setXYZ(i,p.x,p.y,p.z);N.setXYZ(i,temp.x,temp.y,temp.z);
  }
 }
}
import {paintedVista} from './ghibli-env.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
function random(seed){let k=seed;return ()=>{k=(Math.imul(k,1664525)+1013904223)>>>0;return k/4294967296;};}
function texture(w,h,draw){
 const can=document.createElement('canvas');can.width=w;can.height=h;draw(can.getContext('2d'),w,h);
 const t=new T.CanvasTexture(can);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
export function room(sc){
 const solids=[],details=[];
 const mt=(c,r=.67,m=0,a={})=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,...a});
 const wood=texture(768,512,(a,w,h)=>{
  const r=random(840);a.fillStyle='#ae7850';a.fillRect(0,0,w,h);
  for(let q=0;q<290;q++){
   const y=r()*h,x=r()*w,ap=(r()-.43)*.20;
   a.strokeStyle=ap<0?'rgba(44,27,15,'+(-ap)+')':'rgba(255,218,156,'+ap+')';
   a.lineWidth=.5+r()*2.7;a.beginPath();a.moveTo(x-280,y);a.bezierCurveTo(x-70,y+6*Math.sin(y),x+140,y-5,x+390,y+3*r());a.stroke();
  }
  for(const y of [91,209,353,436]){a.strokeStyle='#8e6040';a.lineWidth=1.6;a.beginPath();a.moveTo(0,y);a.lineTo(w,y+.8);a.stroke();}
 });
 const grain=mt('#edc7a0',.72,0,{map:wood});
 const floorMap=texture(640,640,(a,w,h)=>{
  const r=random(24);a.fillStyle='#8c8c86';a.fillRect(0,0,w,h);
  for(let y=0;y<4;y++)for(let x=0;x<4;x++){
   const l=147+Math.floor(r()*21);a.fillStyle='rgb('+l+','+(l-6)+','+(l-19)+')';a.fillRect(x*160+2,y*160+2,156,156);
  }
  for(let i=0;i<15000;i++){const l=r()<.52?255:0;a.fillStyle='rgba('+l+','+l+','+l+','+(r()*.065)+')';a.fillRect(r()*w,r()*h,r()*2.3,r()*2.1);}
 });
 floorMap.wrapS=floorMap.wrapT=T.RepeatWrapping;floorMap.repeat.set(2.1,2.1);
 const tile=mt('#f3ece2',.72,0,{map:floorMap});
 const plaster=mt('#d8c9ae'), teal=mt('#54766c',.6), tealDark=mt('#334f48'), tealLight=mt('#729084'), grout=mt('#9eaa91');
 const cream=mt('#e9dfbb',.65), ceramic=mt('#c3c293',.63), black=mt('#2e3027',.56), steel=mt('#b99663',.38,.68);
 function mesh(g,m,x,y,z,par=sc){
  const n=new T.Mesh(g,m);n.position.set(x,y,z);n.castShadow=true;n.receiveShadow=true;par.add(n);return n;
 }
 function box(m,x,y,z,sx,sy,sz,r=.012,par=sc,block=false){
  const n=mesh(r?new RoundedBoxGeometry(sx,sy,sz,2,Math.min(r,sx*.24,sy*.24,sz*.24)):new T.BoxGeometry(sx,sy,sz),m,x,y,z,par);
  if(block)solids.push({node:n,min:[-sx/2,-sy/2,-sz/2],max:[sx/2,sy/2,sz/2],size:[sx,sy,sz]});return n;
 }
 const floor=box(tile,0,-.065,.0,7.2,.13,8.2,0,sc,true);
 box(plaster,0,1.46,-1.855,7,2.93,.125,0,sc,true);
 box(plaster,2.40,1.434,-.19,.13,2.86,3.30,0,sc,true);
 box(tealDark,-.28,.38,-1.42,4.27,.74,.74,.011,sc,true);
 box(grain,-.28,.797,-1.413,4.30,.087,.815,.013,sc,true);
 for(let i=0;i<6;i++){
  let x=-2.05+.657*i;
  box(teal,x,.37,-1.033,.618,.675,.033,.009);
  box(tealLight,x,.362,-1.008,.511,.556,.018,.004);
  box(steel,x,.58,-.976,.107,.017,.032,.006);
 }
 box(grout,-.25,1.172,-1.770,4.08,.689,.043,0);
 for(let j=0;j<6;j++)for(let i=0;i<14;i++){
  const x=-2.37+.301*i+(j%2)*.151;const l=[0xd0d2b6,0xddd6b8,0xc7cbb0,0xd9cbb1][(i*7+j*5)%4];
  box(mt(l,.71),x,.886+j*.109,-1.739,.294,.102,.029,.004);
 }
 box(grain,1.08,1.804,-1.56,1.71,.060,.39,.011,sc,true);
 for(const x of [.42,1.71])box(tealDark,x,1.682,-1.566,.033,.19,.324,.006);
 const cy=(m,x,y,z,r0,r1,h)=>mesh(new T.CylinderGeometry(r0,r1,h,28),m,x,y,z);
 for(let i=0;i<3;i++){
  const x=.56+.24*i,col=[cream,mt('#bc785e'),ceramic][i];
  cy(col,x,1.92,-1.63,.073,.079,.156);
  cy(grain,x,2.003,-1.63,.074,.074,.023);
 }
 const vase=cy(mt('#ede3bf',.66),-1.76,.93,-1.38,.084,.10,.168);
 const leaf=mt('#626b37',.78),twig=mt('#695337',.9);
 for(let j=0;j<6;j++){
  const x=-1.76+.04*Math.sin(j*3),z=-1.38+.06*Math.cos(j*2.4),h=.26+j*.037;
  const k=cy(twig,x,.96+h/2,z,.004,.005,h);k.rotation.z=.15*Math.sin(j*2);
  const p=mesh(new T.SphereGeometry(1,12,8),leaf,x+.032*Math.sin(j*3),.99+h,z);p.scale.set(.041,.071,.016);p.rotation.z=j*.95;
 }
 // Broad sash on actual back wall. Outdoor layers start against rather than on the foreground.
 const windowX=-.98,winY=1.997,winZ=-1.668,ww=1.56,wh=.89;
 const sky=box(mt('#c7d4c7',.8,0,{emissive:'#88ab9b',emissiveIntensity:.27}),windowX,winY,winZ,ww+.035,wh+.044,.028,.01);
 const vista=paintedVista({mood:'golden',city:true,width:ww-.06,height:wh-.06,seed:81});
 vista.position.set(windowX,winY-wh*.48,winZ+.034);sc.add(vista);
 for(const x of [windowX-ww/2,windowX,windowX+ww/2])box(cream,x,winY,winZ+.18,.035,wh+.044,.110,.005);
 for(const y of [winY-wh/2,winY+.05,winY+wh/2])box(cream,windowX,y,winZ+.184,ww+.061,.040,.112,.005);
 box(grain,windowX,winY-wh/2-.026,winZ+.182,ww+.13,.048,.258,.009);
 // One main island. TOP actual surface=.869; no extended coplanar wood plane.
 const Y=.869, rect={xmin:-.697,xmax:.697,zmin:.394,zmax:1.132}, table=box(grain,0,Y-.035,(rect.zmin+rect.zmax)/2,rect.xmax*2,.07,rect.zmax-rect.zmin,.014,sc,true);
 box(teal,0,.719,.772,1.29,.196,.65,.017,sc,true);
 for(const x of [-.578,.578])for(const z of [.477,1.048])box(tealDark,x,.350,z,.075,.704,.071,.007,sc,true);
 for(const x of [-.578,.578])box(tealDark,x,.305,.762,.037,.045,.577,.006);
 for(const x of [-.48,-.16,.16,.48]){
  box(tealLight,x,.717,1.099,.315,.151,.025,.008);box(steel,x,.731,1.118,.086,.014,.024,.005);
 }
 // A distinct ceramic saucer stays on the edge of the countertop, outside the spill arc.
 const plateMat=mt('#d5e0d4',.42),plateRim=mt('#e7e8c9',.48);
 mesh(new T.CylinderGeometry(.103,.088,.014,50),plateMat,.491,Y+.009,.601);
 const ring=mesh(new T.TorusGeometry(.094,.007,10,48),plateRim,.491,Y+.017,.601);ring.rotation.x=-Math.PI/2;
 return {floor,solids,table,Y,rect,sky,details,wood,add:mesh};
}
