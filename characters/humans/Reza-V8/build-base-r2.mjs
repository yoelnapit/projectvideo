import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
const dir='characters/humans/Reza-V8',src='characters/humans/models/Bento-V15.glb',out=dir+'/Reza-V8-R2BaseRaw.glb';
const b=fs.readFileSync(src),jl=b.readUInt32LE(12),g=JSON.parse(b.toString('utf8',20,20+jl)),bin=Buffer.from(b.subarray(28+jl));
let chunks=[bin],size=bin.length;const ncomp={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16},types={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array},fresh=new Map();
function ar(i){if(fresh.has(i))return fresh.get(i);const a=g.accessors[i],v=g.bufferViews[a.bufferView];return v?new types[a.componentType](bin.buffer,bin.byteOffset+(v.byteOffset||0)+(a.byteOffset||0),a.count*ncomp[a.type]):new types[a.componentType](a.count*ncomp[a.type]);}
function buf(bytes,target){let pad=(4-size%4)%4;if(pad){chunks.push(Buffer.alloc(pad));size+=pad;}let i=g.bufferViews.length;g.bufferViews.push({buffer:0,byteOffset:size,byteLength:bytes.length,...(target?{target}:{})});chunks.push(bytes);size+=bytes.length;return i;}
function acc(a,type,target,index,bounds=false){let ct=a instanceof Float32Array?5126:a instanceof Uint16Array?5123:a instanceof Uint32Array?5125:5121;let d={componentType:ct,type,count:a.length/ncomp[type]};if(a.some(v=>v!==0))d.bufferView=buf(Buffer.from(a.buffer,a.byteOffset,a.byteLength),target);if(bounds){d.min=Array(ncomp[type]).fill(Infinity);d.max=Array(ncomp[type]).fill(-Infinity);for(let i=0;i<a.length;i++){let k=i%ncomp[type];d.min[k]=Math.min(d.min[k],a[i]);d.max[k]=Math.max(d.max[k],a[i]);}}let ix=index??g.accessors.length;g.accessors[ix]=d;fresh.set(ix,a);return ix;}
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),smooth=(a,b,v)=>{v=clamp((v-a)/(b-a));return v*v*(3-2*v)},gauss=(v,c,w)=>Math.exp(-(((v-c)/w)**2)),mix=(a,b,t)=>a+(b-a)*t;
const norm=v=>{let n=Math.hypot(...v)||1;return v.map(x=>x/n)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((x,k)=>x-b[k]),add=(a,b)=>a.map((x,k)=>x+b[k]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((z,v,i)=>z+v*b[i],0);
const face=g.meshes[2].primitives,mat=p=>g.materials[p.material],find=n=>face.find(p=>mat(p).name===n);
function headMap([x,y,z]){
 const ax=Math.abs(x), ear=smooth(.185,.23,ax), head=smooth(1.13,1.25,y), front=smooth(.07,.15,z);
 const upper=gauss(y,1.44,.19), jaw=gauss(y,1.255,.074), chin=gauss(y,1.206,.057);
 const eye=gauss(ax,.083,.066)*gauss(y,1.355,.064)*front;
 const nose=gauss(x,0,.038)*gauss(y,1.303,.043)*smooth(.155,.22,z);
 const bridge=gauss(x,0,.029)*gauss(y,1.341,.064)*smooth(.13,.18,z);
 const mouth=gauss(x,0,.076)*gauss(y,1.25,.032)*front;
 // Rounded oval lower face with softened jaw and chin.
 return [x*(1+head*(-.078-.027*(1-smooth(1.22,1.41,y)))) + Math.sign(x)*.006*eye + x*.33*mouth,
 y+head*(.044*(y-1.38))-.54*(y-1.356)*eye+.002*eye*clamp((ax-.083)/.055,-1,1),
 z*(1-.035*head)+.009*nose+.006*bridge+.001*chin*front-.003*gauss(y,1.278,.055)*gauss(x,0,.16)*front-.003*ear*head];
}
const changed=[];
function deform(p,fn){const pi=p.attributes.POSITION,ni=p.attributes.NORMAL,orig=Float32Array.from(ar(pi)),oldN=Float32Array.from(ar(ni)),pos=new Float32Array(orig.length),nn=new Float32Array(orig.length),jac=[];
 const transformNormal=(n,J)=>norm(add(add(mul(cross(J[1],J[2]),n[0]),mul(cross(J[2],J[0]),n[1])),mul(cross(J[0],J[1]),n[2])));
 for(let i=0;i<orig.length;i+=3){const a=Array.from(orig.subarray(i,i+3)),q=fn(a);pos.set(q,i);let J=[];for(let k=0;k<3;k++){const w=a.slice();w[k]+=.00012;J.push(mul(sub(fn(w),q),1/.00012));}jac.push(J);nn.set(transformNormal(Array.from(oldN.subarray(i,i+3)),J),i);}
 let max=0;for(let i=0;i<orig.length;i+=3)max=Math.max(max,Math.hypot(pos[i]-orig[i],pos[i+1]-orig[i+1],pos[i+2]-orig[i+2]));
 // Transform all morph endpoints using the same sculpt so lids and expressions stay registered.
 for(const target of p.targets??[]){let a=target.POSITION;if(a!==undefined){let delta=ar(a),d=new Float32Array(delta.length);for(let i=0;i<d.length;i+=3){if(delta[i]===0&&delta[i+1]===0&&delta[i+2]===0)continue;let q=fn([orig[i]+delta[i],orig[i+1]+delta[i+1],orig[i+2]+delta[i+2]]);for(let k=0;k<3;k++)d[i+k]=q[k]-pos[i+k];}acc(d,'VEC3',34962,a,true);}
 const n=target.NORMAL;if(n!==undefined){let delta=ar(n),d=new Float32Array(delta.length);for(let i=0;i<d.length;i+=3){if(delta[i]===0&&delta[i+1]===0&&delta[i+2]===0)continue;const q=transformNormal([oldN[i]+delta[i],oldN[i+1]+delta[i+1],oldN[i+2]+delta[i+2]],jac[i/3]);for(let k=0;k<3;k++)d[i+k]=q[k]-nn[i+k];}acc(d,'VEC3',34962,n);}
 }
 acc(pos,'VEC3',34962,pi,true);acc(nn,'VEC3',34962,ni);delete p.attributes.TANGENT;changed.push([mat(p).name,orig.length/3,max*1000]);
}
function tint(p,amount){let i=p.attributes.COLOR_0;if(i===undefined)return;let a=Float32Array.from(ar(i)),n=ncomp[g.accessors[i].type];for(let k=0;k<a.length;k++)if(k%n<3)a[k]=clamp(a[k]*amount[k%n]);acc(a,g.accessors[i].type,34962,i);}
for(const p of face){let name=mat(p).name;if(name==='WalnutHair'||name.includes('denim')||name==='OatSock'||name==='SoftPeach'&&g.accessors[p.attributes.POSITION].count===4563)continue;deform(p,name==='WarmBrow'?a=>{let v=headMap(a);v[1]=1.414+(v[1]-1.426)*.55+(.005-Math.abs(v[0])*.035);return v;}:headMap);}
for(const p of face){let n=mat(p).name;if(n==='FacePeach')tint(p,[.78,.71,.64]);if(n==='WarmAmberIris')tint(p,[.45,.48,.49]);}
g.materials[3].normalTexture.scale=.035;g.materials[4].normalTexture.scale=.07;g.materials[4].pbrMetallicRoughness.baseColorFactor=[.74,.356,.194,1];g.materials[8].pbrMetallicRoughness.baseColorFactor=[.16,.12,.086,1];g.materials[12].pbrMetallicRoughness.baseColorFactor=[.022,.013,.009,1];
for(const p of g.meshes[4].primitives){deform(p,([x,y,z])=>{let s=Math.sign(x),center=s*.106,dx=x-center,toe=smooth(.033,.15,z),cuff=smooth(.14,.225,y),outsole=1-smooth(.045,.076,y),lace=mat(p).name==="BootLace"?smooth(.174,.215,y):0; return [center+dx*(1+.09*toe-.16*cuff+.035*outsole-.19*lace),y-.012*cuff*smooth(.10,.19,z)-.005*lace,z*(1-.07*toe)+.003*toe];});}
const torso=g.meshes[3].primitives;const fitJacket=([x,y,z])=>{let body=1-smooth(.15,.245,Math.abs(x)),hem=gauss(y,.742,.085)*body;let upper=gauss(y,1.026,.12);let rear=gauss(y,.739,.083)*(1-smooth(.20,.28,Math.abs(x)))*smooth(.025,.085,-z);return [x*(1+.025*upper*body+.025*hem+.085*rear),y-.071*rear,z*(1+.022*body*gauss(y,.96,.18)+.026*hem+.23*rear)];};
for(const p of torso)deform(p,fitJacket);
function smoothCanvas(p){
 const a=p.attributes,orig=ar(a.POSITION),ix=ar(p.indices),unique=[],map=new Map(),ids=new Uint32Array(orig.length/3),adj=[];
 for(let i=0;i<ids.length;i++){const q=Array.from(orig.subarray(i*3,i*3+3)),key=q.map(v=>Math.round(v*1e5)).join('/');if(!map.has(key)){map.set(key,unique.length);unique.push(q);adj.push(new Set());}ids[i]=map.get(key);}
 for(let i=0;i<ix.length;i+=3){const t=[ids[ix[i]],ids[ix[i+1]],ids[ix[i+2]]];for(let j=0;j<3;j++){adj[t[j]].add(t[(j+1)%3]);adj[t[j]].add(t[(j+2)%3]);}}
 const links=adj.map(a=>[...a]),rest=unique.map(p=>p.slice()),edges=new Map();for(let i=0;i<ix.length;i+=3){const t=[ids[ix[i]],ids[ix[i+1]],ids[ix[i+2]]];for(let j=0;j<3;j++){let a=t[j],b=t[(j+1)%3];if(a===b)continue;let k=Math.min(a,b)+':'+Math.max(a,b);edges.set(k,(edges.get(k)??0)+1);}}const fixed=new Set();for(const [k,n] of edges)if(n===1){for(const i of k.split(':').map(Number))fixed.add(i);}const factors=links.map((q,i)=>fixed.has(i)?0:q.some(j=>fixed.has(j))?.24:1);let pts=unique;
 for(let pass=0;pass<34;pass++){
   const k=pass%2===0?.58:-.27;
   pts=pts.map((v,i)=>{let near=links[i];if(!near.length)return v;let avg=[0,0,0];for(const j of near)for(let k=0;k<3;k++)avg[k]+=pts[j][k]/near.length;
     let q=v.map((x,j)=>x+(avg[j]-x)*k*factors[i]),dd=sub(q,rest[i]),l=Math.hypot(...dd);return l>.007?add(rest[i],mul(dd,.007/l)):q;});
 }
 const P=new Float32Array(orig.length),N=new Float32Array(orig.length),nn=pts.map(()=>[0,0,0]);
 for(let i=0;i<ix.length;i+=3){let t=[ids[ix[i]],ids[ix[i+1]],ids[ix[i+2]]],v=cross(sub(pts[t[1]],pts[t[0]]),sub(pts[t[2]],pts[t[0]]));for(const j of t)for(let q=0;q<3;q++)nn[j][q]+=v[q];}
 for(let i=0;i<ids.length;i++){P.set(pts[ids[i]],i*3);N.set(norm(nn[ids[i]]),i*3);}
 acc(P,'VEC3',34962,a.POSITION,true);acc(N,'VEC3',34962,a.NORMAL);delete a.TANGENT;
 // Remove the inherited knit stripe vertex shading but retain broad cloth wear.
 if(a.COLOR_0!==undefined){let old=ar(a.COLOR_0),C=new Float32Array(old.length),cc=ncomp[g.accessors[a.COLOR_0].type];for(let i=0;i<ids.length;i++){let [x,y,z]=pts[ids[i]],f=.91+.025*Math.sin(y*28+z*15)+.018*Math.cos(x*31-y*13);for(let j=0;j<cc;j++)C[i*cc+j]=j<3?f:1;}acc(C,g.accessors[a.COLOR_0].type,34962,a.COLOR_0);}
}
smoothCanvas(torso[0]);smoothCanvas(torso[1]);
const pant=find('Bento washed indigo denim');deform(pant,([x,y,z])=>{let w=smooth(.28,.36,y)*(1-smooth(.57,.70,y)),side=Math.sign(x),center=side*.106;return [center+(x-center)*(1+.10*w),y,z*(1+.08*w)+Math.sign(z)*smooth(.024,.071,Math.abs(z))*(.0050*Math.sin(y*98+Math.abs(x)*32)*gauss(y,.423,.055)+.0029*Math.sin(y*128+Math.abs(x)*29)*gauss(y,.575,.08)+.0018*Math.sin(y*118+x*52)*gauss(y,.287,.030))]});const colorIndex=pant.attributes.COLOR_0,pc=Float32Array.from(ar(colorIndex)),pv=ar(pant.attributes.POSITION);for(let i=0;i<pc.length;i+=3){
 const x=Math.abs(pv[i]),y=pv[i+1],z=pv[i+2];
 const front=smooth(.015,.073,z),rear=smooth(.012,.069,-z),leg=gauss(x,.105,.060);
 const thigh=gauss(y,.585,.104)*front*leg,knee=gauss(y,.417,.055)*front*leg,seat=gauss(y,.69,.085)*rear*leg;
 const whisker=Math.max(0,Math.sin(125*y+18*x+4*Math.sin(x*22)))**7*gauss(y,.58,.105)*front;
 const edge=gauss(x,.171,.016)*.06;
 const f=clamp(.26+.14*pc[i]+.55*thigh+.36*knee+.27*seat+.17*whisker+edge+.044*Math.sin(y*36+x*58)*Math.sin(x*61-z*19),.26,1);
 pc[i]=pc[i+1]=pc[i+2]=f;
}acc(pc,'VEC3',34962,colorIndex); const pi=ar(pant.indices),vert=pv.length/3,ds=Array.from({length:vert},(_,i)=>i),root=i=>ds[i]===i?i:ds[i]=root(ds[i]);for(let i=0;i<pi.length;i+=3){ds[root(pi[i])]=root(pi[i+1]);ds[root(pi[i+1])]=root(pi[i+2]);}let counts=new Map;for(let i=0;i<vert;i++)counts.set(root(i),(counts.get(root(i))??0)+1);let clean=[];for(let i=0;i<pi.length;i+=3)if(counts.get(root(pi[i]))>100)clean.push(pi[i],pi[i+1],pi[i+2]);acc(Uint16Array.from(clean),'SCALAR',34963,pant.indices);
// Fresh repeatable texture sets: woven nylon, elastic rib, brushed chino, suede, hair.
// Base colour is sRGB, glTF MR stores roughness in G and metallic in B, tangent-space normal independently.
const crcT=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
function png(w,h,data){let hdr=Buffer.alloc(13);hdr.writeUInt32BE(w);hdr.writeUInt32BE(h,4);hdr[8]=8;hdr[9]=2;const raw=Buffer.alloc((w*3+1)*h);for(let y=0;y<h;y++)Buffer.from(data.buffer,data.byteOffset+y*w*3,w*3).copy(raw,y*(w*3+1)+1);function chunk(t,v){let name=Buffer.from(t),n=Buffer.alloc(4),c=Buffer.alloc(4),crc=0xffffffff;for(const x of Buffer.concat([name,v]))crc=crcT[(crc^x)&255]^(crc>>>8);n.writeUInt32BE(v.length);c.writeUInt32BE((crc^0xffffffff)>>>0);return Buffer.concat([n,name,v,c]);}return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',hdr),chunk('IDAT',zlib.deflateSync(raw,{level:6})),chunk('IEND',Buffer.alloc(0))]);}
function texture(name,bytes){const im=g.images.length;g.images.push({name:name+'.png',mimeType:'image/png',bufferView:buf(bytes)});let k=g.textures.length;g.textures.push({source:im,sampler:0});return k;}
function noise(x,y){let n=Math.imul(x+1451,374761393)^Math.imul(y+953,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;}
function curlFiberField(N){
 const field=new Float32Array(N*N);
 const stamp=(x,y,a)=>{let ix=Math.floor(x),iy=Math.floor(y);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){let yy=iy+dy;if(yy<0||yy>=N)continue;let xx=(ix+dx+N)%N,w=Math.exp(-((x-(ix+dx))**2+(y-yy)**2)/.78);let j=yy*N+xx;field[j]=Math.max(field[j],a*w);}};
 for(let i=0;i<1780;i++){
  const cy=noise(i,162)*N,cx=noise(i,285)*N,v=cy/N,theta=v*1.65;
  const scale=1/Math.max(.42,Math.sin(theta)),radius=3+8*noise(i,62),angle=2*Math.PI*noise(i,61),sweep=2.7+2.4*noise(i,87),contrast=.35+.65*noise(i,126);
  const ca=Math.cos(angle),sa=Math.sin(angle);
  for(let j=0;j<8;j++){
    let r=radius*(.48+.075*j),phase=noise(i,j+340)*.32;
    for(let k=0;k<=42;k++){let t=k/42,a=phase+sweep*t,rr=r*(1-.36*t),u=Math.cos(a)*rr,w=Math.sin(a)*rr*.77;
      const x=cx+(u*ca-w*sa)*scale,y=cy+(u*sa+w*ca);
      stamp(x,y,contrast*(.58+.42*Math.sin(Math.PI*t)));
    }
  }
 }
 return field;
}
function setPBR(index,name,rgb,rough,mode,s=1){const N=['hair','strand','denim','canvas'].includes(mode)?1024:512,base=new Uint8Array(N*N*3),mr=new Uint8Array(base.length),nr=new Uint8Array(base.length),height=new Float32Array(N*N),fibers=mode==='hair'?curlFiberField(N):null;
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){let u=x/N,v=y/N,n=noise(x,y)-.5,detail;const sin=Math.sin;
 if(mode==='canvas'){const x1=sin(u*Math.PI*2*144),y1=sin(v*Math.PI*2*128),crossing=sin(u*Math.PI*2*72)*sin(v*Math.PI*2*64);detail=.40*(x1+y1)*.5+.34*crossing+.15*n+.08*sin((u+v)*Math.PI*2*137)+.06*sin(u*56+v*31);} else if(mode==='denim')detail=.49*sin((u+v*.80)*Math.PI*2*166)+.23*sin(v*Math.PI*2*181)*sin(u*Math.PI*2*172)+.14*sin(u*Math.PI*2*172)+.10*n+.07*sin(u*37+v*50)*sin(v*91); else if(mode==='weave')detail=.38*sin(u*Math.PI*2*106)*sin(v*Math.PI*2*104)+.20*sin((u+v)*Math.PI*2*53)+.16*n;
 else if(mode==='rib')detail=.62*sin(u*Math.PI*2*52)+.14*sin(v*Math.PI*2*147)*sin(u*Math.PI*2*104)+.13*sin(v*Math.PI*2*119)+.09*n;
 else if(mode==='twill')detail=.42*sin((u+v*.68)*Math.PI*2*119)+.19*sin(v*Math.PI*2*140)+.25*n;
 else if(mode==='strand'){const phase=u+.0019*Math.sin(v*24+u*59)+.0011*Math.sin(v*49);detail=.60*Math.sin(phase*Math.PI*2*117)+.24*Math.sin(phase*Math.PI*2*239)+.09*n;} else if(mode==='hair'){const curl=fibers[y*N+x];detail=.92*curl-.29+.17*n+.14*sin((u+.008*sin(v*65+u*76))*Math.PI*2*241);}
 else if(mode==='leather')detail=.32*n+.27*sin(u*159+v*113)*sin(v*217-u*198)+.19*sin(u*459+sin(v*251))*sin(v*391); else if(mode==='rubber')detail=.42*n+.19*sin(u*180)*sin(v*144); else detail=.45*n+.18*sin((u+v)*125)+.12*sin(v*252);
 let j=y*N+x,k=j*3; height[j]=detail;let f=1+(mode==='hair'?.43:mode==='strand'?.29:mode==='denim'?.27:mode==='canvas'?.14:.09)*detail+.09*n+.033*sin(u*18)*sin(v*16);
 for(let c=0;c<3;c++)base[k+c]=clamp(Math.round(mode==='hair'?mix(rgb[c]*f,[48,36,28][c]*(.94+.12*n),smooth(.72,1,v)*smooth(.14,.58,1-Math.max(0,Math.cos(u*Math.PI*2)))):rgb[c]*f),0,255);mr[k]=255;mr[k+1]=clamp(Math.round(255*(rough+(mode==='hair'?.10:.055)*detail+.045*n)),0,255);mr[k+2]=0;}
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){let l=height[y*N+(x+N-1)%N],r=height[y*N+(x+1)%N],d=height[((y+N-1)%N)*N+x],u=height[((y+1)%N)*N+x],q=norm([(l-r)*.26*s,(u-d)*.26*s,1]),j=(y*N+x)*3;for(let k=0;k<3;k++)nr[j+k]=Math.round((q[k]*.5+.5)*255);}
 const a=texture(name+'_albedo',png(N,N,base)),m=texture(name+'_mr',png(N,N,mr)),n=texture(name+'_normal',png(N,N,nr)),o=g.materials[index];o.pbrMetallicRoughness={baseColorFactor:[1,1,1,1],baseColorTexture:{index:a},metallicFactor:0,roughnessFactor:1,metallicRoughnessTexture:{index:m}};o.normalTexture={index:n,scale:1};return index;
}
g.materials[18].name='Reza | Carhartt brown washed cotton duck shell';
const duckDir='characters/humans/Reza-V4/reference-texture/maps/maps/';
const duckBase=texture('cotton_duck_cc_basecolor',fs.readFileSync(duckDir+'basecolor.png')),duckNormal=texture('cotton_duck_cc_normal_gl',fs.readFileSync(duckDir+'normal-gl.png')),duckAO=texture('cotton_duck_cc_ao',fs.readFileSync(duckDir+'ao.png'));
g.materials[18].pbrMetallicRoughness={baseColorFactor:[.285,.129,.052,1],baseColorTexture:{index:duckBase},metallicFactor:0,roughnessFactor:.89};
g.materials[18].normalTexture={index:duckNormal,scale:.88};g.materials[18].occlusionTexture={index:duckAO,strength:.46};
g.materials[19].name='Reza | matching duck cuffs and hem';g.materials[19].pbrMetallicRoughness=structuredClone(g.materials[18].pbrMetallicRoughness);g.materials[19].normalTexture=structuredClone(g.materials[18].normalTexture);g.materials[19].occlusionTexture=structuredClone(g.materials[18].occlusionTexture);
for(const p of torso){let id=p.attributes.TEXCOORD_0,uv=Float32Array.from(ar(id));for(let i=0;i<uv.length;i+=2){uv[i]*=3.0;uv[i+1]*=3.25;}acc(uv,'VEC2',34962,id);}
g.materials[16].name='Reza | washed black denim';setPBR(16,'reza_washed_black_denim',[92,89,87],.87,'denim',.92);
setPBR(20,'reza_waxed_leather',[83,53,34],.72,'leather',1.04);setPBR(25,'reza_leather_trim',[63,42,30],.75,'leather',.88);
setPBR(27,'reza_laces',[79,64,48],.89,'weave',.90);setPBR(22,'reza_rubber_outsole',[32,29,26],.94,'rubber',.75);
g.materials[23].pbrMetallicRoughness.baseColorFactor=[.12,.091,.065,1];g.materials[24].pbrMetallicRoughness.baseColorFactor=[.19,.12,.075,1];g.materials[26].pbrMetallicRoughness.baseColorFactor=[.30,.20,.115,1];g.materials[28].pbrMetallicRoughness.baseColorFactor=[.16,.09,.046,1];
g.materials[15].name='WalnutHair';setPBR(15,'reza_crop_hair',[31,25,22],.66,'hair',1.45);
function newMat(name,rgb,rough=.65,metal=0){let i=g.materials.length;g.materials.push({name,pbrMetallicRoughness:{baseColorFactor:[...rgb,1],metallicFactor:metal,roughnessFactor:rough}});return i;}
const collarMat=newMat('Reza | deep brown corduroy spread collar',[.28,.17,.09],.91);
setPBR(collarMat,'reza_detroit_collar',[88,57,38],.87,'rib',1.45);
const rib=torso[1],ribPos=ar(rib.attributes.POSITION),ribIx=ar(rib.indices),bodyIx=[],collarIx=[];
for(let i=0;i<ribIx.length;i+=3){const t=[ribIx[i],ribIx[i+1],ribIx[i+2]],neck=t.every(v=>ribPos[v*3+1]>1.112&&Math.abs(ribPos[v*3])<.155);(neck?collarIx:bodyIx).push(...t);}
const originalRibIndices=rib.indices;acc(Uint16Array.from(bodyIx),'SCALAR',34963,originalRibIndices);
const collarBand={...rib,attributes:{...rib.attributes},indices:acc(Uint16Array.from(collarIx),'SCALAR',34963),material:collarMat};torso.push(collarBand);
let zipper=newMat('Reza | aged brass zipper',[.42,.30,.17],.43,.67),tape=newMat('Reza | dark zipper tape',[.12,.074,.035],.87),welt=newMat('Reza | duck pocket welts',[.30,.19,.10],.86),pull=newMat('Reza | zipper pull',[.53,.39,.24],.45,.65),label=newMat('Reza | small autsura woven logotype',[.67,.55,.36],.9);
function meshPrimitive(positions,indices,uv,weights,material){const p=Float32Array.from(positions),n=new Float32Array(p.length);for(let i=0;i<indices.length;i+=3){let a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3,u=sub(Array.from(p.slice(b,b+3)),Array.from(p.slice(a,a+3))),v=sub(Array.from(p.slice(c,c+3)),Array.from(p.slice(a,a+3))),w=cross(u,v);for(let j of [a,b,c])for(let k=0;k<3;k++)n[j+k]+=w[k];}const welded=new Map();for(let i=0;i<p.length;i+=3){let k=[p[i],p[i+1],p[i+2]].map(v=>Math.round(v*100000)).join(',');let w=welded.get(k)??[0,0,0];for(let c=0;c<3;c++)w[c]+=n[i+c];welded.set(k,w);}for(let i=0;i<n.length;i+=3){let k=[p[i],p[i+1],p[i+2]].map(v=>Math.round(v*100000)).join(',');n.set(norm(welded.get(k)),i);}
 const ji=new Uint8Array(p.length/3*4),ws=new Float32Array(ji.length);for(let i=0;i<p.length/3;i++){let w=weights(i);for(let k=0;k<w.length;k++){ji[i*4+k]=w[k][0];ws[i*4+k]=w[k][1];}}
 return {attributes:{POSITION:acc(p,'VEC3',34962,undefined,true),NORMAL:acc(n,'VEC3',34962),TEXCOORD_0:acc(Float32Array.from(uv),'VEC2',34962),JOINTS_0:acc(ji,'VEC4',34962),WEIGHTS_0:acc(ws,'VEC4',34962)},indices:acc((p.length/3>65535?Uint32Array:Uint16Array).from(indices),'SCALAR',34963),material};}
function addMesh(name,ps){let mesh=g.meshes.length;g.meshes.push({name,primitives:ps});let node=g.nodes.length;g.nodes.push({name,mesh,skin:0});g.nodes[g.scenes[0].nodes[0]].children.push(node);}
const parent=g.nodes[g.scenes[0].nodes[0]];parent.children=parent.children.filter(i=>![0,1,5].includes(g.nodes[i].mesh));
g.meshes[2].primitives=g.meshes[2].primitives.filter(p=>p.material!==15);
// Derive scalp radius from the actual transformed head in angular bins, not a generic sphere.
const head=ar(find('FacePeach').attributes.POSITION),center=[0,1.415,-.022],A=160,B=100,bins=Array.from({length:A*B},()=>[]),scalp=[];
for(let i=0;i<head.length;i+=3){let p=Array.from(head.slice(i,i+3)),d=sub(p,center),r=Math.hypot(...d);if(r<.12)continue;let phi=(Math.atan2(d[0],d[2])+Math.PI*2)%(Math.PI*2),theta=Math.acos(clamp(d[1]/r,-1,1));let a=Math.floor(phi/(2*Math.PI)*A)%A,b=clamp(Math.floor(theta/Math.PI*B),0,B-1);let row={d:mul(d,1/r),r};bins[b*A+a].push(row);scalp.push(row);}
function radius(t,p){let d=[Math.sin(t)*Math.sin(p),Math.cos(t),Math.sin(t)*Math.cos(p)],a=((Math.floor(p/(2*Math.PI)*A)%A)+A)%A,b=clamp(Math.floor(t/Math.PI*B),0,B-1),best=[];for(let k=-3;k<=3;k++)for(let j=-5;j<=5;j++){let b2=b+k;if(b2<0||b2>=B)continue;for(const q of bins[b2*A+(a+j+A)%A])best.push([dot(q.d,d),q.r]);}if(best.length<5){for(const q of scalp)best.push([dot(q.d,d),q.r]);}best.sort((l,r)=>r[0]-l[0]);let top=best.slice(0,10),sum=0,w=0;for(const [cos,r] of top){const a=1/(1e-5+1-cos);sum+=a*r;w+=a;}return sum/w;}
const Hpos=[],Huv=[],Hi=[],S=240,R=128;
const curls=[];
const nc=410,golden=Math.PI*(3-Math.sqrt(5));
for(let i=0;i<nc;i++){let tt=Math.acos(1-(i+.5)/nc*1.34)+.044*(noise(i,72)-.5),p=(i*golden+.30*(noise(i,55)-.5))%(Math.PI*2);let d=[Math.sin(tt)*Math.sin(p),Math.cos(tt),Math.sin(tt)*Math.cos(p)];curls.push({d,t:tt,p,amp:.010+.013*noise(i+90,31),w:.048+.033*noise(i,50)});}
function hairPoint(phi,v){
 phi=((phi%(2*Math.PI))+2*Math.PI)%(2*Math.PI);
 const f=Math.cos(phi),circ=(p,c,w)=>Math.exp(-((Math.atan2(Math.sin(p-c),Math.cos(p-c))/w)**2));
 const front=smooth(.10,.92,f),rear=smooth(.05,.90,-f);
 // Short wavy crop: natural, asymmetric broken fringe and clipped temples.
 let line=1.35+.13*front+.22*rear;
 line+=front*(.015*Math.sin(9*phi+.74)+.007*Math.sin(16*phi-.8));
 line-=.08*circ(phi,1.22,.20)+.08*circ(phi,-1.22,.20); line+=.038*circ(phi,1.52,.20)+.038*circ(phi,-1.52,.20);
 const theta=line*v,p=phi,r=radius(Math.max(.001,theta),p);
 const d=[Math.sin(theta)*Math.sin(p),Math.cos(theta),Math.sin(theta)*Math.cos(p)];
 const crown=1-smooth(.76,1.38,theta), taper=1-smooth(.62,.98,v);
 let bump=0;
 for(const c of curls){const dist=1-dot(d,c.d);if(dist>.024)continue;
 const a=(theta-c.t)/c.w,b=Math.atan2(Math.sin(phi-c.p),Math.cos(phi-c.p))*Math.sin(c.t)/c.w;
 const rot=.68+.24*Math.sin(c.p*7),u=a*Math.cos(rot)-b*Math.sin(rot),w=a*Math.sin(rot)+b*Math.cos(rot);
 const r2=(u*.76)**2+(w+.28*Math.sin(u*1.6))**2;
 const polar=Math.atan2(w,u),rr=Math.sqrt(r2),spiral=.70+.19*Math.sin(polar+1.2+noise(Math.round(c.p*300),97)*4);const coil=Math.exp(-(((rr-spiral)/.41)**2))*(.70+.30*Math.cos(polar-.6));let wave=c.amp*(.66*Math.exp(-r2*1.75)+.48*coil*Math.exp(-r2*.27));
 bump+=wave*.69;
 }
 let vol=.0009+.0070*crown+Math.min(.024,bump*.55+.00075*Math.sin(phi*29+theta*13)*Math.sin(theta*38))*(.1+.9*crown)*taper;
 return add(center,mul(d,r+vol-.0075*smooth(.80,1,v)));
}
for(let j=0;j<=R;j++)for(let i=0;i<=S;i++){let u=i/S,v=j/R,p=hairPoint(u*Math.PI*2,v);Hpos.push(...p);Huv.push(u,v);}
for(let j=0;j<R;j++)for(let i=0;i<S;i++){let a=j*(S+1)+i,b=a+1,c=a+S+1,d=c+1;Hi.push(a,c,b,b,c,d);}
let sampleCross=cross(sub(Hpos.slice(3,6),Hpos.slice(0,3)),sub(Hpos.slice((S+1)*3,(S+2)*3),Hpos.slice(0,3)));if(dot(sampleCross,sub(Hpos.slice(0,3),center))<0){/* winding checked below */}
let ai=Hi[3*(S*30+22)],bi=Hi[3*(S*30+22)+1],ci=Hi[3*(S*30+22)+2],va=Hpos.slice(ai*3,ai*3+3),vb=Hpos.slice(bi*3,bi*3+3),vc=Hpos.slice(ci*3,ci*3+3);if(dot(cross(sub(vb,va),sub(vc,va)),sub(va,center))<0)for(let i=0;i<Hi.length;i+=3)[Hi[i+1],Hi[i+2]]=[Hi[i+2],Hi[i+1]];
const hairPrims=[meshPrimitive(Hpos,Hi,Huv,()=>[[2,1]],15)];
const scalpPrim=find('FacePeach'),scalpColors=Float32Array.from(ar(scalpPrim.attributes.COLOR_0)),scalpXYZ=ar(scalpPrim.attributes.POSITION),cstride=ncomp[g.accessors[scalpPrim.attributes.COLOR_0].type];
for(let i=0;i<scalpXYZ.length/3;i++){let q=sub(Array.from(scalpXYZ.subarray(i*3,i*3+3)),center),r=Math.hypot(...q);if(r<.13)continue;let a=Math.atan2(q[0],q[2]),t=Math.acos(clamp(q[1]/r,-1,1)),f=Math.cos(a),front=smooth(.10,.92,f),rear=smooth(.05,.90,-f);
 let upper=hairLine(a), lower=upper+.39*(1-front)+.042*front;
 let amount=1-smooth(upper-.025,lower,t);
 if(amount<.002)continue;
 let n=noise(Math.round(scalpXYZ[i*3]*6000),Math.round(scalpXYZ[i*3+1]*7000+scalpXYZ[i*3+2]*9000));
 let fader=clamp(amount);for(let k=0;k<3;k++)scalpColors[i*cstride+k]=mix(scalpColors[i*cstride+k],[.025,.016,.011][k]*(.96+.08*n),fader);
}
acc(scalpColors,g.accessors[scalpPrim.attributes.COLOR_0].type,34962,scalpPrim.attributes.COLOR_0);
function orientTri(p,ix){for(let i=0;i<ix.length;i+=3){let a=p.slice(ix[i]*3,ix[i]*3+3),b=p.slice(ix[i+1]*3,ix[i+1]*3+3),c=p.slice(ix[i+2]*3,ix[i+2]*3+3),n=cross(sub(b,a),sub(c,a));if(Math.hypot(...n)<1e-9)continue;if(dot(n,sub(a,center))<0)for(let k=0;k<ix.length;k+=3)[ix[k+1],ix[k+2]]=[ix[k+2],ix[k+1]];break;}}
function hairLine(phi){phi=((phi%(2*Math.PI))+2*Math.PI)%(2*Math.PI);let f=Math.cos(phi),front=smooth(.10,.92,f),rear=smooth(.05,.90,-f),circ=(p,c,w)=>Math.exp(-((Math.atan2(Math.sin(p-c),Math.cos(p-c))/w)**2));return 1.35+.13*front+.22*rear+front*(.015*Math.sin(9*phi+.74)+.007*Math.sin(16*phi-.8))-.08*circ(phi,1.22,.20)-.08*circ(phi,-1.22,.20)+.038*circ(phi,1.52,.20)+.038*circ(phi,-1.52,.20);}
function hairAt(phi,theta){
 const u=((phi/(2*Math.PI))%1+1)%1*S,v=clamp(theta/hairLine(phi),0,.995)*R,i=Math.floor(u),j=Math.floor(v),fx=u-i,fy=v-j;
 const a=Hpos.slice((j*(S+1)+i)*3,(j*(S+1)+i)*3+3),b=Hpos.slice((j*(S+1)+i+1)*3,(j*(S+1)+i+1)*3+3),c=Hpos.slice(((j+1)*(S+1)+i)*3,((j+1)*(S+1)+i)*3+3),d=Hpos.slice(((j+1)*(S+1)+i+1)*3,((j+1)*(S+1)+i+1)*3+3);
 return a.map((x,k)=>mix(mix(x,b[k],fx),mix(c[k],d[k],fx),fy));
}
const cp=[],cu=[],ci2=[],cc=3050,golden2=Math.PI*(3-Math.sqrt(5));
let curlsMade=0;
for(let l=0;l<cc;l++){
 const theta=Math.acos(1-(l+.5)/cc*1.18)+.021*(noise(l,701)-.5),phi=(l*golden2+.13*(noise(l,702)-.5))%(2*Math.PI),fraction=theta/hairLine(phi);
 const f=Math.cos(phi),cutoff=.945+.025*smooth(.18,.90,f);if(fraction>cutoff||theta<.045)continue;
 const taper=1-smooth(.60,.96,fraction),loopSamples=fraction>.78?12:19,sides=fraction>.78?4:5,size=(.024+.023*noise(l,73))*(.25+.75*taper),phase=noise(l,84)*2*Math.PI,span=6.7+noise(l,123)*4.5,dir=noise(l,31)>.28?1:-1;
 const row=[];
 for(let i=0;i<=loopSamples;i++){
   let u=i/loopSamples,a=phase+u*span*dir,rad=size*(1.0-.61*u)*(1+.13*Math.sin(2.5*a+phase)),th=theta+rad*Math.cos(a),ph=phi+rad*Math.sin(a)/Math.max(.19,Math.sin(theta));
   const point=hairAt(ph,Math.min(th,hairLine(ph)*.975)),normal=norm(sub(point,center));
   const lift=(-.0024+.0100*Math.sin(Math.PI*u)**.71)*(.26+.74*taper)-.0024*(1-Math.sin(Math.PI*u));
   row.push({p:add(point,mul(normal,lift)),n:normal});
 }
 const start=cp.length/3;
 for(let i=0;i<=loopSamples;i++){
   let u=i/loopSamples,{p,n}=row[i],t=norm(sub(row[Math.min(loopSamples,i+1)].p,row[Math.max(0,i-1)].p)),side=norm(cross(t,n)),up=norm(cross(side,t)),r=(.00042+(.0021+.0011*noise(l,912))*Math.sin(Math.PI*u)**.55)*(.20+.80*taper);
   for(let j=0;j<sides;j++){let a=j/sides*2*Math.PI;let v=add(p,add(mul(side,r*Math.cos(a)),mul(up,r*.82*Math.sin(a))));cp.push(...v);cu.push((j/sides)*.10+noise(l,399)*.85,.10+u*.46);}
   if(i>0)for(let j=0;j<sides;j++){let a=start+(i-1)*sides+j,b=start+(i-1)*sides+(j+1)%sides,c=start+i*sides+j,d=start+i*sides+(j+1)%sides;ci2.push(a,c,b,b,c,d);}
 }
 curlsMade++;
}
const curlMaterial=g.materials.length;g.materials.push(structuredClone(g.materials[15]));g.materials[curlMaterial].name='Reza | dense sculpted curl clumps';setPBR(curlMaterial,'reza_curly_fiber_directional',[31,25,22],.62,'strand',1.50);
g.materials[curlMaterial].doubleSided=true;
hairPrims.push(meshPrimitive(cp,ci2,cu,()=>[[2,1]],curlMaterial));console.log('Dense curl clumps',curlsMade,'vertices',cp.length/3);
addMesh('Reza | dense sculpted tight curls with fade',hairPrims);
// Fit trims on the posed garment's original surface using nearest real weighted shell vertices.
const shellRows=torso.map(p=>({pos:ar(p.attributes.POSITION),ji:ar(p.attributes.JOINTS_0),ws:ar(p.attributes.WEIGHTS_0),ix:ar(p.indices)}));
const grid=new Map(),cell=.018;for(const shell of shellRows){let {pos,ix}=shell;for(let k=0;k<ix.length;k+=3){let ids=[ix[k],ix[k+1],ix[k+2]],p=ids.map(i=>Array.from(pos.subarray(i*3,i*3+3)));if(p.every(a=>a[2]<.04)||p.every(a=>Math.abs(a[0])>.2))continue;let minX=Math.floor(Math.min(...p.map(a=>a[0]))/cell),maxX=Math.floor(Math.max(...p.map(a=>a[0]))/cell),minY=Math.floor(Math.min(...p.map(a=>a[1]))/cell),maxY=Math.floor(Math.max(...p.map(a=>a[1]))/cell);for(let x=minX;x<=maxX;x++)for(let y=minY;y<=maxY;y++){let key=x+':'+y;if(!grid.has(key))grid.set(key,[]);grid.get(key).push({shell,ids,p});}}}
function lookup(x,y){
 let best=null,nearest=null;
 for(const {shell,ids,p} of grid.get(Math.floor(x/cell)+':'+Math.floor(y/cell))??[]){let {ji,ws}=shell;
  if(p.every(a=>a[2]<.04)||x<Math.min(...p.map(a=>a[0]))-.0001||x>Math.max(...p.map(a=>a[0]))+.0001||y<Math.min(...p.map(a=>a[1]))-.0001||y>Math.max(...p.map(a=>a[1]))+.0001)continue;
  let [a,b,c]=p,det=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(det)<1e-12)continue;
  let u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/det,v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/det,w=1-u-v;
  if(Math.min(u,v,w)<-.002)continue;let bcs=[u,v,w],z=u*a[2]+v*b[2]+w*c[2];if(best&&z<=best.z)continue;
  let weights=new Map();for(let i=0;i<3;i++)for(let q=0;q<4;q++){let j=ji[4*ids[i]+q];weights.set(j,(weights.get(j)??0)+Math.max(0,bcs[i])*ws[4*ids[i]+q]);}let rows=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=rows.reduce((a,b)=>a+b[1],0);
  best={z,w:rows.map(([j,v])=>[j,v/sum])};
 }
 if(best)return [best.z,best.w];
 for(const {pos,ji,ws} of shellRows)for(let i=0;i<pos.length;i+=3){if(pos[i+2]<.04)continue;let d=(x-pos[i])**2+(y-pos[i+1])**2;if(!nearest||d<nearest.d){let k=i/3;nearest={d,z:pos[i+2],w:Array.from({length:4},(_,q)=>[ji[4*k+q],ws[4*k+q]]).filter(q=>q[1]>0)};}}
 if(nearest.d>.00012)throw Error('Trim beyond actual garment shell '+[x,y,nearest.d]);return [nearest.z,nearest.w];
}
function mergeTrims(prims){
 const groups=new Map();for(const p of prims){if(!groups.has(p.material))groups.set(p.material,[]);groups.get(p.material).push(p);}
 const rs=[];for(const [material,ps] of groups){if(ps.length===1){rs.push(ps[0]);continue;}
 let count=0;for(const p of ps)count+=g.accessors[p.attributes.POSITION].count;
 const positions=new Float32Array(count*3),normals=new Float32Array(count*3),uv=new Float32Array(count*2),joints=new Uint8Array(count*4),weights=new Float32Array(count*4);let cursor=0,indices=[];
 for(const p of ps){let a=p.attributes;positions.set(ar(a.POSITION),cursor*3);normals.set(ar(a.NORMAL),cursor*3);uv.set(ar(a.TEXCOORD_0),cursor*2);joints.set(ar(a.JOINTS_0),cursor*4);weights.set(ar(a.WEIGHTS_0),cursor*4);for(const i of ar(p.indices))indices.push(i+cursor);cursor+=g.accessors[a.POSITION].count;}
 rs.push({attributes:{POSITION:acc(positions,'VEC3',34962,undefined,true),NORMAL:acc(normals,'VEC3',34962),TEXCOORD_0:acc(uv,'VEC2',34962),JOINTS_0:acc(joints,'VEC4',34962),WEIGHTS_0:acc(weights,'VEC4',34962)},indices:acc((count>65535?Uint32Array:Uint16Array).from(indices),'SCALAR',34963),material});
 }return rs;
}
function ribbon(points,width,material,offset=.0035){let p=[],uv=[],ix=[],ws=[];for(let i=0;i<points.length;i++){const prev=points[Math.max(0,i-1)],next=points[Math.min(points.length-1,i+1)],d=norm([next[0]-prev[0],next[1]-prev[1],0]);for(const sign of [-1,1]){let x=points[i][0]-sign*d[1]*width/2,y=points[i][1]+sign*d[0]*width/2,[z,w]=lookup(x,y);p.push(x,y,z+offset);uv.push((sign+1)/2,i/Math.max(1,points.length-1));ws.push(w);}if(i>0){let a=2*i-2,b=a+1,c=a+2,d=a+3;ix.push(a,b,c,b,d,c);}}let prim=meshPrimitive(p,ix,uv,i=>ws[i],material);g.materials[material].doubleSided=true;return prim;}
const line=(a,b,n)=>Array.from({length:n},(_,i)=>[mix(a[0],b[0],i/(n-1)),mix(a[1],b[1],i/(n-1))]);
function collarFlap(side){
 const p=[],u=[],w=[],ix=[],U=18,V=22;
 // tapered fold with outward pointed corner, draped over the existing neck band and shoulder.
 const innerTop=[side*.035,1.145],outerTop=[side*.099,1.132],innerLow=[side*.021,1.103],outerLow=[side*.111,1.071];
 for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){
   let a=i/U,b=j/V,x=mix(mix(innerTop[0],outerTop[0],a),mix(innerLow[0],outerLow[0],a),b),y=mix(mix(innerTop[1],outerTop[1],a),mix(innerLow[1],outerLow[1],a),b),[z,weights]=lookup(x,y);
   const lift=.0038+.007*Math.sin(Math.PI*a)*Math.sin(Math.PI*b)+.002*b*a;
   p.push(x,y,z+lift);u.push(a,b);w.push(weights);
 }
 for(let j=0;j<V;j++)for(let i=0;i<U;i++){let a=j*(U+1)+i,b=a+1,c=a+U+1,d=c+1;if(side>0)ix.push(a,c,b,b,c,d);else ix.push(a,b,c,b,d,c);}
 g.materials[collarMat].doubleSided=true;return meshPrimitive(p,ix,u,i=>w[i],collarMat);
}
const labelTexture=texture('autsura_woven_label',fs.readFileSync(dir+'/autsura-label.png'));g.materials[label].pbrMetallicRoughness={baseColorFactor:[1,1,1,1],baseColorTexture:{index:labelTexture},metallicFactor:0,roughnessFactor:.94};
function labelPatch(){
 let P=[],UV=[],W=[],I=[],N=7;
 for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){let u=i/N,v=j/N,x=mix(.062,.103,u),y=mix(1.046,1.034,v),[z,w]=lookup(x,y);P.push(x,y,z+.0032);UV.push(u,v);W.push(w);}
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){let a=j*(N+1)+i,b=a+1,c=a+N+1,d=c+1;I.push(a,c,b,b,c,d);}g.materials[label].doubleSided=true;return meshPrimitive(P,I,UV,i=>W[i],label);
}
let details=[ribbon(line([0,.712],[0,1.119],72),.019,tape,.0020),ribbon(line([0,.717],[0,1.115],78),.005,zipper,.0033),collarFlap(-1),collarFlap(1)];
for(let y=.719;y<1.115;y+=.0085)details.push(ribbon([[-.0043,y],[.0043,y]],.003,zipper,.0047));
// Left breast horizontal zipper and small label just above it.
details.push(ribbon(line([.045,1.011],[.145,1.011],25),.014,tape,.0033),ribbon(line([.046,1.011],[.144,1.011],25),.004,zipper,.0049),ribbon([[.134,1.006],[.144,.998]],.006,pull,.006));
for(let x=.049;x<.142;x+=.008)details.push(ribbon([[x,1.008],[x,1.014]],.0025,zipper,.0055));
details.push(ribbon(line([-.009,1.077],[-.016,1.095],8),.010,pull,.005),labelPatch());
const stitch=newMat('Reza | triple stitched golden brown thread',[.49,.32,.14],.93);
const edgeMat=newMat('Reza | subtle jacket seam',[.24,.13,.055],.92);
for(let side of [-1,1]){
  details.push(ribbon(line([side*.014,.731],[side*.014,1.102],65),.0018,edgeMat,.0029));
  for(let y=.743;y<1.10;y+=.010)details.push(ribbon([[side*.016,y],[side*.016,y+.0045]],.0013,stitch,.0033));
}
details.push(ribbon(line([.037,1.014],[.037,.957],14),.0019,stitch,.0025),ribbon(line([.037,.957],[.149,.957],23),.0019,stitch,.0025),ribbon(line([.149,.957],[.149,1.014],14),.0019,stitch,.0025));
const snapMaterial=newMat('Reza | antique brass snap fasteners',[.31,.21,.105],.46,.63);
function snapFromVertex(target,filter,radius){
 let best=null;
 for(const p of torso){let P=ar(p.attributes.POSITION),N=ar(p.attributes.NORMAL),J=ar(p.attributes.JOINTS_0),W=ar(p.attributes.WEIGHTS_0);for(let i=0;i<P.length/3;i++){let q=Array.from(P.subarray(i*3,i*3+3));if(!filter(q))continue;let d=dot(sub(q,target),sub(q,target));if(!best||d<best.d){best={d,p:q,n:norm(Array.from(N.subarray(i*3,i*3+3))),w:Array.from({length:4},(_,k)=>[J[i*4+k],W[i*4+k]]).filter(a=>a[1]>0)};}}}
 if(!best)throw Error('No snap host');
 const p=[],uv=[],ix=[],n=best.n,t=norm(cross(n,[0,1,.13])),u=norm(cross(n,t)),N=20;
 const rings=[[.79*radius,.0005],[radius,.0012],[.90*radius,.0024],[0,.0028]];
 for(let j=0;j<rings.length;j++)for(let i=0;i<=N;i++){const a=i/N*2*Math.PI,[r,h]=rings[j];p.push(...add(best.p,add(mul(n,h),add(mul(t,r*Math.cos(a)),mul(u,r*Math.sin(a))))));uv.push(i/N,j/3);}
 for(let j=0;j<3;j++)for(let i=0;i<N;i++){let a=j*(N+1)+i,b=a+1,c=a+N+1,d=c+1;ix.push(a,b,c,b,d,c);}
 g.materials[snapMaterial].doubleSided=true;return meshPrimitive(p,ix,uv,()=>best.w,snapMaterial);
}
for(let side of [-1,1]){
 details.push(snapFromVertex([side*.41,.675,.045],q=>side*q[0]>.34&&q[1]<.75&&q[2]>.01,.0047));
 details.push(snapFromVertex([side*.16,.730,-.07],q=>side*q[0]>.13&&side*q[0]<.21&&q[1]<.79&&q[2]<-.025,.0049));
}
addMesh('Reza | Detroit folded collar chest zipper welt pockets and topstitch',mergeTrims(details));
const denimSeam=newMat('Reza | black denim raised felled seam',[.035,.032,.029],.93);
const denimThread=newMat('Reza | charcoal contrast denim stitch',[.155,.145,.132],.93);
const pocketMat=newMat('Reza | washed back pocket piping',[.060,.055,.053],.94);
const pantData={pos:ar(pant.attributes.POSITION),ji:ar(pant.attributes.JOINTS_0),ws:ar(pant.attributes.WEIGHTS_0),ix:ar(pant.indices)};
const triBins={};for(const axis of [0,2]){const axes=axis===0?[2,1]:[0,1],rows=[],{pos,ix}=pantData;for(let k=0;k<ix.length;k+=3){let ids=[ix[k],ix[k+1],ix[k+2]],p=ids.map(i=>Array.from(pos.subarray(i*3,i*3+3))),a=p.map(q=>[q[axes[0]],q[axes[1]]]);rows.push({ids,p,a,mi:Math.min(...a.map(q=>q[0])),ma:Math.max(...a.map(q=>q[0])),lo:Math.min(...a.map(q=>q[1])),hi:Math.max(...a.map(q=>q[1]))});}triBins[axis]=rows;}
function pantHit(axis,sign,u,v){
 const {pos,ji,ws,ix}=pantData,axes=axis===0?[2,1]:[0,1];let best=null;
 for(const {ids,p,a,mi,ma,lo,hi} of triBins[axis]){
    if(u<mi-.00001||u>ma+.00001||v<lo-.00001||v>hi+.00001)continue;
    const [aa,bb,cc]=a,det=(bb[1]-cc[1])*(aa[0]-cc[0])+(cc[0]-bb[0])*(aa[1]-cc[1]);if(Math.abs(det)<1e-11)continue;
    let w0=((bb[1]-cc[1])*(u-cc[0])+(cc[0]-bb[0])*(v-cc[1]))/det,w1=((cc[1]-aa[1])*(u-cc[0])+(aa[0]-cc[0])*(v-cc[1]))/det,w2=1-w0-w1;
    if(Math.min(w0,w1,w2)<-.0002)continue;
    let bc=[w0,w1,w2],h=bc.reduce((s,w,i)=>s+w*p[i][axis],0);if(best&&sign*h<=sign*best.h)continue;
    let weights=new Map();for(let i=0;i<3;i++)for(let q=0;q<4;q++){let j=ji[4*ids[i]+q];weights.set(j,(weights.get(j)??0)+Math.max(0,bc[i])*ws[4*ids[i]+q]);}
    let rr=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,4),total=rr.reduce((s,q)=>s+q[1],0);best={h,w:rr.map(([j,w])=>[j,w/total])};
 }
 return best;
}
function pantRibbon(axis,sign,pts,width,material,offset=.0017){
 const p=[],ix=[],uv=[],ws=[];
 for(let i=0;i<pts.length;i++){
   let prev=pts[Math.max(0,i-1)],next=pts[Math.min(pts.length-1,i+1)],d=norm([next[0]-prev[0],next[1]-prev[1],0]);
   for(let s of [-1,1]){
      let u=pts[i][0]-s*d[1]*width/2,v=pts[i][1]+s*d[0]*width/2,hit=pantHit(axis,sign,u,v);
      if(!hit)return null;
      let q=axis===0?[hit.h+sign*offset,v,u]:[u,v,hit.h+sign*offset];p.push(...q);ws.push(hit.w);uv.push((s+1)/2,i/Math.max(1,pts.length-1));
   }
   if(i>0){let a=2*i-2,b=a+1,c=a+2,d=a+3;ix.push(a,b,c,b,d,c);}
 }
 g.materials[material].doubleSided=true;
 return meshPrimitive(p,ix,uv,i=>ws[i],material);
}
const dseams=[];
const put=p=>{if(p)dseams.push(p);};
for(let s of [-1,1]){
  // lateral felled seam: true outside of each leg, follows exact cloth contour
  put(pantRibbon(0,s,line([-.014,.282],[-.014,.693],75),.006,denimSeam,.0012));
  for(let y=.294;y<.685;y+=.013)put(pantRibbon(0,s,[[-.009,y],[-.009,y+.0065]],.0016,denimThread,.0024));
  // pocket openings and rear patch pocket piping, just under the bomber hem
  put(pantRibbon(2,1,line([s*.052,.687],[s*.137,.644],24),.005,denimSeam,.0018));
  const pocket=[[s*.045,.684],[s*.139,.684],[s*.135,.604],[s*.092,.586],[s*.050,.604],[s*.045,.684]];
  for(let i=1;i<pocket.length;i++){
    put(pantRibbon(2,-1,line(pocket[i-1],pocket[i],12),.004,pocketMat,.0018));
    for(let t=.10;t<.9;t+=.19)put(pantRibbon(2,-1,line([mix(pocket[i-1][0],pocket[i][0],t),mix(pocket[i-1][1],pocket[i][1],t)],[mix(pocket[i-1][0],pocket[i][0],t+.06),mix(pocket[i-1][1],pocket[i][1],t+.06)],3),.0015,denimThread,.0025));
  }
  // front and rear hem topstitch, aligned above the existing sock cuff.
  
}
function hemRing(side,material){
 const {pos,ix,ji,ws}=pantData;const axisCenter=side*.105,y=.283,seg=[];
 for(let k=0;k<ix.length;k+=3){const ids=[ix[k],ix[k+1],ix[k+2]],q=ids.map(i=>Array.from(pos.subarray(i*3,i*3+3)));if(q.some(v=>side*v[0]<.015)||q.every(v=>v[1]<y)||q.every(v=>v[1]>y))continue;const pts=[];
   for(let e=0;e<3;e++){let a=q[e],b=q[(e+1)%3];if((a[1]-y)*(b[1]-y)>0||Math.abs(b[1]-a[1])<1e-9)continue;let t=(y-a[1])/(b[1]-a[1]);if(t>=0&&t<=1){let bc=[0,0,0];bc[e]=1-t;bc[(e+1)%3]=t;pts.push({p:[mix(a[0],b[0],t),mix(a[2],b[2],t)],bc});}}
   if(pts.length>=2)seg.push({pts,ids});
 }
 let positions=[],uv=[],indices=[],weights=[];
 for(let i=0;i<=80;i++){let phi=i/80*2*Math.PI,d=[Math.cos(phi),Math.sin(phi)],best=null;
  for(const {pts,ids} of seg){let a=[pts[0].p[0]-axisCenter,pts[0].p[1]],b=[pts[1].p[0]-axisCenter,pts[1].p[1]],e=[b[0]-a[0],b[1]-a[1]],det=d[1]*e[0]-d[0]*e[1];if(Math.abs(det)<1e-10)continue;let t=(a[1]*d[0]-a[0]*d[1])/det;if(t<0||t>1)continue;let x=a[0]+t*e[0],z=a[1]+t*e[1],r=x*d[0]+z*d[1];if(r<=0||best&&r<=best.r)continue;const bc=pts[0].bc.map((v,i)=>mix(v,pts[1].bc[i],t));let m=new Map();for(let n=0;n<3;n++)for(let h=0;h<4;h++){let j=ji[4*ids[n]+h];m.set(j,(m.get(j)??0)+bc[n]*ws[4*ids[n]+h]);}let ww=[...m].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=ww.reduce((s,q)=>s+q[1],0);best={r,w:ww.map(([j,w])=>[j,w/sum])};}
  if(!best)return null;
  for(let j of [-1,1]){positions.push(axisCenter+d[0]*(best.r+.0014),y+j*.0013,d[1]*(best.r+.0014));uv.push(i/80,(j+1)/2);weights.push(best.w);}
  if(i>0){const a=2*i-2,b=a+1,c=a+2,d=a+3;indices.push(a,b,c,b,d,c);}
 }g.materials[material].doubleSided=true;return meshPrimitive(positions,indices,uv,i=>weights[i],material);
}
for(let s of [-1,1])put(hemRing(s,denimSeam));
// raised back pocket surface (weighted to the actual denim skin), with original outline above it
const pocketPanel=structuredClone(g.materials[16]);pocketPanel.name='Reza | denim patch pockets';pocketPanel.pbrMetallicRoughness.baseColorFactor=[.67,.66,.66,1];let pm=g.materials.length;g.materials.push(pocketPanel);g.materials[pm].doubleSided=true;
for(let side of [-1,1]){
  const P=[],U=[],W=[],I=[],N=14,M=16;
  for(let j=0;j<=M;j++){let v=j/M;for(let i=0;i<=N;i++){let u=i/N,x=side*mix(.050,.135,u),y=mix(.591+.019*Math.abs(u-.5)*2,.685,v),h=pantHit(2,-1,x,y);
    if(!h)throw Error('pocket panel does not fit');P.push(x,y,h.h-.0010);U.push(u*.35,v*.45);W.push(h.w);
  }}
  for(let j=0;j<M;j++)for(let i=0;i<N;i++){let a=j*(N+1)+i,b=a+1,c=a+N+1,d=c+1;if(side>0)I.push(a,c,b,b,c,d);else I.push(a,b,c,b,d,c);}
  put(meshPrimitive(P,I,U,i=>W[i],pm));
}
if(dseams.length<35)throw Error('Incomplete denim seam fit '+dseams.length);
addMesh('Reza | weighted denim outseams and rear pockets',mergeTrims(dseams));
console.log('Fitted denim seam primitives',dseams.length);
// Scene and node identities, rig stays byte-identical. Existing Bento files are never edited.
g.scenes[0].name='Reza character studio';g.meshes[2].name='Reza | sculpted face and native expressions';g.meshes[3].name='Reza | Detroit work jacket';g.meshes[4].name='Reza | suede lace-up boots';
for(const n of g.nodes)if(n.mesh===2)n.name='Reza | face hands trousers';else if(n.mesh===3)n.name='Reza | jacket';else if(n.mesh===4)n.name='Reza | boots';
g.asset.generator='ProjectVideo Reza V6 | faded curls and leather work boots';
g.buffers[0].byteLength=size;let body=Buffer.concat(chunks);let pad=(4-body.length%4)%4;if(pad)body=Buffer.concat([body,Buffer.alloc(pad)]);g.buffers[0].byteLength=body.length;
let js=Buffer.from(JSON.stringify(g));js=Buffer.concat([js,Buffer.alloc((4-js.length%4)%4,32)]);let header=Buffer.alloc(12);header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(12+8+js.length+8+body.length,8);const h1=Buffer.alloc(8),h2=Buffer.alloc(8);h1.writeUInt32LE(js.length);h1.writeUInt32LE(0x4E4F534A,4);h2.writeUInt32LE(body.length);h2.writeUInt32LE(0x004E4942,4);fs.writeFileSync(out,Buffer.concat([header,h1,js,h2,body]));
const receipt={source:src,sourceSha256:crypto.createHash('sha256').update(b).digest('hex'),bones:g.skins[0].joints.length,faceMorphs:g.meshes[2].extras.targetNames,sculpted:changed,newHairVertices:Hpos.length/3,newTrimPrimitives:details.length,materials:g.materials.length,embeddedImages:g.images.length,bytes:fs.statSync(out).size};fs.writeFileSync(dir+'/build-receipt-v8-r2.json',JSON.stringify(receipt,null,2));console.log(receipt);




















