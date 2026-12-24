import * as T from './lib/three.module.js';
import { dressCast, inspectNeckline } from './cast-design.js';
import { loadActor } from './glb-actor.js';
import { motionAudit, inspectMeshSet, inspectBlocking, inspectLabels, inspectSightlines } from './stage-clearance.js';
import { inspectLocomotion } from './locomotion-audit.js';
import {filmLights} from './film-light.js';
import {artDirection} from './art-direction.js';
import {followThrough,garmentTrack} from './motion-dynamics.js';
import {performanceTrack,secondary,atmosphere} from './performance-layer.js';
import {stageLanes,solveBody} from './body-control.js';
import {stairFlight,studioActor} from './acting-studio.js';
import {studioWorld,rainResponse} from './studio-world.js';
import {reactionTrack} from './active-ragdoll.js';
import {jumpTrack} from './gravity.js';
import {inspectMouth} from './mouth-surface.js';
import { actingCue, validatePerformance } from './gesture.js';
import { standingPose, blinkAt, inspectHands, raniDriver, attentionPose, planWalk, walkProfile, naturalWalkPose } from './rani-motion.js';
import { planShot } from './camera-direction.js';
import { shoeShadows } from './contact-shadow.js';
import { createFinish } from './finish.js';
import { TIREDFOLKS_LIGHT_PRESETS, HAND_PRESETS, applyTiredfolksPreset } from './tiredfolks-presets.js';
import {loadTextiles} from './textile-maps.js';
import { storybookLight, animeOutline } from './anime-look.js';
import { createGhibliWorld } from './ghibli-env.js';

const width = Number(new URLSearchParams(location.search).get('w')) || 1080;
const height = Math.round(width * 16 / 9);
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(width, height, false);
document.body.appendChild(renderer.domElement);
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(34, width / height, .08, 140);
const actor0 = await loadActor(scene, './Bento-V15.glb');
const cast = [
  {name:'Bento-V15-0', actor:actor0, human:true}
];
const timeline=await (await fetch('./timeline.json')).json();
dressCast(cast,{original:timeline.design==='original',wardrobe:timeline.wardrobe});
const lightPreset=timeline.lightPreset?TIREDFOLKS_LIGHT_PRESETS[timeline.lightPreset]:null;
if(timeline.lightPreset&&!lightPreset)throw Error('Unknown timeline.lightPreset: '+timeline.lightPreset);
const mood=lightPreset?.mood??timeline.mood??'golden';
window.handPresets=HAND_PRESETS;
const spacing = .92;
for (const [i,{actor}] of cast.entries()) {
  actor.root.position.x = (i - (cast.length-1)/2) * spacing;
}


const world = createGhibliWorld(scene, { mood,weather:timeline.weather,interior:timeline.set==='loft',seed:timeline.seed??0,landmark:timeline.landmark??'cottage' });
await loadTextiles(cast,renderer);
const lightingRig = storybookLight(scene, renderer, { mood });
const {finish,look}=lightingRig;
if(timeline.lightPreset)applyTiredfolksPreset(timeline.lightPreset,{scene,renderer,hemi:lightingRig.fill,key:lightingRig.key,rim:lightingRig.rim,look});
for (const {actor} of cast) {
  finish(actor.root,{bands:4});
  animeOutline(actor.root, { thickness: .00145, color: look.ink });
}
const post = createFinish(renderer,width,height);
for (const member of cast) {
  if (!member.human) {
    const bounds = new T.Box3().setFromObject(member.actor.root);
    member.height = bounds.max.y-member.actor.root.position.y;
  }
}
const humans = cast.filter(member => member.human);

const environment=studioWorld(scene,timeline,world,look);


