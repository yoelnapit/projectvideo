import {capsuleBoxClearance} from './blocking-clearance.mjs';
import {solveSpatialLimb} from './volume-rig.js';
import {projectContactToCard} from './direction.js';

/** Solve true world-space prop contacts, then map the same joints into 2D ink. */
export function worldIllustratedArm({root,target,pole,lengths},camera,card,pixels){
  const chain=solveSpatialLimb(root,target,pole,...lengths);
  const world=[chain.root,chain.joint,chain.tip];
  const joints=world.map(p=>{
    const {x,y}=projectContactToCard(p.toArray(),camera,card,{width:pixels[0],height:pixels[1]});
    return [x,y,card.worldToLocal(p.clone()).z];
  });
  const [a,b,c]=joints,span=Math.hypot(c[0]-b[0],c[1]-b[1]);
  return {root:a.slice(0,2),joint:b.slice(0,2),tip:c.slice(0,2),world,joints,miss:chain.miss,
    handAngle:Math.atan2(c[1]-b[1],c[0]-b[0]),handDepthSlope:(c[2]-b[2])/Math.max(1,span)};
}

/** The socket may meet the coat. The rest of the chain, including the palm,
 * must clear the torso in depth before a crossed-arm pose can overlap it on screen. */
export function armBodyVolumes(arm,{socketOverlap=.095,upperRadius=.041,foreRadius=.035,palmRadius=.032}={}){
  const [a,b,c]=arm.world;
  const cut=a.clone().lerp(b,Math.min(1,socketOverlap/a.distanceTo(b)));
  return [
    {name:'upper arm',start:cut,end:b,radius:upperRadius},
    {name:'forearm',start:b,end:c,radius:foreRadius},
    {name:'palm',start:c,end:c,radius:palmRadius},
  ];
}

/** Body capsules are in world space. Blocker boxes belong to rigid set nodes.
 * Use geometry dimensions for the bounds and leave the blocker node at unit scale. */
export function inspectStageClearance(capsules,blockers,{tolerance=.003}={}){
  const issues=[];
  for(const {start,end,radius,name} of capsules)for(const box of blockers){
    const from=box.node.worldToLocal(start.clone()).toArray();
    const to=box.node.worldToLocal(end.clone()).toArray();
    const {gap}=capsuleBoxClearance(from,to,radius,box.min,box.max);
    if(gap < -tolerance)issues.push(`${name} intersects ${box.name} by ${(-gap*100).toFixed(1)} cm`);
  }
  return issues;
}

import {Vector3, Ray, Line3} from './lib/three.module.js';

function visible(node) {
  for (let parent=node; parent; parent=parent.parent) {
    if (!parent.visible) return false;
  }
  return true;
}

function anchor(node, offset=[0,0,0]) {
  const p=node.localToWorld(new Vector3(...offset));
  if (!p.toArray().every(Number.isFinite)) throw Error('Invalid world position: '+node.name);
  return p;
}

// Ray minimization on a half-line, clamped at the far endpoint of the first segment.
function segmentDistance(a,b) {
  const axis=a.end.clone().sub(a.start);
  const length=axis.length();
  const line=new Line3(b.start,b.end);
  const nearest=new Vector3();
  if (length>1e-8) {
    if (b.start.distanceToSquared(b.end)<1e-16) {
      return new Line3(a.start,a.end).closestPointToPoint(b.start,true,nearest).distanceTo(b.start);
    }
    const ray=new Ray(a.start,axis.normalize());
    const squared=ray.distanceSqToSegment(b.start,b.end,nearest);
    if (nearest.distanceTo(a.start)<=length) return Math.sqrt(Math.max(0,squared));
  }
  if (b.start.distanceToSquared(b.end)<1e-16) return a.end.distanceTo(b.start);
  return line.closestPointToPoint(a.end,true,nearest).distanceTo(a.end);
}

