import {MathUtils as M,Vector3} from './lib/three.module.js'
const installed=new WeakMap(),checks=new WeakMap()
// Paired duplicate positions are the real cut edges of Budi's closed lip seam.
// Find them in bind space once by their opposing A-viseme deltas, then always measure the deformed surface in head space.
const nativeLips=new WeakMap();
export function nativeMouthWitnesses(actor){
 if(actor.extras?.rigContract!=='budi-v2')return null;
 if(nativeLips.has(actor))return nativeLips.get(actor);
 const mesh=actor.meshes.find(m=>/continuous sculpt/i.test(m.material?.name)&&m.morphTargetDictionary?.mouth_open!=null);
 if(!mesh)throw Error('Budi native lip surface missing');
 const pos=mesh.geometry.attributes.position,delta=mesh.geometry.morphAttributes.position[mesh.morphTargetDictionary.mouth_open],pairs=new Map();
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
  if(Math.abs(x)>.044||y<1.31||y>1.354||z<.1)continue;
  const id=[x,y,z].map(t=>Math.round(t*1e6)).join('/'),d=delta.getY(i);
  if(!pairs.has(id))pairs.set(id,{lo:i,hi:i,x,low:d,high:d});
  const p=pairs.get(id);if(d<p.low){p.lo=i;p.low=d}if(d>p.high){p.hi=i;p.high=d}
 }
 const all=[...pairs.values()].filter(p=>p.high-p.low>.009);
 if(all.length<7)throw Error('Budi has fewer than seven signed lip seam witnesses');
 const rows=[-.032,-.022,-.011,0,.011,.022,.032].map(x=>all.reduce((a,b)=>Math.abs(a.x-x)<=Math.abs(b.x-x)?a:b));
 if(new Set(rows.map(p=>p.lo)).size!==7)throw Error('Budi lip witnesses not independent');
 const h=actor.bones.head,pt=new Vector3(),world=(i)=>h.worldToLocal(mesh.localToWorld(mesh.getVertexPosition(i,pt))).y;
 const out={mesh,rows,gaps(){actor.root.updateMatrixWorld(true);return rows.map(p=>world(p.hi)-world(p.lo))}};
 nativeLips.set(actor,out);return out;
}
export function inspectMouth(actor){
 if(actor.extras?.rigContract==='budi-v2'){
  const gaps=nativeMouthWitnesses(actor).gaps();
  if(gaps.some(v=>!Number.isFinite(v)||v<-.00035||v>.049))return ['Budi native lip edges crossed or exceeded aperture: '+gaps.join(',')];
  return [];
 }
 return checks.get(actor)?.()??[]
}

// Fit an even quadratic to a narrow patch of the original muzzle. Coordinates
// are normalized so the small normal equations stay well conditioned.
function fitSurface(points){
 const a=Array.from({length:4},()=>[0,0,0,0,0])
 for(const {u,v,z} of points){
  const b=[1,v,u*u,v*v,z]
  for(let i=0;i<4;i++)for(let j=0;j<5;j++)a[i][j]+=b[i]*b[j]
 }
 for(let k=0;k<4;k++){
  const d=a[k][k]
  if(!(d>1e-7))throw Error('Degenerate mouth surface')
  for(let j=0;j<5;j++)a[k][j]/=d
  for(let i=0;i<4;i++)if(i!==k){
   const f=a[i][k]
   for(let j=0;j<5;j++)a[i][j]-=f*a[k][j]
  }
 }
 const [c,b,x,y]=a.map(row=>row[4])
 return (u,v)=>c+b*v+x*u*u+y*v*v
}

