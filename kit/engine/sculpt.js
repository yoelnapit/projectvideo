import * as T from './lib/three.module.js'
const {cos,sin,PI,abs,exp}=Math
const bell=x=>exp(-x*x),smooth=T.MathUtils.smoothstep
// Cross sections [height, half-width, half-depth, forward, lateral] with a duplicated UV seam.
export function loft(rows,warp,steps=4,n=64){
 const pos=[],uv=[],idx=[],end=(rows.length-1)*steps
 for(let i=0;i<=end;i++){
  const k=Math.min(rows.length-2,Math.floor(i/steps)),t=i/steps-k
  const [y,w,d,z,x]=[0,1,2,3,4].map(c=>{
   const get=j=>rows[Math.max(0,Math.min(rows.length-1,j))][c]??0
   const a=get(k),b=get(k+1),v=b-a
   const slope=q=>q*v>0?2*q*v/(q+v):0
   return a+v*t*t*(3-2*t)+t*(1-t)*((1-t)*slope(a-get(k-1))-t*slope(get(k+2)-b))
  })
  for(let j=0;j<=n;j++){
   const u=j/n,a=(2*u-1)*PI,p=new T.Vector3(x+w*sin(a),y,z+d*cos(a))
   warp?.(p,a,i/end)
   pos.push(...p.toArray());uv.push(u,(y-rows[0][0])/(rows.at(-1)[0]-rows[0][0]))
   const b=i*(n+1)+j
   if(i&&j)idx.push(b-n-2,b-n-1,b,b-n-2,b,b-1)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(idx);g.computeVertexNormals()
 const normals=g.attributes.normal
 for(let i=0;i<=end;i++){
  const j=i*(n+1),v=new T.Vector3().fromBufferAttribute(normals,j).add(new T.Vector3().fromBufferAttribute(normals,j+n)).normalize()
  for(const h of [j,j+n])normals.setXYZ(h,v.x,v.y,v.z)
 }
 return g
}

export function catCoat(body,mesh,orange,legFur,rand){
 const coat=(name,rows,warp,mat=orange)=>{
  const m=mesh(body,loft(rows,warp),mat);m.name=name;return m
 }
 const chest=coat('ruff',[[0,.015,.01,-.1],[.032,.217,.23,-.095],[.128,.258,.269,-.09],[.29,.236,.247,-.046],[.414,.22,.226,.004],[.51,.205,.186,.023],[.58,.157,.135,.018],[.594,.01,.01]],(p,a)=>{
  p.z+=.032*bell(p.x/.086)*bell((p.y-.344)/.16)*Math.max(0,cos(a))
 })
 const fur=[chest]
 for(const s of [-1,1]){
  const thigh=coat('haunch',[[0,.01,.01,-.103,.185*s],[.02,.118,.135,-.11,.18*s],[.081,.144,.192,-.115,.171*s],[.159,.143,.187,-.128,.165*s],[.245,.114,.155,-.14,.153*s],[.311,.071,.106,-.137,.139*s],[.35,.006,.01,-.128,.109*s]])
  const paw=coat('forepaw',[[0,.058,.075,.264,s*.112],[.009,.084,.105,.269,s*.112],[.039,.089,.111,.27,s*.112],[.068,.078,.092,.255,s*.111],[.102,.059,.064,.225,s*.108],[.16,.058,.062,.202,s*.108],[.266,.069,.078,.165,s*.126],[.375,.088,.088,.126,s*.135],[.448,.061,.054,.095,s*.131],[.48,.002,.002,.087,s*.117]],(p,a)=>{
   const u=p.x-s*.112,front=Math.max(0,cos(a)),cleft=bell((abs(u)-.031)/.009)
   p.z-=front*cleft*.022*bell((p.y-.038)/.04)
   p.y-=cleft*.009*bell((p.y-.063)/.023)*front*smooth(p.y,0,.018)
  },legFur)
  fur.push(thigh,paw)
 }
 // Short tapered guard hairs follow the local surface, with denser tufts on the bib.
 const points=[],colors=[]
 for(const m of fur){
  const {position:p,normal:n}=m.geometry.attributes
  const count=m===chest?12600:4800
  for(let i=0;i<count;i++){
   const j=Math.floor(rand()*(p.count-66)),u=rand(),v=rand()
   const a=new T.Vector3().fromBufferAttribute(p,j),b=new T.Vector3().fromBufferAttribute(p,j+1)
   a.lerp(b,u).lerp(b.fromBufferAttribute(p,j+65),v)
   if(a.y<.028)continue
   const normal=new T.Vector3().fromBufferAttribute(n,j)
   const bib=m===chest&&a.z>.12&&abs(a.x)<.105&&a.y>.18
   const l=(.007+.016*rand())*(bib?1.6:1)
   const tip=a.clone().addScaledVector(normal,l*.32).add(new T.Vector3(l*(.44*a.x+rand()*.32-.16),-l,-.2*l))
   const side=new T.Vector3(normal.z,0,-normal.x).multiplyScalar(.00045+rand()*.00067)
   const color=new T.Color(bib?'#eaaa59':rand()<.48?'#e78832':'#ffa94c').multiplyScalar(.61+rand()*.29)
   points.push(...a.clone().sub(side).toArray(),...a.add(side).toArray(),...tip.toArray())
   for(let j=0;j<3;j++)colors.push(...color.toArray())
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.computeVertexNormals()
 const strands=mesh(body,g,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.96}))
 strands.castShadow=false
}

export function hairstyle(style){
 const bob=style==='bob',curl=style==='curls',bun=style==='bun'
 const g=loft([[.08,.113,.103,-.147],[.23,.253,.178,-.094],[.35,.277,.231,-.053],[.43,.28,.275,-.006],[.53,.254,.246],[.605,.184,.197],[.654,.082,.095],[.667,0,0]],(p,a)=>{
  const y=p.y,flow=a+1.92*(y-.46),u=smooth(y,.3,.55)
  const front=smooth(cos(a),.06,.83)
  const part=.47
  const ridge=flow-part
  const ripple=curl?.014*sin(12*a+16*y)*cos(32*y-2*a)+.009*cos(19*a-31*y):
    .004*sin(24*flow+2*sin(5*flow))+.0017*sin(83*flow+6*cos(4*flow))
  const height=curl?.061:bun?0:.036
  const lift=u*(height+(.035*bell((flow+.4)/.62)-.027*bell(ridge/.093))*front)
  const r=1+u*(ripple*3+.032)+.074*front*bell((y-.478)/.065)
  p.x=p.x*r-(bun?0:.045)*u*u
  p.z*=r
  const fade=1-smooth(y,.57,.667)
  p.y+=(lift+u*ripple)*fade+height*(1-fade)
  if(!curl&&!bun){
   const swoop=bell((y-.44)/.103)*front
   p.y+=swoop*(.029*sin(2.8*a+.06)-.022*bell((a+.74)/.35)+.012*sin(9*a+10*y)+.005*cos(19*a+18*y))
   p.z+=swoop*(.029+.009*cos(34*y+4*a))
  }
  if(y<.235)p.z+=.056*(1-smooth(y,.08,.235))
  if(bob){p.x*=1+.16*(1-u);p.y-=.065*(1-u)}
 },10,192)
 return g
}

export function shoesFor(leg,mesh,curve,s,leather,sole,ivory,trainer){
 const soleColor=trainer?ivory:sole
 const form=(rows,col,name)=>{
  const g=loft(rows,(p,a)=>{
   const toe=smooth(p.z,.04,.22)
   p.x*=.94+.24*toe+.06*cos(2*a)
   p.x-=s*.012*toe
   p.y+=.016*toe**3
  })
  const m=mesh(leg,g,col,[0,0,0]);m.name=name;return m
 }
 form([[0,.083,.148,.042],[.005,.097,.166,.045],[.023,.098,.17,.045],[.034,.096,.168,.045],[.038,.09,.16,.045]],soleColor,'outsole')
 form([[.032,.093,.167,.045],[.047,.097,.166,.045],[.073,.095,.156,.039],[.091,.09,.139,.027],[.112,.087,.108,.002],[.145,.083,.085,-.012],[.157,.078,.079,-.012],[.158,.065,.07,-.012]],leather,'vamp')
 for(let i=0;i<4;i++){
  const y=.144-.01*i,z=.073+.017*i
  curve(leg,ivory,[[-.046,y-.01,z-.009],[0,y,z],[.046,y-.009,z-.009]],.0044)
 }
 for(const sign of [-1,1])curve(leg,trainer?ivory:sole,[[sign*.074,.113,-.049],[sign*.087,.067,.012],[sign*.081,.054,.108]],.003)
}

// Preserve contact points and rig axes, broaden the palm across the metacarpals.
export function handSurface(m,side,palm=false){
 const geo=m.geometry.clone(),p=geo.attributes.position
 for(let i=0;i<p.count;i++){
  const u=p.getX(i)*side,y=p.getY(i),z=p.getZ(i),q=1-u*u
  const r=palm?1+.12*u+.094*q:1+.23*u*u-.07*u+.042*cos(u*7)
  p.setXYZ(i,p.getX(i),y*(palm?1-.09*u:r),z*r-(palm?.09:0)*q)
 }
 geo.computeVertexNormals();m.geometry=geo;m.userData.surface='skin';return m
}

// The two tubes become matching half-waist sections above the crotch.
// Centres use the same knee solver as the rig. The hem follows the shoe.
export function drapePants(item,hip,legMass,cut,knee){
 const {s,leg,pants}=item
 const p=pants.geometry.attributes.position,n=48
 const waist=hip.position,ankle=new T.Vector3(0,.139,0).applyQuaternion(leg.quaternion).add(leg.position)
 const upper=new T.Vector3(s*.107*hip.scale.x,-.075,0).applyQuaternion(hip.quaternion).add(waist)
 const mid=knee??ankle.clone().lerp(upper,.51)
 const center=new T.Vector3(),v=new T.Vector3(),end=new T.Vector3(),rot=new T.Quaternion()
 const axis=new T.Vector3(0,1,0),tangent=new T.Vector3()
 const length=p.count/n-1
 for(let i=0;i<=length;i++){
  const t=i/length,u=Math.min(1,t/.91),k=smooth(u,.33,.68)
  center.copy(ankle).lerp(mid,u*2).lerp(v.copy(mid).lerp(upper,2*u-1),k)
  tangent.copy(mid).sub(ankle).lerp(v.copy(upper).sub(mid),k).normalize()
  rot.setFromUnitVectors(axis,tangent)
  const cuff=cut==='wide'?.105:cut==='taper'?.072:.084
  const width=legMass*(cuff+(.092-cuff)*smooth(u,.03,.3)+.021*smooth(u,.44,.88)+.005*bell((u-.054)/.032))
  const blend=smooth(t,.715,1)
  for(let j=0;j<n;j++){
   const a=2*PI*j/n,sa=sin(a),ca=cos(a)
   const ripple=.004*sin(26*u+4*ca)*bell((u-.49)/.123)+.002*cos(6*a+u)
   v.set((width+ripple)*sa,0,(width+ripple+.011*k)*ca).applyQuaternion(rot).add(center)
   const inner=Math.min(0,s*sa),radius=.223*hip.scale.x
   end.set(s*radius*Math.max(0,s*sa),.021+inner*.15,.155*hip.scale.z*ca).applyQuaternion(hip.quaternion).add(waist)
   v.lerp(end,blend)
   p.setXYZ(i*n+j,v.x,v.y,v.z)
  }
 }
 p.needsUpdate=true;pants.geometry.computeVertexNormals();pants.geometry.computeBoundingSphere()
}

export function liftSole(leg){
 const sole=leg.children.find(o=>o.name==='outsole')
 if(!sole||!leg.rotation.x)return
 const p=sole.geometry.attributes.position,c=cos(leg.rotation.x),s=sin(leg.rotation.x)
 let bottom=0
 for(let j=0;j<p.count;j++)bottom=Math.min(bottom,leg.position.y+c*p.getY(j)-s*p.getZ(j))
 leg.position.y-=bottom
}

export function forearmSurface(parent,mesh,color,sleeve){
 const n=32,rows=20
 const part=mesh(parent,loft([[0,1,1],[1,1,1]],null,rows,n),color,[0,0,0])
 part.userData.surface=sleeve?'cloth':'skin'
 const p=part.geometry.attributes.position
 const place=(a,b,c)=>{
  const ab=b.clone().sub(a),bc=c.clone().sub(b)
  const u=ab.clone().normalize(),v=bc.clone().normalize(),pivot=u.clone().add(v).normalize()
  const normal=new T.Vector3(),side=new T.Vector3(),center=new T.Vector3(),q=new T.Vector3()
  for(let k=0;k<=rows;k++){
   const t=k/rows,f=Math.max(0,(t-.25)/.75)
   normal.copy(u).lerp(pivot,smooth(t,.08,.25)).lerp(v,smooth(t,.25,.42)).normalize()
   side.set(1,0,0)
   if(abs(normal.x)>.94)side.set(0,0,1)
   side.addScaledVector(normal,-side.dot(normal)).normalize()
   const depth=new T.Vector3().crossVectors(side,normal)
   center.copy(t<.25?a:b).addScaledVector(t<.25?ab:bc,t<.25?t*4:f)
   const inset=smooth(f,.84,1)
   if(!sleeve)center.addScaledVector(v,.022*inset)
   const radius=sleeve?.064+.009*bell((f-.32)/.24)-.009*f:.06-.021*smooth(f,.16,1)-.009*inset+.0035*bell((f-.29)/.17)
   for(let j=0;j<=n;j++){
    const angle=2*PI*j/n
    q.copy(center).addScaledVector(side,sin(angle)*radius).addScaledVector(depth,cos(angle)*radius*(1-.075*f))
    p.setXYZ(k*(n+1)+j,q.x,q.y,q.z)
   }
  }
  p.needsUpdate=true;part.geometry.computeVertexNormals();part.geometry.computeBoundingSphere()
 }
 place.mesh=part
 return place
}

// The iris is shaded on the curved eye itself. The empty pupil marker remains
// available to gaze checks and the existing animation API.
export function irisSurface(eye,marker){
 const material=new T.MeshStandardMaterial({color:0xfff2df,roughness:.32})
 const gaze=new T.Vector2()
 material.onBeforeCompile=shader=>{
  shader.uniforms.gazeUV={value:gaze}
  shader.vertexShader='varying vec3 globe;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n globe=position;')
  shader.fragmentShader='varying vec3 globe; uniform vec2 gazeUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 st=(globe.xy-gazeUV)*vec2(1.65,1.44);
   float rad=length(st);
   float phi=atan(st.y,st.x);
   float strand=.53+.09*sin(phi*57.+sin(phi*15.)*3.)+.08*sin(phi*43.+rad*4.);
   vec3 brown=mix(vec3(.043,.012,.009),vec3(.48,.17,.043),strand*(.68-.52*st.y));
   brown*=1.-.79*smoothstep(.76,.98,rad);
   brown=mix(vec3(.012,.005,.014),brown,smoothstep(.64,.70,rad));
   diffuseColor.rgb=mix(brown,diffuseColor.rgb,smoothstep(.94,1.,rad));
   diffuseColor.rgb*=1.-.39*smoothstep(.34,.94,globe.y);
   float arch=sqrt(max(0.,1.-globe.x*globe.x))*(1.-.22*globe.x*globe.x);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.013,.011),smoothstep(arch-.104,arch-.048,globe.y)*smoothstep(.0,.25,globe.y));
  `).replace('#include <opaque_fragment>',`
   float shine=1.-smoothstep(.105,.172,length(st-vec2(-.31,.37)));
   shine+=.68*(1.-smoothstep(.059,.098,length(st-vec2(.24,-.44))));
   outgoingLight+=vec3(1.3,1.19,1.08)*shine;
   #include <opaque_fragment>
  `)
 }
 eye.material=material
 eye.onBeforeRender=()=>gaze.set((marker.position.x-eye.position.x)/eye.scale.x,(marker.position.y-eye.position.y)/eye.scale.y)
}
