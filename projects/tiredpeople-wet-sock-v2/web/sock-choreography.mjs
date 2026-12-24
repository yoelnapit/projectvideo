import {MathUtils,Vector3} from './lib/three.module.js';
const {smootherstep:ss,lerp:l}=MathUtils;
const gs=(f,c,s)=>Math.exp(-(((f-c)/s)**2));
const pi=Math.PI;
const H=[
  [152,133],[191,140],[231,167],[247,177],[258,186],[276,193],[305,219],[322,230],[345,239],[352,242]
];
export const events={
 wetLeft:30, firstLanding:34, reaction:72, bench:152, removeWide:189, freshCut:248,
 back:352, below:398, startAcross:429, plantAcross:486, startRight:502, secondLanding:536,wetRight:531,
 ending:578, frames:660
};
function remapAt(f){
 let i=0;
 while(i<H.length-2&&f>H[i+1][0])i++;
 const [x0,y0]=H[i],[x1,y1]=H[i+1],m=(y1-y0)/(x1-x0);
 function tangent(j){
  if(j===0)return .095;
  if(j===H.length-1)return .24;
  const a=(H[j][1]-H[j-1][1])/(H[j][0]-H[j-1][0]),b=(H[j+1][1]-H[j][1])/(H[j+1][0]-H[j][0]);
  return (2*a*b)/(a+b);
 }
 const t=Math.max(0,Math.min(1,(f-x0)/(x1-x0))),t2=t*t,t3=t2*t,d=x1-x0;
 return (2*t3-3*t2+1)*y0+(t3-2*t2+t)*d*tangent(i)+(-2*t3+3*t2)*y1+(t3-t2)*d*tangent(i+1);
}
export function benchmark(f){
 if(f>=events.bench&&f<events.back)return remapAt(f);
 return f<events.bench?Math.min(f,132):(243+(f-events.back)*.68);
}
export function chairDetails(f){
 const rises=ss(f,153,189),down=ss(f,324,350),lift=rises*(1-down);
 return {lift,z:.292-.066*lift};
}
export function poseOnTile(f, idle, blink, v){
 const d=events, val=f>=d.back;
 const E=(a,b)=>ss(f,a,b);
 let feet,shift,drop,tilt,travel,twist,yaw,pitch,roll,looks,grimace,armW=0, eD=0, relax=0;
 if(!val){
  const a=E(1,d.firstLanding), lift=.073*Math.sin(pi*a)**2, rest=E(52,79),low=E(74,94);
  const open=E(14,35), checked=E(40,64),react=gs(f,45,10);
  const look=E(35,61)*(1-E(110,137)), decide=E(114,146);
  const z=l(-.397,-.03,a)-.214*rest;
  feet={
    L:{z,lift:lift+.049*rest*(1-low),pitch:.059*Math.sin(pi*a)**2-.045*rest*(1-low),out:.009},
    R:{z:-.229,lift:0,pitch:0,out:.014}
  };
  travel=-.303+.190*open-.029*rest;
  shift=.015+.023*(1-open)*E(2,12)-.032*open+.028*checked;
  drop=.028+.031*open+.019*react+.007*low;
  tilt=.049+.105*open+.086*react+.110*look-.043*decide;
  twist=-.026-.083*look-.100*decide;
  yaw=-.057-.249*look-.562*decide;pitch=.077+.368*look+.034*react-.118*decide;
  roll=.027+.061*react+.039*look-.008*decide;
  looks=[-.21*look-.35*decide,-.28*look-.17*react];grimace=react>.53?'surprised':look>.35?'focused':'neutral';armW=.33*react+.15*open;
 }else{
  const attentive=E(363,403)*(1-E(482,505)); const preload=f>=398&&f<=450?gs(f,418,8.6):0;
  const lift=E(423,445)*(1-E(470,486)), move=E(429,486);
  const shiftOver=E(441,484), loadFront=E(471,506), trail=E(d.startRight,d.secondLanding);
  const miss=gs(f,d.wetRight+7,11),notice=E(534,557)*(1-E(592,627));
  const pull=E(551,572),plant=E(565,578),recover=E(575,601),sigh=E(584,638);
  const settle=E(597,643),rel=E(515,536),walkout=E(539,572);
  const baseRight=l(-.209+.180*trail-.172*pull,.262,recover);
  feet={
    L:{z:l(-.302,.273,move),lift:.067*lift+.0012*(1-move),pitch:-.085*lift+.018*move*(1-E(479,486)),out:.012},
    R:{z:baseRight,lift:.062*Math.sin(pi*trail)**2+.040*pull*(1-plant)+.052*Math.sin(pi*recover)**2,pitch:.045*Math.sin(pi*trail)**2-.045*pull*(1-plant)+.034*Math.sin(pi*recover)**2,out:.009}
  };
  travel=-.260+.291*shiftOver+.031*loadFront+.075*rel-.049*walkout+.128*recover-.023*gs(f,577,7);
  shift=.022+.030*preload+.040*attentive-.078*loadFront+.021*miss+.016*sigh;
  drop=.034+.027*shiftOver+.013*loadFront+.037*miss+.004*sigh-.040*recover;
  tilt=.045+.051*preload+.128*attentive+.051*loadFront+.141*miss-.067*settle;
  twist=.023-.102*attentive+.124*notice-.038*settle;
  yaw=-.048-.243*attentive+.299*notice+.238*settle;pitch=.095+.366*attentive+.343*notice-.097*settle;
  roll=-.006-.030*preload-.078*attentive+.085*notice-.044*sigh;
  looks=[-.21*attentive+.337*notice+.05*sigh,-.38*attentive-.416*notice+.043*sigh];
  grimace=sigh>.47?'tired':miss>.49?'surprised':attentive>.46?'focused':'neutral';
  armW=.16*attentive+.36*miss+.039*notice;
  eD=.12*loadFront+.08*miss;relax=settle;
 }
 const sway=.012*Math.sin(f*.068);
 return {frame:f,feet,shift:shift+relax*.44*idle.shift,drop,travel,tilt,
  twist, yaw:yaw+relax*.41*idle.yaw,pitch,roll:roll+relax*.40*idle.roll,
  blink,smile:val?0:.21*(1-E(26,50)),emotion:grimace,gaze:looks,
  pelvisRoll:(val?- .021:.018)+(val?.013:-.019)*Math.sin(f*.036)+eD*.034,
  pelvisYaw:(val?.032:-.037)*(1-.8*relax),
  arms:{
    L:{swing:.050+.187*armW+.036*eD+sway,bend:.176+.32*armW,raise:-.084+.138*armW+.04*eD,turn:.044,wave:.05+.032*armW,gesture:'rest'},
    R:{swing:.019+.217*armW+.042*eD-sway,bend:.172+.305*armW,raise:-.072+.143*armW+.043*eD,turn:.051,wave:.05+.039*armW,gesture:'rest'}
  }
 };
}
export function shoeV2(){
 return [
 [.185,-.010,.039,.033],[.170,-.010,.040,.033],[.150,-.009,.042,.034],[.130,-.009,.042,.034],
 [.106,-.010,.043,.036],[.080,-.011,.043,.037],[.058,-.012,.043,.042],[.038,-.015,.043,.052],
 [.013,-.011,.046,.064],[-.026,.010,.047,.084],[-.046,.035,.052,.052],[-.055,.062,.055,.036],
 [-.058,.091,.052,.031],[-.061,.114,.049,.027],[-.061,.137,.041,.024],[-.063,.151,.030,.018],[-.064,.165,.0019,.0019]
 ];
}





