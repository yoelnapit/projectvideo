import {createHandPerformance} from './hand-performance-v2.mjs';
import * as T from './lib/three.module.js';
import {raniDriver,standingPose,blinkAt,reachWrist,inspectHands} from './rani-motion.js';
import {loadMocapClip,crossfadeMocap} from './mocap-layer.js';
import {solveBody} from './body-control.js';
import {inspectMouth} from './mouth-surface.js';import {inspectNeckline} from './cast-design.js';
const {sin,cos,PI,abs,max,min}=Math; const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=(t,a=0,b=1)=>Math.max(a,Math.min(b,t));const s=(a,b,t)=>{let v=clamp((t-a)/(b-a));return v*v*(3-2*v)}; const pulse=(a,b,c,d,t)=>s(a,b,t)*(1-s(c,d,t));const g=(x,a,w)=>Math.exp(-(((x-a)/w)**2));
const keyTimes=[342,352,359,371,383,474,484,493,507,515,528,537,545,559,569];
export const cueFrames=keyTimes;
export function chairState(f){
 const h=.361-.035*s(20,29,f)-.050*s(25,73,f)+.085*s(113,138,f)-.105*s(175,209,f)+.105*s(253,278,f)-.154*s(366,455,f);
 let up1=pulse(100,116,142,159,f),up2=pulse(237,258,289,318,f);
 const hipGoal=h+.032*(1-s(0,12,f))+.044*up1+.057*up2-.022*pulse(273,281,288,299,f);
 let r1=pulse(79,103,144,161,f),r2=pulse(209,237,284,305,f),lever=pulse(105,112,136,143,f)+pulse(243,252,276,283,f);
 return {h,hipGoal,up:up1+up2,reach:r1+r2,lever,guard:pulse(288,316,351,370,f),resign:s(410,459,f),lost:pulse(27,51,82,100,f)+pulse(183,204,212,232,f),look:pulse(63,94,140,172,f)+pulse(197,222,279,309,f)};
}
function selected(a,material,test,stride=1){let out=[];for(let m of a.meshes){if(!m.isSkinnedMesh||!test||!material.test(m.material.name))continue;let idx=m.geometry.attributes.skinIndex,w=m.geometry.attributes.skinWeight,vs=m.geometry.attributes.position;for(let i=0;i<vs.count;i+=stride){let bone=m.skeleton.bones[idx.getX(i)].name;if(test(bone,i,vs,w.getX(i)))out.push([m,i])}}return out}
function near(arr,fn){let hit=Infinity,p=V(),best=V();for(let [m,i] of arr){m.getVertexPosition(i,p).applyMatrix4(m.matrixWorld);let d=fn(p);if(d<hit){hit=d;best.copy(p)}}return {p:best,gap:hit}}
const basis=(a,b)=>{a=a.clone().normalize();b=b.clone().addScaledVector(a,-a.dot(b)).normalize();return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(a,b,a.clone().cross(b)))};
export async function performance(B,chair,office){let b=B.bones,drive=raniDriver(B),idle=await loadMocapClip('idle'),sit=await loadMocapClip('sit'),wp=n=>b[n].getWorldPosition(V());let invs={};for(let k of ['L','R']){let h=b['hand'+k];let mid=h.worldToLocal(wp('MiddleDistal'+k)),th=h.worldToLocal(wp('Thumb'+k));invs[k]=basis(mid,th).invert()}
 let seatP=selected(B,/indigo denim/i,(n)=>n==='hips'||n.startsWith('thigh'),2),bootP=selected(B,/^BootSole$/,(n)=>/foot/.test(n),3),handP={},indexP={};for(let k of ['L','R']){indexP[k]=selected(B,/SoftPeach/,(n,i,vs,w)=>n==='IndexDistal'+k&&w>.23,2);handP[k]=selected(B,/SoftPeach/,(n,i,vs,w)=>n.endsWith('Distal'+k)&&w>.13,3)}let init={feet:{L:{z:.291,out:.043},R:{z:.302,out:.039}},drop:.23};drive(init);B.root.updateMatrixWorld(true);let ground=near(bootP,p=>p.y).gap;B.root.position.y-=ground;B.root.updateMatrixWorld(true);
 const hands=await createHandPerformance(B,chair,office); let last,solvedPose;
 function update(f){let st=chairState(f);chair.update(st.h,st.lever,st.up,st.reach);office.resetKeys();let t=f/30,base=standingPose(B,f,{fps:30,seed:1});let p=crossfadeMocap(base,idle,sit,max(st.up,.44*pulse(0,6,12,23,f),.64*st.guard),f,30,{weight:.29,fatigue:.46,fromOpts:{speed:.35},toOpts:{startFrame:87,speed:.56}});let ht=st.hipGoal;
 const glance=st.look,torq=pulse(87,108,144,167,f)+.86*pulse(222,246,276,304,f);let jerks=.075*g(f,32,8)+.08*g(f,181,6),caut=pulse(291,316,330,353,f);
 const armHome=(k,hand)=>({ ...p.arms[k],raise:-.26,swing:.28,bend:.93,turn:.98,wave:-.32,pitch:.09,gesture:'rest',fingers:[.14,.22,.26,.30,.37]});const pressRight=st.reach;
 p={...p,frame:f,shift:.003*sin(t*1.3)+.023*torq,travel:.018+.027*st.up+.007*st.resign,feet:init.feet,tilt:.063+.130*st.up+.065*st.resign+.054*torq+p.tilt*.42+.070*g(f,435,32),twist:.025+p.twist*.30+.135*torq,leanRoll:-.018-.065*torq+.010*sin(t*1.04),pelvisRoll:p.pelvisRoll*.17+.019*torq,pelvisYaw:(p.pelvisYaw||0)*.21+.033*torq,roll:p.roll*.24-.039*torq,
 pitch:.088+.085*pulse(311,322,325,335,f)+.32*glance+.105*st.resign-.09*g(f,39,14)+.035*caut+p.pitch*.17,yaw:-.19-.085*pulse(309,323,328,339,f)+.65*glance-.13*st.resign+.017*sin(t*.83),gaze:[-.29+.95*(pulse(57,75,139,156,f)+pulse(194,208,277,293,f)),-.11-.85*glance+.26*g(f,181,10)-.22*g(f,214,8)+.28*st.resign],blink:Math.max(.19*st.resign+ .13*g(f,485,15),blinkAt(t),.75*g(f,320,2.8)*pulse(308,314,326,332,f),.87*g(f,225,3.3),.68*g(f,450,7)),smile:0,emotion:'tired',expressionWeight:.54+.39*st.resign-.24*st.lost,face:{squint:.12+.39*st.resign-.20*st.lost,browLiftR:.025+.42*st.lost-.29*g(f,214,9),browLiftL:.035+.20*st.lost-.12*g(f,213,8),cornerL:-.035-.12*st.resign,cornerR:-.06},arms:{L:armHome('L'),R:armHome('R')}};
 hands.prepare(p,f,st);
 // Pelvis is solved to the actual trousers over the cushion footprint; stretching an entire actor with its seat would unplant the feet.
 let errors=[];let drop=.703-ht-.075;let skin;for(let it=0;it<7;it++){p.drop=drop;errors=solveBody(B,drive,p);B.root.updateMatrixWorld(true);skin=near(seatP,q=>abs(q.x)<.236 && q.z>-.283 && q.z<.058?q.y-chair.physicalTop(q.x,q.z):Infinity);let err=skin.gap-(ht-st.h+.0011);if(abs(err)<.00030)break;drop+=clamp(err,-.19,.19)}
 solvedPose=p;let {witness,tap,errors:handErrors=[]}=hands.apply(f,st,p,drive);errors.push(...handErrors);
 let btm=near(bootP,q=>q.y);last={f,st,witness,skin:skin.p.toArray(),seatGap:skin.gap,sole:btm.gap,tap,errors};return last}
 return{update,last:()=>last,basePose:()=>solvedPose,drive,seatP,bootP,B,keyTimes,hands,check:()=>[...last.errors,...inspectHands(B),...inspectMouth(B),...inspectNeckline(B)]}
}