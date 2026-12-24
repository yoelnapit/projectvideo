import {BufferAttribute,Float32BufferAttribute,Color,MathUtils,Vector3,Ray} from './lib/three.module.js'

// Paint in bind space so highlights and knit borders deform with the garment.
function dye(mesh,id){
 const g=mesh.geometry,p=g.attributes.position
 if(g.attributes.color)return
 g.computeBoundingBox()
 const {min,max}=g.boundingBox
 const data=new Float32Array(p.count*3),c=new Color()
 for(let i=0;i<p.count;i++){
   const h=(p.getY(i)-min.y)/(max.y-min.y||1)
   c.setRGB(.73+.36*h,.72+.33*h,.82+.17*h)
   if(id==='SlateVest'){
     const row=Math.round(16*h)
     if(row===1||row===3)c.setRGB(3.8,2.32,1.49)
   }
   c.toArray(data,i*3)
 }
 g.setAttribute('color',new Float32BufferAttribute(data,3))
 mesh.material.vertexColors=true
}
// Original Blender assets remain untouched. Operate once on the loaded performance copy.
function pieces(g){
 const p=g.attributes.position,idx=g.index.array,ids=Array.from({length:p.count},(_,i)=>i)
 function find(i){while(ids[i]!==i)i=ids[i]=ids[ids[i]];return i}
 for(let j=0;j<idx.length;j+=3)for(let k=1;k<3;k++)ids[find(idx[j+k])]=find(idx[j])
 const spans=new Map()
 for(let i=0;i<p.count;i++){
  const id=find(i),x=p.getX(i),s=spans.get(id)||[Infinity,-Infinity]
  spans.set(id,[Math.min(x,s[0]),Math.max(x,s[1])])
 }
 return {spans,find}
}
function sleeves(g){
 const {spans,find}=pieces(g)
 const keep=new Set([...spans].filter(([,v])=>Math.max(...v.map(Math.abs))>.32).map(([id])=>id))
 if(keep.size!==2)throw Error('Unexpected Sora sleeve topology')
 g.setIndex(Array.from(g.index.array).filter(i=>keep.has(find(i))))
 // Ignore unused vertices in the set penetration test.
 g.userData.surfaceVertices=Uint32Array.from(new Set(g.index.array))
}
const bell=x=>Math.exp(-x*x)
function sculpt(x,y,z){
 const jaw=bell((y-1.245)/.070)
 const front=bell((z-.188)/.101)
 const eye=front*bell((y-1.359)/.048)*bell((Math.abs(x)-.083)/.080)
 const bridge=front*bell(x/.036)*bell((y-1.325)/.062)
 return [x*(1+.108*jaw-.024*eye),y-.017*jaw-.26*(y-1.359)*eye+.003*eye,
         z+.017*bridge+.005*front*jaw]
}
function reshape(g){
 const pos=g.attributes.position
 const targets=g.morphAttributes.position||[]
 if(targets.length&&!g.morphTargetsRelative)throw Error('Expected relative expressions')
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
  if(y<1.12)continue
  const [a,b,c]=sculpt(x,y,z)
  for(const t of targets){
   const [u,v,w]=sculpt(x+t.getX(i),y+t.getY(i),z+t.getZ(i))
   t.setXYZ(i,u-a,v-b,w-c)
  }
  pos.setXYZ(i,a,b,c)
 }
 g.computeVertexNormals()
 g.computeBoundingBox()
 g.computeBoundingSphere()
}
const ink={BootLeather:'#343041',BootTrim:'#543c3d',BootLace:'#aa875c',OatSock:'#53516c',SageJacket:'#e3e9df',SageTrim:'#ced4cf',SlateVest:'#294967',ChinoBrown:'#74473a',
 ChinoCuff:'#a76d4a',WarmAmberIris:'#47665c',OxfordCream:'#fff1cf',WalnutHair:'#33212a'}
