import fs from 'node:fs'
import {Scene} from '../../../kit/engine/lib/three.module.js'
import {loadActor} from '../../../kit/engine/glb-actor.js'
import {sculptEars} from '../../../kit/engine/cast-design.js'
const path=n=>new URL(n,import.meta.url)
const src=fs.readFileSync(path('../models/Bento-V4.glb'))
const actor=await loadActor(new Scene(),new Response(src))
sculptEars(actor,true)
if(!actor.root.userData.earFit)throw Error('ear fit failed')
const end=20+src.readUInt32LE(12),g=JSON.parse(src.toString('utf8',20,end))
const chunks=[src.subarray(end+8)]
let size=chunks[0].length
function add(attr){
 const bytes=Buffer.from(attr.array.buffer,attr.array.byteOffset,attr.array.byteLength)
 const pad=Buffer.alloc((4-bytes.length%4)%4)
 const bufferView=g.bufferViews.push({buffer:0,byteOffset:size,byteLength:bytes.length})-1
 chunks.push(bytes,pad);size+=bytes.length+pad.length
 const componentType={Float32Array:5126,Uint8Array:5121,Uint16Array:5123,Uint32Array:5125}[attr.array.constructor.name]
 if(!componentType)throw Error(attr.array.constructor.name)
 const info={bufferView,componentType,count:attr.count,type:['','SCALAR','VEC2','VEC3','VEC4'][attr.itemSize],normalized:attr.normalized}
 if(attr.itemSize===3){
  info.min=[Infinity,Infinity,Infinity];info.max=info.min.map(()=>-Infinity)
  attr.array.forEach((v,i)=>{const j=i%3;info.min[j]=Math.min(info.min[j],v);info.max[j]=Math.max(info.max[j],v)})
 }
 return g.accessors.push(info)-1
}
const body=g.meshes.find(m=>m.extras?.targetNames?.includes('Smile'))
for(const p of body.primitives){
 const id=g.materials[p.material].name
 if(!['FacePeach','SoftPeach'].includes(id))continue
 const geo=actor.meshes.find(m=>m.material.name===id).geometry
 p.indices=add(geo.index)
 if(id==='SoftPeach')continue
 if(geo.attributes.position.count<=36514)throw Error('missing ear contour')
 for(const [key,n] of Object.entries({POSITION:'position',NORMAL:'normal',COLOR_0:'color',JOINTS_0:'skinIndex',WEIGHTS_0:'skinWeight'}))p.attributes[key]=add(geo.attributes[n])
 p.targets.forEach((t,i)=>{for(const k of Object.keys(t))t[k]=add(geo.morphAttributes[k.toLowerCase()][i])})
}
body.primitives=body.primitives.filter(p=>g.materials[p.material].name!=='EarConcha')
body.name='Bento V5'
g.buffers[0].byteLength=size
const json=Buffer.from(JSON.stringify(g)),head=Buffer.from(src.subarray(0,20)),bin=Buffer.from(src.subarray(end,end+8))
const padded=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)])
head.writeUInt32LE(28+padded.length+size,8);head.writeUInt32LE(padded.length,12);bin.writeUInt32LE(size,0)
const out=Buffer.concat([head,padded,bin,...chunks])
for(const file of ['../models/Bento-V5.glb','studio/web/Bento-V5.glb'])fs.writeFileSync(path(file),out)
