import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url)),src=path.join(dir,'../models/Bento-V9.glb'),dst=path.join(dir,'../models/Bento-V10.glb');
if(fs.existsSync(dst))throw Error('V10 model exists; not overwriting');
const original=fs.readFileSync(src),jsonLen=original.readUInt32LE(12),j=JSON.parse(original.subarray(20,20+jsonLen).toString()),binLen=original.readUInt32LE(20+jsonLen),bin=original.subarray(28+jsonLen,28+jsonLen+binLen);
const comp={5121:[1,'readUInt8','writeUInt8'],5123:[2,'readUInt16LE','writeUInt16LE'],5125:[4,'readUInt32LE','writeUInt32LE'],5126:[4,'readFloatLE','writeFloatLE']},lanes={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
const chunks=[bin],report={source:src,output:dst,modified:[],capTrianglesRemoved:0,collarVerticesAdded:0,malformedMorphsRepaired:0};
let offset=bin.length;
function get(i){const a=j.accessors[i],v=j.bufferViews[a.bufferView],n=lanes[a.type],[bytes,read]=comp[a.componentType];return Array.from({length:a.count},(_,k)=>Array.from({length:n},(_,t)=>bin[read]((v.byteOffset||0)+(a.byteOffset||0)+k*(v.byteStride||n*bytes)+t*bytes)));}
function append(rows,type,ct,target,withBounds=false){
 const n=lanes[type],[bytes,,write]=comp[ct],buf=Buffer.alloc(rows.length*n*bytes);for(let i=0;i<rows.length;i++)for(let k=0;k<n;k++)buf[write](rows[i][k],(i*n+k)*bytes);
 const pad=(4-offset%4)%4;if(pad){chunks.push(Buffer.alloc(pad));offset+=pad;}
 const v={buffer:0,byteOffset:offset,byteLength:buf.length};if(target)v.target=target;
 const vi=j.bufferViews.push(v)-1;chunks.push(buf);offset+=buf.length;
 const a={bufferView:vi,byteOffset:0,componentType:ct,count:rows.length,type};
 if(withBounds){a.min=Array(n).fill(Infinity);a.max=Array(n).fill(-Infinity);for(const row of rows)for(let t=0;t<n;t++){a.min[t]=Math.min(a.min[t],row[t]);a.max[t]=Math.max(a.max[t],row[t]);}}
 return j.accessors.push(a)-1;
}
function patchAttr(p,key,rows){const o=j.accessors[p.attributes[key]];p.attributes[key]=append(rows,o.type,o.componentType,34962,key==='POSITION');if(o.normalized)j.accessors[p.attributes[key]].normalized=true;}
function patchIndex(p,idx){p.indices=append(idx.map(x=>[x]),'SCALAR',j.accessors[p.indices].componentType,34963,true);}
const joints=j.skins[0].joints.map(id=>j.nodes[id].name);
function smooth(x,a,b){const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
function weight(P){const J=[],W=[];for(const [x,y] of P){const side=x<0?'L':'R',f=joints.indexOf('foot'+side),sh=joints.indexOf('shin'+side),t=smooth(y,.103,.205);if(f<0||sh<0)throw Error('Missing original rig bones');J.push([f,sh,0,0]);W.push([1-t,t,0,0])}return {J,W};}
function normal(P,idx){const out=P.map(()=>[0,0,0]);for(let i=0;i<idx.length;i+=3){const a=P[idx[i]],b=P[idx[i+1]],c=P[idx[i+2]],ab=b.map((v,k)=>v-a[k]),ac=c.map((v,k)=>v-a[k]),q=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];for(const k of [idx[i],idx[i+1],idx[i+2]])for(let t=0;t<3;t++)out[k][t]+=q[t];}return out.map(v=>{const n=Math.hypot(...v);return n>1e-10?v.map(x=>x/n):[0,1,0]})}
const changed=new Set();
for(const mesh of j.meshes)for(const p of mesh.primitives){const name=j.materials[p.material].name;if(!(/^(Boot|Buckle|Lace)/.test(name)||/denim|OatSock/.test(name)))continue;
 let P=get(p.attributes.POSITION),idx=get(p.indices).flat();const before=P.length;
 if(name==='BootLeather'){
  const attrs=Object.fromEntries(Object.entries(p.attributes).map(([k,a])=>[k,get(a)])),N=attrs.NORMAL,cap=[],keep=[];
  for(let i=0;i<idx.length;i+=3){const tri=idx.slice(i,i+3);if(tri.every(k=>Math.abs(P[k][1]-.214)<.0001&&N[k][1]>.95))cap.push(tri);else keep.push(...tri)}
  if(cap.length!==88)throw Error('Unexpected cap triangle count '+cap.length);
  const duplicate=(i,x,y,z,n)=>{const id=attrs.POSITION.length;for(const [key,a] of Object.entries(attrs))a.push([...a[i]]);attrs.POSITION[id]=[x,y,z];attrs.NORMAL[id]=n;return id;};
  for(const side of [-1,1]){const cx=side*.1102,ids=[...new Set(cap.flat())].filter(i=>Math.sign(P[i][0])===side),center=ids.find(i=>Math.hypot(P[i][0]-cx,P[i][2])<.005),outer=ids.filter(i=>i!==center).sort((a,b)=>Math.atan2(P[a][2],P[a][0]-cx)-Math.atan2(P[b][2],P[b][0]-cx));if(outer.length!==44)throw Error('Bad ring vertex count');
   const inner=[],wall=[],bottom=[];for(const i of outer){const a=Math.atan2(P[i][2],P[i][0]-cx),x=cx+.061*Math.cos(a),z=.063*Math.sin(a),n=[-Math.cos(a),0,-Math.sin(a)];inner.push(duplicate(i,x,.214,z,[0,1,0]));wall.push(duplicate(i,x,.2133,z,n));bottom.push(duplicate(i,x,.189,z,n))}
   for(let i=0;i<outer.length;i++){const q=(i+1)%outer.length;keep.push(outer[i],inner[i],outer[q],outer[q],inner[i],inner[q],wall[i],bottom[i],wall[q],wall[q],bottom[i],bottom[q]);}
  }P=attrs.POSITION;const {J,W}=weight(P);attrs.JOINTS_0=J;attrs.WEIGHTS_0=W;
  for(const [key,rows] of Object.entries(attrs))patchAttr(p,key,rows);patchIndex(p,keep);
  report.capTrianglesRemoved=cap.length;report.collarVerticesAdded=P.length-before;
 }else if(/^(Boot|Buckle|Lace)/.test(name)){
  const {J,W}=weight(P);patchAttr(p,'JOINTS_0',J);patchAttr(p,'WEIGHTS_0',W);
 }else if(name==='OatSock'){
  P=P.map(([x,y,z])=>[Math.sign(x)*.1102+(x-Math.sign(x)*.1102)*1.045,.226+(y-.226)*1.10,z*1.045]);
  patchAttr(p,'POSITION',P);patchAttr(p,'NORMAL',normal(P,idx));const {J,W}=weight(P);patchAttr(p,'JOINTS_0',J);patchAttr(p,'WEIGHTS_0',W);
 }else if(/denim/.test(name)){
  P=P.map(([x,y,z])=>[x,y+.029*(1-smooth(y,.235,.335)),z]);patchAttr(p,'POSITION',P);patchAttr(p,'NORMAL',normal(P,idx));
 }
 if(/denim|OatSock/.test(name)){for(const target of p.targets??[])for(const key of Object.keys(target)){let old=j.accessors[target[key]];if(old.count!==P.length){target[key]=append(P.map(()=>[0,0,0]),'VEC3',5126,34962,key==='POSITION');report.malformedMorphsRepaired++;}}}
 changed.add(name);report.modified.push({material:name,verticesBefore:before,verticesAfter:P.length});
}
if(report.capTrianglesRemoved!==88||report.collarVerticesAdded!==264||report.malformedMorphsRepaired!==8)throw Error('Unexpected repair totals '+JSON.stringify(report));
// V9's beanie UV seam split appended position duplicates but omitted the
// non-rendered COLOR_1 duplicates. Restore their exact source values, with no
// new colors and no change to the hat's geometry/material.
for(const mesh of j.meshes)for(const p of mesh.primitives){
 const col=p.attributes.COLOR_1,n=j.accessors[p.attributes.POSITION].count;
 if(col===undefined||j.accessors[col].count===n)continue;
 const name=j.materials[p.material].name;if(!/Bento \| charcoal wool|Bento \| charcoal rib turnback/.test(name))throw Error('Unexpected color mismatch '+name);
 const P=get(p.attributes.POSITION),rows=get(col),N=rows.length;
 const ids=new Map();for(let i=0;i<N;i++){const k=P[i].join(',');if(!ids.has(k))ids.set(k,i);}
 for(let i=N;i<n;i++){const k=P[i].join(','),id=ids.get(k);if(id===undefined)throw Error('Missing original seam vertex '+name+' '+i);rows.push([...rows[id]]);}
 patchAttr(p,'COLOR_1',rows);report.modified.push({material:name,repair:'exact original COLOR_1 copied to UV seam duplicates',added:n-N});
}
for(let m of j.meshes)for(const p of m.primitives){let n=j.accessors[p.attributes.POSITION].count;for(const a of Object.values(p.attributes))if(j.accessors[a].count!==n)throw Error('Attribute mismatch '+j.materials[p.material].name);for(const t of p.targets??[])for(const a of Object.values(t))if(j.accessors[a].count!==n)throw Error('Morph count mismatch '+j.materials[p.material].name);}
j.asset.generator+=' | ProjectVideo Bento V10 boot/cuff revision';
j.scenes[0].name='Bento V10 | ProjectVideo character';
const pad=(4-offset%4)%4;if(pad){chunks.push(Buffer.alloc(pad));offset+=pad;}j.buffers[0].byteLength=offset;
let json=Buffer.from(JSON.stringify(j));json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,0x20)]);const head=Buffer.alloc(20),bh=Buffer.alloc(8);head.writeUInt32LE(0x46546c67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(28+json.length+offset,8);head.writeUInt32LE(json.length,12);head.writeUInt32LE(0x4e4f534a,16);bh.writeUInt32LE(offset,0);bh.writeUInt32LE(0x004e4942,4);
const output=Buffer.concat([head,json,bh,...chunks]);fs.writeFileSync(dst,output,{flag:'wx'});
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');Object.assign(report,{originalSHA:sha(original),v10SHA:sha(output),originalBinaryPreserved:output.subarray(28+json.length,28+json.length+bin.length).equals(bin),bones:joints.length,images:j.images.length,sourceBytes:original.length,outputBytes:output.length});
fs.writeFileSync(path.join(dir,'build-receipt.json'),JSON.stringify(report,null,2),{flag:'wx'});console.log(JSON.stringify(report,null,2));
