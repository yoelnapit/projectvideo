// Rani 16.2 -> self-contained 16.3 GLB. No renderer, Blender or network needed.
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises'
import {createHash,randomUUID} from 'node:crypto'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
const here=fileURLToPath(import.meta.url)
const base=new URL('../../characters/humans/models/Rani-16.2.glb',import.meta.url)
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const fields={height:[1.7027,1.48,1.95],build:[1,.84,1.19],age:[28,18,75],posture:[0,-.07,.13],
 jaw:[1,.86,1.16],nose:[1,.75,1.3],eyes:[1,.88,1.09],face:[1,.92,1.08]}
const styles={hair:['bob','crop','waves'],outfit:['bomber','fitted','parka'],pants:['straight','taper','wide'],shoes:['boots','low','high']}
const swatches={skin:['Honey'],hairColor:['Mahogany','Chestnut','Cinnamon'],coat:['Flight twill'],denim:['Indigo denim'],scarf:['Persimmon']}
export function dna(raw){
 if(!raw||typeof raw.id!=='string'||!(/^[a-z][a-z0-9_-]{0,47}$/).test(raw.id))throw Error('Invalid character id')
 const d={id:raw.id}
 for(const k of Object.keys(raw))if(!Object.hasOwn({...fields,...styles,...swatches,id:1},k))throw Error('Unknown option '+k)
 for(const [k,[v,min,max]] of Object.entries(fields)){
  const x=raw[k]===undefined?v:raw[k]
  if(!Number.isFinite(x)||x<min||x>max)throw RangeError(k)
  d[k]=x
 }
 for(const [k,list] of Object.entries(styles)){
  d[k]=raw[k]??list[0]
  if(!list.includes(d[k]))throw Error(k)
 }
 for(const k of Object.keys(swatches))if(raw[k]!==undefined){
  if(typeof raw[k]!=='string'||!/^#[0-9a-f]{6}$/i.test(raw[k]))throw Error(k)
  d[k]=raw[k].toLowerCase()
 }
 return d
}
const smooth=(x,a,b)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
const bell=x=>Math.exp(-x*x)
function deform(d,material){
 const hair=swatches.hairColor.includes(material)
 const age=(d.age-28)/47
 return (x,y,z)=>{
  const u=Math.abs(x),s=Math.sign(x)
  if(y>1.19){
   const head=smooth(y,1.19,1.29)
   const jaw=bell((y-1.30)/.062)
   x*=1+head*((d.face-1)+(d.jaw-1+.04*age)*jaw)
   if(z>.065){
    const front=smooth(z,.065,.118)
    const eye=front*bell((u-.091)/.065)*bell((y-1.419)/.067)
    x+=s*(u-.091)*(d.eyes-1)*eye
    y+=(y-1.419)*(d.eyes-1)*eye
    z+=front*((d.nose-1)*.048*bell(x/.034)*bell((y-1.357)/.038)-.005*age*bell((u-.12)/.065)*bell((y-1.361)/.042))
   }
   if(hair){
    const w=(1-smooth(y,1.32,1.485))*(1-smooth(z,-.025,.048))
    if(d.hair==='crop'){y+=.071*w;x*=1-.068*w;z*=1-.09*w}
    if(d.hair==='waves'){
     const flow=Math.sin(73*y+13*x)
     x*=1+w*(.043+.045*flow);z-=w*(.013+.009*flow);y-=.036*w
    }
   }
  }else{
   const leg=smooth(y,.15,.39)*(1-smooth(y,.60,.77))
   const torso=smooth(y,.49,.76)*(1-smooth(y,1.025,1.19))
   const cut=d.outfit==='parka'?.085:d.outfit==='fitted'?-.075:0
   const fit=torso*((d.build-1)+cut*bell((y-.858)/.125))
   const taper=(d.pants==='wide'?.14:d.pants==='taper'?-.10:0)*bell((y-.266)/.123)
   const width=leg*((d.build-1)*.55+taper)
   x+=s*(u-.101)*width+x*fit
   z*=1+width+fit*1.06
   if(y<.33){
    const h=d.shoes==='high'?.04:d.shoes==='low'?-.055:0
    y+=h*smooth(y,.07,.204)*(1-smooth(y,.204,.33))
    z+=h*.19*smooth(z,.04,.17)*(1-smooth(y,.10,.21))
   }
   if(d.outfit==='parka'&&y>.68&&y<.88&&['Flight twill','Storm rib','Canvas','Brushed brass','Seam'].includes(material))
    y-=.036*(1-smooth(y,.751,.88))*(1-smooth(u,.17,.209))
  }
  return [x,y,z]
 }
}
function compile(bytes,d){
 const len=bytes.readUInt32LE(12),g=JSON.parse(bytes.toString('utf8',20,20+len))
 const bin=Buffer.from(bytes.subarray(28+len))
 const scale=d.height/1.7027
 function view(i){
  const a=g.accessors[i],v=g.bufferViews[a.bufferView]
  if(v.byteStride||a.sparse)throw Error('Expected packed Rani accessors')
  const Type=({5126:Float32Array,5123:Uint16Array,5125:Uint32Array})[a.componentType]
  return new Type(bin.buffer,bin.byteOffset+(v.byteOffset||0)+(a.byteOffset||0),a.count*({VEC3:3,MAT4:16,SCALAR:1})[a.type])
 }
 function bounds(id,p){
  const a=g.accessors[id];a.min=[Infinity,Infinity,Infinity];a.max=a.min.map(()=>-Infinity)
  for(let i=0;i<p.length;i++){
   if(!Number.isFinite(p[i]))throw Error('Nonfinite geometry')
   const j=i%3;a.min[j]=Math.min(a.min[j],p[i]);a.max[j]=Math.max(a.max[j],p[i])
  }
 }
 const painted=new Set()
 for(const part of g.meshes[0].primitives){
  const m=g.materials[part.material],p=part.attributes.POSITION
  const warp=deform(d,m.name),pos=view(p),orig=pos.slice()
  for(let i=0;i<pos.length;i+=3){
   const v=warp(orig[i],orig[i+1],orig[i+2])
   for(let k=0;k<3;k++)pos[i+k]=scale*v[k]
  }
  bounds(p,pos)
  for(const t of part.targets){
   if(t.POSITION===undefined)continue
   const sparse=g.accessors[t.POSITION].sparse
   const sparseView=(part,T,n)=>new T(bin.buffer,bin.byteOffset+(g.bufferViews[part.bufferView].byteOffset||0)+(part.byteOffset||0),n)
   const ids=sparse?sparseView(sparse.indices,({5121:Uint8Array,5123:Uint16Array,5125:Uint32Array})[sparse.indices.componentType],sparse.count):null
   const values=sparse?sparseView(sparse.values,Float32Array,3*sparse.count):null
   const delta=sparse?new Float32Array(pos.length):view(t.POSITION)
   if(ids)for(let j=0;j<ids.length;j++)for(let c=0;c<3;c++)delta[3*ids[j]+c]=values[3*j+c]
   for(let i=0;i<delta.length;i+=3){
    if(!(delta[i]||delta[i+1]||delta[i+2]))continue
    const v=warp(orig[i]+delta[i],orig[i+1]+delta[i+1],orig[i+2]+delta[i+2])
    for(let k=0;k<3;k++)delta[i+k]=v[k]*scale-pos[i+k]
   }
   if(ids)for(let j=0;j<ids.length;j++)for(let c=0;c<3;c++)values[3*j+c]=delta[3*ids[j]+c]
   bounds(t.POSITION,delta)
  }
  const normal=view(part.attributes.NORMAL),indices=view(part.indices),sum=new Float32Array(pos.length)
  for(let i=0;i<indices.length;i+=3){
   const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3
   const x=pos[b]-pos[a],y=pos[b+1]-pos[a+1],z=pos[b+2]-pos[a+2]
   const u=pos[c]-pos[a],v=pos[c+1]-pos[a+1],w=pos[c+2]-pos[a+2]
   for(const j of [a,b,c]){sum[j]+=y*w-z*v;sum[j+1]+=z*u-x*w;sum[j+2]+=x*v-y*u}
  }
  for(let i=0;i<sum.length;i+=3){
   const l=Math.hypot(sum[i],sum[i+1],sum[i+2])
   if(l>1e-12)for(let j=i;j<i+3;j++)normal[j]=sum[j]/l
  }
  if(!painted.has(m))for(const [k,names] of Object.entries(swatches))if(d[k]&&names.includes(m.name)){
   const shade=k==='hairColor'?[1,1.45,1.9][names.indexOf(m.name)]:1
   m.pbrMetallicRoughness.baseColorFactor=[...[1,3,5].map(i=>Math.min(1,shade*(parseInt(d[k].slice(i,i+2),16)/255)**2.2)),1]
  }
  painted.add(m)
 }
 for(const node of g.nodes)if(node.translation)node.translation=node.translation.map(x=>x*scale)
 const inv=view(g.skins[0].inverseBindMatrices)
 for(let i=0;i<inv.length;i+=16)for(let j=12;j<15;j++)inv[i+j]*=scale
 g.extras={...g.extras,videoai:{version:'16.3',dna:d,scale}}
 const json=Buffer.from(JSON.stringify(g)),n=Math.ceil(json.length/4)*4
 const h=Buffer.alloc(20+n,32);bytes.copy(h,0,0,20);h.writeUInt32LE(n,12);h.writeUInt32LE(h.length+8+bin.length,8);json.copy(h,20)
 return Buffer.concat([h,bytes.subarray(20+len,28+len),bin])
}
async function atomic(file,bytes){
 const tmp=file+'.'+randomUUID()+'.tmp'
 await writeFile(tmp,bytes,{flag:'wx'});await rename(tmp,file)
}
export async function buildCharacter(raw,folder){
 const d=dna(raw),src=await readFile(base),source=sha(src)
 if(source!=='dd639e8faee6548170911d5d71885e8e930b1cca019713e0b3f70fa134ddb0ab')throw Error('Expected the verified Rani 16.2 base')
 const key=sha(JSON.stringify(d)+source+sha(await readFile(here)))
 const file=join(folder,d.id+'-'+key.slice(0,16)+'.glb'),meta=file+'.json'
 await mkdir(folder,{recursive:true})
 try{
  const record=JSON.parse(await readFile(meta,'utf8'))
  if(record.key===key&&record.digest===sha(await readFile(file)))return {file,cached:true}
 }catch(e){if(e.code!=='ENOENT'&&!(e instanceof SyntaxError))throw e}
 const output=compile(src,d)
 await atomic(file,output)
 await atomic(meta,JSON.stringify({key,source,dna:d,digest:sha(output)},null,2))
 return {file,cached:false}
}
if(process.argv[1]&&resolve(process.argv[1])===here){
 const [, ,spec,folder]=process.argv
 if(!spec||!folder)throw Error('node character.mjs <profile.json> <cache-folder>')
 console.log(JSON.stringify(await buildCharacter(JSON.parse(await readFile(spec,'utf8')),folder)))
}
