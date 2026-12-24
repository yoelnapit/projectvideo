import * as T from './lib/three.module.js';
const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
const pulse=(t,at,len)=>Math.exp(-(((t-at)/len)**2));
export function performancePlan(timeline){
 const {fps,shots}=timeline;
 const cues=shots.map((s,i)=>{
  const text=[...(s.notes?.ekspresi??[]),...(s.direction?.expression??[]),s.text].join(' ');
  const mood=[['hesitate',/ragu|hesitat/i],['sad',/sedih|sad/i],['surprise',/kaget|terkejut|surprise/i],
   ['joy',/senang|joy|gembira/i],['mystery',/misteri|mystery/i],['guarded',/bohong|guarded/i]].find(([,re])=>re.test(text))?.[0]??'quiet';
  const words=s.words??[];
  const key=words.find(w=>s.notes?.aksen?.some(key=>key.toLowerCase()===w[2].toLowerCase()))??words.reduce((best,w)=>!best||w[1]-w[0]>best[1]-best[0]?w:best,null);
  const apex=key?Math.round(key[0]*fps):s.start+Math.round((s.end-s.start)*.5);
  return {shot:s,mood,apex,variant:i%3};
 });
 return {cues,sample(f,name){
  const cue=cues.find(c=>c.shot.start<=f&&c.shot.end>f);
  if(!cue)throw RangeError('Frame outside story');
  const {shot:s,apex,mood,variant}=cue;
  const speaker=s.speaker===name, delay=speaker?0:5;
  const u=f-delay,rate=fps/30;
  const edge=ease(f,s.start,s.start+6)*(1-ease(f,s.end-7,s.end));
  const beat=pulse(u,apex,7*rate)*edge, stress=(speaker?1:.54)*beat;
  const slow=mood==='sad'||mood==='hesitate';
  const blink=pulse(u,s.start+9+variant*4,1.5*rate)*edge;
  return {mood,speaker,blink,beat,look:slow?-.24*edge:mood==='guarded'?.18*edge:0,
   pitch:(slow?.16*edge:0)+stress*(mood==='surprise'?-.14:.09),
   tilt:stress*(variant===1?-1:1),accent:stress*(mood==='sad'?-.55:mood==='surprise'?1:.55),
   lift:stress*(slow?-.018:.018),pause:slow?edge*.12:0};
 }};
}

// Translate along X. During stance the shoe position cancels root travel.
export function crossing(f,start,end,from,to,count=4){
 if(!(end>start&&Number.isInteger(count)&&count>=2&&count%2===0))throw RangeError('Invalid crossing');
 const t=(f-start)*count/(end-start),progress=T.MathUtils.clamp(t/count,0,1);
 const x=from+(to-from)*progress,steps={};
 for(const s of [-1,1]){
  let station=0,y=0;
  for(let i=s===Math.sign(to-from)?0:1;i<count;i+=2){
   const dest=Math.min(count,2*(1+Math.floor(i/2)));
   if(t>=i+1)station=dest;
   else if(t>=i){
    const u=t-i;
    station=T.MathUtils.lerp(station,dest,ease(u,0,1));
    y=.056*Math.sin(Math.PI*u)**2;
   }
  }
  steps[s]={x:from+(to-from)*(station/count)-x,y};
 }
 return {x,steps,swing:t>0&&t<count?Math.sin(t*Math.PI):0};
}
export function castMember(library,id,position){
 if(!Object.hasOwn(library,id))throw Error('Unknown cast member '+id);
 return {...library[id],...position};
}
export function atmosphere(scene,mode,seed=43){
 if(!['rain','fog','sun','clear'].includes(mode))throw Error('Unknown weather');
 const rain=mode==='rain',count=rain?180:32;
 scene.fog=mode==='fog'?new T.FogExp2('#9687ad',.065):null;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const src=Array.from({length:count},()=>[rnd()*9-4.5,rnd()*6,-2-rnd()*2]);
 const geo=new T.BufferGeometry(),v=new T.BufferAttribute(new Float32Array(count*6),3);
 geo.setAttribute('position',v);
 const streaks=new T.LineSegments(geo,new T.LineBasicMaterial({color:rain?'#98cdfa':'#ffe0a2',transparent:true,opacity:rain?.28:.07,depthWrite:false}));
 streaks.visible=rain||mode==='sun';streaks.frustumCulled=false;scene.add(streaks);
 return (f,wind=0)=>{
  src.forEach(([x,y,z],i)=>{
   const h=rain?6-((y+.092*f)%6):y;
   const dx=.12*Math.sin(f*.02+i)*wind;
   v.setXYZ(i*2,x+dx,h,z);v.setXYZ(i*2+1,x+dx+(rain?.025:1),h-(rain?.15:3),z);
  });
  v.needsUpdate=true;
 };
}
// A moving foreground shoulder and a speaking face define the over-shoulder axis.
 export function shoulderCamera(near,far,side,distance=1.1){
  const axis=far.clone().sub(near);axis.y=0;
  if(!axis.lengthSq()||Math.abs(side)!==1||!(distance>0))throw Error('Invalid shoulder axis');
  axis.normalize();
  const right=new T.Vector3(-axis.z,0,axis.x).multiplyScalar(side);
  return {eye:near.clone().addScaledVector(axis,-distance).addScaledVector(right,.42).add(new T.Vector3(0,.24,0)),
   aim:far.clone().addScaledVector(right,-.1)};
 }
 export function material(kind,color){
 const params={skin:[.68,0],hair:[.42,.1],fabric:[.95,0],wood:[.71,.05],metal:[.28,.68],glass:[.17,.12]};
 if(!Object.hasOwn(params,kind))throw Error('Unknown material');
 const [roughness,metalness]=params[kind];
 return new T.MeshStandardMaterial({color,roughness,metalness,transparent:kind==='glass',opacity:kind==='glass'?.29:1,depthWrite:kind!=='glass'});
}

