// Periodic yarn, leather and strand fields. All files are generated locally.
import {crc32,deflateSync} from 'node:zlib'
import {mkdirSync,writeFileSync} from 'node:fs'
const dir=new URL('../engine/textures/',import.meta.url)
mkdirSync(dir,{recursive:true})
const N=1024, tau=Math.PI*2, {sin,cos,abs,sqrt,floor}=Math
const byte=v=>Math.max(0,Math.min(255,Math.round(v)))
function chunk(name,b){
 const a=Buffer.alloc(12+b.length)
 a.writeUInt32BE(b.length);a.write(name,4);b.copy(a,8)
 a.writeUInt32BE(crc32(a.subarray(4,-4)),a.length-4)
 return a
}
function png(name,channels,values){
 const head=Buffer.alloc(13)
 head.writeUInt32BE(N);head.writeUInt32BE(N,4);head[8]=8;head[9]=channels===1?0:2
 const stride=N*channels,rows=Buffer.alloc((stride+1)*N)
 for(let i=0;i<N;i++)values.copy(rows,i*(stride+1)+1,i*stride,(i+1)*stride)
 writeFileSync(new URL(name+'.png',dir),Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',head),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]))
}
const hash=(x,y,n)=>{
 let a=Math.imul((x+n)%n,374761393)^Math.imul((y+n)%n,668265263)
 a=Math.imul(a^(a>>>13),1274126177)
 return ((a^(a>>>16))>>>0)/4294967296
}
function noise(u,v,n){
 const x=u*n,y=v*n,i=floor(x),j=floor(y),a=x-i,b=y-j
 return (1-b)*((1-a)*hash(i,j,n)+a*hash(i+1,j,n))+b*((1-a)*hash(i,j+1,n)+a*hash(i+1,j+1,n))
}
const fract=x=>x-floor(x)
for(const [kind,rough] of Object.entries({knit:202,rib:195,denim:189,linen:211,leather:111,hair:96})){
 const h=new Float32Array(N*N),color=Buffer.alloc(N*N),surface=Buffer.alloc(N*N*3)
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const k=j*N+i,u=i/N,v=j/N,grain=hash(i,j,N)-.5,cloud=noise(u,v,9)-.5
  let z=0,pigment=0
  if(kind==='knit'||kind==='rib'){
   const x=u*24+.036*sin(tau*v*4),a=fract(x)-.5
   const y=v*32+.06*sin(tau*u*5)-1.5*abs(a)
   const s=fract(y)-.5
   const yarn=sqrt(Math.max(0,1-(s/.485)**2))
   z=.62*yarn+.17*cos(tau*a)+.077*cos(4*tau*y+5*a)+.035*sin(tau*9*y)
   if(kind==='rib')z=.68*z+.31*cos(Math.PI*x)
   pigment=12*cloud+10*grain+6*sin(tau*6*u+cos(tau*3*v))
  }else if(kind==='denim'||kind==='linen'){
   const x=96*u+.1*sin(tau*4*v),y=96*v+.09*sin(tau*6*u)
   const top=kind==='denim'?(floor(x)+floor(y))%4!==0:(floor(x)+floor(y))%2===0
   const p=top?x:y,q=top?y:x
   z=.42-.34*cos(tau*p)-.09*cos(tau*q)+.06*sin(tau*(p*3+q))
   pigment=(top?0:kind==='denim'?48:12)+24*cloud+24*grain+11*sin(tau*47*u)
  }else if(kind==='leather'){
   const n=53,x=u*n+.18*sin(tau*12*v),y=v*n+.15*cos(tau*11*u)
   let first=9,second=9
   for(let a=floor(x)-1;a<=floor(x)+1;a++)for(let b=floor(y)-1;b<=floor(y)+1;b++){
    const d=(x-a-hash(a,b,n))**2+(y-b-hash(b,a,n))**2
    if(d<first){second=first;first=d}else second=Math.min(d,second)
   }
   z=.55-.42*Math.exp(-13*(second-first))+.2*cloud+.08*grain
   pigment=24*cloud+19*grain
  }else{
   const x=u+.012*sin(tau*v)+.003*cos(tau*(2*v+3*u))
   z=.45+.16*sin(tau*34*x)+.13*cos(tau*133*x)+.12*sin(tau*212*x)+.07*cos(tau*(307*x+v))
   pigment=29*sin(tau*12*x)+11*grain
  }
  h[k]=z
  color[k]=byte(160+95*z+pigment)
 }
 const at=(x,y)=>h[((y+N)%N)*N+(x+N)%N]
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const k=j*N+i,x=(at(i-1,j)-at(i+1,j)),y=(at(i,j-1)-at(i,j+1)),l=sqrt(1+x*x+y*y)
  surface[k*3]=byte(128+127*x/l);surface[k*3+1]=byte(128+127*y/l)
  surface[k*3+2]=byte(rough+51*(.5-h[k]))
 }
 png(kind+'-albedo',1,color);png(kind+'-surface',3,surface)
}
