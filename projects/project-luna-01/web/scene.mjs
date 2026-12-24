import * as T from './lib/three.module.js'
import {loadActor} from './glb-actor.js'
import {dressCast,inspectNeckline} from './cast-design.js'
import {raniDriver,walkProfile,naturalWalkPose,planWalk,inspectHands,reachWrist} from './rani-motion.js'
import {inspectBlocking,inspectMeshSet} from './stage-clearance.js'
import {shoeShadows} from './contact-shadow.js'
import {storybookLight,animeOutline} from './anime-look.js'
import {createFinish} from './finish.js'
import {V,group,box,ball,ring,cyl,plane,art,sky,city,room,planet,table,lamp,mug,lampstand,shoe,plant,books,wood,oak,dark,gold,mint,ivory,glow,rand} from './sets.mjs'
import {graphic,phone,habitat,garageProps} from './props.mjs'
const W=+(new URLSearchParams(location.search).get('w')||1080),H=Math.round(W*16/9)
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
renderer.setSize(W,H,false);document.body.appendChild(renderer.domElement)
const scene=new T.Scene,camera=new T.PerspectiveCamera(35,W/H,.025,85),post=createFinish(renderer,W,H)
const rig=storybookLight(scene,renderer,{mood:'night',mapSize:1536}),look=rig.look
const actors=[]
for(const wardrobe of ['home','office']){
 const actor=await loadActor(scene,'./Raka.glb')
 dressCast([{actor,name:'Raka-0'}],{wardrobe});rig.finish(actor.root,{bands:4})
 animeOutline(actor.root,{thickness:.0013,color:look.ink})
 actors.push({actor,name:'Autsura',drive:raniDriver(actor),wardrobe,raise:walkProfile(actor).armRelax})
}
const shadows=shoeShadows(scene,actors)
const sets=[],newSet=()=>{const o=group(scene);sets.push(o);return o}
const home=newSet(),road=newSet(),office=newSet(),desk=newSet(),moon=newSet(),hab=newSet(),garage=newSet(),end=newSet()
room(home);const luna=planet(home,.28,2.57,-3.55,.52)
table(home,-.75,.75,.35,.66,.54);plant(home,-.91,.75,.27,.85)
function seatAt(p,x,z,yaw,color){
 const q=group(p,x,0,z);q.rotation.y=yaw
 box(q,0,.27,-.19,.56,.116,.48,color,.049)
 box(q,0,.61,-.475,.57,.79,.119,color,.055)
 for(const a of [-1,1])for(const b of [-1,1])box(q,.207*a,.108,-.19+b*.17,.05,.216,.05,wood)
 return q
}
const lounge=seatAt(home,-.023,.20,.19,'#bc6348')
lampstand(home,.99,.012,-.4)
// Backlit garden branches edge the window, away from the eye line.
for(const side of [-1,1]){
 const bush=group(home,side*1.44,.54,-1.89)
 for(let i=0;i<8;i++){
  const twig=group(bush,-side*i*.095,.16+.11*sinSeed(i),.04*sinSeed(i+2))
  twig.rotation.z=side*(.24+i*.035)
  const length=.74-.068*i
  cyl(twig,0,length/2,0,.008,length,'#243f4c')
  for(let j=0;j<12;j++){
   const d=j%2?1:-1
   const leaf=ball(twig,d*.044,length*(.24+.068*j),.023*sinSeed(j),.036,.089,.018,['#184654','#357568','#4d8574'][j%3])
   leaf.rotation.z=-d*(.74+.19*sinSeed(i+j))
  }
 }
}
function sinSeed(i){return Math.sin(i*17.51)}
const cup=mug(scene),steam=[]
for(let i=0;i<4;i++){const vapor=ball(cup,0,.2,0,.005,.02,.006,new T.MeshBasicMaterial({color:'#ffeace',transparent:true,opacity:.15,depthWrite:false}));vapor.userData.ndSkip=true;steam.push(vapor)}
city(road,true);box(road,0,-.05,0,20,.1,16,'#455063')
const traffic=group(road)
for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
 const car=group(traffic,i*1.24,.03,j*1.64-1.97);car.rotation.y=Math.PI
 const c=['#307a85','#b14439','#e8b44b','#97b6c8','#e5dbb9'][(i+j+5)%5]
 box(car,0,.31,0,1,.44,1.42,c,.11);box(car,0,.63,0,.87,.43,.87,'#31445d',.14)
 box(car,0,.835,0,.78,.066,.68,c,.03)
 for(const k of [-1,1]){
 box(car,k*.327,.383,-.71,.24,.098,.026,'!#ff4633',.012)
 for(const l of [-1,1])cyl(car,k*.48,.168,l*.44,.166,.104,dark).rotation.z=1.57
 }}