const paintFrame=artDirection(scene,world,lightingRig,timeline);
const lightPass=filmLights(scene,world,lightingRig,environment,humans,{...timeline,quality:width<=540?"draft":timeline.quality});
window.probeStats=lightPass.stats;
const drivers = humans.map(({actor}) => {
  return {drive:raniDriver(actor),raise:walkProfile(actor).armRelax};
});
const acting=humans.map(member=>studioActor(scene,member,timeline));
stageLanes(humans,timeline,[...environment.blockers,...acting.flatMap(a=>a.blocks),...world.blockers]);
function anchors() {
  const subjects = {};
  for (const {actor,name,human,height} of cast) {
    const point = (node,x,y,z) => node.localToWorld(new T.Vector3(x,y,z)).toArray();
    const head = human ? actor.bones.head : actor.root;
    subjects[name] = {object:head,point:point(head,0,human ? .19 : height*.72,.12),face:true};
    if (human) {
      for (const side of ['L','R']) {
        subjects[name+'-hand'+side] = {point:point(actor.bones['hand'+side],0,-.08,0)};
      }
    }
    for (const side of [-1,1]) {
      subjects[name+'-top'+side] = {point:point(head,.27*side,human ? .54 : height,0)};
      subjects[name+'-base'+side] = {point:point(actor.root,.32*side,0,0)};
    }
  }
  return subjects;
}
function coverageFor(direction,frame){
 const points=anchors();
 if(frame!=null)for(const [i,{name,actor}] of humans.entries()){
   if(!walks[i])continue;
   const pose=naturalWalkPose({...walks[i],f:frame});
   const scale=actor.profile?.scale??1;
   const delta=new T.Vector3(pose.shift,-pose.drop,pose.travel).multiplyScalar(scale)
     .applyMatrix3(new T.Matrix3().setFromMatrix4(actor.root.matrixWorld));
   for(const [key,a] of Object.entries(points)){
     if(key!==name&&!key.startsWith(name+'-'))continue;
     a.point=new T.Vector3(...a.point).add(delta).toArray();
   }
 }
 if(direction.hand){
  const id=direction.focus??cast[0].name
  if(!['L','R'].includes(direction.hand)||!points[id+'-hand'+direction.hand])throw Error('Invalid hand insert')
  const [x,y,z]=points[id+'-hand'+direction.hand].point
  return {[id]:{point:[x,y,z]},edgeL:{point:[x-.216,y,z]},edgeR:{point:[x+.216,y,z]},
   top:{point:[x,y+.28,z]},base:{point:[x,y-.26,z]}}
 }
 if(!direction.portrait)return points;
 const id=direction.focus??cast[0].name,face=points[id];
 if(!face?.face)throw Error('Portrait requires a human focus');
 const [x,y,z]=face.point;
 const focusPoints={};
 for(const key of direction.rack??[]){
   if(!points[key])throw Error('Unknown rack focus '+key);
   focusPoints[key]=points[key];
 }
 return {...focusPoints,[id]:face,forehead:{point:[x,y+.41,z]},chest:{point:[x,y-.65,z]},
   left:{point:[x-.32,y,z]},right:{point:[x+.32,y,z]}};
}
const solids = world.solids; // Register opaque meshes along the camera path before planning.
const props = []; // Register moving foreground props with a world radius.
scene.updateMatrixWorld(true);
// A crossing spans cuts so the support phase never restarts at an edit.
validatePerformance(timeline,humans.map(h=>h.name));
const walks=humans.map(({actor,name},i)=>{
  const spec=timeline.walks?.[name]??timeline.walks?.all;
  if(!spec)return null;
  const startFrame=spec.startFrame??i*4;
  const frames=spec.frames??timeline.frames-1-startFrame;
  return planWalk(actor,{lead:i%2?'L':'R',...spec,startFrame,frames,fps:timeline.fps});
});
const tracks=humans.map((h,i)=>performanceTrack(h,timeline,walks[i],i));
const hems=humans.map((member,i)=>garmentTrack(member,timeline,walks[i]));
const deform=humans.map(h=>secondary(h.actor));
const weatherLight=atmosphere(scene,timeline,humans);
const surfaces=walks.map((plan,i)=>stairFlight(scene,humans[i].actor,plan)).filter(Boolean);
const contactLight=shoeShadows(scene,humans,{floorAt:(x,z)=>surfaces.reduce((v,at)=>Math.max(v,at(x,z)),.013)});
const wetSteps=rainResponse(scene,humans,timeline,walks,naturalWalkPose);
const jumps=humans.map(({actor,name},i)=>jumpTrack(timeline.jumps?.[name]??timeline.jumps?.all,walks[i],timeline,actor.profile?.scale??1));
const reactions=humans.map(({actor,name},i)=>reactionTrack(actor,timeline.reactions?.[name]??timeline.reactions?.all,
  {...timeline,jumps:timeline.jumps?.[name]??timeline.jumps?.all},walks[i],timeline.acting?.[name]??timeline.acting?.all));
