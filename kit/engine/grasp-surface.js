import * as T from './lib/three.module.js'
import {gripDistance} from './hand-rig.js'
const V=T.Vector3
const cuts=new WeakMap()
// Only replace disconnected single-hand islands. The shared ink hull uses this index too.
function handMask(actor,side){
 const mesh=actor.fingerSurface?.meshes[side]
 if(!mesh?.geometry.index||actor.fingerSurface.articulated)return
 const g=mesh.geometry
 if(!cuts.has(g)){
  const index=g.index,ids=g.attributes.skinIndex
  const bits=mesh.skeleton.bones.map(b=>b===actor.bones.handR?1:b===actor.bones.handL?2:0)
  const groups=new Uint8Array(index.count/3)
  for(let j=0;j<index.count;j+=3){
   const a=bits[ids.getX(index.array[j])],b=bits[ids.getX(index.array[j+1])],c=bits[ids.getX(index.array[j+2])]
   if(a!==b||b!==c)return
   groups[j/3]=a
  }
  const indices=[index]
  cuts.set(g,{groups,indices,mask:0})
 }
 const state=cuts.get(g),bit=side==='R'?1:2
 if(!state.groups.includes(bit))return
 return enabled=>{
  const mask=enabled?state.mask|bit:state.mask&~bit
  if(mask===state.mask)return
  state.mask=mask
  const base=state.indices[0]
  state.indices[mask]??=new T.BufferAttribute(base.array.filter((_,i)=>!(state.groups[Math.floor(i/3)]&mask)),1)
  g.setIndex(state.indices[mask])
 }
}

