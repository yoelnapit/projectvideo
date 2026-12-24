import {Quaternion,Vector3,Euler} from '../engine/lib/three.module.js'
import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

// Y-up BVH, first frame is the neutral calibration pose. Preserve declared rotation order.
export function importBVH(source){
 const [tree,data]=source.split(/\bMOTION\b/)
 const header=data?.match(/^\s*Frames:\s*(\d+)\s+Frame Time:\s*([\d.eE+-]+)\s+/)
 if(!header)throw Error('Missing BVH motion header')
 const hz=1/Number(header[2]),count=Number(header[1]),channels=[],joints=new Set()
 let joint
 for(const [,name,n,list] of tree.matchAll(/(?:ROOT|JOINT)\s+(\S+)|CHANNELS\s+(\d+)\s+([^{}\r\n]+)/g)){
  if(name){joint=name.split(':').pop().toLowerCase();continue}
  const keys=list.trim().split(/\s+/)
  if(keys.length!==+n||keys.some(k=>!/^([XYZ])(rotation|position)$/.test(k)))throw Error('Bad BVH channels')
  joints.add(joint)
  for(const key of keys)channels.push([joint,key])
 }
 const rows=data.slice(header[0].length).trim().split(/\s+/).map(Number)
 if(count<3||!Number.isFinite(hz)||hz<=0||rows.length!==channels.length*count||!rows.every(Number.isFinite))throw Error('Bad BVH frames')
 const names=[['spine','chest','lowerback'],['head'],['leftarm','leftshoulderarm','lshoulder','leftupperarm'],['rightarm','rightshoulderarm','rshoulder','rightupperarm']].map(a=>a.find(k=>joints.has(k)))
 if(names.includes(undefined))throw Error('Need spine, head and both upper arms')
 const body=[],extra=['hips',...['left','right'].flatMap(k=>['upleg','leg','foot','shoulder','forearm','hand'].map(j=>k+j))]
 if(extra.every(k=>joints.has(k)))names.push(...extra)
 const samples=[],rest=[],axes={X:new Vector3(1,0,0),Y:new Vector3(0,1,0),Z:new Vector3(0,0,1)}
 for(let f=0;f<count;f++){
  const angles=names.map((name,i)=>{
   const q=new Quaternion()
   channels.forEach(([id,key],j)=>{
    if(id===name&&key.endsWith('rotation'))q.multiply(new Quaternion().setFromAxisAngle(axes[key[0]],rows[f*channels.length+j]*Math.PI/180))
   })
   if(!f)rest[i]=q.clone().invert()
   return new Euler().setFromQuaternion(q.premultiply(rest[i]),'YXZ')
  })
  const [s,h,l,r]=angles
  if(angles.length>4){
   const hips=angles[4],row=[hips.x,hips.y,hips.z]
   for(const i of [5,11]){
    const [thigh,knee,foot,clavicle,forearm,wrist]=angles.slice(i,i+6)
    row.push(thigh.x,knee.x,foot.x,foot.z,clavicle.z,forearm.x,wrist.x,wrist.y)
   }
   body.push(row.map(v=>+v.toFixed(5)))
  }
  samples.push([s.x,s.y,s.z,h.x,h.y,h.z,-l.x,-r.x].map(v=>+v.toFixed(5)))
 }
 return body.length?{hz,samples,body}:{hz,samples}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [src,dest]=process.argv.slice(2)
 writeFileSync(dest,JSON.stringify(importBVH(readFileSync(src,'utf8'))),{flag:'wx'})
}