let priorYaw;
const beats=timeline.shots.map(({start,end,direction={}},i)=>{
  if(start!==(timeline.shots[i-1]?.end??0)||end<=start) throw Error('Invalid shot '+i);
  const intent=direction.intent??(i===0?'establish':i===timeline.shots.length-1?'farewell':'dialogue');
  const shot=cast.length ? planShot(camera,walks.some(Boolean)?
    [0,.25,.5,.75,1].map(t=>coverageFor(direction,Math.round(start+t*(end-1-start)))):[coverageFor(direction)],{
  blockers:solids,previousYaw:direction.cutVariation?priorYaw:undefined,autoRepair:direction.autoRepair??(direction.arc==null&&direction.dolly==null),
  intent,side:direction.side??1,angles:direction.angles??[-24,-12,-36,16,28],
  ...Object.fromEntries(['fov','arc','elevation','dolly','lead','margin'].filter(k=>direction[k]!=null).map(k=>[k,direction[k]])), focusOn:direction.focus??cast[0].name, minDistance:direction.minDistance??(direction.hand?1:direction.portrait?1.15:3.1)
  }) : null;
  priorYaw=shot?.yaw;
  return {start,end,shot,direction};
});

window.exposureShots=timeline.shots.filter(s=>s.direction?.autoExposure===true).map(({start,end})=>({start,end}));
window.cameraReview=beats.map(({start,end,shot})=>({start,end,yaw:shot?.yaw,score:shot?.score,repaired:shot?.repaired,candidates:shot?.tried}));
function directPose(i,frame){
    const fps=timeline.fps, seconds=frame/fps;
    const base=walks[i]?naturalWalkPose({...walks[i],f:frame}):standingPose(humans[i].actor,frame,{fps,index:i,seed:timeline.seed});
    const pose=jumps[i](tracks[i](base,frame),frame);
    pose.blink=Math.max(pose.blink??0,blinkAt(seconds,i));
    const cues=timeline.acting?.[humans[i].name]??timeline.acting?.all;
    const cue=cues?.find(c=>frame>=c.start&&frame<c.end);
    let focus=cue?.lookAt;
    if(cue?.lookAtActor){
      const j=humans.findIndex(h=>h.name===cue.lookAtActor);
      if(j<0)throw Error('Missing eyeline partner');
      const partner=humans[j].actor,plan=walks[j];
      const travel=plan?naturalWalkPose({...plan,f:frame}).travel:0;
      const scale=partner.profile?.scale??1;
      focus=partner.root.localToWorld(new T.Vector3(0,1.4*scale,travel*scale+.16)).toArray();
    }
    const target = walks[i]?humans[i].actor.root.localToWorld(new T.Vector3(.09,walks[i].jog?1.04:1.29,(pose.travel??0)*(humans[i].actor.profile?.scale??1)+2.85)):new T.Vector3(.32,1.57,1.8);
    const directed=attentionPose(humans[i].actor,pose,target,seconds*30,{start:18,delay:i*9,reactionSmile:0});
    if(focus){
      // An explicit cue can start before the idle attention delay.
      const t=Math.min(frame-cue.start,cue.end-1-frame);
      const span=Math.min((cue.end-cue.start-1)*.5,.42*fps);
      const weight=span>0?T.MathUtils.clamp(t/span,0,1):1;
      const turn=attentionPose(humans[i].actor,pose,new T.Vector3(...focus),weight*1.38,{duration:1});
      const blend=T.MathUtils.smootherstep(weight,0,.55);
      for(const key of ['yaw','pitch','twist','tilt'])directed[key]=T.MathUtils.lerp(directed[key],turn[key],blend);
      directed.gaze=turn.gaze.map((v,j)=>T.MathUtils.lerp(directed.gaze[j],v,blend));
    }
    const result=actingCue(directed,cues,frame,fps);
    if(walks[i]?.jog&&!focus){
      const effort=result.recovery??0;
      const breath=result.inhale??0;
      result.pitch+=effort*.19;
      result.tilt+=effort*.046;
      result.roll=(result.roll??0)+.035*effort;
      result.smile=0;
      if(!cue?.face)result.face={...result.face,squint:.35*effort,eyeY:-.44*effort,
        browLiftL:.19*effort,browLiftR:.13*effort,jaw:.36*effort+.14*breath,cornerL:-.21*effort,cornerR:-.17*effort};
      if(!cue?.emotion&&effort>.05){result.emotion='tired';result.expressionWeight=effort}
    }
    return result;
}
const loops=humans.map((_,i)=>followThrough(timeline,f=>directPose(i,f)));
function stageFrame(frame) {
  const issues = [];
  const blockers = [...world.blockers], contacts = [], extra = [], labels = [], faces = [];
  world.update(frame/timeline.fps);
  environment.update(frame/timeline.fps);
  blockers.push(...environment.blockers,...acting.flatMap(s=>s.blocks));
  // Replace this idle beat with the shot poses and register its contacts.
  for (const [i,{drive,raise}] of drivers.entries()) {
    const animated=directPose(i,frame);
    issues.push(...solveBody(humans[i].actor,drive,acting[i].pose(reactions[i](animated,frame),frame)));
  }
  scene.updateMatrixWorld(true);
  const {start,end,shot,direction}=beats.find(b=>frame>=b.start&&frame<b.end);
  const wind=weatherLight(frame,direction);
  deform.forEach((apply,i)=>apply(frame/timeline.fps,wind,hems[i](frame)));
  for(const [i,performer] of acting.entries())issues.push(...performer.update(frame,wind,loops[i](frame)));
  contactLight();
  wetSteps(frame);
  for(const [i,a] of acting.entries())for(const r of a.gripReport){
    if(!Number.isFinite(r.gapMM)||Math.abs(r.gapMM)>1.5)
      issues.push(humans[i].name+' '+r.side+' '+r.kind+' contact '+r.gapMM+' mm');
  }
  if (shot) {
    const view = shot.apply(camera,coverageFor(direction),(frame-start)/Math.max(1,end-start-1));
    issues.push(...view.issues);
    environment.grade(direction,(frame-start)/Math.max(1,end-start-1),view,camera,anchors());
    paintFrame(frame,direction);
    lightPass(frame,direction,camera);
  }
  return {issues, blockers, contacts, extra, labels, faces};
}

