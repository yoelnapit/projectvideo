import {readFile,copyFile} from 'node:fs/promises'
import {constants} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
const base=fileURLToPath(new URL('../../characters/pets/',import.meta.url))
const hash=(...chunks)=>chunks.reduce((h,chunk)=>h.update(chunk),createHash('sha256')).digest('hex')
const [web,...cast]=process.argv.slice(2)
if(!web||!cast.length||cast.some(n=>!['Miso','Biscuit','Frost'].includes(n)))throw Error('Usage: node stage-pets.mjs <prepared web> Miso [Biscuit Frost]')
for(const f of ['glb-actor.js','pet-motion.js']){
 const current=await readFile(new URL('../engine/'+f,import.meta.url))
 if(!current.equals(await readFile(join(web,f))))throw Error('Use a fresh prepared web folder')
}
const exporter=await readFile(join(base,'scripts/export_pets.py'))
for(const id of new Set(cast)){
 const src=join(base,'models',id+'.glb'),dst=join(web,id+'.glb')
 const [key,digest]=JSON.parse(await readFile(join(base,'models',id+'.json')))
 if(hash(await readFile(join(base,'blender',id+'.blend')),exporter)!==key||hash(await readFile(src))!==digest)throw Error('Refresh with export_pets.py: '+id)
 try{await copyFile(src,dst,constants.COPYFILE_EXCL);console.log('Staged',id)}
 catch(error){
  if(error.code!=='EEXIST'||hash(await readFile(dst))!==digest)throw error
  console.log('Reused',id)
 }
}
