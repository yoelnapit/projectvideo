import * as T from './lib/three.module.js';
const V=()=>new T.Vector3(), all=(x,a,b)=>x>=a&&x<=b;
function arr(v){return [v.x,v.y,v.z];}
export function cartSurfaceAudit(B,hands,room){
 const landmarks=[];
 // Use the native rendered geometry (not handle target anchors). Supplement wire contacts with the actual cage interior.
 const cfg=[
  {key:'red',node:room.red.C,thing:room.red,body:true},
  {key:'teal',node:room.blue.C,thing:room.blue,body:true},
  {key:'handbasket',node:room.handheld,body:false}
 ];
 const ids=[];
 function sample(m,tag){
  if(!m.isSkinnedMesh||!m.visible)return;
  const p=m.geometry.attributes.position, known=m.geometry.userData?.surfaceVertices;
  const chosen=[],seen=new Set(),sc=tag[0]==='h'?.0037:tag==='sleeve'?.0060:tag==='denim'?.0065:.0070;
  const need=(i)=>{
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   if(tag==='face'&&y>1.52)return;
   const k=[Math.floor(x/sc),Math.floor(y/sc),Math.floor(z/sc)].join('|');
   if(seen.has(k))return;
   seen.add(k);chosen.push(i);
  };
  if(known){for(const i of known)need(i);}else for(let i=0;i<p.count;i++)need(i);
  if(chosen.length)ids.push({m,tag,chosen});
 }
 for(const m of B.meshes){
  if(!m.geometry.attributes.position)continue;
  const n=m.material.name;
  const tag=/black wool|charcoal rib$/.test(n)?'sleeve':/denim/.test(n)?'denim':/^Boot|^OatSock|^Buckle/.test(n)?'boot':/FacePeach|SoftPeach/.test(n)?'face':null;
  if(tag)sample(m,tag);
 }
 for(const [side,hand] of Object.entries(hands))sample(hand.mesh,'hand'+side);
 const mm=new T.Matrix4(), pos=V();let last=null;
 function make(m,o,d){
  const pp=m.geometry.parameters??{};
  if(m.geometry.type==='CylinderGeometry'){
   if(pp.height<.001)return;
   const p0=new T.Vector3(0,-pp.height/2,0).applyMatrix4(d),p1=new T.Vector3(0,pp.height/2,0).applyMatrix4(d);
   const r=Math.max(pp.radiusTop,pp.radiusBottom), dx=(p1.x-p0.x),dy=(p1.y-p0.y),dz=(p1.z-p0.z), l=Math.hypot(dx,dy,dz);
   const h={cx:(p0.x+p1.x)/2,cy:(p0.y+p1.y)/2,cz:(p0.z+p1.z)/2,ux:dx/l,uy:dy/l,uz:dz/l,r,l:l/2,tag:o};
   h.lo=[Math.min(p0.x,p1.x)-r,Math.min(p0.y,p1.y)-r,Math.min(p0.z,p1.z)-r];
   h.hi=[Math.max(p0.x,p1.x)+r,Math.max(p0.y,p1.y)+r,Math.max(p0.z,p1.z)+r];return h;
  }
  if(m.geometry.type==='BoxGeometry'){
   const half=[pp.width/2,pp.height/2,pp.depth/2],corner=new T.Box3(new T.Vector3(...half.map(x=>-x)),new T.Vector3(...half)).applyMatrix4(d);
   return {half,inv:d.clone().invert().elements,lo:arr(corner.min),hi:arr(corner.max),tag:o};
  }
 }
 const cell=.095;
 function bin(tbl,q){
  for(let x=Math.floor((q.lo[0]-.014)/cell);x<=Math.floor((q.hi[0]+.014)/cell);x++)
   for(let y=Math.floor((q.lo[1]-.014)/cell);y<=Math.floor((q.hi[1]+.014)/cell);y++)
    for(let z=Math.floor((q.lo[2]-.014)/cell);z<=Math.floor((q.hi[2]+.014)/cell);z++){
     const id=8388608+x*16384+y*128+z,a=tbl.get(id)||[];a.push(q);tbl.set(id,a);
    }
 }
 for(const o of cfg){
  o.node.updateWorldMatrix(true,true);const iv=o.node.matrixWorld.clone().invert();
  o.fixed=new Map();o.variable=[];o.cylinders=0;o.boxes=0;
  o.node.traverse(m=>{
   if(!m.isMesh||!m.visible)return;
   let tag=o.body?'grille':'rim';
   const pp=m.geometry.parameters;
   if(m.geometry.type==='CylinderGeometry'&&m.parent===o.node){
    if(o.body&&m.name==='push-bar')tag='handle';
    if(o.body&&m.position.y<.35)tag='chassis';
    if(o.body&&Math.abs(pp.radiusTop-.015)<.0001&&m.position.y>.85)tag='handle-end';
    if(!o.body&&m.name==='basket-grip')tag='handle';
   }
   if(m.parent!==o.node){
    if(m.geometry.type==='CylinderGeometry'){
     tag=Math.abs(pp.radiusTop-.063)<.0001?'tire':'fork';
     o.variable.push({m,tag});
    }
    return;
   }
   const z=make(m,tag,iv.clone().multiply(m.matrixWorld));
   if(z){bin(o.fixed,z);if(z.inv)o.boxes++;else o.cylinders++;}
  });
  landmarks.push({key:o.key,rails:o.cylinders,boxes:o.boxes,wheelParts:o.variable.length});
 }
 const stand=room.solids.find(x=>x.name==='handbasket stand')?.node;
 const standTop=stand?.parent?.children.find(m=>m!==stand&&m.isMesh&&m.position.y>.3);
 const support=standTop?.geometry.parameters;
 function sd(x,y,z,k){
  if(!k.inv){
   x-=k.cx;y-=k.cy;z-=k.cz;
   const u=x*k.ux+y*k.uy+z*k.uz;
   const a=Math.abs(u)-k.l,b=Math.sqrt(Math.max(0,x*x+y*y+z*z-u*u))-k.r;
   return a>0||b>0?Math.hypot(Math.max(0,a),Math.max(0,b)):Math.max(a,b);
  }
  const e=k.inv,H=k.half;
  const a=Math.abs(e[0]*x+e[4]*y+e[8]*z+e[12])-H[0],b=Math.abs(e[1]*x+e[5]*y+e[9]*z+e[13])-H[1],c=Math.abs(e[2]*x+e[6]*y+e[10]*z+e[14])-H[2];
  return a>0||b>0||c>0?Math.hypot(Math.max(0,a),Math.max(0,b),Math.max(0,c)):Math.max(a,b,c);
 }
 const round=(n)=>Math.round(n*100000)/100000;
 return function inspect(f,state={}){
  const hits={},contact={},occupied={},bBox={heel:null};let n=0;
  const outs=[];for(const o of cfg){
   const inv=o.node.matrixWorld.clone().invert(),dyn=new Map();
   for(const {m,tag} of o.variable){const z=make(m,tag,inv.clone().multiply(m.matrixWorld)); if(z)bin(dyn,z);}
   outs.push({o,inv,dyn});
  }
  const wrap=(o,part,tag,min,x,y,z,isSweep)=>{
   const label=[o.key,part,tag].join('.');
   if(min<=.014&&(!Object.hasOwn(contact,label)||min<contact[label]))contact[label]=round(min);
   if(min<-.0008){
    if(!hits[label]||min<hits[label].d)hits[label]={d:round(min),r:[round(x),round(y),round(z)],interpolated:isSweep};
   }
  };
  function testing(x,y,z,tag,xT,mid){
   const {o,dyn}=xT;
   if(Math.abs(x)>(o.body?.363:.315)||Math.abs(z)>(o.body?.614:.216)||y<-.017||y>(o.body?1.023:.472))return;
   const key=8388608+Math.floor(x/cell)*16384+Math.floor(y/cell)*128+Math.floor(z/cell);
   for(const row of [o.fixed.get(key),dyn.get(key)]){
    if(!row)continue;
    for(const k of row){
     if(x<k.lo[0]-.011||x>k.hi[0]+.011||y<k.lo[1]-.011||y>k.hi[1]+.011||z<k.lo[2]-.011||z>k.hi[2]+.011)continue;
     const d=sd(x,y,z,k);wrap(o,tag,k.tag,d,x,y,z,mid);
    }
   }
   if(o.body&&all(y,.448,.889)){
    const t=(y-.441)/.457,a=.238+.041*t,back=-.358-.101*t,front=.431+.056*t;
    const d=Math.min(a-Math.abs(x),z-back,front-z,y-.448,.889-y);
    if(d>.009)wrap(o,tag,'cage-interior',-d,x,y,z,mid);
   }
   if(!o.body&&state.carry>.06&&all(y,.028,.232)){
    const a=.178+(.030*y/.23),b=.128+.012*y/.23;
    const d=Math.min(a-Math.abs(x),b-Math.abs(z),y-.022,.235-y);
    if(d>.009)wrap(o,tag,'basket-interior',-d,x,y,z,mid);
   }
  }
  const tracks=outs.map(()=>[]),use=last&&f===last.f+1&&state.sweep!==false;
  for(const {m,tag,chosen} of ids){
   const coords=outs.map((o,i)=>{
    const a=new Float32Array(chosen.length*3);tracks[i].push(a);return [o,a,i];
   });
   for(let k=0;k<chosen.length;k++){
    m.getVertexPosition(chosen[k],pos).applyMatrix4(m.matrixWorld);n++;
    for(const [o,a,i] of coords){
     const e=o.inv.elements, x=e[0]*pos.x+e[4]*pos.y+e[8]*pos.z+e[12],y=e[1]*pos.x+e[5]*pos.y+e[9]*pos.z+e[13],z=e[2]*pos.x+e[6]*pos.y+e[10]*pos.z+e[14];
     const t=k*3;
     a[t]=x;a[t+1]=y;a[t+2]=z;testing(x,y,z,tag,o,false);
     if(use&&k%2===0){const prev=last.tracks[i][tracks[i].length-1];testing((x+prev[t])*.5,(y+prev[t+1])*.5,(z+prev[t+2])*.5,tag,o,true);}
    }
   }
  }
  if(standTop&&support){
   let gap=Infinity, penetration=0;
   const inv=standTop.matrixWorld.clone().invert(),H=[support.width/2,support.height/2,support.depth/2];
   for(const a of [-.213,-.132,0,.132,.213])for(const z of [-.14,-.070,0,.070,.14])for(const y of [.006,.019,.236]){
    const p=new T.Vector3(a,y,z).applyMatrix4(room.handheld.matrixWorld).applyMatrix4(inv);
    if(Math.abs(p.x)<H[0]&&Math.abs(p.z)<H[2]){
     gap=Math.min(gap,p.y-H[1]);
     if(p.y>-.08&&p.y<H[1])penetration=Math.max(penetration,H[1]-p.y);
    }
   }
   bBox.heel=Number.isFinite(gap)?round(gap):null;bBox.pen=round(penetration);
  }
  last={tracks,f};
  return {n,hits,contact,stand:bBox,landmarks};
 };
}

