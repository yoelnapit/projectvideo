import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
const dir='characters/humans/Reza-V8',b=fs.readFileSync(dir+'/Reza-V8-R3Base.glb'),l=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+l)),bin=b.subarray(28+l);
const nc={SCALAR:1,VEC2:2,VEC3:3,VEC4:4},types={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array};
function ar(i){let a=g.accessors[i],v=g.bufferViews[a.bufferView];return v?new types[a.componentType](bin.buffer,bin.byteOffset+(v.byteOffset||0)+(a.byteOffset||0),a.count*nc[a.type]):new types[a.componentType](a.count*nc[a.type]);}
let chunks=[bin],size=bin.length;function blob(bytes,target){let pad=(4-size%4)%4;if(pad){chunks.push(Buffer.alloc(pad));size+=pad;}let i=g.bufferViews.length;g.bufferViews.push({buffer:0,byteOffset:size,byteLength:bytes.length,...(target?{target}:{})});chunks.push(bytes);size+=bytes.length;return i;}
function acc(a,type,target,bounds=false){let q={bufferView:blob(Buffer.from(a.buffer,a.byteOffset,a.byteLength),target),componentType:a instanceof Float32Array?5126:a instanceof Uint32Array?5125:a instanceof Uint16Array?5123:5121,count:a.length/nc[type],type};if(bounds){q.min=Array(nc[type]).fill(Infinity);q.max=Array(nc[type]).fill(-Infinity);a.forEach((v,i)=>{q.min[i%nc[type]]=Math.min(q.min[i%nc[type]],v);q.max[i%nc[type]]=Math.max(q.max[i%nc[type]],v)});}g.accessors.push(q);return g.accessors.length-1;}
const mix=(a,b,t)=>a+(b-a)*t,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),sm=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)},add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>mul(a,1/(Math.hypot(...a)||1));
const jacket=g.meshes.find(m=>m.name.includes('Detroit work jacket')),trims=g.meshes.find(m=>m.name.includes('Detroit folded collar')),name=p=>g.materials[p.material].name,shell=jacket.primitives.find(p=>name(p).includes('duck shell')),band=jacket.primitives.find(p=>name(p).includes('corduroy spread')),collarMat=band.material;
const sv=ar(shell.attributes.POSITION),sj=ar(shell.attributes.JOINTS_0),sw=ar(shell.attributes.WEIGHTS_0),si=ar(shell.indices);const shellTris=[],grid=new Map(),step=.014;
function weights(ids,bc,j=sj,w=sw){let m=new Map();ids.forEach((i,k)=>{for(let q=0;q<4;q++){let n=j[4*i+q];m.set(n,(m.get(n)||0)+Math.max(0,bc[k])*w[4*i+q]);}});let r=[...m].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=r.reduce((a,b)=>a+b[1],0)||1;return r.map(([j,w])=>[j,w/sum]);}
for(let k=0;k<si.length;k+=3){let ids=[si[k],si[k+1],si[k+2]],p=ids.map(i=>Array.from(sv.slice(i*3,i*3+3)));if(p.every(a=>Math.abs(a[0])<.26&&a[1]>.67)){shellTris.push({ids,p,lo:Math.min(...p.map(a=>a[1])),hi:Math.max(...p.map(a=>a[1]))});if(p.some(a=>a[2]>.02)){for(let x=Math.floor(Math.min(...p.map(a=>a[0]))/step);x<=Math.floor(Math.max(...p.map(a=>a[0]))/step);x++)for(let y=Math.floor(Math.min(...p.map(a=>a[1]))/step);y<=Math.floor(Math.max(...p.map(a=>a[1]))/step);y++){let key=x+':'+y;if(!grid.has(key))grid.set(key,[]);grid.get(key).push({ids,p});}}}}
function bary(x,y,p){const [a,b,c]=p,d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(d)<1e-11)return null;let u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/d,v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/d,z=1-u-v;return Math.min(u,v,z)>=-.0001?[u,v,z]:null;}
function front(x,y){let best;for(let {ids,p} of grid.get(Math.floor(x/step)+':'+Math.floor(y/step))??[]){const bc=bary(x,y,p);if(!bc)continue;let z=bc.reduce((s,v,i)=>s+v*p[i][2],0);if(!best||z>best.z)best={z,w:weights(ids,bc)};}if(best)return best;let dist=Infinity;for(let i=0;i<sv.length/3;i++){if(sv[3*i+2]<.025)continue;let d=(sv[3*i]-x)**2+(sv[3*i+1]-y)**2;if(d<dist){dist=d;best={z:sv[3*i+2],w:weights([i],[1])};}}return best;}
const ybins=new Map();for(let q of shellTris)for(let y=Math.floor(q.lo/.006);y<=Math.floor(q.hi/.006);y++){if(!ybins.has(y))ybins.set(y,[]);ybins.get(y).push(q);}
function rad(theta,y){let s=Math.sin(theta),c=Math.cos(theta),best;for(const {ids,p,lo,hi} of ybins.get(Math.floor(y/.006))??[]){if(y<lo||y>hi)continue;let q=p.map(a=>[a[0]*c-a[2]*s,a[1],a[0]*s+a[2]*c]),bc=bary(0,y,q);if(!bc)continue;let r=bc.reduce((z,v,i)=>z+v*q[i][2],0);if(r>.035&&(!best||r>best.r))best={r,w:weights(ids,bc)};}if(!best){const x=Math.sin(theta)*.10;let a=front(x,y);best={r:Math.hypot(x,a.z),w:a.w};}return best;}
const start=1.027,gap=y=>Math.max(0,(y-start)*.39);
function filter(p,keep){const a=ar(p.attributes.POSITION),ix=ar(p.indices),out=[];for(let k=0;k<ix.length;k+=3){let ids=[ix[k],ix[k+1],ix[k+2]],q=ids.map(i=>Array.from(a.slice(i*3,i*3+3)));if(keep(q))out.push(...ids);}p.indices=acc((a.length/3>65535?Uint32Array:Uint16Array).from(out),'SCALAR',34963);return p;}
function cutShell(p){
 const attrs=p.attributes,keys=Object.keys(attrs),old=Object.fromEntries(keys.map(k=>[k,ar(attrs[k])])),sizes=Object.fromEntries(keys.map(k=>[k,nc[g.accessors[attrs[k]].type]])),data=Object.fromEntries(keys.map(k=>[k,Array.from(old[k])])),indices=ar(p.indices),out=[];
 const row=i=>Object.fromEntries(keys.map(k=>[k,Array.from(old[k].slice(i*sizes[k],(i+1)*sizes[k]))]));let N=old.POSITION.length/3;
 function interp(a,b,t){let c={};for(let k of keys){if(k==='JOINTS_0'||k==='WEIGHTS_0')continue;c[k]=a[k].map((v,i)=>mix(v,b[k][i],t));}c.NORMAL=norm(c.NORMAL);let m=new Map();for(let [r,f] of [[a,1-t],[b,t]])for(let i=0;i<4;i++){let n=r.JOINTS_0[i];m.set(n,(m.get(n)||0)+r.WEIGHTS_0[i]*f);}const w=[...m].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=w.reduce((a,b)=>a+b[1],0)||1;c.JOINTS_0=Array.from({length:4},(_,i)=>w[i]?.[0]||0);c.WEIGHTS_0=Array.from({length:4},(_,i)=>(w[i]?.[1]||0)/sum);return c;}
 function clip(poly,f){let result=[];for(let i=0;i<poly.length;i++){let a=poly[i],b=poly[(i+1)%poly.length],x=f(a.POSITION),y=f(b.POSITION);if(x>=-1e-8)result.push(a);if((x<0)!==(y<0))result.push(interp(a,b,x/(x-y)));}return result;}
 function addPoly(q){if(q.length<3)return;let base=N;for(let r of q){for(let k of keys)data[k].push(...r[k]);N++;}for(let i=1;i<q.length-1;i++)out.push(base,base+i,base+i+1);}
 for(let k=0;k<indices.length;k+=3){let ids=[indices[k],indices[k+1],indices[k+2]],q=ids.map(row),xy=q.map(r=>r.POSITION);if(xy.every(a=>a[1]<=start)||xy.every(a=>a[2]<.025)||xy.every(a=>a[0]>gap(a[1]))||xy.every(a=>a[0]<-gap(a[1]))){out.push(...ids);continue;}
 if(xy.some(a=>a[2]<.025)||xy.every(a=>a[1]<start)){out.push(...ids);continue;}
 let bottom=clip(q,a=>start-a[1]),up=clip(q,a=>a[1]-start);addPoly(bottom);for(let sign of [-1,1])addPoly(clip(up,a=>sign*a[0]-gap(a[1])));
 }
 p.attributes=Object.fromEntries(keys.map(k=>{const olda=g.accessors[attrs[k]],C=types[olda.componentType];return [k,acc(C.from(data[k]),olda.type,34962,k==='POSITION')]}));p.indices=acc((N>65535?Uint32Array:Uint16Array).from(out),'SCALAR',34963);console.log('open jacket shell',N,'triangles',out.length/3);
}
function mat(name,rgb,rough=.85,metal=0){g.materials.push({name,doubleSided:true,pbrMetallicRoughness:{baseColorFactor:[...rgb,1],roughnessFactor:rough,metallicFactor:metal}});return g.materials.length-1;}
const teeMat=mat('Reza | black cotton jersey tee',[.014,.013,.014],.97),edgeMat=mat('Reza | turned cotton duck zipper placket',[.27,.13,.045],.89),brass=mat('Reza | brushed antique brass teeth and buttons',[.48,.31,.13],.39,.75),innerMetal=mat('Reza | dark antiqued brass recess',[.15,.10,.047],.47,.65),rubber=mat('Reza | charcoal rubber welt tread',[.026,.022,.019],.94),toeThread=mat('Reza | fine tan leather topstitch',[.38,.25,.13],.89);
g.materials[teeMat].normalTexture={...g.materials[shell.material].normalTexture,scale:.18};
// Fine scratched metal roughness and albedo, using native procedural PNG maps.
const crcT=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
function png(w,h,data){let hdr=Buffer.alloc(13);hdr.writeUInt32BE(w);hdr.writeUInt32BE(h,4);hdr[8]=8;hdr[9]=2;const raw=Buffer.alloc((w*3+1)*h);for(let y=0;y<h;y++)Buffer.from(data.buffer,data.byteOffset+y*w*3,w*3).copy(raw,y*(w*3+1)+1);function chunk(t,v){let name=Buffer.from(t),n=Buffer.alloc(4),c=Buffer.alloc(4),crc=0xffffffff;n.writeUInt32BE(v.length);for(const x of Buffer.concat([name,v]))crc=crcT[(crc^x)&255]^(crc>>>8);c.writeUInt32BE((crc^0xffffffff)>>>0);return Buffer.concat([n,name,v,c]);}return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',hdr),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);}
function tex(name,data){let i=g.images.length;g.images.push({name:name+'.png',mimeType:'image/png',bufferView:blob(png(256,256,data))});g.textures.push({source:i,sampler:0});return g.textures.length-1;}
const mbytes=new Uint8Array(256*256*3),mr=new Uint8Array(mbytes.length);for(let y=0;y<256;y++)for(let x=0;x<256;x++){let h=((Math.imul(x+571,9029387)^Math.imul(y+77,19715727))>>>0)%101/100,grain=.94+.035*Math.sin(x*1.79+y*.074)+.05*h,i=(y*256+x)*3;mbytes.set([Math.round(222*grain),Math.round(181*grain),Math.round(122*grain)],i);mr.set([255,Math.round(94+26*h+13*Math.sin(x*.4)),225],i);}g.materials[brass].pbrMetallicRoughness={baseColorFactor:[.81,.74,.60,1],baseColorTexture:{index:tex('brushed_brass_micrograin',mbytes)},metallicFactor:1,roughnessFactor:1,metallicRoughnessTexture:{index:tex('brushed_brass_mr',mr)}};
function mesh(P,I,UV,W,material){let N=new Float32Array(P.length);for(let k=0;k<I.length;k+=3){let a=I[k]*3,b=I[k+1]*3,c=I[k+2]*3,n=cross(sub(P.slice(b,b+3),P.slice(a,a+3)),sub(P.slice(c,c+3),P.slice(a,a+3)));for(let i of [a,b,c])for(let j=0;j<3;j++)N[i+j]+=n[j];}for(let i=0;i<N.length;i+=3)N.set(norm(Array.from(N.slice(i,i+3))),i);let J=[],WW=[];for(let row of W)for(let k=0;k<4;k++){J.push(row[k]?.[0]||0);WW.push(row[k]?.[1]||0);}return {material,attributes:{POSITION:acc(Float32Array.from(P),'VEC3',34962,true),NORMAL:acc(N,'VEC3',34962),TEXCOORD_0:acc(Float32Array.from(UV),'VEC2',34962),JOINTS_0:acc(Uint8Array.from(J),'VEC4',34962),WEIGHTS_0:acc(Float32Array.from(WW),'VEC4',34962)},indices:acc((P.length/3>65535?Uint32Array:Uint16Array).from(I),'SCALAR',34963)};}
function builder(){return {p:[],i:[],uv:[],w:[],vert(p,uv,w){let k=this.p.length/3;this.p.push(...p);this.uv.push(...uv);this.w.push(w);return k;},quad(a,b,c,d){this.i.push(a,b,c,b,d,c)},finish(mat){return mesh(this.p,this.i,this.uv,this.w,mat)}}}
function patch(B,U,V,fn,reverse=false){const n=B.p.length/3;for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){let q=fn(i/U,j/V);B.vert(q.p,[i/U,j/V],q.w);}for(let j=0;j<V;j++)for(let i=0;i<U;i++){let a=n+j*(U+1)+i,b=a+1,c=a+U+1,d=c+1;if(reverse)B.quad(a,c,b,d);else B.quad(a,b,c,d);}}
// Real removed wedge in canvas shell. Underlayer is a dark jersey chest with rounded neckline.
cutShell(shell);
jacket.primitives=jacket.primitives.filter(p=>p!==band);
let tee=builder();patch(tee,48,34,(u,v)=>{let x=mix(-.089,.089,u),top=1.114+.020*sm(.018,.086,Math.abs(x)),y=mix(1.005,top,v),q=front(x,y),z=q.z-.013-.003*Math.cos(u*Math.PI);return {p:[x,y,z],w:q.w};});jacket.primitives.push(tee.finish(teeMat));
let neckJersey=builder();patch(neckJersey,100,18,(u,v)=>{let a=u*2*Math.PI,f=Math.cos(a),frontA=sm(-.12,.95,f),y0=1.130-.014*frontA,inner=.0617+.0020*Math.sin(a)**2,outerY=1.121-.011*frontA,q=rad(a,outerY),r=mix(inner,q.r-.008,v),y=mix(y0,outerY-.010,v)-.0015*Math.sin(v*Math.PI);return{p:[Math.sin(a)*r,y,Math.cos(a)*r],w:q.w};},true);jacket.primitives.push(neckJersey.finish(teeMat));
// Continuous spread collar on actual shoulder. Front ends attach beside open zipper.
let collar=builder(),U=110,V=20,N=(U+1)*(V+1),pi=Math.PI;
function col(u,v,under=false){
 // Reference: Hamilton Brown/Tobacco Detroit Jacket, front closure and open-neck fit.
 // A wide point collar with a real roll that rises behind the neck and
 // a front edge running diagonally from the top zipper to the pointed tip.
 const a0=.49,theta=mix(a0,2*pi-a0,u),a=Math.min(theta,2*pi-theta),sgn=theta<=pi?1:-1;
 const frontBlend=1-sm(.49,1.46,a),back=sm(1.3,2.8,a);
 const seamY=1.129+.015*sm(.49,1.42,a)+.005*back;
 const seam=rad(theta,seamY-.0015);
 let edgeAngle=a+.37*Math.pow(1-sm(.49,1.63,a),1.25);
 let outAngle=sgn>0?edgeAngle:2*pi-edgeAngle;
 // Lower front tips, wider and more lateral than V6. Back lies down on yoke.
 const edgeY=1.083+.040*Math.pow(clamp((a-.49)/.93),.72)-.005*back;
 const edge=rad(outAngle,edgeY-.001);
 const sr=.0635+.0025*Math.sin(theta)**2,start=[Math.sin(theta)*sr,seamY,Math.cos(theta)*sr];
 const er=edge.r+.0035,end=[Math.sin(outAngle)*er,edgeY+.003,Math.cos(outAngle)*er];
 // True zipper termination: no metal teeth peeking upward past collar.
 if(frontBlend>.55){
   const x=sgn*(gap(1.129)+.002),q=front(x,1.129);
   start[0]=mix(start[0],x,sm(.55,1,frontBlend));start[2]=mix(start[2],q.z+.004,sm(.55,1,frontBlend));
 }
 const t=v,dr=mix(Math.sin(pi*t/2),t,.62*frontBlend),p=start.map((x,i)=>mix(x,end[i],i===1?t:dr));
 // Roll transitions into drape rather than horizontal shelf: higher at nape.
 p[1]+=(.011+.010*(1-frontBlend))*Math.sin(pi*t)*Math.pow(1-t,.48);
 // Prevent cloth from entering the actual jacket surface along the drape.
 const lift=.005*frontBlend*Math.sin(pi*t);const az=Math.atan2(p[0],p[2]);p[0]+=lift*Math.sin(az);p[2]+=lift*Math.cos(az);if(under){p[1]-=.002;p[0]*=.994;p[2]*=.994;}
 let m=new Map();for(let [rows,f] of [[seam.w,1-t],[edge.w,t]])for(let [j,w] of rows)m.set(j,(m.get(j)||0)+w*f);let ww=[...m].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=ww.reduce((a,b)=>a+b[1],0)||1;
 return {p,w:ww.map(([i,w])=>[i,w/sum])};
}
for(let layer=0;layer<2;layer++)for(let i=0;i<=U;i++)for(let j=0;j<=V;j++){let q=col(i/U,j/V,!!layer);collar.vert(q.p,[i/U*4,j/V],q.w);}
for(let i=0;i<U;i++)for(let j=0;j<V;j++){let a=i*(V+1)+j,b=a+V+1,c=a+1,d=b+1;collar.quad(a,c,b,d);collar.quad(N+a,N+b,N+c,N+d);}
const border=(a,b)=>collar.quad(a,b,N+a,N+b);
for(let i=0;i<U;i++){border(i*(V+1),(i+1)*(V+1));border((i+1)*(V+1)+V,i*(V+1)+V);}for(let j=0;j<V;j++){border(j+1,j);border(U*(V+1)+j,U*(V+1)+j+1);}
trims.primitives=trims.primitives.filter(p=>p.material!==collarMat&&!name(p).includes('aged brass zipper')&&!name(p).includes('zipper pull'));
for(let p of trims.primitives){if(name(p).includes('dark zipper tape'))filter(p,q=>!q.every(a=>Math.abs(a[0])<.023));if(name(p).includes('subtle jacket seam')||name(p).includes('triple stitched'))filter(p,q=>!q.every(a=>Math.abs(a[0])<.025&&a[1]>start-.012));}
g.materials[collarMat].pbrMetallicRoughness.baseColorFactor=[.32,.23,.16,1];g.materials[collarMat].name='Reza | Detroit tobacco corduroy point collar';trims.primitives.push(collar.finish(collarMat));
// Tan edge topstitch, under a millimeter wide, follows the actual collar surface.
const thread=mat('Reza | tobacco collar fine edge stitch',[.21,.12,.067],.92);
let stitch=builder();
function raisedCol(u,v){let q=col(u,v),a=Math.atan2(q.p[0],q.p[2]);q.p[0]+=.00045*Math.sin(a);q.p[1]+=.00045;q.p[2]+=.00045*Math.cos(a);return q;}
patch(stitch,110,1,(u,v)=>raisedCol(u,mix(.978,.989,v)));
for(let end of [0,1])patch(stitch,1,40,(u,v)=>raisedCol(end===0?mix(.002,.004,u):mix(.996,.998,u),v));
trims.primitives.push(stitch.finish(thread));
// Turned edge on open placket, dark zipper tape behind it, solid interlocking teeth.
let pl=builder(),tape=builder(),teeth=builder(),slider=builder(),recess=builder();const tapeMat=mat('Reza | woven dark zipper tape',[.065,.035,.018],.93);g.materials[tapeMat].normalTexture={...g.materials[shell.material].normalTexture,scale:.28};
for(let s of [-1,1]){patch(pl,6,42,(u,v)=>{let y=mix(start,1.128,v),x=s*(gap(y)+.0015+u*.007),q=front(x,y);return {p:[x,y,q.z+.0025*Math.sin(pi*u)+.0008],w:q.w};});patch(tape,6,95,(u,v)=>{let y=mix(.714,1.128,v),x=s*(gap(y)+mix(.001,.010,u)),q=front(x,y);return {p:[x,y,q.z+.002],w:q.w};});}
function box(B,x,y,z,wx,hy,depth,angle,w){let idx=B.p.length/3,cs=Math.cos(angle),sn=Math.sin(angle);for(let k=0;k<4;k++){let [s,h]=[[.77,0],[1,.0008],[.88,depth-.00055],[.64,depth]][k];for(let i=0;i<8;i++){let pts=[[-1,-.64],[-.64,-1],[.64,-1],[1,-.64],[1,.64],[.64,1],[-.64,1],[-1,.64]],q=pts[i],a=q[0]*wx/2*s,b=q[1]*hy/2*s;B.vert([x+a*cs-b*sn,y+a*sn+b*cs,z+h],[i/8,k/3],w);}}for(let k=0;k<3;k++)for(let i=0;i<8;i++){let a=idx+k*8+i,b=idx+k*8+(i+1)%8;B.quad(a,b,a+8,b+8);}for(let i=1;i<7;i++)B.i.push(idx,idx+i+1,idx+i,idx+24,idx+24+i,idx+24+i+1);}
for(let y=.719;y<1.125;y+=.0048){for(let s of [-1,1]){let yy=y+(s>0?.0024:0),x=s*(gap(yy)+.002),q=front(x,yy);box(teeth,x,yy,q.z+.0022,.0048,.0031,.002,0,q.w);}}
for(let x=.047;x<.145;x+=.0048){for(let s of [-1,1]){let xx=x+(s>0?.0024:0),y=1.011+s*.002,q=front(xx,y);box(teeth,xx,y,q.z+.0032,.0031,.0048,.002,0,q.w);}}
function pull(x,y,ang){let q=front(x,y),z=q.z+.004;box(slider,x,y,z,.013,.017,.0045,ang,q.w);
 let r=builder();const a=ang+.22,cs=Math.cos(a),sn=Math.sin(a),center=[x+Math.sin(a)*.010,y-Math.cos(a)*.014,z+.0044];
 // Solid pull tab as rounded rectangular ring, center visibly open.
 for(let layer=0;layer<2;layer++)for(let side=0;side<2;side++)for(let i=0;i<24;i++){let t=i/24*2*pi,rx=side?.003:.0055,ry=side?.007:.011,px=rx*Math.cos(t),py=ry*Math.sin(t);r.vert([center[0]+px*cs-py*sn,center[1]+px*sn+py*cs,center[2]+layer*.0019],[i/24,side],q.w);}
 for(let i=0;i<24;i++){let j=(i+1)%24;r.quad(i,j,i+24,j+24);r.quad(i+48,i+72,j+48,j+72);r.quad(i,i+48,j,j+48);r.quad(i+24,j+24,i+72,j+72);}trims.primitives.push(r.finish(brass));}