// Conservative inside-body proxies for the Blender human rigs, in world metres.
export function humanVolumes(actor,name,radii={}) {
  const bones=actor.bones;
  const volumes=[];
  function add(part,start,end,radius,bone) {
    const scale=bone.getWorldScale(new Vector3());
    const size=(radii[part]??radius)*Math.max(Math.abs(scale.x),Math.abs(scale.y),Math.abs(scale.z));
    if (!(size>0 && Number.isFinite(size))) throw Error('Invalid radius: '+name+'.'+part);
    volumes.push({name:name+'.'+part,part,start,end,radius:size});
  }
  const head=anchor(bones.head,[0,.19,.015]);
  add('head',head,head,.188,bones.head);
  add('body',anchor(bones.hips),anchor(bones.head,[0,-.128,0]),.126,bones.spine);
  for (const side of ['L','R']) {
    const arm=bones['arm'+side], elbow=bones['elbow'+side], hand=bones['hand'+side];
    const thigh=bones['thigh'+side], shin=bones['shin'+side], foot=bones['foot'+side];
    add('upper'+side,anchor(arm),anchor(elbow),.044,arm);
    add('forearm'+side,anchor(elbow),anchor(hand),.039,elbow);
    add('palm'+side,anchor(hand),anchor(hand,hand.position.clone().normalize().multiplyScalar(.065).toArray()),.033,hand);
    add('thigh'+side,anchor(thigh),anchor(shin),.061,thigh);
    add('shin'+side,anchor(shin),anchor(foot),.049,shin);
    add('shoe'+side,anchor(foot),anchor(foot,[0,-.015,.103]),.048,foot);
  }
  return volumes;
}

// Sample in blocker-local coordinates so the set can move too.
// Never compare across edits, hidden actors, skipped or shuffled frames.
export function motionAudit(){
 const history=new WeakMap()
 return (humans,boxes,frame,shot,fps=30)=>{
  const issues=[]
  const active=boxes.filter(box=>visible(box.node))
  for(const {actor,name} of humans){
   if(!visible(actor.root)){history.delete(actor);continue}
   const prev=history.get(actor),next={frame,shot,points:{}}
   const adjacent=prev?.frame===frame-1&&prev?.shot===shot
   for(const key of ['head','hips','spine','elbowL','elbowR','shinL','shinR','handL','handR','footL','footR']){
    const bone=actor.bones[key],hand=key.startsWith('hand'),head=key==='head'
    const foot=key.startsWith('foot'),core=key==='hips'||key==='spine'
    if(!bone)continue
    const point=anchor(bone,head?[0,.17,.09]:hand?bone.position.clone().normalize().multiplyScalar(.047).toArray():foot?[0,0,.055]:[0,0,0])
    const last=adjacent&&prev.points[key]
    const local=new Map()
    const velocity=last?point.clone().sub(last.point).multiplyScalar(fps):null
    if(velocity){
     const speed=velocity.length()
     if(speed>(head?4.5:8))issues.push(name+' '+key+' jump '+speed.toFixed(1)+' m/s')
     if(last.velocity&&speed>1.6&&last.velocity.length()>1.6&&velocity.dot(last.velocity)<-.87*speed*last.velocity.length())
      issues.push(name+' '+key+' abrupt reversal')
    }
    for(const box of active){
     const to=box.node.worldToLocal(point.clone()).toArray()
     local.set(box.node,to)
     const from=last&&last.local.get(box.node)
     if(from&&capsuleBoxClearance(from,to,head?.095:core?.074:hand?.024:.03,box.min,box.max).gap<-.006)
      issues.push(name+' '+key+' crosses '+box.name)
    }
    next.points[key]={point,velocity,local}
   }
   history.set(actor,next)
  }
  return issues
 }
}

function selfPair(a,b) {
  if (a==='head'||a==='body') return /^(forearm|palm)/.test(b);
  if (a.endsWith('L') && b.endsWith('R')) return true;
  return /^(forearm|palm)/.test(a) && /^(thigh|shin)/.test(b);
}

