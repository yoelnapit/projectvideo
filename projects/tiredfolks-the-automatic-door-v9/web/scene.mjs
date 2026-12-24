import * as T from './lib/three.module.js';
import {loadActor} from './glb-actor.js';
import {raniDriver,reachWrist,inspectHands,standingPose,blinkAt,walkProfile,planWalk,naturalWalkPose} from './rani-motion.js';
import {stageLanes,solveBody} from './body-control.js';
import {performanceTrack} from './performance-layer.js';
import {storybookLight,animeOutline} from './anime-look.js';
import {createFinish} from './finish.js';
import {filmLights} from './film-light.js';
import {artDirection} from './art-direction.js';
import {inspectBlocking,inspectMeshSet,motionAudit} from './stage-clearance.js';
import {dressCast,inspectNeckline} from './cast-design.js';
import {inspectMouth,mouthSurface} from './mouth-surface.js';
import {validatePerformance} from './gesture.js';
import {loadTextiles} from './textile-maps.js';
import {buildEntry} from './entry-set.mjs';
import {path as legacyPath,footPath as legacyFeet,leaves,beats,plants as legacyPlants,curve,s,p,g} from './door-motion.mjs';
import {arn,AriPlants,calibrateAriFoot,ariSolver} from './ari-walk.mjs';
import {bentoNewPath,bentoNewFeet,BentoLastPlants} from './bento-chase.mjs';

import {bentoArticulation} from './bento-gait-v7.mjs';
const Tm=T.MathUtils,C=(x,a=0,b=1)=>Tm.clamp(x,a,b),L=Tm.lerp,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const timeline=await(await fetch('./timeline.json')).json(),params=new URLSearchParams(location.search);
const W=+params.get('w')||1080,H=Math.round(W*16/9);
const sc=new T.Scene(),renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(W,H,false);document.body.appendChild(renderer.domElement);
const cam=new T.PerspectiveCamera(40,W/H,.020,43);
const post=createFinish(renderer,W,H),light=storybookLight(sc,renderer,{mood:'golden',span:4.2,mapSize:2048});
sc.background=new T.Color('#a1bac5');sc.fog=new T.Fog('#9faeb3',10,24);
const set=buildEntry(sc);
const B=await loadActor(sc,'./Bento-V15.glb'),A=await loadActor(sc,'./Ari.glb');
const cast=[{name:'Bento-V15-0',actor:B,human:true},{name:'Ari-1',actor:A,human:true}];
for(const q of cast)q.radii={head:.095,body:.075,upperArm:.036,forearm:.024,palm:.024};
validatePerformance(timeline,cast.map(q=>q.name));dressCast([cast[1]],{original:true});await loadTextiles([cast[1]],renderer);
const world={skyDome:{material:new T.MeshBasicMaterial({color:'#bdcace'})},solids:[set.floor],ground:set.floor};
const show={...timeline,set:'loft',palette:'goldenMemories',gradeStrength:.42,quality:W<540?'draft':'final'};


light.key.position.set(-1.91,4.60,-3.89);light.key.target.position.set(-.13,.88,-.13);
light.key.intensity=2.29;light.key.color.set('#f7eadc');
light.fill.intensity=1.46;light.fill.color.set('#c3dfed');light.fill.groundColor.set('#999888');
light.rim.position.set(.87,3.01,1.80);light.rim.color.set('#ffc38f');light.rim.intensity=.88;light.bounce.intensity=.26;
light.key.shadow.normalBias=.011;light.key.shadow.bias=-.0002;
light.look.inkStrength=.064;light.look.creaseStrength=.070;light.look.vig=.087;light.look.film=.096;light.look.cinf=0;light.look.dof=.135;
const grade=artDirection(sc,world,light,show);const film=filmLights(sc,world,light,{blockers:[]},cast,show);window.probeStats=film.stats;light.finish(A.root,{bands:5});animeOutline(A.root,{thickness:.00077,color:light.look.ink});
const runTake=planWalk(B,{distance:.64,frames:35,fps:timeline.fps,startFrame:428,lead:'R',jog:true,sustain:true});