export function dressCast(cast,{original=false,wardrobe='office'}={}){
 if(original)return
 for(const {name,actor} of cast){
  if(/^Raka-[0-9]+$/i.test(name)){
   fitRaka(actor,wardrobe)
   continue
  }
  if(/^Hana-[0-9]+$/i.test(name)){
   tailor(actor,false)
   for(const m of actor.meshes)if(/^(MustardKnit|ForestPinafore|RichChestnut)$/.test(m.material.name))dye(m,m.material.name)
  }
  if(!/^Sora-[0-9]+$/i.test(name)||actor.root.userData.costume)continue
  const materials=new Map(actor.meshes.map(m=>[m.material.name,m]))
  if(!['SageJacket','SlateVest','SageTrim','FacePeach','WoodButton'].every(k=>materials.has(k)))continue
  for(const m of actor.meshes){
   const id=m.material.name
   if(id==='WoodButton'){m.visible=false;continue}
   if(id==='SageJacket'||id==='SageTrim')sleeves(m.geometry)
   if(/^(SlateVest|SageJacket|ChinoBrown|WalnutHair)$/.test(id))dye(m,id)
   if(ink[id])m.material.color.set(ink[id])
   if(/^(FacePeach|SoftPeach|EarConcha|Ivory|WarmEspresso|WarmAmberIris|AmberRing|Pupil|Catchlight|LidCrease|WarmBrow|MouthLine|WarmLip|WalnutHair)$/.test(id))reshape(m.geometry)
  }
  tailor(actor,true)
  actor.root.userData.costume='indigo-vest'
 }
}

// Advisory only. Matching family faces and uniforms can be deliberate.
export function designWarnings(profiles){
 const notes=[]
 for(const [i,a] of profiles.entries())for(const b of profiles.slice(0,i)){
  const pair=a.id+' / '+b.id
  if(['jaw','eyes','nose','face'].every(k=>Math.abs(a[k]-b[k])<.055)&&Math.abs(a.age-b.age)<10)
    notes.push(pair+' similar facial proportions')
  if(['outfit','pants','shoes'].every(k=>a[k]===b[k]))notes.push(pair+' shared clothing silhouette')
 }
 return notes
}

// Join the two closed garment panels with a narrow inset band of shared vertices.
// Work in Blender bind space before any gesture or outline is applied.
function neckline(mesh,sora,raka=false){
 const g=mesh.geometry,p=g.attributes.position,{find,spans}=pieces(g)
 const top=raka?1.229:sora?1.156:1.093
 const ids=[...spans.keys()]
 if(ids.length!==(raka?4:2))throw Error('Unexpected shirt panels')
 const panel=find(Array.from({length:p.count},(_,i)=>i).reduce((a,b)=>p.getY(a)>p.getY(b)?a:b))
 const rings=[[],[]],fold=[]
 for(let i=0;i<p.count;i++){
  const collar=find(i)===panel
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)-.006
  const r=Math.hypot(x,z),front=Math.max(0,z/(r||1))
  if(collar){
   fold.push(i)
   const edge=MathUtils.smoothstep(r,sora ? .071:.066,sora ? .125:.117)
   const tip=sora?Math.exp(-(((Math.abs(x)-.048)/.031)**2))*front**4:0
   // Differentiate a rounded blouse facing from the pointed Oxford fold.
   const round=sora?0:front*edge
   p.setXYZ(i,x*(1-.105*edge-.31*round),y-.002-edge*(.006+.016*front+.021*tip)+.007*round,
     .006+z*(1-.052*edge)+.006*tip*edge)
  }
  if(y>top-.055&&r>.036)rings[+collar].push(i)
 }
 const segments=32
 function ring(vertices,level,radius){
  return Array.from({length:segments},(_,j)=>{
   const angle=2*Math.PI*j/segments,x=radius*Math.sin(angle),z=.006+radius*Math.cos(angle)
   let best=Infinity,idx
   for(const i of vertices){
    const d=(p.getX(i)-x)**2+(p.getY(i)-level)**2+(p.getZ(i)-z)**2
    if(d<best){idx=i;best=d}
   }
   return idx
  })
 }
 const a=ring(rings[0],top-.029,.061),b=ring(rings[1],top-.012,.066)
 const indices=Array.from(g.index.array)
 for(let j=0;j<segments;j++){
  const k=(j+1)%segments
  if(a[j]!==a[k])indices.push(a[j],a[k],b[j])
  if(b[j]!==b[k])indices.push(b[j],a[k],b[k])
 }
 g.setIndex(indices)
 mesh.userData.noInkHull=true
 mesh.userData.fold=fold
 g.computeVertexNormals()
 g.computeBoundingBox()
 g.computeBoundingSphere()
}

