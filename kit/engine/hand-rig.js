import {Triangle,Bone,Matrix4,MathUtils as M,Vector3} from './lib/three.module.js'
const digits=['Thumb','Index','Middle','Ring','Little']
const cache=new WeakMap()
export function gripFault(r){
 if(!Number.isFinite(r.gapMM)||Math.abs(r.gapMM)>1.5)return 'surface gap '+r.gapMM+' mm'
 if(!Array.isArray(r.pads)||r.pads.length!==5||!r.pads.every(Number.isFinite))return 'missing finger samples'
 if(!r.profile)return ''
 const required=r.kind==='pen'?3:4
 if(Math.abs(r.pads[0])>1.5||r.pads.filter(d=>Math.abs(d)<=1.5).length<required)return 'insufficient pad support'
 if(!Number.isFinite(r.opposition)||r.opposition>-.2)return 'thumb on wrong side'
 if(!Number.isFinite(r.compressionMM)||r.compressionMM>3)return 'excessive contact compression'
 return ''
}
// Slab intersection in furniture space, with a small tolerance for skin contact.
export function crossesRail(a,b,tolerance=.0002){
 let enter=0,leave=1
 for(const key of ['x','y','z']){
  const r=(key==='x'?.037:key==='y'?.016:.255)-tolerance
  const d=b[key]-a[key]
  if(Math.abs(d)<1e-10){if(Math.abs(a[key])>=r)return false;continue}
  const near=(-r-a[key])/d,far=(r-a[key])/d
  enter=Math.max(enter,Math.min(near,far));leave=Math.min(leave,Math.max(near,far))
  if(enter>=leave)return false
 }
 return true
}
export function chairSweep(actor){
 const tracks=[]
 for(const side of ['L','R']){
  const hand=actor.bones['hand'+side]
  for(const mesh of actor.meshes){
   if(!mesh.skeleton||!mesh.geometry.attributes.skinIndex)continue
   const bones=mesh.skeleton.bones.map(b=>{
    for(let p=b;p;p=p.parent)if(p===hand)return true
    return false
   })
   const {skinIndex,skinWeight}=mesh.geometry.attributes,ids=[]
   for(let i=0;i<skinIndex.count;i++)if(bones[skinIndex.getX(i)]||bones[skinIndex.getY(i)]&&skinWeight.getY(i)>.08)ids.push(i)
   if(ids.length)tracks.push({mesh,side,ids,history:new Float32Array(ids.length*3)})
  }
 }
 let last=-2
 const p=new Vector3(),old=new Vector3()
 const sweep=(q,y,f)=>{
  const inverse=q.matrixWorld.clone().invert(),hits=new Set()
  for(const {mesh,side,ids,history} of tracks){
   const mat=inverse.clone().multiply(mesh.matrixWorld)
   for(let j=0;j<ids.length;j++){
    mesh.getVertexPosition(ids[j],p).applyMatrix4(mat)
    p.x-=side==='R'?.265:-.265;p.y-=y+.139;p.z+=.014
    if(crossesRail(last===f-1?old.fromArray(history,j*3):p,p))hits.add(side+' '+mesh.material.name)
    p.toArray(history,j*3)
   }
  }
  last=f
  return [...hits]
 }
 sweep.clearance=(q,y,side)=>{
  const inv=q.matrixWorld.clone().invert()
  let low=Infinity
  for(const t of tracks)if(t.side===side){
   const mat=inv.clone().multiply(t.mesh.matrixWorld)
   for(const id of t.ids){
    t.mesh.getVertexPosition(id,p).applyMatrix4(mat)
    const outside=Math.max(0,Math.abs(p.x-(side==='R'?.265:-.265))-.038,Math.abs(p.z+.014)-.256)
    low=Math.min(low,p.y-y-.155+outside*1.25)
   }
  }
  return low
 }
 return sweep
}
// Signed distances in the authored prop frame. The fingertip is a small sphere.
export function gripDistance(p,kind,sign){
 const {x,y,z}=p
 if(kind==='cup')return Math.min(Math.hypot(Math.hypot(x-.036*sign,y)-.041,z)-.011,Math.max(Math.hypot(x-.093*sign,z)-.064,Math.abs(y)-.068))
 if(kind==='wheel')return Math.min(Math.hypot(Math.hypot(x,y)-.196,z)-.017,Math.max(Math.abs(x)-.195,Math.abs(y)-.0235,Math.abs(z)-.0125))
 if(kind==='door')return Math.min(Math.max(Math.abs(x+sign*.651)-.074,Math.abs(y-.96)-.014,Math.abs(z+.139)-.0135),Math.max(Math.hypot(x+sign*.71,y-.96)-.031,Math.abs(z+.089)-.052))
 if(kind==='pen')return Math.max(Math.hypot(x,(y-.04)*Math.sin(.32)+z*Math.cos(.32))-.006,Math.abs((y-.04)*Math.cos(.32)-z*Math.sin(.32))-.09)
 const phone=kind==='phone'
 const dx=Math.abs(x+(phone?.041:.091)*sign)-(phone?.0575:.10)
 const dy=Math.abs(y-(phone?.038:.016))-(phone?.112:.125)
 const dz=phone?Math.abs(z+.00125)-.00925:Math.abs(z)-.023
 return Math.hypot(Math.max(dx,0),Math.max(dy,0),Math.max(dz,0))+Math.min(0,Math.max(dx,dy,dz))
}
// Sample skin after animation, in prop coordinates. No state is integrated across frames.
export function seatGrip(actor,side,prop,kind,weight,probe=false){
 const skin=actor.fingerSurface,rows=skin?.hands[side]
 if(!rows?.length||weight<=0)return
 const fixed=kind==='wheel'||kind==='door',sign=side==='R'?1:-1
 const hand=actor.bones['hand'+side],mesh=skin.meshes[side]
 prop.updateWorldMatrix(true,false)
 const inv=prop.matrixWorld.clone().invert()
 const coords=inv.clone().multiply(mesh.matrixWorld)
 const points=[]
 for(let j=0;j<rows.length;j+=probe===true?7:1)points.push(mesh.getVertexPosition(rows[j].i,new Vector3()).applyMatrix4(coords))
 const offset=new Vector3(),v=new Vector3()
 const distance=p=>gripDistance(v.copy(p).sub(offset),kind,sign)
 if(probe){
  let gap=Infinity
  for(const p of points)gap=Math.min(gap,distance(p))
  return gap
 }
 // For mobile props slide the handle or spine to the support surface.
 if(!fixed){
  const axis=kind==='pen'?new Vector3(0,.315,.949):kind==='cup'?new Vector3(sign,0,0):new Vector3(0,0,1)
  const start=kind==='cup'?.022:kind==='pen'?.132:.155
  let slide=start
  for(let pass=0;pass<10;pass++){
   offset.copy(axis).multiplyScalar(slide)
   if(kind==='cup')offset.y-=.021
   if(kind==='pen')offset.x-=sign*(skin.articulated?.048:.013)
   let gap=Infinity
   for(const point of points)gap=Math.min(gap,distance(point))
   if(Math.abs(gap)<.00045)break
   const next=M.clamp(slide-gap*.98,kind==='cup'?-.026:-.014,kind==='cup'?.047:.16)
   if(next===slide)break
   slide=next
  }
  prop.position.add(offset.clone().applyQuaternion(prop.quaternion))
  prop.updateWorldMatrix(true,false)
 }
 // Oppose adjacent pads to the supported object. A bounded, tapered correction
 // preserves the knuckle and distributes bending over the last two links.
 const adjust=[]
 if(!skin.articulated){
  const targets=kind==='pen'?[0,1,2]:kind==='book'||kind==='phone'?[0,1,2,3]:[0,1,2,3,4]
  for(const digit of targets){
   let best=-1,gap=.014
   for(let j=0;j<points.length;j++){
    const r=rows[j]
    if(Math.round(r.f)!==digit||r.d<.009)continue
    const d=distance(points[j])
    if(d<gap){best=j;gap=d}
   }
   if(best<0||gap<=.00025)continue
   const dir=new Vector3(),p=points[best]
   for(const key of ['x','y','z']){
    const x=p[key];p[key]=x+.0001
    const hi=distance(p);p[key]=x-.0001
    dir[key]=distance(p)-hi;p[key]=x
   }
   adjust[digit]=dir.normalize().multiplyScalar(Math.min(.007,gap-.00012)*weight)
  }
 }
 // Compliant pads compress against the grip, with a 3 mm anatomical limit.
 const attr=mesh.geometry.attributes.position,sk=mesh.skeleton
 const index=sk.bones.indexOf(hand)
 const local=coords.clone().multiply(mesh.bindMatrixInverse).multiply(hand.matrixWorld).multiply(sk.boneInverses[index]).multiply(mesh.bindMatrix).invert()
 const origin=new Vector3().applyMatrix4(local),normal=new Vector3(),shift=new Vector3()
 let min=Infinity,corrected=0
 const gaps=[1,1,1,1,1]
 for(let j=0;j<points.length;j++){
  const row=rows[j],p=points[j]
  let d=distance(p)
  const initial=p.clone()
  if(adjust.length){
   const k=Math.floor(row.f),blend=row.f-k
   shift.set(0,0,0)
   if(adjust[k])shift.addScaledVector(adjust[k],1-blend)
   if(adjust[k+1])shift.addScaledVector(adjust[k+1],blend)
   const amount=M.smoothstep(row.d,0,row.thumb?.023:.028)
   p.addScaledVector(shift,amount)
   const candidate=distance(p)
   if(candidate<0&&candidate<d)p.lerp(initial,M.clamp(-candidate/(d-candidate),0,1))
   d=distance(p)
  }
  const allowance=.003*M.smoothstep(row.d,0,.016)*weight
  if(d<0&&allowance>0){
   for(const a of ['x','y','z']){
    const x=p[a];p[a]=x+.0001
    const hi=distance(p);p[a]=x-.0001
    normal[a]=hi-distance(p);p[a]=x
   }
   normal.normalize().multiplyScalar(Math.min(-d+.0001,allowance))
   const next=distance(p.add(normal))
   if(next>d){
    d=next
   }else p.sub(normal)
  }
  if(!initial.equals(p)){
   shift.subVectors(p,initial).applyMatrix4(local).sub(origin)
   attr.setXYZ(row.i,attr.getX(row.i)+shift.x,attr.getY(row.i)+shift.y,attr.getZ(row.i)+shift.z)
   corrected++
  }
  min=Math.min(min,d)
  const k=Math.round(row.f);gaps[k]=Math.min(gaps[k],d)
 }
 if(corrected){attr.needsUpdate=true;(skin.corrected??={})[side]=true}
 return {kind,side,gapMM:+(min*1000).toFixed(2),pads:gaps.map(d=>+(1000*d).toFixed(2)),corrected}
}