// The palm and each digit use a tapered loft with a rounded distal cap.
// Profiles are in millimetres in the accessory frame, mirrored for the other hand.
function shapes(kind,phase){
 const cup=kind==='cup',pen=kind==='pen',phone=kind==='phone'
 const edge=phone?16.5:9,r=phone?8:23,reach=phone?18:26
 const paths=[]
 if(cup){
  paths.push([[-38,-34,-53,21,20],[-37,-15,-24,29,19],[-33,-3,-6,36,18],[-27,0,5,33,14],[-22,1,9,27,9]])
  paths.push([[-37,6,-16,11],[-28,22,-14,10],[-15,36,-14,9],[3,42,-13,8.5]])
  for(let j=0;j<4;j++){
   const y=21-j*14
   paths.push([[-31,y,4,8],[-22,y,14,7.9],[-5,y,18.7,7.2],[11,y*.9,15,6.9],[16.5,y*.76,1,6.25],[12+j*.62,y*.72,-9,5.8]])
  }
 }else if(pen){
  paths.push([[63,-38,-48,21,19],[48,-23,-17,30,20],[37,-11,3,34,16],[28,-9,11,29,12]])
  paths.push([[48,-14,-11,11],[33,0,-14,10],[17,12,-11,9],[4,19,-7,8]])
  paths.push([[34,16,4,8.4],[25,29,7,8],[9,34,13,7.4],[-5,29,17,6.8],[-11,22,14,6.3]])
  paths.push([[33,0,10,8],[21,3,16,7.7],[7,7,23,7],[-6,8,23,6.4]])
  for(let j=0;j<2;j++){
   const y=-12-j*13
   paths.push([[33,y,9,7.4],[25,y,20,7],[12,y,19,6.5],[12,y,9,6],[20,y,4,5.6]])
  }
 }else{
  paths.push([[edge+41,-34,-47,21,19],[edge+37,-21,-18,29,20],[edge+27,-7,0,36,19],[edge+19,-3,r*.62,32,15],[edge+14,-1,r,27,10]])
  paths.push([[edge+32,-12,-14,12],[edge+21,8,-r-8,11],[edge+5,19,-r-11,9],[-9,24+phase*3,-r-(phone?10.4:8.4),8.2]])
  for(let j=0;j<4;j++){
   const y=20-j*15,tip=[-2,3.8,.6,-3.4][j]+phase*(j===0?1.8:.4)
   paths.push([[edge+21,y-3,r*.65,8.6],[edge+13,y,r+7,8.2],[edge-3,y+2+(1-j)*1.2,r+11,7.6],[-reach-tip+(j===3?6:0),y+5+(1-j)*2.7,r+6.4,j===3?5.9:6.4]])
  }
 }
 return paths
}
function loft(rows,palm){
 const segments=rows.length*4,N=14,g=new T.BufferGeometry(),faces=[]
 const pos=new T.BufferAttribute(new Float32Array((segments+1)*N*3),3)
 g.setAttribute('position',pos)
 for(let j=0;j<segments;j++)for(let i=0;i<N;i++){
  const a=j*N+i,b=j*N+(i+1)%N
  faces.push(a,b,b+N,a,b+N,a+N)
 }
 g.setIndex(faces)
 const update=path=>{
  const curve=new T.CatmullRomCurve3(path.map(a=>new V(...a)))
  const end=path.at(-1)
  const count=segments-3
  let axis=new V(0,palm?1:0,palm?0:1)
  for(let i=0;i<=segments;i++){
   const t=Math.min(1,i/count),u=t*(path.length-1),j=Math.min(path.length-2,Math.floor(u))
   const p=curve.getPoint(t),dir=curve.getTangent(t)
   axis.addScaledVector(dir,-axis.dot(dir)).normalize()
   const ortho=new V().crossVectors(dir,axis)
   const cap=Math.max(0,i-count)*Math.PI/6
   p.addScaledVector(dir,end[3]*Math.sin(cap)*(palm?.48:1))
   const radius=k=>T.MathUtils.lerp(path[j][k]??path[j][3],path[j+1][k]??path[j+1][3],u-j)*Math.cos(cap)
   const a=radius(3),b=radius(4)
   for(let n=0;n<N;n++){
    const angle=2*Math.PI*n/N,v=p.clone().addScaledVector(axis,a*Math.cos(angle)).addScaledVector(ortho,b*Math.sin(angle))
    pos.setXYZ(i*N+n,v.x*.001,v.y*.001,v.z*.001)
   }
  }
  pos.needsUpdate=true
 }
 update(rows)
 return {g,update}
}
export function graspSurface(actor,q,side,kind){
 const mask=handMask(actor,side)
 if(!mask)return
 const sign=side==='R'?1:-1,profiles=shapes(kind,0)
 const source=actor.fingerSurface.meshes[side],color=source.material.color.clone()
 const tint=source.geometry.attributes.color
 if(tint)color.multiply(new T.Color().fromBufferAttribute(tint,actor.fingerSurface.hands[side][0].i))
 const material=new T.MeshStandardMaterial({name:'Hand skin',color,roughness:.68})
 const anchor=new V(...profiles[0][0]).multiplyScalar(.001);anchor.x*=sign
 const parts=profiles.map((row,i)=>{
  const part=loft(row,i===0)
  const mesh=new T.Mesh(part.g,material)
  mesh.scale.x=sign;mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false
  mesh.userData.grasp=true
  q.add(mesh);(actor.gripMeshes??=[]).push(mesh)
  return {...part,mesh}
 })
 const measure=({g,mesh})=>{
  const bias=mesh.position.clone();bias.x*=sign
  const margin=kind==='cup'?.00066:kind==='pen'?.00035:.0001
  const a=g.attributes.position,p=new V(),normal=new V()
  let low=Infinity,depth=0
  const closest=new V()
  for(let i=0;i<a.count;i++){
   p.fromBufferAttribute(a,i).add(bias)
   let d=gripDistance(p,kind,1)
   depth=Math.min(d,depth)
   for(let m=0;m<3&&d<margin-.00001;m++){
    for(const k of ['x','y','z']){
     const v=p[k];p[k]=v+.00005
     const hi=gripDistance(p,kind,1);p[k]=v-.00005
     normal[k]=hi-gripDistance(p,kind,1);p[k]=v
    }
    p.addScaledVector(normal.normalize(),margin-d)
    d=gripDistance(p,kind,1)
    a.setXYZ(i,p.x-bias.x,p.y-bias.y,p.z-bias.z)
   }
   if(d<low){closest.copy(p);low=d}
  }
  // Sample interiors too. Vertices alone can miss a thin handle crossing a face.
  const idx=g.index.array,tmp=new V()
  for(let i=0;i<idx.length;i+=3){
   p.fromBufferAttribute(a,idx[i]).add(tmp.fromBufferAttribute(a,idx[i+1])).add(tmp.fromBufferAttribute(a,idx[i+2])).multiplyScalar(1/3).add(bias)
   const d=gripDistance(p,kind,1)
   if(d<low){closest.copy(p);low=d}
  }
  g.computeVertexNormals()
  for(const k of ['x','y','z']){
   const v=closest[k];closest[k]=v+.00005
   const hi=gripDistance(closest,kind,1);closest[k]=v-.00005
   normal[k]=hi-gripDistance(closest,kind,1);closest[k]=v
  }
  return {low,depth,normal:normal.normalize()}
 }
 const info=parts.map(measure)
 return {mask,anchor,report(phase,opening=0){
  if(kind==='cup'&&(opening||parts[1].opening||parts[0].mesh.position.lengthSq()>1e-12)){
   parts[1].opening=opening
   for(let i=0;i<parts.length;i++){
    const path=profiles[i].map(([x,y,z,...r],j)=>{
     if(i===0)return [x,y,z,...r]
     const flex=opening*j/(profiles[i].length-1)
     return i===1?[x-6*flex,y+6*flex,z-9*flex,...r]:
      [x+5*flex,y+(3-i)*2.6*flex,z+flex*(j>=4?38:10),...r]
    })
    parts[i].update(path)
    info[i]=measure(parts[i])
   }
  }
  if(kind==='phone'){
   const path=shapes(kind,phase)
   for(let i=1;i<6;i++){parts[i].update(path[i]);info[i]=measure(parts[i])}
  }
  const pads=info.slice(1).map(d=>+(1000*d.low).toFixed(2))
  const opposition=Math.min(...info.slice(2,kind==='pen'?4:6).map(d=>d.normal.dot(info[1].normal)))
  return {kind,side,opposition:+opposition.toFixed(2),gapMM:+(1000*Math.min(...info.map(d=>d.low))).toFixed(2),pads,compressionMM:+(-1000*Math.min(...info.map(d=>d.depth))).toFixed(2),profile:true}
 }}
}
