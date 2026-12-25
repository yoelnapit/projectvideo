import { buildCharacter } from "./character.mjs";
import { copyFile, mkdir, writeFile, readFile, link } from 'node:fs/promises';
import { designWarnings } from '../engine/cast-design.js';
import { checkRig } from './check-rig.mjs';
import { existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const prepareCli = fileURLToPath(new URL('./prepare.mjs', import.meta.url));

const castMap = {
  hana: 'characters/humans/models/Hana.glb',
  sora: 'characters/humans/models/Sora.glb',
  raka: 'characters/humans/models/Raka.glb',
  ibu: 'characters/humans/models/Ibu.glb',
  ari: 'characters/humans/models/Ari.glb',
  budi: 'characters/humans/models/Budi-V2.glb',
  'budi-v2': 'characters/humans/models/Budi-V2.glb',
  reza: 'characters/humans/models/Reza-V9.glb',
  'reza-v9': 'characters/humans/models/Reza-V9.glb',
  'reza-v8': 'characters/humans/models/Reza-V8.glb',
  bento: 'characters/humans/models/Bento-V15.glb',
  'bento-v15': 'characters/humans/models/Bento-V15.glb',
  'bento-v12': 'characters/humans/models/Bento-V12.glb',
  'bento-v11': 'characters/humans/models/Bento-V11.glb',
  'bento-v10': 'characters/humans/models/Bento-V10.glb',
  'bento-v9': 'characters/humans/models/Bento-V9.glb',
  'bento-v7': 'characters/humans/models/Bento-V7.glb',
  'bento-v1': 'characters/humans/models/Bento.glb',
  rani: 'characters/humans/models/Rani-16.2.glb',
  'rani-16.2': 'characters/humans/models/Rani-16.2.glb',
  'rani-v4': 'characters/humans/models/Rani-v4.glb',
  miso: 'characters/pets/models/Miso.glb',
  biscuit: 'characters/pets/models/Biscuit.glb',
  frost: 'characters/pets/models/Frost.glb',
};

function parseArgs(argv) {
  const [slug, ...rest] = argv;
  if (!slug || !/^[\w-]+$/.test(slug)) {
    throw Error('Usage: node new-project.mjs <slug> [--style 3d|anime-3d] [--cast Rani,Miso] [--root <dir>] [--scene-contract]');
  }
  let style = 'anime-3d', sceneContract = false, hardlink = true;
  let cast = ['Hana','Sora'];
  let baseRoot = root;
  for (let i = 0; i < rest.length; i++) {
    const flag = rest[i];
    if (flag === '--style') style = rest[++i];
    else if (flag === '--cast') cast = (rest[++i] || '').split(',').map(s => s.trim()).filter(Boolean);
    else if (flag === '--root') baseRoot = path.resolve(rest[++i]);
    else if (flag === '--scene-contract') sceneContract = true;
    else if (flag === '--hardlink') hardlink = true;
    else if (flag === '--copy') hardlink = false;
    else throw Error('Unknown option: ' + flag);
  }
  if (!['3d', 'anime-3d'].includes(style)) throw Error('Style must be 3d or anime-3d');
  return { slug, style, cast, baseRoot, sceneContract, hardlink };
}

function buildSceneSource(style, stagedFiles) {
  const isAnime = style === 'anime-3d';
  const loadLines = stagedFiles
    .map((f, i) => `const actor${i} = await loadActor(scene, './${f}');`)
    .join('\n');

  const actors = stagedFiles.map((file,i) => {
    const human = !['Miso.glb','Biscuit.glb','Frost.glb','Rani-v4.glb'].includes(file);
    return "  {name:'"+file.slice(0,-4)+"-"+i+"', actor:actor"+i+", human:"+human+"}";
  }).join(',\n');
  const lighting = isAnime ? `
const world = createGhibliWorld(scene, { mood,weather:timeline.weather,interior:timeline.set==='loft',seed:timeline.seed??0,landmark:timeline.landmark??'cottage' });
await loadTextiles(cast,renderer);
const lightingRig = storybookLight(scene, renderer, { mood });
const {finish,look}=lightingRig;
if(timeline.lightPreset)applyTiredfolksPreset(timeline.lightPreset,{scene,renderer,hemi:lightingRig.fill,key:lightingRig.key,rim:lightingRig.rim,look});
for (const {actor} of cast) {
  finish(actor.root,{bands:4});
  animeOutline(actor.root, { thickness: .00145, color: look.ink });
}` : `
const { look, finishObject } = studioLight(scene, renderer);
const floor = new T.Mesh(new T.PlaneGeometry(16,16),new T.MeshStandardMaterial({color:0xd8d2c8}));
floor.rotation.x = -Math.PI/2;
scene.add(floor);
finishObject(scene);`;
  return `import * as T from './lib/three.module.js';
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
${isAnime ? "import {loadTextiles} from './textile-maps.js';\nimport { storybookLight, animeOutline } from './anime-look.js';\nimport { createGhibliWorld } from './ghibli-env.js';" : "import { studioLight } from './studio.js';"}

const width = Number(new URLSearchParams(location.search).get('w')) || 1080;
const height = Math.round(width * 16 / 9);
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(width, height, false);
document.body.appendChild(renderer.domElement);
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(34, width / height, .08, 140);
${loadLines}
const cast = [
${actors}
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

${lighting}
const post = createFinish(renderer,width,height);
for (const member of cast) {
  if (!member.human) {
    const bounds = new T.Box3().setFromObject(member.actor.root);
    member.height = bounds.max.y-member.actor.root.position.y;
  }
}
const humans = cast.filter(member => member.human);

const environment=studioWorld(scene,timeline,${isAnime?'world':'null'},look);


const paintFrame=${isAnime?'artDirection(scene,world,lightingRig,timeline)':'()=>{}'};
const lightPass=${isAnime?'filmLights(scene,world,lightingRig,environment,humans,{...timeline,quality:width<=540?"draft":timeline.quality})':'()=>{}'};
window.probeStats=lightPass.stats;
const drivers = humans.map(({actor}) => {
  return {drive:raniDriver(actor),raise:walkProfile(actor).armRelax};
});
const acting=humans.map(member=>studioActor(scene,member,timeline));
stageLanes(humans,timeline,[...environment.blockers,...acting.flatMap(a=>a.blocks),${isAnime?'...world.blockers':''}]);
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
const solids = ${isAnime ? 'world.solids' : '[]'}; // Register opaque meshes along the camera path before planning.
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
const contactLight=shoeShadows(scene,humans,{floorAt:(x,z)=>surfaces.reduce((v,at)=>Math.max(v,at(x,z)),${isAnime ? '.013' : '0'})});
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
  const blockers = ${isAnime ? '[...world.blockers]' : '[]'}, contacts = [], extra = [], labels = [], faces = [];
  ${isAnime ? 'world.update(frame/timeline.fps);' : ''}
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
`;
}

const { slug, style, cast, baseRoot, sceneContract, hardlink } = parseArgs(process.argv.slice(2));
const projectDir = path.join(baseRoot, 'projects', slug);
const webDir = path.join(projectDir, 'web');

for (const sub of ['inputs', 'web', 'work', 'out']) {
  await mkdir(path.join(projectDir, sub), { recursive: true });
}

execFileSync(process.execPath, [prepareCli, webDir,...(sceneContract?['--scene-contract']:[]),...(hardlink?['--hardlink']:[])], { stdio: 'inherit' });
const contractPath=path.join(webDir,'scene-contract.json');
if(sceneContract&&!existsSync(contractPath)) await writeFile(contractPath,JSON.stringify({version:1,checks:[]},null,2)+'\n',{flag:'wx'});

const stagedFiles = [], profiles=[];
const library='characters/humans/models';
const custom=new Map();
for(const dir of [library,library+'/variants']){
  if(!existsSync(path.join(root,dir)))continue;
  for(const file of readdirSync(path.join(root,dir))){
    if(!/^[a-z0-9_-]+[.]glb$/i.test(file))continue;
    const id=file.slice(0,-4).toLowerCase();
    if(custom.has(id))custom.set(id,null);
    else custom.set(id,dir+'/'+file);
  }
}
for (const name of cast) {
  const id=name.toLowerCase();
  const known=Object.hasOwn(castMap,id);
  let rel=known?castMap[id]:custom.get(id);
  if(!known&&rel===null)throw Error('Ambiguous model '+name);
  let alias;
  if(!known&&rel===undefined&&/^[a-z][a-z0-9_-]{0,47}$/.test(id)){
    const spec=path.join(root,'characters/humans/profiles',id+'.json');
    if(existsSync(spec)){
      const recipe=JSON.parse(await readFile(spec,'utf8'));
      if(recipe.id!==id)throw Error('Profile id mismatch '+id);
      const built=await buildCharacter(recipe,path.join(root,library,'variants'));
      rel=path.relative(root,built.file);
      alias=id+'.glb';
    }
  }
  if(!known&&rel){
    const {identity}=await checkRig(path.join(root,rel));
    if(identity)profiles.push(identity);
  }
  if (!rel) throw Error('Unknown cast member: ' + name + '. Available: ' + Object.keys(castMap).join(', '));
  const src = path.join(root, rel);
  const fileName = alias??path.basename(src);
  const dst = path.join(webDir, fileName);
  if(alias&&existsSync(dst)&&!(await readFile(dst)).equals(await readFile(src)))throw Error('Existing project pins another version of '+id);
  if (!existsSync(dst)) {
    if (hardlink) await link(src, dst).catch(() => copyFile(src, dst));
    else await copyFile(src, dst);
  }
  stagedFiles.push(fileName);
}

for(const note of designWarnings(profiles))console.warn(note);
const indexHtml = path.join(webDir, 'index.html');
if (!existsSync(indexHtml)) {
  await writeFile(indexHtml, `<!doctype html>
<html>
<head><meta charset="utf-8"><style>body{margin:0;overflow:hidden;background:#000}</style></head>
<body><script type="module" src="./scene.mjs"></script></body>
</html>
`);
}

const scenePath = path.join(webDir, 'scene.mjs');
if (!existsSync(scenePath)) {
  await writeFile(scenePath, buildSceneSource(style, stagedFiles));
}

const soundPath=path.join(projectDir,'inputs','sound.json');
if(!existsSync(soundPath)) await writeFile(soundPath, JSON.stringify({
  surface:style==='anime-3d'?'earth':'wood', footwear:'boots', actors:{}, cuts:[], enabled:true
},null,2));
const timelinePath = path.join(webDir, 'timeline.json');
if (!existsSync(timelinePath)) {
  const library=JSON.parse(await readFile(path.join(root,'characters/humans/performance.json'),'utf8'));
  const personality=Object.fromEntries(stagedFiles.flatMap((file,i)=>{
    const id=path.parse(file).name;
    return Object.hasOwn(library,id)?[[id+'-'+i,library[id]]]:[];
  }));
  await writeFile(timelinePath, JSON.stringify({
    personality,
    ...(sceneContract?{sceneContractRequired:true}:{}),
    fps: 30,
    frames: 90,
    seed:[...slug].reduce((v,c)=>(v*31+c.charCodeAt(0))%1000003,0), mood:'golden', design:'studio', walks: {}, acting: {}, jumps: {}, reactions: {}, gravity:9.81,
    style,
    cast: stagedFiles,
    shots: [{ id: 1, start: 0, end: 90, mode: style, speaker: cast[0] || 'Rani', direction: { intent:'establish', motion: ['idle'] } }],
  }, null, 2) + '\n');
}

console.log(`Project ${slug} ready (${style}) with cast: ${stagedFiles.join(', ')}`);



