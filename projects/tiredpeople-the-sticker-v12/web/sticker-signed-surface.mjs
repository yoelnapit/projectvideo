import * as T from './lib/three.module.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const cell=.0085;
const discret=x=>Math.floor(x/cell), hash=(x,y,z)=>x+':'+y+':'+z;
const choose=(mesh,i)=>{
 const s=mesh.geometry.attributes.skinIndex;
 return s?Math.floor((s.getX(i)-1)/3):-1;
};

// A local narrow phase over the actual deformed triangles. No capsule proxies.
// Triangle positions are evaluated lazily and cached just for the live pose.
export function polygonSurface(mesh,{filter=()=>true,hand=false,sampleStep=21}={}){
 const P=mesh.geometry.attributes.position,I=mesh.geometry.index;
 const verts=[],data=[],wanted=new Set();
 const fetch=i=>I?I.getX(i):i;
 const count=I?.count??P.count;
 for(let i=0;i<count;i+=3){
  const ids=[fetch(i),fetch(i+1),fetch(i+2)];
  const p=V();ids.forEach(i=>p.add(V().fromBufferAttribute(P,i)));p.multiplyScalar(1/3);
  if(!filter(p,ids))continue;
  const w=hand?ids.map(i=>choose(mesh,i)):[-1,-1,-1];
  const group=w[0]===w[1]||w[0]===w[2]?w[0]:w[1]===w[2]?w[1]:-1;
  data.push({ids,g:group, tri:new T.Triangle(V(),V(),V()),normal:V(),lo:V(),hi:V()});
  ids.forEach(i=>wanted.add(i));
 }
 const iids=[...wanted].sort((a,b)=>a-b),sample=[];
 for(let k=0;k<iids.length;k++){
  const i=iids[k],raw=V().fromBufferAttribute(P,i);
  if(k%sampleStep===0)sample.push({i,raw,g:hand?choose(mesh,i):-1});
 }
 const cache=new Map(),bins=new Map();
 let last=NaN,lo=V(Infinity,Infinity,Infinity),hi=V(-Infinity,-Infinity,-Infinity);
 const at=i=>{let q=cache.get(i);if(!q){q=mesh.localToWorld(mesh.getVertexPosition(i,V()));cache.set(i,q);}return q;};
 const refresh=tag=>{
  if(last===tag)return;last=tag;cache.clear();bins.clear();
  lo.set(Infinity,Infinity,Infinity);hi.set(-Infinity,-Infinity,-Infinity);
  const flip=mesh.matrixWorld.determinant()<0?-1:1;
  for(let k=0;k<data.length;k++){
   const b=data[k];b.tri.set(...b.ids.map(at));b.tri.getNormal(b.normal).multiplyScalar(flip);
   b.lo.copy(b.tri.a).min(b.tri.b).min(b.tri.c);b.hi.copy(b.tri.a).max(b.tri.b).max(b.tri.c);
   lo.min(b.lo);hi.max(b.hi);
   for(let x=discret(b.lo.x);x<=discret(b.hi.x);x++)
   for(let y=discret(b.lo.y);y<=discret(b.hi.y);y++)
   for(let z=discret(b.lo.z);z<=discret(b.hi.z);z++){
    const guid=hash(x,y,z);
    let arr=bins.get(guid);if(!arr){arr=[];bins.set(guid,arr);}arr.push(k);
   }
  }
 };
 const sq=V();
 function nearest(v,max=.009,exclude=-2,only=-3){
  if(v.x<lo.x-max||v.y<lo.y-max||v.z<lo.z-max||v.x>hi.x+max||v.y>hi.y+max||v.z>hi.z+max)return null;
  let D=max*max,r=null,which=-1;const cs=new Set();
  for(let x=discret(v.x-max);x<=discret(v.x+max);x++)
  for(let y=discret(v.y-max);y<=discret(v.y+max);y++)
  for(let z=discret(v.z-max);z<=discret(v.z+max);z++){
   const ids=bins.get(hash(x,y,z));if(ids)for(const i of ids)cs.add(i);
  }
  for(const i of cs){
   const q=data[i];if(exclude!==-2&&(q.g<0||q.g===exclude))continue;if(only!==-3&&q.g!==only)continue;
   q.tri.closestPointToPoint(v,sq);
   const d=v.distanceToSquared(sq);if(d>=D)continue;
   const normal=q.normal;if(normal.lengthSq()<.8)continue;
   D=d;which=q.g;const x=v.clone().sub(sq).dot(normal);r={distance:Math.sqrt(d),signed:x,normal:normal.clone(),where:sq.clone(),group:which};
  }
  return r;
 }
 return {mesh,refresh,nearest,points:()=>sample.map(a=>({...a,p:at(a.i)})),sampleCount:sample.length,triangleCount:data.length};
}

export function inspectPair(source,target,frame,{same=false,keep=()=>true,max=.0065}={}){
 source.refresh(frame);target.refresh(frame);
 let min=Infinity,depth=0,hits=0,worst=null;
 for(const q of source.points()){
  if(same&&(q.g<0||q.raw.y<.059))continue;
  if(!keep(q))continue;
  const nearest=target.nearest(q.p,max,same?q.g:-2);
  if(!nearest)continue;
  if(same&&nearest.group===q.g)continue;
  const d=nearest.signed;
  min=Math.min(min,d);
  if(d<-.0004)hits++;
  if(-d>depth){depth=-d;worst={p:q.p.toArray(),sourceGroup:q.g,targetGroup:nearest.group,normal:nearest.normal.toArray()};}
 }
 return {min:Number.isFinite(min)?min:null,depth,hits,worst};
}

export function liftPaper(positions,mesh,guards,frame,maxPush=.009){
 // Thin paper is deformable; gently lift any free corner off the solid into
 // the local exterior normal. Contact vertices on the underlying surface can
 // settle inside this 0.50mm separation band but are not driven through it.
 for(const g of guards)g.refresh(frame);
 let maxBefore=0,maxMoved=0,signedMin=Infinity;
 const inv=mesh.matrixWorld.clone().invert(),v=V(),m=V();
 for(let i=0;i<positions.count;i++){
  v.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld);const origin=v.clone();
  for(let i=0;i<2;i++){
   for(const g of guards){
    const q=g.nearest(v,.0095);
    if(!q)continue;
    maxBefore=Math.max(maxBefore,-q.signed);
    const d=.00050-q.signed;
    if(d>0&&v.distanceTo(origin)<maxPush)v.addScaledVector(q.normal,Math.min(d,maxPush-v.distanceTo(origin)));
   }
  }
  for(const g of guards){
   const r=g.nearest(v,.0085);
   if(r)signedMin=Math.min(signedMin,r.signed);
  }
  maxMoved=Math.max(maxMoved,v.distanceTo(origin));m.copy(v).applyMatrix4(inv); positions.setXYZ(i,m.x,m.y,m.z);
 }
 positions.needsUpdate=true;
 return {initialOverlap:maxBefore,drape:maxMoved,gap:Number.isFinite(signedMin)?signedMin:null};
}


