import * as T from './lib/three.module.js';
import {loadActor} from './glb-actor.js';
import {raniDriver,reachWrist,standingPose,inspectHands} from './rani-motion.js';
import {storybookLight} from './anime-look.js';
import {createFinish} from './finish.js';
import {filmLights} from './film-light.js';
import {artDirection} from './art-direction.js';
import {stageLanes,solveBody} from './body-control.js';
import {inspectMouth} from './mouth-surface.js';
import {createContactShadows} from './contact-shadow.js';
import {inspectBlocking,inspectMeshSet,motionAudit} from './stage-clearance.js';
import {dressCast,inspectNeckline} from './cast-design.js';
import {validatePerformance} from './gesture.js';
import {posedGrip} from './scene-contract.js';
import {createHand} from './bento-hand-local.mjs';
import {room} from './snack-set.mjs';
import {layout,leftOpens,rightDrops,fullFrames,tearStart,tearEnd,holdU,holdV} from './action-v4.mjs';
import {bagRig,prepared,mouthPoint,bagPoint,gripPlane,tabPoint} from './wrapper-v4.mjs';
import {spill} from './spill-v4.mjs';
const timeline=await(await fetch('timeline.json')).json();
const W=+(new URLSearchParams(location.search).get('w')||1080),H=Math.round(W*16/9);
const sc=new T.Scene(), ren=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
ren.setSize(W,H,false);document.body.append(ren.domElement);sc.background=new T.Color('#c4bca7');
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion(),s=T.MathUtils.smootherstep, lerp=T.MathUtils.lerp;
const clamp=T.MathUtils.clamp,g=(f,c,r)=>Math.exp(-(((f-c)/r)**2)),pulse=(f,a,b,p,q)=>s(f,a,b)*(1-s(f,p,q));
const cam=new T.PerspectiveCamera(40,W/H,.025,30),fin=createFinish(ren,W,H);
const light=storybookLight(sc,ren,{mood:'golden',span:2.55,mapSize:2048});
const set=room(sc), bag=bagRig(sc,ren), chips=spill(sc,set,{n:6});
const B=await loadActor(sc,'./Bento-V7.glb'), b=B.bones;
const member={actor:B,name:'Bento-V7-0',human:true,radii:{neck:.040,head:.088,torso:.085,upperArm:.039,forearm:.023,palm:.018}},cast=[member];
dressCast(cast,{original:true});stageLanes(cast,timeline,set.solids);
validatePerformance(timeline,cast.map(m=>m.name));
const soft=B.meshes.find(m=>m.material?.name==='SoftPeach');
if(!soft)throw Error('Canonical Bento hand and neck mesh missing');
const skin=soft.geometry, pos=skin.attributes.position, idx=skin.index.array, kept=[];
for(let i=0;i<idx.length;i+=3){
 const ids=[idx[i],idx[i+1],idx[i+2]],old=ids.map(p=>pos.getY(p)<.87);
 if(!old.every(x=>x===old[0]))throw Error('Canonical wrist/neck islands no longer separable');
 if(!old[0])kept.push(...ids);
}
if(!kept.length||kept.length===idx.length)throw Error('No canonical neck/old-hand partition');
skin.setIndex(kept);skin.userData.surfaceVertices=Uint32Array.from(new Set(kept));
const anat={L:'R',R:'L'}, rigs=Object.fromEntries(['L','R'].map(k=>[k,createHand(B,anat[k],soft.material)]));
const TL={...timeline,set:'loft',weather:'clear',palette:'goldenMemories',gradeStrength:.40,quality:W<=540?'draft':'final'};
const env={ground:set.floor,solids:set.solids.map(r=>r.node),skyDome:set.sky};
const film=filmLights(sc,env,light,{blockers:set.solids},cast,TL);
artDirection(sc,env,light,TL);light.finish(B.root,{bands:5});
light.key.position.set(-2.42,3.54,2.15);light.key.target.position.set(-.047,1.12,.52);
light.key.intensity=2.88;light.key.color.set('#ffdfae');light.key.shadow.bias=-.00016;light.key.shadow.normalBias=.007;
light.fill.intensity=1.22;light.fill.color.set('#e2edf1');light.fill.groundColor.set('#a47964');
light.key.shadow.radius=2.4;light.bounce.intensity=.32;light.rim.intensity=.64;light.rim.color.set('#ffdda9');light.rim.position.set(1.81,2.91,-2.41);
const dressShadow=createContactShadows(2,{width:.170,depth:.245,opacity:.60,spreadHeight:.11});dressShadow.forEach(r=>sc.add(r.mesh));
const drive=raniDriver(B), mover=motionAudit();