// Inspect the actual deformed surface in low poses. Restrict the work to
// active falls, visible indexed vertices, and meshes without outline copies.
const floorSamples=new WeakMap()
export function inspectFloor(actor,floor=actor.root.getWorldPosition(new Vector3()).y,tolerance=.003){
 const point=new Vector3(),issues=[]
 for(const mesh of actor.meshes){
  if(!visible(mesh)||mesh.userData.outline)continue
  const geometry=mesh.geometry
  let ids=floorSamples.get(geometry)
  if(!ids){
   ids=geometry.index?Uint32Array.from(new Set(geometry.index.array)):Uint32Array.from({length:geometry.attributes.position.count},(_,i)=>i)
   floorSamples.set(geometry,ids)
  }
  for(const i of ids){
   mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld)
   if(!(point.y>=floor-tolerance)){
    issues.push((mesh.material.name||mesh.name)+' below floor by '+((floor-point.y)*1000).toFixed(1)+' mm')
    break
   }
  }
 }
 return issues
}

// Evaluate only after all poses, world transforms, and prop constraints are applied.
export function inspectBlocking({humans=[],blockers=[],contacts=[],tolerance=.006,extra=[]}={}) {
  if (!Number.isFinite(tolerance)||tolerance<0) throw Error('Invalid blocking tolerance');
  const groups=humans.filter(({actor})=>visible(actor.root))
    .map(({actor,name,radii})=>humanVolumes(actor,name,radii));
  const issues=[];
  for(const {name,actor} of humans)if(actor.checkFloor&&visible(actor.root))
    issues.push(...inspectFloor(actor).map(s=>name+' '+s))
  const parts=groups.flat().concat(extra);
  const boxes=blockers.filter(box=>visible(box.node));
  for (const box of boxes) {
    const scale=box.node.getWorldScale(new Vector3());
    if (scale.distanceTo(new Vector3(1,1,1))>1e-5) throw Error(box.name+': bake blocker scale into bounds');
    if (![box.min,box.max].every(v=>v?.length===3&&v.every(Number.isFinite)) ||
        box.min.some((v,i)=>v>=box.max[i])) throw Error('Invalid blocker: '+box.name);
  }
  issues.push(...inspectStageClearance(parts,boxes,{tolerance}));
  function compare(a,b) {
    const depth=a.radius+b.radius-segmentDistance(a,b);
    if (!Number.isFinite(depth)) throw Error('Invalid capsule pair: '+a.name+' / '+b.name);
    if (depth>tolerance) issues.push(a.name+' intersects '+b.name+' by '+(depth*100).toFixed(1)+' cm');
  }
  for (let i=0;i<groups.length;i++) {
    const group=groups[i];
    for (const [index,a] of group.entries()) {
      for (const b of group.slice(index+1)) if (selfPair(a.part,b.part)) compare(a,b);
      for (const other of groups.slice(i+1)) for (const b of other) compare(a,b);
      for (const b of extra) compare(a,b);
    }
  }
  for (const {name,from,to,fromOffset,toOffset,maxGap=.018} of contacts) {
    if (!Number.isFinite(maxGap)||maxGap<0) throw Error('Invalid contact tolerance: '+name);
    if (!visible(from)||!visible(to)) {
      issues.push(name+' missing contact endpoint');
      continue;
    }
    const distance=anchor(from,fromOffset).distanceTo(anchor(to,toOffset));
    if (distance>maxGap) issues.push(name+' gap '+(distance*100).toFixed(1)+' cm');
  }
  return issues;
}

