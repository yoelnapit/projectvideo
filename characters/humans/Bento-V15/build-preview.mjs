import fs from 'node:fs';
const dir='characters/humans/Bento-V15/',src='characters/humans/models/Bento-V12.glb',out=dir+'Bento-V15-preview.glb';
const b=fs.readFileSync(src),jl=b.readUInt32LE(12),g=JSON.parse(b.toString('utf8',20,20+jl)),bin=Buffer.from(b.subarray(28+jl));let chunks=[bin],size=bin.length;const newly=new Map();
const ncomp={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16},types={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array};
function ar(i){if(newly.has(i))return newly.get(i);let a=g.accessors[i],v=g.bufferViews[a.bufferView];return v?new types[a.componentType](bin.buffer,bin.byteOffset+(v.byteOffset||0)+(a.byteOffset||0),a.count*ncomp[a.type]):new types[a.componentType](a.count*ncomp[a.type]);}
function append(data,type,target,existing){let comp=data instanceof Float32Array?5126:data instanceof Uint16Array?5123:data instanceof Uint8Array?5121:5125;let n=data.length/ncomp[type];let a={componentType:comp,count:n,type};if(data.some(x=>x!==0)){let pad=(4-size%4)%4;if(pad){chunks.push(Buffer.alloc(pad));size+=pad;}let bytes=Buffer.from(data.buffer,data.byteOffset,data.byteLength);a.bufferView=g.bufferViews.length;g.bufferViews.push({buffer:0,byteOffset:size,byteLength:bytes.length,...(target?{target}:{})});chunks.push(bytes);size+=bytes.length;} if(existing!==undefined){if(g.accessors[existing].min&&type==='VEC3'){a.min=[Infinity,Infinity,Infinity];a.max=[-Infinity,-Infinity,-Infinity];for(let k=0;k<data.length;k++){a.min[k%3]=Math.min(a.min[k%3],data[k]);a.max[k%3]=Math.max(a.max[k%3],data[k]);}}g.accessors[existing]=a;newly.set(existing,data);return existing;}g.accessors.push(a);newly.set(g.accessors.length-1,data);return g.accessors.length-1;}
const prim=n=>g.meshes.flatMap(m=>m.primitives).find(p=>g.materials[p.material].name===n);
const clamp=x=>Math.max(0,Math.min(1,x)),sm=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const sk=g.skins[0],jointPosition=[],nodePos=new Map();
function worldNode(n){if(nodePos.has(n))return nodePos.get(n);const p=g.nodes.findIndex(q=>q.children?.includes(n)),q=g.nodes[n].translation||[0,0,0],r=p<0?[0,0,0]:worldNode(p);let v=q.map((x,k)=>x+r[k]);nodePos.set(n,v);return v}
sk.joints.forEach(n=>jointPosition.push(worldNode(n)));
const oldInv=ar(sk.inverseBindMatrices),invs=Array.from(oldInv),jointNames=sk.joints.map(n=>g.nodes[n].name);
const baseBySide={L:7,R:10},scale=.94,origin=[.4545,.7095,.013],digs=['Thumb','Index','Middle','Ring','Little'];
// Coordinates derived from actual Bento V12 hand section samples (u along palm, v across, w normal).
const specs=[
 [[.022,.027,-.011],[.036,.050,-.019],[.045,.060,-.019],[.053,.065,-.019]],
 [[.048,.024,-.004],[.070,.026,-.009],[.084,.029,-.013],[.095,.030,-.015]],
 [[.049,.008,0.000],[.073,.011,-.006],[.090,.012,-.011],[.104,.013,-.013]],
 [[.048,-.007,.003],[.070,-.006,-.004],[.087,-.006,-.008],[.100,-.005,-.010]],
 [[.043,-.022,.005],[.062,-.023,.001],[.078,-.023,-.003],[.090,-.024,-.005]]
];
function toWorld(p,s){let[u,v,w]=p;const z=(v+(.2*.53-.12*.848)*u+(.2*.848+.12*.53)*w)/(1-.044*(.2*.53-.12*.848)),x=.53*(u+.044*z)+.848*w,y=-.848*(u+.044*z)+.53*w;return [s*scale*(x+origin[0]),scale*(y+origin[1]),scale*(z+origin[2])]}
function toHand(x,y,z,s){x=x*s/scale-origin[0];y=y/scale-origin[1];z=z/scale-origin[2];return [.53*x-.848*y-.044*z,z-.20*x-.12*y,.848*x+.53*y]}
const chains={};
for(const side of ['L','R']){let s=side==='R'?1:-1;chains[side]=[];for(let f=0;f<5;f++){let parent=sk.joints[baseBySide[side]],prev=jointPosition[baseBySide[side]],chain=[];for(let i=0;i<3;i++){let wp=toWorld(specs[f][i],s),n=g.nodes.length,name=digs[f]+(i===1?'Middle':i===2?'Distal':'')+side;g.nodes.push({name,translation:wp.map((x,k)=>x-prev[k])});(g.nodes[parent].children??=[]).push(n);sk.joints.push(n);jointNames.push(name);chain.push(jointPosition.length);jointPosition.push(wp);invs.push(1,0,0,0,0,1,0,0,0,0,1,0,-wp[0],-wp[1],-wp[2],1);parent=n;prev=wp;}chains[side].push(chain)}}
append(Float32Array.from(invs),'MAT4',undefined,sk.inverseBindMatrices);
// Reuse the authentic V12 hand sculpt, not another synthetic silhouette.
// Solve digit ownership from actual connected fingertip surface paths.
const soft=prim('SoftPeach'),surface=ar(soft.attributes.POSITION),oldIndices=ar(soft.indices);
const oldAttrs=Object.fromEntries(Object.entries(soft.attributes).map(([k,i])=>[k,{data:ar(i),type:g.accessors[i].type,comp:g.accessors[i].componentType}]));
const oldTargets=soft.targets.map(t=>Object.fromEntries(Object.entries(t).map(([k,i])=>[k,{data:ar(i),type:g.accessors[i].type,comp:g.accessors[i].componentType}])));
const hadHand=i=>Math.abs(surface[i*3])>.38&&surface[i*3+1]<.72;
const keep=[],remap=new Int32Array(surface.length/3).fill(-1);for(let i=0;i<remap.length;i++)if(!hadHand(i)){remap[i]=keep.length;keep.push(i);}
const keepIdx=[];for(let i=0;i<oldIndices.length;i+=3){const a=remap[oldIndices[i]],b=remap[oldIndices[i+1]],c=remap[oldIndices[i+2]];if(a>=0&&b>=0&&c>=0)keepIdx.push(a,b,c);}
function subset(data,type,comp,ids){let k=ncomp[type],a=new types[comp](ids.length*k);for(let i=0;i<ids.length;i++)a.set(data.subarray(ids[i]*k,ids[i]*k+k),i*k);return a;}
function compactAttr(index){const a=g.accessors[index],q=ar(index);return append(subset(q,a.type,a.componentType,keep),a.type,34962,index);}
for(const index of Object.values(soft.attributes))compactAttr(index);for(const target of soft.targets)for(const index of Object.values(target))compactAttr(index);append(Uint16Array.from(keepIdx),'SCALAR',34963,soft.indices);
function put(i,groups,ids,ws){let rows=[...groups.entries()].filter(x=>x[1]>1e-7).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=rows.reduce((s,x)=>s+x[1],0);for(let k=0;k<4;k++){ids[i*4+k]=rows[k]?.[0]??0;ws[i*4+k]=(rows[k]?.[1]??0)/sum;}}
const facialMesh=g.meshes.find(m=>m.extras?.targetNames?.includes('Tired')),perDigit=[0,0,0,0,0];let refined=0,handStats=[];
class Heap{constructor(){this.a=[]}push(e){let a=this.a,i=a.length;a.push(e);while(i){let p=(i-1)>>1;if(a[p][0]<=e[0])break;a[i]=a[p];i=p;}a[i]=e;}pop(){let a=this.a,top=a[0],e=a.pop();if(a.length){let i=0;while(2*i+1<a.length){let k=2*i+1;if(k+1<a.length&&a[k+1][0]<a[k][0])k++;if(a[k][0]>=e[0])break;a[i]=a[k];i=k;}a[i]=e;}return top;}}
for(const side of ['L','R']){
 const s=side==='R'?1:-1,h=baseBySide[side],map=new Int32Array(surface.length/3).fill(-1),ids0=[];
 for(let i=0;i<map.length;i++)if(hadHand(i)&&Math.sign(surface[i*3])===s){map[i]=ids0.length;ids0.push(i);}
 const indices0=[];for(let i=0;i<oldIndices.length;i+=3){let a=map[oldIndices[i]],b=map[oldIndices[i+1]],c=map[oldIndices[i+2]];if(a>=0&&b>=0&&c>=0)indices0.push(a,b,c);}
 const pc=subset(oldAttrs.POSITION.data,'VEC3',5126,ids0),local=Array.from({length:ids0.length},(_,i)=>toHand(...pc.slice(i*3,i*3+3),s)),N=ids0.length;
 const adj=Array.from({length:N},()=>new Map());function link(a,b){let d=Math.hypot(...local[a].map((v,k)=>v-local[b][k]));adj[a].set(b,Math.max(d,1e-8));adj[b].set(a,Math.max(d,1e-8));}
 for(let k=0;k<indices0.length;k+=3){const a=indices0[k],b=indices0[k+1],c=indices0[k+2];link(a,b);link(b,c);link(c,a);}
 const welded=new Map();for(let i=0;i<N;i++){let k=local[i].map(v=>Math.round(v*1e5)).join(',');if(welded.has(k))link(i,welded.get(k));else welded.set(k,i);}
 // Distal components measured from original hand: index v>0.021, middle .003.. .021, ring -.015.. .003, little <--.015.
 const seed=local.map(([u,v])=>u>.040&&v>.047?0:u>.075?v>.021?1:v>.003?2:v>-.015?3:4:-1);
 const dist=Array.from({length:5},(_,f)=>{let d=new Float64Array(N).fill(Infinity),heap=new Heap;for(let i=0;i<N;i++)if(seed[i]===f){d[i]=0;heap.push([0,i]);}if(!heap.a.length)throw Error('Missing fingertip seed '+side+':'+f);while(heap.a.length){let [x,i]=heap.pop();if(x!==d[i])continue;for(let [j,l] of adj[i])if(x+l<d[j]){d[j]=x+l;heap.push([d[j],j]);}}return d;});
 let relevant=[h,...chains[side].flat()],dense=Array.from({length:N},()=>new Float32Array(relevant.length));
 for(let i=0;i<N;i++){let q=local[i],ds=dist.map(d=>d[i]),min=Math.min(...ds),nearest=ds.indexOf(min);
 const band=.0025+.008*(1-sm(.055,.075,q[0])),member=ds.map((v,f)=>seed[i]>=0?Number(f===seed[i]):Number.isFinite(v)?Math.exp(-(v-min)/band):0),sum=member.reduce((s,v)=>s+v,0);let total=0;
 if(sum===0){dense[i][0]=1;continue;}
 for(let f=0;f<5;f++){if(member[f]<1e-5)continue;let line=specs[f],root=line[0],tip=line[3],ax=tip.map((v,k)=>v-root[k]),len=Math.hypot(...ax),t=ax.reduce((v,x,k)=>v+x*(q[k]-root[k]),0)/len,c1=ax.reduce((v,x,k)=>v+x*(line[1][k]-root[k]),0)/len,c2=ax.reduce((v,x,k)=>v+x*(line[2][k]-root[k]),0)/len;
 let a=member[f]/sum*(f===0?sm(-.010,.022,t):sm(-.012,.017,t));let m=sm(c1-.007,c1+.007,t),d=sm(c2-.006,c2+.006,t);total+=a;dense[i][f*3+1]+=a*(1-m);dense[i][f*3+2]+=a*m*(1-d);dense[i][f*3+3]+=a*m*d;}
 dense[i][0]=1-total;if(total>.01){refined++;perDigit[nearest]++;}
 }
 // Harmonic smoothing at the original webbing; preserve fully separated distal finger bone ownership.
 for(let pass=0;pass<9;pass++){let next=dense.map(a=>Float32Array.from(a));for(let i=0;i<N;i++){let q=local[i],amount=.62*(1-sm(.056,.076,q[0]));if(adj[i].size===0||amount<.001)continue;for(let k=0;k<relevant.length;k++){let sum=0,den=0;for(const [j,l] of adj[i]){let w=1/Math.max(.0006,l);sum+=w*dense[j][k];den+=w;}next[i][k]=dense[i][k]*(1-amount)+amount*sum/den;}}dense=next;}
 // Polish only the pre-existing sculpt: remove the voxel ridge at the finger roots.
 // Volume-preserving Taubin smoothing plus a strict 1.5 mm displacement bound preserves the V12 silhouette.
 const orig=Float32Array.from(pc);let work=Float32Array.from(pc);const strength=local.map(q=>.24+.76*Math.max(sm(.025,.044,q[0])*(1-sm(.061,.078,q[0])),sm(.014,.037,q[1])*(1-sm(.043,.060,q[0]))));
 function geomPass(factor){let next=Float32Array.from(work);for(let i=0;i<N;i++){if(!adj[i].size)continue;let sum=[0,0,0],den=0;for(const [j,l] of adj[i]){let a=1/Math.max(.0008,l);for(let k=0;k<3;k++)sum[k]+=a*work[j*3+k];den+=a;}let v=[0,1,2].map(k=>work[i*3+k]+factor*strength[i]*(sum[k]/den-work[i*3+k])-orig[i*3+k]),length=Math.hypot(...v),w=length>.0015?.0015/length:1;for(let k=0;k<3;k++)next[i*3+k]=orig[i*3+k]+w*v[k];}work=next;}
 for(let k=0;k<9;k++){geomPass(.46);geomPass(-.48);}for(let k=0;k<3;k++)geomPass(.35);
 pc.set(work);let nrm=new Float32Array(pc.length);for(let k=0;k<indices0.length;k+=3){let a=indices0[k]*3,b=indices0[k+1]*3,c=indices0[k+2]*3,u=[pc[b]-pc[a],pc[b+1]-pc[a+1],pc[b+2]-pc[a+2]],v=[pc[c]-pc[a],pc[c+1]-pc[a+1],pc[c+2]-pc[a+2]],n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];for(let j of [a,b,c])for(let k=0;k<3;k++)nrm[j+k]+=n[k];}
 for(let i=0;i<N;i++){let n=Array.from(nrm.slice(i*3,i*3+3)),len=Math.hypot(...n)||1;for(let k=0;k<3;k++)nrm[i*3+k]=n[k]/len;}
 for(let pass=0;pass<3;pass++){let next=Float32Array.from(nrm);for(let i=0;i<N;i++){let n=Array.from(nrm.slice(i*3,i*3+3)),den=1;for(let [j,l] of adj[i]){let a=.5;den+=a;for(let k=0;k<3;k++)n[k]+=a*nrm[j*3+k];}let len=Math.hypot(...n)||1;for(let k=0;k<3;k++)next[i*3+k]=n[k]/len;}nrm=next;}
 let maxDeviation=0;for(let i=0;i<N;i++)maxDeviation=Math.max(maxDeviation,Math.hypot(pc[i*3]-orig[i*3],pc[i*3+1]-orig[i*3+1],pc[i*3+2]-orig[i*3+2]));
 const jid=new Uint8Array(N*4),weights=new Float32Array(N*4);
 for(let i=0;i<N;i++)put(i,new Map(relevant.map((j,k)=>[j,dense[i][k]])),jid,weights);
 const attrs={};for(let [k,a] of Object.entries(oldAttrs)){if(k==='JOINTS_0'||k==='WEIGHTS_0')continue;attrs[k]=append(k==='POSITION'?pc:k==='NORMAL'?nrm:subset(a.data,a.type,a.comp,ids0),a.type,34962);}
 attrs.JOINTS_0=append(jid,'VEC4',34962);attrs.WEIGHTS_0=append(weights,'VEC4',34962);
 const p={attributes:attrs,indices:append(Uint16Array.from(indices0),'SCALAR',34963),material:soft.material,targets:oldTargets.map(t=>Object.fromEntries(Object.entries(t).map(([k,a])=>[k,append(subset(a.data,a.type,a.comp,ids0),a.type,34962)])))};
 const pa=g.accessors[p.attributes.POSITION];pa.min=[Infinity,Infinity,Infinity];pa.max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<pc.length;i++){let k=i%3;pa.min[k]=Math.min(pa.min[k],pc[i]);pa.max[k]=Math.max(pa.max[k],pc[i]);}
 facialMesh.primitives.push(p);handStats.push({side,vertices:N,tris:indices0.length/3,maxDeviationMM:maxDeviation*1000,seedCounts:Array.from({length:5},(_,f)=>seed.filter(x=>x===f).length)});
}
console.log({fingerVertices:refined,perDigit,joints:sk.joints.length,handStats});