// Sparse changes persist through cuts. Pure lookup also supports out-of-order frames.
export function stageMemory(initial,events){
 const states=[{frame:0,state:structuredClone(initial)}];
 for(const {frame,actor,position,prop,from,to} of events){
  const prev=states.at(-1);
  if(!Number.isSafeInteger(frame)||frame<prev.frame)throw Error('Unordered continuity events');
  const next=structuredClone(prev.state);
  if(actor){
   if(!Object.hasOwn(next.cast,actor)||!Array.isArray(position)||position.length!==3||!position.every(Number.isFinite))throw Error('Invalid blocking');
   next.cast[actor]=position.slice();
  }
  if(prop){
   if(!Object.hasOwn(next.owners,prop)||next.owners[prop]!==from||!(Object.hasOwn(next.cast,to)||next.supports.includes(to)))throw Error('Invalid transfer '+prop);
   next.owners[prop]=to;
  }
  if(!actor&&!prop)throw Error('Empty continuity event');
  states.push({frame,state:next});
 }
 return frame=>{
  if(!Number.isFinite(frame)||frame<0)throw RangeError('Invalid frame');
  let l=0,r=states.length;
  while(l+1<r){const m=(l+r)>>1;if(states[m].frame<=frame)l=m;else r=m;}
  return structuredClone(states[l].state);
 };
}