const pinch={thumb:[.64979047,.04291730,.01408654,.14788251,-.52958411],
 index:[1.13390428,.25170392,.53143020,.45187948,.78508202],
 middle:[.43,.55,.26,.07,0],ring:[.61,.66,.31,.071,.079],little:[.65,.67,.34,.191,.019]};
const open={thumb:[.18,.17,.08,.03,-.083],index:[.39,.34,.20,.125,.137],middle:[.45,.43,.26,.059,0],ring:[.50,.45,.32,.065,.072],little:[.54,.47,.31,.117,.031]};
function authored(f){
 return {tug:pulse(f,0,8,15,23),easy:pulse(f,79,94,98,109),slip:pulse(f,37,49,55,72),
 set:pulse(f,112,132,151,170),strain:pulse(f,146,174,179,184),shock:pulse(f,181,187,193,204),
 strike:pulse(f,187,191,198,229),observe:pulse(f,203,220,262,281),sink:s(f,222,267)};
}
function body(f,S){
 const a=authored(f); const p=standingPose(B,f,{fps:30,seed:35}); B.root.position.set(-.023,0,.100);B.root.rotation.y=-.071;
 return {...p,frame:f,checkFloor:true,feet:{L:{z:.018,out:.037},R:{z:-.019,out:.033}},
  drop:.028+.018*a.set+.010*a.strain+.009*a.strike+.016*a.observe,
  travel:.065+.025*a.slip+.036*a.set+.019*a.strain-.027*a.shock+.006*a.observe,
  shift:.017-.019*a.tug+.028*a.slip-.037*a.easy+.034*a.set-.047*a.strain+.027*a.shock+.019*a.sink,
  tilt:.093+.052*a.set-.076*a.strain+.046*a.observe+.039*a.sink, twist:.025+.121*a.slip-.079*a.easy+.091*a.set-.128*a.strain-.12*a.shock+.043*a.sink,
  leanRoll:-.028*a.tug+.036*a.slip-.057*a.easy+.040*a.set-.052*a.strain+.053*a.shock-.043*a.sink,
  yaw:.050+.176*a.slip+.089*a.set-.074*a.strain+.013*a.shock-.268*a.observe+.075*a.sink,
  pitch:.218+.126*a.slip+.099*a.set+.039*a.strain-.065*a.shock+.157*a.observe+.067*a.sink,
  roll:-.025+.044*a.slip+.070*a.set-.036*a.strain+.064*a.shock-.056*a.observe-.061*a.sink,
  gaze:[-.06+.28*a.slip+.24*a.set-.13*a.shock+.13*a.observe,-.59-.08*a.set+.28*a.shock-.24*a.observe-.10*a.sink],
  blink:.79*g(f,29,2.3)+.95*g(f,119,2.3)+.95*g(f,242,2.7)+.80*g(f,327,2.9),
  smile:-.014,emotion:'neutral',asymmetry:0,
  face:{browLiftL:.26*a.slip-.62*a.strain+.96*a.shock+.44*a.strike-.26*a.sink,
   browLiftR:.16*a.slip-.68*a.strain+.99*a.shock+.34*a.strike-.57*a.sink,browTiltL:.27*a.strain-.22*a.shock+.47*a.sink,
   browTiltR:.37*a.strain-.30*a.shock+.55*a.sink,width:-.17*a.strain-.066*a.shock-.095*a.sink,pucker:.151*a.strain+.084*a.shock+.13*a.sink,
   jaw:.42*a.shock+.16*a.strike-.10*a.sink,cornerL:-.20*a.strain-.58*a.sink,cornerR:-.31*a.strain-.35*a.sink},
  arms:{L:{swing:.39,bend:.49,turn:.69-.13*a.tug+.10*a.strain-.10*a.shock,
   wave:.48-.14*a.easy-.13*a.shock-.09*a.sink,pitch:.16-.11*a.strain-.12*a.sink},
  R:{swing:.35,bend:.48,turn:.35+.19*a.slip+.16*a.strain+.30*a.strike,
   wave:.48-.15*a.easy-.07*a.strain+.09*a.strike,pitch:.09-.095*a.slip-.054*a.strain}}};
}
const release=(f,k)=>k==='L'?0:Math.max(s(f,181,187),pulse(f,37,46,54,70));
function pinShaper(f,k){
 const free=release(f,k);
 return Object.fromEntries(Object.entries(pinch).map(([name,p],j)=>{
  const s=p.map((q,i)=>lerp(q,open[name][i],free));
  if(j>1){s[0]+=.075*g(f,161+j*3,13)-.08*g(f,192+j,7);s[1]+=.046*g(f,175+j*4,13);}
  return [name,s];
 }));
}
function patch(h,name){
 const a=h.mesh.geometry.attributes,i=h.get(name+'Pad').id,p=V().fromBufferAttribute(a.position,i),n=V().fromBufferAttribute(a.normal,i),m=a.skinIndex.getX(i), ids=[],q=V(),j0=V();
 for(let j=0;j<a.position.count;j++){
  if(a.skinIndex.getX(j)!==m)continue;
  const delta=q.fromBufferAttribute(a.position,j).distanceToSquared(p);
  if(delta<.000020&&n.dot(j0.fromBufferAttribute(a.normal,j))>.66)ids.push([j,delta]);
 }
 return ids.sort((r,q)=>r[1]-q[1]).slice(0,12).map(q=>q[0]);
}
sc.updateMatrixWorld(true);drive(body(0,layout(0)));
const padsByHand=Object.fromEntries(Object.entries(rigs).map(([k,h])=>[k,Object.fromEntries(['thumb','index'].map(n=>[n,patch(h,n)]))]));
function centerPatch(h){return h.get('thumbPad').p.lerp(h.get('indexPad').p,.5);}
function wrist(k,f,S){
 const h=rigs[k],side=anat[k],a=authored(f),goal=S[k],k1=k==='R'?-1:1;
 const pole=k==='R'?V(-.443,1.002+.031*a.shock,.122-.061*a.strike):V(.462,1.015+.019*a.shock,.135-.027*a.strain);
 h.pose(pinShaper(f,k));
 for(let i=0;i<9;i++){
  const delta=goal.clone().sub(centerPatch(h));if(delta.lengthSq()<.0000000081)break;
  reachWrist(B,side,b['hand'+side].getWorldPosition(V()).addScaledVector(delta,.94),pole,.013);
  sc.updateMatrixWorld(true);
 }
 const thumb=h.get('thumbPad'),index=h.get('indexPad'),center=thumb.p.clone().lerp(index.p,.5),normal=thumb.p.clone().sub(index.p).normalize();
 return {h,goal,thumb,index,center,normal,gap:center.distanceTo(goal)};
}
function view(f,S){
 const shot=timeline.shots.find(q=>q.start<=f&&f<q.end)??timeline.shots.at(-1),u=clamp((f-shot.start)/(shot.end-shot.start),0,1);
 let look=V(),focus=V();
 if(shot.id==='hook'){
  cam.position.set(-.639-.025*u,1.384,1.538+.020*u);look.set(.012,1.158,.513);cam.fov=35.5;focus=V(.006,1.143,.537);
 }else if(shot.id==='strain-and-slip'){
  const k=s(f,178,218);cam.position.set(-.642+.063*u,1.499-.024*k,1.872+.040*k);look.set(.005,1.190-.083*k,.507+.070*k);
  cam.fov=42.7;focus=V(.032,1.104-.049*k,.536);
 }else{
  cam.position.set(-.533+.049*u,1.435,1.929-.031*u);look.set(.011,1.195,.509);cam.fov=41.4;focus=V(.024,1.317,.427);
 }
 const angle=new URLSearchParams(location.search).get('angle');
 if(angle==='side'){cam.position.set(-1.17,1.31,1.04);look.set(.010,1.08,.497);cam.fov=43.5;focus=V(.011,1.089,.490);}
 if(angle==='front'){cam.position.set(.09,1.39,1.60);look.set(.012,1.102,.510);cam.fov=39.2;focus=V(.018,1.105,.538);}
 cam.lookAt(look);cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
 light.look.focus=cam.position.distanceTo(focus);light.look.dof=.035;light.look.film=.116;light.look.vig=.10;
 light.look.inkStrength=.060;light.look.creaseStrength=.081;light.look.air=.003;light.look.halation=.11;light.look.exposure=1.04;
 return shot.id;
}
const counter=set.solids.find(x=>x.node===set.table);counter.name='island top';
function animate(f,mode){
 const S=prepared(layout(f)),p=body(f,S),issues=[];
 const plan=solveBody(B,drive,p);sc.updateMatrixWorld(true);
 const hands=Object.fromEntries(['R','L'].map(k=>[k,wrist(k,f,S)]));
 const frames=Object.fromEntries(['R','L'].map(k=>{
  const raw=hands[k], n=k==='R'&&(f>=184||f>=39&&f<=69)?S.N.clone().lerp(hands.L.normal,.18).normalize():raw.normal.clone();
  const rail=gripPlane(S,k,{normal:n}); rail.taperAngle=k==="L"?.34*s(f,270,285):0; return [k,rail];
 }));
 bag.sample(S,frames);chips.sample(f);const shot=view(f,S);
 for(let i=0;i<2;i++){const q=b['foot'+['L','R'][i]].getWorldPosition(V());dressShadow[i].place([q.x-.0017,.0021,q.z+.048],0);}
 if(mode==='audit'){
  issues.push(...plan,...inspectMeshSet(cast,[counter]));
  if(Number.isInteger(f))issues.push(...mover(cast,[counter],f,shot,30));
  for(const w of Object.values(hands))if(w.gap>.006)issues.push('wrist residual '+(1000*w.gap).toFixed(2)+' mm');
  let min=Infinity;for(const m of bag.all)if(m.visible)for(let j=0,jj=m.geometry.attributes.position;j<jj.count;j++)min=Math.min(min,jj.getY(j)-set.Y);
  if(min<.005)issues.push('wrapper y clearance only '+(min*1000).toFixed(2)+'mm');
  const c=chips.check(f);if(c.table!=null&&c.table<-.0034)issues.push('chip passed table'); 
  issues.push(...inspectHands(B),...inspectNeckline(B),...inspectMouth(B));
 }
 return {S,p,hands,frames,issues,shot};
}
function witness(o,k,negative=0){
 const P=o.frames[k], w=o.hands[k],c=P.center.clone().addScaledVector(P.side,negative),q=V(),raw={},probe=Object.keys(padsByHand[k]);
 for(const j of probe){
  const z=j==='thumb'?1:-1, ids=padsByHand[k][j], samples=[];
  for(const i of ids){
   w.h.mesh.getVertexPosition(i,q).applyMatrix4(w.h.mesh.matrixWorld).sub(c);
   const signed=z*q.dot(P.normal)-P.half,span=Math.hypot(Math.max(0,Math.abs(q.dot(P.side))-.0034),Math.max(0,Math.abs(q.dot(P.v))-.0075));
   samples.push(span>.00018?Math.hypot(Math.max(0,signed),span):signed);
  }
  samples.sort((a,b)=>a-b);
  const nn=w[j].n,axis=P.side;
  raw[j]={gapMM:samples[Math.floor(samples.length/3)]*1000,minGapMM:samples[0]*1000,angle:Math.atan2(nn.dot(P.normal),nn.dot(axis))};
 }
 return {pads:raw,anchorMM:w.center.clone().sub(c).toArray().map(x=>x*1000)};
}
window.sampleSceneContract=(f,ids)=>{
 const a=animate(f);return Object.fromEntries(ids.map(id=>[id,witness(a,id.includes('/R/')?'R':'L')]));
};
window.inspectFrame=(f)=>animate(f,'audit').issues;
window.samplePlants=()=>['L','R'].map(k=>({name:member.name,side:k,lift:B.plants?.[k]?.lift??0,
 point:b['foot'+k].getWorldPosition(V()).toArray(),distance:cam.position.distanceTo(b['foot'+k].getWorldPosition(V()))}));
