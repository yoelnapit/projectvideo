import fs from 'node:fs';
import path from 'node:path';
const root=process.cwd(),src=path.join(root,'characters/humans/models/Bento-V11.glb'),out=path.join(root,'characters/humans/Bento-V12/Bento-V12-preview.glb');
const b=fs.readFileSync(src),jl=b.readUInt32LE(12),g=JSON.parse(b.toString('utf8',20,20+jl)),bin=Buffer.from(b.subarray(28+jl));
const ar=(i)=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView];if(!v)return new Float32Array(a.count*3);const o=bin.byteOffset+(v.byteOffset||0)+(a.byteOffset||0),n=a.count*({SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type]);return new ({5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array}[a.componentType])(bin.buffer,o,n)};
const prim=(n)=>g.meshes.flatMap(m=>m.primitives).find(p=>g.materials[p.material].name===n);
const clamp=x=>Math.max(0,Math.min(1,x)),sm=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const bounds=(i)=>{let a=g.accessors[i];if(!a.min&&!a.max)return;const p=ar(i);a.min=[Infinity,Infinity,Infinity];a.max=[-Infinity,-Infinity,-Infinity];for(let j=0;j<p.length;j++) {const k=j%3;a.min[k]=Math.min(a.min[k],p[j]);a.max[k]=Math.max(a.max[k],p[j]);}};
const f=prim('FacePeach'),fp=ar(f.attributes.POSITION),fi=ar(f.indices);

// Reduce the inherited raised smile sculpt only around the mouth, keeping the nose and chin untouched.
const cY=1.2508,sx=.055,sy=.033,eq=Array.from({length:4},()=>[0,0,0,0,0]);
for(let i=0;i<fp.length;i+=3){const x=fp[i],y=fp[i+1],z=fp[i+2],u=x/sx,v=(y-cY)/sy;if(z<.06||(u/1.98)**2+(v/1.32)**2>=1||v>=.94)continue;const b=[1,v,u*u,v*v,z];for(let k=0;k<4;k++)for(let j=0;j<5;j++)eq[k][j]+=b[k]*b[j];}
for(let k=0;k<4;k++){const d=eq[k][k];for(let j=k;j<5;j++)eq[k][j]/=d;for(let i=0;i<4;i++)if(i!==k){const v=eq[i][k];for(let j=k;j<5;j++)eq[i][j]-=v*eq[k][j];}}
const [a0,a1,a2,a3]=eq.map(row=>row[4]);const faceW=new Float32Array(fp.length/3), smile=ar(f.targets[1].POSITION);
for(let i=0;i<fp.length;i+=3){const x=fp[i],y=fp[i+1],z=fp[i+2],u=x/sx,v=(y-cY)/sy;if(z<.06||Math.abs(u)>2.6||Math.abs(v)>2.1)continue;const w=.76*(1-sm(.95,2.25,Math.hypot(u,v*1.23)));faceW[i/3]=w;fp[i+2]=z+w*(a0+a1*v+a2*u*u+a3*v*v-z);const s=1-.72*(1-sm(1.0,2.25,Math.hypot(u,v*1.18)));for(let k=0;k<3;k++)smile[i+k]*=s;}
bounds(f.attributes.POSITION);bounds(f.targets[1].POSITION);
const fn=ar(f.attributes.NORMAL),oldFn=Float32Array.from(fn);normals(f);
for(let i=0;i<fn.length;i+=3){let w=Math.min(1,faceW[i/3]*1.65);let nx=oldFn[i]+w*(fn[i]-oldFn[i]),ny=oldFn[i+1]+w*(fn[i+1]-oldFn[i+1]),nz=oldFn[i+2]+w*(fn[i+2]-oldFn[i+2]),d=Math.hypot(nx,ny,nz)||1;fn.set([nx/d,ny/d,nz/d],i);}

