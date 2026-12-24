// Strict, opt-in evidence. Units: scene metres; report distances in millimetres.
const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const finite=Number.isFinite, id=x=>typeof x==='string'&&/^[\w./:-]+$/.test(x);
const vec=x=>Array.isArray(x)&&x.length===3&&x.every(finite);
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const box=b=>obj(b)&&vec(b.min)&&vec(b.max)&&b.min.every((x,i)=>x<=b.max[i]);
const nonnegative=x=>finite(x)&&x>=0;

export function validateSceneContract(spec,frames){
 if(!obj(spec)||spec.version!==1||!Array.isArray(spec.checks)||!Number.isSafeInteger(frames)||frames<1)
  throw Error('Scene Contract needs version 1, checks and a valid timeline');
 if(!spec.checks.length&&!(typeof spec.noCriticalContacts==='string'&&spec.noCriticalContacts.trim().length>=16))
  throw Error('Scene Contract requires checks or a specific noCriticalContacts reason');
 const seen=new Set();
 for(const c of spec.checks){
  if(!obj(c)||!id(c.id)||seen.has(c.id))throw Error('Invalid or duplicate Scene Contract check ID');
  seen.add(c.id);
  if(![c.start,c.end].every(Number.isSafeInteger)||c.start<0||c.end>=frames||c.end<c.start)
   throw Error('Invalid inclusive frame interval for '+c.id);
  if(c.kind==='grip'){
   if(!Array.isArray(c.pads)||!c.pads.length||!c.pads.every(id)||new Set(c.pads).size!==c.pads.length||
      ![c.maxGapMM,c.maxPenetrationMM,c.maxDriftMM].every(nonnegative)||c.end===c.start)
    throw Error('Grip requires named pads, gap/penetration/drift limits and a multi-frame hold: '+c.id);
   if(c.opposition&&(!Array.isArray(c.opposition.pads)||c.opposition.pads.length!==2||
      c.opposition.pads[0]===c.opposition.pads[1]||!c.opposition.pads.every(p=>c.pads.includes(p))||
      !finite(c.opposition.minDegrees)||c.opposition.minDegrees<=0||c.opposition.minDegrees>180))
    throw Error('Invalid thumb opposition requirement: '+c.id);
  }else if(c.kind==='linear-panel'){
   if(c.end===c.start||!Number.isSafeInteger(c.substeps)||c.substeps<1||c.substeps>8)
    throw Error('Panel requires an interval and 1–8 posed samples per frame: '+c.id);
  }else throw Error('Unknown Scene Contract check: '+c.id);
 }
 return spec;
}

// A finite circular tube/cylinder along local +X. Each patch contains a stable
// set of material vertices from final posed skin, not a rig target or a proxy hand.
export function gripSamples({radius,halfLength,patches,anchor}){
 if(!finite(radius)||radius<=0||!finite(halfLength)||halfLength<=0||!obj(patches)||!vec(anchor))return null;
 const pads=Object.fromEntries(Object.entries(patches).map(([name,points])=>{
  if(!Array.isArray(points)||points.length<3||!points.every(vec))return [name,null];
  const rows=points.map(([x,y,z])=>{
   const a=Math.abs(x)-halfLength,b=Math.hypot(y,z)-radius;
   return {gap:(Math.hypot(Math.max(0,a),Math.max(0,b))+Math.min(0,Math.max(a,b)))*1000,
    angle:Math.abs(x)<=halfLength&&Math.hypot(y,z)>1e-6?Math.atan2(z,y):null};
  });
  rows.sort((a,b)=>Math.abs(a.gap)-Math.abs(b.gap));
  return [name,{gapMM:rows[2].gap,minGapMM:Math.min(...rows.map(r=>r.gap)),angle:rows[0].angle}];
 }));
 return {pads,anchorMM:anchor.map(x=>x*1000)};
}

// 'inverse' is the current world-to-cylinder frame, including handle offsets.
// Use metre-scale rigid transforms only: no scale/shear in that frame.
export function posedGrip({inverse,radius,halfLength,patches,anchor}){
 if(!inverse?.isMatrix4||!anchor?.isVector3||!obj(patches))return null;
 const m=inverse.elements, basis=[m.slice(0,3),m.slice(4,7),m.slice(8,11)];
 if(![...m].every(finite)||[m[3],m[7],m[11],m[15]-1].some(x=>Math.abs(x)>1e-9)||
    basis.some((a,i)=>Math.abs(Math.hypot(...a)-1)>1e-5||
     basis.some((b,j)=>i!==j&&Math.abs(a.reduce((s,x,k)=>s+x*b[k],0))>1e-5)))return null;
 const local=anchor.clone(),p=anchor.clone();
 return gripSamples({radius,halfLength,anchor:local.applyMatrix4(inverse).toArray(),
  patches:Object.fromEntries(Object.entries(patches).map(([name,{mesh,indices=[]}])=>{
   if(typeof mesh?.getVertexPosition!=='function'||!Array.isArray(indices)||indices.length!==new Set(indices).size||
      !indices.every(i=>Number.isInteger(i)&&i>=0&&i<mesh.geometry.attributes.position.count))return [name,null];
   return [name,indices.map(i=>mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse).toArray())];
  }))});
}

// Continuous slab overlap for six simultaneous linear bounds. Exact over
// linearly interpolated AABBs (including simultaneous target translation).
// A sampled box around a rotating/deforming mesh is only a proxy, not a CCD proof.
export function sweptAabb(a0,a1,b0,b1){
 if(![a0,a1,b0,b1].every(box))return null;
 let enter=0,exit=1;
 for(let i=0;i<3;i++)for(const [s,e] of [
  [a0.max[i]-b0.min[i],a1.max[i]-b1.min[i]],
  [b0.max[i]-a0.min[i],b1.max[i]-a1.min[i]]
 ]){
  if(s<0&&e<0)return {hit:false};
  if(s<0)enter=Math.max(enter,-s/(e-s));
  if(e<0)exit=Math.min(exit,s/(s-e));
 }
 return enter<=exit?{hit:true,enter,exit}:{hit:false};
}

