import fs from 'node:fs';
const dir='characters/humans/Bento-V12/',src=dir+'Bento-V12-eyes-preview.glb',out=dir+'Bento-V12-lashes-preview.glb';const b=fs.readFileSync(src),jl=b.readUInt32LE(12),g=JSON.parse(b.toString('utf8',20,20+jl)),bin=Buffer.from(b.subarray(28+jl));
const ar=i=>{let a=g.accessors[i],v=g.bufferViews[a.bufferView];return v?new Float32Array(bin.buffer,bin.byteOffset+(v.byteOffset||0)+(a.byteOffset||0),a.count*3):new Float32Array(a.count*3)};
const p=g.meshes.flatMap(m=>m.primitives).find(p=>g.materials[p.material].name==='WarmEspresso'),pos=ar(p.attributes.POSITION),col=ar(p.attributes.COLOR_0),deltas=p.targets.map(t=>ar(t.POSITION)),orig=Float32Array.from(pos);
const ranges=[[369,1155],[1524,2310]];
const states=[orig,...deltas.map(d=>Float32Array.from(orig,(q,i)=>q+d[i]))];
function line(q,start){return Array.from({length:25},(_,k)=>{let s=[0,0,0];for(let n=0;n<8;n++)for(let c=0;c<3;c++)s[c]+=q[(start+8*k+n)*3+c]/8;return s});}
const basis=ranges.map(([s,e])=>{const c=line(orig,s),a=[];for(let j=s;j<e;j++){let q=Array.from(orig.slice(j*3,j*3+3)),best=[Infinity,0,0];for(let k=0;k<c.length-1;k++){let u=c[k],v=c[k+1],r=v.map((x,i)=>x-u[i]),den=r.reduce((n,x)=>n+x*x,0),t=Math.max(0,Math.min(1,r.reduce((n,x,i)=>n+x*(q[i]-u[i]),0)/den));let ds=q.reduce((n,x,i)=>n+(x-u[i]-t*r[i])**2,0);if(ds<best[0])best=[ds,k,t];}a.push(best.slice(1));}return a;});
const shrink=.48;
const next=states.map((q,i)=>{let v=Float32Array.from(q);for(let si=0;si<ranges.length;si++){let [s,e]=ranges[si],c=line(q,s);for(let j=s;j<e;j++){const [k,t]=basis[si][j-s],mid=c[k].map((x,i)=>x+(c[k+1][i]-x)*t);for(let a=0;a<3;a++)v[j*3+a]=mid[a]+shrink*(q[j*3+a]-mid[a]);}}return v;});
pos.set(next[0]);for(let k=0;k<6;k++)if(g.accessors[p.targets[k].POSITION].bufferView!==undefined){for(let i=0;i<pos.length;i++)deltas[k][i]=next[k+1][i]-next[0][i];}
function bounds(i){let a=g.accessors[i];if(!a.min&&!a.max)return;let q=ar(i);a.min=[Infinity,Infinity,Infinity];a.max=[-Infinity,-Infinity,-Infinity];for(let j=0;j<q.length;j++){let k=j%3;a.min[k]=Math.min(a.min[k],q[j]);a.max[k]=Math.max(a.max[k],q[j]);}}
bounds(p.attributes.POSITION);for(const t of p.targets)bounds(t.POSITION);
// Brighten only the lash tubes, maintaining unchanged iris-border color by compensation.
let m=g.materials[p.material].pbrMetallicRoughness,old=m.baseColorFactor.slice(0,3),newC=[.049,.024,.013];
m.baseColorFactor=[...newC,1];m.roughnessFactor=.66;
for(let i=0;i<col.length/3;i++){let lash=ranges.some(([s,e])=>i>=s&&i<e);for(let k=0;k<3;k++)if(!lash)col[i*3+k]*=old[k]/newC[k];}
// Set more matte look; all positions, skin weights and morphs outside lash cross sections stay unchanged.
g.asset.extras={...g.asset.extras,version:'V12-lashes-preview',upperLashCorrection:'upper lid tubes narrowed to 48% thickness; warm brown matte'};
let j0=Buffer.from(JSON.stringify(g)),j=Buffer.concat([j0,Buffer.alloc((4-j0.length%4)%4,32)]),h=Buffer.alloc(20),bh=Buffer.alloc(8);h.writeUInt32LE(0x46546c67);h.writeUInt32LE(2,4);h.writeUInt32LE(28+j.length+bin.length,8);h.writeUInt32LE(j.length,12);h.writeUInt32LE(0x4e4f534a,16);bh.writeUInt32LE(bin.length);bh.writeUInt32LE(0x004e4942,4);fs.writeFileSync(out,Buffer.concat([h,j,bh,bin]));console.log({out,lashVertices:1572,shrink});

