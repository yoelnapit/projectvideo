import * as T from './lib/three.module.js';
import {world,V,P,L,C,S,M,mk,group,cylinder} from './world.mjs';import {effects} from './effects.mjs';import {performer} from './performer.mjs';import {solveBody} from './body-control.js';import {inspectHands} from './rani-motion.js';import {inspectBlocking} from './stage-clearance.js';import {createFinish} from './finish.js';import {validatePerformance} from './gesture.js';import {inspectMeshSet} from './stage-clearance.js';import {inspectMouth} from './mouth-surface.js';
const tl=await(await fetch('./timeline.json')).json(),W=+new URLSearchParams(location.search).get('w')||1080,H=Math.round(W*16/9),ren=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
ren.setSize(W,H,false);ren.setPixelRatio(1);ren.shadowMap.enabled=true;ren.shadowMap.type=T.PCFSoftShadowMap;ren.toneMapping=T.ACESFilmicToneMapping;ren.toneMappingExposure=1.07;document.body.appendChild(ren.domElement);
const sc=new T.Scene(),cam=new T.PerspectiveCamera(40,W/H,.016,160),post=createFinish(ren,W,H),w=await world(sc,ren),fx=effects(sc,w),a=await performer(sc,w,{solveBody,inspectBlocking,inspectHands});validatePerformance(tl,a.cast.map(x=>x.name));
const hemi=new T.HemisphereLight(0xa3c1e3,0x14171c,.33);sc.add(hemi);
const key=new T.DirectionalLight(0xbcd2e5,1.12);key.position.set(-6,5.5,-6);key.target.position.set(0,0,0);key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.1,far:25});key.shadow.bias=-.00055;key.shadow.normalBias=.010;sc.add(key,key.target);
const fill=new T.DirectionalLight(0x9db8c8,.15);fill.position.set(3,2,2);sc.add(fill);
const warm=new T.DirectionalLight(0xc9875a,.032);warm.position.set(-3,1,2);sc.add(warm);
const rimStone=mk(w.island,new T.IcosahedronGeometry(1,2),w.rockMat,-.63,w.h(-.63,.80)+.004,.81);rimStone.visible=false;rimStone.scale.set(.40,.019,.24);rimStone.rotation.z=.08;
const wet=M('#46373c',.2,.12,{envMapIntensity:1.35});const veinG=group(w.island);for(let n=0;n<16;n++){let sign=n%2?1:-1,x=-1.66+(n%8)*.46+.06*Math.sin(n*13),pts=[];for(let k=0;k<7;k++){let u=k/6,z=w.seam(x)+sign*(.75+.27*u)*w.halfWidth(x);let xx=x+.095*Math.sin(3*u+n*.61);pts.push(V(xx,w.h(xx,z)+.022+.07*(1-u),z))}let o=mk(veinG,new T.TubeGeometry(new T.CatmullRomCurve3(pts),12,.0032+(n%3)*.0012,5,false),wet);o.castShadow=false}
let focus=2,lastF=-1,st,dbg,part;
const worldPoint=(x,y,z)=>w.island.localToWorld(V(x,y,z));
function shot(pos,look,fov,roll=0){cam.position.copy(pos);cam.up.set(0,1,0);cam.lookAt(look);cam.rotateZ(roll);cam.fov=fov;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);focus=pos.distanceTo(look)}
function follow(t,f){const fire=w.island.localToWorld(fx.fi.position.clone().add(V(.015,.20,.0))),rim=worldPoint(0,.08,0),ember=w.island.localToWorld(fx.ember.position.clone());const breathe=.004*Math.sin(t*1.12),r=S(t,0,7.88);
 if(t<7.88){let u=t/7.88;shot(V(-1.51+.23*u,.67+.06*u,2.23-.18*u),fire.clone().add(V(.05,-.005,0)),42.6-.8*u,-.015+.014*u)}
 else if(t<14.40){let u=(t-7.88)/6.52;shot(V(-8.4-u*2.60,3.85+u*.65,11.55+u*3.3),V(-.12,-.32,.0),52.5+1.6*u,-.012)}
 else if(t<20.04){let u=(t-14.4)/5.64;shot(V(1.31-.31*u,.36+.06*u,2.607-.17*u),V(.54,.28,1.787-.04*u),37.4,-.035)}
 else if(t<29.50){let u=(t-20.04)/9.46;shot(V(1.4-.42*u,.57+.15*u,-1.74+.25*u),V(-.19+.12*u,.23+.045*u,-.04),42.3,-.12+.024*u)}
 else if(t<32.52){let u=(t-29.50)/3.02;const pos=ember.clone().add(V(.53-.07*u,.24+.05*u,-.72+.10*u));let target=ember.clone().add(V(.035,-.012,0));shot(pos,target,39.2+.7*u,-.04)}
 else if(t<36.86){let u=(t-32.52)/4.34,k=Math.exp(-5*(t-32.52));shot(V(-.94+.09*u+.034*k*Math.sin(t*68),.48+.013*k*Math.sin(t*52),-.78-.12*u),V(-.43,.11,w.seam(-.43)),38,-.10+.027*k*Math.sin(t*65))}
 else if(t<42.28){let u=(t-36.86)/5.42;shot(V(-2.28-.32*u,.57+.045*u,1.06+.24*u),V(.20,-.18,-2.01),42.8,-.035)}
 else if(t<45.02){let u=(t-42.28)/2.74;let feet=a.b.footR.getWorldPosition(V()).lerp(a.b.footL.getWorldPosition(V()),.5);shot(feet.clone().add(V(.55,.24,.71)),feet.clone().add(V(-.035,.075,-.075)),42.4,-.025)}
 else if(t<47.72){let u=(t-45.02)/2.7;let palm=a.shell.localToWorld(V(.03,0,0));shot(palm.clone().add(V(-.39+.065*u,.16-.035*u,-.28-.04*u)),palm.clone().add(V(-.015,-.016,-.025)),38.2,-.04)}
 else if(t<51.72){let u=(t-47.72)/4;shot(V(-.94+.22*u,.72+.13*u,-1.46+.21*u),V(-.13+.13*u,.075,-.12+.14*u),37-.8*u,-.16)}
 else if(t<61.84){let u=(t-51.72)/10.12;shot(V(-.86+.40*u,1.16+.22*u,-1.86+.18*u),V(-.24+.043*u,-.032,-.072),49-2.5*u,-.17+.065*u)}
 else if(t<65.90){let u=(t-61.84)/4.06;shot(V(-.38+.13*u,1.43-.11*u,-1.62+.08*u),V(-.19+.28*S(t,61.84,64.0),-.035,.02+.155*S(t,61.84,64.0)),45-1.4*u,-.09+.02*u)}
 else{let u=.78*S(t,65.90,68.25)+.22*S(t,67.1,70.62),q=S(t,66.05,69.90),look=V(.03,-.04-1.02*u,.16-.15*u);shot(V(L(-.25,-12.0,u),L(1.32,10.8,u),L(-1.54,15.85,u)-.16*S(t,70.6,71.4)),look,L(42,49,q),L(-.055,.04,u))}
}
let last=-1;
function stage(f,capture=false){last=f;let t=C(f/30,0,71.4);part=tl.shots.find(s=>f>=s.start&&f<s.end)?.id||tl.shots.at(-1).id;const wide=(S(t,7.68,7.88)*(1-S(t,14.32,14.4))+.94*S(t,66.42,67.56));key.intensity=1.17+1.19*wide;hemi.intensity=.34+.20*wide;fill.intensity=.15+.12*wide;st=fx.update(t,cam);let fl=.06*Math.sin((t-.41)*21)*Math.exp(-5*Math.max(0,t-.41))*(t>.41&&t<1.65)+.065*Math.sin((t-6.16)*24)*Math.exp(-5*Math.max(0,t-6.16))*(t>6.16&&t<7.3);rimStone.position.y=w.h(-.63,.80)+.004+fl;rimStone.rotation.z=.08+fl*1.65;fx.fi.position.y+=fl*.70;veinG.visible=t>=48&&t<67;
 dbg=a.update(t,cam,false);follow(t,f);if(capture){dbg=a.update(t,cam,true);fx.flame.material.uniforms.eye.value.copy(fx.flame.worldToLocal(cam.position.clone()));}fx.eyeM.uniforms.flashP.value.fromArray(dbg.tip);sc.updateMatrixWorld(true);return t}
