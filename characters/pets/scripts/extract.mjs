import {tabby} from '../../../kit/engine/tabby.js'
import * as T from '../../../kit/engine/lib/three.module.js'
import {writeFileSync} from 'node:fs'
// Skip the browser paint calls. Blender materials are built independently.
global.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}})})}
const scene=new T.Scene(), pet=tabby(scene,new T.Texture({width:1024,height:1024}))
scene.updateMatrixWorld(true)
const data=[]
scene.traverse(o=>{
 if(!o.isMesh&&!o.isLineSegments)return
 const g=o.geometry.clone().applyMatrix4(o.matrixWorld),a=g.attributes
 const kind=a.mask?'hood':a.eyeCoord?'eye':o.isLineSegments?'hair':o.name|| (a.color?'tail':o.material.color.getHexString())
 const arr=x=>x&&Array.from(x.array)
 data.push({kind,p:arr(a.position),i:arr(g.index),uv:a.mask&&arr(a.uv),mask:arr(a.mask),eye:arr(a.eyeCoord),color:arr(a.color)})
})
console.log(data.map(x=>x.kind).join(' '))
writeFileSync('work/mesh.json',JSON.stringify(data))
