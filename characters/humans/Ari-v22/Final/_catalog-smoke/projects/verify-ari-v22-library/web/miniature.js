import * as T from './lib/three.module.js';
import {volumeLimb} from './volume-rig.js';
export const vec=(...args)=>new T.Vector3(...args);
export function miniature(scene){
 const cache=new Map();
 const ink='#211c3c',ivory='#fff0c4';
 function material(color,lit=false){
  const key=color+':'+lit;
  if(!cache.has(key))cache.set(key,lit?new T.MeshBasicMaterial({color}):new T.MeshToonMaterial({color}));
  return cache.get(key);
 }
 function mesh(parent,geo,color,pos,lit=false){
  const m=new T.Mesh(geo,material(color,lit));
  m.position.set(...pos);m.castShadow=!lit;m.receiveShadow=!lit;parent.add(m);return m;
 }
 const sphere=new T.SphereGeometry(1,32,20),box=new T.BoxGeometry();
 function oval(parent,color,pos,size,lit=false){
  const m=mesh(parent,sphere,color,pos,lit);m.scale.set(...size);return m;
 }
 function block(parent,color,pos,size){
  const m=mesh(parent,box,color,pos);m.scale.set(...size);return m;
 }
 function group(parent,pos){
  const o=new T.Group();parent.add(o);o.position.set(...pos);return o;
 }
 function robot({x,color,side,ears='round'}){
  const base=group(scene,[x,0,0]);
  const body=group(base,[0,.8,0]),head=group(body,[0,.61,0]);
  const eyes=[],arms=[];
  oval(body,color,[0,0,0],[.32,.39,.28]);
  oval(body,ivory,[0,-.04,.19],[.2,.26,.11]);
  const badge=mesh(body,new T.OctahedronGeometry(.08),color,[0,-.04,.312]);
  badge.scale.set(.76,1,.28);
  for(let j=-1;j<=1;j++)block(body,ink,[j*.036,-.148,.284],[.017,.032,.015]);
  oval(body,ink,[0,.31,0],[.29,.09,.28]);
  oval(head,color,[0,.065,0],[.435,.39,.38]);
  oval(head,ink,[0,.045,.19],[.39,.304,.237]);
  const antenna=group(head,[0,.38,0]);
  block(antenna,ink,[0,.11,0],[.032,.24,.032]);
  oval(antenna,'#ffbe48',[0,.225,0],[.077,.077,.077],true);
  const mouth=oval(head,ivory,[0,-.054,.417],[.049,.012,.012],true);
  for(const s of [-1,1]){
   const ear=oval(head,color,[s*.398,.1,0],[.085,.15,.155]);
   if(ears==='long'){ear.position.y=.34;ear.position.x=s*.255;ear.scale.set(.11,.22,.102);ear.rotation.z=-s*.22;}
   oval(head,ivory,[s*.245,.276,.188],[.036,.032,.027]);
   const eye=oval(head,ivory,[s*.14,.08,.411],[.044,.076,.023],true);eyes.push(eye);
   oval(head,'#ff7666',[s*.225,-.005,.376],[.057,.024,.013],true);
   block(base,ink,[s*.142,.345,0],[.12,.3,.14]);
   oval(base,color,[s*.152,.135,.048],[.149,.135,.222]);
   const arm=volumeLimb(body,{lengths:[.355,.33],radii:[.105,.083,.068],materials:[material(color),material(ink)]});
   const cuff=oval(body,ink,[0,0,0],[.089,.089,.089]);
   const hand=group(body,[0,0,0]);
   oval(hand,color,[0,0,0],[.108,.105,.104]);
   const fingers=[];
   for(let n=-1;n<=1;n++){
    const finger=group(hand,[s*.055,n*.05,.055]);
    oval(finger,ivory,[s*.047,0,0],[.057,.023,.023]);fingers.push(finger);
   }
   oval(hand,ivory,[s*.035,.096,.025],[.06,.032,.038]);
   arms.push({s,arm,hand,fingers,cuff});
  }
  return {base,head,eyes,pose({target,grip=0,yaw=0,pitch=0,blink=0,accent=0,lean=0,sway=0,open=0}){
   body.rotation.z=lean;head.rotation.set(pitch,yaw,-lean*.45);
   antenna.rotation.z=sway;
   for(const e of eyes)e.scale.y=.009+(.066+.018*accent)*(1-blink);
   mouth.scale.y=.011+.04*open;
   const results=[];
   for(const {s,arm,hand,fingers,cuff} of arms){
    const root=vec(s*.25,.12,0);
    const goal=s===side?body.worldToLocal(target.clone()):vec(s*.38,-.384,.13);
    const solved=arm.pose(root,goal,vec(s*.67,-.56,.05));
    cuff.position.copy(solved.joint);hand.position.copy(solved.tip);
    hand.rotation.z=s===side?-.09*s:-1.28*s;
    fingers.forEach((finger,j)=>finger.rotation.y=-s*(s===side?grip:.45)*(.66-.06*j));
    results.push({side:s,miss:solved.miss,wrist:hand.getWorldPosition(vec()),elbow:body.localToWorld(solved.joint.clone())});
   }
   return results;
  }};
 }
 return {mesh,block,oval,group,robot};
}