export function mouthSurface(actor,scale,center){
 if(installed.has(actor))return installed.get(actor)
 const mesh=id=>actor.meshes.find(o=>o.material.name===id)
 const face=mesh('FacePeach'),line=mesh('MouthLine'),lip=mesh('WarmLip')
 if(!face||!line||!lip)return null
 const pos=face.geometry.attributes.position,patch=[],sample=[]
 const sx=.055*scale,sy=.033*scale
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),u=x/sx,v=(y-center)/sy
  if(z<.06||Math.abs(u)>2.6||Math.abs(v)>2.1)continue
  const t={i,x,y,z,u,v}
  patch.push(t)
  if((u/1.98)**2+(v/1.32)**2<1&&v<.94)sample.push(t)
 }
 const surface=fitSurface(sample)
 function attenuate(o,i,w){
  const j=o.morphTargetDictionary?.Smile
  for(const channel of ['position','normal']){
   const a=o.geometry.morphAttributes[channel]?.[j]
   if(a)a.setXYZ(i,a.getX(i)*w,a.getY(i)*w,a.getZ(i)*w)
  }
 }
 for(const t of patch){
  const {i,u,v,z,x,y}=t
  const w=1-M.smootherstep(Math.hypot(u,v*1.23),.95,2.48)
  // Let the authored smile affect the upper cheeks without pulling a ridge
  // into the corners of the procedural mouth.
  attenuate(face,i,M.smootherstep(Math.hypot(u,v*1.18),1.38,2.45))
  t.z=M.lerp(z,surface(u,v),w)
  pos.setXYZ(i,x,y,t.z)
 }
 face.geometry.computeVertexNormals()
 const sheets=[line,lip].map(o=>{
  const g=o.geometry,p=g.attributes.position,cols=g.index.getX(2)-1,rows=p.count/cols
  if(!Number.isInteger(rows)||cols<10||rows<3)throw Error('Unrecognized lip topology')
  for(let i=0;i<p.count;i++)attenuate(o,i,0)
  o.castShadow=false
  return {g,p,cols,rows,inner:o===line}
 })
 // Keep the expression on one surface. Mouth and lip follow the same
 // analytical depth and jaw offset; the outer corners never cross.
 const depth=(x,y,pucker)=>surface(x/sx,(y-center)/sy)+.0028*pucker*(1-M.smootherstep(Math.abs(x),0,sx))*(1-M.smootherstep(Math.abs(y-center),.012,.035))
 const apply=(mood,smile,open,width,bias,weight,controls)=>{
  const pucker=controls.pucker??0
  const joy=M.clamp(weight*mood*.72+smile*.86,-.85,1)
  const jaw=.006*scale*open
  const radius=sx*M.clamp(.745+.095*joy+.42*(width-1)-.22*open,.35,.9)
  const curve=scale*(.0012+.0095*joy)*(1-open*.57)
  for(const {i,x,y,z,u,v} of patch){
   const side=x<0?'L':'R',pad=controls['cheek'+side]??0
   const central=1-M.smootherstep(Math.hypot(u,v*1.2),.96,2.36)
   const cheek=M.smootherstep(Math.abs(u),.88,1.6)*central
   const dz=depth(x,y,pucker)-surface(u,v)
   pos.setXYZ(i,x,y-jaw*central+.0023*cheek*(joy+pad),z+dz+.002*cheek*pad)
  }
  pos.needsUpdate=true
  for(const {g,p,cols,rows,inner} of sheets){
   for(let col=0;col<cols;col++){
    const u=2*col/(cols-1)-1,x=radius*u,side=u<0?'L':'R'
    const taper=Math.sqrt(Math.max(.0004,1-u*u))
    const mid=curve*u*u+.00075*scale*(1-open)*(Math.cos(u*4.2)-1)*(.52-Math.abs(joy)) +scale*(.003*bias*u+.005*(controls['corner'+side]??0)*u*u)
    const y0=center+mid+.001*scale
    const height=scale*(.00155*taper+.015*open*taper*(1-.19*u*u))
    for(let row=0;row<rows;row++){
     const t=2*row/(rows-1)-1
     const y=y0+.0016*scale*open*(1-u*u)*Math.cos(3.7*u)+t*(height+(inner?0:.00135*scale*taper))
     const z=depth(x,y,pucker)+scale*(inner?.00125:.00069)
     const index=row*cols+col
     p.setXYZ(index,x,y-jaw,z)
     if(inner&&g.attributes.color){
      const tongue=M.smootherstep(open,.1,.75)*M.smootherstep(-t,.05,.94)*taper
      g.attributes.color.setXYZ(index,.74+1.36*tongue,.64+.69*tongue,.75+.74*tongue)
     }
    }
   }
   if(inner&&g.attributes.color)g.attributes.color.needsUpdate=true
   p.needsUpdate=true;g.computeVertexNormals()
  }
 }
 checks.set(actor,()=>{
  for(const {p,rows,cols} of sheets){
   for(let j=0;j<cols;j++){
    const end=(rows-1)*cols+j
    const gap=p.getY(end)-p.getY(j)
    if(!(gap>0&&gap<.047&&Number.isFinite(p.getZ(j)+p.getZ(end))))return ['invalid lip gap at '+j]
    if(j&&!(p.getX(j)>p.getX(j-1)))return ['folded lip at '+j]
   }
  }
  return []
 })
 installed.set(actor,apply)
 return apply
}
