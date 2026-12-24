
import * as T from './lib/three.module.js';
export {V,Q,S,track} from './action-v3.mjs';
import {V,Q,S,track} from './action-v3.mjs';
export const fullFrames=390,tearStart=175,tearEnd=184,releaseFrame=184,firstChip=189.85,gravity=9.81;
export const holdU={front:.075,back:.925},holdV=0;
const leftKeys=[
 [0,.124,1.155,.507],[7,.134,1.173,.495],[14,.137,1.171,.484],[26,.124,1.151,.510],[36,.121,1.151,.518],
 [58,.122,1.155,.501],[79,.119,1.156,.491],[96,.130,1.170,.476],[106,.119,1.154,.509],[125,.125,1.149,.509],
 [148,.131,1.154,.493],[166,.135,1.160,.470],[175,.134,1.161,.454],[183,.126,1.161,.443],
 [193,.132,1.122,.452],[204,.130,1.134,.481],[221,.127,1.176,.483],[239,.128,1.181,.467],
 [267,.126,1.165,.475],[309,.120,1.146,.471],[389,.119,1.145,.474]];
const trim=[
 [0,-.101,1.155,.544],[7,-.117,1.172,.567],[14,-.120,1.174,.583],[26,-.104,1.150,.541],[36,-.104,1.145,.540],
 [55,-.102,1.156,.527],[73,-.103,1.165,.529],[90,-.106,1.172,.548],[96,-.107,1.174,.561],[108,-.103,1.151,.541],
 [125,-.107,1.150,.545],[147,-.109,1.148,.553],[166,-.108,1.150,.570],[175,-.108,1.152,.577],
 [181,-.108,1.149,.591],[184,-.108,1.151,.601]];
const keyed=[
 [0,0.030,.074,-.13],[12,-.090,.096,-.181],[26,.028,.083,-.10],[37,.143,.104,.062],[57,.181,.111,.22],
 [75,.116,.105,.14],[95,.091,.087,-.081],[108,.042,.090,-.077],[124,0.006,.104,-.071],[154,-.038,.116,-.063],
 [171,-.044,.130,-.078],[184,-.044,.130,-.078]];
// Pivot around the one surviving LEFT hold. Initial angular velocity is the
// unloading of held tension. Subsequently only gravity and angular damping,
// with later voluntary correction after the startle.
const pend=[],dt=1/240;let theta=.130,omega=8.85,roll=-.044,rollV=2.29;
for(let i=0;i<1682;i++){
 pend.push([theta,roll]);
 const phase=i*dt,spring=S(phase,.22,.53),damping=1.57+3.00*S(phase,.26,.53);
 omega+=(-gravity/.140*Math.sin(theta)-damping*omega-spring*20*(theta-.09))*dt;
 theta+=omega*dt;
 rollV+=(-gravity/.188*Math.sin(roll)-3.0*rollV+S(phase,.3,.6)*4.0*(-.059-roll))*dt;roll+=rollV*dt;
}
const getPend=f=>{
 const k=Math.max(0,(f-releaseFrame)*8),a=Math.min(pend.length-2,Math.floor(k));
 return pend[a].map((v,i)=>T.MathUtils.lerp(v,pend[a+1][i],k-a));
};
export const leftOpens=f=>0;
export const rightDrops=f=>S(f,releaseFrame,192);
export function layout(f){
 const [r0,a0,yaw]=track(f,keyed),[theta,roll]=f<releaseFrame?[a0,r0]:getPend(f);
 const X=V(Math.cos(yaw)*Math.cos(roll),Math.sin(roll),Math.sin(yaw)*Math.cos(roll)).normalize();
 const d=V(.038*Math.sin(f*.042),-Math.cos(theta),-Math.sin(theta)).addScaledVector(X,0);
 d.addScaledVector(X,-d.dot(X)).normalize();
 const N=d.clone().cross(X).normalize();
 const safeCatch=S(f,213,229)*(1-S(f,269,288)); const lower=.021+.036*S(f,237,300); const B=V(...track(f,leftKeys)).add(V(0,-lower-.019*safeCatch,.056*safeCatch));
 const l0=V(...track(f,trim)).add(V(0,-.021,0));
 const front=S(f,tearStart,tearEnd),load=S(f,158,184);
 // While sealed the two free tabs are already distinct, but the pouch mouth
 // still functions as one welded envelope. After break the pouch follows B.
 const heldBias=.016*S(f,189,201); const hinge=B.clone().addScaledVector(X,-.103-heldBias).addScaledVector(d,.016).addScaledVector(N,.014+.023*front);
 const relaxR=hinge.clone().addScaledVector(X,-.103).addScaledVector(d,-.002).addScaledVector(N,.058+Math.max(0,theta)*.014); const F=l0.clone().lerp(relaxR,S(f,184,189));
 const freed=V(...track(f,[[0,...trim[0].slice(1)],[184,-.146,1.147,.624],
 [188,-.172,1.161,.622],[193,-.198,1.169,.585],[203,-.218,1.148,.505],[217,-.238,1.042,.373],
 [228,-.251,.997,.344],[254,-.246,.980,.351],[389,-.249,.977,.354]]));
 const aperture=.0028+.047*front*(1-.46*S(f,211,254));
 const pouchDepth=front*.051, mouth=hinge.clone().addScaledVector(N,.019*front);
 const adjust=S(f,36,44)*(1-S(f,55,72)); const releaseMove=S(f,180,184), Regrip=F.clone().add(V(-.048*adjust-.038*releaseMove,.026*adjust+.017*releaseMove,.022*adjust+.023*releaseMove)); return {f,center:hinge,X,d,N,rawFront:F,rawBack:B,R:f<releaseFrame?Regrip:freed,L:B,lHover:V(),front,tilt:theta,pull:load,
  frontDepth:pouchDepth,backDepth:.036*front,aperture,mouth,tension:S(f,151,177)*(1-S(f,180,187)),foilFold:0,brace:0,support:0};
}
