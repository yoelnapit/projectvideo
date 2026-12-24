import {studioMaterial,dressSill} from './studio-palette.js'
import * as T from './lib/three.module.js'
const mesh=(q,g,m,x,y,z)=>{
 const o=new T.Mesh(g,m);o.position.set(x,y,z);q.add(o)
 o.castShadow=o.receiveShadow=!m.isMeshBasicMaterial
 return o
}
export const material=(color,roughness=.82,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness})
export const box=(q,m,x,y,z,w,h,d)=>mesh(q,new T.BoxGeometry(w,h,d),m,x,y,z)
export const tube=(q,m,x,y,z,r,h)=>mesh(q,new T.CylinderGeometry(r,r,h,28),m,x,y,z)
export const glow=color=>new T.MeshBasicMaterial({color})
// Absolute-time ballistic droplets. Resolve landings from the same foot track as the rig.
export function rainResponse(scene,humans,timeline,walks,sample){
 if(timeline.weather!=='rain'||timeline.set==='loft')return ()=>{}
 const {fps,gravity=9.81}=timeline
 const layers=[],impacts=[]
 humans.forEach(({actor},index)=>{
  for(const mesh of actor.meshes){
   const m=mesh.material
   if(m.userData.textile&&!layers.some(l=>l.m===m))layers.push({m,base:m.color.clone(),hair:m.userData.textile==='hair'})
  }
  const w=walks[index]
  if(!w||w.rise||w.slope)return
  for(const side of ['L','R']){
   let up=false
   const foot=actor.bones['foot'+side],times=[]
   for(let f=w.startFrame;f<=w.endFrame;f++){
    const lift=sample({...w,f}).feet[side]?.lift??0
    if(lift>.018)up=true
    if(up&&lift<.001){up=false;times.push(f)}
   }
   if(times.length)impacts.push({foot,times,speed:w.jog?1.52:1.05})
  }
 })
 const drops=new T.InstancedMesh(new T.SphereGeometry(.008,6,5),new T.MeshBasicMaterial({color:'#bcdaeb',transparent:true,opacity:.61,depthWrite:false}),Math.max(1,impacts.length*12))
 drops.frustumCulled=false;drops.userData.ndSkip=true;drops.count=0
 scene.add(drops)
 const point=new T.Vector3(),matrix=new T.Matrix4()
 return f=>{
  const water=1-Math.exp(-f/(fps*4))
  for(const {m,base,hair} of layers)m.color.copy(base).multiplyScalar(1-water*(hair?.22:.4))
  let count=0
  for(const {foot,times,speed} of impacts){
   const last=times.findLast(t=>t<=f)
   if(last==null||(f-last)/fps>.31)continue
   const t=(f-last)/fps
   foot.getWorldPosition(point)
   for(let j=0;j<12;j++){
    const a=j*2.4+last*.33,y=(.62+.48*Math.sin(a*5))*speed*t-.5*gravity*t*t
    if(y<0)continue
    const r=.057+t*speed*(.31+.14*Math.cos(a))
    matrix.makeTranslation(point.x+r*Math.cos(a),.018+y,point.z+.04+r*Math.sin(a))
    drops.setMatrixAt(count++,matrix)
   }
  }
  drops.count=count;drops.instanceMatrix.needsUpdate=true
 }
}
export function studioWorld(scene,timeline,world,look){
 const {set='meadow',weather='clear',seed=1}=timeline
 if(!['meadow','loft'].includes(set)||!['clear','rain','snow'].includes(weather))throw Error('Unknown set or weather')
 let state=seed|0
 const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
 const setRoot=new T.Group(),blockers=[]
 setRoot.userData.traceSet=true
 scene.add(setRoot)
 const dark=material('#432b31'),wood=studioMaterial('oak'),trim=material('#cd8652'),brass=studioMaterial('brass')
 const solid=(o,name)=>{
  o.geometry.computeBoundingBox()
  const {min,max}=o.geometry.boundingBox
  blockers.push({node:o,name,min:min.toArray(),max:max.toArray()})
 }
 if(set==='loft'&&timeline.layout==='office'){
  // Modular wall desks. Keep the centre aisle clear and register furniture with blocking.
  for(const s of [-1,1]){
   const x=2.23*s
   solid(box(setRoot,wood,x,.76,-1.24,1.37,.07,.69),'desktop '+s)
   for(const a of [-1,1])for(const b of [-1,1])solid(box(setRoot,dark,x+.59*a,.365,-1.24+.26*b,.058,.73,.058),'desk leg '+s)
   solid(box(setRoot,dark,x,1.16,-1.41,.81,.47,.054),'monitor '+s)
   box(setRoot,glow('#869ba6'),x,1.16,-1.38,.76,.417,.01)
   box(setRoot,dark,x,.86,-1.41,.06,.14,.06)
   box(setRoot,dark,x,.811,-1.068,.54,.029,.185)
  }
 }
 if(set==='loft'){
  dressSill(setRoot,timeline)
  const wall=studioMaterial('plaster')
  const floor=box(setRoot,wood,0,-.048,0,9,.116,10)
  floor.receiveShadow=true;floor.userData.staticBounce=true
  const planks=new T.InstancedMesh(new T.BoxGeometry(.25,.005,10),wood,36)
  for(let i=0;i<36;i++){
   planks.setMatrixAt(i,new T.Matrix4().makeTranslation(-4.375+i*.25,.0105,0))
   planks.setColorAt(i,new T.Color().setScalar(.64+.36*rand()))
  }
  planks.receiveShadow=true;setRoot.add(planks)
  for(const s of [-1,1]){
   solid(box(setRoot,wall,3*s,1.65,-2.33,3,3.3,.16),'wall')
   for(const x of [1.53,2.72,3.86])box(setRoot,dark,x*s,1.65,-2.21,.095,3.3,.14)
   box(setRoot,wood,.65*s,1.79,-2.28,.047,2.26,.07)
   for(let i=0;i<7;i++)tube(setRoot,studioMaterial('linen',i%2?'#a1503e':'#803e37'),s*(1.36+.083*i),1.66,-2+.05*(i%2),.075,3.24)
   box(setRoot,wood,s*2.11,1.59,-2.18,.082,3.2,.15)
   for(let i=0;i<3;i++)box(setRoot,trim,s*2.5,.59+i*.84,-2.08,.82,.052,.31)
  }
  solid(box(setRoot,wall,0,.328,-2.33,3,.656,.17),'window base')
  box(setRoot,wood,0,2.95,-2.3,9,.19,.27)
  box(setRoot,dark,0,1.99,-2.29,3,.043,.07)
  solid(box(setRoot,trim,0,.67,-2.21,3.3,.085,.36),'sill')
  const bindings=['#9f4932','#23555c','#d69c39','#354257','#545738']
  for(let i=0;i<8;i++){
   const x=-1.18+i*.066,h=.19+rand()*.16
   box(setRoot,material(bindings[i%5]),x,.712+h/2,-2.17,.062,h,.145)
   box(setRoot,brass,x,.735,-2.095,.052,.008,.004)
  }
  tube(setRoot,wood,.94,.806,-2.14,.106,.194)
  for(let i=0;i<17;i++){
   const a=i*2.4,leaf=mesh(setRoot,new T.SphereGeometry(1,9,7),material(i%2?'#417455':'#89a45b'),.94+.104*Math.sin(a),.98+rand()*.125,-2.14+.11*Math.cos(a));leaf.scale.set(.046,.158,.026);leaf.rotation.set(.75*Math.cos(a),0,-.75*Math.sin(a))
  }
  const lamp=new T.PointLight(0xffd7aa,1.46,4);lamp.position.set(-1.15,2,-1.48);scene.add(lamp)
  tube(setRoot,dark,-1.15,2.85,-1.48,.011,1.38)
  mesh(setRoot,new T.CylinderGeometry(.085,.236,.194,20),glow('#ffc370'),-1.15,2.16,-1.48)
  mesh(setRoot,new T.SphereGeometry(.073,16,12),glow('#fff8ce'),-1.15,2.054,-1.48)
  if(world){world.pathMesh.visible=false;world.ground.position.y=-.09}
 }
 // Bake positions once and evaluate weather on the GPU, including random seeks.
 const clock={value:0}
 if(set==='loft'&&timeline.mood!=='night'&&timeline.windowLight!==false){
  // Window-space slices approximate in-scattering. Depth testing hides dust behind actors.
  const warm=weather==='clear'?0xffdaa1:0xd7e8ff
  const beam=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{tint:{value:new T.Color(warm)}},
   vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 p;uniform vec3 tint;
    void main(){float x=abs(p.x-.5);float a=1.-smoothstep(.32,.5,x);
     a*=.46+.54*smoothstep(.004,.048,abs(x-.22));
     gl_FragColor=vec4(tint,a*.011*smoothstep(.0,.26,p.y)*(1.-smoothstep(.8,1.,p.y)));}`})
  const plane=new T.PlaneGeometry(2.86,2.34)
  for(let i=0;i<8;i++){
   const layer=new T.Mesh(plane,beam)
   layer.position.set(.115*i,1.77-i*.106,-2.13+i*.28)
   setRoot.add(layer)
  }
  const dust=new Float32Array(96*3)
  for(let i=0;i<dust.length;i++)dust[i]=rand()
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(dust,3))
  const dots=new T.Points(geo,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock},
   vertexShader:`uniform float clock; varying float opacity;
    void main(){vec3 p=position;
     p.y=fract(p.y+clock*.028);
     opacity=.29*sin(p.y*3.14159)*(.6+.4*sin(clock*1.4+position.x*37.));
     p.x=(p.x-.5)*2.64+.88*p.z+.075*sin(clock*.73+p.y*6.);
     p.y=.77+1.94*p.y-.76*p.z;p.z=-2.08+1.92*p.z;
     vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(11./max(.1,-v.z),1.,5.);}`,
   fragmentShader:`varying float opacity;void main(){gl_FragColor=vec4(1.,.84,.59,opacity*(1.-smoothstep(.08,.5,length(gl_PointCoord-.5))));}`}))
  dots.frustumCulled=false;setRoot.add(dots)
 }
 if(weather!=='clear'){
  const rain=weather==='rain'
  const g=new T.BufferGeometry(),v=[]
  for(let i=0;i<1800;i++)v.push((rand()-.5)*13,rand()*7,-(set==='loft'?2.65:0)-rand()*10)
  g.setAttribute('position',new T.Float32BufferAttribute(v,3))
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock},
   vertexShader:`uniform float clock;
    void main(){vec3 p=position;
    p.y=mod(p.y-clock*${rain?'5.7':'0.76'},7.);
    p.x+=.21*sin(clock*.8+p.z)+.11*p.y;
    vec4 view=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*view;
    gl_PointSize=clamp(${rain?'92.':'30.'}/max(.25,-view.z),1.,30.);}`,
   fragmentShader:`void main(){vec2 q=gl_PointCoord-.5;
    q.x+=.11*q.y;q.x*=${rain?'9.0':'1.0'};
    float a=1.-smoothstep(.04,.5,length(q));
    gl_FragColor=vec4(.82,.91,1.,a*${rain?'.58':'.8'});}`})
  const particles=new T.Points(g,m)
  particles.frustumCulled=false;particles.userData.ndSkip=true;scene.add(particles)
  if(scene.fog)scene.fog.density*=1.45
  if(world&&rain){world.pathMesh.material.roughness=.58;world.pathMesh.material.color.set('#b3afae')}
 }
 const defaults={sat:look.sat??1,cinf:look.cinf??1,halation:look.halation??.15,gain:look.gain??'#ffffff'}
 return {blockers,update(t){clock.value=t},grade(direction,progress,view,camera,anchors){
  Object.assign(look,defaults)
  const grade=direction.grade??(weather==='rain'?'cool':'neutral')
  if(grade==='cool'){look.sat*=.84;look.gain='#d8eaff'}
  else if(grade==='warm'){look.sat*=1.05;look.gain='#ffeacd'}
  else if(grade!=='neutral')throw Error('Unknown colour grade')
  look.focus=view.focus
  look.shutter=direction.shutter??0
  look.breathing=0
  if(direction.rack){
   const [from,to]=direction.rack.map(id=>{
    if(!anchors[id])throw Error('Unknown rack focus '+id)
    return -new T.Vector3(...anchors[id].point).applyMatrix4(camera.matrixWorldInverse).z
   })
   look.focus=T.MathUtils.lerp(from,to,T.MathUtils.smootherstep(progress,.23,.76))
   look.cinf=direction.blur??4.2
   look.breathing=.009*T.MathUtils.smootherstep(progress,.23,.76)*Math.min(1,Math.abs(to-from))
  }
 }}
}
