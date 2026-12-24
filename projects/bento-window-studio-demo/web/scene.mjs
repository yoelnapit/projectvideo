import * as T from './lib/three.module.js';
import { dressCast, inspectNeckline } from './cast-design.js';
import { loadActor } from './glb-actor.js';
import { motionAudit, inspectMeshSet, inspectBlocking, inspectLabels, inspectSightlines } from './stage-clearance.js';
import {stairFlight,studioActor} from './acting-studio.js';
import {studioWorld} from './studio-world.js';
import {reactionTrack} from './active-ragdoll.js';
import {jumpTrack} from './gravity.js';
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
const cast = [
  {name:'Bento-V7-0', actor:actor0, human:true}
];
const timeline=await (await fetch('./timeline.json')).json();
dressCast(cast,{original:timeline.design==='original',wardrobe:timeline.wardrobe});
const mood=timeline.mood??'golden';
const spacing = .92;
for (const [i,{actor}] of cast.entries()) {
  actor.root.position.x = (i - (cast.length-1)/2) * spacing;
}


const world = createGhibliWorld(scene, { mood,interior:timeline.set==='loft',seed:timeline.seed??0,landmark:timeline.landmark??'cottage' });
const { finish, look } = storybookLight(scene, renderer, { mood });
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

const drivers = humans.map(({actor}) => {
  return {drive:raniDriver(actor),raise:walkProfile(actor).armRelax};
});
const acting=humans.map(member=>studioActor(scene,member,timeline));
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
function coverageFor(direction){
 const points=anchors();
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
const surfaces=walks.map((plan,i)=>stairFlight(scene,humans[i].actor,plan)).filter(Boolean);
const contactLight=shoeShadows(scene,humans,{floorAt:(x,z)=>surfaces.reduce((v,at)=>Math.max(v,at(x,z)),.013)});
const jumps=humans.map(({actor,name},i)=>jumpTrack(timeline.jumps?.[name]??timeline.jumps?.all,walks[i],timeline,actor.profile?.scale??1));
const reactions=humans.map(({actor,name},i)=>reactionTrack(actor,timeline.reactions?.[name]??timeline.reactions?.all,
  {...timeline,jumps:timeline.jumps?.[name]??timeline.jumps?.all},walks[i],timeline.acting?.[name]??timeline.acting?.all));
const beats=timeline.shots.map(({start,end,direction={}},i)=>{
  if(start!==(timeline.shots[i-1]?.end??0)||end<=start) throw Error('Invalid shot '+i);
  const intent=direction.intent??(i===0?'establish':i===timeline.shots.length-1?'farewell':'dialogue');
  const shot=cast.length ? planShot(camera,[coverageFor(direction)],{
  blockers:solids,
  intent,side:direction.side??1,angles:direction.angles??[-24,-12,-36,16,28],
  ...Object.fromEntries(['fov','arc','elevation','dolly','lead','margin'].filter(k=>direction[k]!=null).map(k=>[k,direction[k]])), focusOn:direction.focus??cast[0].name, minDistance:direction.minDistance??(direction.portrait?1.15:3.1)
  }) : null;
  return {start,end,shot,direction};
});

function stageFrame(frame) {
  const issues = [];
  const blockers = [...world.blockers], contacts = [], extra = [], labels = [], faces = [];
  world.update(frame/timeline.fps);
  environment.update(frame/timeline.fps);
  blockers.push(...environment.blockers,...acting.flatMap(s=>s.blocks));
  // Replace this idle beat with the shot poses and register its contacts.
  for (const [i,{drive,raise}] of drivers.entries()) {
    const fps=timeline.fps, seconds=frame/fps;
    const base=walks[i]?naturalWalkPose({...walks[i],f:frame}):standingPose(humans[i].actor,frame,{fps,index:i,seed:timeline.seed});
    const pose=jumps[i](base,frame);
    pose.blink=blinkAt(seconds,i);
    const cues=timeline.acting?.[humans[i].name]??timeline.acting?.all;
    const cue=cues?.find(c=>frame>=c.start&&frame<c.end);
    const focus=cue?.lookAt;
    const target = new T.Vector3(.32,1.57,1.8);
    if(focus){
      const ramp=Math.min(.32*fps,(cue.end-cue.start-1)/2);
      const t=Math.min(frame-cue.start,cue.end-1-frame);
      target.lerp(new T.Vector3(...focus),ramp>0?T.MathUtils.smootherstep(t,0,ramp):0);
    }
    const directed=attentionPose(humans[i].actor,pose,target,seconds*30,{start:18,delay:i*9,reactionSmile:0});
    issues.push(...drive(acting[i].pose(reactions[i](actingCue(directed,cues,frame,fps),frame),frame)));
  }
  scene.updateMatrixWorld(true);
  for(const performer of acting)issues.push(...performer.update(frame));
  contactLight();
  const {start,end,shot,direction}=beats.find(b=>frame>=b.start&&frame<b.end);
  if (shot) {
    const view = shot.apply(camera,coverageFor(direction),(frame-start)/Math.max(1,end-start-1));
    issues.push(...view.issues);
    environment.grade(direction,(frame-start)/Math.max(1,end-start-1),view,camera,anchors());
  }
  return {issues, blockers, contacts, extra, labels, faces};
}

window.samplePlants = () => humans.flatMap(({name,actor}) =>
  Object.entries(actor.plants||{}).map(([side,{lift}])=>({
    name,side,lift,point:actor.bones['foot'+side].getWorldPosition(new T.Vector3()).toArray(),
    distance:camera.position.distanceTo(actor.root.getWorldPosition(new T.Vector3()))
  })));
const inspectMotion=motionAudit();
window.inspectFrame = frame => {
  const {issues,blockers,contacts,extra,labels,faces} = stageFrame(frame);
  for(const {actor,name} of humans){
    issues.push(...[...inspectNeckline(actor), ...inspectHands(actor,actor.palmTargets)].map(issue=>name+' '+issue));
  }
  return [...issues, ...inspectMotion(humans,blockers,frame,timeline.shots.find(s=>frame>=s.start&&frame<s.end),timeline.fps), ...inspectMeshSet(cast,blockers), ...inspectBlocking({humans,blockers,contacts,extra}), ...inspectLabels(camera,labels,faces),
    ...inspectSightlines(camera,humans,props)];
};
window.renderFrame = frame => {
  stageFrame(frame);
  post.render(scene,camera,look);
};
window.ready = true;