// Smooth abrupt skin weights of sweater and jeans around targeted anatomical joints, keeping all rest geometry.
let bodyStats=[];
for(const name of ['Bento black wool','Bento charcoal rib','Bento washed indigo denim']){
 const p=prim(name),pos=ar(p.attributes.POSITION),ids=ar(p.attributes.JOINTS_0),weights=ar(p.attributes.WEIGHTS_0),ix=ar(p.indices),N=pos.length/3;
 let adjusted=0,beforeD=0,afterD=0;
 function get(i){let a=new Float32Array(17);for(let k=0;k<4;k++)a[ids[i*4+k]]+=weights[i*4+k];return a;}
 const before=Array.from({length:N},(_,i)=>get(i));
 for(let i=0;i<N;i++){
  let [x,y,z]=pos.slice(i*3,i*3+3),s=x<0?'L':'R',ax=Math.abs(x),a=before[i],out=new Map();
  if(name.includes('denim')){
   // Smooth monotonic transition only around knee; maintain original pelvis and boot/cuff weights.
   let thigh=jointNames.indexOf('thigh'+s),shin=jointNames.indexOf('shin'+s),amount=a[thigh]+a[shin];
   if(amount<.94||y<.29||y>.57)continue;
   let ideal=1-sm(.335,.525,y),mix=.6*sm(.29,.36,y)*(1-sm(.49,.57,y));
   for(let k=0;k<17;k++)out.set(k,a[k]);
   let k=a[shin]+mix*(amount*ideal-a[shin]);out.set(shin,k);out.set(thigh,amount-k);
  }else{
   // Spatially continuous armpit and shoulder field: no bone-weight islands inside adjoining sweater triangles.
   let arm=jointNames.indexOf('arm'+s),elbow=jointNames.indexOf('elbow'+s),hand=jointNames.indexOf('hand'+s);
   if(ax<.105||y<.72&&ax>.34)continue;
   let bound=.175+.06*(1-sm(.78,1.095,y)),transition=sm(bound-.047,bound+.050,ax);
   let u=.56*(ax-.16625)-.828*(y-1.064),el=sm(.165,.295,u),wr=sm(.388,.47,u);
   let hip=a[0],sp=a[1],trunk=hip+sp,hipRatio=trunk>1e-6?hip/trunk:Math.max(0,1-sm(.70,.84,y));
   let mix=1-sm(.37,.42,ax)*(1-sm(.74,.82,y));
   for(let k=0;k<17;k++)out.set(k,a[k]*(1-mix));
   const add=(k,w)=>out.set(k,(out.get(k)||0)+mix*w);
   add(0,(1-transition)*hipRatio);add(1,(1-transition)*(1-hipRatio));add(arm,transition*(1-el)*(1-wr));add(elbow,transition*el*(1-wr));add(hand,transition*wr);
  }
  put(i,out,ids,weights);let now=get(i);if(now.some((v,k)=>Math.abs(v-a[k])>.002))adjusted++;
 }
 for(let k=0;k<ix.length;k+=3)for(let [i,j] of [[ix[k],ix[k+1]],[ix[k+1],ix[k+2]],[ix[k+2],ix[k]]]){let a=before[i],b=before[j],c=get(i),d=get(j);for(let k=0;k<17;k++){beforeD+=Math.abs(a[k]-b[k]);afterD+=Math.abs(c[k]-d[k]);}}
 bodyStats.push({name,adjusted,beforeD,afterD});
}
// Preserve V12 neutral geometry and all mouth positions; add independent gaze shapes and improve blink closure.
const facial=g.meshes.find(m=>m.extras?.targetNames?.includes('Tired')),names=facial.extras.targetNames;
const gazeNames=['LookLeft','LookRight','LookUp','LookDown','TiredEyes','SquintLeft','SquintRight','EyesWide'];
const isIris=n=>['WarmAmberIris','AmberRing','Pupil','Catchlight','WarmEspresso'].includes(n);
const eyeN=['Ivory','WarmEspresso','WarmAmberIris','AmberRing','Pupil','Catchlight','LidCrease','SoftPeach'];
const ivory=prim('Ivory'),eyePos=ar(ivory.attributes.POSITION),eyeIx=ar(ivory.indices);
const wideEye=Float32Array.from(eyePos);for(let i=0;i<wideEye.length;i+=3){const q=(wideEye[i+1]-1.355)/.034;wideEye[i+1]+=q>=0?.0038*Math.min(q,1):.0015*Math.max(q,-1);} function eyeZ(x,y,ep=eyePos){let z=-Infinity;for(let k=0;k<eyeIx.length;k+=3){let a=eyeIx[k]*3,b=eyeIx[k+1]*3,c=eyeIx[k+2]*3;let ux=ep[b]-ep[a],uy=ep[b+1]-ep[a+1],vx=ep[c]-ep[a],vy=ep[c+1]-ep[a+1],den=ux*vy-uy*vx;if(Math.abs(den)<1e-12)continue;let dx=x-ep[a],dy=y-ep[a+1],s=(dx*vy-dy*vx)/den,t=(ux*dy-uy*dx)/den;if(s>=-1e-5&&t>=-1e-5&&s+t<=1.00001)z=Math.max(z,ep[a+2]+s*(ep[b+2]-ep[a+2])+t*(ep[c+2]-ep[a+2]));}return z;}
const oldBlink={};for(const p of facial.primitives)if(eyeN.includes(g.materials[p.material].name)&&!Object.hasOwn(oldBlink,g.materials[p.material].name))oldBlink[g.materials[p.material].name]=ar(p.targets[0].POSITION);
for(const p of facial.primitives){let n=g.materials[p.material].name,ps=ar(p.attributes.POSITION),N=ps.length/3;const blink=oldBlink[n];
 if(blink&&blink.length===ps.length&&p===prim(n)){let next=Float32Array.from(blink);for(let i=0;i<N;i++){let x=ps[i*3],y=ps[i*3+1],z=ps[i*3+2],lower=n==='SoftPeach';if(lower&&(y<1.315||y>1.360||z<.14||Math.abs(x)<.03||Math.abs(x)>.132))continue;
 // Collapse aperture towards its centerline; keep lid crease slightly above.
 const centerX=Math.sign(x)*.081,centerY=1.3585+.010*(Math.abs(x)-.081),targetY=y+blink[i*3+1];
 const seam=centerY+(targetY-centerY)*(n==='LidCrease'?.35:.075);next[i*3+1]=seam-y;if(lower)next[i*3+2]-=.0042;
 // Offset iris and sclera behind the lip line at closure, not at neutral.
 if(n==='Ivory'||isIris(n)&&!(n==='WarmEspresso'&&(i>=369&&i<1155||i>=1524&&i<2310)))next[i*3+2]-=.0045;
 }
 append(next,'VEC3',34962,p.targets[0].POSITION);}
 for(let k=0;k<8;k++){let d=new Float32Array(N*3);if(k>=4){if(eyeN.includes(n)&&p===prim(n)){if(k<=6){let old=ar(p.targets[3].POSITION);for(let i=0;i<N;i++){const x=ps[i*3];if(k===4||k===5&&x<0||k===6&&x>0)d.set(old.subarray(i*3,i*3+3),i*3);}}else {for(let i=0;i<N;i++){let x=ps[i*3],y=ps[i*3+1],z=ps[i*3+2],lash=n==='WarmEspresso'&&(i>=369&&i<1155||i>=1524&&i<2310);if(isIris(n)&&!lash){let a=eyeZ(x,y),b=eyeZ(x,y,wideEye);if(Number.isFinite(a)&&Number.isFinite(b))d[i*3+2]=b-a+.00035;continue;}if(!['Ivory','WarmEspresso','LidCrease','SoftPeach'].includes(n))continue;if(n==='SoftPeach'&&(y<1.315||y>1.36||z<.14||Math.abs(x)<.03||Math.abs(x)>.132))continue;let q=(y-1.355)/.034;d[i*3+1]=q>=0?.0038*Math.min(q,1):.0015*Math.max(q,-1);}}}}else if(isIris(n)){for(let i=0;i<N;i++){if(n==='WarmEspresso'&&(i>=369&&i<1155||i>=1524&&i<2310))continue;let x=ps[i*3],y=ps[i*3+1],z=ps[i*3+2],cx=Math.sign(x)*.081,cy=1.355;
 let dx=k===0?-.0078:k===1?.0078:0,dy=k===2?.0048:k===3?-.0048:0;let relX=x-Math.sign(x)*.07976,relY=y-1.35484;
 // Reproject each eye layer onto actual sclera triangles, including its original depth offset.
 dx-=relX*(k<2?.055:.03);dy-=relY*(k<2?.035:.13);
 let zz=eyeZ(x+dx,y+dy);for(let tries=0;!Number.isFinite(zz)&&tries<12;tries++){dx*=.75;dy*=.75;zz=eyeZ(x+dx,y+dy);}
 const z0=eyeZ(x,y);let dz=Number.isFinite(zz)&&Number.isFinite(z0)?zz-z0+.00035:0;
 d.set([dx,dy,dz],i*3);
 }}p.targets.push({POSITION:append(d,'VEC3',34962)});}
}
names.push(...gazeNames);facial.weights=Array(14).fill(0);
g.asset.extras={...g.asset.extras,version:'V15-preview',rig:'47-bones / 3 finger joints per digit',source:'Bento-V12; V13 rig + V14 palm anatomy and asymmetric expression'};
const pad=(4-size%4)%4;if(pad){chunks.push(Buffer.alloc(pad));size+=pad;}g.buffers[0].byteLength=size;
const j0=Buffer.from(JSON.stringify(g)),jb=Buffer.concat([j0,Buffer.alloc((4-j0.length%4)%4,32)]),hdr=Buffer.alloc(20),bh=Buffer.alloc(8);hdr.writeUInt32LE(0x46546c67);hdr.writeUInt32LE(2,4);hdr.writeUInt32LE(28+jb.length+size,8);hdr.writeUInt32LE(jb.length,12);hdr.writeUInt32LE(0x4e4f534a,16);bh.writeUInt32LE(size);bh.writeUInt32LE(0x004e4942,4);
fs.writeFileSync(out,Buffer.concat([hdr,jb,bh,...chunks]));fs.writeFileSync(dir+'build-receipt.json',JSON.stringify({fingerVertices:refined,perDigit,joints:sk.joints.length,bodyStats,gazeNames},null,2));console.log({out,bodyStats});