const cabin=group(road)
const wheel=ring(cabin,0,.795,2.62,.201,.019,dark);wheel.rotation.x=-.34
box(cabin,0,.79,2.62,.4,.044,.03,dark,.01)
ball(cabin,0,.795,2.626,.084,.064,.04,'#403e46')
box(cabin,-.31,.489,2.94,1.97,.31,.46,'#243345',.036)
box(cabin,-.31,1.528,2.37,1.99,.16,1.64,'#236474',.045)
box(cabin,-.31,1.368,2.914,.32,.09,.07,dark,.02)
box(cabin,-.31,1.433,2.914,.038,.09,.04,dark)
const driverSeat=seatAt(cabin,0,2.49,0,dark)
seatAt(cabin,-.71,2.49,0,dark)
for(const a of [0,-.71])box(cabin,a,1.126,1.99,.37,.32,.145,dark,.067)
for(const s of [-1,1]){
 const x=-.31+s*.89
 box(cabin,x,.62,2.34,.14,.4,1.68,'#28505b')
 box(cabin,x,1.1,2.91,.14,.94,.16,'#246270',.036).rotation.x=-.41
 box(cabin,x,1.1,1.88,.12,.84,.15,dark)
 box(cabin,x,.857,3.11,.26,.142,.15,'#236474',.041)
}
box(cabin,-.31,1.05,1.65,1.9,.071,.08,dark)
box(cabin,-.31,.779,1.66,1.92,.57,.12,dark)
const clock=plane(cabin,-.33,.553,3.173,.29,.118,art(340,140,c=>{c.fillStyle='#192330';c.fillRect(0,0,340,140);c.font='bold 88px Arial';c.fillStyle='#ffb849';c.fillText('08:57',40,102)}))
const tables=[]
function station(p,day){
 room(p,day);const tableTop=table(p,0,.72,.90,2.3,1.05)
 const chairSeat=seatAt(p,0,.228,0,'#405c69')
 lampstand(p,-.89,.72,.8);books(p,.88,.72,.95,4)
 const laptop=group(p,-.18,.727,.60)
 box(laptop,0,0,0,.64,.025,.41,'#485669',.012)
 for(let i=0;i<10;i++)for(let j=0;j<4;j++)box(laptop,i*.057-.25,.014,j*.043-.13,.05,.007,.034,dark)
 const lid=group(laptop,0,0,.185)
 box(lid,0,.218,0,.64,.44,.035,dark,.016)
 ball(lid,0,.22,.022,.055,.055,.004,gold)
 const screen=plane(lid,0,.218,-.019,.589,.395,graphic('work'));screen.rotation.y=Math.PI
 const pile=group(p,.52,.722,.71)
 for(let i=0;i<12;i++){const q=group(pile,0,.015+i*.032,0);q.rotation.y=(rand()-.5)*.27
 box(q,0,0,0,.404,.029,.28,i%4?ivory:mint,.006)}
 const diary=group(p,.23,.747,.717)
 box(diary,0,0,0,.44,.036,.345,'#903d2a',.012)
 const page=plane(diary,0,.020,0,.413,.305,graphic('book'));page.rotation.x=-Math.PI/2;page.rotation.z=Math.PI
 const pencil=group(p)
 cyl(pencil,0,0,0,.009,.228,gold);cyl(pencil,0,-.12,0,.005,.015,dark)
 tables.push({chairSeat,laptop,lid,screen,pile,diary,page,pencil})
}
station(office,true);station(desk,false)
const cell=phone(desk),maps=['rent','rent','ticket','space','book','rocket','work'].map((v,i)=>graphic(v,i===1?1:0))
const coworker=group(office)
box(coworker,.38,0,0,.78,.163,.165,'#6a8791',.064);ball(coworker,-.07,0,0,.14,.067,.088,'#e4ab81')
sky(moon,false,true);const globe=planet(moon,-2.12,3.61,-6.4,1.19,true)
box(moon,0,-.15,0,30,.3,24,'#87859a')
const village=[]
for(let i=0;i<80;i++){
 let x=rand()*19-9.5,z=rand()*13-8
 if(Math.abs(x)<1.5&&Math.abs(z)<1.5)continue
 const r=.12+rand()*.72
 ball(moon,x,.002,z,r,.028,r*.82,'#686783')
 ring(moon,x,.025,z,r,.04,'#b4b0ba').rotation.x=Math.PI/2
}
for(let i=0;i<22;i++)ball(moon,i-11,-.3,-7.3,1.35,.6+rand()*1.1,1.6,'#575771')
habitat(moon,0,0)
for(const [x,z] of [[-2.83,-1.25],[2.7,-1.63],[-2.38,2.1],[2.97,1.55],[0,-3.55]]){
 const q=group(moon,x,0,z)
 habitat(q,0,0).scale.setScalar(.7+rand()*.23)
 box(q,-x/2,.076,-z/2,.37,.115,Math.hypot(x,z),'#b6c9d3').rotation.y=Math.atan2(x,z)
 village.push(q)}
