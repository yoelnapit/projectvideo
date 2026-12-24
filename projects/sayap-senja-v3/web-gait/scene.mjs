import * as T from './lib/three.module.js';
import { loadActor } from './glb-actor.js';
import { inspectMeshSet, inspectBlocking, inspectSightlines } from './stage-clearance.js';
import { attentionPose, reachWrist, raniDriver, planWalk, naturalWalkPose } from './rani-motion.js';
import { planShot } from './camera-direction.js';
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
const actor0 = await loadActor(scene, './Hana.glb');
const actor1 = await loadActor(scene, './Sora.glb');
const cast = [
  {name:'Hana-0', actor:actor0, human:true},
  {name:'Sora-1', actor:actor1, human:true}
];
const spacing = .785;
for (const [i,{actor}] of cast.entries()) {
  actor.root.position.x = (i - (cast.length-1)/2) * spacing;
}


const world = createGhibliWorld(scene, { mood: 'dusk' });
const { finish, look } = storybookLight(scene, renderer, { mood: 'golden' });
for (const {actor} of cast) {
  finish(actor.root,{bands:4});
  animeOutline(actor.root, { thickness: .00145, color: look.ink });
}
scene.fog.density=.025
scene.updateMatrixWorld(true)
const post = createFinish(renderer,width,height);

const drivers=cast.map(({actor})=>raniDriver(actor))
const ease=(f,a,b)=>T.MathUtils.smootherstep(f,a,b)
const butterfly=new T.Group()
scene.add(butterfly)
const wings=[]
function oval(parent,x,y,z,w,h,d,color){
  const mesh=new T.Mesh(new T.SphereGeometry(1,20,12),new T.MeshStandardMaterial({color,roughness:.65,emissive:color,emissiveIntensity:.24}))
  mesh.position.set(x,y,z)
  mesh.scale.set(w,h,d)
  parent.add(mesh)
  return mesh
}
oval(butterfly,0,0,0,.006,.046,.006,0x242039)
for(const sign of [-1,1]){
  const wing=new T.Group()
  butterfly.add(wing)
  wings.push(wing)
  for(const j of [-1,1]){
    const radius=j===1?.054:.037
    for(const layer of [0,1]){
      const r=radius-layer*.008
      const part=oval(wing,sign*radius,.032*j,0,r,r*.69,.004+.001*layer,layer?(j===1?0x65cdd5:0x266899):0x302033)
      part.rotation.z=sign*j*.54
    }
    for(let k=0;k<3;k++)oval(wing,sign*radius*(1.68-k*.19),j*(.038+.012*k),.005,.004,.004,.003,0xffefc1)
  }
}