export function workshop(scene,style,{seed=13}={}){
 const {block,oval,mesh}=miniature(scene);
 const dark='#221833';
 scene.background=new T.Color(style.sky);
 for(let i=-18;i<=18;i++)block(scene,i%2?style.floor:'#603653',[i*.45,-.08,0],[.445,.16,22]);
 block(scene,style.sky,[0,2.55,-3.6],[10,6,.12]);
 const moon=oval(scene,'#ffe0a1',[1,2.85,-3.39],[.54,.54,.07],true);
 oval(scene,style.sky,[.85,2.96,-3.28],[.46,.46,.07],true);
 for(let i=-6;i<=6;i++){
  const y=3.29+.016*i*i;
  block(scene,'#ad7063',[i*.32,y,-1.84],[.325,.012,.018]).rotation.z=.1*i;
  block(scene,dark,[i*.32,y-.07,-1.84],[.014,.14,.014]);
  oval(scene,i%2?style.partner:style.light,[i*.32,y-.14,-1.84],[.041,.062,.041],true);
 }
 for(let i=0;i<4;i++)block(scene,'#d38654',[0,.004,1.3+i*.052],[8,.005,.016]);
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let i=0;i<100;i++){
  const r=.006+random()*.018;
  oval(scene,style.light,[random()*6-3,random()*4+.8,-3.13],[r,r*1.5,r],true);
 }
 for(let i=-9;i<=9;i++){
  const h=.5+random()*1.1;
  block(scene,i%2?'#54385f':'#403065',[i*.37,h/2,-2.84],[.36,h,.35]);
  for(let j=0;j<3;j++)block(scene,style.light,[i*.37-.07,h-.12-j*.19,-2.65],[.07,.105,.01]);
 }
 for(const s of [-1,1]){
  block(scene,dark,[s*1.98,1.9,-1.9],[.18,4,.24]);
  block(scene,'#aa5654',[s*1.85,1.92,-1.8],[.045,4,.08]);
  for(let i=0;i<6;i++){
   const leaf=oval(scene,i%2?'#248580':'#19425a',[s*(1.88+.1*Math.cos(i)),.33+i*.075,.5],[.12,.46,.095]);
   leaf.rotation.z=s*(i-2)*.33;
  }
  mesh(scene,new T.CylinderGeometry(.31,.22,.48,18),'#e56751',[s*1.88,.24,.5]);
 }
 for(const y of [.78,3.6])block(scene,dark,[0,y,-1.9],[6,.1,.3]);
 const light=new T.DirectionalLight('#ffdab1',2.1);
 light.position.set(-3,6,4);light.castShadow=true;
 Object.assign(light.shadow.camera,{left:-3,right:3,bottom:-3,top:3,near:.1,far:16});
 light.shadow.normalBias=.006;light.shadow.mapSize.set(1024,1024);
 scene.add(light,new T.HemisphereLight('#ffe5d0','#bd93d5',1.52));
 return {light,moon};
}


