import * as T from './lib/three.module.js'

let seed=421
function random(){
 seed=seed*16807%2147483647
 return seed/2147483647
}
function paint(draw){
 const c=document.createElement('canvas')
 c.width=1536
 c.height=1024
 const g=c.getContext('2d')
 draw(g)
 const pixels=g.getImageData(0,0,c.width,c.height)
 for(let i=0;i<pixels.data.length;i+=4){
  const grain=(random()-.5)*16
  for(let j=0;j<3;j++)pixels.data[i+j]+=grain
 }
 g.putImageData(pixels,0,0)
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace
 return map
}
function vista(night,city){
 return paint(g=>{
  const gradient=g.createLinearGradient(0,0,0,800)
  gradient.addColorStop(0,night?'#121534':'#529abc')
  gradient.addColorStop(.65,night?'#404275':'#f9ebc7')
  gradient.addColorStop(1,night?'#bb7473':'#ffd993')
  g.fillStyle=gradient
  g.fillRect(0,0,1536,1024)
  function dab(x,y,w,h,c){
   g.fillStyle=c
   g.beginPath()
   g.ellipse(x,y,w,h,random()*.36-.18,0,Math.PI*2)
   g.fill()
  }
  for(let j=0;j<16;j++){
   const x=random()*1600,y=random()*450
   for(let i=0;i<65;i++){
    const dx=random()*370-185
    dab(x+dx,y-random()*(125-Math.abs(dx)*.65),random()*85+7,random()*30+6,night?'#61577925':'#fffdf05a')
   }
  }
  for(let k=0;k<3;k++){
   for(let x=0;x<1536;x++){
    const y=420+120*k+Math.sin(x*.006+k*2)*85+Math.sin(x*.016)*23+random()*10
    g.fillStyle=night?'#2a2b4b':['#96bac2','#709da5','#508278'][k]
    g.fillRect(x,y,1,1024-y)
   }
  }
  for(let x=0;x<1536;){
   const w=random()*110+42,y=city?300+random()*380:650+random()*120
   g.fillStyle=night?'#222640':['#e6ab80','#fff1cf','#b7ccc6'][Math.floor(random()*3)]
   g.fillRect(x,y,w,1024-y)
   g.fillStyle=night?'#141933':'#955849'
   g.fillRect(x-4,y-8,w+8,13)
   for(let i=x+9;i<x+w-12;i+=23)for(let j=y+19;j<980;j+=37){
    g.fillStyle=night?(random()<.33?'#ffdc8c':'#363853'):'#668389'
    g.fillRect(i,j,13,21)
   }
   x+=w+4
  }
  for(let j=0;j<55;j++){
   const x=random()*1536,y=850+random()*220
   for(let i=0;i<110;i++){
    const dx=random()*210-105,dy=random()*150-75
    dab(x+dx,y+dy+dx*dx*.004,6+random()*30,4+random()*12,night?'#171831':dy<-43?'#c2ce68':dy<0?'#779d50':'#345f50')
   }
  }
 })
}
function shape(parent,geometry,color,x,y,z){
 const material=color.isTexture?new T.MeshBasicMaterial({map:color}):new T.MeshStandardMaterial({color})
 const obj=new T.Mesh(geometry,material)
 obj.position.set(x,y,z)
 parent.add(obj)
 return obj
}
function beam(p,c,x,y,z,w,h,d){
 return shape(p,new T.BoxGeometry(w,h,d),c,x,y,z)
}
function view(p,map,x,y,z,w,h){
 return shape(p,new T.PlaneGeometry(w,h),map,x,y,z)
}
function plant(p,x,y,z,s){
 const holder=new T.Group()
 p.add(holder)
 holder.position.set(x,y,z)
 holder.scale.setScalar(s)
 shape(holder,new T.CylinderGeometry(.16,.115,.23,20),0xaf563a,0,.115,0)
 for(let i=0;i<24;i++){
  const leaf=shape(holder,new T.SphereGeometry(1,9,6),[0x355b45,0x889f43,0x547a45,0xc1c657][i%4],Math.sin(i)*.12,.26+random()*.19,Math.cos(i)*.12)
  leaf.scale.set(.052,.12+random()*.13,.04)
  leaf.rotation.z=-Math.sin(i)*1.1
 }
}
function windowFrame(p,x,y,z,w,h){
 for(const side of [-1,1]){
  beam(p,0x654031,x+side*w/2,y,z,.07,h,.09)
  beam(p,0x654031,x,y+side*h/2,z,w+.1,.075,.13)
 }
 beam(p,0x794b37,x,y,z,.032,h,.055)
 beam(p,0x794b37,x,y+h*.22,z,w,.035,.06)
}
export function decorate(street,cafe,office,room,house,dining,bus){
 const hills=vista(false,false),city=vista(false,true),night=vista(true,true)
 const plaster=paint(g=>{
  g.fillStyle='#e8c491'
  g.fillRect(0,0,1536,1024)
  for(let i=0;i<3500;i++){
   g.fillStyle=random()<.5?'#ac644211':'#fff4d518'
   g.fillRect(random()*1536,random()*1024,random()*112,random()*15)
  }
  for(let i=0;i<160;i++){
   g.fillStyle='#fff9cd36'
   g.beginPath()
   g.ellipse(random()*1536,random()*720,random()*64,random()*24,-.6,0,2*Math.PI)
   g.fill()
  }
 })
 view(street,city,0,3,-8.1,17,9)
 for(let i=-4;i<=4;i++){
  plant(street,i*1.03,.01,-5.9,.82+random()*.55)
  beam(street,0x45574b,i, .46,-6.3,.07,.92,.07)
 }
 beam(street,0x45574b,0,.89,-6.3,10,.06,.06)
 for(const o of street.children)if(o.geometry?.type==='SphereGeometry')o.visible=false
 for(const x of [-2.85,2.87]){
  for(let j=0;j<55;j++){
   const a=j*2.4,r=random()*1.48
   const crown=shape(street,new T.DodecahedronGeometry(.24+random()*.35,1),[0x497348,0x91aa52,0x699649,0xb4bf60][j%4],x+r*Math.cos(a),2.45+random()*.85,-2.25+r*Math.sin(a))
   crown.scale.y=.63
  }
 }
 view(cafe,hills,0,1.86,-1.78,3.6,1.84)
 windowFrame(cafe,0,1.86,-1.73,3.6,1.84)
 for(let i=-8;i<=8;i++)beam(cafe,0x6c392b,i*.22,.48,-.553,.014,.94,.018)
 for(const x of [-.83,.68]){
  beam(cafe,0x49372f,x,2.55,-1.08,.012,.66,.012)
  shape(cafe,new T.CylinderGeometry(.053,.18,.14,24),0x235857,x,2.23,-1.08)
  shape(cafe,new T.SphereGeometry(.066,16,12),0xffdc80,x,2.15,-1.08).material.emissive.setHex(0xffc560)
 }
 plant(cafe,.52,1.03,-1.1,.75)
 view(office,city,0,2.45,-3.25,5.6,2.5)
 for(let i=-2;i<=2;i++)beam(office,0x53565b,0,2.54+i*.62,-3.18,5.6,.035,.055)
 for(const x of [-1.1,.54,2.04])plant(office,x,.82,-1.56,.53)
 view(room,night,0,2,-1.8,4.8,2.06)
 windowFrame(room,0,2,-1.75,4.8,2.06)
 for(const x of [-1.23,-.55,.68,1.3])beam(room,0x35293c,x,2,-1.73,.042,2,.05)
 plant(room,-.68,.87,-1.16,.75)
 view(bus,night,-.73,1.54,0,3.6,1.45).rotation.y=Math.PI/2
 for(const x of [-1.58,1.58]){
  view(house,plaster,x,1.375,.003,2.1,2.75)
  view(house,hills,x,1.53,.045,.94,.91)
  windowFrame(house,x,1.53,.09,.94,.91)
  plant(house,x*.57,.14,.44,1.42)
 }
 for(const x of [-.56,.56])beam(house,0x643727,x,1.24,.035,.104,2.48,.1)
 
 for(let i=-9;i<=9;i++){
  beam(house,0x583429,i*.206,2.4,.52,.069,.096,1.24)
  if(i%3===0)plant(house,i*.21,2.44,.84,.59)
 }
 view(dining,plaster,0,2.18,-2.138,6,4.36)
 view(dining,hills,-.85,2.15,-2.105,1.35,1.25)
 windowFrame(dining,-.85,2.15,-2.069,1.35,1.25)
 plant(dining,-1.24,1.54,-1.98,.56)
 for(let k=0;k<7;k++)beam(dining,0x754832,0,.09+k*.119,-2.045,5,.108,.055)
 for(const x of [-1.52,1.49])plant(dining,x,0,-1.15,1.85)
 for(const y of [1.42,2.53]){
  beam(dining,0x704633,.59,y,-1.96,1.02,.055,.28)
  for(let j=0;j<4;j++)shape(dining,new T.CylinderGeometry(.048,.063,.15+j*.016,14),[0x428082,0xab5738,0xffeac2,0x598679][j],.25+j*.14,y+.104+j*.008,-1.96)
  plant(dining,.92,y+.028,-1.96,.51)
 }
}
export function distinguish(boss,friend,hana,ibu){
 boss.bones.head.scale.set(1.115,.95,1)
 friend.bones.head.scale.set(.923,1.065,.96)
 hana.bones.head.scale.set(.975,1.025,1)
 ibu.bones.head.scale.set(1.035,1,1)
 for(const s of [-1,1]){
  const whisker=shape(boss.bones.head,new T.SphereGeometry(1,24,12),0x4e4441,s*.031,.137,.211)
  whisker.scale.set(.043,.014,.013)
  whisker.rotation.z=-s*.24
 }
}