const drive=[raniDriver(B),raniDriver(A)];
const tracks=cast.map((x,i)=>performanceTrack(x,timeline,i===0?runTake:null,i));
const walk=ariSolver(calibrateAriFoot(A)),naturalBento=bentoArticulation(calibrateAriFoot(B));
const path=(i,f)=>i?(window.legacyWalk?legacyPath(i,f):arn(f)):bentoNewPath(f);
const footPath=(i,f)=>i?(window.legacyWalk?legacyFeet(i,f):walk(f)):naturalBento(f);
const plants=legacyPlants.filter(q=>q.actor===0).concat(BentoLastPlants,Object.entries(AriPlants).flatMap(([side,fs])=>fs.map(f=>({actor:1,side,f})))).sort((l,r)=>l.f-r.f);
let sampleF=0;
const diagFloor=new T.Mesh(new T.PlaneGeometry(24,24),new T.MeshStandardMaterial({color:'#697c84',roughness:.96}));diagFloor.rotation.x=-Math.PI/2;diagFloor.position.y=-.002;diagFloor.receiveShadow=true;diagFloor.visible=false;sc.add(diagFloor);
const profile=cast.map(({actor})=>{
 const b=actor.bones,scale=actor.profile?.scale??1;
 const stance=['L','R'].map(k=>b['thigh'+k].position.x+b['shin'+k].position.x+b['foot'+k].position.x);
 const legs=['L','R'].map(k=>Math.hypot(b['shin'+k].position.y,b['shin'+k].position.z)+Math.hypot(b['foot'+k].position.y,b['foot'+k].position.z));
 return {b,stance,legs,scale,hip:b.hips.position.y,step:walkProfile(actor)};
});
const doorBoxes=[
 {node:set.doorL,name:'left physical glass',min:[-.455,.038,-.027],max:[.455,2.425,.027]},
 {node:set.doorR,name:'right physical glass',min:[-.455,.038,-.027],max:[.455,2.425,.027]},
 ...set.solid.map((q,i)=>({...q,node:set.set,name:'fixed sidelight '+i}))
];
stageLanes(cast,timeline,doorBoxes.slice(2));
const decorShadows=cast.map(()=>[set.shadow(),set.shadow()]);
const observations=cast.map(({actor})=>actor.meshes.filter(m=>!m.userData.outline).map((m)=>{
 const a=m.geometry.attributes.position,n=m.material.name;
 const foot=/boot|sole|shoe|leather/i.test(n)&&!/jacket|shirt/i.test(n);
 const ids=[];
 for(let i=0;i<a.count;i+=(foot?4:10)){
  if(m.geometry.userData.outline)continue;
  ids.push(i);
 }
 return {m,ids,foot};
}));
window.doorIndexedGeometry=()=>cast.map(({actor},i)=>({name:cast[i].name,profile:profile[i],m:observations[i].map(a=>[a.m.material.name,a.m.geometry.attributes.position.count])})).map(({name,profile,m})=>({name,scale:profile.scale,legs:profile.legs,hip:profile.hip,stance:profile.stance,m}));
function aim(shot,pos,target,fov,focus){
 cam.position.copy(pos);cam.lookAt(target);cam.fov=fov;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
 return cam.position.distanceTo(focus);
}
const head=(i,y=.194,z=.120)=>profile[i].b.head.localToWorld(V(0,y,z));
function view(f,shot,a,b){
 const face=head(0),port=V(0,1.04,0),headHint=V(a.x,1.47,a.z),hint=port.clone().lerp(headHint,.54);
 if(window.auditView?.startsWith('gait-')){
   const target=V(b.x,.79,b.z),angle=b.yaw,dx=window.auditView==='gait-side'?-2.00:window.auditView==='gait-front'?.19:.20,
     dz=window.auditView==='gait-side'?.06:window.auditView==='gait-front'?2.27:-2.26;
   const side=V(Math.cos(angle)*dx+Math.sin(angle)*dz,.945,-Math.sin(angle)*dx+Math.cos(angle)*dz);
   return aim(shot,V(b.x,0,b.z).add(side),target,46.6,head(1).lerp(V(b.x,.101,b.z),.54));
 }
 if(window.auditView==='ankle'){const q=V(a.x,.21,a.z);return aim(shot,q.clone().add(V(.62,.24,.19)),q,44,q);}
 if(window.auditView==='mouth'){
 const target=head(0,.069,.202),dir=V(.21,.055,.65);return aim(shot,target.clone().add(dir),target,32.1,target);
 }
 if(window.auditView==='reverse')return aim(shot,V(2.01,1.45,-1.77),V(-.07,.91,-.37),49,hint);
 if(window.auditView==='threshold')return aim(shot,V(-1.17,1.367,-.735),V(.118,.765,.12),48,port);
 if(shot.id===1&&(!window.auditView||window.auditView==='main')){
   const k=s(f,14,31),br=g(f,28,9);
   return aim(shot,V(2.34-.19*k,1.43-.05*k,-.60+.17*k),V(-.13,.99,-.62+.20*k),50.2-1.7*k+1.0*br,face.clone().lerp(port,.34));
 }
 if(shot.id===1||window.auditView?.startsWith('front-')){
   const k=s(f,0,37),u=window.auditView==='front-signed'?.28:-.56;
   return aim(shot,V(u+.044*k,1.465-.054*k,1.685-.272*k),
       V(-.113-.071*k,1.014,-.535+.068*k),51.8+1.7*k,face.clone().lerp(port,.23));
 }
 if(shot.id===2)return aim(shot,V(2.19,1.46,-.86),V(-.162,1.008,-.514),48.3,hint);
 if(shot.id===3){
   const z=s(f,176,227);
   return aim(shot,V(1.82-.075*z,1.50+.012*z,-.20-.021*z),V(-.178,1.225,-.397),46.7,face.clone().lerp(V(.08,1.35,0),.21));
 }
 if(shot.id===6){const k=s(f,419,480);return aim(shot,V(2.20+.14*k,1.45,-3.15+.12*k),V(-.13,.96,-.44),47.9,port.clone().lerp(headHint,.48));}
 if(shot.id===4){
   const u=s(f,255,334),w=s(f,330,390),follow=s(f,421,490);
   return aim(shot,V(.45+.26*w+.50*follow,1.67-.14*w,-4.80+.79*w+.40*follow),V(.04-.16*w+.12*follow,1.02,-.79+.25*w),54.5-4.0*w+.5*follow,port.clone().lerp(headHint,.55));
 }
 const e=s(f,491,590);
 return aim(shot,V(a.x+.75-.07*e,1.40,a.z+.39-.022*e),V(face.x-.015,1.17,face.z+.012),54.5,face);
}
function setFacingFoot(foot,heading,actorYaw){
 const localUp=V(0,1,0).applyQuaternion(foot.parent.getWorldQuaternion(new T.Quaternion()).invert());
 foot.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(localUp,heading-actorYaw));
}
function anim(i,f,k){
 const {actor}=cast[i],{b,stance,legs,scale,hip,step}=profile[i],ft=footPath(i,f),newWalk=i&&!window.legacyWalk;
 const near=path(i,f+1),prev=path(i,f-1),speed=Math.hypot(near.x-prev.x,near.z-prev.z)*15,move=C(speed/.95),wait=1-move;
 const peak=p(f,19,30,37,55),brake=g(f,26.8,6.4),kick=g(f,35.5,7.1);
 const reset=p(f,78,100,122,142),retry=p(f,132,151,157,172),stare=p(f,145,175,181,202);
 const wave=p(f,179,192,213,235),hang=p(f,221,248,267,290),room=p(f,345,356,376,389);
 const notice=p(f,330,344,354,378),alert=p(f,376,391,408,418),awe=p(f,392,402,413,423),run=p(f,415,428,450,464),jam=g(f,455,5.5),catchup=g(f,464,6.4),decide=p(f,402,415,430,444);
 const doubt=p(f,472,489,515,544),fume=p(f,479,512,537,593),sigh=g(f,533,11.0),palm=p(f,470,479,486,502),lateDrop=p(f,487,505,537,560),wilt=p(f,503,544,612,640);
 const headCheck=p(f,545,567,620,638);
 const eyesLead=p(f,370,394,413,432),peer=p(f,379,400,417,439);
 const base=standingPose(actor,f,{fps:30,seed:timeline.seed,index:i});
 const feet={};
 for(const [j,k] of ['L','R'].entries()){
  const F=ft[k],loc=actor.root.worldToLocal(V(F.x,0,F.z));
  feet[k]={z:loc.z/scale,out:(j?1:-1)*(loc.x-stance[j])/scale,lift:F.sole/scale,pitch:F.pitch,
    ...{contactHeight:F.grounded?0:Math.max(.003,F.loft||0)}};
 }
 const waveSignal=1.10*g(f,196.5,2.9)-.72*g(f,201.6,3.05)+.69*g(f,207.3,3.13)-.323*g(f,212.8,3.25);
 let travel=newWalk?.013+.010*ft.av:(i?.025: .017+.031*brake-.042*kick+.031*retry+.012*wave-.012*hang+.021*peer-.028*sigh+.040*run-.016*jam)*move+(i?.017:.011+.022*peer-.018*wilt)*wait;
 let shift=newWalk?ft.sway/scale:(.017*ft.sway+.006*base.shift+.018*base.pelvisRoll+(i?0:.004*retry-.004*room-.005*notice+.008*peer-.005*fume+.015*run*(ft.phase||0)))/scale;
 if(!i){
   // Move the pelvis over the actual stance instead of lingering in the
   // crouched lunge; support-side weight shifts are continuous through the step.
   const midZ=(feet.L.z+feet.R.z)*.5, midX=(feet.R.out-feet.L.out)*.5;
   const recover=(1-ft.av)*(.52+.32*wait);
   travel=L(travel,C(midZ,-.092,.092),recover);
   shift=L(shift,C(midX,-.042,.042),.53*recover);
 }
 // Gently center the pelvis over the support polygon near reach limits. The
 // toes stay in world space: this moves mass, not the contact point.
 if(newWalk&&ft.av>.001&&f>316){
  const legLimit=legs[0]-.021, desiredHip=hip-.025, restAnkle=hip+b.shinL.position.y+b.footL.position.y;
  const ranges=['L','R'].map((k,j)=>{
   const lateral=(j?1:-1)*feet[k].out*scale+b['shin'+k].position.x+b['foot'+k].position.x-shift*scale;
   const dy=desiredHip-restAnkle-feet[k].lift*scale;
   const extent=Math.sqrt(Math.max(.012,legLimit*legLimit-lateral*lateral-dy*dy))/scale;
   return [feet[k].z-extent,feet[k].z+extent];
  });
  const low=Math.max(ranges[0][0],ranges[1][0]),high=Math.min(ranges[0][1],ranges[1][1]);
  const target=low<=high?C(travel,low,high):(low+high)*.5;
  const correction=C(target-travel,-.054,.051);
  const swinging=ft.L.grounded?ft.R:ft.L;
  const advance=.015*p(swinging.progress??0,.48,.71,.85,1.0);
  travel+=(.745*correction+advance)*s(f,316,341)*ft.av;
 }
 const auto=Math.max(...['L','R'].map((k,j)=>{
   const span=b['shin'+k].position.x+b['foot'+k].position.x;
   const dx=newWalk?(j?1:-1)*feet[k].out*scale+span-shift*scale:feet[k].out*scale+(j?1:-1)*(Math.abs(b['shin'+k].position.x)+Math.abs(b['foot'+k].position.x))-shift*scale,dz=(feet[k].z-travel)*scale;
   const finish=!i&&f>=419;
   const leg=legs[j]-(newWalk?.009:finish?.019:.0055)*scale, ankle=hip+b.shinL.position.y+b.footL.position.y;
   if(finish){
     const thigh=b['thigh'+k],socket=thigh.position.clone().applyAxisAngle(V(0,0,1),-.038*ft.sway);
     const actualDX=thigh.position.x-socket.x+span-shift*scale+(j?1:-1)*feet[k].out*scale;
     const actualDZ=(feet[k].z-travel)*scale-socket.z;
     const rise=Math.sqrt(Math.max(.018*scale*scale,leg*leg-actualDX*actualDX-actualDZ*actualDZ+span*span));
     return (hip+socket.y-ankle-feet[k].lift*scale-rise)/scale;
   }
   return (hip-ankle-feet[k].lift*scale-Math.sqrt(Math.max(.064*scale*scale,leg*leg-dx*dx-dz*dz)))/scale;
 }));
 const baseDrop=newWalk?.017+ft.vertical+.008*ft.av:(i?.027+.026*p(f,325,335,347,357)+.009*g(f,529,15):.008+.020*brake+.013*retry+.015*hang+.034*sigh+.014*doubt+.014*wilt+.015*jam+.012*run)+.012*ft.dip+.01*Math.sin(f*.105+1.96*i)*move;
 const drop=Math.max(auto,baseDrop)+(newWalk?.0055:.004*g(auto,baseDrop,.015)+(i?.022*g(f,285,7):.010*g(f,155,5.0)+.010*g(f,360,7)));
 let hYaw=newWalk?ft.yaw:i?.027*Math.sin(f*.12):.026+.118*peak+.063*retry-.092*wave-.133*hang+.815*notice+.426*alert+.090*doubt+.043*fume-.118*headCheck+.138*p(f,483,507,577,598)+ .074*lateDrop-.385*decide-.09*run-.411*jam+.52*p(f,498,528,566,593);
 if(!i&&f>=255&&f<415)hYaw=1.13*p(f,330,345,359,384)+.17*p(f,378,391,408,418);
 const hPitch=newWalk?-.020+ft.pitch:i?-.023+.012*Math.sin(f*.197):.016-.105*brake+.032*kick+.101*reset-.089*stare-.169*wave+.113*hang+.057*notice-.075*awe+.073*doubt+.116*sigh+.061*wilt+.037*headCheck+.028*lateDrop-.068*jam-.098*run;
 const hRoll=newWalk?-.015*Math.sin(ft.ph-.08)*ft.av:i?.026*Math.sin(f*.126):.006-.012*peak+.008*retry-.019*wave-.012*awe+.014*doubt+.013*fume-.017*headCheck-.009*lateDrop-.009*jam;
 const smile=i?.046:.019*(1-s(f,15,33))-.041*doubt-.108*fume-.040*jam;
 const bn=i?blinkAt(f/30,1):C(Math.max( .90*g(f,59,2.34),.86*g(f,120,2.02),.88*g(f,193,2.33),.78*g(f,251,2.19),.83*g(f,329,2.13),.67*g(f,466,2.05),.51*g(f,535,1.95),.67*g(f,590,2.22))+.065*fume+.075*hang-.14*awe-.060*jam);
 const opposing=newWalk?ft.opp:ft.opp*(.55+.45*move);
 const arms={};
 for(const side of ['L','R']){
  const k=side==='L'?-1:1;
  if(newWalk){arms[side]=ft.arm(side,base.arms[side]);continue;}
  arms[side]={...base.arms[side],
   raise:step.armRelax+.034*move+(i?0:.123*brake+.035*hang+.073*jam+.039*run-.036*sigh-.016*wilt+(side==='R'?.087*wave+.108*palm:0)),
   bend:.168+.086*move+.124*opposing*k+(i?0:(side==='R'?.48:.31)*brake+.123*peak+.042*stare+.201*run+.264*jam+.130*catchup+(side==='R'?.55*wave+.25*palm:0)),
   swing:.022+.225*opposing*k+(i?0:(side==='R'?.31:.20)*brake+.056*peak+.079*retry-.095*kick+.164*jam+.134*run*opposing*k-(side==='R'?.059*wave:0)),
   turn:-.07+.046*opposing+(i?0:side==='R'?(.71+.078*waveSignal)*wave+.91*palm:0),
   wave:.023*opposing+(i?0:side==='R'?.233*waveSignal+.08*palm:0),
   pitch:.042*opposing+(i?0:side==='R'?.134*wave-.112*waveSignal+.135*palm:0),
   fingers:[.17,.15,.22,.29,.34].map((v,j)=>v+(i?.02*Math.sin(f*.12+j):-(side==='R'?wave*(.041+.68*j*.014)+palm*.066:0)-.088*brake-.100*jam+.032*run+(side==='R'?(j===0?.022:.049)*wave*Math.sin(f*.633-j*.53):0))+.019*opposing*k*Math.sin(j+.5))
  };
 }
 if(!i&&run>.001){const jog=naturalWalkPose({...runTake,f}).arms;for(const k of ['L','R']){arms[k].swing=L(arms[k].swing,jog[k].swing,.16*run);arms[k].bend=L(arms[k].bend,jog[k].bend,.11*run);}}
 const pose=tracks[i]({...base,frame:f,checkFloor:true,feet,drop,travel,shift,arms,
  pelvisRoll:newWalk?ft.pelvisRoll:-.021*ft.sway,leanRoll:newWalk?-.031*Math.cos(ft.ph+.57)*ft.av:-.010*ft.sway+(i?0:.019*brake-.010*kick+.010*wave+.009*room-.009*notice+.006*peer+.009*doubt-.010*wilt-.007*lateDrop-.022*run*opposing-.015*jam),
  tilt:newWalk?ft.lean:(i?.026:.032-.112*brake+.035*kick+.076*retry-.037*wave+.043*hang-.037*notice+.089*peer+.038*doubt+.099*sigh+.061*wilt+.032*lateDrop+.068*run-.074*jam+.023*catchup)+.022*move,
  twist:newWalk?ft.twist:.077*opposing+(i?0:.033*brake-.035*wave+.082*notice+.034*alert-.024*peer+.052*palm+.088*opposing*run-.025*jam),
  yaw:hYaw,pitch:hPitch,roll:hRoll,blink:bn,smile,
  gaze:i?[.04+.077*Math.sin(f*.052),.055]:[.076+.107*retry-.065*wave+.362*notice+.146*eyesLead+.073*awe-.172*doubt+-.133*headCheck-.148*lateDrop-.098*p(f,483,507,577,598)-.286*decide-.199*jam,.040-.177*reset+.395*wave-.100*hang+.032*eyesLead-.11*doubt-.143*sigh+.103*headCheck-.112*lateDrop+.055*jam],
  face:i?{browLiftL:.03,browLiftR:.05}:{
    jaw:.12*brake+.05*peak+.08*retry+.04*wave+.22*awe+.15*sigh+.12*jam,
    browLiftL:.93*brake+.35*retry+.58*wave+.97*awe-.76*fume+.271*headCheck+.797*jam,
    browLiftR:.79*brake-.23*retry+.81*wave+1.09*awe+.19*doubt-.52*fume+.127*headCheck+.985*jam,
    browTiltL:-.26*brake+.65*retry+.27*wave-.26*awe+.68*fume,
    browTiltR:-.25*brake+.34*retry+.11*wave-.29*awe+.48*fume,
    pucker:.26*retry+.165*wave+.083*awe+.13*doubt+.32*fume-.079*sigh+.068*jam,
    width:-.23*brake-.16*wave-.35*awe-.27*fume-.139*sigh-.13*jam,
    cornerL:-.19*retry-.18*wave-.35*doubt-.76*fume-.16*jam,
    cornerR:-.13*retry-.18*wave-.29*doubt-.65*fume-.12*jam,
    squint:.158*stare+.135*hang+.083*doubt+.131*fume+.096*wilt-.117*jam
   }
 },f);
 if(!i){const r=pose.recovery??0,n=pose.inhale??0;pose.tilt-=.111*r+.024*n;pose.pitch-=.109*r-.015*n;}

 const warnings=solveBody(actor,drive[i],pose);
 if(!i){
  // Continuous native V15 eyelid/gaze performance. No boot or hand mesh override.
  const visible=1-C(pose.blink??0);
  const surprise=C(.68*brake+.73*awe+.78*jam);
  B.express('EyesWide',surprise*visible);
  B.express('TiredEyes',C(.16*hang+.48*wilt+.21*sigh)*visible);
  B.express('SquintLeft',C(.20*stare+.27*doubt+.08*fume)*visible);
  B.express('SquintRight',C(.11*stare+.11*doubt+.09*fume)*visible);
 }
 for(const side of ['L','R'])setFacingFoot(b['foot'+side],ft[side].yaw,k.yaw);
 if(!i&&Math.max(wave,palm)>.0008){
   const w=b.handR.getWorldPosition(V());
   const ifWave=wave>=palm,amount=Math.max(wave,palm);
   const local=ifWave?V(.355+.051*waveSignal,1.151+.046*g(f,201,14)+.034*waveSignal,.264+.024*waveSignal):V(.284+.027*g(f,486,11),.826+.105*g(f,489,20),.191+.064*g(f,481,13)-.050*lateDrop);
   const goal=w.clone().lerp(actor.root.localToWorld(local),amount);
   const pole=actor.root.localToWorld(ifWave?V(.485,.915,-.082):V(.392,.706,-.124));
   warnings.push(...reachWrist(actor,'R',goal,pole,.038));
 }
 for(const [j,side] of ['L','R'].entries()){
  const q=ft[side],sh=decorShadows[i][j];
  sh.position.set(q.x,.009,q.z+.052);
  sh.rotation.z=-(q.yaw);
  const air=newWalk?q.loft||0:q.sole;
  sh.scale.set(.65+air*1.32,.86+air,1);
  sh.material.opacity=.67*(1-C(air/.149,0,.85));
 }
 return {warnings};
}
const mAudit=motionAudit();
let older;
function signedBox(x,y,z,min,max){
 const qx=Math.max(min[0]-x,x-max[0]),qy=Math.max(min[1]-y,y-max[1]),qz=Math.max(min[2]-z,z-max[2]);
 return Math.hypot(Math.max(0,qx),Math.max(0,qy),Math.max(0,qz))+Math.min(0,Math.max(qx,qy,qz));
}
function signedSurface(i,k){
 const tmp=V(),root=cast[i].actor.root,doorDist=Math.abs(k.z),skip=doorDist>1.34&&!window.doorDiagnostic;
 const A=set.doorL.position.x,D=set.doorR.position.x;
 const bounds=[[[-.455+A,.038,-.024],[.455+A,2.427,.024]],[[-.455+D,.038,-.024],[.455+D,2.427,.024]],
   ...set.solid.map(q=>[q.min,q.max])];
 let d=Infinity,y=Infinity,mesh=null,maxZ=-Infinity,close=null;
 for(const {m,ids,foot} of observations[i]){
  if(!m.visible)continue;
  if(skip&&!foot)continue;
  const name=m.material.name;
  for(const j of ids){
   m.getVertexPosition(j,tmp).applyMatrix4(m.matrixWorld);
   if(foot)y=Math.min(y,tmp.y);
   if(skip)continue;
   maxZ=Math.max(maxZ,tmp.z);
   for(const [lo,hi] of bounds){
    const q=signedBox(tmp.x,tmp.y,tmp.z,lo,hi);
    if(q<d){d=q;mesh=name;close=tmp.toArray();}
   }
  }
 }
 return {min:d,sole:y,material:mesh,p:close,maxZ};
}
function stage(f,check=false,options={}){
 const frame=f; if(f<59)f+=14*(1-s(f,24,59)); sampleF=f;
 const z=timeline.shots.find(k=>f>=k.start&&f<k.end)??timeline.shots.at(-1),
   a=path(0,f),b=path(1,f),k=[a,b],issues=[];
 if(options.forceClosed)set.open(0);else set.open(leaves(f));
 if(options.forceInvalid) b.z=-.015;
 if(options.forceBento) a.z=-.015;
 for(const [i,{actor}] of cast.entries()){
  actor.root.position.set(k[i].x,.0014,k[i].z);actor.root.rotation.y=k[i].yaw;
  actor.root.updateWorldMatrix(true,true);
  issues.push(...anim(i,f,k[i]).warnings.map(e=>cast[i].name+': '+e));
 }
 sc.updateMatrixWorld(true);
 const depth=view(f,z,a,b),dir={...z.direction,focus:cast[0].name,exposure:z.id===5?1.055:1.010};
 grade(Math.floor(f),dir);film(Math.floor(f),dir,cam);light.look.focus=depth;light.look.air=.005;light.look.halation*=.58;
 const o={f:frame,shot:z.id,issues,opening:leaves(f),surface:null,roots:k,hands:profile.map(({b})=>[b.handL.getWorldPosition(V()).toArray(),b.handR.getWorldPosition(V()).toArray()])};
 if(check){

  o.surface=k.map((pos,i)=>signedSurface(i,pos));
  for(let i=0;i<2;i++){
   const q=cast[i],v=o.surface[i];
   if(v.min<-.003)issues.push(q.name+' actual skin intersects glazing: '+v.material+' '+v.min.toFixed(4));
   if(v.sole<-.010)issues.push(q.name+' actual sole below floor '+v.sole.toFixed(4));
   issues.push(...inspectNeckline(q.actor),...inspectHands(q.actor,q.actor.palmTargets),...inspectMouth(q.actor));
  }
  if(Number.isInteger(frame)&&!options.forceClosed&&!options.forceInvalid){
   issues.push(...inspectBlocking({humans:cast,blockers:doorBoxes,tolerance:.027}),
      ...mAudit(cast,doorBoxes,frame,z,timeline.fps));
   if(!window.sampleProof&&!options.fast)issues.push(...inspectMeshSet(cast,doorBoxes,.003));
   if(older&&older.f===frame-1&&older.shot===z.id){
    for(let i=0;i<2;i++)for(let j=0;j<2;j++)
     if(V(...older.hands[i][j]).distanceTo(V(...o.hands[i][j]))>.146)issues.push('Temporal hand jump');
   }
   older=o;
  }
 }
 return o;
}
const jv=(k)=>k.getWorldPosition(V()).toArray();
function gaitTrace(f){
 const {actor}=cast[1], b=actor.bones, q=footPath(1,f), a=path(1,f), shoe=actor.meshes.find(m=>m.material.name==='BootSole');
 const n=shoe.geometry.attributes.position,tmp=V();
 const out={};
 for(const side of ['L','R']){
  const foot=b['foot'+side], leg=b['shin'+side], thigh=b['thigh'+side],arm=b['arm'+side],forearm=b['elbow'+side],hand=b['hand'+side];
  const inv=foot.matrixWorld.clone().invert(), heel={y:Infinity,z:0},toe={y:Infinity,z:0},bottom={y:Infinity,z:0},bounds=new T.Box3(),ceil={y:-Infinity}, flatMin=V();
  for(let i=0;i<n.count;i++){
    if((n.getX(i)<0)!==(side==='L'))continue;
    shoe.getVertexPosition(i,tmp).applyMatrix4(shoe.matrixWorld);
    const loc=tmp.clone().applyMatrix4(inv);bounds.expandByPoint(loc);
    const which=loc.z<.025?heel:toe;
    if(tmp.y<which.y){which.y=tmp.y;which.z=loc.z;which.p=tmp.toArray();}
    if(tmp.y<bottom.y){bottom.y=tmp.y;bottom.z=loc.z;bottom.p=tmp.toArray();}
    ceil.y=Math.max(ceil.y,tmp.y);
  }
  const Q=foot.getWorldQuaternion(new T.Quaternion());
  out[side]={ankle:jv(foot),knee:jv(leg),socket:jv(thigh),arm:jv(arm),elbow:jv(forearm),wrist:jv(hand),elbowBend:forearm.rotation.x,kneeFlex:leg.rotation.x,hipFlex:thigh.rotation.x,footQ:Q.toArray(),shinQ:leg.getWorldQuaternion(new T.Quaternion()).toArray(),heel,toe,bottom,localBounds:[bounds.min.toArray(),bounds.max.toArray()],plant:actor.plants?.[side]?.lift??null,authored:q[side]};
 }
 return {f,origin:jv(actor.root),hip:jv(b.hips),head:jv(b.head),yaw:a.yaw,L:out.L,R:out.R};
}
window.ariD= f=>{ const q=stage(f,true,{fast:true});return {g:gaitTrace(f),issues:q.issues,clearance:q.surface[1],doors:q.opening}; };

