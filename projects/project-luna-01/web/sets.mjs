import * as T from './lib/three.module.js'
import {RoundedBoxGeometry} from './lib/RoundedBoxGeometry.js'
export const V=T.Vector3
export function group(parent,x=0,y=0,z=0){const o=new T.Group;parent.add(o);o.position.set(x,y,z);return o}
const geo=new Map,materials=new Map
function mesh(p,key,create,c,x,y,z){
 if(!geo.has(key))geo.set(key,create())
 if(typeof c==='string'&&!materials.has(c))materials.set(c,c.startsWith('!')?new T.MeshBasicMaterial({color:c.slice(1)}):new T.MeshStandardMaterial({color:c,roughness:.83}))
 const o=new T.Mesh(geo.get(key),materials.get(c)||c)
 o.position.set(x,y,z);p.add(o);o.receiveShadow=true;o.castShadow=!o.material.isMeshBasicMaterial;return o
}
export function box(p,x,y,z,w,h,d,c,r=0){
 return mesh(p,[w,h,d,r].join(),()=>r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),c,x,y,z)
}
export function ball(p,x,y,z,w,h,d,c){
 const o=mesh(p,'ball',()=>new T.SphereGeometry(1,32,18),c,x,y,z);o.scale.set(w,h,d);return o
}
export function cyl(p,x,y,z,r,h,c){return mesh(p,'c'+r+','+h,()=>new T.CylinderGeometry(r,r,h,32),c,x,y,z)}
export function ring(p,x,y,z,r,w,c){return mesh(p,'o'+r+','+w,()=>new T.TorusGeometry(r,w,8,48),c,x,y,z)}
export function art(w,h,draw){
 const el=document.createElement('canvas');el.width=w;el.height=h
 const ctx=el.getContext('2d');draw(ctx,w,h)
 const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return new T.MeshBasicMaterial({map,transparent:true,side:T.DoubleSide})
}
export function plane(p,x,y,z,w,h,mat){const q=mesh(p,'p'+w+','+h,()=>new T.PlaneGeometry(w,h),mat,x,y,z);q.userData.ndSkip=true;return q}
let seed=759
export function rand(){return (seed=seed*16807%2147483647)/2147483647}
export const wood='#935638',oak='#d4985e',dark='#302b39',gold='#e59c49',ivory='#ffebbf',mint='#4e9b93',glow='!#ffda84'
export function lamp(p,x,y,z,color,power=1,range=3){
 const l=new T.PointLight(color,power,range,1.7);l.position.set(x,y,z);p.add(l);return l
}
import {celestialBody,cloudWash} from './celestial.js'
import {paintedVista} from './ghibli-env.js'
export function sky(p,day=false,space=false){
 const mat=art(1200,900,(c,w,h)=>{
 const grad=c.createLinearGradient(0,0,0,h)
 ;(day?['#73bbdb','#f6dbab','#f8ad84']:space?['#030823','#0b1844','#384579']:['#090d30','#303d78','#e58e88']).forEach((v,i)=>grad.addColorStop(i/2,v))
 c.fillStyle=grad;c.fillRect(0,0,w,h)
 for(let i=0;i<1800;i++){c.globalAlpha=rand()*.85;c.fillStyle='#fffcec';c.beginPath();c.arc(rand()*w,rand()*h,rand()*1.4,0,7);c.fill()}
 if(!space)cloudWash(c,w,h,day)
 })
 plane(p,0,3,-12,42,19,mat)
}
export function planet(p,x,y,z,r,earth=false){
 return celestialBody(p,{position:[x,y,z],earth,radius:r})
}
export function city(p,day=false){
 sky(p,day)
 const hills=paintedVista({mood:day?'day':'night',width:22,height:3.78})
 hills.position.set(0,-.82,-10.8);p.add(hills)
 const roofs=paintedVista({mood:day?'day':'night',width:22,height:3.1,city:true})
 roofs.position.set(0,-.98,-9.16);p.add(roofs)
 for(let i=-13;i<=13;i++){
 const h=1+rand()*1.54,x=i*.85,z=-6-rand()*2
 box(p,x,h/2-.85,z,.8,h,1,day?'#9f99a1':'#182747')
 const roof=h-.85
 box(p,x,roof,z,.84,.046,1.02,day?'#596777':'#202943')
 if(i%3===0){
  box(p,x-.14,roof+.104,z,.27,.2,.34,day?'#8b7882':'#233150')
  cyl(p,x+.16,roof+.21,z,.009,.42,dark)
  for(let n=0;n<3;n++)box(p,x+.16,roof+.33+n*.034,z,.18,.008,.01,dark)
 }else{
  for(const s of [-1,1])box(p,x+s*.198,roof+.093,z,.478,.049,1.02,day?'#a35643':'#252542').rotation.z=-s*.4
 }
 for(let j=0;j<5;j++)for(let k=-1;k<2;k++)if(rand()<.65)box(p,x+.21*k,h-.99-j*.32,z+.51,.108,.16,.02,day?'#56748d':rand()>.52?'!#ffc07a':'!#698acd')
 }
}
export function plant(p,x,y,z,s=1){
 const q=group(p,x,y,z);q.scale.setScalar(s)
 cyl(q,0,.083,0,.10,.166,'#d26e42');cyl(q,0,.16,0,.113,.044,oak)
 for(let i=0;i<11;i++){const a=i*2.4,b=group(q);b.rotation.y=a;const leaf=ball(b,.07,.26+rand()*.11,0,.045,.145,.022,['#34896c','#86bc70','#507957'][i%3]);leaf.rotation.z=-.4-rand()*.8}
}
export function books(p,x,y,z,n=4){
 for(let i=0;i<n;i++){const q=group(p,x,y+i*.054,z);q.rotation.y=(rand()-.5)*.35
 box(q,0,.024,0,.3,.051,.215,[mint,'#b6553c',gold,'#2c5367'][i%4],.007)
 box(q,0,.025,.014,.29,.034,.196,ivory)}
}
export function room(q,day=false){
 city(q,day)
 for(let i=-11;i<=11;i++)box(q,i*.31,-.04,0,.307,.08,7,i%2?wood:'#874e39')
 for(const s of [-1,1]){
 box(q,s*2.47,1.6,-1.48,2.42,3.4,.16,day?'#97b4af':'#376072')
 box(q,s*1.27,1.61,-1.38,.105,3.1,.15,wood)
 for(let j=0;j<6;j++)cyl(q,s*(1.19+.09*j),1.65,-1.19+.045*(j%2),.084,3.24,j%2?'#aa5840':'#c0764d')
 }
 box(q,0,.34,-1.48,4,.68,.16,'#40526c')
 for(const y of [.71,2.84])box(q,0,y,-1.33,2.75,.088,.32,oak,.01)
 box(q,-.53,1.8,-1.39,.041,2.2,.1,wood)
 plant(q,-.93,.76,-1.19,1.6);books(q,.84,.76,-1.2)
 for(let i=0;i<16;i++)ball(q,-1.3+i*.169,2.53+.17*Math.cos(i*.4),-1.1,.026,.033,.026,glow)
}
export function table(p,x,y,z,w=2,d=.92){
 const q=group(p,x,y,z);box(q,0,-.05,0,w,.1,d,oak,.025)
 for(const a of [-1,1])for(const b of [-1,1])box(q,a*(w/2-.09),-y/2,b*(d/2-.08),.075,y,.075,wood)
 return q
}
export function mug(p){
 const q=group(p);cyl(q,0,.064,0,.068,.128,'#f6bd61');cyl(q,0,.128,0,.061,.003,'#492820')
 ring(q,.064,.065,0,.041,.012,'#f6bd61');ring(q,0,.127,0,.064,.005,ivory).rotation.x=1.571
 return q
}
export function lampstand(p,x,y,z){
 cyl(p,x,y+.02,z,.14,.04,dark);cyl(p,x,y+.26,z,.016,.49,gold)
 const shade=new T.Mesh(new T.CylinderGeometry(.112,.21,.19,24),new T.MeshBasicMaterial({color:'#ffb756'}));shade.position.set(x,y+.52,z);p.add(shade)
 ball(p,x,y+.44,z,.078,.07,.078,glow);lamp(p,x,y+.37,z,0xffad57,1.6,2.2)
}
export function shoe(p,x,y,z,color){
 const q=group(p,x,y,z)
 box(q,0,.026,0,.15,.047,.318,ivory,.021)
 box(q,0,.082,0,.14,.102,.308,color,.042)
 box(q,0,.129,-.063,.14,.102,.169,color,.028)
 for(let i=0;i<3;i++)box(q,0,.142-i*.007,i*.029,.101,.014,.014,ivory)
 return q
}
