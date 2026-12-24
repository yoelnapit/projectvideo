import {planWalk,naturalWalkPose,standingPose,walkProfile} from './rani-motion.js';
import {loadMocapClip,crossfadeMocap,applyMocapOverlay} from './mocap-layer.js';
import {ss,e,cl,mix} from './institution.mjs';
const pi=Math.PI, sin=Math.sin,cos=Math.cos,g=(t,c,w)=>Math.exp(-((t-c)**2)/(w*w));
export async function stagePerformance(actor,neighbor=false){
const names=['walk_casual','walk','turn','wave','sit','idle'];const clips=Object.fromEntries(await Promise.all(names.map(async n=>[n,await loadMocapClip(n)])));
const scale=actor.profile?.scale??1,B=actor.bones,leg=walkProfile(actor).leg;
const stance=k=>(B['thigh'+k].position.x+B['shin'+k].position.x+B['foot'+k].position.x)/scale;
const seqs=neighbor?[[[6.98,8.55,[.924,.78],[.842,.747],pi,pi,'L']]]:[
[[6.94,7.59,[.165,.765],[.202,.759],pi,pi,'L'],[11.11,13.05,[.202,.759],[-.55,.525],pi,pi,'R']],
[[14.88,18.09,[-.43,1.74],[-.43,.62],pi,pi,'R'],[28.01,28.85,[-.43,.62],[-.43,.445],pi,pi,'L'],[29.90,30.85,[-.43,.445],[-.47,.47],pi,pi+1.30,'R']],
[[30.53,36.75,[-.15,-2.65],[-.805,-.08],-.249,-.249,'R'],[39.60,41.02,[-.805,-.08],[-.98,-.057],-.249,pi/2,'L']]];
const recipes=seqs.map(segments=>segments.map(([a,b,from,to,facing,ending,lead])=>{
const dx=to[0]-from[0],dz=to[1]-from[1],dist=Math.hypot(dx,dz),startFrame=Math.round(a*30),frames=Math.round(b*30)-startFrame;
const plan=planWalk(actor,{distance:dist,frames,startFrame,fps:30,zStart:0,sustain:true,lead});
const goalSteps=(a>30&&a<31)?12:(a>14&&a<15)?6:a>11&&a<12?4:plan.steps; plan.steps=goalSteps;plan.stepLen=2*dist/(scale*(goalSteps-1));plan.lift=Math.min(plan.lift,.016+.085*dist/goalSteps);return{from,to,a,b,dx:dx/dist,dz:dz/dist,facing,ending,plan,dist}}));
return (t,f)=>{
const segs=recipes[neighbor?0:t<15?0:t<30.65?1:2],seg=segs.findLast(s=>t>=s.a)||segs[0];
let {a,b,from,dx,dz,facing,ending,plan,dist}=seg;
let pf=Math.max(plan.startFrame,Math.min(plan.endFrame,f)),p=naturalWalkPose({...plan,f:pf,smile:0,mood:'tired'});
const go=p.travel*scale,x=from[0]+dx*go,z=from[1]+dz*go;
const inside=t>=a&&t<=b,w=e(a-.03,a+.26,b-.33,b+.03,t),headingAt=u=>mix(facing,ending,ss(0,1,u))+(a>11&&a<12?1.22*Math.sin(pi*cl(u))**1.1:0),dir=headingAt(go/dist);
let idle=standingPose(actor,f,{fps:30,seed:neighbor?39:92}),v={...p,arms:{L:{...p.arms.L},R:{...p.arms.R}}};
for(let c of ['drop','pelvisYaw','pelvisRoll','shift','tilt','twist','roll','yaw','pitch'])v[c]=mix(idle[c]??0,p[c]??0,w);
for(let k of ['L','R'])for(let c of ['raise','swing','bend','turn','wave','pitch'])v.arms[k][c]=mix(idle.arms?.[k]?.[c]??0,p.arms[k][c]??0,w);
let feet={};for(let k of ['L','R']){
const s=k==='L'?-1:1,fo=p.feet[k],travel=fo.z*scale,ux=cl(travel/dist),angle=headingAt(ux),lat=stance(k)*scale+s*.008*scale;
const wx=from[0]+dx*travel+cos(angle)*lat,wz=from[1]+dz*travel-sin(angle)*lat;
const vx=(wx-x)/scale,vz=(wz-z)/scale;feet[k]={...fo,z:sin(dir)*vx+cos(dir)*vz,out:s*(cos(dir)*vx-sin(dir)*vz-stance(k)),contactHeight:fo.lift};}
v.travel=0;v.feet=feet;const act=neighbor?'idle':t>=40.65?'sit':t>=39.6?'turn':t<1.74||t>=5&&t<6.3||t>=37.6&&t<39.3?'wave':'idle';
const turn=e(39.58,39.93,40.75,41.05,t),seat=ss(40.76,41.56,t);
v=crossfadeMocap(v,clips.idle,clips[neighbor?'walk':'walk_casual'],w,f,30,{weight:.38,fatigue:.16,fromOpts:{speed:.64},toOpts:{startFrame:plan.startFrame,speed:.77}});
if(!neighbor&&act!=='idle')v=applyMocapOverlay(v,clips[act],f,30,{startFrame:act==='sit'?1223:act==='turn'?1187:0,speed:act==='wave'?.56:.72,weight:act==='sit'?.20*seat:act==='turn'?.26*turn:.10,loop:act!=='sit',fatigue:.25});
return{...v,x,z,a:dir,phase:w,amp:w*(p.arms.R.swing-p.arms.L.swing),recipe:[a,b,plan.steps],inside};};
}