window.snackDebug=(f)=>{
 const o=animate(f,'audit'),W=o.hands;
 return {frame:f,shot:o.shot,issues:o.issues,rights:witness(o,'R'),lefts:witness(o,'L'),negative:witness(o,'L',.035),stats:chips.check(f),
  tilt:o.S.tilt,torso:o.p.travel,wrists:Object.fromEntries(Object.entries(W).map(([k,w])=>[k,{gap:w.gap,thumb:w.thumb.p.toArray(),index:w.index.p.toArray(),goal:w.goal.toArray()}]))};
};
window.snackHalf=(f)=>{
 const o=animate(f,'audit'),table=set.Y,limits=[];
 for(const m of bag.all)if(m.visible){
  let min=Infinity;
  for(let i=0,a=m.geometry.attributes.position;i<a.count;i++)min=Math.min(min,a.getY(i)-table);
  limits.push({name:m.name,clearMM:min*1000});
 }
 return {f,issues:o.issues,front:(f<=36||f>=73&&f<=180)?witness(o,'R'):null,back:witness(o,'L'),limits,tilt:o.S.tilt,
  center:o.S.center.toArray(),anchorL:o.S.rawBack.toArray(),handR:o.hands.R.center.toArray(),handL:o.hands.L.center.toArray(),freeGapR:o.frames.R.center.distanceTo(o.hands.R.center),
  chips:chips.check(f)};
};
window.__snackV4={animate,bag,rigs,set,B,T,anat};
window.spillStrikes=chips.strikes;window.spillRest=chips.cs.map(({i,points})=>({i,p:points.at(-1).p.toArray()}));window.probeStats=film.stats;
window.renderFrame=(f,grade)=>{animate(f);fin.render(sc,cam,grade?{...light.look,...grade,exposure:light.look.exposure*(grade.exposure??1)}:light.look);};
window.ready=true;
