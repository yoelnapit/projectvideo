import * as T from './lib/three.module.js';
import {V,Q,S,layout,fullFrames,firstChip,gravity} from './action-v5.mjs';
import {prepared,mouthPoint} from './wrapper-v5.mjs';
const pi=Math.PI;
const rand=(seed)=>{let v=seed;return ()=>((v=(Math.imul(v,1664525)+1013904223)>>>0)/4294967296);};
function chipsShape(i){
 const r=rand(i*71+119),n=19, verts=[],I=[],color=[],radius=(i<2?.020:.015)+r()*.009,shape=(x,z)=>.0046*(x*x*.83-z*z*.84);
 for(let side=0;side<2;side++){
  verts.push(0,side?.001:-.001,0);color.push(.95,.73,.42);
  for(let j=0;j<n;j++){
   const a=2*pi*j/n,rr=.91+.06*Math.cos(a*3+i)+.028*Math.sin(a*7+i);
   const x=Math.cos(a)*rr,z=Math.sin(a)*rr,y=shape(x,z)+.0015*Math.sin(a*5+i)+(side?.0009:-.0009);
   verts.push(x*radius,y,z*radius*.82);color.push(.92+.060*r(),.68+.15*r(),.35+.13*r());
   const c=side*(n+1),a0=c+1+j,b0=c+1+(j+1)%n;
   if(side)I.push(c,b0,a0);else I.push(c,a0,b0);
   if(side)I.push(a0,b0,b0-n-1,a0,b0-n-1,a0-n-1);
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('color',new T.Float32BufferAttribute(color,3));
 g.setIndex(I);g.computeVertexDistances?.();g.computeVertexNormals();g.computeBoundingSphere();return {geo:g,radius,verts};
}
export function spill(sc,table,{n=15}={}){
 const r=rand(4719),m=new T.MeshStandardMaterial({color:'#ffc66e',vertexColors:true,roughness:.81,metalness:0,side:T.DoubleSide});
 const support=(o,q)=>{
  let v=0;const a=V();for(let i=0;i<o.verts.length;i+=3){a.fromArray(o.verts,i).applyQuaternion(q);v=Math.max(v,-a.y);}return v;
 };
 const between=(x,l,u)=>x>l&&x<u,dt=1/240, Y=table.Y, limits=table.rect, strikes=[];
 const cs=[];
 for(let i=0;i<n;i++){
  const shape=chipsShape(i),mesh=new T.Mesh(shape.geo,m);mesh.castShadow=true;mesh.receiveShadow=true;mesh.visible=false;sc.add(mesh);
  const z0=i<2?(i===0?0:2.65):3.5+(i-2)*1.03+r()*.39;
  const ff=firstChip+z0,kf=Math.ceil(ff*8),d=prepared(layout(kf/8));
  const u=i===0?.44:i===1?.55:.26+.52*r();
  const lip=mouthPoint(d,u,false),back=mouthPoint(d,u,true);
  const from=lip.clone().lerp(back,.23).addScaledVector(d.d,.028);
  const p=lip.clone().addScaledVector(d.d,-(.0048+i*.00022)).add(V(.002*(i%3-1),.0009,.0049));
  const v=V(-.12+.24*r(),-.08-.14*r(),.065+.135*r());
  if(i===0)v.set(-.115,-.085,.25);
  if(i===1)v.set(.141,-.097,.32);
  const q=Q().setFromEuler(new T.Euler(r()*1.7,r()*6.28,r()*1.4)),axis=V(r()-.5,r()-.5,r()-.5).normalize();
  let w=1.45+r()*4.42,tableHit=false,floorHit=false,nBounce=0;
  const points=[];
  for(let k=kf;k<=fullFrames*8+1;k++){
   points.push({p:p.clone(),q:q.clone()});
   if(k%8===0&&Math.abs(v.y)<.00001&&Math.abs(v.x)+Math.abs(v.z)<.0002&&w<.00005){
    // Rest pose persists identically without subsequent integration noise.
    while(points.length<=fullFrames*8-kf+1)points.push(points.at(-1));
    break;
   }
   const old=p.clone(),sup0=support(shape,q);
   v.y-=gravity*dt; p.addScaledVector(v,dt);q.premultiply(Q().setFromAxisAngle(axis,w*dt)).normalize();
   const rock=support(shape,q), top=between(p.x,limits.xmin-.005,limits.xmax+.005)&&between(p.z,limits.zmin,limits.zmax),
    fellBelow=old.y<Y+sup0-.004;
   const plane=top&&!fellBelow?Y:0, crossed=p.y-rock<plane;
   if(crossed){
    p.y=plane+rock+.00016;
    if(Math.abs(v.y)>.16&&((plane&&!tableHit)||(!plane&&!floorHit))) {
     strikes.push({frame:(k+1)/8,target:plane?'wood':'floor',i,speed:Math.abs(v.y),position:p.toArray()});
     if(plane)tableHit=true;else floorHit=true;
    }
    nBounce++;
    if(v.y<-.29){v.y=-v.y*(plane?.28:.24);v.x*=.79;v.z*=.81;w*=.66;}
    else {
     v.y=0;v.x*=.922;v.z*=.920;w*=.78;
     const upside=V(0,1,0).applyQuaternion(q).y>0?1:-1;
     const norm=V(0,upside,0).applyQuaternion(q);
     q.premultiply(Q().identity().slerp(Q().setFromUnitVectors(norm,V(0,1,0)),.27));
     p.y=plane+support(shape,q)+.00016;
     if(Math.abs(v.x)<.00011)v.x=0;if(Math.abs(v.z)<.00011)v.z=0;if(w<.00007)w=0;
    }
   }
  }
  cs.push({i,kf,mesh,shape,points,u,from,lip,lead:i<2?4.25:0});
 }
 function sample(f){
  for(const {kf,mesh,points,i,u,from,lead} of cs){
   const step=f*8-kf,k=Math.min(points.length-1,Math.max(0,Math.floor(step))),pre=f-kf/8;
   mesh.visible=step>=0||lead>0&&pre>=-lead;
   if(!mesh.visible)continue;
   if(step<0){
    const d=prepared(layout(f)),seal=mouthPoint(d,u,false),back=mouthPoint(d,u,true);
    const organ=seal.clone().lerp(back,.30).addScaledVector(d.d,.028);
    const lip=seal.clone().addScaledVector(d.d,-.0048-i*.00022).add(V(.002*(i%3-1),.0009,.0049));
    const v=S(pre,-lead,0);
    mesh.position.copy(organ).lerp(lip,v).addScaledVector(d.N,-.019*Math.sin(v*Math.PI));
    mesh.quaternion.copy(points[0].q).multiply(Q().setFromAxisAngle(V(0,0,1),.25*(1-v)));
    mesh.updateMatrixWorld();continue;
   }
   const a=points[k],b=points[Math.min(k+1,points.length-1)],t=step-Math.floor(step);
   mesh.position.copy(a.p).lerp(b.p,t);mesh.quaternion.copy(a.q).slerp(b.q,t);mesh.updateMatrixWorld();
  }
 }
 const check=(f)=>{
  let minimum=Infinity,stepClear=Infinity;
  for(const {mesh,shape} of cs)if(mesh.visible){
   const y=mesh.position.y-support(shape,mesh.quaternion);
   minimum=Math.min(minimum,y);
   const inside=between(mesh.position.x,limits.xmin+.008,limits.xmax-.008)&&between(mesh.position.z,limits.zmin+.008,limits.zmax-.008);
   if(inside&&mesh.position.y>Y-.01)stepClear=Math.min(stepClear,y-Y);
  }
  return {floor:Number.isFinite(minimum)?minimum:null,table:Number.isFinite(stepClear)?stepClear:null};
 };
 return {sample,check,strikes,cs};
}