const dome=group(moon,.18,0,2.54);village.push(dome)
cyl(dome,0,.11,0,.98,.21,'#668e6e')
for(let i=0;i<11;i++)plant(dome,rand()*1.25-.62,.21,rand()*.81-.4,.61+rand()*.54)
ball(dome,0,.19,0,1,.91,1,new T.MeshStandardMaterial({color:'#86dada',transparent:true,opacity:.29,depthWrite:false})).castShadow=false
for(let i=0;i<3;i++)ring(dome,0,.19,0,1,.017,ivory).rotation.y=i*1.047
sky(hab,false,true);const earthView=planet(hab,.95,2.14,-3.1,.67,true)
box(hab,0,-.062,0,8,.124,7,'#7f959e')
for(const s of [-1,1]){
 box(hab,s*2.37,1.46,-1.4,1.9,3,.28,'#dadad2',.15)
 box(hab,s*1.38,1.55,-1.29,.12,2.9,.15,glow,.05)}
for(const y of [.47,2.84])box(hab,0,y,-1.4,4,.44,.29,'#b6b9be',.095)
box(hab,-1.02,.27,-.23,.94,.49,1.75,'#b56845',.09);box(hab,-1.03,.54,-.28,.92,.16,1.64,ivory,.07)
box(hab,-1.02,.662,-.81,.67,.16,.38,'#e1b67e',.055);box(hab,-1.02,.64,.10,.96,.16,.94,mint,.065)
table(hab,1.03,.81,-.34,.89,.8);plant(hab,.91,.81,-.65)
cyl(hab,1.15,.98,-.11,.106,.34,dark);ring(hab,1.26,1,-.11,.086,.016,gold)
const habitatSeat=seatAt(hab,.16,0,.49,'#db754b')
lamp(hab,-1,1.75,-.42,0xff9e44,1.3)
sky(garage);const yardMoon=planet(garage,.49,3.26,-6.3,.62)
box(garage,0,-.066,-6.8,18,.12,9,'#344354')
for(let i=0;i<6;i++)box(garage,0,-.02,-3.03-i*.79,2.12,.04,.775,'#777180',.012)
for(const s of [-1,1]){
 for(let i=0;i<9;i++){
 const z=-2.78-i*.48
 box(garage,s*1.29,.31,z,.09,.62,.42,'#915e46',.03)
 ball(garage,s*1.65,.49,z,.46,.31+.14*Math.sin(i),.44,'#275454')
 }
 box(garage,s*2.34,.76,-8.1,2.9,1.52,1.44,'#3b5068')
 box(garage,s*2.34,1.57,-8.1,3.13,.18,1.74,'#552f38')
 for(let i=0;i<3;i++)box(garage,s*(1.21+i*.16),.92,-7.369,.127,.33,.025,glow)
 cyl(garage,s*1.16,.32,-3.49,.034,.64,dark)
 ball(garage,s*1.16,.67,-3.49,.079,.105,.079,glow)
 lamp(garage,s*1.13,.64,-3.43,0xffae57,.66,2)
}
box(garage,0,-.04,0,9,.08,8,'#605762')
for(const s of [-1,1]){
 box(garage,s*1.95,1.51,-2.45,1.8,3.2,.21,'#365164')
 box(garage,s*1.06,1.4,-2.32,.13,2.82,.18,oak)}
const door=group(garage,0,0,-2.28)
for(let i=0;i<12;i++)box(door,0,.121+.234*i,0,2.06,.226,.09,'#5b8384',.018)
box(door,0,.16,.09,.35,.038,.05,dark)
box(garage,0,2.84,-2.3,5,.19,.19,wood)
lamp(garage,-1,2,1.2,0xffad62,2.5,4)
const {loose,rack}=garageProps(garage)
for(const [i,h] of [.56,.378].entries()){rack.children[i].scale.y=h/.67;rack.children[i].position.y=h/2}
box(end,0,0,-.28,7,7,.25,'!#060e1d');box(end,0,0,-.11,.8,.01,.01,'!#060e1d')
const title=plane(end,0,0,0,2,2,art(1000,1000,c=>{
 c.fillStyle='#060e1d';c.fillRect(0,0,1000,1000);c.textAlign='center'
 c.fillStyle='#ffd795';c.beginPath();c.arc(500,312,69,0,7);c.fill();c.fillStyle='#060e1d';c.beginPath();c.arc(530,288,64,0,7);c.fill()
 c.font='bold 93px Georgia';c.fillStyle='#ffe5b6';c.fillText('PROJECT LUNA',500,530)
 c.font='44px Arial';c.fillStyle='#9eddd3';c.fillText('D A Y    0 1',500,628)
}))
import {cuts} from './direct.mjs'
const {sin,cos,PI}=Math,E=(t,a,b)=>T.MathUtils.smootherstep(t,a,b)
const walk=planWalk(actors[0].actor,{distance:.43,frames:31,zStart:-.43})
const chair=planWalk(actors[0].actor,{distance:.73,frames:48,zStart:-.84})
const nightLamp=lamp(home,-.67,1.43,.93,0xffaf63,1.3,2.9)
const residents=[]
for(let i=0;i<5;i++){
 const q=group(dome);q.scale.setScalar(.15);ball(q,0,1.22,0,.26,.27,.26,ivory);cyl(q,0,.78,0,.2,.55,i%2?gold:mint)
 for(const a of [-1,1])cyl(q,a*.1,.34,0,.078,.49,dark)
 residents.push(q)}
