import * as T from './lib/three.module.js';
import {speechAt} from './performance-library.js';
const smooth=T.MathUtils.smoothstep;
const v=(...a)=>new T.Vector3(...a);

// Alignment times are seconds in the original take. Phonemes override letters.
export function lipTrack(timeline,alignment){
 const {characters,character_start_times_seconds:start,character_end_times_seconds:end}=alignment;
 const cues=alignment.phonemes??characters?.map((symbol,i)=>({symbol,start:start?.[i],end:end?.[i]}));
 if(!cues?.length||(!alignment.phonemes&&(start?.length!==cues.length||end?.length!==cues.length)))throw Error('Missing alignment');
 let last=0;
 const shapes=cues.map(c=>{
  if(typeof c.symbol!=='string'||!Number.isFinite(c.start)||!Number.isFinite(c.end)||c.start<last||c.end<c.start)throw Error('Invalid alignment');
  last=c.start;
  const k=c.symbol.toLowerCase().replace(/[0-9]/g,'');
  const closed=/^(m|b|p|sil)$/.test(k)||!/[a-zəʃŋ]/.test(k);
  const [open,width]=closed?[0,1]:/^(u|o|uw|ow|oh|w)$/.test(k)?[.58,.69]:
   /^(a|aa|ah|ai)$/.test(k)?[1,1.52]:/^(i|e|iy|ee|eh)$/.test(k)?[.39,1.8]:[.24,1.2];
  return {open,width,closed};
 });
 return (frame,speaker,visible=true)=>{
  if(!visible||!speaker||speechAt(timeline,frame).lip!==speaker)return null;
  const t=(frame+.5)/timeline.fps;
  let lo=0,hi=cues.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(cues[mid].start<=t)lo=mid+1;else hi=mid;}
  const i=lo-1;
  if(i<0||t>=cues[i].end)return {open:0,width:1,closed:true};
  const b=shapes[i],a=shapes[i-1];
  if(b.closed||!a||t-cues[i-1].end>.055)return b;
  const u=smooth(t-cues[i].start,0,Math.min(.045,cues[i].end-cues[i].start));
  return {open:T.MathUtils.lerp(a.open,b.open,u),width:T.MathUtils.lerp(a.width,b.width,u),closed:false};
 };
}

// Palm-local bottom support. Align the prop's local +Y with the palm normal.
export function propSupport(kind,center,rotation,side,height){
 const presets={
  phone:[.102,[ -.22,-.22,-.22,-.18],-.35,.15,.021,0],
  book:[.119,[-.24,-.24,-.24,-.24],-.36,-.09,.024,.011],
  cup:[.085,[-.12,-.11,-.1,-.08],.14,.22,.017,.011]
 };
 if(!Object.hasOwn(presets,kind)||Math.abs(side)!==1||!Number.isFinite(height)||height<=0)throw Error('Invalid prop support');
 const [x,bend,tip,thumb,lift,drop]=presets[kind];
 const target=center.clone().sub(v(side*x,height/2+.04,0).applyQuaternion(rotation));
 return {target,rotation,grasp:{bend,tip,thumb,lift,drop}};
}

// Fit world-space spheres to the camera frustum along the authored dolly axis.
export function compose(camera,aim,eye,anchors,focus,margin=.92){
 if(!(margin>0&&margin<=1)||!anchors.length)throw Error('Invalid framing');
 camera.position.copy(eye);camera.lookAt(aim);camera.updateMatrixWorld();
 const tan=Math.tan(camera.fov*Math.PI/360)*margin/camera.zoom;
 let retreat=0;
 for(const {point,radius} of anchors){
  const p=point.clone().applyMatrix4(camera.matrixWorldInverse);
  for(const [x,t] of [[p.x,tan*camera.aspect],[p.y,tan]])
   retreat=Math.max(retreat,p.z+(Math.abs(x)+radius*Math.hypot(1,t))/t);
 }
 camera.translateZ(retreat);camera.updateMatrixWorld();
 return -focus.clone().applyMatrix4(camera.matrixWorldInverse).z;
}

export function twilight(scene,feet){
 const rim=new T.DirectionalLight('#91caff',.75);
 rim.position.set(2,3,-4);scene.add(rim);
 const dots=new T.BufferGeometry(),pos=new Float32Array(36*3);
 dots.setAttribute('position',new T.BufferAttribute(pos,3));
 const dust=new T.Points(dots,new T.PointsMaterial({color:'#ffe6a0',size:.019,transparent:true,opacity:.68,depthWrite:false}));
 dust.frustumCulled=false;dust.raycast=()=>{};scene.add(dust);
 const disk=new T.CircleGeometry(1,32);
 for(const x of feet)for(const s of [-1,1])for(const r of [1,1.38]){
  const shade=new T.Mesh(disk,new T.MeshBasicMaterial({color:'#281531',transparent:true,opacity:.23,depthWrite:false}));
  shade.rotation.x=-Math.PI/2;shade.scale.set(.108*r,.18*r,1);
  shade.position.set(x+s*.113,.004*r,.045);scene.add(shade);
 }
 return (f,energy)=>{
  rim.intensity=.68+.45*energy;
  rim.color.set('#91caff').lerp(new T.Color('#ffad83'),energy*.66);
  for(let j=0;j<36;j++){
   pos[j*3]=Math.sin(j*37.1)*1.94+.055*Math.sin(f*.026+j);
   pos[j*3+1]=((j*.719+f*.002)%3.9);
   pos[j*3+2]=-.62-(j%9)*.21;
  }
  dots.attributes.position.needsUpdate=true;
 };
}

// Record stable scene attributes once, independent of render order.
// Exclude animated transforms and light intensity. Include the authored palette.
export function continuity(groups){
 const records=Object.entries(groups).map(([name,nodes])=>{
  const fixed=[];
  for(const root of nodes)root.traverse(o=>{
   const {geometry,parent}=o, count=o.children.length;
   const color=(o.material?.color??o.color)?.clone();
   fixed.push(()=>o.parent===parent&&o.children.length===count&&geometry===o.geometry&&
    (!color||color.equals(o.material?.color??o.color??{})));
  });
  return {name,fixed};
 });
 return ()=>records.filter(r=>!r.fixed.every(test=>test())).map(r=>'continuity '+r.name);
}