window.samplePlants=()=>cast.flatMap(({actor,name},i)=>['L','R'].map(side=>{
 const ankle=profile[i].b['foot'+side].getWorldPosition(V()),at=(!i||!window.legacyWalk)?footPath(i,sampleF)[side]:null;
 return {name,side,point:(at?.grounded?(!i?V(ankle.x-(at.x-at.flatX),.0034,ankle.z-(at.z-at.flatZ)):V(at.flatX,.0034,at.flatZ)):ankle).toArray(),lift:at?(at.grounded?0:Math.max(.003,at.loft||0)):actor.plants?.[side]?.lift??0,distance:cam.position.distanceTo(ankle)};
}));
window.inspectFrame=f=>stage(f,true).issues;
window.doorDetail=(f,opt)=>stage(f,true,opt||{fast:true});

window.causeDebug=f=>{const q=stage(f);const head=profile[0].b.head;const aim=new T.Vector3(0,0,1).applyQuaternion(head.getWorldQuaternion(new T.Quaternion()));return {f,bento:q.roots[0],ari:q.roots[1],head:aim.toArray(),door:q.opening};};
window.plantDebug=f=>{stage(f);return window.samplePlants();};
window.renderFrame=(f,override)=>{
  stage(f);
  if(window.auditView?.startsWith('gait-')){
    const st=set.set.visible,old=B.root.visible;set.set.visible=false;B.root.visible=false;diagFloor.visible=true;
    try{post.render(sc,cam,{...light.look,...override});}
    finally{set.set.visible=st;B.root.visible=old;diagFloor.visible=false;}
  }else post.render(sc,cam,{...light.look,...override});
};

