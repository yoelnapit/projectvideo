import {group,box,cyl,plane,art,ring,ball,plant,shoe,wood,oak,dark,gold,mint,glow,ivory,rand} from './sets.mjs'
import * as T from './lib/three.module.js'
export function graphic(type,k=0){
 return art(640,480,(c,w,h)=>{
 const ink='#1c3954',teal='#207670',red='#b04437'
 const rect=(x,y,a,b,color)=>{c.fillStyle=color;c.fillRect(x,y,a,b)}
 const txt=(s,x,y,size,color=ink)=>{c.fillStyle=color;c.font='bold '+size+'px Arial';c.fillText(s,x,y)}
 const path=(pts,color=ink,width=6)=>{c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);c.lineWidth=width;c.strokeStyle=color;c.lineJoin='round';c.stroke()}
 const dot=(x,y,r,color)=>{c.beginPath();c.arc(x,y,r,0,7);c.fillStyle=color;c.fill()}
 rect(0,0,w,h,'#fff0ce')
 if(type==='book'||type==='rocket'){
 for(let j=30;j<h;j+=27)rect(0,j,w,1,'#dfc7a3')
 rect(54,0,2,h,'#d48d79')
 txt('01    /    L U N A',80,64,32)
 if(type==='book'){
 path([[102,360],[102,216],[156,143],[389,143],[446,215],[446,360],[102,360]],teal,9)
 rect(151,222,133,76,'#559ca6');rect(328,211,68,145,ink)
 for(const x of [120,457,517])path([[x,377],[x+69,377]])
 dot(513,127,51,'#5489b6');dot(492,111,22,'#8ab582')
 }else{
 c.translate(285,248);c.rotate(-.26)
 path([[-65,90],[-48,-99],[22,-172],[75,-74],[56,108],[-65,90]],ink,9)
 path([[-59,9],[-123,144],[-63,109],[71,122],[137,155],[67,1]],red)
 dot(5,-23,34,teal);dot(6,-20,22,'#fff0ce')
 path([[-41,120],[-31,166],[7,130],[29,183],[39,127]],red)
 txt('?',152,20,89,red)
 }
 }else if(type==='space'){
 rect(0,0,w,h,ink)
 for(let i=0;i<95;i++)dot(rand()*640,rand()*480,rand()*3,'#fff')
 dot(143,295,92,'#64bad8');dot(487,111,61,'#ffe0a2')
 c.strokeStyle='#ffd085';c.lineWidth=4;c.beginPath();c.moveTo(140,205);c.bezierCurveTo(230,-10,606,300,490,120);c.stroke()
 txt('01 / LUNA',28,60,32,'#fff')
 }else if(type==='rent'){
 rect(0,0,640,294,k?'#ffd287':'#86c4ce')
 for(let i=0;i<5;i++){let x=i*136-10,y=94+(i*79+k*41)%80
 rect(x,y,124,294-y,['#eed8b4','#7c97a4','#ac6149'][i%3]);rect(x,y-10,124,16,ink)
 for(let j=0;j<3;j++)for(let l=0;l<2;l++)rect(x+14+l*55,y+20+j*36,33,22,ink)}
 txt('⌂    '+(k?'02':'01')+'    /    30 d',32,350,36,teal)
 txt(k?'Rp 5.600.000':'Rp 3.750.000',36,437,67,red)
 }else if(type==='ticket'){
 rect(0,0,w,127,ink);txt('✈    08:45    —    17:10',32,86,49,'#ffffff')
 for(let j=0;j<3;j++){rect(26,170+100*j,60,60,teal);txt('0'+(j+1),34,214+100*j,36,'#fff');txt(['Rp 12.500.000','Rp 14.720.000','Rp 18.650.000'][j],123,217+100*j,53,red)}
 }else{
 rect(0,0,640,66,teal)
 for(let i=0;i<8;i++){rect(45,113+i*42,21,21,teal);rect(105,117+i*42,220+rand()*243,10,'#8a9ba0')}
 }
 })
}
export function phone(parent){
 const q=group(parent);box(q,0,0,0,.143,.258,.024,dark,.012)
 const maps=[0,1,2,3].map(k=>art(450,840,c=>{
 const fill=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
 const text=(s,x,y,sz,col)=>{c.font='bold '+sz+'px Arial';c.fillStyle=col;c.fillText(s,x,y)}
 fill(0,0,450,840,'#fdf1dc')
 fill(0,0,450,282,'#123747');text('20:43',35,62,28,'#ffd392');text('Rp',35,128,36,'#a4e8d2')
 text(['7.500.000','4.300.000','1.150.000','75.000'][k],29,219,77,k===3?'#ff9570':'#fff')
 for(let i=0;i<=k;i++){
 const y=320+i*118;fill(18,y,414,97,i?'#ffe2ce':'#bee8cb')
 text(['+ 7.500.000','− 3.200.000','− 3.150.000','− 1.075.000'][i],37,y+64,56,i?'#ae3d2e':'#146948')
 }
 }))
 const screen=plane(q,0,0,.0122,.132,.24,maps[0])
 return {q,show:i=>screen.material=maps[i]}
}
export function habitat(p,x,z){
 const q=group(p,x,0,z)
 cyl(q,0,.14,0,1.04,.28,'#657489');cyl(q,0,.63,0,.98,.88,'#d0c7b6')
 ball(q,0,1.02,0,1.02,.46,1.02,'#ebdcc4')
 for(const y of [.27,1.02])ring(q,0,y,0,.99,.056,'#527b8b').rotation.x=Math.PI/2
 for(let i=-2;i<=2;i++){const b=group(q);b.rotation.y=i*.71
 box(b,0,.64,.95,.43,.48,.12,dark,.056);box(b,0,.64,1.02,.346,.365,.03,glow,.03)
 box(b,0,.64,1.044,.023,.37,.016,wood)}
 cyl(q,.51,1.62,.09,.019,.7,dark);ball(q,.51,1.99,.09,.053,.053,.053,'!#ff634b')
 return q
}
export function garageProps(p){
 for(let i=0;i<16;i++){
 const x=(i%2?1:-1)*(1.4+rand()*.66),y=.25+Math.floor(i/6)*.51,z=-1.5+.63*(Math.floor(i/2)%3)
 box(p,x,y,z,.61,.49,.53,i%3?'#a36743':'#c38c5a',.012);box(p,x,y,z+.27,.095,.49,.008,'#efcc82')
 }
 for(let i=0;i<5;i++)box(p,-1.4+.11*i,.91,-1.85,.14,1.84,.1,i%2?oak:wood).rotation.z=.14
 for(let j=0;j<3;j++)ring(p,1.97,.20+j*.17,-.32,.30,.084,dark).rotation.x=Math.PI/2
 const rack=group(p,.59,0,.20)
 for(const s of [-1,1])box(rack,s*.495,.335,0,.046,.67,.35,wood,.01)
 for(const y of [.17,.48]){
 box(rack,0,y,0,1.12,.042,.39,oak,.009).rotation.z=-.183
 for(let i=0;i<4;i++){
 const x=-.37+i*.183
 const q=shoe(rack,x,y+.021-.185*x,0,y<.3?dark:i<2?'#33656c':'#98483a');q.rotation.z=-.183
 }}
 const loose=shoe(p,0,0,0,'#cc4933')
 return {rack,loose}
}