function tailorArm(mesh,actor,cuff){
 const g=mesh.geometry,{position:p,skinIndex:ids,skinWeight:weights}=g.attributes
 const {find,spans}=pieces(g)
 const bones=mesh.skeleton.bones
 const index=name=>bones.indexOf(actor.bones[name])
 const spine=index('spine')
 for(const side of ['L','R']){
  const sign=side==='R'?1:-1
  const arm=index('arm'+side),elbow=index('elbow'+side),hand=index('hand'+side)
  const shoulder=bones[arm].getWorldPosition(new Vector3())
  const wrist=bones[hand].getWorldPosition(new Vector3())
  mesh.worldToLocal(shoulder);mesh.worldToLocal(wrist)
  const axis=bones[hand].position.clone().normalize()
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),span=spans.get(find(i))
   if(!span||sign*x<0||Math.max(...span.map(Math.abs))<.32)continue
   const h=y-wrist.y
   if(!cuff&&y>shoulder.y-.082){
    let seam=MathUtils.smoothstep(y,shoulder.y-.082,shoulder.y+.047)*
      (1-.83*MathUtils.smoothstep(sign*(x-shoulder.x),-.048,.064))
    seam=Math.max(seam,(1-MathUtils.smoothstep(Math.abs(x),.12,.20))*MathUtils.smoothstep(y,shoulder.y-.045,shoulder.y+.004))
    ids.setXYZW(i,arm,spine,0,0)
    weights.setXYZW(i,1-seam,seam,0,0)
    p.setX(i,x-sign*.009*seam)
   }else if(h<.123){
    // Tilt the opening across the forearm instead of slicing it horizontally.
    const u=1-MathUtils.smoothstep(h,.037,.123)
    const dx=x-wrist.x-h*axis.x/axis.y
    const taper=cuff ? .67+.095*MathUtils.smoothstep(h,0,.046):1-.24*MathUtils.smoothstep(.112-h,0,.075)
    const dz=z-wrist.z-h*axis.z/axis.y
    const dy=u*(dx*axis.x+dz*axis.z)*taper
    // Fold the cap faces inward with a short straight rib between the two rims.
    const inset=cuff?MathUtils.clamp(.022+1.65*(h-.019),.006,.044)-h:0
    p.setXYZ(i,x+dx*((1-.17*u)*taper-1)+inset*axis.x/axis.y,y+dy+inset,z+dz*(taper-1)+inset*axis.z/axis.y)
    const handWeight=.38*(1-MathUtils.smoothstep(h,-.012,.045))
    ids.setXYZW(i,elbow,hand,0,0)
    weights.setXYZW(i,1-handWeight,handWeight,0,0)
   }
  }
 }
 g.computeVertexNormals()
 g.computeBoundingBox()
 g.computeBoundingSphere()
}

