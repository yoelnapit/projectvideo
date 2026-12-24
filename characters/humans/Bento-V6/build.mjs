import fs from 'node:fs'
import {Scene} from '../../../kit/engine/lib/three.module.js'
import {loadActor} from '../../../kit/engine/glb-actor.js'
const url=n=>new URL(n,import.meta.url)
const src=fs.readFileSync(url('../models/Bento-V5.glb'))
const actor=await loadActor(new Scene(),new Response(src))
const end=20+src.readUInt32LE(12),g=JSON.parse(src.toString('utf8',20,end))
const {cos,sin,abs,exp,atan2,PI}=Math
const bell=x=>exp(-x*x)
for(const mesh of g.meshes)for(const p of mesh.primitives){
 const id=p.material,m=g.materials[id],geo=actor.meshes.find(o=>o.material.name===m.name).geometry
 const {position:v,color:c}=geo.attributes
 if(id<2)m.pbrMetallicRoughness.baseColorFactor=id?[.049,.066,.088,1]:[.073,.097,.126,1]
 if(id===2)m.pbrMetallicRoughness.baseColorFactor=[.87,.48,.15,1]
 for(let i=0;i<v.count;i++){
  let x=v.getX(i),y=v.getY(i),z=v.getZ(i),a=abs(x)
  if(id===3||id===4||id>=6&&id<=15){
   const eye=bell((a-.077)/.067)*bell((y-1.355)/.052)*Math.min(1,Math.max(0,(z-.09)/.04))
   const cheek=bell((a-.118)/.056)*bell((y-1.292)/.028)*Math.min(1,Math.max(0,(z-.085)/.055))
   if(id===3&&cheek>.001)c.setXYZ(i,c.getX(i),c.getY(i)*(1-.17*cheek),c.getZ(i)*(1-.14*cheek))
   if(id===11){x+=.0015*Math.sign(x);z+=.0007}
   if(id===13)y-=.0035+.002*bell((a-.115)/.025)
   x+=Math.sign(x)*(a-.077)*.103*eye
   y+=(y-1.355)*.22*eye
   if(id===3){x*=1-.04*bell((y-1.226)/.046);z+=.003*cheek}
   if(id===14||id===15){x*=.93;z+=.001}
  }
  if(id===2){x*=1.05;z*=1.067}
  if(id===16){
   const cap=Math.min(1,Math.max(0,(y-1.481)/.046))
   x*=1-.105*cap;z=(z+.029)*(1-.108*cap)-.029
   y-=.016*cap
  }
  if(id<2){
   const angle=atan2(x,z+.035),rib=cos(angle*46)
   const crown=Math.max(0,Math.min(1,(y-1.54)/.19))
   const bulge=.047+.004*rib
   x=x*(1+bulge)-.028*crown*crown
   z=(z+.035)*(1+bulge)-.035-.013*crown
   y+=.016*crown
   const f=.85+.132*rib+.009*sin(997*y)
   c.setXYZ(i,f,f,f)
  }
  if(id===25||id===26){
   const sleeve=a>.201
   const q=sleeve?atan2(z-.025,a-(.44-.54*(y-.69))):atan2(x,z)
   const phase=q*(sleeve?21:46)
   const row=2*PI*y/.014
   const thread=cos(phase+.95*sin(row))*.065+.037*cos(row)+.028*sin(762*x+334*z)
   const rib=id===26?.122*cos(phase):0
   const f=.94+thread+rib
   const stripe=!sleeve&&y>.915&&y<.969
   const edge=abs(y-.942)
   const stitch=stripe&&(edge>.021||abs(edge-.012*abs(sin(q*14)))<.004)
   const tone=stitch?[.71,.64,.43]:stripe?[.087,.226,.202]:[.17,.338,.274]
   c.setXYZ(i,...tone.map(k=>k*f))
   const relief=.00084*cos(phase)
   x+=relief*sin(q)*(sleeve?Math.sign(x):1);z+=relief*cos(q)
  }
  v.setXYZ(i,x,y,z)
 }
 if(id!==16&&id!==3&&id!==4&&id!==25&&id!==26&&id>2&&(id<6||id>15))continue
 if(id!==3&&id!==4&&id!==16&&id!==1&&id!==0)geo.computeVertexNormals();geo.computeBoundingBox()
 for(const [key,attr] of [['POSITION',v],['NORMAL',geo.attributes.normal],['COLOR_0',c]]){
  if(!attr)continue
  const ac=g.accessors[p.attributes[key]],bv=g.bufferViews[ac.bufferView]
  if(bv.byteStride||ac.count!==attr.count)throw Error(m.name)
  Buffer.from(attr.array.buffer,attr.array.byteOffset,attr.array.byteLength).copy(src,end+8+(bv.byteOffset||0)+(ac.byteOffset||0))
  if(key==='POSITION'){ac.min=geo.boundingBox.min.toArray();ac.max=geo.boundingBox.max.toArray()}
 }
}
const buffers=[],used=new Set(),map=new Map()
for(const m of g.meshes)for(const p of m.primitives)for(const obj of [p.attributes,...p.targets??[],p]){
 for(const [k,n] of Object.entries(obj))if(typeof n==='number'&&(obj!==p||k==='indices'))used.add(n)
}
for(const s of g.skins)used.add(s.inverseBindMatrices)
if(g.animations?.length)throw Error('preserve animation accessors')
const remap=new Map([...used].map((n,i)=>[n,i]))
for(const s of g.skins)s.inverseBindMatrices=remap.get(s.inverseBindMatrices)
for(const m of g.meshes)for(const p of m.primitives){
 p.indices=remap.get(p.indices)
 for(const obj of [p.attributes,...p.targets??[]])for(const k of Object.keys(obj))obj[k]=remap.get(obj[k])
}
g.accessors=[...used].map(n=>g.accessors[n])
let size=0
for(const a of g.accessors.flatMap(v=>v.sparse?[v,v.sparse.indices,v.sparse.values]:[v])){
 if(a.bufferView==null)continue
 if(!map.has(a.bufferView)){
  const bv=g.bufferViews[a.bufferView],start=end+8+(bv.byteOffset||0)
  map.set(a.bufferView,{...bv,byteOffset:size})
  const pad=(4-bv.byteLength%4)%4
  buffers.push(src.subarray(start,start+bv.byteLength),Buffer.alloc(pad));size+=bv.byteLength+pad
 }
 a.bufferView=[...map.keys()].indexOf(a.bufferView)
}
g.bufferViews=[...map.values()];g.buffers[0].byteLength=size
const json=Buffer.from(JSON.stringify(g)),head=Buffer.from(src.subarray(0,20)),bin=Buffer.from(src.subarray(end,end+8))
const padded=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)])
head.writeUInt32LE(28+padded.length+size,8);head.writeUInt32LE(padded.length,12);bin.writeUInt32LE(size,0)
const out=Buffer.concat([head,padded,bin,...buffers])
for(const file of ['../models/Bento-V6.glb','studio/web/Bento-V6.glb'])fs.writeFileSync(url(file),out)
