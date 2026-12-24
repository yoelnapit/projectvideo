import * as T from './lib/three.module.js'
const maps=new Map()
function paint(earth){
 if(maps.has(earth))return maps.get(earth)
 const w=1536,h=768,canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const c=canvas.getContext('2d')
 let seed=932
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const grid=Float32Array.from({length:65536},rand)
 function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y)
  const get=(a,b)=>grid[(a&255)+((b&255)<<8)]
  const u=x-i,v=y-j
  return (get(i,j)*(1-u)+get(i+1,j)*u)*(1-v)+(get(i,j+1)*(1-u)+get(i+1,j+1)*u)*v
 }
 const pixels=c.createImageData(w,h),data=pixels.data
 for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++){
  let t=0,m=0
  const u=x/w,v=y/h
  const warp=noise(12*u,6*v)-.5
  for(let i=0,f=8;i<6;i++,f*=2){
   t+=(noise(f*u,f*v*.5)-.5)*.61**i
   m+=(noise(f*u+17,f*(v+warp*.12+Math.sin(u*31)*.02))-.5)*.62**i
  }
  const polar=Math.abs(v-.5)
  const land=t+.07*Math.cos(u*16)-.04
  const color=earth?(polar>.418+t*.07?[225,246,248]:land>.083?(v<.45&&v>.32&&t<.29?[211,184,125]:[73,159,122]):land>.04?[55,182,185]:[19,77,154]):[255,224,161]
  const cloud=earth?Math.min(.98,Math.max(0,(m-.045)*3.7)):0
  for(const a of color)data[k++]=(a*(earth?1+t*.36:.925+t*.17+Math.min(0,m)*.46))*(1-cloud)+250*cloud
  data[k++]=255
 }
 c.putImageData(pixels,0,0)
 if(!earth)for(let i=0;i<1350;i++){
  const x=rand()*w,y=rand()*h,r=1+rand()**6*21
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'#8c5e502a');g.addColorStop(.72,'#965e4436');g.addColorStop(.85,'#fffad15c');g.addColorStop(1,'#fff0c100')
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
 }
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping
 maps.set(earth,map);return map
}
export function celestialBody(parent,{earth=false,radius=1,position=[0,0,0]}={}){
 const group=new T.Group()
 parent.add(group);group.position.fromArray(position)
 const geo=new T.SphereGeometry(radius,96,64)
 const surface=new T.Mesh(geo,new T.ShaderMaterial({
 uniforms:{atlas:{value:paint(earth)},tint:{value:new T.Color(earth?'#85eaff':'#ffdd9d')},base:{value:earth?.145:.36}},
 vertexShader:`varying vec2 st;varying vec3 N,V;
 void main(){st=uv;N=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);V=-p.xyz;gl_Position=projectionMatrix*p;}`,
 fragmentShader:`uniform sampler2D atlas;uniform vec3 tint;uniform float base;varying vec2 st;varying vec3 N,V;
 void main(){
 vec3 n=normalize(N);float sun=dot(n,normalize(vec3(-.69,.54,.65)));
 float edge=1.-max(0.,dot(n,normalize(V)));
 vec3 col=texture2D(atlas,st).rgb*(base+1.08*smoothstep(-.31,.87,sun));
 col+=tint*pow(edge,2.6)*(.55+.65*max(0.,sun));
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`}))
 group.add(surface)
 const halo=new T.Mesh(geo,new T.ShaderMaterial({
 transparent:true,depthWrite:false,side:T.BackSide,blending:T.AdditiveBlending,
 uniforms:{tint:surface.material.uniforms.tint},
 vertexShader:`varying vec3 N,V;void main(){N=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);V=-p.xyz;gl_Position=projectionMatrix*p;}`,
 fragmentShader:`varying vec3 N,V;uniform vec3 tint;void main(){float d=abs(dot(normalize(N),normalize(V)));gl_FragColor=vec4(tint,.26*pow(d/.68,5.));}`}))
 halo.scale.setScalar(1.36);group.add(halo)
 halo.userData.ndSkip=surface.userData.ndSkip=true
 group.userData.update=seconds=>surface.rotation.set(.12,(earth?.37:1.2)+seconds*(earth?.026:.005),earth?-.38:.13,'ZXY')
 group.userData.update(0)
 return group
}
// Broad washes, then broken edges. Baked once per background.
export function cloudWash(c,w,h,day=false){
 let seed=107
 const r=()=>((seed=seed*16807%2147483647)/2147483647)
 c.save()
 for(let j=0;j<26;j++){
  const x=r()*w,y=h*(.39+.37*r()),size=(.04+.14*r())*w
  for(let i=0;i<100;i++){
   const a=r()*2-1,b=(1-a*a)*r(),rad=(.02+r()*.11)*size
   c.globalAlpha=.022+r()*.052
   c.fillStyle=day?(b>.53?'#fff9da':'#e3b79f'):(b>.58?'#ac90bd':'#514c86')
   c.beginPath();c.ellipse(x+a*size,y-b*size*.2,rad*1.8,rad*.42,-.06,0,7);c.fill()
  }
 }
 c.restore()
}
