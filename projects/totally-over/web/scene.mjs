import * as T from './lib/three.module.js'
import {loadActor} from './glb-actor.js'
import {naturalWalkPose,raniDriver} from './rani-motion.js'
import {animeLight,animeOutline} from './anime-look.js'
import {createGhibliWorld} from './ghibli-env.js'
import {createFinish} from './finish.js'

const W=+new URLSearchParams(location.search).get('w')||1080,H=Math.round(W*16/9)
const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true})
renderer.setSize(W,H)
document.body.append(renderer.domElement)
const scene=new T.Scene(),cam=new T.PerspectiveCamera(34,W/H,.03,140)
const park=new T.Scene(),world=createGhibliWorld(park,{mood:'golden',pathWidth:2.25})
const landscape=new T.Group()
landscape.add(...park.children.slice())
scene.add(landscape)
scene.background=park.background||new T.Color(0xffdfae)
scene.fog=park.fog
const light=animeLight(scene,renderer,{mood:'golden',keyIntensity:1.7})
const post=createFinish(renderer,W,H)
const cast=await Promise.all(['Sora','Hana'].map(n=>loadActor(scene,n+'.glb')))
function mesh(parent,geo,color,x,y,z,lit=true){
 const mat=lit?new T.MeshStandardMaterial({color}):new T.MeshBasicMaterial({color})
 const obj=new T.Mesh(geo,mat)
 obj.position.set(x,y,z)
 parent.add(obj)
 return obj
}
function box(parent,c,x,y,z,w,h,d){
 return mesh(parent,new T.BoxGeometry(w,h,d),c,x,y,z)
}
function oval(parent,c,x,y,z,w,h,d,lit=true){
 const o=mesh(parent,new T.SphereGeometry(1,32,20),c,x,y,z,lit)
 o.scale.set(w,h,d)
 return o
}
const room=new T.Group()
scene.add(room)
const wall=box(room,0xc48577,0,1,-1.5,7,6,.1)
for(let i=-15;i<=15;i++){
 box(room,0x68435a,i*.22,1,-1.42,.009,6,.04)
 const x=i*.17,y=2.01+.12*Math.cos(x*5)
 oval(room,0xffde92,x,y,-1.23,.028,.032,.028,false)
}
const bed=box(room,0x52647e,0,.96,-.68,4,1.8,.19)
for(let i=-12;i<=12;i++) box(room,0x907891,i*.16,.94,-.575,.006,1.76,.015)
for(let i of [-1,1]){
 box(room,0x623b42,i*.83,1.5,-1.23,.54,.78,.08)
 mesh(room,new T.PlaneGeometry(.48,.72),0x304475,i*.83,1.5,-1.18,false)
 oval(room,0xffedc4,i*.83,1.65,-1.16,.095,.095,.01,false)
 for(let j=0;j<22;j++)oval(room,0xffebbb,i*.83+.214*Math.sin(32*j),1.5+.33*Math.cos(j*7),-1.155,.005,.005,.003,false)
}
const cafe=new T.Group()
scene.add(cafe)
box(cafe,0x724236,0, .92,.46,3,.08,.61)
for(let i=-8;i<9;i++)box(cafe,i%2?0xb54835:0xffd7a0,i*.24,2.11,-.46,.24,.33,.12)
const cup=mesh(cafe,new T.CylinderGeometry(.095,.071,.19,40),0xffcf80,-.21,1.06,.49)
oval(cafe,0x522b22,-.21,1.156,.49,.089,.004,.089)
mesh(cafe,new T.TorusGeometry(.053,.012,12,36),0xffcf80,-.303,1.08,.49)
for(const [i,a] of cast.entries()){
 a.pose=raniDriver(a)
 light.finish(a.root)
 animeOutline(a.root,{thickness:.0017,color:light.look.ink})
 for(const m of a.meshes)if(/Iris|Lip|Ivory|Pupil|Catchlight|Mouth/.test(m.material.name))m.userData.ndSkip=true
 a.phone=new T.Group()
 scene.add(a.phone)
 box(a.phone,i?0xe16b74:0x233459,0,0,0,.119,.218,.021)
 for(let j=0;j<2;j++)oval(a.phone,0x201e32,-.033,.079-j*.029,.012,.013,.013,.005)
 a.pillow=oval(scene,i?0xfab4aa:0x95bbe2,0,0,0,.42,.33,.125)
 a.cover=oval(scene,i?0xe58891:0x829ec9,0,0,0,.248,.213,.115)
}
const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b)
const point=(a,key)=>a.bones[key].getWorldPosition(new T.Vector3())
function stage(t,photo=-1){
 const issues=[],opening=t<4.5,stories=t>=8.5&&t<12,night=t>=12
 const duo=photo===2||photo<0&&(opening||t<8.5||night&&t<16||t>=29.4)
 const solo=photo>=0?photo:stories?+(t>=10.2):+(t>=26)
 room.visible=!opening&&!stories&&photo<0
 landscape.visible=!room.visible
 cafe.visible=stories&&!solo
 bed.visible=night
 wall.material.color.set(night?0x423452:0xd99574)
 scene.fog=room.visible?null:park.fog
 world.update(t)
 let distance=duo?3.04:2.19,center=1.24
 if(opening){distance=3.92+ease(t,.8,3.9)*4.28;center=1.07}
 if(photo>=0){distance=duo?2.62:1.54;center=1.32}
 if(stories){distance=2.26-.18*(t-(solo?10.2:8.5));center=1.27}
 if(t>=17.45&&t<22) distance=1.99-.16*ease(t,20,21)
 const half=distance*.087
 for(const [i,a] of cast.entries()){
  const sign=i?1:-1,active=duo||i===solo
  a.root.visible=active
  a.phone.visible=a.pillow.visible=a.cover.visible=false
  if(!active)continue
  const snap=i?11.21:9.48,del=i?7.45:6.22
  const panic=ease(t,18.92,19.08)-ease(t,23.34,23.7)
  const down=ease(t,del,del+.55)*(t<8.5)+ease(t,23.4,24)*(t<26)
  const blink=Math.pow(Math.max(0,Math.cos(t*2.2+i*1.6-2)),110)
  const happy=photo>=0?1:stories?1-ease(t,snap+.08,snap+.32):night?(i?.38+.62*ease(t,26.9,27.2):.45*(1-ease(t,18.8,19))):0
  const hug=i?ease(t,27.5,28):ease(t,24,24.7)
  const selfie=stories?1:0
  const arm={swing:1.04+.55*selfie-.94*down-.48*hug,bend:1.42-.89*selfie+.56*hug,fold:-.36,raise:.05}
  const pose={blink,smile:happy,pitch:.29-.3*selfie-.32*panic-.22*hug+.045*Math.sin(t*5),roll:.05*Math.sin(t*3)+sign*.12*happy,yaw:.11,arms:{R:arm,L:{swing:.22+1.03*hug,bend:.34+1.54*hug,fold:-.42*hug}}}
  let x=duo?sign*half:0,angle=0,lean=0
  if(opening&&photo<0){
   x=sign*.325
   angle=sign*(-.38+1.46*ease(t,.55,1.31))
   const glance=i?ease(t,3,3.56)-ease(t,4.15,4.5):ease(t,1.92,2.48)-ease(t,2.78,3.23)
   Object.assign(pose,naturalWalkPose({f:t*30,startFrame:38,endFrame:134,zStart:0,steps:5,stepLen:.21,smile:0,lookYaw:-sign*1.26*glance}))
   pose.twist-=sign* .55*glance
   for(const side of ['L','R']){
    const blend=1-ease(t,.62,1.32)
    const hand=pose.arms[side]
    hand.swing+=blend*(1.05-hand.swing)
    hand.bend+=blend*(1.17-hand.bend)
    hand.fold=-1.42*blend
   }
  }else if(photo>=0){pose.pitch=0;pose.yaw=-sign*.18;pose.arms={};pose.blink=0}
  else if(night){
   lean=sign*(.22+.05*Math.sin(t*3))*(i?1:1-ease(t,21.98,22.35)+ease(t,23.7,24.45))
   if(i&&t>27.4&&t<29.4)lean+=.38*Math.sin((t-27.4)*6)
  }
  a.root.rotation.set(0,angle,lean)
  a.root.position.set(x+1.32*Math.sin(lean),1.32*(1-Math.cos(lean))+.008*Math.sin(t*4+i)+(night&&!i?.14*(ease(t,22,22.27)-ease(t,23.7,24.3)):0),0)
  issues.push(...a.pose(pose))
  for(const [obj,index] of a.morphs.get('Smile')){
   obj.morphTargetInfluences[index]=happy*1.8-(1-happy)*(panic?1.85:1.35)
  }
  if(opening&&photo<0){
   for(const side of ['L','R'])a.bones['arm'+side].rotateY((side==='L'?1:-1)*1.08*(1-ease(t,.62,1.32)))
  }else if(photo<0){
   a.bones.armR.rotateY(-.78-.09*Math.sin(t*5))
   a.bones.browL.rotation.z-=panic*.3
   a.bones.browR.rotation.z+=panic*.3
  }
  const head=point(a,'head')
  if(!Number.isFinite(head.x)||Math.abs(head.x)>distance*.173)issues.push('framing')
  a.phone.visible=!opening&&photo<0&&down<.98&&(!hug||!!i)
  a.phone.position.copy(point(a,'handR')).add(new T.Vector3(-.01,-.063,.096))
  a.phone.rotation.set(-.19,.03,lean+.05*Math.sin(t*8))
  a.pillow.visible=night
  a.pillow.position.set(x,1.36,-.29)
  a.pillow.rotation.z=lean
  a.cover.visible=night&&hug>0
  a.cover.position.set(x, .52+(i?.30:.82)*hug,.34)
  a.cover.rotation.z=lean
 }
 cam.position.set(0,center+.06,distance)
 cam.lookAt(0,center,0)
 return issues
}
window.inspectFrame=f=>stage(f/30)