export async function measureSceneContract(spec,{frames,fps,selection,observe}){
 validateSceneContract(spec,frames);
 if(!finite(fps)||fps<=0||!Array.isArray(selection)||selection.some(f=>!Number.isInteger(f)||f<0||f>=frames))
  throw Error('Invalid Scene Contract time selection');
 const selected=new Set(selection),points=new Map(),series=new Map();
 const atPoint=(f,c)=>{
  // A rational 1/n slot arrives from one interval; quantize key for sharing with other checks.
  const key=+f.toFixed(9);
  if(!points.has(key))points.set(key,new Set());
  points.get(key).add(c);
  if(!series.has(c))series.set(c,new Set());
  series.get(c).add(key);
 };
 for(const c of spec.checks)for(let f=c.start;f<=c.end;f++){
  if(c.kind==='grip'&&selected.has(f))atPoint(f,c.id);
  if(c.kind==='linear-panel'&&f<c.end&&(selected.has(f)||selected.has(f+1)))
   for(let i=0;i<=c.substeps;i++)atPoint(f+i/c.substeps,c.id);
 }
 const observations=new Map();
 for(const [frame,checks] of [...points].sort((a,b)=>a[0]-b[0])){
  const asked=[...checks];
  const values=typeof observe==='function'?await observe(frame,asked):null;
  observations.set(frame,obj(values)?values:{});
 }
 let blocking=0;
 const checks=spec.checks.map(c=>{
  const times=[...(series.get(c.id)??[])].sort((a,b)=>a-b);
  const expected=c.kind==='grip'?c.end-c.start+1:(c.end-c.start)*c.substeps+1;
  const failures=[],missing=[];let measured=0,failureCount=0,unmeasuredCount=0;
  const add=(list,frame,reason,detail={})=>{
   if(list===failures)failureCount++;else unmeasuredCount++;
   if(list.length<12)list.push({frame,reason,...detail});
  };
  const read=f=>{const row=observations.get(f);return Object.hasOwn(row,c.id)?row[c.id]:null;};
  let anchor=null,worstDriftMM=0,worstGapMM=-Infinity,worstPenetrationMM=0;
  if(c.kind==='grip')for(const frame of times){
   const s=read(frame);
   if(!vec(s?.anchorMM)||!c.pads.every(p=>{
    const q=s?.pads&&Object.hasOwn(s.pads,p)?s.pads[p]:null;
    return finite(q?.gapMM)&&finite(q?.minGapMM)&&q.minGapMM<=q.gapMM;
   })){
    add(missing,frame,'required posed pads or object-local anchor missing');continue;
   }
   measured++;
   for(const name of c.pads){
    const p=s.pads[name];worstGapMM=Math.max(worstGapMM,p.gapMM);worstPenetrationMM=Math.max(worstPenetrationMM,-p.minGapMM);
    if(p.gapMM>c.maxGapMM)add(failures,frame,'positive gap',{pad:name,mm:p.gapMM});
    if(-p.minGapMM>c.maxPenetrationMM)add(failures,frame,'penetration',{pad:name,mm:-p.minGapMM});
   }
   anchor??=s.anchorMM;
   const drift=distance(anchor,s.anchorMM);worstDriftMM=Math.max(worstDriftMM,drift);
   if(drift>c.maxDriftMM)add(failures,frame,'object-local drift',{mm:drift});
   if(c.opposition){
    const [a,b]=c.opposition.pads.map(p=>s.pads[p].angle);
    if(!finite(a)||!finite(b))add(missing,frame,'thumb opposition not observed');
    else{
     const degrees=Math.acos(Math.min(1,Math.max(-1,Math.cos(a-b))))*180/Math.PI;
     if(degrees<c.opposition.minDegrees)add(failures,frame,'thumb not opposed',{degrees});
    }
   }
  }else for(let i=0;i+1<times.length;i++){
   const a=times[i],b=times[i+1];
   if(b-a>1/c.substeps+1e-8)continue; // Non-adjacent partial review intervals.
   const x=read(a),y=read(b);
   const hit=sweptAabb(x?.panel,y?.panel,x?.target,y?.target);
   if(!hit){add(missing,a,'posed panel or target AABB not observed');continue;}
   measured++;
   if(hit.hit)add(failures,a,'swept AABB overlap',{
    enterFrame:a+(b-a)*hit.enter,exitFrame:a+(b-a)*hit.exit,
    enterMs:(a+(b-a)*hit.enter)*1000/fps,exitMs:(a+(b-a)*hit.exit)*1000/fps,
   });
  }
  if(!times.length)add(missing,c.start,'outside selected preview frames');
  if(failureCount||(unmeasuredCount&&times.length))blocking++;
  const coverage=times.length===expected?'complete':'partial';
  return {id:c.id,kind:c.kind,status:failureCount?'fail':unmeasuredCount||coverage==='partial'?'unmeasured':'pass',
   coverage,sampled:times.length,expected,measured,failureCount,unmeasuredCount,failures,missing,
   ...(c.kind==='grip'?{worstDriftMM,worstGapMM:finite(worstGapMM)?worstGapMM:null,worstPenetrationMM}:
    {model:'linear interpolated AABB bounds; sampled proxy, not mesh CCD'})};
 });
 return {version:1,status:blocking?(checks.some(c=>c.status==='fail')?'fail':'unmeasured'):
  selected.size===frames?'pass':'partial',blocking,selected:selection.length,totalFrames:frames,checks};
}