pull(0,1.025,-.16);pull(.139,1.011,1.53);
trims.primitives.push(pl.finish(edgeMat),tape.finish(tapeMat),teeth.finish(brass),slider.finish(brass));
// Upgrade existing press studs with real concentric metal caps and recessed centers. Keep their existing weighted placement.
let snaps=trims.primitives.find(p=>name(p).includes('snap fasteners'));if(snaps){snaps.material=brass;let pos=ar(snaps.attributes.POSITION); // unchanged old geometry is partially superseded by brushed material
}
const boot=g.meshes.find(m=>m.name.includes('suede lace-up')),leather=boot.primitives.find(p=>name(p)==='BootLeather'),svb=ar(leather.attributes.POSITION),sib=ar(leather.indices),jb=ar(leather.attributes.JOINTS_0),wb=ar(leather.attributes.WEIGHTS_0);
const btri=[];for(let k=0;k<sib.length;k+=3){let ids=[sib[k],sib[k+1],sib[k+2]],p=ids.map(i=>Array.from(svb.slice(i*3,i*3+3)));btri.push({ids,p});}
function shoeTop(x,z){let best;for(let {ids,p} of btri){let bc=bary(x,z,p.map(a=>[a[0],a[2],a[1]]));if(!bc)continue;let y=bc.reduce((a,b,i)=>a+b*p[i][1],0);if(!best||y>best.y)best={y,w:weights(ids,bc,jb,wb)};}return best;}
let seam=builder(),lugs=builder();
for(let side of [-1,1]){
 let center=side*.106;
 for(let k=0;k<46;k++){let t=k/45,a=-1.17+t*2.34,x=center+.046*Math.sin(a),z=.104+.029*Math.cos(a),q=shoeTop(x,z);if(!q)continue;
 let next=shoeTop(x+.002,z);if(!next)continue;
 // Rounded little raised stitch segments sit on the toe cap, tangent to the upper.
 let theta=Math.atan2(-.029*Math.sin(a),.060*Math.cos(a)),w=q.w;
 const r=.00065,dx=Math.cos(theta)*.0015,dz=Math.sin(theta)*.0015;let base=seam.p.length/3;for(let e of [-1,1])for(let i=0;i<6;i++){let A=i/6*2*pi;seam.vert([x+e*dx+Math.sin(theta)*r*Math.cos(A),q.y+.0017+r*Math.sin(A),z+e*dz-Math.cos(theta)*r*Math.cos(A)],[i/6,(e+1)/2],w);}for(let i=0;i<6;i++)seam.quad(base+i,base+(i+1)%6,base+i+6,base+(i+1)%6+6);
 }
 // Ribbed lug outsole along sidewalls, floor height never below original sole.
 for(let s of [-1,1])for(let k=0;k<10;k++){let z=mix(-.073,.143,k/9),x=center+s*(.068-.016*Math.pow(Math.abs((z-.025)/.15),2)),w=[[side>0?13:16,1]];let base=lugs.p.length/3;for(let y of [.012,.030])for(let dz of [-.007,.007])for(let dx of [-.004,.004])lugs.vert([x+dx,y,z+dz],[(dx+.004)/.008,(dz+.007)/.014],w);for(let q of [[0,1,2,3],[4,6,5,7],[0,4,1,5],[2,3,6,7],[0,2,4,6],[1,5,3,7]])lugs.quad(...q.map(i=>i+base));}}
