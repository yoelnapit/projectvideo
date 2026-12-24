export const beats={hitRed:[14,29],redBody:46,blueBegin:168,blueYaw1:209,blueReset:248,blueYaw2:281,park:331,basket:391,brush:474,kick:474,goodRoll:[476,520]};
export const basketHome={x:-1.316,z:1.153};
const clamp=(x)=>Math.max(0,Math.min(1,x)),lerp=(a,b,t)=>a+(b-a)*t;
const s=(f,a,b)=>{const x=clamp((f-a)/(b-a));return x*x*x*(10+x*(-15+6*x));};
const p=(f,a,b,c,d)=>s(f,a,b)*(1-s(f,c,d));
const g=(f,a,w)=>Math.exp(-(((f-a)/w)**2));
export const thump=(f,j,u,v)=>g(f,j,u)-.39*g(f,j+v,u*.75);
const curve=(keys,f)=>{
 if(f<=keys[0][0])return keys[0][1];
 const i=keys.findIndex(k=>k[0]>=f); if(i===-1)return keys.at(-1)[1];
 const [x,a]=keys[i-1],[y,b]=keys[i],h=y-x,z=(f-x)/h;
 const near=(i)=>i<1||i>=keys.length?0:(keys[i][1]-keys[i-1][1])/(keys[i][0]-keys[i-1][0]);
 const w=(i)=>{const a=near(i),b=near(i+1);return a*b<=0?0:Math.sign(a)*Math.min(2*Math.abs(a),2*Math.abs(b),.5*Math.abs(a+b));};
 return (2*z*z*z-3*z*z+1)*a+(z*z*z-2*z*z+z)*h*w(i-1)+(-2*z*z*z+3*z*z)*b+(z*z*z-z*z)*h*w(i);
};
const cartX=[[0,.729],[12,.729],[22,.675],[29,.638],[42,.642],[65,.641],[84,.629],[105,.637],[122,.637],[143,.708],[165,.715],[190,.690],[212,.606],[235,.429],[252,.354],[275,.350],[289,.292],[306,.162],[328,.056],[344,.073],[474,.073],[487,.064],[612,.064]];
const cartZ=[[0,-.830],[10,-.709],[22,-.465],[29,-.423],[37,-.446],[50,-.446],[68,-.411],[83,-.396],[103,-.449],[119,-.451],[144,-.607],[162,-.614],[172,-.586],[187,-.515],[208,-.270],[222,-.125],[239,-.050],[253,-.035],[268,-.035],[285,.162],[304,.577],[325,1.081],[339,1.191],[365,1.232],[414,1.239],[474,1.242],[612,1.242]];
const cartH=[[0,.007],[13,.006],[19,-.072],[27,-.194],[42,-.173],[62,-.173],[83,-.205],[104,-.191],[124,-.191],[147,.130],[165,.113],[184,.075],[203,-.045],[218,-.305],[240,-.417],[259,-.386],[280,-.290],[305,-.158],[340,-.095],[474,-.095],[489,-.078],[612,-.078]];
const caster=[[0,.017],[15,.017],[25,-1.285],[43,-1.275],[64,-1.18],[83,-1.32],[111,-1.315],[133,-.784],[150,-.998],[167,-1.229],[182,-1.084],[206,-1.156],[233,-1.130],[256,-1.098],[274,-1.095],[302,-1.069],[338,-.970],[474,-.970],[477,-.710],[488,-.064],[612,-.064]];
export const cartRoute=(which,f)=>{
 const h=curve(cartH,f), run=curve([[0,0],[474,0],[477,.035],[483,.136],[493,.270],[508,.397],[524,.443],[612,.443]],f);
 return {x:curve(cartX,f)-.079*run,z:curve(cartZ,f)+run,h,ang:[curve(caster,f),.025-.12*p(f,210,226,247,281)+.095*p(f,285,330,474,491),0,0]};
};
const world=(x,z,r)=>[r.x+Math.cos(r.h)*x+Math.sin(r.h)*z,r.z-Math.sin(r.h)*x+Math.cos(r.h)*z];
const wheels=[[-.225,.418],[.225,.418],[-.218,-.370],[.218,-.370]];
const tireRadius=.063;
export const wheelTrack={};
for(const w of ['blue']){
 wheelTrack[w]=wheels.map((wheel,i)=>{
  const spin=[0];let prev=null;
  for(let f=0;f<613;f++){
   const r=cartRoute(w,f),[ax,az]=wheel,q=r.ang[i],h=r.h+q;
   const [x,z]=world(ax-.043*Math.sin(q),az-.043*Math.cos(q),r);
   if(prev){
    const hMean=.5*(prev.h+h),d=(x-prev.x)*Math.sin(hMean)+(z-prev.z)*Math.cos(hMean);
    const lock=i===0?1-.992*s(f,17,26)*(1-s(f,474,490)):1;
    spin[f]=spin[f-1]+d*lock/tireRadius;
   }
   prev={x,z,h};
  }
  return spin;
 });
}
export const bumpPoint=()=>{
 const k=cartRoute('blue',beats.brush),i=k.ang[0];const at=world(wheels[0][0]-.043*Math.sin(i),wheels[0][1]-.043*Math.cos(i),k);
 return {x:at[0],z:at[1],yaw:k.h+i};
};
const outX=[[325,.145],[335,-.065],[350,-.382],[368,-.811],[384,-.812],[398,-.821],[419,-.752],[440,-.654],[452,-.646],[469,-.671],[476,-.648],[486,-.681],[502,-.676],[526,-.675],[545,-.738],[574,-.680],[612,-.598]];
const outZ=[[325,.236],[336,.249],[352,.436],[369,.784],[385,.877],[398,.919],[415,1.048],[438,1.326],[451,1.454],[461,1.464],[470,1.455],[476,1.477],[487,1.462],[522,1.468],[539,1.647],[567,2.108],[590,2.595],[612,2.983]];
function path(f){
 if(f>=325)return {x:curve(outX,f),z:curve(outZ,f)};
 const q=cartRoute('blue',f);
 const catchUp=.038*p(f,18,28,31,40)-.031*p(f,38,47,59,70);
 const brace=.031*p(f,57,75,85,103)-.035*p(f,109,129,147,174)+.024*p(f,191,214,234,253);
 const bend=.026*p(f,61,72,85,108)-.024*p(f,142,154,167,186);
 const [x,z]=world(bend,-.948+catchUp+brace,q),d=s(f,309,325);
 return {x:lerp(x,.145,d),z:lerp(z,.236,d)};
}
export function bodyRoute(f){
 const a=path(f),b=path(Math.min(611,f+1)),c=path(Math.max(0,f-1));
 return {...a, pace:clamp(22*Math.hypot(b.x-c.x,b.z-c.z))};
}
const facing=[[0,.009],[25,-.025],[44,-.083],[100,-.092],[151,.035],[175,.073],[211,-.141],[236,-.203],[265,-.254],[285,-.190],[310,-.180],[334,-.238],[347,-.640],[374,-.69],[390,-.66],[409,-.089],[433,.033],[449,.361],[460,.666],[473,.888],[480,.804],[493,.677],[510,.502],[526,.311],[545,.071],[571,.012],[612,.005]];
export const bodyTurn=(f)=>curve(facing,f);
const phases={
 L:[[24,45],[115,135],[150,168],[190,211],[222,241],[275,290],[297,310],[317,330],[346,364],[420,437],[528,549],[568,588]],
 R:[[2,23],[53,68],[137,152],[172,191],[211,225],[242,257],[289,305],[309,321],[330,346],[364,375],[399,419],[437,451],[459,492],[547,570],[588,607]]
};
const anchors={L:[],R:[]};
for(const side of ['L','R']){
 const sign=side==='L'?-1:1;
 const start=path(0);
 anchors[side].push({x:start.x+sign*.107,z:start.z+(side==='R'?-.073:.057),h:0,pitch:0,heading:.009});
 for(const [a,b] of phases[side]){
  const now=path(Math.min(611,b+5)),angle=bodyTurn(Math.min(611,b+2));
  const am=Math.hypot(path(Math.max(0,b-9)).x-now.x,path(Math.max(0,b-9)).z-now.z)>0.16?.105:.069;
  let x=now.x+sign*.111*Math.cos(angle)+am*Math.sin(angle),z=now.z-sign*.111*Math.sin(angle)+am*Math.cos(angle);
  // Foot glances off the edge while traversing the existing left aisle, not by purposeful kick.
  if(side==='R'&&b===68){x+=.028;z-=.112;}
  if(side==='L'&&b===310){z-=.112;x-=.026;}
  if(side==='L'&&b===437){x=-.784;z=1.437;}
  if(side==='R'&&b===451){x=-.541;z=1.399;}
  if(side==='R'&&b===492){x=-.546;z=1.553;}
  anchors[side].push({x,z,heading:angle,h:0,pitch:0});
 }
}
const windowTune=()=>({x:-.205,z:-.084,h:.054,pitch:-.032,yaw:.94,...globalThis.kickTune});
export function feet(f){
 const out={};
 for(const side of ['L','R']){
  let foot=anchors[side][0];
  const sign=side==='L'?-1:1;
  for(const [ix,[a,b]] of phases[side].entries()){
   if(f<a)break;
   const target=anchors[side][ix+1];
   if(f>=b){foot=target;continue;}
   const t=clamp((f-a)/(b-a)),x=s(f,a,b),arch=Math.sin(Math.PI*t)**1.54;
   if(side==='R'&&b===492){
    const wheel=bumpPoint(),tgt=windowTune();
    const key=[[459,foot.x,foot.z,0,0,foot.heading],[463,-.606,1.318,.076,.19,.688],[468,-.630,1.291,.141,.25,.873],
     [471,wheel.x-.355,1.370,.126,.070,.945],[474,wheel.x+tgt.x,wheel.z+tgt.z,tgt.h,tgt.pitch,tgt.yaw],
     [475,wheel.x+tgt.x-.014,wheel.z+tgt.z-.012,tgt.h+.005,-.042,.935],[479,-.495,1.470,.089,.016,.755],
     [485,-.552,1.495,.042,.055,.667],[492,target.x,target.z,0,0,target.heading]];
    const c=(i)=>curve(key.map(v=>[v[0],v[i]]),f);
    foot={x:c(1),z:c(2),h:c(3),pitch:c(4),heading:c(5)};
    break;
   }
   const brush=false;
   const pass=(side==='R'&&b===136?.185:side==='L'&&b===364?.159:0)*sign*arch,turn=bodyTurn(f);
   foot={x:lerp(foot.x,target.x,x)+sign*(brush?.019:(side==='R'&&b===292?.121:side==='R'&&b===487?-.063:.012))*arch+pass*Math.cos(turn),z:lerp(foot.z,target.z,x)-pass*Math.sin(turn),heading:lerp(foot.heading,target.heading,x),h:(brush?.049:.056)*arch,pitch:.15*arch*Math.sin(.45+Math.PI*1.75*t)};
   break;
  }
  out[side]=foot;
 }
 out.sway=(out.R.h-out.L.h)*8.1+.20*Math.sin(f*.107);
 return out;
}