// Rigid accessories only. Cache local triangle bounds, never a world transform.
const contactShapes=new WeakMap()
export function padClearance(prop,p,radius=.005){
 let shape=contactShapes.get(prop)
 if(!shape){
  shape=[]
  for(const mesh of prop.children){
   if(!mesh.isMesh||mesh.material.transparent||mesh.isSkinnedMesh)continue
   mesh.updateMatrix()
   const g=mesh.geometry,a=g.attributes.position
   const vertex=i=>new Vector3().fromBufferAttribute(a,g.index?g.index.getX(i):i).applyMatrix4(mesh.matrix)
   for(let i=0;i+2<(g.index?.count??a.count);i+=3){
    const tri=new Triangle(vertex(i),vertex(i+1),vertex(i+2))
    const {a:x,b:y,c:z}=tri
    shape.push({tri,min:x.clone().min(y).min(z),max:x.clone().max(y).max(z)})
   }
  }
  contactShapes.set(prop,shape)
 }
 const hit=new Vector3()
 let nearest=radius*radius
 for(const {tri,min,max} of shape){
  if(p.x<min.x-radius||p.x>max.x+radius||p.y<min.y-radius||p.y>max.y+radius||p.z<min.z-radius||p.z>max.z+radius)continue
  tri.closestPointToPoint(p,hit)
  nearest=Math.min(nearest,p.distanceToSquared(hit))
 }
 return Math.sqrt(nearest)-radius
}
export function fitDigits(b,side,prop,kind,weight){
 if(!b['IndexDistal'+side]||weight<=0)return
 const sign=side==='R'?1:-1
 prop.updateWorldMatrix(true,false)
 const inverse=prop.matrixWorld.clone().invert(),v=new Vector3()
 for(const digit of digits){
  const tip=b[digit+'Distal'+side],middle=b[digit+'Middle'+side]
  if(!tip||!middle)continue
  const length=Math.abs(tip.position.y)*.8
  const residual=()=>{
   tip.updateWorldMatrix(true,false)
   v.set(0,-length,0).applyMatrix4(tip.matrixWorld).applyMatrix4(inverse)
   const end=gripDistance(v,kind,sign)-.005
   // Penalise buried finger pads and middle segments even if the tip clears.
   let buried=0
   for(const [bone,y] of [[tip,-length*.42],[middle,tip.position.y*.6]]){
    v.set(0,y,0).applyMatrix4(bone.matrixWorld).applyMatrix4(inverse)
    buried=Math.min(buried,gripDistance(v,kind,sign)-.0055)
   }
   return buried<0?Math.min(end,buried*1.5):end
  }
  const gap=residual()
  if(gap>.035)continue
  for(const joint of [middle,tip]){
   const base=joint.rotation.z,d0=residual()
   joint.rotation.z=base+.01
   const gradient=(residual()-d0)*100
   const delta=M.clamp(-d0*gradient/(gradient*gradient+.00005),-.13,.13)*weight
   joint.rotation.z=-sign*M.clamp(-sign*(base+delta),0,joint===tip?.98:1.48)
   if(Math.abs(residual())>Math.abs(d0))joint.rotation.z=base
  }
  // Final constrained search against the actual handle, rim, covers or body.
  if(prop.children?.length&&weight>.15){
   const score=()=>{
    tip.updateWorldMatrix(true,false)
    v.set(0,-length,0).applyMatrix4(tip.matrixWorld).applyMatrix4(inverse)
    const gap=gripDistance(v,kind,sign)-.005
    return Math.max(0,-padClearance(prop,v),-gap)+.17*Math.abs(gap)
   }
   const original=tip.rotation.z
   let best=original,loss=score()
   if(loss>.001)for(const d of [-.055,.055]){
    tip.rotation.z=-sign*M.clamp(-sign*(original+d*weight),0,.98)
    const candidate=score()
    if(candidate<loss){loss=candidate;best=tip.rotation.z}
   }
   tip.rotation.z=best
  }
  middle.updateWorldMatrix(true,true)
 }
}
// A phalanx tangent to a cylindrical grip turns by the angle between adjacent contact normals.
// Interpolate from the authored open pose. Thumb opposition has its own limits.
export function wrapAngles(length,diameter,curl,thumb=false){
 if(![length,diameter,curl].every(Number.isFinite)||length<=0||diameter<=0||curl<0||curl>1)throw Error('Invalid grip geometry')
 const r=diameter*.5+.008
 const fractions=thumb?[.39,.30,.31]:[.44,.31,.25]
 const half=fractions.map(v=>Math.atan(.5*v*length/r))
 const contact=M.smootherstep(curl,.23,.93)
 return [M.lerp(thumb?.42:.89,M.clamp(half[0]+.36,.4,thumb?.59:1.12),.38*contact)*curl,
   M.lerp(thumb?.56:1.24,Math.min(thumb?.72:1.47,half[0]+half[1]),.55*contact)*curl,
   M.lerp(thumb?.39:.76,Math.min(thumb?.52:.98,half[1]+half[2]),.55*contact)*curl*curl]
}
// Extend only the calibrated, Y-up Rani bind family. Reuse the Skeleton
// object shared by the ink hulls. Build once before first draw.
export function articulateHands(actor){
 if(cache.has(actor))return cache.get(actor)
 const b=actor.bones,sk=actor.meshes.find(m=>m.skeleton)?.skeleton
 const budi=actor.extras?.rigContract==='budi-v2';
 if(sk&&((sk.bones.length===47&&actor.morphs.has('TiredEyes'))||(budi&&sk.bones.length===64))&&digits.every(name=>['L','R'].every(side=>b[name+side]&&b[name+'Middle'+side]&&b[name+'Distal'+side]))){
  const hands={L:[],R:[]},meshes={},lengths={};
  for(const side of ['L','R'])for(const name of digits){
   const mid=b[name+'Middle'+side],tip=b[name+'Distal'+side];
   lengths[name+side]=mid.position.length()+tip.position.length()*1.75;
  }
  for(const mesh of actor.meshes){
   if(!mesh.skeleton||mesh.material.name!==(budi?'BudiHandSkin':'SoftPeach'))continue;
   const ids=mesh.geometry.attributes.skinIndex,weights=mesh.geometry.attributes.skinWeight,groups=mesh.skeleton.bones.map(bone=>{
    const side=bone.name.slice(-1),f=digits.findIndex(d=>bone.name.startsWith(d));return f>=0&&hands[side]?{side,f}:null;
   });
   for(let i=0;i<ids.count;i++){const group=groups[ids.getX(i)];if(!group||weights.getX(i)<.15)continue;const {side,f}=group;meshes[side]??=mesh;if(mesh===meshes[side])hands[side].push({i,f,d:0});}
  }
  actor.fingerSurface={hands,meshes,articulated:true};
  const animate=(side,curls,diameter)=>{
   const s=side==='R'?1:-1;
   digits.forEach((name,i)=>{
    const c=M.clamp(curls[i],0,1),thumb=i===0;
    // Bento bind fingers angle down and outward. Bend toward palm along original joint axis.
    const handStyle=actor.extras?.handStyle;
    const polish=actor.morphs.has('EyesWide');
    const originalHand=handStyle?['v12','v15','original'].includes(handStyle):actor.meshes.some(m=>m.material.name==='SoftPeach'&&m.geometry.attributes.position.count===4563);
    const web=handStyle?['v12','v15','web'].includes(handStyle):(originalHand||actor.meshes.some(m=>m.material.name==='SoftPeach'&&m.geometry.attributes.position.count>25000));
    const angles=diameter?wrapAngles(lengths[name+side],diameter,c,thumb):[c*(thumb?(web?.36:.46):originalHand?.69:polish?.76:.68),c*(thumb?(web?.62:.52):originalHand?.94:polish?1.02:.91),c*c*(thumb?(web?.39:.32):originalHand?.62:polish?.69:.60)];if(web&&thumb&&diameter){angles[1]+=angles[0]*.16;angles[0]*=.84;}
    b[name+side].rotation.set(thumb?(web?.56:.80)*c:polish?(i-2.5)*(originalHand?.035:.065)*(1-c):0,thumb?(web?.27:.38)*c*s:(i-2)*.025*(1-c)*s,-s*angles[0],'ZXY');
    b[name+'Middle'+side].rotation.set(0,0,-s*angles[1]);
    b[name+'Distal'+side].rotation.set(0,0,-s*angles[2]);
   });
  };
  cache.set(actor,animate);return animate;
 }

 if(!sk||sk.bones.length!==27||!actor.morphs.has('LookRight'))return null
 const chains=[]
 for(const side of ['L','R'])for(const name of digits){
  const base=b[name+side],index=sk.bones.indexOf(base)
  if(index<0||base.parent!==b['hand'+side]||base.children.length)return null
  const inverse=sk.boneInverses[index],bind=inverse.clone().invert()
  if(Math.abs(bind.elements[5]-1)>.001)return null
  chains.push({base,index,inverse,name,side,length:0,rows:[]})
 }
 const ids=new Map(chains.map(c=>[c.index,c]))
 const point=new Vector3()
 for(const mesh of actor.meshes){
  if(mesh.skeleton!==sk)continue
  const {position:p,skinIndex:i,skinWeight:w}=mesh.geometry.attributes
  for(let j=0;j<p.count;j++){
   const c=ids.get(i.getX(j))
   if(!c||w.getX(j)<.9999)continue
   point.fromBufferAttribute(p,j).applyMatrix4(mesh.bindMatrix).applyMatrix4(c.inverse)
   const d=-point.y
   if(d<=0)continue
   c.rows.push({j,d,i,w})
   c.length=Math.max(c.length,d)
  }
 }
 if(chains.some(c=>c.length<.025||c.length>.18))return null
 for(const {name,side,base,inverse,index,length,rows} of chains){
  let parent=base,previous=0
  const joint=[index],cuts=name==='Thumb'?[.39,.69]:[.44,.75]
  for(const [k,f] of cuts.entries()){
   const bone=new Bone()
   bone.name=name+(k?'Distal':'Middle')+side
   bone.position.y=-(f-previous)*length
   previous=f
   parent.add(bone);parent=bone
   b[bone.name]=bone
   joint.push(sk.bones.length)
   sk.bones.push(bone)
   sk.boneInverses.push(new Matrix4().makeTranslation(0,f*length,0).multiply(inverse))
  }
  for(const {j,d,i,w} of rows){
   const t=d/length,k=t<(cuts[0]+cuts[1])*.5?0:1
   const blend=M.smootherstep(t,cuts[k]-.14,cuts[k]+.14)
   i.setXYZW(j,joint[k],joint[k+1],0,0)
   w.setXYZW(j,1-blend,blend,0,0)

  }
 }
 for(const mesh of actor.meshes)if(mesh.skeleton===sk){
  const a=mesh.geometry.attributes
  a.skinIndex.needsUpdate=a.skinWeight.needsUpdate=true
 }
 sk.dispose();sk.init()
 const lengths=Object.fromEntries(chains.map(c=>[c.name+c.side,c.length]))
 const animate=(side,curls,diameter)=>{
  const s=side==='R'?1:-1
  digits.forEach((name,i)=>{
   const c=curls[i],thumb=i===0
   const angles=diameter?wrapAngles(lengths[name+side],diameter,c,thumb):null
   b[name+side].rotation.set(thumb?.48*c:0,(i-2)*.031*(1-c)*s,-s*(angles?.[0]??c*(thumb?.42:.89)),'ZXY')
   b[name+'Middle'+side].rotation.z=-s*(angles?.[1]??(thumb?.56:1.24)*c)
   b[name+'Distal'+side].rotation.z=-s*(angles?.[2]??(thumb?.39:.76)*c*c)
  })
 }
 // Index actual weighted vertices on articulated rigs for the same contact audit.
 const hands={L:[],R:[]},meshes={}
 for(const mesh of actor.meshes){
  if(mesh.skeleton!==sk)continue
  const ids=mesh.geometry.attributes.skinIndex
  const groups=sk.bones.map(bone=>{
   const side=bone.name.slice(-1),f=digits.findIndex(d=>bone.name.startsWith(d))
   return f>=0&&hands[side]?{f,side}:null
  })
  for(let i=0;i<ids.count;i++){
   const group=groups[ids.getX(i)]
   if(!group)continue
   const {side,f}=group
   meshes[side]??=mesh
   if(mesh===meshes[side])hands[side].push({i,f,d:0})
  }
 }
 actor.fingerSurface={hands,meshes,articulated:true}
 cache.set(actor,animate)
 return animate
}

// Minimum-jerk approach and withdrawal. A moving contact target is sampled
// in world coordinates every frame. Hold is exact, regardless of cue length.
export function reachBeat({start,contact,release,end,target,pole,arc=.034},frame){
 if(![start,contact,release,end,frame,arc].every(Number.isFinite)||!(start<contact&&contact<=release&&release<end)||
    ![target,pole].every(v=>v?.isVector3&&v.toArray().every(Number.isFinite)))throw RangeError('Invalid reach cue')
 const retreat=frame>release
 const t=M.clamp(retreat?(end-frame)/(end-release):(frame-start)/(contact-start),0,1)
 const weight=M.smootherstep(t,0,1)
 return {target,pole,weight,lift:4*arc*weight*(1-weight),
  curl:M.smootherstep(t,retreat?.44:.60,1),
  open:M.smootherstep(t,.05,.57)}
}