function tailor(actor,sora){
 if(actor.root.userData.tailored)return
 sculptEars(actor,sora)
 const byName=new Map(actor.meshes.map(m=>[m.material.name,m]))
 const [shirt,sleeve,trim]=(sora?['OxfordCream','SageJacket','SageTrim']:['WarmCream','MustardKnit','MustardRib']).map(k=>byName.get(k))
 if(!shirt||!sleeve||!trim)return
 if(sora){
  const g=byName.get('SlateVest').geometry,p=g.attributes.position
  for(let i=0;i<p.count;i++){
   const ease=1+.09*(1-MathUtils.smoothstep(p.getY(i),.73,.85))
   p.setXYZ(i,p.getX(i)*ease,p.getY(i),p.getZ(i)*ease)
  }
  g.computeVertexNormals()
  g.computeBoundingSphere()
 }
 neckline(shirt,sora)
 tailorArm(sleeve,actor,false)
 tailorArm(trim,actor,true)
 const layers=[sleeve,trim,byName.get('SlateVest')].filter(Boolean)
 fitLayers(shirt,layers)
 actor.root.userData.tailored=true
}

// Fit in bind space, then test deformed triangles relative to the spine.
// The collar is spine weighted. Its spatial index stays valid across poses.
const fittings=new WeakMap()
const bin=v=>Math.floor(v/.012)
function cells(a,b,c,visit){
 const x1=bin(Math.max(a.x,b.x,c.x)),z1=bin(Math.max(a.z,b.z,c.z))
 for(let x=bin(Math.min(a.x,b.x,c.x));x<=x1;x++)
  for(let z=bin(Math.min(a.z,b.z,c.z));z<=z1;z++)visit(x*1024+z)
}
function fitLayers(shirt,layers){
 const {geometry:g}=shirt,fold=new Set(shirt.userData.fold),grid=new Map()
 const vertices=g.attributes.position,point=i=>new Vector3().fromBufferAttribute(vertices,i)
 const samples=[...fold].map(point)
 const bottom=Math.min(...samples.map(p=>p.y))
 for(let j=0;j<g.index.count;j+=3){
  const ids=g.index.array.subarray(j,j+3)
  if(!ids.every(i=>fold.has(i)))continue
  const tri=Array.from(ids,point)
  cells(...tri,key=>{
   if(!grid.has(key))grid.set(key,[])
   grid.get(key).push(tri)
  })
 }
 const panels=[]
 for(const mesh of layers){
  const geom=mesh.geometry,p=geom.attributes.position,idx=geom.index.array
  const near=new Set()
  for(const i of new Set(idx)){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   if(y<bottom-.09||Math.abs(x)>.215)continue
   near.add(i)
   if(y<bottom-.045)continue
   // Roll the garment below the facing. Taper displacement away from the seam.
   let cap=Infinity
   for(const q of samples){
    const d=(x-q.x)**2+(z-q.z)**2
    if(d<.0036)cap=Math.min(cap,q.y-.006+16*d)
   }
   const depth=y-cap
   if(Number.isFinite(cap))p.setY(i,y-.012*Math.log1p(Math.exp(depth/.012)))
  }
  const faces=[]
  for(let j=0;j<idx.length;j+=3){
   const a=idx[j],b=idx[j+1],c=idx[j+2]
   if(near.has(a)||near.has(b)||near.has(c))faces.push([a,b,c])
  }
  geom.computeVertexNormals()
  geom.computeBoundingBox()
  geom.computeBoundingSphere()
  const weights=geom.attributes.skinWeight,bones=geom.attributes.skinIndex
  const fixed=i=>mesh.skeleton.bones[bones.getX(i)]?.name==='spine'&&weights.getX(i)>.99999
  const moving=[],stationary=[]
  for(const face of faces)(face.every(fixed)?stationary:moving).push(face)
  panels.push({mesh,moving,stationary,checked:false})
 }
 const bone=shirt.skeleton.bones.find(b=>b.name==='spine')
 const bind=bone.matrixWorld.clone().invert().multiply(shirt.matrixWorld)
 fittings.set(shirt,{grid,panels,bottom,bone,bind})
}
const ray=new Ray(),hit=new Vector3()
function crosses(a,b,d,e,f){
 ray.origin.copy(a)
 ray.direction.subVectors(b,a)
 const len=ray.direction.lengthSq()
 return len>0&&ray.intersectTriangle(d,e,f,false,hit)&&hit.distanceToSquared(a)<=len
}
function overlap(a,b,c,[d,e,f]){
 return crosses(a,b,d,e,f)||crosses(b,c,d,e,f)||crosses(c,a,d,e,f)||
        crosses(d,e,a,b,c)||crosses(e,f,a,b,c)||crosses(f,d,a,b,c)
}
export function inspectNeckline(actor){
 const fit=fittings.get(actor.meshes.find(m=>fittings.has(m)))
 if(!fit)return []
 const {grid,panels,bottom,bone,bind}=fit
 const inverse=bone.matrixWorld.clone().multiply(bind).invert()
 const issues=[]
 for(const panel of panels){
  const {mesh,stationary,moving}=panel
  const faces=panel.checked?moving:moving.concat(stationary)
  if(!faces.length)continue
  const matrix=inverse.clone().multiply(mesh.matrixWorld)
  const points=new Map()
  function at(i){
   if(!points.has(i))points.set(i,mesh.getVertexPosition(i,new Vector3()).applyMatrix4(matrix))
   return points.get(i)
  }
  let passed=true
  for(const [i,j,k] of faces){
   const a=at(i),b=at(j),c=at(k)
   const high=Math.max(a.y,b.y,c.y)
   if(high<bottom)continue
   let found=false
   cells(a,b,c,key=>{
    if(found)return
    for(const tri of grid.get(key)||[]){
     if(high<Math.min(tri[0].y,tri[1].y,tri[2].y))continue
     if(overlap(a,b,c,tri)){found=true;break}
    }
   })
   if(found){passed=false;issues.push('collar intersects '+mesh.name);break}
  }
  if(passed)panel.checked=true
 }
 return issues
}

