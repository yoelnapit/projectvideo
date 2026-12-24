import * as T from './lib/three.module.js';
const sm=T.MathUtils.smootherstep, v=(x,y,z)=>new T.Vector3(x,y,z);
export function escalatorFace(B){
 const irises=[],lips=[],ears=B.bones;
 const brows=['L','R'].map(side=>({side,node:ears['brow'+side],y:ears['brow'+side].position.y}));
 const eyeMat=/^WarmAmberIris$|^AmberRing$|^Pupil$|^Catchlight$/;
 for(const m of B.meshes){
  const name=m.material?.name,a=m.geometry.attributes.position;
  if(!a)continue;
  if(eyeMat.test(name)){
   const rows=[];
   for(let i=0;i<a.count;i++){const xyz=v(a.getX(i),a.getY(i),a.getZ(i));rows.push([i,xyz,xyz.x<0?-1:1]);}
   irises.push([a,rows]);continue;
  }
  if(!['FacePeach','MouthLine','WarmLip'].includes(name))continue;
  const rows=[],skin=name==='FacePeach';
  for(let i=0;i<a.count;i++){
   const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
   const w=skin?(1-sm(Math.abs(x),.045,.082))*(1-sm(Math.abs(y-1.251),.009,.040))*sm(z,.158,.202):1;
   if(w>.0005)rows.push({i,x,y,z,w,skin});
  }
  lips.push([a,rows]);
 }
 if(irises.length<3||lips.length<3||!B.morphs.has('Blink'))throw Error('Missing intended canonical eyelid or lip rig');
 const neutralBrow=()=>{
  return brows.map(o=>o.y);
 };
 const turn=new T.Quaternion(), e=new T.Euler(0,0,0,'YXZ'),q=v(0,0,0),a0=v(-.0806,1.354,.145),a1=v(.0806,1.354,.145);
 function stage({blink,pop,notice,down,back,tired,decision,lookUp,part,resolve,skept,breathOut}){
  // Native signed Blink gives an eye-wide pose without stretching either iris.
  // The face relieves asymmetrically through brows, not a unilateral blink.
  const eyelid=T.MathUtils.clamp(blink*(1-.96*pop-.72*notice-.72*skept)+.071*tired-.194*pop-.093*notice+.302*skept+.044*breathOut,-.20,.98);
  for(const [m,i] of B.morphs.get('Blink'))m.morphTargetInfluences[i]=eyelid;
  for(const m of B.meshes)if(m.material?.name==='Catchlight')m.visible=eyelid<.68;
  for(const {side,node,y} of brows){
   const sign=side==='L'?-1:1;
   node.position.y=y+.0225*pop+.0092*notice+.001*decision+(side==='L'?-.0018:-.0045)*tired+(side==='L'?-.0083:-.0046)*skept +(side==='L'?.005:.001)*down-.0071*resolve;
   node.rotation.z+=sign*(-.122*pop+.05*down+.111*resolve)+(.078*sign-.024)*tired+sign*(side==='L'?.172:.232)*skept;
  }
  e.set( .191*down+.083*back+.019*tired-.072*lookUp+.039*breathOut,-.105*back-.031*skept-.048*down+.012*decision,0,'YXZ');turn.setFromEuler(e);
  for(const [a,rows] of irises){
   for(const [i,p,s] of rows){
    const ctr=s<0?a0:a1;
    q.copy(p).sub(ctr).applyQuaternion(turn).add(ctr);a.setXYZ(i,q.x,q.y,q.z);
   }
   a.needsUpdate=true;
  }
  for(const [a,rows] of lips){
   for(const {i,x,y,z,w,skin} of rows){
    const corner=Math.pow(Math.min(1,Math.abs(x)/.054),1.47),c=1.252;
    const u=T.MathUtils.clamp(Math.abs(x)/.0523,0,1);
    const baseLine=1.2467+.0135*u**1.74;
    // On arrest, replace the molded smile's 13mm natural rise with a small
    // centre opening and neutral corners, while still using the original lip.
    const tighten=(.082*tired+.049*pop+.032*notice+.093*resolve+.114*skept+.127*part)*x;
    const arrestOpen=(y-baseLine)*part*(.58-.39*u)-(.0079*pop+.0026*part)*u**1.60
     -.0021*part*(1-.35*u)-.0009*pop;
    const yShift=(y-c)*(.21*notice-.055*tired-.22*resolve)
     -corner*(.0029*tired+0*skept)+.0016*tired*(1-corner)+arrestOpen+skept*(-.0107*u**1.57-.51*(y-baseLine)+.0039*(x/.0523));
    a.setXYZ(i,x-tighten*w+.0043*skept*w,y+yShift*w,z+(.0013*tired+.0016*skept+.0010*part)*w);
   }
   a.needsUpdate=true;
  }
  return {eyelid,brow: brows.map(x=>x.node.position.y-x.y),look:[e.y,e.x],tired,pop,part,resolve,skept,breathOut,notice};
 }
 return {stage,neutralBrow};
}