const sketchRocket=plane(desk,.24,.772,.714,.41,.305,maps[5]);sketchRocket.rotation.x=-PI/2;sketchRocket.rotation.z=PI
const skin='#e7a078'
const grip=group(loose)
ball(grip,0,.186,-.046,.078,.034,.062,'#e7a078')
box(grip,.006,.238,-.047,.079,.093,.078,'#e7a078',.035)
box(grip,.024,.626,-.045,.135,.74,.124,'#378c88',.054)
box(grip,.014,.282,-.046,.119,.051,.111,'#58a9a2',.021)
for(let i=0;i<4;i++)finger(grip,[[-.029,.202,-.079+i*.025],[-.073,.172,-.079+i*.025],[-.079,.12,-.079+i*.025]],.011)
finger(grip,[[.038,.184,-.033],[.077,.155,-.048],[.079,.112,-.058]],.015)
const drape=group(garage)
for(let i=0;i<50;i++)ball(drape,rand()*3-1.5,rand()*2.4,rand()*2-1,.003,.003,.003,glow)
// Close-up doubles for fixed-finger rig. Local origin is the contact, +Z points away from the writer.

function finger(parent,pts,r){
 const curve=new T.CatmullRomCurve3(pts.map(a=>new V(...a)))
 const mat=ball(parent,...pts.at(-1),r,r,r,skin).material
 const m=new T.Mesh(new T.TubeGeometry(curve,18,r,10,false),mat)
 parent.add(m);m.castShadow=true
}
function insert(pinched){
 const q=group(desk)
 ball(q,-.071,.054,-.084,.051,.034,.063,skin)
 const sleeve=group(q,-.082,.054,-.112);sleeve.rotation.y=.32
 ball(sleeve,0,0,-.024,.039,.03,.055,skin)
 box(sleeve,0,.002,-.31,.113,.105,.51,'#378c88',.044)
 box(sleeve,0,0,-.067,.10,.089,.038,'#58a9a2',.016)
 for(let i=0;i<3;i++){
 const x=-.064-i*.018
 finger(q,[[x,.057,-.068],[x,.049,-.026-i*.012],[x+.014,.02,-.012-i*.012],[x+.028,.014,-.033-i*.012]],.0105-i*.0007)
 }
 finger(q,[[-.05,.061,-.067],[-.033,.08,-.018],[-.013,.068,.008],[-.009,pinched?.042:.013,.001]],.011)
 finger(q,[[-.05,.046,-.095],[-.02,.034,-.061],[.003,.03,-.032],[.009,.036,-.011]],.013)
 return q
}
const writer=insert(true),reader=insert(false)
const nib=group(writer);nib.rotation.x=-.42;nib.rotation.z=.04
cyl(nib,0,.009,0,.002,.018,dark)
cyl(nib,0,.021,0,.005,.013,oak)
cyl(nib,0,.112,0,.007,.174,gold)
cyl(nib,0,.20,0,.007,.016,'#ad4833')
const leaf=group(desk,.23,.769,.717)
box(leaf,-.105,0,0,.21,.002,.313,ivory)
for(let i=0;i<7;i++)box(leaf,-.112,-.0013,.11-i*.023,.129+.022*cos(i),.0005,.003,'#566881')
const lesson=plane(desk,.336,.7682,.717,.208,.306,maps[3]);lesson.rotation.x=-PI/2;lesson.rotation.z=PI
for(let i=0;i<10;i++)box(leaf,-.112,.0013,.11-i*.021,.129+.022*cos(i),.0005,.002,'#566881')
const seam=box(desk,.23,.769,.717,.003,.002,.31,wood)
const marks=[]
for(let i=0;i<2;i++)marks.push(box(desk,0,.7674,0,.001,.0006,.002,'#253d51'))
const billHand=group(desk)
for(let i=0;i<3;i++)ball(billHand,-.068,.01-i*.03,-.012,.018,.014,.018,skin)
ball(billHand,.068,-.074,-.01,.019,.044,.021,skin)
ball(billHand,.005,-.126,.034,.082,.08,.042,skin)
box(billHand,-.025,-.29,.053,.119,.283,.106,mint,.036)

