import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {importBVH} from './import-bvh.mjs'
const dir=fileURLToPath(new URL('../motion/',import.meta.url))
fs.mkdirSync(dir,{recursive:true})
const index={}
const CLIPS = {
  walk: '02_01',
  jog: '02_03',
  lift: '02_06',
  sit: '143_18',
  walk_casual: '07_01',
  turn: '06_12',
  idle: '01_01',
  wave: '143_11',
};
for(const [name,id] of Object.entries(CLIPS)){
 const source=fs.readFileSync(path.join(process.argv[2]??'.cache/motion',id+'.bvh'))
 const {samples,hz,body}=importBVH(source.toString())
 const downsample=track=>{
 const compact=[]
 for(let i=0;i<track.length;i+=4){
  const row=track.slice(i,i+4)
  compact.push(row[0].map((_,k)=>+((row.reduce((a,b)=>a+b[k],0)/row.length)).toFixed(5)))
 }
 return compact
 }
 const compact=downsample(samples)
 const clip={hz:Math.round(hz/4),samples:compact,body:downsample(body)}
 const data=JSON.stringify(clip)
 fs.writeFileSync(path.join(dir,name+'.json'),data)
 index[name]={id,source:'https://github.com/una-dinosauria/cmu-mocap/blob/master/data/'+id.split('_')[0].padStart(3,'0')+'/'+id+'.bvh',sha256:createHash('sha256').update(source).digest('hex'),frames:compact.length,bytes:data.length}
}
fs.writeFileSync(path.join(dir,'index.json'),JSON.stringify(index,null,2))
