import fs from 'node:fs';
const dir='characters/humans/Reza-V8/',b=fs.readFileSync(dir+'Reza-V8-R3Raw.glb'),len=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+len)),bin=b.subarray(28+len);
function compact(arr,keep){let map=new Map();return {arr:arr.filter((_,i)=>{if(!keep.has(i))return false;map.set(i,map.size);return true;}),map};}
const nodes=new Set();function visit(i){if(nodes.has(i))return;nodes.add(i);for(const j of g.nodes[i].children??[])visit(j);}
for(const s of g.scenes)for(const n of s.nodes)visit(n);
for(const s of g.skins)for(const n of s.joints)if(!nodes.has(n))throw Error('unreachable bone '+n);
const nn=compact(g.nodes,nodes);g.nodes=nn.arr;
for(const n of g.nodes){if(n.children)n.children=n.children.map(i=>nn.map.get(i));if(n.name==='Bento')n.name='Reza';}
for(const s of g.scenes)s.nodes=s.nodes.map(i=>nn.map.get(i));
for(const skin of g.skins){skin.joints=skin.joints.map(i=>nn.map.get(i));if(skin.skeleton!==undefined)skin.skeleton=nn.map.get(skin.skeleton);skin.name='Reza native 47-bone rig';}
const mm=compact(g.meshes,new Set(g.nodes.filter(n=>n.mesh!==undefined).map(n=>n.mesh)));g.meshes=mm.arr;for(const n of g.nodes)if(n.mesh!==undefined)n.mesh=mm.map.get(n.mesh);
const prims=g.meshes.flatMap(m=>m.primitives),ma=compact(g.materials,new Set(prims.map(p=>p.material)));g.materials=ma.arr;for(const p of prims)p.material=ma.map.get(p.material);
const infos=g.materials.flatMap(m=>[m.pbrMetallicRoughness?.baseColorTexture,m.pbrMetallicRoughness?.metallicRoughnessTexture,m.normalTexture,m.occlusionTexture,m.emissiveTexture].filter(Boolean));const tx=compact(g.textures,new Set(infos.map(x=>x.index)));g.textures=tx.arr;for(const info of infos)info.index=tx.map.get(info.index);
const im=compact(g.images,new Set(g.textures.map(x=>x.source)));g.images=im.arr;for(const t of g.textures)t.source=im.map.get(t.source);
const access=new Set();for(const p of prims){access.add(p.indices);for(const i of Object.values(p.attributes))access.add(i);for(const t of p.targets??[])for(const i of Object.values(t))access.add(i);}for(const s of g.skins)access.add(s.inverseBindMatrices);
const aa=compact(g.accessors,access);g.accessors=aa.arr;for(const p of prims){p.indices=aa.map.get(p.indices);for(const k of Object.keys(p.attributes))p.attributes[k]=aa.map.get(p.attributes[k]);for(const t of p.targets??[])for(const k of Object.keys(t))t[k]=aa.map.get(t[k]);}for(const s of g.skins)s.inverseBindMatrices=aa.map.get(s.inverseBindMatrices);
const views=new Set([...g.accessors.map(x=>x.bufferView).filter(x=>x!==undefined),...g.images.map(x=>x.bufferView)]);const vv=compact(g.bufferViews,views);g.bufferViews=vv.arr;for(const a of g.accessors)if(a.bufferView!==undefined)a.bufferView=vv.map.get(a.bufferView);for(const i of g.images)i.bufferView=vv.map.get(i.bufferView);
let chunks=[],n=0;for(const v of g.bufferViews){let bytes=bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength),pad=(4-n%4)%4;if(pad){chunks.push(Buffer.alloc(pad));n+=pad;}v.byteOffset=n;chunks.push(bytes);n+=bytes.length;}const pad=(4-n%4)%4;chunks.push(Buffer.alloc(pad));const body=Buffer.concat(chunks);g.buffers[0].byteLength=body.length;
let js=Buffer.from(JSON.stringify(g));js=Buffer.concat([js,Buffer.alloc((4-js.length%4)%4,32)]);let header=Buffer.alloc(12),h1=Buffer.alloc(8),h2=Buffer.alloc(8);header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+js.length+body.length,8);h1.writeUInt32LE(js.length);h1.writeUInt32LE(0x4e4f534a,4);h2.writeUInt32LE(body.length);h2.writeUInt32LE(0x004e4942,4);let out=Buffer.concat([header,h1,js,h2,body]);fs.writeFileSync(dir+'Reza-V8-R3Candidate.glb',out,{flag:'wx'});let count={nodes:g.nodes.length,meshes:g.meshes.length,primitives:prims.length,bones:g.skins[0].joints.length,materials:g.materials.length,images:g.images.length,textures:g.textures.length,verts:prims.reduce((a,p)=>a+g.accessors[p.attributes.POSITION].count,0),tris:prims.reduce((a,p)=>a+g.accessors[p.indices].count/3,0),bytes:out.length,sourceBytes:b.length,unusedNodesRemoved:nodes.size!==56};console.log(count);fs.writeFileSync(dir+'r3candidate-receipt.json',JSON.stringify(count,null,2));



























