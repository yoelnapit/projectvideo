import * as T from './lib/three.module.js'
function encode(data){
 const bytes=new Uint8Array(data.buffer,data.byteOffset,data.byteLength)
 let s=''
 for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384))
 return btoa(s)
}
// Secondary rays see the set; primary rays retain the approved WebGL plate.
export function traceGeometry(scene,actors=null){
 const swatches=new Map(),geometry=new Map(),instances=[],points=[],matrix=new T.Matrix4()
 scene.traverseVisible(o=>{
  if(o.isPointLight)points.push({position:o.getWorldPosition(new T.Vector3()).toArray(),color:o.color.toArray(),power:o.intensity})
  if(o.userData.grasp||!o.isMesh||o.isSkinnedMesh||o.material.transparent||Array.isArray(o.material))return
  let parent=o
  while(parent&&!parent.userData.traceSet)parent=parent.parent
  if(!parent&&!actors)return
  if(actors&&(actors.has(o)||o.userData.sky||o.material.side===T.BackSide))return
  if(actors&&instances.length+(o.isInstancedMesh?o.count:1)>15000)throw Error('Scene exceeds 15000 objects. Use hybrid cycles.')
  const g=o.geometry,p=g.attributes.position
  if(!p||!o.material.color||!o.material.visible)return
  if(!geometry.has(g)){
   const verts=new Float32Array(3*p.count)
   for(let i=0;i<p.count;i++)verts.set([p.getX(i),p.getY(i),p.getZ(i)],3*i)
   const idx=g.index?new Uint32Array(g.index.array):Uint32Array.from({length:p.count},(_,i)=>i)
   geometry.set(g,{id:geometry.size,pos:encode(verts),idx:encode(idx)})
  }
  const m=o.material
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   const color=m.color.clone()
   const image=m.map?.image
   if(actors&&image?.width&&image.height&&typeof document!=='undefined'&&!image.data){
    if(!swatches.has(image)){
     const c=document.createElement('canvas')
     c.width=c.height=1
     const ctx=c.getContext('2d')
     ctx.drawImage(image,0,0,1,1)
     const [r,g,b]=ctx.getImageData(0,0,1,1).data
     swatches.set(image,new T.Color().setRGB(r/255,g/255,b/255,T.SRGBColorSpace))
    }
    color.multiply(swatches.get(image))
   }
   if(o.isInstancedMesh){
    o.getMatrixAt(i,matrix);matrix.premultiply(o.matrixWorld)
    if(o.instanceColor){const tint=new T.Color();o.getColorAt(i,tint);color.multiply(tint)}
   }else matrix.copy(o.matrixWorld)
   instances.push({id:geometry.get(g).id,matrix:matrix.toArray(),color:color.toArray(),roughness:m.roughness??.7,metal:m.metalness??0})
  }
 })
 return {shapes:Array.from(geometry.values()),instances,points}
}
// Snapshot after IK, morph targets, corrective vertices and camera fit.
export function captureCinema(renderer,scene,camera,cast,look,includeSet=true){
 scene.updateMatrixWorld(true);camera.updateMatrixWorld(true)
 const actors=new Set(),meshes=[],lights=[],v=new T.Vector3()
 for(const {actor} of cast)for(const mesh of [...actor.meshes,...(actor.gripMeshes??[])]){
  actors.add(mesh)
  let shown=true
  for(let o=mesh;o;o=o.parent)if(!o.visible)shown=false
  if(!shown||!mesh.material.visible||mesh.geometry.index?.count===0)continue
  const g=mesh.geometry,n=g.attributes.position.count
  const pos=new Float32Array(3*n)
  for(let i=0;i<n;i++){
   mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld)
   if(!Number.isFinite(v.x+v.y+v.z))throw Error('Nonfinite baked mesh')
   pos.set([v.x,v.y,v.z],3*i)
  }
  const idx=g.index?new Uint32Array(g.index.array):Uint32Array.from({length:n},(_,i)=>i)
  const m=mesh.material
  const attr=g.attributes.color
  let colors
  if(m.vertexColors&&attr){
   const values=new Float32Array(4*n)
   for(let i=0;i<n;i++)values.set([attr.getX(i)*m.color.r,attr.getY(i)*m.color.g,attr.getZ(i)*m.color.b,1],4*i)
   colors=encode(values)
  }
  const rest=g.attributes.restFiber
  meshes.push({textile:m.userData.textile,tileScale:m.userData.tileScale,fiber:rest?encode(new Float32Array(rest.array)):undefined,colors,name:m.name,color:m.color?.toArray()??[.4,.4,.4],pos:encode(pos),idx:encode(idx)})
 }
 if(!meshes.length)throw Error('No character meshes')
 const matte=[0,0xffffff].map(color=>new T.MeshBasicMaterial({color,fog:false,side:T.DoubleSide}))
 const saved=[],bg=scene.background,shadows=renderer.shadowMap.enabled
 let mask
 try{
  scene.background=new T.Color(0);renderer.shadowMap.enabled=false
  scene.traverseVisible(o=>{
   if(o.isDirectionalLight)lights.push({color:o.color.toArray(),energy:o.intensity,dir:o.getWorldPosition(new T.Vector3()).sub(o.target.getWorldPosition(new T.Vector3())).normalize().toArray()})
   if(!o.material)return
   saved.push([o,o.material,o.visible])
   if(!o.isMesh||o.userData.sky||o.material.transparent&&!actors.has(o)||o.material.side===T.BackSide)o.visible=false
   else o.material=matte[+actors.has(o)]
  })
  renderer.setRenderTarget(null);renderer.render(scene,camera)
  mask=renderer.domElement.toDataURL('image/png').split(',')[1]
 }finally{
  for(const [o,m,visible] of saved){o.material=m;o.visible=visible}
  matte.forEach(m=>m.dispose());scene.background=bg;renderer.shadowMap.enabled=shadows
 }
 const [width,height]=renderer.getSize(new T.Vector2()).toArray()
 return {set:includeSet?traceGeometry(scene,includeSet==='scene'?actors:null):undefined,width,height,matrix:camera.matrixWorld.toArray(),fov:camera.getEffectiveFOV(),zoom:1+(look.breathing??0),meshes,lights,mask}
}