// Short forward approach, then face the camera and settle. Coordinates are
// in scene units for the adult rig at unit scale. Support feet stay in world space.
export function approachSeat(frame,start,end,from,to){
 const distance=Math.abs(to-from),dir=Math.sign(to-from);
 if(![frame,start,end,from,to].every(Number.isFinite)||end<=start||distance<.62||distance>1.02)
  throw RangeError('Use a short approach of .62 to 1.02 units');
 const t=56*T.MathUtils.clamp((frame-start)/(end-start),0,1);
 const mix=T.MathUtils.lerp;
 const smooth=u=>u*u*u*(10+u*(-15+6*u));
 const phase=(a,b)=>T.MathUtils.clamp((t-a)/(b-a),0,1);
 const turn=1-smooth(phase(26,54));
 const heading=dir*1.13*turn,co=Math.cos(heading),si=Math.sin(heading);
 // Cruise through the two longer strides, brake into the closing step.
 const travel=t<8?t*t/16:t<34?t-4:t<51?30+(t-34)*(1-(t-34)/34):38.5;
 const x=mix(from,to,travel/38.5);
 const steps={};
 for(const s of [-1,1]){
  const near=s===-dir;
  const first=phase(1,16),pass=phase(17,34),last=phase(35,51);
  const u=near?first+last:pass;
  const v=near&&u>=1?last:u;
  const lift=Math.sin(Math.PI*v)**2;
  const early=near&&u<1;
  const amount=smooth(v);
  const mid=from+dir*distance*.433;
  const x0=near&&!early?mid:from+s*.058;
  const x1=early?mid:to+s*.113;
  const z0=near ? .124:-.122;
  const worldX=mix(x0,x1,amount);
  const worldZ=mix(z0,early?z0:0,amount)+lift*(near ? .066:-.072);
  const rest=s*.16+dir*.17;
  const angle=mix(dir*1.37+s*.055,rest,early?0:smooth(phase(near?36:17,near?50:33)));
  // Toe trails on lift, heel leads into contact. Support the ellipsoidal sole.
  const roll=(early ? .31:near ? .21:.34)*lift*Math.cos(Math.PI*v)*2.25;
  const floor=Math.hypot(.04*Math.cos(roll),.169*Math.sin(roll))-.04*Math.cos(roll)+.048*Math.sin(roll);
  const dx=worldX-x;
  steps[s]={x:dx*co-worldZ*si-s*.113,z:dx*si+worldZ*co,
   y:floor+lift*(early ? .037:near ? .029:.046),roll,
   turn:angle-heading-rest,plant:v===0||v===1,worldX,worldZ};
 }
 const support=dir*(pulse(t,8,5.8)-pulse(t,25,6.4)+.78*pulse(t,42,6.2))*(1-ease(t,46,56));
 const swing=dir*(.3*pulse(t,2,6)-.78*pulse(t,17,7.5)+.93*pulse(t,34,7.8)-.21*pulse(t,49,5))*(1-ease(t,48,56));
 const dip=.009+.017*pulse(t,2,5)+.033*pulse(t,17,5.6)+.036*pulse(t,34,5.8)+.016*pulse(t,51,4.2);
 return {x,heading,steps,turn,swing,support,dip,twist:-.105*swing,lean:-.038*support};
}

// Test visible shoe shells using analytic support planes of their ellipsoids.
// A separating plane proves clearance. Unresolved pairs require review.
export function shoeClearance(legs,floor=0){
 const issues=[];
 const shells=legs.map(({leg})=>{
  leg.updateWorldMatrix(true,true);
  return leg.children.filter(m=>m.visible&&(m.geometry.type==='SphereGeometry'||['outsole','vamp'].includes(m.name))).map(m=>{
   if(m.name==='outsole'||m.name==='vamp'){
    const pos=m.geometry.attributes.position,p=new T.Vector3(),points=new Float32Array(pos.count*3);
    let min=Infinity;
    for(let i=0;i<pos.count;i++){
     p.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld).toArray(points,3*i);
     min=Math.min(min,p.y);
    }
    if(min<floor-.0001)issues.push('shoe below floor');
    return {range(x,y,z){
     let lo=Infinity,hi=-Infinity;
     for(let i=0;i<points.length;i+=3){
      const d=points[i]*x+points[i+1]*y+points[i+2]*z;
      lo=Math.min(lo,d);hi=Math.max(hi,d);
     }
     return [lo,hi];
    }};
   }
   const e=m.matrixWorld.elements;
   const radius=(x,y,z)=>Math.hypot(x*e[0]+y*e[1]+z*e[2],x*e[4]+y*e[5]+z*e[6],x*e[8]+y*e[9]+z*e[10]);
   if(e[13]-radius(0,1,0)<floor-.0001)issues.push('shoe below floor');
   return {x:e[12],y:e[13],z:e[14],radius};
  });
 });
 for(const a of shells[0])for(const b of shells[1]){
  const clear=(x,y,z)=>{
   const bounds=m=>{
    if(m.range)return m.range(x,y,z);
    const v=m.x*x+m.y*y+m.z*z,r=m.radius(x,y,z);
    return [v-r,v+r];
   };
   const [l,h]=bounds(a),[u,v]=bounds(b);
   return h<u||v<l;
  };
  if(clear(1,0,0)||clear(0,0,1)||clear(0,1,0))continue;
  let ok=false;
  for(let j=0;j<48&&!ok;j++){
   const theta=j*Math.PI/48,x=Math.cos(theta),z=Math.sin(theta);
   for(const y of [0,.35,-.35,.8,-.8,1.5,-1.5,3,-3])if(clear(x,y,z)){ok=true;break;}
  }
  if(!ok)return [...issues,'shoe overlap'];
 }
 return issues;
}
