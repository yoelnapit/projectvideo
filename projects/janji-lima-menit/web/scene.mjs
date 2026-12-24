import * as T from './lib/three.module.js';
import { dressCast, inspectNeckline } from './cast-design.js';
import { loadActor } from './glb-actor.js';
import { motionAudit, inspectMeshSet, inspectBlocking, inspectLabels, inspectSightlines } from './stage-clearance.js';
import {filmLights} from './film-light.js';
import {artDirection} from './art-direction.js';
import {garmentTrack} from './motion-dynamics.js';
import {performanceTrack,secondary,atmosphere} from './performance-layer.js';
import {stageLanes,solveBody} from './body-control.js';
import {stairFlight,studioActor} from './acting-studio.js';
import {studioWorld, box, tube, material, glow} from './studio-world.js';
import {reactionTrack} from './active-ragdoll.js';
import {jumpTrack} from './gravity.js';
import {inspectMouth} from './mouth-surface.js';
import { actingCue, validatePerformance } from './gesture.js';
import { standingPose, blinkAt, inspectHands, raniDriver, attentionPose, planWalk, walkProfile, naturalWalkPose } from './rani-motion.js';
import { planShot } from './camera-direction.js';
import { shoeShadows } from './contact-shadow.js';
import { createFinish } from './finish.js';
import { storybookLight, animeOutline } from './anime-look.js';
import { createGhibliWorld } from './ghibli-env.js';

const width = Number(new URLSearchParams(location.search).get('w')) || 1080;
const height = Math.round(width * 16 / 9);
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(width, height, false);
document.body.appendChild(renderer.domElement);
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(34, width / height, .08, 140);
const actor0 = await loadActor(scene, './Bento-V7.glb');
const actor1 = await loadActor(scene, './Raka.glb');
const cast = [
  {name:'Bento-V7-0', actor:actor0, human:true},
  {name:'Raka-1', actor:actor1, human:true}
];
const timeline=await (await fetch('./timeline.json')).json();
dressCast(cast,{original:timeline.design==='original',wardrobe:timeline.wardrobe});
const mood=timeline.mood??'night';

// Night study staging:
// - Bento starts on the right watching Raka, facing -X to walk calmly toward the desk lamp at frame 360.
// - Raka stands beside the left study desk facing toward the laptop / 3/4 toward camera.
actor0.root.position.set(1.18, 0, -0.34);
actor0.root.rotation.y = -Math.PI * 0.5;
actor1.root.position.set(-0.18, 0, -0.62);
actor1.root.rotation.y = -0.38;

const world = createGhibliWorld(scene, { mood,weather:timeline.weather,interior:timeline.set==='loft',seed:timeline.seed??0,landmark:timeline.landmark??'none' });
const lightingRig = storybookLight(scene, renderer, { mood });
const {finish,look}=lightingRig;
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

// --- Custom Night Study Props for "Janji Lima Menit" ---
const studyGroup = new T.Group();
scene.add(studyGroup);
const studyBlockers = [];
const regSolid = (obj, name) => {
  obj.geometry.computeBoundingBox();
  const {min, max} = obj.geometry.boundingBox;
  studyBlockers.push({node: obj, name, min: min.toArray(), max: max.toArray()});
  return obj;
};

const oakMat = material('#7b4d32', 0.78);
const darkMetal = material('#28252d', 0.45, 0.55);
const brassMat = material('#c89a52', 0.36, 0.65);
const ceramicMat = material('#d8d2c6', 0.42);
const teaMat = material('#5a3921', 0.25);

// Study desk (left-midground, clear of Raka at x=-0.18, z=-0.62)
const deskX = -1.08, deskZ = -0.64;
const deskTop = regSolid(box(studyGroup, oakMat, deskX, 0.74, deskZ, 0.86, 0.05, 0.56), 'study desk');
for (const lx of [-0.37, 0.37]) {
  for (const lz of [-0.22, 0.22]) {
    regSolid(box(studyGroup, darkMetal, deskX + lx, 0.3575, deskZ + lz, 0.045, 0.715, 0.045), 'desk leg');
  }
}

