import {GLTFLoader} from './lib/GLTFLoader.js'
import {AnimationMixer,Group,LoadingManager} from './lib/three.module.js'

// Each actor owns its skeleton. Load only self-contained binary assets.
export function parseActor(buffer){
 const manager=new LoadingManager()
 manager.setURLModifier(url=>{
  if(!/^(blob:|data:)/.test(url))throw Error('Embed GLB resources')
  return url
 })
 if(new DataView(buffer).getUint32(0,true)!==0x46546c67)throw Error('Expected GLB')
 return new GLTFLoader(manager).parseAsync(buffer,'')
}
export async function loadActor(scene,url){
 const res=url instanceof Response?url:await fetch(url)
 if(!res.ok)throw Error('Missing model '+url)
 const gltf=await parseActor(await res.arrayBuffer())
 const root=new Group(),bones={},morphs=new Map(),meshes=[]
 root.add(gltf.scene)
 root.traverse(o=>{
  if(o.isBone)bones[o.name]=o
  if(!o.isMesh)return
  meshes.push(o)
  o.castShadow=o.receiveShadow=true
  if(o.isSkinnedMesh)o.frustumCulled=false
  for(const [key,i] of Object.entries(o.morphTargetDictionary||{})){
   if(!morphs.has(key))morphs.set(key,[])
   morphs.get(key).push([o,i])
  }
 })
 if(!meshes.length)throw Error('No visible geometry in GLB')
 scene.add(root)
 const mixer=new AnimationMixer(root)
 return {root,bones,meshes,morphs,profile:gltf.userData?.videoai,extras:gltf.asset?.extras??null,clips:gltf.animations,mixer,
  express(key,v){
   if(!morphs.has(key)||!Number.isFinite(v))throw Error('Invalid expression '+key)
   for(const [o,i] of morphs.get(key))o.morphTargetInfluences[i]=Math.min(1,Math.max(0,v))
  },
  dispose(){
   mixer.stopAllAction();mixer.uncacheRoot(root);root.removeFromParent()
   const assets=new Set()
   for(const o of meshes){
    assets.add(o.geometry);if(o.skeleton)assets.add(o.skeleton)
    for(const m of [o.material].flat()){
     assets.add(m)
     for(const v of Object.values(m))if(v?.isTexture)assets.add(v)
    }
   }
   for(const a of assets)a.dispose()
  }}
}