const paper=document.createElement('canvas')
paper.width=W
paper.height=H
const ctx=paper.getContext('2d')
ctx.scale(W/1080,H/1920)
const ink='#202038',red='#fa365b',cream='#fffaf0'
function rect(x,y,w,h,r,color){
 ctx.beginPath()
 ctx.roundRect(x,y,w,h,r)
 ctx.fillStyle=color
 ctx.fill()
}
function heart(x,y,size,on){
 ctx.save()
 ctx.translate(x,y)
 ctx.scale(size/100,size/100)
 ctx.beginPath()
 ctx.moveTo(0,44)
 ctx.bezierCurveTo(-102,-25,-32,-71,0,-30)
 ctx.bezierCurveTo(32,-71,102,-25,0,44)
 ctx.lineWidth=7
 ctx.strokeStyle=on?red:ink
 ctx.fillStyle=red
 if(on)ctx.fill()
 ctx.stroke()
 ctx.restore()
}
const photos=[]
function takePhotos(){
 for(let i=0;i<3;i++){
  stage(0,i)
  post.render(scene,cam,light.look)
  const photo=document.createElement('canvas')
  photo.width=photo.height=W
  photo.getContext('2d').drawImage(renderer.domElement,0,(H-W)/2,W,W,0,0,W,W)
  photos.push(photo)
 }
}
function photoAt(i,x,y,w,r=30){
 ctx.save()
 ctx.beginPath()
 ctx.roundRect(x,y,w,w,r)
 ctx.clip()
 ctx.drawImage(photos[i],x,y,w,w)
 ctx.restore()
}
function card(i,x,y,size,t){
 ctx.save()
 ctx.translate(x,y)
 ctx.scale(size/400,size/400)
 rect(-200,-200,400,485,33,cream)
 photoAt(i,-186,-186,372,25)
 if(i===2){
  rect(-20,216,40,47,7,red)
  rect(-26,207,52,6,3,red)
  rect(-10,201,20,7,2,red)
 }else{
  heart(-138,234,58,t>=18.92&&t<23.1)
  for(let j=0;j<3;j++)rect(107+j*21,230,10,10,5,ink)
 }
 ctx.restore()
}
function notification(y){
 rect(92,y,896,206,52,cream)
 photoAt(0,116,y+18,170,85)
 heart(538,y+102,122,true)
 photoAt(1,796,y+18,170)
}
const print=new T.CanvasTexture(paper)
print.colorSpace=T.SRGBColorSpace
print.generateMipmaps=false
print.minFilter=T.LinearFilter
const page=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,2)
const layer=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:print,toneMapped:false}))
layer.position.z=-1
page.add(layer)
window.renderFrame=f=>{
 if(!photos.length)takePhotos()
 const t=f/30
 stage(t)
 post.render(scene,cam,light.look)
 ctx.drawImage(renderer.domElement,0,0,1080,1920)
 if(t>=12){
  const shade=ctx.createRadialGradient(540,790,210,540,790,1190)
  shade.addColorStop(0,'rgba(32,35,102,.08)')
  shade.addColorStop(1,'rgba(10,12,65,.64)')
  rect(0,0,1080,1920,0,shade)
 }
 if(t>=4.5&&t<8.5||t>=12&&t<16||t>=29.4)rect(535,0,10,1920,0,cream)
 if(t>=4.5&&t<8.5||t>=12&&t<16){
  for(const i of [0,1]){
   const del=i?7.45:6.22
   const k=t<12?1-ease(t,del,del+.26):ease(t,12.24,12.58)
   if(k>0)card(t<12?2:1-i,270+540*i,1510-32*Math.sin(5*t+i),375*k,t)
  }
 }
 if(t>=8.5&&t<12){
  const i=+(t>=10.2),snap=i?11.21:9.48
  if(t>snap){
   ctx.save()
   ctx.translate(775,1490)
   ctx.rotate(.12)
   rect(-233,-233,466,509,14,cream)
   photoAt(i,-213,-213,426,4)
   ctx.restore()
  }
 }
 if(t>=16&&t<22||t>=22.4&&t<23.72){
  const scroll=1-ease(t,16,17.7)
  const y=1440+680*scroll
  const size=534+115*ease(t,17.55,18.65)-230*ease(t,19.32,19.62)
  if(scroll>.01)card(2,540,y-726,520,t)
  card(1,540,y,size,t)
  if(t>=18.92&&t<19.56)heart(540,y,230*Math.sin(Math.PI*(t-18.92)/.64),true)
 }
 if(t>=26&&t<28.28){
  const y=1460-130*ease(t,26,26.19)
  if(t>=27.45)rect(63,y-30,954,266,68,red)
  notification(y)
 }
 if(t>=29.4){
  ctx.save()
  ctx.translate(540,1500)
  ctx.scale(.5,.5)
  notification(0)
  ctx.restore()
 }
 for(const snap of [9.48,11.21,27.45]){
  if(t>=snap&&t<snap+.2)rect(0,0,1080,1920,0,'rgba(255,255,255,'+(1-ease(t,snap,snap+.2))+')')
 }
 if(t>=31.84)rect(0,0,1080,1920,0,'black')
 print.needsUpdate=true
 renderer.render(page,flat)
}
window.ready=true