const backlight=lamp(desk,.6,1.07,.8,0x82caff,.44,1.4)
function stage(f){
 const t=f/30,ci=cuts.findLastIndex(([s])=>s<=t),[start,id]=cuts[ci],u=(t-start)/(cuts[ci+1][0]-start),e=E(u,0,1),since=t-start
 const is=(...ids)=>ids.includes(id)
 let set=is('window','moon','sigh','idea','cup','walk')?home:is('jam','driver')?road:id==='office'?office:is('landing','village')?moon:is('bed','kitchen','earth')?hab:id==='title'?end:t>=69.71?garage:desk
 sets.forEach(o=>o.visible=o===set)
 for(const planet of [luna,globe,earthView,yardMoon])planet.userData.update(t)
 const day=set===road||set===office,space=set===moon||set===hab
 const hero=actors[+day],{actor,drive,raise}=hero
 lounge.visible=id==='window'&&t>20
 habitatSeat.visible=id==='earth'
 cabin.visible=id==='driver';traffic.position.z=id==='driver'?-3:0
 const show=!is('rescue','study','sketch','tidy','jam','moon','landing','village','title','rent','rent2','bills','flights','compare','rack','open')
 for(const a of actors)a.actor.root.visible=a===hero&&show
 scene.background=new T.Color(set===end?'#060e1d':day?'#e3cba0':'#101c3c')
 rig.key.color.set(day?'#ffe0bb':space?'#fff4d8':'#ffd5a5');rig.key.intensity=day?2.6:space?2.15:1.76
 rig.key.position.set(-3.4,4.2,3.3);rig.fill.color.set(day?'#cadcff':'#a1baf8');rig.fill.intensity=day?.94:.76
 rig.fill.groundColor.set('#ba8e89');rig.rim.color.set('#87cafa');rig.rim.intensity=day?.98:1.66
 rig.bounce.intensity=day?.26:.39
 const issues=[]
 const root=actor.root
 const deskSit=set===desk||set===office,driver=set===road
 let seat=deskSit||driver||id==='earth'?1:0
 let x=0,z=0,turn=0
 let yaw=.06*sin(t*1.2),pitch=.04,roll=.018*cos(2*t),smile=.07,tilt=.035,blink=0
 for(const k of [2.4,4.7,5,8.22,9.57,10.52,11.25,12.63,14.06,16.8,17.73,23.34,24.36,28.36,31.19,36.52,37.17,43.68,45.62,47.76,55.72,61.76,62.67,63.43,65.26,68.52,72.81,74.61,79.85,81.77])blink=Math.max(blink,1-Math.abs(t-k)*9)
 const arms={L:{raise,bend:.21},R:{raise,bend:.19}}
 const hold=(s,h)=>Object.assign(arms[s],{swing:.68*h,bend:.26+1.09*h,turn:.23*h,fold:-.21*h})
 let cameraPos,target,focus
 function view(a,b,fov=34,cinf=1.7){cameraPos=a;target=b;camera.fov=fov;look.cinf=cinf}
 writer.visible=id==='sketch'
 reader.visible=is('study','tidy')
 lesson.visible=leaf.visible=seam.visible=id==='study'
 billHand.visible=id==='bills'
 for(const m of marks)m.visible=writer.visible
 cup.visible=false
 if(set===home){
 x=-.14;turn=.19; yaw=.65;pitch=-.19;tilt=.068-.076*E(t,1.4,2.5)
 const sip=.94+.075*sin(t*1.63)
 hold('R',sip)
 if(id==='window'){
 view([.29-u*.17,1.51,3.66-u*.34],[.025,1.30,-.14],34)
 if(t>20){seat=1;x=-.023;z=.20;view([.43-e*.33,1.21,3.22],[.15,1.37,-.18],37);smile=.18;pitch=-.08-.13*e;tilt=.08-.064*e}
 }else if(id==='sigh'){
 view([1.17,1.6-.17*u,1.26-u*.16],[-.18,1.34,0],34,3)
 smile=0;pitch=-.1+.41*E(u,.06,.46);tilt=.14*e;blink=Math.max(blink,E(u,.02,.13)-E(u,.36,.50));yaw=.36-.55*e
 }else if(id==='moon'){
 view([.3,1.72,.34],[.28,2.57,-3.55],31-7*e,0)
 }else if(id==='idea'){
 turn=.15;yaw=.6-.5*e;pitch=-.22+.22*e;roll=-.15*sin(PI*u);smile=.14+.85*e
 view([.93-u*.43,1.53,1.24],[-.18,1.42,.04],33-4*e,3)
 }else if(id==='cup'){
 turn=-.32;yaw=-.38;pitch=.28;hold('L',.93-.62*e);hold('R',0)
 view([-1.12,1.27,1.67],[-.43,1.02,.26],34)
 }else{x=-.15;turn=.44;pitch=.05;yaw=.22;view([1.7,1.21,2.43],[0,1,-.18],37)}
 if(!is('moon','walk'))cup.visible=true
 }
 if(driver){
 z=2.49;pitch=.05+.26*e;yaw=.46*e
 hold('L',.67);hold('R',.66)
 view(id==='jam'?[.51-.36*u,3.49-.6*u,1.38-.31*u]:[-.29,1.117,4.15],id==='jam'?[0,.31,-1.55]:[-.151,.992,2.51],id==='jam'?48:47)
 }
 if(deskSit){
 z=.228;
 const d=tables[+(set===desk)]
 const {laptop,lid,screen,pile,diary,page,pencil}=d
 pitch=.26;tilt=.1;hold('L',.42);hold('R',.42)
 arms.L.swing+=.04*sin(t*17);arms.R.swing+=.05*cos(t*21)
 laptop.position.x=is('paid','broke')?-.47:t>56?-.28:-.18
 lid.rotation.x=.115+1.44*(id==='close'?E(u,.23,.7):0)
 screen.material=maps[id==='rent'?0:id==='rent2'?1:id==='flights'?2:t>56?3:6]
 diary.visible=t>56&&id!=='tidy';pile.visible=t<56||id==='tidy';sketchRocket.visible=is('sketch','compare','puzzled')&&t>59
 sketchRocket.visible=false
 page.material=id==='study'?maps[5]:maps[4]
 pencil.visible=false
 pile.position.set(.54,.722,.71)
 pile.scale.y=set===office?.46:.20
 laptop.visible=!is("study","sketch","tidy");cell.q.visible=is('paid','bills','broke')
 if(set===desk&&t<56)pile.position.z=1.02
 cell.q.position.set(.36,.752,.541);cell.q.rotation.set(-PI/2,0,PI);cell.show(t<15.96?0:t<16.36?1:t<16.83?2:3)
 if(is('office','late')){
 view([.99-.25*u,1.28,2.2],[.1,.965,.36],35)
 if(id==='office'){
 const add=E(u,.21,.62)
 pile.position.x+=1.22*(1-add);pile.position.y+=.16*(1-add)
 coworker.position.copy(pile.position);coworker.position.x+=.16+.97*E(u,.64,.99);coworker.position.y+=.21
 yaw=.51*add;smile=.57*(E(u,0,.32)-E(u,.6,.8));pitch=.1+.29*E(u,.57,.95)
 }else{pitch=.31;roll=-.15;blink=Math.max(blink,E(u,.35,.55)-E(u,.64,.84))}
 }else if(id==='paid'||id==='broke'){
 hold('R',.52+.32*E(u,.07,.65));yaw=.32;pitch=.26
 smile=id==='paid'?.9*e:.86*(1-E(u,0,.48))
 if(id==='broke'){tilt=.14-.28*e;roll=.14*e}
 view([.41-.12*u,1.23,1.97],[.126,.99,.18],36)
 }else if(id==='bills'){
 cell.q.position.set(.44+.005*sin(t*4),1.12,.67);billHand.position.copy(cell.q.position);cell.q.rotation.set(0,PI,0)
 view([.44,1.12,.25],[.44,1.12,.67],40-4*u,1)
 }else if(is('rent','rent2','flights','compare')){
 const cx=id==='compare'?-.28:-.18
 view([cx+.06-.12*u,1.18,-.14],[cx,.946,.80],63-4*u,1)
 if(id==='flights'){cell.q.position.set(.175,.836,.692);cell.q.rotation.set(-.05,PI,0)}
 }else if(is('frown','close','puzzled')){
 pitch=.19+.14*e;roll=-.18*e;smile=id==='frown'?.41*(1-e):0
 view([.6-.20*u,1.3,1.86],[.067,1.1,.05],34)
 if(id==='puzzled'||id==='close'){Object.assign(arms.R,{swing:1.05,bend:1.86,raise:raise+.19,fold:-.31,turn:.4});blink=Math.max(blink,E(u,.4,.52)-E(u,.6,.87))}
 }else if(is('sketch','study')){
 camera.up.set(0,0,1)
 view([.23,1.72-.06*e,.61],[.23,.767,.717],49,1)
 if(id==='sketch'){
 const a=E(u,.02,.45),b=E(u,.55,.98),lift=sin(PI*E(u,.45,.55))
 const line=E(u,.45,.55)
 writer.position.set(.175+.155*(a-line+b),.7678+.022*lift,.604-.021*line)
 marks.forEach((m,i)=>{const w=.155*(i?b:a);m.scale.x=Math.max(.01,w*1000);m.position.x=.175+w/2;m.position.z=.604-.021*i})
 if(lift<.001&&Math.abs(writer.position.y-(diary.position.y+page.position.y))>.002)issues.push('nib gap')
 }else{
 const flip=E(u,.13,.85)
 leaf.rotation.z=-PI*flip
 const edge=leaf.localToWorld(new V(-.205,0,-.143))
 reader.position.copy(edge);reader.position.y+=.058*(1-E(u,0,.13)+E(u,.85,1))
 if(u>=.13&&u<=.85&&reader.position.distanceTo(edge)>.002)issues.push('leaf gap')
 }
 }else{
 const push=E(u,.14,.85)
 pile.position.set(.31+.37*push,.722,.636)
 reader.position.set(pile.position.x-.209,.798,.601-.13*E(u,.85,1))
 view([.425,1.96-.1*u,.53],[.425,.72,.648],55,1)
 }
 }

 if(set===moon){
 const expand=id==='landing'?0:e
 view([2.63+expand*2,1.66+expand*6.55,5.45+expand*6.88-(id==='landing'?u*1.2:0)],[0,1.11-.79*expand,0],44,0)
 village.forEach((q,i)=>q.scale.setScalar(.0001+E(t,49+i*.72,50.3+i*.72)))
 residents.forEach((q,i)=>{q.position.set(.59*sin(t*.65+i*1.3),.18+.013*sin(t*10+i),.59*cos(t*.65+i*1.3));q.children[2].rotation.x=.42*sin(t*8+i);q.children[3].rotation.x=-.42*sin(t*8+i)})
 }
 if(set===hab){
 x=.16;smile=.75;turn=id==='bed'?-.13:.49
 if(id==='bed')view([.82-.66*u,1.34,4.2],[-.14,1.19,-.23],40)
 if(id==='kitchen'){yaw=.58;pitch=.26;hold('R',.69);cup.visible=true;view([1.31,1.29,2.26],[.49,1.1,-.12],42)}
 if(id==='earth'){cup.visible=true;hold('R',.78);arms.R.fold=-.81;yaw=.65;pitch=-.25;view([.07+u*.26,1.32,2.73],[.32,1.29,-.18],43)}
 }
 grip.visible=id==='rescue'
 if(set===garage){
 door.position.y=2.09*E(t,69.9,72.17)+.64*E(t,82.34,83.65)
 drape.rotation.y=t*.065
 x=-.42;turn=.43;smile=.85
 const slide=E(t,76.12,78.83),fall=Math.min(1,Math.max(0,(t-78.83)/.34)),bounce=E(t,79.17,79.34)-E(t,79.34,79.57)
 loose.position.set(.96+.21*slide+.085*fall,.433-.044*slide-.389*fall*fall+.038*bounce,.2+.08*slide+.27*fall)
 loose.rotation.z=-.183-.40*fall+.583*E(t,79.12,79.26)
 loose.rotation.y=.3*fall
 if(id==='open'){view([.16-.16*u,1.16,.95-.27*u],[0,.94+.18*e,-2.55],49)}
 if(id==='clutter'){view([.63-u,1.74,4.65],[0,1,-.12],43);yaw=.58-u*.8}
 if(id==='proud'){
 view([.29-u*.44,1.03,2.65],[-.4,1.26,.07],35);pitch=-.15;roll=.042
 for(const a of Object.values(arms))Object.assign(a,{raise:raise+.52,bend:.6,fold:-1.08,turn:.69})
 }
 if(id==='rack')view([1.28-.25*e,.78-.36*e,2.51],[.70+.49*e,.39-.16*e,.29],37)
 if(id==='oops'){smile=.07;yaw=.23+.64*e;pitch=.14+.29*e;view([.63,1.53,1.64],[-.4,1.42,0],33)}
 if(id==='rescue'){
 grip.position.y=.156*(1-E(u,0,.29)+E(u,.88,1))
 grip.rotation.z=-.19*(1-E(u,0,.29)+E(u,.88,1))
 grip.children[1].rotation.z=-.23
 grip.children[2].rotation.z=-.38;grip.children[2].position.x=.156
 grip.children[3].rotation.z=-.38;grip.children[3].position.x=.028
 const up=E(u,.34,.84)
 loose.position.set(1.255-.295*E(u,.34,.8),.64*E(u,.34,.70)-.207*E(u,.77,.875),.55+.081*sin(PI*up)-.34*E(u,.64,.84))
 loose.rotation.y=.3*(1-up)
 loose.rotation.z=-.184*up
 view([1.51,.52+.57*up,1.63-.22*up],[1.239-.29*up,.179+.41*up,.51-.29*up],35)
 }
 if(id==='sky'){
 loose.position.set(.96,.433,.21);loose.rotation.z=-.184
 x=-.48;z=-1.37;turn=2.75;pitch=-.27;arms.R.swing=1.32;arms.R.bend=.42
 view([-.35,1.44,.95+u*.85],[0,1.75+.21*e,-2.45],43,0)
 }
 }
 if(id==='title'){view([0,0,4.13-.38*u],[0,0,0],49,0);title.material.opacity=E(u,0,.045)*(1-E(u,.93,1))}
 root.position.set(x,0,z);root.rotation.y=turn
 const emotion=is('sigh','late','driver')?'tired':is('oops','broke')&&u<.43?'surprised':is('broke','frown','close','oops')?'sad':is('office','puzzled','cup')?'focused':is('window','idea','clutter','earth')?'curious':'neutral'
 if(is('clutter','earth'))smile=.18+.23*e
 if(id==='window'&&t<20)smile=0
 if(id==='paid'||id==='broke')Object.assign(arms.R,{gesture:'phone',turn:.79,wave:-.24})
 if(id==='driver')for(const a of Object.values(arms))Object.assign(a,{gesture:'wheel',fingers:[.9,.97,.99,.98,.96],wave:-.14})
 if(cup.visible)Object.assign(arms[id==='cup'?'L':'R'],{gesture:'cup',weight:id==='cup'?1-E(u,.78,.94):1})
 const pose={emotion,arms,blink,smile,yaw,pitch,roll,tilt:tilt+.009*sin(t*2.7),shift:.006*sin(t*2.8),drop:.022+.313*seat,travel:-.246*seat,feet:{L:{z:.152*seat},R:{z:.175*seat}}}
 if(id==='walk'||id==='bed')Object.assign(pose,naturalWalkPose({...id==='walk'?walk:chair,f:since*30,smile,lookYaw:.15}))
 if(is('office','late','frown'))for(const a of Object.values(arms)){a.turn=-1.22;a.wave=-.23;a.gesture="type";a.phase=t*16}
 issues.push(...drive(pose))
 scene.updateMatrixWorld(true)
 const handTo=(s,point,pole)=>{
  const errs=reachWrist(actor,s,point,pole)
  if(errs.length)issues.push(...errs)
 }
 if(id==='driver')for(const s of [-1,1])handTo(s>0?'R':'L',new V(.244*s,.836,2.609),new V(.41*s,.57,2.36))
 const support=deskSit?tables[+(set===desk)].chairSeat:driver?driverSeat:set===hab?habitatSeat:lounge
 if(show&&seat===1){
 const h=support.worldToLocal(actor.bones.hips.getWorldPosition(new V()))
 if(!support.visible||Math.abs(h.x)>.045||Math.abs(h.z+.246)>.055||Math.abs(h.y-.412)>.055)issues.push('seat '+id+' '+h.toArray().map(v=>v.toFixed(2)))
 }
 if(is('walk','bed')&&support.visible)issues.push('walk route blocked')
 if(is('paid','broke')){
  const pick=id==='paid'?E(u,.08,.55):1-E(u,.26,.71)
  handTo('R',new V(.301,.8+.101*pick,.295-.077*pick),new V(.66,.68,.08))
 }
 if(id==='puzzled'||id==='close'){
  const aim=actor.bones.head.localToWorld(new V(.285,.12+.022*sin(t*16),.035))
  handTo('R',aim,new V(.68,1.04,.2))
 }
 if(id==='proud')for(const s of [-1,1]){
   handTo(s===1?'R':'L',root.localToWorld(new V(s*.22,.878,.054)),root.localToWorld(new V(s*.55,1,-.16)))
 }
 if(id==='rescue'&&u>=.34&&u<=.84&&grip.position.y>.001)issues.push('shoe grip')
 if(is('office','late','frown')){
 for(const s of [-1,1])handTo(s>0?'R':'L',new V(.127*s-.055,.796+.005*sin(t*16+s),.414),new V(.29*s,.816,.09))
 }
 const palm=side=>actor.bones['hand'+side].localToWorld(new V(side==='R'?.017:-.017,-.04,.036))
 if(id==='cup'){
 const lower=E(u,.06,.81)
 handTo('L',new V(-.454+.065*E(u,.81,1),.84+.133*(1-lower),.335-.127*(1-lower)),new V(-.56,.762,.083))
 }
 if(cup.visible){
 const p=palm(id==='cup'?'L':'R')
 cup.position.copy(p).add(new V(id==='cup'?-.094:.089,-.046,.033))
 cup.position.y=p.y-.065;cup.position.z=p.z
 cup.rotation.y=id==='cup'?0:PI
 if(id==='cup'){cup.position.set(-.55,.751+.133*(1-E(u,.06,.81)),.385-.127*(1-E(u,.06,.81)))}
 steam.forEach((v,i)=>{const h=(t*.84+i*.25)%1;v.position.set(.032*sin(t*3+i),.15+h*.18,0);v.material.opacity=.19*sin(h*PI)})
 }
 if(is('paid','broke')){
 const pick=id==='paid'?E(u,.08,.55):1-E(u,.26,.71)
 cell.q.position.copy(palm('R')).add(new V(-.024,.045,.012));cell.q.rotation.set(-.23+.17*pick,PI,0)
 }
 shadows()
 camera.position.set(...cameraPos);camera.up.set(0,1,0);if(is('sketch','study','tidy'))camera.up.set(0,0,1);camera.lookAt(...target);camera.updateProjectionMatrix();camera.updateMatrixWorld()
 look.focus=camera.position.distanceTo(new V(...target))
 look.halation=space?.22:.135
 if(show){
 issues.push(...inspectBlocking({humans:[hero]}),...inspectHands(actor),...inspectNeckline(actor))
 const pt=actor.bones.head.localToWorld(new V(0,.18,.15)).project(camera)
 if(!is('rescue','sky','study','sketch')&&(Math.abs(pt.x)>.94||Math.abs(pt.y)>.94||Math.abs(pt.z)>1))issues.push('face '+id+' '+pt.x.toFixed(2)+' '+pt.y.toFixed(2))
 }
 return issues
}
window.inspectFrame=stage
window.renderFrame=f=>{stage(f);post.render(scene,camera,look)}
window.ready=true