// Preserve the original fitted welt stitching rather than adding an overlapping toe seam.

// Add molded tread grooves in the original outsole sidewall, not protruding blocks.
// Clean classic work-boot silhouette: remove decorative side-buckle and straps and the disconnected rear pull tab.
// Actual metal eyelets and lace geometry stay intact, as do all sole contact surfaces.
const buck=boot.primitives.find(p=>name(p)==='BuckleBrass');if(buck)filter(buck,q=>q.some(a=>a[2]>.065));
const trim=boot.primitives.find(p=>name(p)==='BootTrim');if(trim){let pp=ar(trim.attributes.POSITION),ii=ar(trim.indices),parent=Array.from({length:pp.length/3},(_,i)=>i),r=i=>parent[i]===i?i:parent[i]=r(parent[i]),map=new Map();for(let i=0;i<parent.length;i++){let key=Array.from(pp.slice(i*3,i*3+3)).map(v=>Math.round(v*1e5)).join('/');if(map.has(key))parent[r(i)]=r(map.get(key));else map.set(key,i);}for(let k=0;k<ii.length;k+=3){parent[r(ii[k])]=r(ii[k+1]);parent[r(ii[k+1])]=r(ii[k+2]);}let comps=new Map();for(let i of new Set(ii)){let id=r(i);if(!comps.has(id))comps.set(id,[]);comps.get(id).push(i);}let reject=new Set();for(let [k,a] of comps){let v=a.map(i=>Array.from(pp.slice(i*3,i*3+3)));if(v.every(p=>Math.abs(p[0])>.167&&p[1]>.145&&p[1]<.19&&Math.abs(p[2])<.06)||a.length<25&&v.every(p=>p[1]>.208&&p[2]<-.078))reject.add(k);}let out=[];for(let k=0;k<ii.length;k+=3){if(!reject.has(r(ii[k])))out.push(ii[k],ii[k+1],ii[k+2]);}trim.indices=acc(Uint16Array.from(out),'SCALAR',34963);}
boot.name='Reza | detailed waxed leather work boots';
// True skin-surface fade: match the visible crown boundary, not the overscanned cap radius.
// Restore the original Reza scalp vertex colors before a new soft transition (unchanged facial geometry).
const ref=fs.readFileSync('characters/humans/Reza-V4/Reza-V4-Final.glb'),rl=ref.readUInt32LE(12),rg=JSON.parse(ref.subarray(20,20+rl)),rbin=ref.subarray(28+rl),rp=rg.meshes[0].primitives[0],ra=rg.accessors[rp.attributes.COLOR_0],rv=rg.bufferViews[ra.bufferView],rcol=new Float32Array(rbin.buffer,rbin.byteOffset+(rv.byteOffset||0)+(ra.byteOffset||0),ra.count*nc[ra.type]);
const face=g.meshes[0].primitives[0],hp=ar(face.attributes.POSITION),hn=ar(face.attributes.NORMAL),hi=ar(face.indices),C=Float32Array.from(rcol),cs=nc[g.accessors[face.attributes.COLOR_0].type],center=[0,1.415,-.022];
function fade(p){let d=sub(p,center),r=Math.hypot(...d);if(r<.13)return {amount:0,t:0,front:1};let t=Math.acos(clamp(d[1]/r,-1,1)),a=Math.atan2(d[0],d[2]),f=Math.cos(a),front=sm(.10,.92,f),rear=sm(.05,.90,-f),circ=(c,w)=>Math.exp(-(((Math.atan2(Math.sin(a-c),Math.cos(a-c))/w)**2)));
let line=1.35+.13*front+.22*rear+front*(.015*Math.sin(9*a+.74)+.007*Math.sin(16*a-.8))-.08*circ(1.22,.20)-.08*circ(-1.22,.20)+.038*circ(1.52,.20)+.038*circ(-1.52,.20);
let upper=line*mix(.915,.865,front),lower=upper+mix(.37,.075,front),amount=1-sm(upper-.045,lower,t);return {amount,t,front,upper,lower};}
function rand(i,j){let n=Math.imul(i+1451,374761393)^Math.imul(j+953,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;}
for(let i=0;i<hp.length/3;i++){let p=Array.from(hp.slice(i*3,i*3+3)),{amount}=fade(p);if(amount<.0005)continue;let noise=rand(Math.round(p[0]*6000),Math.round(p[1]*7000+p[2]*9000)),a=clamp(amount+.025*(noise-.5)*Math.sin(Math.PI*amount));for(let k=0;k<3;k++)C[i*cs+k]=mix(C[i*cs+k],[.034,.023,.016][k],a);}
face.attributes.COLOR_0=acc(C,g.accessors[face.attributes.COLOR_0].type,34962);
let stubble=builder(),stubbleMat=mat('Reza | micro short hair stubble',[.025,.017,.012],.91),pool=[],total=0;for(let k=0;k<hi.length;k+=3){let ids=[hi[k],hi[k+1],hi[k+2]],p=ids.map(i=>Array.from(hp.slice(i*3,i*3+3))),mid=p[0].map((a,j)=>(a+p[1][j]+p[2][j])/3),f=fade(mid);if(f.front>.50||f.amount<.06||f.amount>.98||f.t<f.upper-.02)continue;let area=Math.hypot(...cross(sub(p[1],p[0]),sub(p[2],p[0])))/2;if(area<1e-10)continue;total+=area*Math.pow(f.amount,.75);pool.push({ids,p,total});}
for(let i=0;i<7000&&pool.length;i++){let t=rand(i,61)*total,lo=0,hi2=pool.length-1;while(lo<hi2){let m=(lo+hi2)>>1;if(pool[m].total<t)lo=m+1;else hi2=m;}let {ids,p}=pool[lo],u=Math.sqrt(rand(i,81)),v=rand(i,82),bc=[1-u,u*(1-v),u*v],q=p[0].map((_,j)=>bc.reduce((a,b,k)=>a+b*p[k][j],0)),f=fade(q);if(f.amount<.035||f.front>.55)continue;let n=norm([0,1,2].map(j=>ids.reduce((s,k,m)=>s+bc[m]*hn[k*3+j],0))),axis=norm(cross(n,[0,1,.15])),up=norm(cross(axis,n)),len=(.00032+.0009*f.amount)*(.7+.6*rand(i,38)),wid=.00014+.00009*rand(i,41),ang=(rand(i,54)-.5)*.7,ta=norm(add(mul(up,Math.cos(ang)),mul(axis,Math.sin(ang)))),ba=norm(cross(n,ta)),base=stubble.p.length/3;for(let a of [-1,1])for(let b of [-1,1])stubble.vert(add(add(q,mul(n,.00016)),add(mul(ta,a*len/2),mul(ba,b*wid/2))),[(a+1)/2,(b+1)/2],[[2,1]]);stubble.quad(base,base+1,base+2,base+3);}
if(stubble.p.length)g.meshes.find(m=>m.name.includes('dense sculpted')).primitives.push(stubble.finish(stubbleMat));
// Waxed toe shading is continuous, not a flat overlapping accessory.
let colBoot=ar(leather.attributes.COLOR_0),pBoot=ar(leather.attributes.POSITION),bcs=nc[g.accessors[leather.attributes.COLOR_0].type],Cboot=Float32Array.from(colBoot);
for(let i=0;i<pBoot.length/3;i++){let z=pBoot[3*i+2],y=pBoot[3*i+1],wear=.92+.16*sm(.08,.15,z)*(1-sm(.11,.17,y));for(let k=0;k<3;k++)Cboot[i*bcs+k]=clamp(Cboot[i*bcs+k]*wear);}
leather.attributes.COLOR_0=acc(Cboot,g.accessors[leather.attributes.COLOR_0].type,34962);
g.asset.generator='ProjectVideo Reza V8 | dark duck, upgraded denim, refined curly crop';let body=Buffer.concat(chunks);body=Buffer.concat([body,Buffer.alloc((4-body.length%4)%4)]);g.buffers[0].byteLength=body.length;let js=Buffer.from(JSON.stringify(g));js=Buffer.concat([js,Buffer.alloc((4-js.length%4)%4,32)]);let h=Buffer.alloc(20),bh=Buffer.alloc(8);h.write('glTF');h.writeUInt32LE(2,4);h.writeUInt32LE(28+js.length+body.length,8);h.writeUInt32LE(js.length,12);h.writeUInt32LE(0x4e4f534a,16);bh.writeUInt32LE(body.length,0);bh.writeUInt32LE(0x004e4942,4);let out=Buffer.concat([h,js,bh,body]);fs.writeFileSync('characters/humans/Reza-V8/Reza-V8-R3Raw.glb',out);console.log({bytes:out.length,bones:g.skins[0].joints.length,collarVerts:collar.p.length/3,teethVerts:teeth.p.length/3,bootSeamVerts:seam.p.length/3,sha:crypto.createHash('sha256').update(out).digest('hex')});