window.renderFrame=(f)=>{const t=stage(f,true);post.render(sc,cam,{focus,cinf:t<7.88?1.2:t>=29.5&&t<32.52?1.5:.48,near:.72,inkStrength:0,creaseStrength:0,cinematic:true,halation:.028,film:.93,printGrain:.009,sat:.83,vig:.27,exposure:.91*(1-S(t,71.21,71.38))})};
window.inspectFrame=f=>{const t=stage(f);let errors=a.check(f,part);if(!cam.position.toArray().every(Number.isFinite))errors.push('Nonfinite camera');if(t>45.27&&t<64&&dbg.direction[1]>.15)errors.push('Flashlight aims upward');if(t>39.76&&t<44.0&&st.steam>.0001)errors.push('Unexpected breath after cessation');return errors};
window.sampleSceneContract=(f,asked)=>{stage(f);return Object.fromEntries(asked.map(k=>[k,a.gripSample()]))};
window.islandAudit=(f)=>{stage(f);return {f,pose:dbg,grip:a.gripSample(),nsole:a.soleCount,patch:Object.fromEntries(Object.entries(a.patches).map(([k,v])=>[k,v.indices.length])),cam:cam.position.toArray()}};
window.layerProbe=()=>({sc,w,fx,a,cam,post,ren});window.ready=true;
