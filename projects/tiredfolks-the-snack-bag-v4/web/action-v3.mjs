import * as T from './lib/three.module.js';
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion(),S=T.MathUtils.smootherstep;
const clamp=T.MathUtils.clamp;
export const fullFrames=396, tearStart=192, tearEnd=208, firstChip=207, gravity=9.81;
export const holdU={front:.29,back:.71}, holdV=.043;
export function track(f,keys){
 let i=0;while(i<keys.length-2&&f>keys[i+1][0])i++;
 const [a,b]=[keys[i],keys[i+1]],dt=b[0]-a[0],t=clamp((f-a[0])/dt,0,1);
 const d=(m,n)=>m*n>0?2*m*n/(m+n):0;
 return a.slice(1).map((v,j)=>{
  const k=j+1,p=b[k],s=(p-v)/dt,a0=keys[i-1],b1=keys[i+2];
  const m=a0?d((v-a0[k])/(a[0]-a0[0]),s):0,n=b1?d(s,(b1[k]-p)/(b1[0]-b[0])):0;
  return (2*t*t*t-3*t*t+1)*v+(t*t*t-2*t*t+t)*m*dt+(-2*t*t*t+3*t*t)*p+(t*t*t-t*t)*n*dt;
 });
}
const centerKeys=[
 // frame x, height, depth, tilt, yaw, apparent seam roll
 [0,.035,1.078,.555,.064,-.110,.041],[9,.030,1.086,.559,.071,-.133,.011],
 [15,.025,1.082,.568,.084,-.141,-.055],[24,.029,1.061,.551,.043,-.069,.041],
 [36,.037,1.045,.552,.040,.122,.172],[57,.049,1.064,.535,.074,.352,.258],
 [75,.035,1.069,.529,.081,.309,.173],[87,.029,1.087,.545,.055,.154,.045],
 [98,.028,1.114,.542,.096,.099,-.069],[104,.026,1.107,.539,.103,.069,-.104],
 [112,.029,1.084,.542,.082,.081,.013],[126,.019,1.062,.569,.074,.028,-.043],
 [148,.012,1.051,.563,.063,.018,-.016],[169,.013,1.057,.555,.060,-.033,-.019],
 [182,.022,1.070,.554,.064,-.051,.058],[191,.021,1.079,.555,.081,-.066,.093],
 [197,.016,1.069,.562,.240,-.079,.062],[203,.004,1.064,.576,.713,-.091,-.041],
 [209,-.014,1.048,.582,1.332,-.143,-.055],[217,-.014,1.056,.574,1.708,-.181,-.080],
 [228,-.020,1.063,.563,1.457,-.178,-.046],[251,-.014,1.064,.559,.901,-.099,.008],
 [276,.007,1.067,.551,.537,-.084,.028],[304,.030,1.047,.532,.334,-.060,.051],
 [332,.038,1.054,.534,.196,-.057,.065],[372,.037,1.053,.534,.182,-.057,.062],
 [395,.035,1.050,.533,.180,-.054,.055]];
const gapKeys=[
 // independently loaded front (+normal) and rear (-normal) folds
 [0,.0109,.0101],[10,.0196,.0113],[15,.0233,.0110],[25,.0105,.0093],
 [37,.0103,.0087],[67,.0132,.0094],[81,.0138,.0109],[95,.0192,.0195],
 [103,.0220,.0194],[116,.0123,.0107],[143,.0137,.0126],[169,.0179,.0151],
 [184,.0215,.0190],[190,.0256,.0195],[194,.0302,.0202],[199,.0465,.0263],
 [205,.0728,.0389],[210,.0840,.0435],[222,.0761,.0403],[235,.0665,.0372],
 [264,.0545,.0345],[290,.0480,.0314],[319,.0403,.0282],[395,.0376,.0240]];
export const peelStrength=(f)=>S(f,192,205);
export const leftOpens=(f)=>S(f,40,55)*(1-S(f,71,83));
export const rightDrops=(f)=>S(f,294,324);
export function layout(f){
 const [x,y,z,tilt,yaw,roll]=track(f,centerKeys),[frontDepth,backDepth]=track(f,gapKeys);
 const catchLoad=S(f,187,200)*(1-S(f,218,248)); const elbowClear=S(f,198,210)*(1-S(f,220,234)); const center=V(x,y+.027*elbowClear,z-.069*catchLoad);
 const X=V(Math.cos(yaw)*Math.cos(roll),Math.sin(roll),Math.sin(yaw)*Math.cos(roll)).normalize();
 const d=V(.045*Math.sin(f*.062),-Math.cos(tilt),-Math.sin(tilt));
 d.addScaledVector(X,-d.dot(X)).normalize();
 const N=d.clone().cross(X).normalize();
 const F=center.clone().addScaledVector(X,(holdU.front-.5)*.227).addScaledVector(d,.0088).addScaledVector(N,frontDepth);
 const B=center.clone().addScaledVector(X,(holdU.back-.5)*.227).addScaledVector(d,.0087).addScaledVector(N,-backDepth);
 const diagonal=track(f,[[0,0,0,0],[186,0,0,0],[196,.003,-.004,.004],[204,-.011,-.017,.017],
 [212,-.012,-.026,.030],[226,-.009,-.008,.020],[259,-.002,-.005,.012],[289,0,-.004,0],[395,0,-.004,0]]);
 F.add(V(diagonal[0],diagonal[1]*.67,diagonal[2]*.68));
 const pull=frontDepth+backDepth;
 // No split until depth loading crosses the tear threshold. Retain an open
 // leaf after it has peeled and subsequently relaxed.
 const pass=S(pull,.045,.112),front=Math.max(pass*S(f,191,194),.82*S(f,204,218));
 const refl=S(f,199,215)*(1-S(f,267,298));
 const looseF=F.clone().lerp(V(-.242,.975,.361),rightDrops(f));
 const hover=V(...track(f,[[0,0,0,0],[38,0,0,0],[52,.037,.034,-.035],[62,.046,.041,-.016],[72,.023,.022,.007],[84,0,0,0],[395,0,0,0]]));
 const mouth=center.clone().addScaledVector(X,-.019).addScaledVector(d,-.0033).addScaledVector(N,frontDepth*.51-backDepth*.38);
 return {f,center,X,d,N,rawFront:F,rawBack:B,R:looseF,L:B,lHover:hover,front,tilt,pull,frontDepth,backDepth,
  mouth,tension:S(pull,.025,.092),foilFold:refl,brace:S(f,118,132)*(1-S(f,179,191)),support:S(f,312,347)};
}