const V=T.Vector3
const shots=(await (await fetch('./timeline.json')).json()).shots.map(({start,end,direction:{intent,angles,fov,minDistance,y,elevation}})=>{
  const solo=intent==='reaction',insert=intent==='insert'
  const guide=insert?{wing:{point:[0,0,0]}}:solo?
    {eyes:{point:[-.2,0,0],face:true},wing:{point:[.2,0,.32]}}:
    {hana:{point:[-.39,.28,0],face:true},sora:{point:[.39,.38,0],face:true}}
  const plan=planShot(camera,[guide],{intent,angles,fov,minDistance,elevation,side:1,blockers:world.solids})
  return {start,end,plan,y,insert,solo,intent}
})
const route=new T.CatmullRomCurve3([
 [-1.08,.23,.9],[-.94,.39,.86],[-.62,.55,.73],[-.22,.74,.72],
 [0,1.04,.67],[.08,1.17,.56],[.05,1.14,.5],[-.045,1.12,.45]
].map(p=>new V(...p)))
const flight=new T.CatmullRomCurve3([
 [-.045,1.12,.45],[-.01,1.36,.51],[.02,1.7,.54],[.44,2.03,.48],[1.6,2.55,.7]
].map(p=>new V(...p)))
const prop={name:'butterfly',node:butterfly,radius:.093}
butterfly.scale.setScalar(.79)
const crossings=cast.map(({actor},i)=>planWalk(actor,{distance:1.2375,zStart:-1.2375,frames:i?144:146,startFrame:i?0:-7,lead:i?'L':'R'}))
function stage(f){
  const issues=[]
  world.update(f/30)
  const shot=shots.find(s=>f>=s.start&&f<s.end)
  const beat=(f-shot.start)/(shot.end-shot.start-1)
  const rest=ease(f,171,194)-ease(f,208,225)
  butterfly.visible=f>=94
  butterfly.position.copy(f<211?route.getPoint(T.MathUtils.clamp((f-94)/100,0,1)):flight.getPoint(ease(f,211,275)))
  butterfly.position.y+=.06*(1-rest)*Math.sin(f*.26)
  butterfly.rotation.z=.31*Math.sin(f*.15)*(1-rest)
  wings.forEach((wing,i)=>wing.rotation.y=(i?1:-1)*(.46+rest*.27+(.81-rest*.61)*Math.sin(f*(1.03)+.6*Math.cos(f*.17))))
  const eyes=[]
  const z=[]
  for(const [i,{actor}] of cast.entries()){
    const pose=naturalWalkPose({...crossings[i],f,smile:.18,blinkFrames:i?[39,106,161,252]:[23,81,140,223,280]})
    z.push(pose.travel)
    const meet=ease(f,i?252:242,i?280:266)
    const aim=butterfly.position.clone().lerp(new V(i?-.392:.392,i?1.31:1.4,.12),meet)
    const acting=attentionPose(actor,pose,aim,f,{start:105,delay:i?17:0,duration:24})
    acting.smile=.2+.27*ease(f,134,178)+.53*ease(f,i?244:171,i?278:202)
    acting.roll+=.08*(i?-1:1)*ease(f,140,184)
    acting.pitch=Math.max(-.22,acting.pitch); acting.pitch+=.05*Math.sin(meet*Math.PI*2)
    issues.push(...drivers[i](acting))
    if(!i){
      const lift=ease(f,147,191)-ease(f,219,257)
      if(lift>0){
        const target=actor.bones.handR.getWorldPosition(new V()).lerp(new V(-.085,1.035,.359),lift)
        issues.push(...reachWrist(actor,'R',target,new V(.12,.59,.08)))
        actor.bones.handR.rotation.y+=lift*1.14
      }
    }
    eyes.push(actor.bones.head.localToWorld(new V(0,.19,.12)))
  }
  const center=shot.insert?butterfly.position.clone():new V(shot.solo?-.272:0,shot.y,(z[0]+z[1])/2)
  if(shot.insert)center.x+=.033
  const anchors={center:{point:center.toArray()}}
  if(!shot.insert)anchors.hana={point:eyes[0].toArray()}
  if(!shot.solo&&!shot.insert)anchors.sora={point:eyes[1].toArray()}
  // Track the body rail independently from the head bob.
  const view=shot.plan.apply(camera,{center:anchors.center},beat)
  issues.push(...view.issues)
  const focus=shot.insert?butterfly.position.clone():eyes[0].clone().lerp(eyes[1],shot.solo?0:.5)
  if(shot.solo)focus.lerp(butterfly.position,.8*(1-ease(f,192,218)))
  look.focus=-focus.applyMatrix4(camera.matrixWorldInverse).z
  look.cinf=shot.insert?7:shot.solo?5:2.6
  for(const {point} of Object.values(anchors)){
    const p=new V(...point).project(camera)
    if(Math.abs(p.x)>.82||Math.abs(p.y)>.88)issues.push('framing')
  }
  if(!shot.insert)issues.push(...inspectSightlines(camera,cast,[prop]))
  return issues
}
window.samplePlants = () => cast.flatMap(({name,actor}) =>
  Object.entries(actor.plants||{}).map(([side,{lift}])=>({
    name,side,lift,point:actor.bones['foot'+side].getWorldPosition(new T.Vector3()).toArray(),
    distance:camera.position.distanceTo(actor.root.getWorldPosition(new T.Vector3()))
  })));
window.inspectFrame=f=>[...stage(f),...inspectBlocking({humans:cast,blockers:world.blockers}),...inspectMeshSet(cast,world.blockers)]
window.renderFrame=f=>{stage(f);post.render(scene,camera,look)}
window.ready=true