const vertexScratch=V();
const bodyVertices=cast.map(({actor})=>actor.meshes.filter(m=>!m.userData.outline).map(m=>({m,ids:m.geometry.index?Uint32Array.from(new Set(m.geometry.index.array)):null})));
const poseAabb=(i)=>{
 const min=V(Infinity,Infinity,Infinity),max=V(-Infinity,-Infinity,-Infinity);
 for(const {m,ids} of bodyVertices[i])if(m.visible){
  const n=ids?.length??m.geometry.attributes.position.count;
  for(let j=0;j<n;j++){
   m.getVertexPosition(ids?ids[j]:j,vertexScratch).applyMatrix4(m.matrixWorld);
   if(!Number.isFinite(vertexScratch.x+vertexScratch.y+vertexScratch.z))throw Error('Non-finite indexed position: '+m.material.name+' '+j);
   min.min(vertexScratch);max.max(vertexScratch);
  }
 }
 return {min:min.toArray(),max:max.toArray()};
};
function aabb(node){const q=new T.Box3().setFromObject(node,true);return {min:q.min.toArray(),max:q.max.toArray()};}
window.sampleSceneContract=(f,ids)=>{
 stage(f);const targets={},panels={};
 return Object.fromEntries(ids.map(id=>{
  const [,who,label]=id.split('/'), i=who==='Bento'?0:1;
  const target=targets[i]??(targets[i]=poseAabb(i));
  const panel=panels[label]??(panels[label]=aabb(label==='left'?set.doorL:set.doorR));
  return [id,{target,panel}];
 }));
};
window.doorStage={stage,cast,T,doorBoxes,set,observations,path,bodyVertices,poseAabb,aabb};window.doorBeats=beats;window.doorPlants=plants;window.ready=true;
