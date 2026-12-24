import * as T from './lib/three.module.js'
import {material,box,tube,glow} from './studio-world.js'
import {walkProfile,reachWrist} from './rani-motion.js'
const V=T.Vector3,M=T.MathUtils, ease=M.smootherstep
import {graspSurface} from './grasp-surface.js'
import {fitDigits,seatGrip,chairSweep,gripFault} from './hand-rig.js'
import {carryBalance} from './motion-dynamics.js'
import {gripLoad} from './performance-layer.js'
const grips={cup:'cup',phone:'phone',book:'pinch',pen:'pinch',wheel:'wheel',door:'cup'}
const vowels={a:[1,1],i:[.32,1.18],u:[.54,.53],e:[.65,1.08],o:[.89,.69],m:[0,.91],f:[.13,1],s:[.22,1.08],rest:[0,1]}
export function speechShape(track,frame){
 const index=track?.findIndex(c=>c.start<=frame&&frame<c.end)??-1
 if(index<0)return [0,1]
 const cue=track[index],p=vowels[cue.sound]
 if(!p)throw Error('Unknown mouth shape '+cue.sound)
 if(cue.sound==='rest'||cue.sound==='m')return p.slice()
 const previous=track[index-1],next=track[index+1]
 const left=frame-cue.start+.5,right=cue.end-frame-.5
 const neighbor=left<=right?previous:next
 const linked=neighbor&&(left<=right?previous.end===cue.start:next.start===cue.end)
 const other=linked?vowels[neighbor.sound]:vowels.rest
 if(!other)throw Error('Unknown mouth shape '+neighbor.sound)
 const distance=Math.min(left,right)
 const blend=linked&&other[0]>0?.5*(1-ease(distance,0,1.8)):1-ease(distance,0,1.5)
 return p.map((v,j)=>M.lerp(v,other[j],blend))
}
// One transparent draw, attached to the liquid surface. No particle history.
function steam(group,sign){
 const geometry=new T.PlaneGeometry(.16,.23)
 const clock={value:0},drift={value:0}
 const vapor=new T.Mesh(geometry,new T.ShaderMaterial({
  uniforms:{clock,drift},transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`varying vec2 st;
   void main(){st=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
   p.xy+=position.xy;gl_Position=projectionMatrix*p;}`,
  fragmentShader:`varying vec2 st;uniform float clock,drift;
   void main(){
    float y=st.y,x=st.x-.5+drift*y*y*.21;
    float u=x+.075*sin(y*8.-clock*2.)+.034*cos(y*14.-clock*3.);
    float v=x-.09*cos(y*6.-clock*1.7)+.09;
    float a=exp(-u*u/(.002+y*.019))+.58*exp(-v*v/(.001+y*.01));
    a*=smoothstep(0.,.12,y)*(1.-smoothstep(.28,1.,y))*(.08+.034*sin(y*10.-clock*3.));
    gl_FragColor=vec4(.92,.92,.86,a);
   }`
 }))
 vapor.position.set(.093*sign,.182,0)
 group.add(vapor)
 return (t,wind)=>{clock.value=t;drift.value=wind}
}
function accessory(q,id,sign){
 const wood=material('#9f562f'),black=material('#252739',.38),metal=material('#cf9862',.34,.54),paper=material('#ffedcd')
 const ceramic=material('#e09b4f',.23)
 if(id==='cup'){
  const x=.093*sign
  tube(q,ceramic,x,0,0,.064,.134)
  tube(q,material('#4e2418'),x,.067,0,.058,.002)
  const handle=new T.Mesh(new T.TorusGeometry(.041,.011,12,32),ceramic)
  handle.position.x=.036*sign;q.add(handle)
  const rim=new T.Mesh(new T.TorusGeometry(.062,.0035,8,40),paper)
  rim.position.set(x,.067,0);rim.rotation.x=1.571;q.add(rim)
 }else if(id==='phone'){
  box(q,black,-.041*sign,.038,0,.115,.224,.016)
  box(q,glow('#accde1'),-.041*sign,.038,-.009,.103,.205,.003)
  for(let i=0;i<2;i++)tube(q,metal,-.076*sign,.123-i*.024,.01,.01,.008).rotation.x=1.57
 }else if(id==='book'){
  box(q,paper,-.091*sign,.016,0,.19,.241,.034)
  for(const s of [-1,1])box(q,wood,-.091*sign,.016,s*.02,.2,.25,.006)
  for(let j=0;j<3;j++)box(q,metal,-.09*sign,.086-j*.016,.024,.11-j*.02,.006,.002)
 }else if(id==='pen'){
  tube(q,metal,0,.04,0,.006,.18).rotation.x=-.32
  tube(q,black,0,-.052,.03,.003,.014).rotation.x=-.32
 }else if(id==='wheel'){
  const ring=new T.Mesh(new T.TorusGeometry(.196,.017,10,48),black)
  q.add(ring);box(q,black,0,0,0,.39,.047,.025)
  tube(q,metal,0,0,0,.061,.034).rotation.x=1.57
 }else if(id==='door'){
  box(q,wood,-sign*.4,1,0,.8,2,.065)
  for(const y of [.54,1.5])box(q,material('#82462e'),-sign*.4,y,.04,.646,.74,.032)
  tube(q,metal,-sign*.71,.96,-.089,.031,.104).rotation.x=1.57
  box(q,metal,-sign*.651,.96,-.139,.148,.028,.027)
 }
}
export function stairFlight(scene,actor,plan){
 if(plan?.slope){
  const {slope,steps,stepLen,zStart}=plan,scale=actor.profile?.scale??1
  const x=actor.root.position.x,z0=actor.root.position.z+zStart*scale
  const length=(steps-1)*stepLen*scale*.5,thickness=.055
  const angle=Math.atan(slope),mid=z0+length*.5
  const ramp=box(scene,material('#966344'),x,.013+slope*(length*.5+.18)-thickness*.5/Math.cos(angle),mid,
   .84,thickness,(length+.46)/Math.cos(angle))
  ramp.rotation.x=-angle
  return (px,z)=>Math.abs(px-x)<.42&&Math.abs(z-mid)<length*.5+.21?.013+slope*(z-z0+.18):.013
 }
 if(!plan?.rise)return null
 const scale=actor.profile?.scale??1,d=plan.stepLen*scale*.5,h=plan.rise*scale
 const x=actor.root.position.x,z0=actor.root.position.z+plan.zStart*scale
 const wood=material("#986240"),edge=material("#e9b87c")
 for(let i=1;i<plan.steps;i++){
  const z=z0+d*i+.046
  box(scene,wood,x,i*h/2+.013,z,.83,i*h,d)
  box(scene,edge,x,i*h+.006,z-d*.5+.007,.84,.014,.014)
 }
 return (px,pz)=>Math.abs(px-x)<.42&&pz>=z0+.046&&pz<z0+.046+(plan.steps-.5)*d?.013+h*Math.round((pz-z0-.046)/d):.013
}
export function studioActor(scene,member,timeline){
 const {actor,name}=member,b=actor.bones
 const fps=timeline.fps,scale=actor.profile?.scale??1,leg=walkProfile(actor).leg
 const trailing=[]
 // Small bind-space offsets on free hair tips and lower hems. Rest data is
 // immutable, so a cut or a random seek cannot accumulate offsets.
 for(const mesh of actor.meshes){
  const id=mesh.material.name,hair=/hair|chestnut/i.test(id)
  if(!hair&&!/skirt|pinafore|scarf/i.test(id))continue
  const attr=mesh.geometry.attributes.position
  let low=Infinity,high=-Infinity
  for(let i=0;i<attr.count;i++){low=Math.min(low,attr.getY(i));high=Math.max(high,attr.getY(i))}
  const rows=[]
  for(let i=0;i<attr.count;i++){
   const x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i)
   const flex=1-ease(y,low,low+.4*(high-low))
   if(flex>0&&(!hair||z<-.065))rows.push([i,x,z,flex])
  }
  if(rows.length)trailing.push({attr,rows,hair})
 }
 const props=[],blocks=[],hands=timeline.props?.filter(p=>p.actor===name)??[]
 const splitHands=actor.fingerSurface?.meshes.L!==actor.fingerSurface?.meshes.R
 const gripReport=[]
 const voice=timeline.speech?.[name]
 const register=(node,label)=>{
  node.geometry.computeBoundingBox()
  const {min,max}=node.geometry.boundingBox
  blocks.push({node,name:name+'-'+label,min:min.toArray(),max:max.toArray()})
 }
 if(voice?.length&&!actor.meshes.some(o=>o.material.name==="MouthLine"))throw Error(name+" requires a compatible mouth surface")
 const seats=hands.filter(p=>p.kind==='chair')
 if(seats.length>1)throw Error('One chair per actor')
 for(const spec of hands){
  const {kind,side='R',start,end}=spec,sign=side==='R'?1:-1
  if(!(start>=0&&end>start&&end<=timeline.frames&&Number.isInteger(start)&&Number.isInteger(end)))throw Error('Invalid prop interval '+kind)
  const q=new T.Group();q.userData.traceSet=true;scene.add(q)
  for(const other of props.map(p=>p.spec)){
   if(other.end<=start||other.start>=end||other.kind==='chair'||kind==='chair')continue
   if((other.side??'R')===side||kind==='wheel'||other.kind==='wheel')throw Error('Hand already occupied for '+name)
  }
  if(kind==='chair'){
   const wood=material('#754332'),velvet=material('#3a6e69')
   const drop=leg*.51,travel=-.37*leg
   const y=b.hips.userData.restHeight-(drop+.088)*scale
   q.position.copy(actor.root.position);q.position.z+=travel*scale
   box(q,velvet,0,y-.048,-.027,.54,.096,.53)
   register(box(q,wood,0,y+.233,-.315,.51,.61,.052),"backrest")
   for(const x of [-.218,.218])for(const z of [-.18,.18])box(q,wood,x,(y-.096)/2,z,.046,y-.096,.046)
   if(spec.armrests){
    for(const s of [-1,1]){
     box(q,wood,.265*s,y+.139,-.014,.074,.032,.51)
     box(q,wood,.265*s,y+.057,-.06,.037,.143,.044)
    }
   }
   props.push({spec,q,y,drop,travel,sweep:spec.armrests?chairSweep(actor):null});continue
  }
  if(!Object.hasOwn(grips,kind)||!['L','R'].includes(side))throw Error('Unknown prop '+kind)
  accessory(q,kind,sign)
  if(kind==="door")register(q.children[0],"door")
  if(kind==='wheel'||kind==='door'){
   if(spec.position?.length!==3||!spec.position.every(Number.isFinite))throw Error('Supply world pivot for '+kind)
   q.position.fromArray(spec.position)
  }
  const surface=kind==='wheel'||kind==='door'||spec.profile===false?null:graspSurface(actor,q,side,kind)
  let dock
  if(spec.pickup){
   if(kind!=='cup'||!surface||end-start<fps*2)throw Error('Cup pickup needs a profiled hand and at least two seconds')
   dock=actor.root.position.clone().add(new V(sign*.359,.823,.268).multiplyScalar(scale))
   const holder=new T.Group()
   holder.userData.traceSet=true;scene.add(holder)
   holder.position.copy(dock);holder.position.x+=sign*.115;holder.position.y=0
   const top=dock.y-.067
   box(holder,material('#895038'),0,top-.022,0,.255,.044,.25)
   box(holder,material('#533629'),0,(top-.044)/2,0,.084,top-.044,.084)
   box(holder,material('#533629'),0,.023,0,.24,.046,.24)
  }
  props.push({q,spec,side,sign,surface,dock,vapor:kind==='cup'&&spec.hot===true?steam(q,sign):null})
 }
 const motion=(p,f)=>{
  const {start,end}=p.spec
  const d=Math.max(1,Math.min((end-start-1)*.45,.68*fps))
  if(p.spec.kind==='cup'||p.spec.kind==='book'){
   // A quicker lift, followed by a slower descent under load.
   const mass=M.clamp(p.spec.mass??.4,0,2)
   return ease(f-start,0,d*(.78+.1*mass))*ease(end-1-f,0,d*1.08)
  }
  return ease(Math.min(f-start,end-1-f),0,d)
 }
 function pose(input,f){
  const a={...input,arms:{...input.arms},frame:f}
  if(voice){
   a.speech=speechShape(voice,f)
   if(voice.some(c=>c.start<=f&&f<c.end&&(c.sound==='m'||c.sound==='rest')))a.face={...a.face,seal:1}
  }
  if(['skeptical','confused','amused'].includes(a.emotion))a.asymmetry=.73
  for(const p of props){
   const {spec,q,sign}=p,{start,end,kind}=spec
   const active=f>=start&&f<end,w=motion(p,f)
   if(kind==='chair'){
    if(!active)continue
    a.travel=(a.travel??0)+p.travel*w
    a.drop=M.lerp(a.drop??.016,p.drop,w)
    a.tilt=(a.tilt??0)+.32*Math.sin(Math.PI*w)+.064*w
    a.pitch=(a.pitch??0)+.054*w
    a.twist=(a.twist??0)+.021*Math.sin(Math.PI*w)
    a.feet={L:{},R:{}}
    for(const k of ['L','R'])a.arms[k]={...a.arms[k],raise:(a.arms[k]?.raise??0)+.13*w,bend:.19+.72*w,swing:.33*w,fold:-.47*w,turn:-.54*w}
    if(spec.armrests)for(const k of ['L','R']){
     a.arms[k].turn=-1.12*w
     a.arms[k].gesture='open'
     a.arms[k].weight=w*.62
    }
    continue
   }
   const fixed=kind==='wheel'||kind==='door'
   q.visible=fixed||active
   if(fixed){
    const turn=kind==='wheel'?.34*Math.sin((f-start)/fps*3):.24*sign
    const t=Math.min(f-start,end-1-f)
    const gripAt=Math.min(Math.floor((end-start-1)*.34),Math.round(.31*fps))
    q.rotation[kind==='wheel'?'z':'y']=turn*ease(t,gripAt,Math.max(gripAt+1,Math.min((end-start-1)*.5,gripAt+.57*fps)))
   }
   if(!active)continue
   for(const k of kind==='wheel'?['L','R']:[p.side]){
    const s=k==='R'?1:-1,arm=a.arms[k]??{}
    const g={...arm,gesture:grips[kind],phase:f/fps*4}
    delete g.fingers;delete g.grip
    if(fixed){
     const point=q.localToWorld(kind==='wheel'?new V(s*.201,.02,-.078):new V(-sign*.66,.967,-.219))
     const ramp=Math.min(Math.floor((end-start-1)/2),Math.round(.31*fps))
     const engage=ease(Math.min(f-start,end-1-f),0,Math.max(1,ramp))
     if(actor.fingerSurface?.hands[k].length){
      g.turn=(kind==='wheel'?(splitHands?.8:-1.2):.4)*engage
      g.pitch=(kind==='wheel'&&!splitHands?-.3:.4)*engage
      g.wave=(kind==='wheel'?0:.5)*engage
     }
     if(actor.fingerSurface?.articulated){
      g.turn=(kind==='wheel'?.4:-.4)*engage
      g.pitch=.4*engage;g.wave=(kind==='wheel'?.5:0)*engage
     }
     g.reach={target:point,pole:actor.root.localToWorld(new V(s*.59,.82,.1)),start,end:end-1,contact:start+ramp,release:end-1-ramp}
    }else{
     const profile={cup:[.5,1.21],phone:[.34,1.56],book:[.43,1.3],pen:[.63,.94]}[kind]
     const use=ease(Math.min(f-start,end-1-f),.36*fps,.68*fps)
     const stroke=kind==='pen'?use*Math.sin(12*(f-start)/fps):0
     g.swing=M.lerp(arm.swing??0,profile[0]+.035*stroke,w)
     g.bend=M.lerp(arm.bend??.18,profile[1]+.034*Math.sin(f/fps*2.7)-.046*stroke,w)
     g.turn=kind==='phone'?.74:.26
     if(kind==='cup'){g.fingers=[.86,.94,.96,.91,.78];g.fold=-.38*w;g.raise=(arm.raise??0)+.112*(1-w);g.turn=.11}
     if(splitHands&&['phone','book'].includes(kind)){g.turn=1.2;g.pitch=.4;g.wave=-.5}
     if(kind==='phone')g.fingers=[.68+.16*use*Math.sin(f/fps*6.3),.53,.66,.73,.81]
     if(kind==='pen')g.fingers=[.81,.68+.046*stroke,.71,.79,.85]
     if(kind==='book')g.fingers=[.66,.53,.61,.7,.76]
    }
    gripLoad(g,spec,k,w)
    if(!fixed){
     const mass=spec.mass??({cup:.32,book:.5,phone:.18,pen:.015})[kind]??0
     const dt=Math.max(1,Math.round(.08*fps))
     const velocity=(motion(p,f+dt)-motion(p,f-dt))*fps/(2*dt)
     const inertia=M.clamp(mass*velocity*.007,-.022,.022)*4*w*(1-w)
     a.tilt=(a.tilt??0)-inertia
     a.leanRoll=(a.leanRoll??0)+s*inertia*.62
     carryBalance(a,spec,k,w)
    }
    a.arms[k]=g
   }
  }
  // Share an extended reach between pelvis, spine and arm. Both feet stay
  // planted. Residual unreachable targets are still reported by reachWrist.
  let dx=0,dz=0,n=0
  for(const k of ['L','R']){
   const r=a.arms[k]?.reach
   if(!r||f<r.start||f>r.end)continue
   const t=actor.root.worldToLocal(r.target.clone())
   const side=k==='R'?1:-1,range=b['elbow'+k].position.length()+b['hand'+k].position.length()
   const v=t.sub(new V(.18*side*scale,b.hips.userData.restHeight+.39*scale-(a.drop??0)*scale,(a.travel??0)*scale))
   const excess=M.clamp((v.length()-range*.88)/scale,0,.15)
   const w=ease(f,r.start,r.contact)*(1-ease(f,r.release,r.end))
   v.normalize().multiplyScalar(excess*w)
   dx+=v.x;dz+=v.z;n++
  }
  if(n){
   a.shift=(a.shift??0)+M.clamp(dx/n,-.048,.048)
   a.leanRoll=(a.leanRoll??0)-dx/n*1.23
   a.tilt=(a.tilt??0)+dz/n*2.36
   a.drop=(a.drop??.016)+Math.abs(dx/n)*.085
  }
  return a
 }
 function update(f,wind=0,[turn=0,nod=0,torso=0,travel=0]=[]){
  gripReport.length=0
  for(const p of props)if(p.vapor&&p.q.visible)p.vapor(f/fps,wind)
  const issues=[]
  const time=f/fps
  for(const {attr,rows,hair} of trailing){
   const swing=wind+Math.sin(time*1.65-.64)+.34*Math.sin(time*3.71)
   const lag=hair?b.head.rotation.y:b.spine.rotation.y
   for(const [i,x,z,flex] of rows){
    const strand=hair?.0024*Math.sin(3.6*time+14*x+9*z):0
    const phase=1+.21*Math.sin(38*x+19*z)
    const follow=hair?turn*phase:torso
    const weight=flex*flex
    attr.setX(i,x+flex*(.0035*swing-.005*lag+strand)+weight*follow*.69)
    const drag=travel+(hair?nod*.58:0)-x*follow
    attr.setZ(i,z+flex*x*lag*.065+weight*M.clamp(drag*phase,-.012,hair?.002:.008))
   }
   attr.needsUpdate=true
  }
  for(const prop of props)prop.surface?.mask(false)
  for(const {spec,q,side,y,sweep,surface,dock,sign} of props){
   const {start,end,kind}=spec
   if(kind==='chair'){
    const hips=q.worldToLocal(b.hips.getWorldPosition(new V()))
    if(f>=start&&f<end&&motion({spec},f)>.995){
     if(Math.abs(hips.y-y-.088*scale)>.033||Math.abs(hips.z)>.044||Math.abs(hips.x)>.065)issues.push(name+' seat misalignment')
    }
    if(spec.armrests&&f>=start&&f<end){
     const w=motion({spec},f),press=ease(w,.01,.94)
     if(press>0)for(const k of ['L','R']){
      const s=k==='R'?1:-1,wrist=b['hand'+k]
      const goal=q.localToWorld(new V(s*.265,y+.188,actor.fingerSurface?.articulated?.075:.122))
      const initial=wrist.getWorldPosition(new V()),pole=q.localToWorld(new V(s*.321,y+.099,-.21))
      const target=initial.clone().lerp(goal,press)
      target.y+=.33*press*(1-press)
      let errors
      for(let pass=0;pass<8;pass++){
       errors=reachWrist(actor,k,target,pole)
       wrist.updateWorldMatrix(true,true)
       const clearance=sweep.clearance(q,y,k)
       const separation=(actor.fingerSurface?.articulated?.003:.0008)+.029*(1-press)
       if(!Number.isFinite(clearance))break
       const error=separation-clearance
       if(Math.abs(error)<.00025||error<0&&press<.82)break
       target.y+=M.clamp(error,-.012,.035)*(actor.fingerSurface?.articulated?.56:1)*(error>0?1:ease(press,.82,1))
      }
      issues.push(...errors)
     }
    }
    if(sweep)for(const hit of sweep(q,y,f))issues.push(name+' armrest collision '+hit)
    if(hips.z<-.20&&Math.abs(hips.x)<.32&&hips.z>-.37)issues.push(name+' chair back collision')
    continue
   }
   if(!q.visible)continue
   if(kind==='wheel'||kind==='door'){
    if(f>=start&&f<end)for(const k of kind==='wheel'?['L','R']:[side]){
     const ramp=Math.max(1,Math.min(Math.floor((end-start-1)/2),Math.round(.31*fps)))
     const release=Math.min(f-start,end-1-f)
     const engagement=ease(release,ramp*.65,ramp)
     if(!engagement)continue
     const pole=actor.root.localToWorld(new V((k==='R'?1:-1)*.59,.82,.1))
     const wrist=b['hand'+k],axis=new V(0,0,1).applyQuaternion(q.quaternion)
     const initial=wrist.getWorldPosition(new V())
     let travel=0
     if(actor.fingerSurface?.hands[k].length)for(let j=0;j<7;j++){
      if(!j){
       travel=-(actor.fingerSurface.articulated||splitHands?.074:.026)
       reachWrist(actor,k,initial.clone().addScaledVector(axis,travel*engagement),pole)
       wrist.updateWorldMatrix(true,true)
      }
      let gap=seatGrip(actor,k,q,kind,1,true)
      if(Math.abs(gap)<.0006||j>=5)gap=seatGrip(actor,k,q,kind,1,'dense')
      if(Math.abs(gap)<.00018)break
      travel=M.clamp(travel+gap*.95,-.11,.043)
      reachWrist(actor,k,initial.clone().addScaledVector(axis,travel*engagement),pole)
      wrist.updateWorldMatrix(true,true)
     }
     const report=seatGrip(actor,k,q,kind,engagement)
     if(report&&engagement>.99)gripReport.push(report)
    }
    continue
   }
   const hand=b['hand'+side],p=hand.position.clone().normalize().multiplyScalar(.057*scale)
   q.position.copy(hand.localToWorld(p))
   if(kind==='cup'){
    const knuckle=hand.localToWorld(hand.position.clone().normalize().multiplyScalar(.059*scale))
    q.position.lerpVectors(knuckle,hand.localToWorld(new V(side==='R'?.017:-.017,-.04,.036).multiplyScalar(scale)),.38)
    q.position.x-=side==='R'?.01:-.01
   }
   q.rotation.set(kind==='phone'?-.22:kind==='book'?-.08:0,actor.root.rotation.y+(side==='R'?1:-1)*(kind==='phone'?.25:kind==='book'?-.11:0),kind==='pen'?(side==='R'?1:-1)*.49:0,'YXZ')
   if(surface){
    surface.mask(true)
    const use=motion({spec},f)
    if(kind==='book')q.rotation.x-=.22*use
    if(kind==='phone')q.rotation.y+=(side==='R'?1:-1)*.28*use
    if(dock){
     const t=Math.min(f-start,end-1-f)/fps
     const approach=ease(t,.06,.53),close=ease(t,.51,.76)
     const lift=ease(t,.78,Math.min(1.39,(end-start-1)/fps*.5))
     q.position.copy(dock).add(new V(-sign*.066*lift,.235*lift,.038*lift).multiplyScalar(scale))
     const offset=surface.anchor.clone().applyQuaternion(q.quaternion)
     const goal=q.position.clone().add(offset)
     goal.x-=sign*.116*(1-approach)
     goal.y+=.037*Math.sin(approach*Math.PI)
     goal.z-=.067*(1-approach)
     issues.push(...reachWrist(actor,side,goal,actor.root.localToWorld(new V(sign*.45,.74,.012)),.004))
     hand.updateWorldMatrix(true,true)
     q.updateWorldMatrix(true,true)
     const actual=hand.getWorldPosition(new V()).sub(q.position).sub(offset).applyQuaternion(q.quaternion.clone().invert())
     for(const m of q.children)if(m.userData.grasp)m.position.copy(actual)
     const report=surface.report(0,1-close)
     if(close===1)gripReport.push(report)
     continue
    }
    q.position.copy(hand.getWorldPosition(new V())).sub(surface.anchor.clone().applyQuaternion(q.quaternion))
    q.updateWorldMatrix(true,true)
    gripReport.push(surface.report(use*Math.sin((f-start)/fps*6)))
    continue
   }
   fitDigits(b,side,q,kind,motion({spec},f))
   const report=seatGrip(actor,side,q,kind,1)
   if(report)gripReport.push(report)
   const anchor=hand.getWorldPosition(new V())
   const offset=anchor.distanceTo(q.position)
   if((report?report.gapMM>4:offset>.085*scale)||!Number.isFinite(offset))issues.push(name+' detached '+kind)
   if(q.position.y<.09)issues.push(name+' prop near floor')
  }
  for(const r of gripReport){
   r.fault=gripFault(r)
   if(r.fault)issues.push(name+' '+r.kind+' '+r.side+' '+r.fault)
  }
  return issues
 }
 return {pose,update,blocks,gripReport}
}