// Laptop on desk (hinged lid closes during Shot 8: frames 645..705)
const laptop = new T.Group();
laptop.position.set(deskX + 0.04, 0.766, deskZ + 0.02);
laptop.rotation.y = 0.52;
studyGroup.add(laptop);
box(laptop, darkMetal, 0, 0.01, 0, 0.33, 0.018, 0.23); // base
const kbMat = material('#3a3e49', 0.6);
box(laptop, kbMat, 0, 0.021, 0.01, 0.28, 0.004, 0.12);
const lidPivot = new T.Group();
lidPivot.position.set(0, 0.018, -0.11);
laptop.add(lidPivot);
box(lidPivot, darkMetal, 0, 0.11, 0, 0.33, 0.22, 0.012);
// Canvas-painted code editor screen so the laptop reads crisply in Shot 2
const screenCanvas = document.createElement('canvas');
screenCanvas.width = 512; screenCanvas.height = 320;
const sctx = screenCanvas.getContext('2d');
sctx.fillStyle = '#141e30'; sctx.fillRect(0, 0, 512, 320);
sctx.fillStyle = '#1e2c44'; sctx.fillRect(0, 0, 512, 26);
sctx.fillStyle = '#ff6b6b'; sctx.beginPath(); sctx.arc(16, 13, 5, 0, Math.PI*2); sctx.fill();
sctx.fillStyle = '#ffd166'; sctx.beginPath(); sctx.arc(34, 13, 5, 0, Math.PI*2); sctx.fill();
sctx.fillStyle = '#06d6a0'; sctx.beginPath(); sctx.arc(52, 13, 5, 0, Math.PI*2); sctx.fill();
const codeLines = [
  ['#80caff', 34, 58, 120], ['#d4e4ff', 164, 58, 180],
  ['#ffd6a5', 56, 86, 95], ['#a3d9a5', 162, 86, 210],
  ['#d4e4ff', 56, 114, 155], ['#80caff', 222, 114, 90],
  ['#a3d9a5', 56, 142, 240],
  ['#d4e4ff', 34, 170, 70],
  ['#c9d8f0', 34, 214, 140], ['#80caff', 184, 214, 110],
];
for (const [col, x, y, w] of codeLines) {
  sctx.fillStyle = col;
  sctx.fillRect(x, y, w, 10);
}
sctx.fillStyle = '#e8f4ff'; sctx.fillRect(302, 210, 4, 18); // blinking cursor hint
const screenTex = new T.CanvasTexture(screenCanvas);
screenTex.colorSpace = T.SRGBColorSpace;
const screenMat = new T.MeshBasicMaterial({map: screenTex, color: 0xffffff});
const screenMesh = box(lidPivot, screenMat, 0, 0.11, 0.008, 0.295, 0.185, 0.004);
const screenLight = new T.PointLight(0x9ecaff, 0.85, 2.1);
screenLight.position.set(deskX + 0.08, 0.96, deskZ + 0.16);
scene.add(screenLight);

// Cold tea mug (no steam!)
const mugX = deskX - 0.25, mugZ = deskZ + 0.13;
tube(studyGroup, ceramicMat, mugX, 0.815, mugZ, 0.046, 0.095);
tube(studyGroup, teaMat, mugX, 0.852, mugZ, 0.039, 0.008);
// Saucer
tube(studyGroup, ceramicMat, mugX, 0.768, mugZ, 0.064, 0.01);

// Small brass desk lamp (switches OFF at frame 510 in Shot 6!)
const lampX = deskX + 0.29, lampZ = deskZ - 0.14;
tube(studyGroup, brassMat, lampX, 0.778, lampZ, 0.065, 0.024); // base
const switchButton = box(studyGroup, material('#d9534f', 0.4), lampX + 0.028, 0.794, lampZ + 0.022, 0.022, 0.014, 0.022);
const stem = new T.Mesh(new T.CylinderGeometry(0.01, 0.012, 0.28, 12), brassMat);
stem.position.set(lampX - 0.012, 0.92, lampZ);
stem.rotation.z = 0.08;
studyGroup.add(stem);
const shadeMat = glow('#ffcf86');
const lampShade = new T.Mesh(new T.ConeGeometry(0.095, 0.12, 18), shadeMat);
lampShade.position.set(lampX - 0.032, 1.07, lampZ + 0.01);
lampShade.rotation.z = 0.22;
studyGroup.add(lampShade);
const bulbMat = glow('#fff7d6');
const bulb = new T.Mesh(new T.SphereGeometry(0.026, 12, 10), bulbMat);
bulb.position.set(lampX - 0.04, 1.02, lampZ + 0.015);
studyGroup.add(bulb);
const deskLampLight = new T.PointLight(0xffcb82, 3.2, 4.4, 1.5);
deskLampLight.position.set(lampX - 0.08, 1.04, lampZ + 0.1);
scene.add(deskLampLight);

// Soft blue moonlight streaming through the back loft window
const moonLight = new T.DirectionalLight(0x8bb8ff, 0.95);
moonLight.position.set(-0.6, 2.8, -5.0);
moonLight.target.position.set(0, 0.8, -0.4);
scene.add(moonLight);
scene.add(moonLight.target);

