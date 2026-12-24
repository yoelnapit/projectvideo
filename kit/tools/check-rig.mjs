import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {Scene,Vector3} from '../engine/lib/three.module.js'
import {loadActor} from '../engine/glb-actor.js'
import {inspectHands,raniDriver,planWalk,naturalWalkPose,walkProfile} from '../engine/rani-motion.js'
import {inspectBlocking} from '../engine/stage-clearance.js'

// Strip embedded image/texture references in memory only when running in Node (no DOM/self.URL).
// Leaves all geometry, skinning, bones, morph targets, and disk files completely untouched.
function stripTexturesForHeadless(bytes){
 if(typeof self!=='undefined'&&self?.URL?.createObjectURL)return bytes
 const buf=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 if(buf.length<28||buf.readUInt32LE(0)!==0x46546c67)return bytes
 const jsonLen=buf.readUInt32LE(12)
 const g=JSON.parse(buf.subarray(20,20+jsonLen).toString('utf8'))
 if(!g.images?.length&&!g.textures?.length)return bytes
 delete g.images;delete g.textures;delete g.samplers
 for(const m of g.materials||[]){
  if(m.pbrMetallicRoughness){
   delete m.pbrMetallicRoughness.baseColorTexture
   delete m.pbrMetallicRoughness.metallicRoughnessTexture
  }
  delete m.normalTexture;delete m.occlusionTexture;delete m.emissiveTexture
  if(m.extensions){
   delete m.extensions.KHR_materials_clearcoat
   delete m.extensions.KHR_materials_sheen
   delete m.extensions.KHR_materials_specular
   if(!Object.keys(m.extensions).length)delete m.extensions
  }
 }
 let jsonBuf=Buffer.from(JSON.stringify(g),'utf8')
 const pad=(4-(jsonBuf.length%4))%4
 if(pad)jsonBuf=Buffer.concat([jsonBuf,Buffer.alloc(pad,0x20)])
 const binChunk=buf.subarray(20+jsonLen)
 const header=Buffer.alloc(20)
 header.writeUInt32LE(0x46546c67,0)
 header.writeUInt32LE(2,4)
 header.writeUInt32LE(20+jsonBuf.length+binChunk.length,8)
 const jhLen=jsonBuf.length
 header.writeUInt32LE(jhLen,12)
 header.writeUInt32LE(0x4e4f534a,16)
 return Buffer.concat([header,jsonBuf,binChunk])
}

// Local validation, no server or renderer. Exercise both support legs before staging.
export async function checkRig(file){
 const raw=await readFile(file)
 const bytes=stripTexturesForHeadless(raw)
 const actor=await loadActor(new Scene(),new Response(bytes))
 try{
  for(const morph of ['Blink','Smile'])if(!actor.morphs.has(morph))throw Error('Missing '+morph)
  const drive=raniDriver(actor), profile=walkProfile(actor)
  for(const side of ['L','R']){
   const b=actor.bones
   if(b['thigh'+side].parent!==b.hips||b['shin'+side].parent!==b['thigh'+side]||b['foot'+side].parent!==b['shin'+side]||b.spine.parent!==b.hips)throw Error('Unsupported joint hierarchy '+side)
  }
  let maxSlip=0
  for(const lead of ['R','L']){
   const plan=planWalk(actor,{lead,distance:1.24,frames:144})
   const locks={}
   for(let f=0;f<=144;f++){
    const pose=naturalWalkPose({...plan,f})
    const issues=drive(pose)
    issues.push(...inspectHands(actor),...inspectBlocking({humans:[{actor,name:'rig'}]}))
    if(issues.length)throw Error(lead+' frame '+f+' '+issues.join(', '))
    for(const side of ['L','R']){
     if(pose.feet[side].lift>.00001){delete locks[side];continue}
     const point=actor.bones['foot'+side].getWorldPosition(new Vector3())
     locks[side]??=point
     maxSlip=Math.max(maxSlip,point.distanceTo(locks[side]))
    }
   }
  }
  if(!(maxSlip<.001))throw Error('Planted ankle displacement '+maxSlip)
  return {file,identity:actor.profile?.dna,frames:290,maxSlipMm:+(maxSlip*1000).toFixed(4),profile}
 }finally{actor.dispose()}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(!process.argv[2])throw Error('Supply a local human GLB')
 for(const file of process.argv.slice(2))console.log(JSON.stringify(await checkRig(file)))
}