// Sculpt pinnae on the head itself. Only the known Blender layouts use
// these bind-space landmarks. Preserve all facial animation and the source GLB.
export function sculptEars(actor,sora,cy=sora?1.322:1.255){
 if(actor.root.userData.earFit)return
 const byName=name=>actor.meshes.find(m=>m.material.name===name)
 const face=byName('FacePeach'),skin=byName('SoftPeach'),inner=byName('EarConcha')
 if(!face||!skin||!inner)return

 const old=skin.geometry,src=old.attributes.position
 // SoftPeach also contains hands, neck and lids. Remove only complete ear islands.
 const {find}=pieces(old),islands=new Set()
 for(let i=0;i<src.count;i++){
  if(Math.abs(src.getX(i))>.17&&Math.abs(src.getY(i)-cy)<.065&&Math.abs(src.getZ(i))<.060)
    islands.add(find(i))
 }
 const keep=Array.from(old.index.array).filter(i=>!islands.has(find(i)))
 old.setIndex(keep)
 old.userData.surfaceVertices=Uint32Array.from(new Set(keep))
 inner.visible=false
 const g=face.geometry
 buildPinnae(g,cy,sora)
 face.userData.noInkHull=true
 actor.root.userData.earFit=true
}

// Replace a small oval of each cheek with connected, rolled auricle contours.
// Each row is [radius, outward distance, warmth]. The return underneath
// the upper rim gives a real profile and leaves the lobe flush at the jaw.
function buildPinnae(g,cy,sora){
 const p=g.attributes.position,idx=g.index.array,n=p.count
 const faces=[],edges=[new Map(),new Map()],points=[]
 const inside=i=>Math.abs(p.getX(i))>.15&&Math.hypot((p.getY(i)-cy)/.060,(p.getZ(i)-.008)/.040)<1
 for(let t=0;t<idx.length;t+=3){
  const a=idx[t],b=idx[t+1],c=idx[t+2]
  if(!inside(a)||!inside(b)||!inside(c)){faces.push(a,b,c);continue}
  const rim=edges[+(p.getX(a)>0)]
  for(const [i,j] of [[a,b],[b,c],[c,a]])if(!rim.delete(j*n+i))rim.set(i*n+j,[i,j])
 }
 const rows=[
  [.81,.001,0],[.70,.004,.06],[.74,.008,.08],[.89,.011,.10],
  [.98,.015,.06],[1,.020,.03],[.97,.024,.02],[.90,.026,.0],
  [.82,.026,.01],[.75,.024,.09],[.70,.021,.25],[.65,.020,.36],
  [.60,.020,.26],[.54,.021,.10],[.46,.022,.09],[.38,.022,.12],
  [.30,.021,.18],[.22,.020,.23],[.14,.020,.23],[.07,.020,.21]
 ]
 for(const [index,rim] of edges.entries()){
  const side=index?1:-1
  const next=new Map(rim.values()),boundary=[]
  let start=next.keys().next().value,i=start
  do{
   if(i===undefined||boundary.length>=rim.size)throw Error('Open face patch')
   boundary.push(i);i=next.get(i)
  }while(i!==start)
  const count=boundary.length
  if(count!==rim.size||count<24)throw Error('Unexpected head topology')
  const angle=i=>Math.atan2((p.getY(i)-cy)/.049,(p.getZ(i)-.008)/.032)
  const step=-side*2*Math.PI/count
  let a=0,b=0
  boundary.forEach((i,j)=>{a+=Math.cos(angle(i)-j*step);b+=Math.sin(angle(i)-j*step)})
  const phase=Math.atan2(b,a)
  let prev=boundary
  const contour=(u,v,d,warm,k)=>{
   const back=MathUtils.smoothstep(-u,-.64,.62)
   const lower=MathUtils.smoothstep(-v,.26,.92)
   const join=MathUtils.smoothstep(k,0,5)
   const front=MathUtils.smoothstep(u,.16,.85)
   const opening=front*bell((v+.20)/.42)
   const fold=bell((u+.30-.44*v*v)/.16)*bell((v-.04)/.55)
   const branch=bell((u+.17-.65*v)/.15)*bell((v-.29)/.27)
   const tragus=bell((u-.46)/.20)*bell((v+.17)/.24)
   const inner=bell((u-.10)/.32)*bell((v+.14)/.32)
   const root=(sora?.199:.194)+.004*v-.005*v*v
   const rise=d*(.63+.57*back-.18*lower)-.005*opening*join
   const relief=.003*fold+.003*branch+.005*tragus-.002*inner
   const merge=Math.max(MathUtils.smoothstep(u,-.12,.53),MathUtils.smoothstep(-v,.34,.85))
   const blend=MathUtils.smoothstep(k,0,10)
   const x=root+MathUtils.lerp(rise,.001+(.013+.006*lower)*MathUtils.smoothstep(k,0,9),merge)+relief
   const z=.006-.006*v+u*(sora?.029:.027)*(1+.18*v)+.004*lower
   const y=cy+v*(sora?.046:.043)-.006*lower*blend
   return {x:side*x,y,z,warm:Math.max(0,warm*(1-.78*lower-.9*opening)+.50*inner-.30*(fold+branch+tragus)+.44*bell((k-11)/.91)*MathUtils.smoothstep(v,-.56,.05)*(1-opening)+.26*bell((u-.10)/.16)*bell((v+.16)/.24))}
  }
  rows.forEach(([r,d,w],k)=>{
   const ring=boundary.map((_,j)=>{
    const t=phase+step*j
    const forward=MathUtils.smoothstep(Math.cos(t),-.32,.36)
    const lobe=MathUtils.smoothstep(-Math.sin(t),.22,.73)
    const attach=Math.max(forward,lobe)
    const radius=k<11?MathUtils.lerp(r,.986-k*.030,attach):r
    const pt=contour(radius*Math.cos(t),radius*Math.sin(t),d,w,k)
    const src=boundary[j]
    const mix=MathUtils.smoothstep(k+1,0,4)
    pt.x=MathUtils.lerp(p.getX(src),pt.x,mix)
    pt.y=MathUtils.lerp(cy+.053*Math.sin(t),pt.y,mix)
    pt.z=MathUtils.lerp(.008+.035*Math.cos(t),pt.z,mix)
    return n+points.push({...pt,src})-1
   })
   for(let j=0;j<count;j++){
    const q=(j+1)%count
    faces.push(prev[j],prev[q],ring[j],ring[j],prev[q],ring[q])
   }
   prev=ring
  })
  const center=n+points.push({...contour(0,0,.020,.20,20),src:start})-1
  for(let j=0;j<count;j++)faces.push(prev[j],prev[(j+1)%count],center)
 }
 const extend=(attr,key)=>{
  const {array,itemSize:w,normalized}=attr,out=new array.constructor((n+points.length)*w)
  out.set(array)
  points.forEach(({x,y,z,warm,src},j)=>{
   const offset=(n+j)*w
   if(key==='position')out.set([x,y,z],offset)
   else if(key==='color')out.set([array[src*w]*(1-.045*warm),array[src*w+1]*(1-.47*warm),array[src*w+2]*(1-.40*warm)],offset)
   else if(key.startsWith('skin'))out.set(array.subarray(src*w,src*w+w),offset)
  })
  return new BufferAttribute(out,w,normalized)
 }
 for(const [key,attr] of Object.entries(g.attributes))g.setAttribute(key,extend(attr,key))
 for(const key of Object.keys(g.morphAttributes))g.morphAttributes[key]=g.morphAttributes[key].map(a=>extend(a,'morph'))
 g.setIndex(faces)
 g.computeVertexNormals()
 g.computeBoundingBox()
 g.computeBoundingSphere()
}

