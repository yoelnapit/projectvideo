import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
const tools=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(tools,'../../.cache/studio-benchmark')
fs.mkdirSync(root,{recursive:true})
const dir=fs.mkdtempSync(path.join(root,'run-'))
const script=(file,args,env={})=>{
 const r=spawnSync(process.execPath,[path.join(tools,file+'.mjs'),...args],{encoding:'utf8',env:{...process.env,...env}})
 if(r.status!==0)throw Error((r.stderr||r.stdout||String(r.error)).slice(0,900))
 return r.stdout
}
const rows=[]
const beat=(actions,seconds=2,camera={})=>({seconds,actions,camera})
const prop=kind=>({actor:0,prop:{kind}})
const cases={
 crossing:{beats:[beat([{actor:0,walk:{distance:.72},prop:{kind:'cup'},emotion:'curious'},{actor:1,emotion:'amused'}]),beat([{actor:0,lookAt:[1.6,1.42,2],emotion:'surprised'}],1)]},
 jog:{beats:[beat([{actor:0,walk:{jog:true,distance:1.08}}],2)]},
 stairs:{beats:[beat([{actor:1,walk:{distance:.61,rise:.057}}])]},
 seating:{set:'loft',layout:'office',beats:[beat([prop('chair')],2.5)]},
 hands:{beats:['cup','pen','book','phone'].map(k=>beat([prop(k)],1.6))},
 driving:{solo:true,beats:[beat([{actor:0,prop:{kind:'wheel',position:[0,1.02,.39]}}])]},
 reaction:{set:'loft',beats:[beat([{actor:0,emotion:'worried',lookAtActor:1},{actor:1,emotion:'curious',lookAtActor:0}],1.4),
  beat([{actor:0,emotion:'surprised'}],1.2,{autoExposure:true,portrait:true,focus:0,intent:'reaction'})]}
}
for(const [name,{solo,...recipe}] of Object.entries(cases)){
 const project=path.join(dir,'projects',name),start=performance.now()
 try{
  script('new-project',[name,'--style','anime-3d','--cast',solo?'Bento':'Bento,Hana','--root',dir])
  fs.writeFileSync(path.join(project,'inputs/scene.json'),JSON.stringify({...recipe,seed:327353}))
  script('compile-scene',[project])
  if(!script('compile-scene',[project]).includes('Reused verified'))throw Error('Unexpected recompilation')
  const {frames}=JSON.parse(fs.readFileSync(path.join(project,'web/timeline.json')))
  const args=[path.join(project,'web'),path.join(project,'work/probes')]
  script('render',[...args,'0-'+(frames-1),'--draft'],{VIDEOAI_AUDIT:'1'})
  if(process.argv.includes('--visual'))script('render',[...args,String(Math.floor(frames*.65)),'--draft'],{VIDEOAI_AUDIT:'0',VIDEOAI_CHECK:'1'})
  rows.push({name,frames,ms:Math.round(performance.now()-start)})
 }catch(e){rows.push({name,error:e.message});process.exitCode=1}
 console.log(name,rows.at(-1).error?.slice(0,380)??rows.at(-1).frames)
}
fs.appendFileSync(path.join(root,'history.jsonl'),JSON.stringify({date:new Date(),dir,rows})+'\n')
console.log(dir)
