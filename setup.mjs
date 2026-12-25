import { mkdir, copyFile, cp } from 'node:fs/promises'
import { constants } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
const root = fileURLToPath(new URL('.', import.meta.url))
const runtime = path.join(root, '.cache/videoai/runtime')
await mkdir(runtime, {recursive:true})
for (const name of ['three.module.js','three-LICENSE']) {
  try {
    await copyFile(path.join(root,'kit/runtime',name),path.join(runtime,name),constants.COPYFILE_EXCL)
  } catch (err) { if (err.code !== 'EEXIST') throw err }
}
await cp(path.join(root,'skills/projectvideo'),path.join(root,'.agents/skills/projectvideo'),{recursive:true,force:false})
console.log('Runtime and workspace skill installed. Existing local files preserved.')
