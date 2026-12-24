import {Vector3, Box3, BoxGeometry, Group, Mesh, MeshStandardMaterial, Object3D} from './lib/three.module.js'

// Dimensions in metres. Local origin is on the floor under the support centre.
function furniture(width, depth, height, thickness, leg, inset, top, frame) {
  const parts = [[0,height-thickness/2,0,width,thickness,depth,top]]
  for (const x of [-1,1]) for (const z of [-1,1])
    parts.push([x*(width/2-inset),(height-thickness)/2,z*(depth/2-inset),
      leg,height-thickness,leg,frame])
  return {height,parts}
}

export const props = Object.freeze({
  bench: () => {
    const parts=[[0,.2415,0,.60,.073,.418,'#783530'],[0,.197,0,.58,.037,.401,'#462735']]
    for (const x of [-.24,.24]) for (const z of [-.155,.155])
      parts.push([x,.10,z,.044,.2,.046,'#4e2930'])
    return {height:.278,parts}
  },
  table: () => furniture(.84,.48,.72,.045,.052,.065,'#ad754c','#503338')
})

const plans = new Map()
function checkKeys(value, keys) {
  if (!value || Object.getPrototypeOf(value)!==Object.prototype ||
      Object.keys(value).some(key=>!keys.includes(key))) throw Error('Invalid environment options')
}
function bounded(value, min, max) {
  if (!Number.isFinite(value) || value<min || value>max) throw RangeError('Invalid environment dimension or position')
  return value
}

// Only immutable layout data is shared. Actors can move the instantiated props independently.
export function roomPlan(options={}) {
  checkKeys(options,['width','depth','scale','seed','items'])
  const {width=5,depth=6,scale=1,seed=0,items=[{type:'bench',z:-.355*scale}]}=options
  bounded(width,2,50)
  bounded(depth,2,50)
  bounded(scale,.5,2)
  if (!Number.isSafeInteger(seed) || !Array.isArray(items) || items.length>64) throw Error('Invalid seed or items')
  const placements=Array.from(items,(item,index)=>{
    checkKeys(item,['id','type','x','z'])
    const {type,id=type+index,x=0,z=0}=item
    if (typeof type!=='string' || !Object.hasOwn(props,type) ||
        typeof id!=='string' || !/^[a-z][a-z0-9_-]{0,47}$/i.test(id) || id==='floor')
      throw Error('Invalid prop type or id')
    return Object.freeze({type,id,x:bounded(x,-width/2,width/2),z:bounded(z,-depth/2,depth/2)})
  })
  if (new Set(placements.map(p=>p.id)).size!==placements.length) throw Error('Duplicate prop id')
  const key=JSON.stringify([width,depth,scale,seed,placements])
  if (plans.has(key)) return plans.get(key)
  const palettes=[['#b88e72','#e1d5bf'],['#95715f','#b6ceca'],['#a77b62','#dec3b1']]
  const [floor,wall]=palettes[Math.abs(seed)%palettes.length]
  const plan=Object.freeze({width,depth,scale,seed,floor,wall,items:Object.freeze(placements)})
  if (plans.size>=32) plans.delete(plans.keys().next().value)
  plans.set(key,plan)
  return plan
}

function overlaps(a,b) {
  return ['x','y','z'].every(k=>Math.min(a.max[k],b.max[k])-Math.max(a.min[k],b.min[k])>1e-6)
}

