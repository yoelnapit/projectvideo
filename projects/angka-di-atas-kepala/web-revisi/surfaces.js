import * as T from './lib/three.module.js'

// One repeatable height field per surface. Linear data, mipmapped at distance.
const tiles=new Map()
export function detail(kind){
 if(tiles.has(kind))return tiles.get(kind)
 const n=256,data=new Uint8Array(n*n*4)
 let seed=3421
 const noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)-.5
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=x*Math.PI/4,v=y*Math.PI/4
  const h=kind==='cloth'?Math.cos(u)*Math.sin(v)*.62+.24*Math.cos(u+v)+noise()*.28:
    kind==='hair'?Math.sin(u*2+Math.sin(v*.25))* .64+noise()*.44:noise()+.24*Math.cos(u)*Math.sin(v)
  data.set([128+h*92,163+h*56,128,255],4*(y*n+x))
 }
 const t=new T.DataTexture(data,n,n)
 t.wrapS=t.wrapT=T.RepeatWrapping
 t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true
 t.repeat.set(kind==='skin'?6:4,kind==='hair'?1:3)
 t.anisotropy=4;t.needsUpdate=true;tiles.set(kind,t)
 return t
}
export function finishSurface(m,kind){
 if(!kind||m.bumpMap||m.roughnessMap)return
 const tile=detail(kind)
 m.bumpMap=m.roughnessMap=tile
 m.bumpScale=kind==='skin'?.00009:kind==='hair'?.00028:.00046
 m.roughness=kind==='skin'?.84:kind==='hair'?.84:1
}

// Hermite interpolation with flat tangents at extrema. Keep rig-indexed rows intact elsewhere.
export function refine(rows,steps=4){
 const out=[]
 for(let i=0;i<rows.length-1;i++){
  const value=(j,c)=>rows[Math.max(0,Math.min(rows.length-1,j))][c]??0
  for(let k=0;k<steps;k++){
   const t=k/steps
   out.push([0,1,2,3].map(c=>{
    const a=value(i,c),b=value(i+1,c),d=b-a
    const slope=q=>q*d>0?2*q*d/(q+d):0
    return a+d*t*t*(3-2*t)+t*(1-t)*((1-t)*slope(a-value(i-1,c))-t*slope(value(i+2,c)-b))
   }))
  }
 }
 return [...out,rows.at(-1)]
}

export function sweptLock(mesh,side){
 const geo=new T.SphereGeometry(1,48,32),p=geo.attributes.position
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  const taper=1-.32*side*x
  p.setXYZ(i,x,y*taper+.24*(1-x*x)-.15*side*x,z*taper*(1+.016*Math.cos(11*y+3*x)))
 }
 geo.computeVertexNormals();mesh.geometry=geo;mesh.userData.surface='hair'
 return mesh
}
