import * as T from './lib/three.module.js';

// Bento's standard 17-node rig has no phalanges. This project-local visual
// glove is a continuous, opposable five-digit surface bound to each original
// wrist. No wardrobe or source GLB is changed.
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Y=V(0,1,0);
const ordered=['thumb','index','middle','ring','little'];
const defs=[
 {name:'thumb', pts:[[.021,.023,.001],[.040,.040,.004],[.046,.061,.007],[.047,.073,.010]],r:[.0125,.0108,.0091,.0078]},
 {name:'index', pts:[[.022,.055,0],[.023,.077,.000],[.023,.092,.000],[.023,.102,.000]],r:[.0100,.0086,.0078,.0069]},
 {name:'middle',pts:[[.002,.058,0],[.001,.082,0],[.001,.099,0],[.001,.108,0]],r:[.0101,.0089,.0077,.0067]},
 {name:'ring',  pts:[[-.017,.055,-.001],[-.019,.077,0],[-.018,.092,0],[-.017,.100,0]],r:[.0094,.0080,.0069,.0060]},
 {name:'little',pts:[[-.030,.048,-.002],[-.034,.066,-.001],[-.036,.079,0],[-.036,.086,0]],r:[.0085,.0068,.0056,.0050]}
];
const C=(x)=>Math.max(0,Math.min(1,x)),L=T.MathUtils.lerp;
const sm=(a,b,k)=>{const h=C(.5+.5*(b-a)/k);return L(b,a,h)-k*h*(1-h);};
const defSeg=defs.flatMap((d,k)=>d.pts.slice(0,-1).map((a,j)=>{
 const b=d.pts[j+1],vx=b[0]-a[0],vy=b[1]-a[1],vz=b[2]-a[2];
 return {k,j,a,b,vx,vy,vz,l:vx*vx+vy*vy+vz*vz,ra:d.r[j],rb:d.r[j+1],idx:k*3+j+1};
}));
const capsule=(x,y,z,s)=>{
 const px=x-s.a[0],py=y-s.a[1],pz=z-s.a[2],t=C((px*s.vx+py*s.vy+pz*s.vz)/s.l);
 return Math.hypot(px-t*s.vx,py-t*s.vy,(pz-t*s.vz)*1.15)-L(s.ra,s.rb,t);
};
function oval(x,y,z,cx,cy,cz,rx,ry,rz){
 x-=cx;y-=cy;z-=cz;
 const q=Math.hypot(x/rx,y/ry,z/rz),w=Math.hypot(x/(rx*rx),y/(ry*ry),z/(rz*rz));
 return w>1e-5?q*(q-1)/w:-Math.min(rx,ry,rz);
}
function sdf(x,y,z){
 let d=oval(x,y,z,-.004,.026,-.001,.0342,.042,.0175);
 d=sm(d,oval(x,y,z,-.003,-.013,-.001,.0245,.025,.0155),.0044);
 d=sm(d,oval(x,y,z,.019,.023,.005,.0171,.024,.0158),.0035);
 d=sm(d,oval(x,y,z,-.020,.018,.004,.0126,.028,.0153),.0032);
 // soft pads and slight webbing. The proximal carpals share a continuous band.
 for(const s of defSeg)d=sm(d,capsule(x,y,z,s),s.j===0?.0046:.00165);
 return d;
}
function build(){
 const pitch=.00265,min=[-.052,-.044,-.026],n=[50,66,25], xyz=[],field=[];
 const id=(x,y,z)=>x+n[0]*(y+n[1]*z);
 for(let z=0;z<n[2];z++)for(let y=0;y<n[1];y++)for(let x=0;x<n[0];x++){
  const p=[min[0]+x*pitch,min[1]+y*pitch,min[2]+z*pitch];xyz.push(p);field.push(sdf(...p));
 }
 const positions=[],out=[],mapping=new Map();
 function point(a,b){
  const k=a<b?a*xyz.length+b:b*xyz.length+a;let ix=mapping.get(k);
  if(ix===undefined){
   ix=positions.length/3;const z=field[a]/(field[a]-field[b]);
   positions.push(...xyz[a].map((x,i)=>L(x,xyz[b][i],z)));mapping.set(k,ix);
  }
  return ix;
 }
 const tetra=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]];
 const edges=[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]];
 const pv=i=>V(positions[i*3],positions[i*3+1],positions[i*3+2]);
 for(let z=0;z<n[2]-1;z++)for(let y=0;y<n[1]-1;y++)for(let x=0;x<n[0]-1;x++){
  const X=id(x,y,z),b=[X,id(x+1,y,z),id(x+1,y+1,z),id(x,y+1,z),id(x,y,z+1),id(x+1,y,z+1),id(x+1,y+1,z+1),id(x,y+1,z+1)];
  const lo=b.some(j=>field[j]<0),hi=b.some(j=>field[j]>=0);if(!lo||!hi)continue;
  for(const g of tetra){
   const p=g.map(j=>b[j]), inside=p.filter(j=>field[j]<0),outside=p.filter(j=>field[j]>=0);
   if(!inside.length||!outside.length)continue;
   const hits=edges.filter(([a,b])=>(field[p[a]]<0)!==(field[p[b]]<0)).map(([a,b])=>point(p[a],p[b]));
   const mc=(a)=>a.reduce((s,k)=>s.add(V(...xyz[k])),V()).multiplyScalar(1/a.length);
   const normal=mc(outside).sub(mc(inside)).normalize();
   const mid=hits.reduce((u,i)=>u.add(pv(i)),V()).multiplyScalar(1/hits.length);
   const e=pv(hits[0]).sub(mid).normalize(),j=normal.clone().cross(e);
   const ps=hits.map(i=>{const d=pv(i).sub(mid);return {i,ang:Math.atan2(d.dot(j),d.dot(e))};}).sort((a,b)=>a.ang-b.ang);
   for(let q=1;q<ps.length-1;q++)out.push(ps[0].i,ps[q].i,ps[q+1].i);
  }
 }
 const sk=[],sw=[],color=[];
 for(let i=0;i<positions.length;i+=3){
  const [x,y,z]=positions.slice(i,i+3);
  const cand=defs.map((d,k)=>{
   const a=d.pts[0],b=d.pts[3],scale=Math.hypot(...b.map((v,j)=>v-a[j]));
   const along=(x-a[0])*(b[0]-a[0])/scale+(y-a[1])*(b[1]-a[1])/scale+(z-a[2])*(b[2]-a[2])/scale;
   const v=Math.min(...defSeg.slice(k*3,k*3+3).map(t=>capsule(x,y,z,t)));
   return {k,along,v};
  }).sort((a,b)=>a.v-b.v);
  const scores=new Map();
  let palmWeight=1;
  for(let u=0;u<2;u++){
   const {k,along:v,v:near}=cand[u];if(near> .009)continue;
   const d=defs[k], a=V(...d.pts[0]),b=V(...d.pts[1]),c=V(...d.pts[2]);
   const first=a.distanceTo(b),second=first+b.distanceTo(c),fade=T.MathUtils.smootherstep(v,-.009,.011)*(1-T.MathUtils.smootherstep(near,.001,.008))*(u===1?.42:1);
   if(fade<.0002)continue;
   const s1=T.MathUtils.smootherstep(v,first-.004,first+.004),s2=T.MathUtils.smootherstep(v,second-.0035,second+.0046);
   const w=[(1-s1),s1*(1-s2),s2].map(d=>d*fade);
   for(let j=0;j<3;j++)scores.set(k*3+j+1,w[j]);
   palmWeight-=fade;
  }
  scores.set(0,Math.max(0,palmWeight));
  const ts=[...scores].sort((a,b)=>b[1]-a[1]).slice(0,4);
  while(ts.length<4)ts.push([0,0]);
  const m=ts.reduce((a,[_i,w])=>a+w,0);
  ts.forEach(([a,b])=>{sk.push(a);sw.push(b/m);});
  const p=T.MathUtils.smoothstep(z,.006,.015),dr=.989-.020*p;
  color.push(dr,.955+.038*p,.945+.043*p);
 }
 const geom=new T.BufferGeometry();
 geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));geom.setIndex(out);
 geom.setAttribute('skinIndex',new T.Uint16BufferAttribute(sk,4));geom.setAttribute('skinWeight',new T.Float32BufferAttribute(sw,4));
 geom.setAttribute('color',new T.Float32BufferAttribute(color,3));geom.computeVertexNormals();geom.computeBoundingBox();
 const N=geom.attributes.normal,P=geom.attributes.position;
 const markers={};
 function sample(name,loc,want,idx){
  const p=V(...loc),w=V(...want).normalize();let best=[Infinity,0];
  for(let i=0;i<P.count;i++){
   if(idx!=null&&sk[i*4]!==idx)continue;
   const h=V().fromBufferAttribute(P,i),d=V().fromBufferAttribute(N,i);
   const e=p.distanceToSquared(h.copy(h))+(.0043*(1-d.dot(w)))**2;
   if(e<best[0])best=[e,i];
  }
  markers[name]={id:best[1],normal:V().fromBufferAttribute(N,best[1]),dominant:sk[best[1]*4]};
 }
 for(let k=0;k<defs.length;k++){
  const d=defs[k],p=d.pts[3],r=d.r[3],n=k*3+3;
  sample(d.name+'Pad',[p[0],p[1]-.002,p[2]+r*.88],[0,.15,1],n);
  sample(d.name+'Tip',[p[0],p[1]+r*.73,p[2]],[0,1,0],n);
  sample(d.name+'Side',[p[0]+r*(k===0?-1:1),p[1]-.004,p[2]+r*.21],[k===0?-1:1,.17,.16],n);
 }
 sample('palmPad',[-.004,.028,.0165],[0,0,1],0);
 sample('indexKnuckle',[.0295,.0765,.004],[1,.06,.2],2*3-1);
 return {geom,markers};
}
let stored;
const R=(x=0,y=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'ZXY'));
export function createHand(B,side,skinMaterial){
 stored??=build();
 const w=B.bones['hand'+side],l=w.position.clone().normalize(),t=V(0,0,1).addScaledVector(l,-l.z).normalize(),i=l.clone().cross(t).multiplyScalar(side==='R'?1:-1);
 const base=new T.Matrix4().makeBasis(t,l,i),rf=base.determinant()<0?-1:1;
 const attach=new T.Group();attach.name='Bento'+side+'/local-five-digit';
 attach.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(t.clone().multiplyScalar(rf),l,i));attach.scale.x=rf;w.add(attach);
 const root=new T.Bone();root.name='Palm';const bones=[root],bindQ=[],chains=[];
 const mat=new T.MeshStandardMaterial({color:skinMaterial.color.clone(),vertexColors:true,roughness:.75,metalness:0});
 const mesh=new T.SkinnedMesh(stored.geom,mat);mesh.name='Bento_'+side+'_continuous_hand';mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;attach.add(mesh);mesh.add(root);
 const nailMat=new T.MeshStandardMaterial({color:skinMaterial.color.clone().lerp(new T.Color('#f9cdba'),.18),roughness:.51,metalness:0});
 for(let k=0;k<defs.length;k++){
  const d=defs[k],bs=[];let parent=root,Q=new T.Quaternion(),last=null;
  for(let a=0;a<3;a++){
   const p=V(...d.pts[a]),dir=V(...d.pts[a+1]).sub(p),os=new T.Quaternion().setFromUnitVectors(Y,dir.clone().normalize());
   const bone=new T.Bone();bone.name=d.name+['_base','_mid','_end'][a];
   bone.position.copy(a?V(0,last,0):p);
   bone.quaternion.copy(Q.clone().invert().multiply(os));bindQ.push(bone.quaternion.clone());Q=os;
   last=dir.length();parent.add(bone);parent=bone;bs.push(bone);bones.push(bone);
   if(a===2){
    const nail=new T.Mesh(new T.SphereGeometry(1,14,10),nailMat);
    nail.name=d.name+'_subtle_nail';nail.position.set(0,last*.54,-d.r[3]*.806);
    nail.scale.set(d.r[3]*.61,last*.48,.00083);bone.add(nail);nail.receiveShadow=true;
   }
  }
  chains.push(bs);
 }
 // Bind in hand-local coordinates. AttachedBindMode compensates for the native wrist.
 attach.updateWorldMatrix(true,true);
 mesh.bind(new T.Skeleton(bones));
 const q0=attach.quaternion.clone();
 const zoneIds={palm:[],thumb:[],index:[],middle:[],ring:[],little:[]};
 const pa=stored.geom.attributes.position, sk=stored.geom.attributes.skinIndex;
 for(let i=0;i<pa.count;i+=9){
  const joint=sk.getX(i);
  if(joint===0&&pa.getY(i)>.014&&pa.getY(i)<.055&&pa.getZ(i)>.005)zoneIds.palm.push(i);
  else if(joint>=1&&(joint%3===0||joint===2)){
   zoneIds[ordered[Math.ceil(joint/3)-1]].push(i);
  }
 }
 const setWorldOrientation=(Q,w=1)=>{
  const parent=attach.parent.getWorldQuaternion(new T.Quaternion());
  const local=parent.invert().multiply(Q);
  attach.quaternion.copy(q0).slerp(local,w);
  attach.updateWorldMatrix(true,true);mesh.updateMatrixWorld(true);
 };
 const resetOrientation=()=>{attach.quaternion.copy(q0);attach.updateWorldMatrix(true,true);mesh.updateMatrixWorld(true);};
 const rest={};
 function pose(a={}){
  for(let k=0;k<chains.length;k++){
   const d=ordered[k],po=a[d]??[.15,.22,.10,0,0];
   for(let j=0;j<3;j++)chains[k][j].quaternion.copy(bindQ[k*3+j]).multiply(R(po[j]||0,j===0?(po[4]||0):0,j===0?(po[3]||0):0));
  }
  // Bind matrices are updated before reading skinned vertex coordinates.
  attach.updateWorldMatrix(true,true);mesh.updateMatrixWorld(true);
 }
 const get=(k)=>{
  const a=stored.markers[k],p=mesh.localToWorld(mesh.getVertexPosition(a.id,V()));
  const normal=a.normal.clone();
  const p0=V().fromBufferAttribute(stored.geom.attributes.position,a.id),p1=p0.clone().addScaledVector(normal,.005);
  // Use the same skin weighting as the actual surface for the normal direction.
  mesh.applyBoneTransform(a.id,p0);mesh.applyBoneTransform(a.id,p1);
  return {p,n:p1.sub(p0).transformDirection(mesh.matrixWorld),id:a.id};
 };
 const sample=[];
 for(let i=0;i<stored.geom.attributes.position.count;i+=27)sample.push(i);
 const surface=()=>sample.map(i=>mesh.localToWorld(mesh.getVertexPosition(i,V())));
 return {mesh,attach,pose,get,surface,bones,rf,setWorldOrientation,resetOrientation,zoneIds,geometryStats:{v:stored.geom.attributes.position.count,f:stored.geom.index.count/3}};
}