// Strict opt-in: bind actual staged/posed witnesses to scene-contract.json IDs.
const sceneContractWitnesses=Object.create(null);
window.sampleSceneContract=(frame,ids)=>{
  stageFrame(frame);
  scene.updateMatrixWorld(true);
  return Object.fromEntries(ids.filter(id=>Object.hasOwn(sceneContractWitnesses,id))
    .map(id=>[id,sceneContractWitnesses[id](frame)]));
};
window.gripContacts=()=>acting.flatMap((a,i)=>a.gripReport.map(r=>({...r,actor:humans[i].name})));
window.samplePlants = () => humans.flatMap(({name,actor}) =>
  Object.entries(actor.plants||{}).map(([side,{lift}])=>({
    name,side,lift,point:actor.bones['foot'+side].getWorldPosition(new T.Vector3()).toArray(),
    distance:camera.position.distanceTo(actor.root.getWorldPosition(new T.Vector3()))
  })));
const inspectMotion=motionAudit();
const checkLocomotion=inspectLocomotion();
let priorPlants=new Map(),priorFrame=-2;
window.inspectFrame = frame => {
  const {issues,blockers,contacts,extra,labels,faces} = stageFrame(frame);
  const shot=timeline.shots.find(s=>frame>=s.start&&frame<s.end);
  const current=new Map();
  for(const {name,side,lift,point} of window.samplePlants()){
    const key=name+'/'+side;
    if(Math.abs(lift)>.00001)continue;
    current.set(key,point);
    const prev=priorPlants.get(key);
    if(prev&&frame===priorFrame+1&&Math.hypot(...point.map((x,i)=>x-prev[i]))>.004)issues.push(key+' planted ankle drift');
  }
  priorPlants=current;priorFrame=frame;
  for(const {actor,name} of humans){
    issues.push(...[...inspectMouth(actor), ...inspectNeckline(actor), ...inspectHands(actor,actor.palmTargets)].map(issue=>name+' '+issue));
  }
  return [...issues, ...checkLocomotion(humans,frame,shot,timeline.fps), ...inspectMotion(humans,blockers,frame,shot,timeline.fps), ...inspectMeshSet(cast,blockers), ...inspectBlocking({humans,blockers,contacts,extra}), ...inspectLabels(camera,labels,faces),
    ...inspectSightlines(camera,humans,props)];
};
window.captureCinema=async(includeSet=true)=> (await import('./cinema-bridge.js')).captureCinema(renderer,scene,camera,cast,look,includeSet);
window.renderFrame = (frame,grade) => {
  const frameLook=()=>({...look,...grade,exposure:(look.exposure??1)*(grade?.exposure??1)});
  const temporal=timeline.temporal===true&&frame>0&&!timeline.shots.some(s=>s.start===frame);
  if(temporal){
    stageFrame(frame-1);
    camera.setViewOffset(width,height,.33,-.33,width,height);
    try{post.render(scene,camera,{...frameLook(),historyPass:true})}
    finally{camera.clearViewOffset()}
  }
  stageFrame(frame);
  post.render(scene,camera,{...frameLook(),temporal});
};
window.ready = true;
