import fs from 'node:fs';
const base='characters/humans/Bento-V12/',src=base+'Bento-V12-preview.glb',out=base+'Bento-V12-eyes-preview.glb';
const buf=fs.readFileSync(src),jl=buf.readUInt32LE(12),g=JSON.parse(buf.toString('utf8',20,20+jl)),bin=Buffer.from(buf.subarray(28+jl));
let chunks=[bin],size=bin.length;
const ar=i=>{let a=g.accessors[i],v=g.bufferViews[a.bufferView],n=a.count*3;return v?new Float32Array(bin.buffer,bin.byteOffset+(v.byteOffset||0)+(a.byteOffset||0),n):new Float32Array(n)};
const prim=n=>g.meshes.flatMap(m=>m.primitives).find(p=>g.materials[p.material].name===n);
const soft=prim('SoftPeach'),iv=prim('Ivory'),sp=ar(soft.attributes.POSITION),ip=ar(iv.attributes.POSITION),id=ar(iv.targets[0].POSITION);
let count=0;const delta=new Float32Array(sp.length);
for(let i=0;i<sp.length;i+=3){
 const x=sp[i],y=sp[i+1],z=sp[i+2];
 if(y<1.315||y>1.360||z<.14||Math.abs(x)<.03||Math.abs(x)>.132)continue;
 // Match the closest sclera edge, applying its displacement to the corresponding lower lid.
 const nearest=[];for(let j=0;j<ip.length;j+=3){if(x*ip[j]<0)continue;let ds=(x-ip[j])**2+(y-ip[j+1])**2+(z-ip[j+2])**2; nearest.push([ds,j]);}
 nearest.sort((a,b)=>a[0]-b[0]);let w=0,s=[0,0,0];for(let k=0;k<5;k++){const [ds,j]=nearest[k],v=1/(1e-7+ds);w+=v;for(let c=0;c<3;c++)s[c]+=v*id[j+c];}
 for(let c=0;c<3;c++)delta[i+c]=s[c]/w;
 count++;
}
if(count!==1572)throw Error('Unexpected lower lid vertex count '+count);
function replace(index,data){const a=g.accessors[index];const bytes=Buffer.from(data.buffer,data.byteOffset,data.byteLength);a.bufferView=g.bufferViews.length;a.byteOffset=0;g.bufferViews.push({buffer:0,byteOffset:size,byteLength:bytes.length,target:34962});chunks.push(bytes);size+=bytes.length;
 if(a.min||a.max){a.min=[Infinity,Infinity,Infinity];a.max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<data.length;i++){let k=i%3;a.min[k]=Math.min(a.min[k],data[i]);a.max[k]=Math.max(a.max[k],data[i]);}}}
replace(soft.targets[0].POSITION,delta);
replace(soft.targets[3].POSITION,Float32Array.from(delta,v=>v*.42));
g.buffers[0].byteLength=size;g.asset.extras={...g.asset.extras,version:'V12-eyes-preview',eyeCorrection:'matched lower lid blink and tired morph displacement to sclera'};
const j0=Buffer.from(JSON.stringify(g)),j=Buffer.concat([j0,Buffer.alloc((4-j0.length%4)%4,32)]),h=Buffer.alloc(20),bh=Buffer.alloc(8);h.writeUInt32LE(0x46546c67);h.writeUInt32LE(2,4);h.writeUInt32LE(28+j.length+size,8);h.writeUInt32LE(j.length,12);h.writeUInt32LE(0x4e4f534a,16);bh.writeUInt32LE(size);bh.writeUInt32LE(0x004e4942,4);fs.writeFileSync(out,Buffer.concat([h,j,bh,...chunks]));console.log({count,out});