export function createRoom(options) {
  const plan=roomPlan(options)
  const {width,depth,scale}=plan
  const root=new Group(), objects=new Map(), anchors=new Map()
  const cube=new BoxGeometry(), materials=new Map()
  function box(parent,[x,y,z,w,h,d,color]) {
    if (!materials.has(color)) materials.set(color,new MeshStandardMaterial({color,roughness:.8}))
    const mesh=new Mesh(cube,materials.get(color))
    mesh.position.set(x,y,z)
    mesh.scale.set(w,h,d)
    mesh.receiveShadow=true
    mesh.castShadow=parent!==root
    parent.add(mesh)
    return mesh
  }
  function anchor(parent,id,y) {
    const marker=new Object3D()
    marker.position.y=y
    parent.add(marker)
    anchors.set(id,marker)
  }
  const slab=box(root,[0,-.05,0,width,.1,depth,plan.floor])
  box(root,[0,1.6,-depth/2-.05,width,3.2,.1,plan.wall])
  anchor(root,'floor',0)
  for (const {type,id,x,z} of plan.items) {
    const group=new Group()
    group.name=id
    group.position.set(x,0,z)
    group.scale.setScalar(scale)
    root.add(group)
    objects.set(id,group)
    const {height,parts}=props[type]()
    for (const part of parts) box(group,part)
    anchor(group,id,height)
  }

  // World-space broad phase for upright rooms. Touching a surface is allowed.
  function inspect(actorBounds) {
    root.updateWorldMatrix(true,true)
    const floor=new Box3().setFromObject(slab)
    const issues=[], seen=[]
    for (const [id,obj] of objects) {
      if (!obj.visible) continue
      const bounds=new Box3().setFromObject(obj)
      if (Math.abs(bounds.min.y-floor.max.y)>1e-6 ||
          ['x','z'].some(k=>bounds.min[k]<floor.min[k]-1e-6 || bounds.max[k]>floor.max[k]+1e-6))
        issues.push(id+' outside floor')
      for (const [other,prior] of seen)
        if (overlaps(bounds,prior)) issues.push(id+' overlaps '+other)
      seen.push([id,bounds])
      if (actorBounds && obj.children.some(part=>part.isMesh && overlaps(actorBounds,new Box3().setFromObject(part))))
        issues.push('actor overlaps '+id)
    }
    return issues
  }
  function dispose() {
    root.removeFromParent()
    cube.dispose()
    for (const material of materials.values()) material.dispose()
  }
  return {root,slab,plan,objects,anchors,inspect,dispose}
}


// Rani 16.2 and compatible variants. Bind once, sample after posing.
// All distances returned are signed metres in world space.
export function raniContacts(actor,room,seatId='bench0') {
  const seat=room.objects.get(seatId)
  const denim=actor.meshes.filter(m=>m.material.name==='Indigo denim')
  const soles={L:[],R:[]}
  for (const mesh of actor.meshes.filter(m=>m.material.name==='Sole')) {
    const {skinIndex,skinWeight}=mesh.geometry.attributes
    for(let i=0;i<skinIndex.count;i++) {
      let j=0
      for(let k=1;k<4;k++) if(skinWeight.getComponent(i,k)>skinWeight.getComponent(i,j)) j=k
      const bone=mesh.skeleton.bones[skinIndex.getComponent(i,j)]
      if(bone!==actor.bones.footL && bone!==actor.bones.footR) continue // Sole material also appears on the head
      soles[bone===actor.bones.footL?'L':'R'].push([mesh,i])
    }
  }
  if(!seat || !denim.length || !soles.L.length || !soles.R.length) throw Error('Missing seat or Rani contact geometry')
  const floor=new Box3(), top=new Box3(), point=new Vector3()
  const scale=actor.profile?.scale??1
  function sample(mesh,i) {
    mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld)
    if(!Number.isFinite(point.x+point.y+point.z)) throw Error('Invalid contact vertex')
  }
  function inside(box) {
    return point.x>=box.min.x && point.x<=box.max.x && point.z>=box.min.z && point.z<=box.max.z
  }
  return function inspect({feet={},seated=false}={}) {
    actor.root.updateWorldMatrix(true,true)
    room.root.updateWorldMatrix(true,true)
    floor.setFromObject(room.slab)
    const issues=room.inspect(), gaps={}
    for(const side of ['L','R']) {
      let low=Infinity, outside=false
      for(const [mesh,i] of soles[side]) {
        sample(mesh,i)
        if(!inside(floor)) outside=true
        low=Math.min(low,point.y-floor.max.y)
      }
      gaps[side]=low
      const lift=(feet[side]?.lift??0)*scale
      if(outside) issues.push('outside floor '+side)
      if(!Number.isFinite(lift) || low<-.0001 || Math.abs(low-lift)>.002) issues.push('sole '+side)
    }
    let gap=Infinity
    if(seat.visible) {
      top.setFromObject(seat)
      for(const mesh of denim) for(let i=0;i<mesh.geometry.attributes.position.count;i++) {
        sample(mesh,i)
        if(inside(top)) gap=Math.min(gap,point.y-top.max.y)
      }
    }
    if(gap<-.0001) issues.push('seat penetration')
    if(seated && gap>.007*scale) issues.push('seat gap')
    return {issues,gaps,seatGap:Number.isFinite(gap)?gap:null}
  }
}
