// Calibrated to the supplied square headset portrait. Keep user media in project inputs.
import {catCoat,loft} from './sculpt.js'
export async function loadTabby(parent,url,options){
 const ref=await new T.TextureLoader().loadAsync(url)
 ref.colorSpace=T.SRGBColorSpace;ref.anisotropy=8
 return tabby(parent,ref,options)
}
export function checkTabby(root,adultHeight,seatedHeight){
 const a=root.localToWorld(new T.Vector3()),b=root.localToWorld(new T.Vector3(0,1.188,0))
 const h=a.distanceTo(b),ratio=h/adultHeight,issues=[]
 if(!(adultHeight>0&&ratio>=.155&&ratio<=.28))issues.push('Check tabby height against standing adult')
 if(seatedHeight!==undefined&&!(h/seatedHeight>=.25&&h/seatedHeight<=.55))issues.push('Check tabby and adult from seat to crown')
 const s=root.getWorldScale(new T.Vector3())
 if(!(Math.max(s.x,s.y,s.z)/Math.min(s.x,s.y,s.z)<1.01))issues.push('Distorted tabby proportions')
 return issues
}
import * as T from './lib/three.module.js'
const V=(...a)=>new T.Vector3(...a),{sin,cos,PI,sqrt,abs,pow}=Math,tau=2*PI
export function tabby(parent,ref,{adultHeight=2.36,ratio=.215}={}){
 if(!ref?.isTexture||ref.image.width!==ref.image.height)throw Error('Expected square headset portrait')
 if(!(Number.isFinite(adultHeight)&&adultHeight>0&&ratio>=.155&&ratio<=.28))throw RangeError('Invalid cat scale')
 let seed=107
 const rand=()=>((seed=1664525*seed+1013904223>>>0)/4294967296)
 const root=new T.Group();parent.add(root);root.scale.setScalar(adultHeight*ratio/1.188)
 function group(p,x,y,z){const g=new T.Group();p.add(g);g.position.set(x,y,z);return g}
 function mat(color,roughness=.74,metalness=0){return new T.MeshStandardMaterial({color,roughness,metalness})}
 function mesh(p,geo,m,x=0,y=0,z=0){const o=new T.Mesh(geo,m);p.add(o);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;return o}
 const sphere=new T.SphereGeometry(1,56,36)
 function ell(p,m,x,y,z,a,b,c){const o=mesh(p,sphere,m,x,y,z);o.scale.set(a,b,c);return o}
 function pipe(p,m,r,points,closed=false){
  const curve=new T.CatmullRomCurve3(points.map(a=>V(...a)),closed)
  return mesh(p,new T.TubeGeometry(curve,Math.max(22,points.length*2),r,9,closed),m)
 }
 function texture(n,draw){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=n
  draw(canvas.getContext('2d'),n)
  let map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
 }
 const knit=mat('#ffffff',.94)
 knit.map=texture(512,(c,n)=>{
  c.fillStyle='#1b1820';c.fillRect(0,0,n,n)
  for(let i=0;i<n;i+=8)for(let j=0;j<n;j+=10){
   c.strokeStyle=rand()<.5?'#292630':'#22212a';c.lineWidth=2.5
   c.beginPath();c.moveTo(i,j);c.lineTo(i+3,j+8);c.lineTo(i+6,j);c.stroke()
  }
 })
 knit.map.wrapS=knit.map.wrapT=T.RepeatWrapping;knit.map.repeat.set(3,2)
 knit.bumpMap=knit.map;knit.bumpScale=.0011
 const rubber=mat('#14121a',.57),piping=mat('#26202a'),shell=mat('#23232c',.39,.38),edge=mat('#52515c',.35,.63),coal=mat('#0e0a12',.76)
 const orange=mat('#ed8535'),cream=mat('#ffe0a0'),ginger=mat('#b5511e'),nose=mat('#ef8281',.46),lip=mat('#782e25'),whisk=mat('#f7d79f')
 const strands=texture(512,(c,n)=>{
  c.fillStyle='#d8752a';c.fillRect(0,0,n,n)
  for(let i=0;i<26000;i++){
   let x=rand()*n,y=rand()*n
   c.strokeStyle=rand()<.47?'rgba(255,205,123,.22)':'rgba(138,66,25,.16)'
   c.lineWidth=rand()*1.7+.45;c.beginPath();c.moveTo(x,y);c.lineTo(x+sin(.08*y)*2+rand()*2,y+rand()*18);c.stroke()
  }
 })
 orange.color.set('#ffffff');orange.map=strands;orange.bumpMap=strands;orange.bumpScale=.00027
 const head=group(root,0,.789,.049);head.scale.setScalar(.86)
 // Rounded skull with a knitted hood, rolled openings and projecting muzzle.
 const px=.001084,clamp=T.MathUtils.clamp
 const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
 const bell=(x,w)=>expSq(x/w)
 function expSq(x){return Math.exp(-x*x)}
 const nearNose=(u,w)=>Math.hypot(u/99,(w+161)/80)
 const geom=new T.BufferGeometry(),P=[],UV=[],IX=[],mixing=[]
 const lat=240,lon=384
 function surface(u,w){
  const x=abs(u),d=nearNose(u,w)
  const top=121-8*(x/115)**2-89*(x/238)**6
  const bottom=-12-62*smooth(0,184,x)+42*smooth(205,251,x)
  let dz=0
  // Brow seams, bridge, cheeks, folded rim and the two softly joined whisker pads.
  dz+=11*(bell(w-top-12,11)+bell(w-bottom+12,12))*(1-smooth(198,243,x))
  dz+=12*bell(d-1.13,.128)
  dz+=27*bell(x-140,84)*bell(w+33,75)
  dz+=19*bell(x,63)*bell(w+63,90)
  dz+=49*bell(d,.93)+21*bell(x-42,39)*bell(w+163,34)
  dz+=26*bell(x,34)*bell(w+126,24)
  dz+=17*bell(x,65)*bell(w+207,36)
  return dz*px
 }
 for(let i=0;i<=lat;i++){
  const a=(i/lat-.5)*PI,r=pow(Math.max(0,cos(a)),.84),y=.387*sin(a)
  for(let j=0;j<=lon;j++){
   const phi=(j/lon-.5)*tau,x=.334*sin(phi)*r*(1+.041*bell(y+.124,.13))
   const u=x/px,w=(y-.005)/px
   const weight=smooth(.12,.47,cos(phi))
   let z=.318*r*cos(phi)+surface(u,w)*weight
   P.push(x,y,z)
   UV.push((510+u)/1024,(512+w)/1024)
   mixing.push(weight*(1-smooth(216-71*smooth(133,229,w),253-45*smooth(133,229,w),abs(u)))*(1-smooth(206,292,w))*smooth(-303,-235,w))
   const k=i*(lon+1)+j
   if(i&&j)IX.push(k-lon-2,k-lon-1,k,k-lon-2,k,k-1)
  }
 }
 geom.setAttribute('position',new T.Float32BufferAttribute(P,3));geom.setAttribute('uv',new T.Float32BufferAttribute(UV,2));geom.setAttribute('mask',new T.Float32BufferAttribute(mixing,1))
 geom.setIndex(IX);geom.computeVertexNormals()
 const fur=mat('#ffffff',.92)
 fur.map=ref
 fur.onBeforeCompile=shader=>{
  shader.vertexShader='attribute float mask; varying float fade; varying vec3 hood;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n fade=mask;hood=position;')
  shader.fragmentShader='varying float fade; varying vec3 hood;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    vec2 uv=vMapUv;
    vec2 source=uv*1024.-vec2(510.,512.);
    float x=abs(source.x)-110.;
    float radius=length(vec2(x/59.,source.y/49.));
    vec3 tabby=texture2D(map,uv).rgb;
    if(radius<1.16){
      float y=60.+source.y*.16+sin(.27*x+.15*source.y)*2.;
      vec2 lidUV=vec2(uv.x+.0017*sin(.065*source.y),.5+y/1024.);
      vec3 strand=texture2D(map,lidUV).rgb;
      tabby=mix(strand*vec3(.84,.749,.65),tabby,smoothstep(.995,1.16,radius));
    }
    float stitch=sin(hood.y*1550.)*cos(hood.x*1100.+hood.z*360.+sin(hood.y*720.));
    vec3 wool=vec3(.014,.011,.012)*(1.+.28*stitch);
    vec2 delta=vec2(abs(hood.x)-.119,hood.y-.006);
    float socketRing=length(delta/vec2(.068,.056));
    vec3 mapped=mix(wool,tabby*1.085,fade);
    mapped*=.58+.42*smoothstep(.93,1.27,socketRing);
    diffuseColor.rgb*=mapped;
  `)
 }
 mesh(head,geom,fur)
 mesh(root,loft([[.409,.173,.146,.026],[.438,.223,.204,.026],[.47,.242,.219,.026],[.516,.234,.218,.028],[.564,.217,.192,.012],[.58,.154,.122]]),knit)
 const eyes=[]
 for(const s of [-1,1]){
  const skinZ=(x,y)=>.318*sqrt(Math.max(0,1-(y/.387)**2))**.84*sqrt(Math.max(0,1-(x/(.334*sqrt(1-(y/.387)**2)**.84*(1+.041*bell(y+.124,.13))))**2))+surface(x/px,(y-.005)/px)
  const socket=group(head,s*.119,.006,skinZ(s*.119,.006)),lid=group(socket,0,0,0)
  const eyeMat=mat('#ffffff',.25)
  const dir=new T.Vector2(),blinkAmount={value:0}
  eyeMat.onBeforeCompile=shader=>{
   shader.uniforms.eyeDir={value:dir};shader.uniforms.blink=blinkAmount
   shader.vertexShader='attribute vec2 eyeCoord;varying vec2 xy;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n xy=eyeCoord;')
   shader.fragmentShader='uniform vec2 eyeDir;uniform float blink;varying vec2 xy;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    vec2 p=vec2((xy.x-eyeDir.x)*1.18,xy.y*(1.-blink)-eyeDir.y);
    float r=length(p);
    float edge=length(xy);
    float rad=atan(p.y,p.x);
    float streak=.5+.26*sin(rad*76.+.91*sin(rad*19.))+.16*cos(rad*57.+r*5.);
    vec3 color=mix(vec3(.80,.565,.32),vec3(.21,.085,.033),smoothstep(.51,.96,edge)*.79);
    vec3 iris=mix(vec3(.138,.044,.009),vec3(.57,.21,.038),streak*.57+.22-.19*p.y);
    iris*=1.-.8*smoothstep(.769,.917,r);
    color=mix(color,iris,1.-smoothstep(.897,.928,r));
    color=mix(color,vec3(.006,.003,.002)+.009*smoothstep(.07,.62,p.y),1.-smoothstep(.745,.772,r));
    color*=1.-.44*smoothstep(.22,.97,xy.y);
    color=mix(color,vec3(.088,.021,.007),smoothstep(.82,.981,edge));
    color=mix(color,vec3(.084,.019,.006),smoothstep(.76,.96,blink));
    diffuseColor.rgb*=color;
   `).replace('#include <opaque_fragment>',`
    vec2 highlight=vec2((xy.x-.67*eyeDir.x)*1.21,xy.y*(1.-blink)-eyeDir.y);
    outgoingLight+=vec3(1.15,1.07,1.)*(1.-smoothstep(.111,.169,length(highlight-vec2(.278,.318))))*(1.-smoothstep(.45,.79,blink));
    #include <opaque_fragment>
   `)
  }
  const geo=new T.BufferGeometry(),coords=[],indices=[],n=64,rings=12
  for(let i=0;i<=rings;i++)for(let j=0;j<n;j++){
   coords.push(i/rings*cos(tau*j/n),i/rings*sin(tau*j/n))
   if(i){let a=i*n+j,b=i*n+(j+1)%n;indices.push(a-n,a,b,b,b-n,a-n)}
  }
  const pos=new T.Float32BufferAttribute(new Float32Array(coords.length*1.5),3)
  geo.setAttribute('eyeCoord',new T.Float32BufferAttribute(coords,2));geo.setAttribute('position',pos)
  geo.setIndex(indices)
  const eye=mesh(lid,geo,eyeMat);eye.frustumCulled=false;eye.castShadow=false
  function gaze(dx,dy,closed){
   dir.set(.419*dx,.344*dy);blinkAmount.value=closed
   for(let i=0;i<pos.count;i++){
    const u=coords[i*2],v=coords[i*2+1],x=.068*u,y=.056*v*(1-closed*.95)-.006*closed*(1-u*u)
    const z=skinZ(x+socket.position.x,y+socket.position.y)+.002+.015*(1-u*u-v*v)
    pos.setXYZ(i,x,y,z-socket.position.z)
   }
   pos.needsUpdate=true;geo.computeVertexNormals()
  }
  eyes.push({socket,lid,s,gaze})
 }
 // Tapered guard hairs rooted in the exposed brow.
 for(const s of [-1,1])for(let j=0;j<3;j++){
  const path=new T.CatmullRomCurve3([V(s*(.083+.014*j),.102,.321),V(s*(.144+.019*j),.202-.023*j,.341),V(s*(.241+.021*j),.264-.052*j,.316)])
  const g=new T.TubeGeometry(path,24,.00105,5,false),p=g.attributes.position
  for(let i=0;i<p.count;i++){
   const t=Math.floor(i/6)/24,v=V().fromBufferAttribute(p,i).lerp(path.getPointAt(t),t*.89)
   p.setXYZ(i,v.x,v.y,v.z)
  }
  mesh(head,g,whisk).castShadow=false
 }
 const band=[]
 for(let j=0;j<=40;j++)band.push([.403*cos(PI*j/40),.453*sin(PI*j/40)-.019,-.017])
 pipe(head,rubber,.029,band)
 pipe(head,edge,.005,band.map(([x,y,z])=>[x*1.054,y*1.059,z+.011]))
 for(let s of [-1,1]){
  const slider=group(head,s*.310,.264,-.012)
  slider.rotation.z=-s*.65
  const casing=mesh(slider,new T.BoxGeometry(.07,.096,.102),shell)
  mesh(slider,new T.BoxGeometry(.073,.009,.104),rubber,0,-.042,0)
  ell(slider,edge,0,.003,.054,.009,.009,.004)
  const plate=group(head,s*.405,-.093,.071)
  plate.rotation.z=-s*.24
  mesh(plate,new T.BoxGeometry(.052,.081,.066),shell)
  ell(plate,rubber,0,0,.034,.018,.024,.007)
  ell(head,rubber,s*.327,-.049,-.017,.061,.196,.158)
  ell(head,shell,s*.385,-.049,-.017,.061,.176,.144)
  ell(head,rubber,s*.431,-.049,-.017,.021,.126,.099)
  ell(head,edge,s*.447,-.049,-.017,.008,.061,.055)
  pipe(head,shell,.019,[[s*.318,.232,-.019],[s*.406,.156,-.008],[s*.439,.044,-.006],[s*.445,-.036,-.006]])
 }
 pipe(head,rubber,.012,[[.403,-.139,.009],[.418,-.233,.12],[.384,-.274,.29],[.27,-.285,.353],[.181,-.28,.373]])
 ell(head,knit,.152,-.29,.372,.068,.059,.061)
 const legFur=orange.clone()
 legFur.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   float dy=vMapUv.y+.023*sin(24.*vMapUv.x);
   float stripe=exp(-pow(abs(dy-.41)*32.,2.))+exp(-pow(abs(dy-.526)*34.,2.));
   diffuseColor.rgb*=vec3(1.)-stripe*vec3(.33,.5,.56);
  `)
 }
 const body=group(root,0,0,-.055)
 catCoat(body,mesh,orange,legFur,rand)
 const tail=group(body,.183,.087,-.197)
 const path=new T.CatmullRomCurve3([[0,0,0],[.21,0,-.014],[.288,-.01,.179],[.213,-.018,.317],[.115,-.032,.355],[.063,-.033,.351]].map(v=>V(...v)))
 const tailMesh=new T.TubeGeometry(path,88,.053,32,false)
 const tp=tailMesh.attributes.position,colors=[]
 for(let i=0;i<=88;i++){
  const u=i/88,c=path.getPointAt(u),r=(1-.12*u)*sqrt(Math.max(0,1-smooth(.91,1,u)**2))
  const stripe=.5+.5*cos(u*32)
  const color=new T.Color(1-.29*stripe,1-.54*stripe,1-.64*stripe).lerp(new T.Color(1.17,2.41,4.33),smooth(.795,.84,u))
  for(let j=0;j<=32;j++){
   const k=33*i+j,p=V().fromBufferAttribute(tp,k).lerp(c,1-r)
   tp.setXYZ(k,p.x,p.y,p.z);colors.push(...color.toArray())
  }
 }
 tailMesh.setAttribute('color',new T.Float32BufferAttribute(colors,3));tailMesh.computeVertexNormals()
 const tailMat=orange.clone();tailMat.vertexColors=true
 mesh(tail,tailMesh,tailMat)
 function pose({yaw=0,pitch=0,roll=0,blink=0,gx=0,gy=0,lean=0,breath=0,time=0}={}){
  head.rotation.set(pitch,yaw,roll,'YXZ')
  head.position.set(.025*sin(roll*6),.789+.008*breath-.024*lean,.049+.089*lean)
  body.scale.y=1+.016*breath
  tail.rotation.y=.19*sin(time*1.9)
  for(const {s,gaze} of eyes)gaze(clamp(gx-.014*s,-1,1),clamp(gy,-1,1),blink)
 }
 pose()
 return {root,head,eyes,pose,check:(seatedHeight)=>checkTabby(root,adultHeight,seatedHeight)}
}