const fpPose=(k)=>{let a=Float32Array.from(fp);if(k>=0){let d=ar(f.targets[k].POSITION);for(let i=0;i<a.length;i++)a[i]+=d[i];}return a};
function sampler(q){
 const tris=[];for(let i=0;i<fi.length;i+=3){const a=fi[i]*3,b=fi[i+1]*3,c=fi[i+2]*3;
 if(Math.max(q[a+2],q[b+2],q[c+2])<.14||Math.min(q[a+1],q[b+1],q[c+1])>1.305||Math.max(q[a+1],q[b+1],q[c+1])<1.195||Math.min(q[a],q[b],q[c])>.075||Math.max(q[a],q[b],q[c])<-.075)continue;
 const ux=q[b]-q[a],uy=q[b+1]-q[a+1],vx=q[c]-q[a],vy=q[c+1]-q[a+1],den=ux*vy-uy*vx;
 if(Math.abs(den)>1e-12)tris.push([a,b,c,ux,uy,vx,vy,den]);}
 return (x,y)=>{let z=-Infinity;for(const [a,b,c,ux,uy,vx,vy,den] of tris){const dx=x-q[a],dy=y-q[a+1],s=(dx*vy-dy*vx)/den,t=(ux*dy-uy*dx)/den;if(s>=-1e-5&&t>=-1e-5&&s+t<=1.00001)z=Math.max(z,q[a+2]+s*(q[b+2]-q[a+2])+t*(q[c+2]-q[a+2]));}if(!Number.isFinite(z))throw Error('Missing face sample '+x+','+y);return z;};
}
const surf=Array.from({length:7},(_,i)=>sampler(fpPose(i-1)));
const poses=[
 {w:.0395,h:.00115,c:.00055,cy:1.2508}, // neutral
 {w:.0395,h:.00115,c:.00055,cy:1.2508}, // blink
 {w:.044,h:.0019,c:.0070,cy:1.2506}, // smile
 {w:.039,h:.00145,c:-.0054,cy:1.2520}, // frown
 {w:.037,h:.00185,c:-.0018,cy:1.2498}, // tired
 {w:.0365,h:.00155,c:-.0041,cy:1.2510}, // concern
 {w:.0305,h:.0095,c:.0002,cy:1.2487}, // open
];
function normals(p){const a=ar(p.attributes.POSITION),n=ar(p.attributes.NORMAL),idx=ar(p.indices);n.fill(0);for(let i=0;i<idx.length;i+=3){let x=idx[i]*3,y=idx[i+1]*3,z=idx[i+2]*3;let ux=a[y]-a[x],uy=a[y+1]-a[x+1],uz=a[y+2]-a[x+2],vx=a[z]-a[x],vy=a[z+1]-a[x+1],vz=a[z+2]-a[x+2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;for(const j of [x,y,z]){n[j]+=nx;n[j+1]+=ny;n[j+2]+=nz}}for(let i=0;i<n.length;i+=3){let l=Math.hypot(n[i],n[i+1],n[i+2])||1;n[i]/=l;n[i+1]/=l;n[i+2]/=l;}}
for(const name of ['MouthLine','WarmLip']){
 const p=prim(name),a=ar(p.attributes.POSITION),inner=name==='MouthLine',cols=inner?49:45,rows=a.length/3/cols;
 const states=poses.map((s,k)=>{let q=new Float32Array(a.length);for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const u=c/(cols-1)*2-1,t=r/(rows-1)*2-1,taper=Math.sqrt(Math.max(.0005,1-u*u)),x=(s.w+(inner?0:.0018))*u,mid=s.cy+s.c*u*u+.00045*(Math.cos(Math.PI*u)-1),h=(s.h+(inner?0:.00125))*taper,y=mid+t*h,z=surf[k](x,y)+(inner?.00145:.00075),i=(r*cols+c)*3;q.set([x,y,z],i);}return q;});
 a.set(states[0]);bounds(p.attributes.POSITION);normals(p);
 for(let k=1;k<6;k++){const d=ar(p.targets[k].POSITION);for(let i=0;i<d.length;i++)d[i]=states[k+1][i]-states[0][i];bounds(p.targets[k].POSITION);}
 // restrained lip coloration rather than outlined lipstick
 const c=ar(p.attributes.COLOR_0);for(let i=0;i<c.length;i+=3){const row=Math.floor(i/3/cols)/(rows-1);const shade=.75+.22*row;c[i]=inner?shade:.96;c[i+1]=inner?shade*.89:.92;c[i+2]=inner?shade*.86:.89;}
}
// Shorten only the offending tips of the front fringe. Smooth spatial taper; hair cap and sides untouched.
const hair=prim('WalnutHair'),hp=ar(hair.attributes.POSITION);let hairEdits=0;
for(let j=0;j<hp.length;j+=3){let x=hp[j],y=hp[j+1],z=hp[j+2];const bx=sm(.015,.035,x)*(1-sm(.127,.164,x)),by=1-sm(1.406,1.476,y),bz=sm(.13,.18,z);if(bx*by*bz>1e-6){hp[j+1]+=0.024*bx*by*bz;hp[j+2]-=(0.003+0.007*sm(1.435,1.465,y))*bx*by*bz;hairEdits++}}
bounds(hair.attributes.POSITION);
// Lower the resting brow slightly; avoid lifting entire brow under the fringe.
const brow=prim('WarmBrow'),bp=ar(brow.attributes.POSITION);
for(let j=0;j<bp.length;j+=3){let x=bp[j],ax=Math.abs(x),inner=1-sm(.045,.12,ax),outer=sm(.065,.136,ax);bp[j+1]-=.002;for(let k=0;k<6;k++){if(k<2)continue;const d=ar(brow.targets[k].POSITION);if(k===2){d[j]= -Math.sign(x)*.0025*inner;d[j+1]=-.008*inner+.0015*outer;}if(k===3)d[j+1]=-.0055-.002*outer;if(k===4){d[j]=-Math.sign(x)*.0018*inner;d[j+1]=.0048*inner-.0038*outer;}if(k===5)d[j+1]=.0015*inner-.0005*outer;}}
bounds(brow.attributes.POSITION);for(const t of brow.targets)bounds(t.POSITION);
g.asset.extras={...g.asset.extras,version:'V12-preview',source:'Bento-V11.glb; expression and fringe study only'};
g.scenes[0].name='Bento V12 preview';
let j=Buffer.from(JSON.stringify(g)),pad=(4-j.length%4)%4;j=Buffer.concat([j,Buffer.alloc(pad,32)]);const header=Buffer.alloc(20),bh=Buffer.alloc(8);header.writeUInt32LE(0x46546c67);header.writeUInt32LE(2,4);header.writeUInt32LE(20+j.length+8+bin.length,8);header.writeUInt32LE(j.length,12);header.writeUInt32LE(0x4e4f534a,16);bh.writeUInt32LE(bin.length);bh.writeUInt32LE(0x004e4942,4);fs.writeFileSync(out,Buffer.concat([header,j,bh,bin]));console.log({out,hairEdits,triangles:fi.length/3});

