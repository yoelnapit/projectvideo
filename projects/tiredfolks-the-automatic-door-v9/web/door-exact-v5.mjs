
import * as T from './lib/three.module.js';
import {sweptAabb} from './scene-contract.js';
const P=()=>new T.Vector3(),point=P(),min=P(),max=P(), tri=new T.Triangle();
const inClamped=(p,l,u)=>p>=l&&p<=u;
const candidate=(a,b,c,axis,lo,hi)=>!(a[axis]<lo&&b[axis]<lo&&c[axis]<lo||a[axis]>hi&&b[axis]>hi&&c[axis]>hi);
function rangeGap(x,y,z,lo,hi){
 const a=Math.max(lo[0]-x,x-hi[0]), b=Math.max(lo[1]-y,y-hi[1]), c=Math.max(lo[2]-z,z-hi[2]);
 return Math.hypot(Math.max(0,a),Math.max(0,b),Math.max(0,c))+Math.min(0,Math.max(a,b,c));
}
function snap(actor){
 return actor.meshes.filter(m=>!m.userData.outline&&m.visible).map(m=>{
  const p=m.geometry.attributes.position, id=m.geometry.index;
  const data=new Float32Array(p.count*3),touch=new Set(id?.array??[...Array(p.count)].map((_,i)=>i));let lowest=Infinity;const bounds=new T.Box3();
  for(const i of touch){
   m.getVertexPosition(i,point).applyMatrix4(m.matrixWorld);
   if(!Number.isFinite(point.x+point.y+point.z))throw Error('Malformed posed '+m.name+' vertex '+i);
   point.toArray(data,i*3);bounds.expandByPoint(point);lowest=Math.min(lowest,point.y);
  }
  return {data,indices:id?.array,lowest,bounds,name:m.material.name,ids:Uint32Array.from(touch)};
 });
}
function posePanel(bag,witness){
 const [b,rs]=[bag,witness],lo=b.min,hi=b.max, box=new T.Box3(min.fromArray(lo),max.fromArray(hi));
 const flags=[],p=rs.data;
 let d=Infinity;
 for(const j of rs.ids){const c=j*3;d=Math.min(d,rangeGap(p[c],p[c+1],p[c+2],lo,hi));}
 if(!box.intersectsBox(rs.bounds))return {min:d,faces:0};
 for(let j=0,n=rs.indices?.length??rs.ids.length;j<n;j+=3){
  tri.a.fromArray(p,(rs.indices?.[j]??j)*3);tri.b.fromArray(p,(rs.indices?.[j+1]??j+1)*3);tri.c.fromArray(p,(rs.indices?.[j+2]??j+2)*3);
  if(candidate(tri.a,tri.b,tri.c,'z',lo[2],hi[2])&&candidate(tri.a,tri.b,tri.c,'x',lo[0],hi[0])
    &&candidate(tri.a,tri.b,tri.c,'y',lo[1],hi[1])&&box.intersectsTriangle(tri))flags.push(j/3);
 }
 return {min:d,faces:flags.length,example:flags[0]??null};
}
function sweepPanel(q0,q1,w0,w1){
 if(w0.data.length!==w1.data.length||w0.name!==w1.name)throw Error('Mesh identity changed within half-frame pair');
 let n=0,enter=Infinity,exit=-Infinity;
 const flag=[];
 for(const j of w1.ids){
  const k=j*3,u=w0.data,v=w1.data;
  if(Math.max(u[k+2],v[k+2])<Math.min(q0.min[2],q1.min[2])||
     Math.min(u[k+2],v[k+2])>Math.max(q0.max[2],q1.max[2]))continue;
  if(Math.max(u[k],v[k])<Math.min(q0.min[0],q1.min[0])||
     Math.min(u[k],v[k])>Math.max(q0.max[0],q1.max[0]))continue;
  const p0=[u[k],u[k+1],u[k+2]],p1=[v[k],v[k+1],v[k+2]];
  const x=sweptAabb(q0,q1,{min:p0,max:p0},{min:p1,max:p1});
  if(x?.hit){n++;enter=Math.min(enter,x.enter);exit=Math.max(exit,x.exit);if(!flag.length)flag.push(j,p0,p1);}
 }
 return {n,enter:n?enter:null,exit:n?exit:null,example:n?flag:null};
}
export function glassMeasure({stage,cast,aabb,set}, frames, which, options={}){
 let prior, minDistance=Infinity, sole=Infinity;let tested=0,crossed=0;
 const failures=[];
 for(const f of frames){
  stage(f,false,{fast:true,...options});
  const panels=[aabb(set.doorL),aabb(set.doorR)],target=snap(cast[which].actor);
  for(const mesh of target){
   if(mesh.name==='BootSole')sole=Math.min(sole,mesh.lowest);
   for(const [i,bound] of panels.entries()){
    const d=posePanel(bound,mesh);minDistance=Math.min(minDistance,d.min);
    if(d.faces>0)failures.push({f,i,kind:'triangle at posed sample',material:mesh.name,...d});
   }
  }
  if(prior&&Math.abs(f-prior.f-.5)<1e-9){
   tested++;
   for(const [i,bound] of panels.entries())for(let j=0;j<target.length;j++){
    const r=sweepPanel(prior.panels[i],bound,prior.target[j],target[j]);
    if(r.n){crossed+=r.n;failures.push({f:prior.f,i,kind:'vertex crosses moving panel between samples',material:target[j].name,...r});}
   }
  }
  prior={f,panels,target};
 }
 return {who:cast[which].name,poses:frames.length,betweenPoseWindows:tested,nearPanelMinimumMM:minDistance*1000,soleMinimumMM:sole*1000,crossed,failures};
}
export function sweptNegativeControl(){
 const box=(x,r)=>({min:[x-r,-.01,-.01],max:[x+r,.01,.01]});
 const first=box(0,.006),last=box(.066,.006),mid=box(.033,.006),clear=box(.1,.006);
 return {shouldHit:sweptAabb(first,last,mid,mid),shouldMiss:sweptAabb(first,last,clear,clear)};
}