// Wall clock showing 00:12 (past midnight)
const clockCanvas = document.createElement('canvas');
clockCanvas.width = 256; clockCanvas.height = 256;
const cctx = clockCanvas.getContext('2d');
cctx.fillStyle = '#f2ede2'; cctx.beginPath(); cctx.arc(128,128,120,0,Math.PI*2); cctx.fill();
cctx.strokeStyle = '#2d252b'; cctx.lineWidth = 10; cctx.stroke();
for (let i = 0; i < 12; i++) {
  const a = i * Math.PI / 6;
  cctx.beginPath();
  cctx.moveTo(128 + Math.cos(a)*92, 128 + Math.sin(a)*92);
  cctx.lineTo(128 + Math.cos(a)*106, 128 + Math.sin(a)*106);
  cctx.lineWidth = i % 3 === 0 ? 7 : 3;
  cctx.stroke();
}
// Hour hand ~12:12, minute hand pointing near 12-minute mark
cctx.strokeStyle = '#1f1a20'; cctx.lineWidth = 8;
cctx.beginPath(); cctx.moveTo(128,128); cctx.lineTo(128 + 8, 128 - 54); cctx.stroke();
cctx.lineWidth = 5;
cctx.beginPath(); cctx.moveTo(128,128); cctx.lineTo(128 + 72, 128 - 32); cctx.stroke();
const clockTex = new T.CanvasTexture(clockCanvas);
clockTex.colorSpace = T.SRGBColorSpace;
const clockFace = new T.Mesh(new T.CylinderGeometry(0.18, 0.18, 0.03, 28), new T.MeshStandardMaterial({map: clockTex, roughness: 0.5}));
clockFace.rotation.x = Math.PI / 2;
clockFace.position.set(1.92, 1.98, -2.23);
studyGroup.add(clockFace);

// Apply subtle anime cel finish + ink outlines to solid study props
finish(studyGroup, {bands: 3});
animeOutline(studyGroup, { thickness: 0.0014, color: look.ink });

const paintFrame=artDirection(scene,world,lightingRig,timeline);
const lightPass=filmLights(scene,world,lightingRig,environment,humans,{...timeline,quality:width<=540?"draft":timeline.quality});
window.probeStats=lightPass.stats;
const drivers = humans.map(({actor}) => {
  return {drive:raniDriver(actor),raise:walkProfile(actor).armRelax};
});
const acting=humans.map(member=>studioActor(scene,member,timeline));
stageLanes(humans,timeline,[...environment.blockers,...studyBlockers,...acting.flatMap(a=>a.blocks),...world.blockers]);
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
const solids = [...world.solids];
const props = [];
scene.updateMatrixWorld(true);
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
  ...Object.fromEntries(['fov','arc','elevation','dolly','lead','margin'].filter(k=>direction[k]!=null).map(k=>[k,direction[k]])), focusOn:direction.focus??cast[0].name, minDistance:direction.minDistance??(direction.portrait?1.15:3.1)
  }) : null;
  priorYaw=shot?.yaw;
  return {start,end,shot,direction};
});

window.exposureShots=timeline.shots.filter(s=>s.direction?.autoExposure===true).map(({start,end})=>({start,end}));
window.cameraReview=beats.map(({start,end,shot})=>({start,end,yaw:shot?.yaw,score:shot?.score,repaired:shot?.repaired,candidates:shot?.tried}));

function updateStoryProps(frame) {
  // Desk lamp switches OFF smoothly right at frame 510 during Shot 6
  const lampOn = frame < 510;
  deskLampLight.intensity = lampOn ? 3.2 : 0.0;
  shadeMat.color.set(lampOn ? '#ffcf86' : '#5e5043');
  bulbMat.color.set(lampOn ? '#fff7d6' : '#6f6a62');
  switchButton.position.y = lampOn ? 0.794 : 0.788;
  moonLight.intensity = lampOn ? 0.85 : 1.75;

  // Laptop lid stays open with glowing screen until Shot 8 (frames 655..705), then closes gently
  const closeT = T.MathUtils.clamp((frame - 655) / 48, 0, 1);
  const easedClose = T.MathUtils.smootherstep(closeT, 0, 1);
  lidPivot.rotation.x = T.MathUtils.lerp(-0.22, Math.PI * 0.49, easedClose);
  screenMat.color.set(closeT > 0.65 ? '#202634' : '#ffffff');
  screenLight.intensity = T.MathUtils.lerp(0.85, 0.0, closeT);
}