function fitRaka(actor,wardrobe){
 if(actor.root.userData.costume)return
 if(!['office','home'].includes(wardrobe))throw Error('Unsupported Raka wardrobe '+wardrobe)
 const parts=new Map(actor.meshes.map(m=>[m.material.name,m]))
 const shirt=parts.get('CrispWhiteShirt'),coat=parts.get('CharcoalBlazer'),trim=parts.get('BlazerTrim')
 if(!shirt||!coat||!trim)throw Error('Incompatible Raka model')
 sculptEars(actor,true,1.406)
 const home=wardrobe==='home'
 if(home){
  sleeves(coat.geometry)
  for(const id of ['SlateNavyTie','BlazerTrim','DarkButton'])parts.get(id).visible=false
  // The original tucked shirt ends in a pole above the belt under the jacket.
  // Recut its torso rings into a pullover with a ribbed hem overlapping the belt.
  const g=shirt.geometry,p=g.attributes.position
  const rows=new Map([[803,[.716,1]],[854,[.724,1.60]],[870,[.724,1.42]],
    [945,[.839,1.31]],[947,[.839,1.29]],[1050,[1.01,1.23]],[1119,[1.105,1.27]],[1158,[1.151,1.2]]])
  for(let i=0;i<p.count;i++){
   const key=Math.round(p.getY(i)*1000)
   if(Math.abs(p.getX(i))>.20||!rows.has(key))continue
   const [y,width]=rows.get(key)
   p.setXYZ(i,p.getX(i)*width,y,p.getZ(i)*width)
   if(key<=870){
    g.attributes.color.setXYZ(i,.72,.76,.79)
    g.attributes.skinIndex.setXYZW(i,shirt.skeleton.bones.indexOf(actor.bones.hips),0,0,0)
    g.attributes.skinWeight.setXYZW(i,1,0,0,0)
   }
  }
  g.computeVertexNormals()
  for(const id of ['LeatherBelt','BeltBrass'])parts.get(id).visible=false
  shirt.material.color.set('#75b7ab')
  coat.material.color.set('#46867f')
 }else{
  parts.get('SlateNavyTie').material.color.set('#953e3c')
  coat.material.color.set('#354663')
  trim.material.color.set('#293750')
 }
 neckline(shirt,true,true)
 tailorArm(coat,actor,false)
 tailorArm(shirt,actor,true)
 fitLayers(shirt,home?[coat]:[coat,trim])
 actor.root.userData.costume=wardrobe
 actor.root.userData.tailored=true
}
