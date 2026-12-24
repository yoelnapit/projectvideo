import {irisSurface,forearmSurface,hairstyle,drapePants,liftSole,shoesFor,handSurface} from './sculpt.js';
import {refine,sweptLock} from './surfaces.js';
import {directLook,gazeOffset} from './studio.js';
import {dressSurface} from './cloth-motion.js';
import * as T from './lib/three.module.js';
import {miniature,vec} from './miniature.js';
import {solveSpatialLimb} from './volume-rig.js';

// In character space +X is anatomical left. Local +Y is the palm normal.
// The thumb is on -Z for both mirrored hands.
export function sphereSupport(center,radius,side,share){
 if(!(radius>0)||Math.abs(side)!==1||!(share>=0&&share<=1))throw RangeError('Invalid support');
 const rotation=new T.Quaternion().setFromEuler(new T.Euler(0,-side*(.99-.52*share),-side*(-.12+.76*share),'YXZ'));
 const offset=vec(side*.13,radius+.031,0).applyQuaternion(rotation);
 return {target:center.clone().sub(offset),rotation};
}

// Minimum sampled distance on each rendered ellipsoid in hand space.
export function handGaps(palm,center,radius){
 const gaps=[],pads=[];
 let base=Infinity;
 palm.traverse(m=>{
  if(!m.isMesh||!m.visible)return;
  const q=m.worldToLocal(center.clone()),v=vec(),points=m.geometry.attributes.position;
  // A center already inside the mesh is a penetration even for tiny props.
  if(q.lengthSq()<1){gaps.push(-radius);return;}
  let min=Infinity;
  for(let i=0;i<points.count;i++){
   const d=v.fromBufferAttribute(points,i).sub(q).multiply(m.scale).lengthSq();
   if(d<min)min=d;
  }
  const gap=Math.sqrt(min)-radius;
  gaps.push(gap);
  if(m.name==='pad')pads.push(gap);
  if(m.name==='palm')base=gap;
 });
 return {minimum:Math.min(...gaps),base,pads};
}