function stageFrame(frame) {
  const issues = [];
  const blockers = [...world.blockers];
  const contacts = [], extra = [], labels = [], faces = [];
  world.update(frame/timeline.fps);
  environment.update(frame/timeline.fps);
  updateStoryProps(frame);
  blockers.push(...environment.blockers, ...studyBlockers, ...acting.flatMap(s=>s.blocks));

  for (const [i,{drive}] of drivers.entries()) {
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
    const target = i === 0 ? new T.Vector3(-0.18, 1.48, -0.62) : new T.Vector3(-0.98, 0.94, -0.62);
    const directed=attentionPose(humans[i].actor,pose,target,seconds*30,{start:18,delay:i*9,reactionSmile:0});
    if(focus){
      const t=Math.min(frame-cue.start,cue.end-1-frame);
      const span=Math.min((cue.end-cue.start-1)*.5,.42*fps);
      const weight=span>0?T.MathUtils.clamp(t/span,0,1):1;
      const turn=attentionPose(humans[i].actor,pose,new T.Vector3(...focus),weight*1.38,{duration:1});
      const blend=T.MathUtils.smootherstep(weight,0,.55);
      for(const key of ['yaw','pitch','twist','tilt'])directed[key]=T.MathUtils.lerp(directed[key],turn[key],blend);
      directed.gaze=turn.gaze.map((v,j)=>T.MathUtils.lerp(directed.gaze[j],v,blend));
    }
    issues.push(...solveBody(humans[i].actor,drive,acting[i].pose(reactions[i](actingCue(directed,cues,frame,fps),frame),frame)));
  }
  scene.updateMatrixWorld(true);
  const {start,end,shot,direction}=beats.find(b=>frame>=b.start&&frame<b.end);
  const wind=weatherLight(frame,direction);
  deform.forEach((apply,i)=>apply(frame/timeline.fps,wind,hems[i](frame)));
  for(const performer of acting)issues.push(...performer.update(frame,wind));
  contactLight();

  if (direction.customCamera === 'deskInsert') {
    const p = (frame - start) / Math.max(1, end - start - 1);
    camera.fov = 34;
    camera.position.set(T.MathUtils.lerp(0.02, -0.18, p), 1.24, T.MathUtils.lerp(0.42, 0.24, p));
    camera.lookAt(deskX - 0.02, 0.86, deskZ + 0.02);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    environment.grade(direction, p, {focus: camera.position.distanceTo(new T.Vector3(deskX, 0.86, deskZ))}, camera, anchors());
    paintFrame(frame, direction);
    lightPass(frame, direction, camera);
  } else if (direction.customCamera === 'lampSwitch') {
    const p = (frame - start) / Math.max(1, end - start - 1);
    camera.fov = 32;
    camera.position.set(T.MathUtils.lerp(0.24, 0.14, p), 1.18, T.MathUtils.lerp(0.18, 0.02, p));
    camera.lookAt(lampX - 0.02, 0.90, lampZ + 0.02);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    environment.grade(direction, p, {focus: camera.position.distanceTo(new T.Vector3(lampX, 0.90, lampZ))}, camera, anchors());
    paintFrame(frame, direction);
    lightPass(frame, direction, camera);
  } else if (shot) {
    const view = shot.apply(camera,coverageFor(direction),(frame-start)/Math.max(1,end-start-1));
    issues.push(...view.issues);
    environment.grade(direction,(frame-start)/Math.max(1,end-start-1),view,camera,anchors());
    paintFrame(frame,direction);
    lightPass(frame,direction,camera);
  }
  return {issues, blockers, contacts, extra, labels, faces};
}

window.samplePlants = () => humans.flatMap(({name,actor}) =>
  Object.entries(actor.plants||{}).map(([side,{lift}])=>({
    name,side,lift,point:actor.bones['foot'+side].getWorldPosition(new T.Vector3()).toArray(),
    distance:camera.position.distanceTo(actor.root.getWorldPosition(new T.Vector3()))
  })));
const inspectMotion=motionAudit();
let priorPlants=new Map(),priorFrame=-2;
window.inspectFrame = frame => {
  const {issues,blockers,contacts,extra,labels,faces} = stageFrame(frame);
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
  return [...issues, ...inspectMotion(humans,blockers,frame,timeline.shots.find(s=>frame>=s.start&&frame<s.end),timeline.fps), ...inspectMeshSet(cast,blockers), ...inspectBlocking({humans,blockers,contacts,extra}), ...inspectLabels(camera,labels,faces),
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