// Rectangles in normalized device coordinates. Include the entire readable label.
export function inspectLabels(camera,labels,faces=[],margin=.035) {
  camera.updateWorldMatrix(true,false);
  const issues=[];
  const occupied=faces.slice();
  for (const {name,sprite,width=1,height=1} of labels) {
    if (!visible(sprite)||sprite.material.opacity<=.01) continue;
    const center=anchor(sprite).applyMatrix4(camera.matrixWorldInverse);
    if (-center.z<camera.near||-center.z>camera.far) {
      issues.push(name+' outside camera depth');
      continue;
    }
    const size=sprite.getWorldScale(new Vector3());
    const depth=camera.isPerspectiveCamera&&sprite.material.sizeAttenuation ? -center.z : 1;
    const halfWidth=Math.abs(camera.projectionMatrix.elements[0]*size.x*width/depth)/2;
    const halfHeight=Math.abs(camera.projectionMatrix.elements[5]*size.y*height/depth)/2;
    const {x,y}=center.applyMatrix4(camera.projectionMatrix);
    if (![x,y,halfWidth,halfHeight].every(Number.isFinite)||halfWidth<=0||halfHeight<=0) {
      throw Error('Invalid sprite bounds: '+name);
    }
    if (Math.abs(x)+halfWidth>1-margin||Math.abs(y)+halfHeight>1-margin) {
      issues.push(name+' clipped at frame edge');
    }
    for (const other of occupied) {
      if (Math.abs(x-other.x)<halfWidth+other.halfWidth && Math.abs(y-other.y)<halfHeight+other.halfHeight) {
        issues.push(name+' overlaps '+other.name);
      }
    }
    occupied.push({name,x,y,halfWidth,halfHeight});
  }
  return issues;
}

// World-space protection for foreground props, including the full wing or prop radius.
export function inspectSightlines(camera,humans,props){
  const issues=[]
  const origin=camera.getWorldPosition(new Vector3())
  const near=new Vector3()
  for(const {actor,name} of humans){
    if(!visible(actor.root))continue
    const head=actor.bones.head
    const scale=head.getWorldScale(new Vector3()).length()/Math.sqrt(3)
    const eyes=anchor(head,[0,.19,.16])
    const sight=new Line3(origin,eyes)
    for(const prop of props){
      if(!(prop.radius>0&&Number.isFinite(prop.radius)))throw Error('Invalid prop radius')
      const center=anchor(prop.node,prop.offset)
      if(!visible(prop.node))continue
      sight.closestPointToPoint(center,true,near)
      const faceRadius=.115*scale*near.distanceTo(origin)/origin.distanceTo(eyes)
      if(near.distanceTo(center)<faceRadius+prop.radius)issues.push(prop.name+' masks '+name+' eyes')
    }
  }
  return issues
}

// Narrow phase for rigid box props and set pieces, including deforming garments.
export function inspectMeshSet(cast,boxes,tolerance=.004){
  const issues=[],p=new Vector3()
  for(const {actor,name} of cast){
    const centers=actor.bones?.head ? Object.values(actor.bones).filter(b=>b?.isBone).map(b=>b.getWorldPosition(new Vector3())) : []
    const center=actor.root.getWorldPosition(new Vector3())
    const near=boxes.filter(({node,min,max})=>{
      if(!visible(node))return false
      const lo=new Vector3(...min),hi=new Vector3(...max)
      const inverse=node.matrixWorld.clone().invert()
      return (centers.length?centers:[center]).some(c=>{
        p.copy(c).applyMatrix4(inverse)
        return p.distanceTo(p.clone().clamp(lo,hi))<(centers.length?.72:2.6)
      })
    })
    if(!near.length) continue
    const pending=new Set(near)
    actor.root.traverse(mesh=>{
      if(!pending.size||!mesh.isMesh||mesh.userData.outline||!visible(mesh))return
      const transform=mesh.matrixWorld.clone()
      for(const box of pending){
        const {min,max,node}=box
        transform.copy(node.matrixWorld).invert().multiply(mesh.matrixWorld)
        const ids=mesh.geometry.userData.surfaceVertices
        const count=ids?.length??mesh.geometry.attributes.position.count
        for(let i=0;i<count;i++){
          mesh.getVertexPosition(ids?ids[i]:i,p).applyMatrix4(transform)
          if(p.x>min[0]+tolerance&&p.x<max[0]-tolerance&&p.y>min[1]+tolerance&&p.y<max[1]-tolerance&&p.z>min[2]+tolerance&&p.z<max[2]-tolerance){
            issues.push(name+' '+mesh.name+' penetrates '+box.name)
            pending.delete(box)
            break
          }
        }
      }
    })
  }
  return issues
}