// Adult proportions for a stylised short. +Y up, +Z forward, dimensions in scene units.
export function human(scene,{x,side,color,bun=false,glasses=false,skin='#ed996d',hair='#241931',trousers='#30304b',collar='pointed',collarColor,age=30,build=1,faceWidth=1,stature=1,outfit="shirt",articulated=false,jaw=1,nose=1,eyeGap=.093,eyeHeight=1,styleHair="classic",torsoWidth=1,torsoDepth=1,hipWidth=1,legMass=1,shoes="classic",shoeColor,pantsCut="straight",crown=1}){
 if(!(age>=18&&age<=90&&build>=.92&&build<=1.08&&faceWidth>=.9&&faceWidth<=1.1))throw RangeError('Adult rig proportions');
 const {mesh,oval,group}=miniature(scene);
 const ink='#281a32',ivory='#fff0cd',gold='#ffbb47',sole='#482442';
 const base=group(scene,[x,0,0]),body=group(base,[0,1.01,0]);
 if(!['shirt','jacket','hoodie','dress'].includes(outfit)||!(stature>=.8&&stature<=1.22))throw RangeError('Unknown outfit or height');
 if(![torsoWidth,torsoDepth,hipWidth,legMass,crown].every(n=>n>=.78&&n<=1.45)||
   !['classic','boots','slides','trainers'].includes(shoes)||!['straight','taper','wide'].includes(pantsCut))throw RangeError('Invalid tailoring')
 base.scale.setScalar(stature);
 body.scale.set(torsoWidth,1,torsoDepth);
 const shoulder=(bun?.196:.222)*build,neckY=bun?.66:.716;
 const mount=torsoWidth===1&&torsoDepth===1?body:group(body,[0,0,0]);mount.scale.set(1/torsoWidth,1,1/torsoDepth);
 const head=group(mount,[0,neckY,0]);
 head.scale.set(crown*faceWidth,crown,crown);
 const fringes=[],legs=[],eyes=[],arms=[],brows=[],pupils=[],locks=[];
 const up=vec(0,1,0);
 function shape(parent,col,rows,n=48){
  // Each row is height, half width, half depth and forward offset.
  const face=parent===head&&col===skin;
  if(face||parent===head&&col===hair){rows=refine(rows,face?7:4);n=face?128:80;}
  const points=[],tri=[],uv=[],tint=[];
  rows.forEach(([y,w,z,d=0],i)=>{
   for(let j=0;j<n;j++){
    const a=j*2*Math.PI/n;
    const x=w*Math.sin(a),front=Math.max(0,Math.cos(a));
    const hill=(x,y)=>Math.exp(-x*x-y*y),ax=Math.abs(x);
    const relief=face?front*(.013*hill((ax-.133)/.067,(y-.183)/.049)
      -.009*hill((ax-eyeGap)/.063,(y-.283)/.045)
      +.008*hill((ax-.108)/.082,(y-.351)/.032)
      +.006*hill(x/.06,(y-.079)/.034)
      +nose*(.031*hill(x/(.033*nose),(y-.202)/.025)+.015*hill(x/.022,(y-.236)/.049)
       +.012*hill((ax-.024)/.014,(y-.193)/.012))):0;
    if(face){
     const blush=front*(.5*hill((ax-.142)/.048,(y-.183)/.026)+.19*hill(x/.038,(y-.2)/.021));
     tint.push(1,1-blush,1-.6*blush);
    }
    points.push(x,y,d+z*Math.cos(a)+relief);
    uv.push(((j+n/2)%n)/n,(y-rows[0][0])/(rows.at(-1)[0]-rows[0][0]));
    if(i){
     const k=i*n+j,l=i*n+(j+1)%n;
     tri.push(k-n,l-n,k,k,l-n,l);
    }
   }
  });
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setIndex(tri);geo.computeVertexNormals();
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const part=mesh(parent,geo,col,[0,0,0]);
  if(face){
   geo.setAttribute('color',new T.Float32BufferAttribute(tint,3));
   part.material=part.material.clone();part.material.vertexColors=true;
  }
  part.userData.surface=col===skin?'skin':col===hair?'hair':'cloth';
  return part;
 }
 function curve(parent,col,path,r){
  return mesh(parent,new T.TubeGeometry(new T.CatmullRomCurve3(path.map(v=>vec(...v))),Math.max(14,path.length-1),r,8,false),col,[0,0,0]);
 }
 function bone(parent,col,top,bottom,segments=1){
  const m=mesh(parent,new T.CylinderGeometry(top,bottom,1,20,segments),col,[0,0,0]);
  const place=(a,b)=>{
   const v=a.clone().sub(b);
   m.position.copy(a).lerp(b,.5);m.scale.y=v.length()+.005;
   m.quaternion.setFromUnitVectors(up,v.normalize());
  };
  place.mesh=m;return place;
 }
 function band(parent,col,pos,r,tube,scaleY=1){
  const m=mesh(parent,new T.TorusGeometry(r,tube,10,40),col,pos);
  m.scale.y=scaleY;return m;
 }
 const chest=neckY-.15;
 const shirt=[[.018,.185,.127],[.068,.199,.14],[.095,.206,.144],[.15,.198,.138],
  [.32,.226,.155,.014],[chest-.08,shoulder+.04,.148],[chest,shoulder+.038,.12],[chest+.026,shoulder-.017,.107],[chest+.047,.117,.102],[chest+.05,.005,.005]];
 for(const row of shirt){
  const waist=1-T.MathUtils.smoothstep(row[0],.05,.34);
  row[1]*=1+waist*(hipWidth/torsoWidth-1);
 }
 const hemSegments=48;
 const top=shape(body,color,shirt,hemSegments);
 top.name='tucked-shirt';
 shape(body,skin,[[chest,.092,.091],[neckY+.135,.09,.085]]);
 const trim=bun?'#9e234b':'#176874';
 // Keep the waistband level while the spine leans above it.
 const hip=group(base,[0,1.01,0]);
 hip.rotation.y=side*.32;
 hip.name='waist';hip.scale.set(hipWidth,1,torsoDepth);
 if(outfit==='dress')shape(hip,trousers,[[-.15,.01,.01],[-.122,.15,.125],[-.09,.218,.165],[-.035,.23,.169],[.025,.219,.161],[.045,.208,.15]]);
 shape(hip,trim,[[.001,.215,.16],[.007,.226,.17],[.061,.222,.169],[.066,.18,.125]]).name='waistband';
 oval(hip,gold,[0,.034,.171],[.042,.024,.008]);
 oval(hip,trim,[0,.034,.177],[.027,.013,.005]);
 for(const sign of [-1,1]){
  const loop=oval(hip,trousers,[sign*.129,.033,.139],[.014,.038,.008]);
  loop.rotation.y=sign*.5;
 }
 // Extend the neckline into a standing band. The folded panels follow the
 // same elliptical sections as the shirt, with a raised fold and a thin hem.
 const pointed=collar==='pointed';
 if(!pointed&&collar!=='rounded')throw RangeError('Unknown collar '+collar);
 const fabric=collarColor??(pointed?new T.Color(color).multiplyScalar(.52):ivory);
 const edge=new T.Color(fabric).multiplyScalar(.66);
 if(outfit==='jacket'||outfit==='hoodie'){
  const border=new T.Color(color).multiplyScalar(.56);
  for(const s of [-1,1]){
   curve(body,border,[[s*.044,.066,.132],[s*.045,.22,.156],[s*.051,.34,.17],[s*.068,chest-.04,.135]],.009);
   if(outfit==='hoodie')curve(body,ivory,[[s*.07,chest+.01,.13],[s*.092,chest-.06,.156],[s*.084,chest-.17,.168]],.006);
   if(outfit==='jacket')oval(body,border,[s*.153,.188,.109],[.012,.061,.009]).rotation.z=-s*.53;
  }
  if(outfit==='hoodie')oval(body,border,[0,chest-.01,-.103],[.207,.159,.12]);
 }
 
 const neckline=group(body,[0,chest,0]);
 neckline.name='collar-'+collar;
 shape(neckline,edge,[[.036,.115,.106],[.078,.103,.101],[.08,.094,.093]]);
 function section(y){
  if(!Number.isFinite(y))throw Error('Nonfinite arm');const j=shirt.findIndex(row=>row[0]>=y);
  const lo=shirt[j-1],hi=shirt[j],t=(y-lo[0])/(hi[0]-lo[0]);
  return [1,2,3].map(k=>T.MathUtils.lerp(lo[k]??0,hi[k]??0,t));
 }
 for(const s of [-1,1]){
  const vertices=[],indices=[],cols=48,rows=12;
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const t=j/rows,u=(i/cols)**1.45; // More samples around the front opening.
   const theta=.055+(Math.PI-.055)*u;
   const front=Math.max(0,1-u/.46);
   const round=Math.min(1,Math.abs(u-.095)/(u<.095 ? .15 : .31));
   const hem=pointed ? .026-.093*front**2 : .028-.099*Math.cos(round*Math.PI/2)**2;
   const y=T.MathUtils.lerp(.079,hem,t);
   const angle=theta+(pointed ? .316 : .005)*t*front**3;
   const [w,d,z]=y>.047?[.117-.014*(y-.047)/.032,.102,0]:section(chest+y);
   const lift=.004+.007*Math.sin(Math.PI*t);
   vertices.push(s*(w+lift)*Math.sin(angle),y,z+(d+lift)*Math.cos(angle));
   if(i&&j){
    const k=j*(cols+1)+i,l=k-cols-2;
    indices.push(...(s>0?[l,k,l+1,l,k-1,k]:[l,l+1,k,l,k,k-1]));
   }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  const panel=mesh(neckline,geo,fabric,[0,0,0]);
  panel.name='fold';
  const line=[];
  for(let k=rows*(cols+1);k<(rows+1)*(cols+1);k++)line.push(vertices.slice(k*3,k*3+3));
  curve(neckline,edge,line,.003);
 }
 if(pointed)oval(neckline,gold,[0,.002,.123],[.011,.011,.007]);
 if(outfit==='hoodie'){
  neckline.visible=false;
  for(const s of [-1,1]){
   const roll=oval(body,color,[s*.107,chest+.023,.045],[.15,.068,.117]);
   roll.rotation.z=s*.32;
   oval(body,gold,[s*.083,chest-.164,.17],[.011,.023,.011]);
  }
 }
 const buttonY=chest-.105;
 function cloth(x,y,lift=.004){
  const [w,d,z]=section(y);
  return [x,y,z+lift+d*Math.sqrt(1-(x/w)**2)];
 }
 if(outfit==='jacket'){
  for(const s of [-1,1]){
   const rows=[[.02,.252,.017],[.056,.345,.064],[.071,.41,.052],[.098,chest-.013,.04]];
   const pts=[],idx=[];
   rows.forEach(([x,y,width],i)=>{
    for(let j=0;j<=6;j++){
     pts.push(...cloth(s*(x+j*width/6),y,.013+.009*Math.sin(j*Math.PI/6)));
     const k=i*7+j;
     if(i&&j)idx.push(k-8,k-1,k,k,k-7,k-8);
    }
   });
   const lap=new T.BufferGeometry();
   lap.setAttribute('position',new T.Float32BufferAttribute(pts,3));lap.setIndex(idx);lap.computeVertexNormals();
   const flap=mesh(body,lap,new T.Color(color).multiplyScalar(.57),[0,0,0]);
   flap.material=flap.material.clone();flap.material.side=T.DoubleSide;
   curve(body,fabric,rows.map(([x,y])=>cloth(s*x,y,.017)),.004);
  }
 }
 const thread=new T.Color(color).multiplyScalar(.72);
 if(outfit!=="hoodie")for(const x of [-.02,.02]){
  curve(body,thread,Array.from({length:15},(_,i)=>cloth(x,.034+(chest-.054)*i/14)),.002);
 }
 if(outfit!=="hoodie")for(let j=0;j<4;j++){
  const y=buttonY-j*(buttonY-.125)/3,[,depth,offset]=section(y);
  oval(body,gold,[0,y,depth+offset+.004],[.012,.012,.008]);
 }
 if(pointed){
  // Stitched pocket follows the chest instead of hovering in a flat plane.
  const rim=[[-.171,.392],[-.165,.313],[-.12,.293],[-.075,.313],[-.069,.392]];
  const line=[];
  for(let i=1;i<rim.length;i++)for(let j=0;j<6;j++){
   const [x,y]=rim[i-1], [u,v]=rim[i];
   line.push(cloth(x+(u-x)*j/6,y+(v-y)*j/6));
  }
  line.push(cloth(...rim.at(-1)));
  curve(body,thread,line,.003);
  curve(body,trim,Array.from({length:9},(_,j)=>cloth(-.171+.102*j/8,.392)),.005);
  oval(body,gold,cloth(-.12,.37,.006),[.009,.009,.007]);
 }
 // Jaw, cheeks, forehead and nose are physical silhouettes at every angle.
 shape(head,skin,[[.015,.004,.006,.085],[.032,.087,.119,.074],[.076,(.145+.018*(age-18)/72)*jaw,.176,.047],
 [.135,.202*(.5+.5*jaw),.216,.022],[.208,.237,.242,.008],[.31,.248,.246],[.405,.25,.24,-.008],
 [.49,.215,.211,-.013],[.566,.13,.152],[.603,.002,.003]]);

 const smile=curve(head,'#7c3440',[[-.064,0,-.008],[0,-.021,.005],[.064,0,-.008]],.007);
 smile.position.set(0,.132,.24);smile.scale.x=jaw;
 const mouth=oval(head,'#722d3e',[0,.121,.245],[.027,.024,.009]);
 // Sculpted crown and side locks, with a distinct swept fringe for each actor.
 const crownMesh=mesh(head,hairstyle(bun?'bun':styleHair),hair,[0,0,0]);
 crownMesh.userData.surface='hair';
 if(bun){
  oval(head,hair,[-.051,.617,-.145],[.164,.142,.158]);
  const tie=band(head,gold,[-.05,.56,-.12],.126,.017);tie.rotation.x=1.3;
  curve(head,gold,[[-.255,.415,-.06],[-.2,.536,-.058],[-.06,.61,-.031],[.142,.568,-.045],[.25,.42,-.06]],.011);
 }
 fringes.push([crownMesh,0]);
 for(const s of [-1,1]){
  oval(head,skin,[s*.233,.214,0],[.048,.07,.048]);
  oval(head,'#c86155',[s*.249,.217,.038],[.019,.04,.012]);
  oval(head,'#bf664e',[s*.25,.217,.059],[.021,.032,.01]);
  if(bun){
   oval(head,gold,[s*.249,.16,.042],[.019,.019,.018]);
   locks.push(oval(head,gold,[s*.249,.117,.043],[.014,.03,.012]));
  }
  const lock=oval(head,hair,[s*.222,.337,.054],[.041,.129,.068]);sweptLock(lock,s);lock.rotation.z=s*.09;
  const ax=s*eyeGap;
  const eye=oval(head,'#fff1d7',[ax,.262,.227],[.055,.062,.024]);
  const globe=eye.geometry.clone(),vertices=globe.attributes.position;
  for(let i=0;i<vertices.count;i++){
   const x=vertices.getX(i),y=vertices.getY(i);
   vertices.setXYZ(i,x,y*(1-.22*x*x)+s*.055*x,vertices.getZ(i)-s*.39*x);
  }
  globe.computeVertexNormals();eye.geometry=globe;
  eyes.push(eye);
  const iris=group(head,[ax,.26,.249]);
  irisSurface(eye,iris);pupils.push(iris);
  const brow=curve(head,hair,[[-.052,-.006,s*.019],[0,.006,0],[.049,-.006,-s*.019]],.009);
  brow.position.set(ax,.35,.237);brows.push(brow);


  if(age>=52)curve(head,'#c6afae',[[s*.22,.4,.13],[s*.232,.339,.111],[s*.232,.289,.087]],.013);
  if(glasses){
   const lens=band(head,ink,[s*.104,.266,.263],.089,.008,.94);lens.rotation.y=s*.14;
   curve(head,ink,[[s*.191,.272,.25],[s*.241,.275,.141],[s*.243,.254,.016]],.006);
  }
  const leg=group(base,[s*.113*hipWidth,0,0]);leg.rotation.y=s*.16+side*.17;
  const pants=shape(leg,trousers,[[.117,.067,.076],[.178,.079,.085],[.45,.082,.088],[.56,.097,.112,.014],[.855,.105,.119],[.922,.097,.111],[.986,.065,.076]]);
  const dressLegSegments=outfit==='dress'?20:1;
  const joints=articulated?{
   thigh:bone(base,trousers,.108*legMass,.092*legMass,dressLegSegments),shin:bone(base,trousers,.093*legMass,(pantsCut==="wide"?.103:pantsCut==="taper"?.058:.073)*legMass,dressLegSegments),
   knee:oval(base,trousers,[0,0,0],[.093*legMass,.094*legMass,.094*legMass])}:null;
  pants.visible=!articulated;
  if(outfit!=='dress'){
   leg.remove(pants);
   const cloth=shape(base,trousers,Array.from({length:33},(_,i)=>[i/32,.1,.1]));
   cloth.name='trouser-panel';
   if(joints)for(const part of [joints.thigh.mesh,joints.shin.mesh,joints.knee])part.visible=false;
   legs.push({leg,joints,pants:cloth,s,angle:leg.rotation.y,tailored:true});
   drapePants(legs.at(-1),hip,legMass,pantsCut);
  }else
  legs.push({leg,joints,pants,rest:pants.geometry.attributes.position.clone(),angle:leg.rotation.y,s});
  const leather=shoeColor??(bun?'#91274b':'#226069')
  if(shoes==='classic'||shoes==='trainers'){
   shoesFor(leg,mesh,curve,s,leather,sole,ivory,shoes==='trainers');
  }else{
   const slides=shoes==='slides',boot=shoes==='boots';
   const bottom=slides?.026:.036;
   oval(leg,boot?sole:ivory,[0,bottom,.045],[.102,bottom,.18])
   oval(leg,slides?skin:leather,[0,.078,.049],[.096,.062,.17])
   if(slides){
    oval(leg,leather,[0,.104,.088],[.102,.052,.084])
    oval(leg,gold,[0,.155,.093],[.024,.009,.021])
   }else if(boot){
    shape(leg,leather,[[.054,.096,.117],[.15,.086,.088],[.275,.104,.099]])
    shape(leg,sole,[[.235,.106,.102],[.269,.108,.103]])
    oval(leg,gold,[s*.075,.246,.071],[.02,.016,.013])
   }
  }
  const longSleeves=outfit==='jacket'||outfit==='hoodie';
  const upper=group(body,[0,0,0]),lower=bone(body,longSleeves?color:skin,.062,.053);
  upper.name='sleeve';
  shape(upper,color,[[-.271,.078,.078],[-.21,.079,.079],[-.115,.09,.09],[-.03,.096,.096],[.011,.092,.093],[.036,.081,.076],[.05,.064,.053],[.056,.034,.028],[.058,.001,.001]],28);
  shape(upper,trim,[[-.283,.064,.064],[-.28,.081,.081],[-.241,.082,.082],[-.238,.077,.077]],28);
  shape(upper,ivory,[[-.274,.082,.082],[-.269,.082,.082]],28);

  const elbow=oval(body,longSleeves?color:skin,[0,0,0],[.062,.062,.062]);
  const palm=group(body,[0,0,0]);
  handSurface(oval(palm,skin,[s*.05,0,0],[.088,.04,.065]),s,true).name='palm';
  const fingers=[];
  for(let j=0;j<4;j++){
   const hinge=group(palm,[s*.107,0,-.047+j*.031]);
   const length=[.069,.078,.072,.055][j];
   handSurface(oval(hinge,skin,[s*length*.45,0,0],[length*.62,.016,.016]),s);
   const tip=group(hinge,[s*length*.89,0,0]);
   handSurface(oval(tip,skin,[s*.019,0,0],[.027,.014,.014]),s).name='pad';
   const knuckle=oval(palm,skin,[s*.098,.011,-.047+j*.031],[.029,.02,.016]);
   knuckle.visible=false;
   fingers.push({hinge,tip,knuckle});
  }
  const thumb=handSurface(oval(palm,skin,[s*.066,.018,-.067],[.055,.024,.023]),s);
  lower.mesh.visible=elbow.visible=false;
  arms.push({forearm:forearmSurface(body,mesh,longSleeves?color:skin,longSleeves),s,upper,lower,elbow,palm,fingers,thumb});
 }
 const dress=outfit==='dress'?dressSurface(T,base,top.material,legs):null;
 if(glasses)curve(head,ink,[[-.017,.266,.263],[0,.274,.276],[.017,.266,.263]],.007);
 // Test the actual lower vertex ring in the independent waistband frame.
 function tucked(){
  top.updateWorldMatrix(true,false);
  hip.updateWorldMatrix(true,false);
  const relative=hip.matrixWorld.clone().invert().multiply(top.matrixWorld);
  const p=vec();
  for(let i=0;i<hemSegments;i++){
   p.fromBufferAttribute(top.geometry.attributes.position,i).applyMatrix4(relative);
   if(!(p.y<.061&&p.y>-.035&&Math.hypot(p.x/.219,p.z/.16)<1))return false;
  }
  return true;
 }
 // Bend the trouser surface from a rest copy. Ankle rings stay planted.
 const clothRest=top.geometry.attributes.position.clone();
 function settle(weight,dip,fold,steps){
  hip.position.set(weight,1.01-dip,0);
  body.position.copy(hip.position);
  for(const item of legs){
   const {pants,rest,angle,s,leg,joints}=item;
   if(joints){
    const step=steps?.[s]??{};
    leg.position.set(s*.113*hipWidth+(step.x??0),step.y??0,step.z??0);
    leg.rotation.set(step.roll??0,angle+(step.turn??0),0,'YXZ');
    liftSole(leg);
    const root=hip.position.clone().add(vec(s*.106*hipWidth,-.052,0));
    const ankle=leg.position.clone().add(vec(0,.152,0).applyQuaternion(leg.quaternion));
    const pole=root.clone().add(vec(s*.09,0,1));
    const q=solveSpatialLimb(root,ankle,pole,.421,.406);
    joints.knee.position.copy(q.joint);
    joints.thigh(root,q.joint);joints.shin(q.joint,q.tip);
    if(item.tailored)drapePants(item,hip,legMass,pantsCut,q.joint);
    item.miss=q.miss;
    continue;
   }
   if(item.tailored){drapePants(item,hip,legMass,pantsCut);continue}
   const v=pants.geometry.attributes.position;
   for(let k=0;k<v.count;k++){
    const y=rest.getY(k),u=T.MathUtils.smoothstep(y,.2,.94);
    const knee=Math.sin(Math.PI*u)*dip*(s*weight>0?1.6:1);
    v.setXYZ(k,rest.getX(k)+weight*u*Math.cos(angle),y-u*dip,rest.getZ(k)+weight*u*Math.sin(angle)+knee);
   }
   v.needsUpdate=true;pants.geometry.computeVertexNormals();
  }
  const v=top.geometry.attributes.position;
  for(let i=hemSegments;i<4*hemSegments;i++){
   const x=clothRest.getX(i),r=1+fold*Math.sin(i/hemSegments*Math.PI*1.6)*x*x;
   v.setXYZ(i,x*r,clothRest.getY(i),clothRest.getZ(i)*r);
  }
  v.needsUpdate=true;top.geometry.computeVertexNormals();
 }
 // Check the arm surface against the tapered shirt, excluding the sewn shoulder.
 function garmentHits(){
  const hits=dress?.hits()??[],point=vec(),local=new T.Matrix4();
  body.updateWorldMatrix(true,true);
  const inverse=body.matrixWorld.clone().invert();
  for(const arm of arms){
   for(const mesh of [arm.elbow,arm.palm,arm.forearm.mesh,arm.lower.mesh]){
    mesh.traverseVisible(part=>{
     if(!part.isMesh)return;
     const pos=part.geometry.attributes.position;
     local.multiplyMatrices(inverse,part.matrixWorld);
     for(let j=0;j<pos.count;j++){
      point.fromBufferAttribute(pos,j).applyMatrix4(local);
      if(point.y<=.018||point.y>=chest+.047)continue;
      const [width,depth,z]=section(point.y);
      if(Math.hypot(point.x/width,(point.z-z)/depth)<1){
       hits.push('shirt '+arm.s+' '+(part.name||part.geometry.type));break;
      }
     }
    });
   }
  }
  return hits;
 }
 return {base,head,dress,eyes,pupils,tucked,legs,garmentHits,pose({aim=0,headAim=aim,second,target,rotation,grip,yaw,pitch,blink,accent,lean,sway,open,lookAt,breath,weight=0,dip=0,follow=0,asym=0,viseme,grasp,steps,fingers:digits,twist=0,nod=0,shoulderLift=0,seated=0,stride=0,walking=0}){ 
  // Limit hip height smoothly to keep the trailing knee off its hard stop.
  if(walking&&articulated){
   for(const {s} of legs){
    const step=steps?.[s];
    if(!step||![step.x??0,step.y??0,step.z??0,step.roll??0].every(Number.isFinite))throw RangeError('Walking requires finite steps on both sides');
    const z=.152*Math.sin(step.roll??0);
    const angle=s*.16+side*.17+(step.turn??0);
    const reach2=((step.x??0)+s*.007*hipWidth-weight+z*Math.sin(angle))**2+((step.z??0)+z*Math.cos(angle))**2;
    const minimum=.958-(step.y??0)-.152*Math.cos(step.roll??0)-Math.sqrt(Math.max(0,.821**2-reach2));
    dip=.5*(dip+minimum+Math.hypot(dip-minimum,.014));
   }
  }
  hip.rotation.y=side*.32+.069*stride*walking;
  settle(weight,dip,follow*3,steps);
  dress?.fit(hip,seated);
  for(const [fringe,angle] of fringes)fringe.rotation.z=angle+.06*follow;
  body.rotation.set(.025+breath*.012+nod,side*.32+twist,lean);
  head.rotation.set(pitch,yaw-side*.32-twist,-lean*.7+sway*.15,'YXZ');
  for(const e of locks)e.rotation.z=sway+.4*follow;
  const focus=aim?directLook(head,lookAt,{amount:headAim,eyeHeight:.262,turn:.68}):head.worldToLocal(lookAt.clone());
  for(let j=0;j<2;j++){
   const eye=eyes[j],pupil=pupils[j];
   const aperture=Math.max(.055,1-blink)*(1+.12*accent);
   eye.scale.y=.058*aperture*eyeHeight;
   pupil.scale.y=aperture*eyeHeight;
   pupil.position.x=eye.position.x+T.MathUtils.clamp((focus.x-eye.position.x)*.046,-.016,.016);
   pupil.position.y=.26+T.MathUtils.clamp((focus.y-.26)*.033,-.013,.013)*aperture;
   if(aim){
    const [dx,dy]=gazeOffset(focus,eye.position,.022,.016);
    pupil.position.set(eye.position.x+dx,eye.position.y+dy*aperture*eyeHeight,.249-.003*Math.abs(dx/.022));
   }else pupil.position.z=.249;
   pupil.position.y=eye.position.y+(pupil.position.y-eye.position.y)*Math.min(1,aperture*4);
   const bias=(j?1:-1)*asym;
   brows[j].position.y=.349+.029*accent+.012*bias;
   brows[j].rotation.z=(j?1:-1)*(jaw-1)*.75+.13*asym+(j?1:-1)*.09*accent;

  }
  smile.position.y=.132+.004*accent;
  smile.rotation.z=.115*asym;
  smile.scale.y=viseme?.closed ? .09 : .46+.66*accent;
  const aperture=viseme?.open??open;
  smile.visible=aperture<(viseme?.closed ? 1 : viseme ? .05 : .24);
  mouth.visible=!smile.visible;mouth.scale.y=.032*aperture;
  mouth.scale.x=.027*(viseme?.width??(1+.35*accent));
  return arms.map(a=>{
   const {s,palm}=a,active=s===side;
   const clearance=articulated ? 1-(active?grip:0) : 0;
   const root=vec(s*(shoulder+.023*clearance),chest-.038+shoulderLift,0);
   const goal=!active&&second?body.worldToLocal(second.clone()):active&&target?body.worldToLocal(target.clone()):vec(s*.354,chest-.71,.128).lerp(vec(s*.378,chest-.389,.36),seated);
   if(walking&&!(active?target:second)){
    const swing=-s*stride;
    // Sweep two segments about the shoulder with a relaxed, flexing elbow.
    const shoulderAngle=.54*swing-.27;
    const foreAngle=shoulderAngle+.98+.15*swing;
    const free=root.clone().add(vec(s*.139,
     -.373*Math.cos(shoulderAngle)-.35*Math.cos(foreAngle),
     .373*Math.sin(shoulderAngle)+.35*Math.sin(foreAngle)));
    goal.lerp(free,walking);
   }
   const solved=solveSpatialLimb(root,goal,vec(s*(.34+.30*clearance),-.42,-.32+.04*clearance),.385,.36);
   const joint=solved.joint,tip=solved.tip;
   const seam=root.clone().lerp(joint,.73);
   a.upper.position.copy(root);a.elbow.position.copy(joint);
   a.upper.quaternion.setFromUnitVectors(up,root.clone().sub(joint).normalize());
   a.lower(seam,joint); // Short exposed upper arm and the forearm share the elbow.

   a.forearm(seam,joint,tip);
   palm.position.copy(tip);
   const curl=active?grip:0;
   const forward=tip.clone().sub(joint).normalize();
   const axis=forward.clone().multiplyScalar(s);
   const across=vec().crossVectors(axis,vec(-s,0,0));
   if(across.lengthSq()<1e-8)across.crossVectors(axis,up);
   across.normalize();
   const normal=vec().crossVectors(across,axis);
   const rest=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(axis,normal,across));
   const hold=body.getWorldQuaternion(new T.Quaternion()).invert().multiply(rotation??new T.Quaternion());
   palm.quaternion.copy(rest).slerp(hold,curl);
   a.thumb.rotation.set(0,s*(.18+.29*curl),s*(.31+.28*curl),'YXZ');
   a.fingers.forEach(({hinge,tip:digit},j)=>{
    hinge.rotation.z=s*((.16+.07*j)*(1-curl)+.246*curl);
    digit.rotation.z=s*((.43+.05*j)*(1-curl)+.38*curl);
   });
   a.thumb.position.y=.018-(active&&grasp ? curl*grasp.drop : 0);
   for(const {hinge,knuckle} of a.fingers){
    hinge.position.y=active&&grasp ? curl*grasp.lift : 0;
    knuckle.visible=hinge.position.y>0;
    knuckle.position.y=hinge.position.y*.5;
   }
   if(active&&grasp){
    a.thumb.rotation.z+=s*curl*grasp.thumb;
    a.fingers.forEach(({hinge,tip},i)=>{
     hinge.rotation.z+=s*curl*grasp.bend[i];
     tip.rotation.z+=s*curl*grasp.tip;
    });
   }
   if(active&&digits){
    if(digits.length!==5||!Array.from(digits).every(x=>Number.isFinite(x)&&Math.abs(x)<=1))throw RangeError('Expected five finger offsets');
    a.thumb.rotation.z+=s*digits[0]*.55;
    a.fingers.forEach(({hinge,tip},i)=>{
     hinge.rotation.z+=s*.58*digits[i+1];tip.rotation.z+=s*.65*digits[i+1];
    });
   }
   return {palm,forearm:a.forearm.mesh,bend:forward.angleTo(vec(s,0,0).applyQuaternion(palm.quaternion)),side:s,miss:solved.miss,wrist:palm.getWorldPosition(vec()),elbow:body.localToWorld(joint.clone())};
  });
 }};
}








