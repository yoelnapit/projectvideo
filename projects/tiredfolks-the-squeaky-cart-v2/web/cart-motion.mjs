export const beats={hitRed:[14,29],redBody:46,blueBegin:168,blueYaw1:209,blueReset:248,blueYaw2:281,park:331,basket:391,brush:455,goodRoll:[459,487]};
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
const redZ=[[0,-.914],[12,-.855],[15,-.844],[24,-.820],[30,-.809],[44,-.766],[55,-.759],[588,-.759]];
const blueX=[[0,.729],[168,.729],[196,.729],[206,.704],[224,.472],[235,.433],[250,.466],[265,.444],[281,.285],[302,.071],[321,-.001],[337,.073],[455,.073],[475,.064],[588,.064]];
const blueZ=[[0,-.282],[168,-.282],[186,-.080],[206,.231],[223,.426],[235,.469],[250,.535],[268,.664],[285,.886],[309,1.116],[329,1.231],[347,1.242],[456,1.242],[475,1.291],[487,1.302],[588,1.302]];
const blueH=[[0,.0],[195,0],[205,-.126],[223,-.519],[235,-.463],[253,.019],[266,-.098],[288,-.534],[300,-.460],[320,-.181],[336,-.095],[454,-.095],[480,-.078],[588,-.078]];
export const cartRoute=(which,f)=>{
 if(which==='red'){
  const yank0=p(f,5,13,15,22),yank1=p(f,23,29,32,42);
  return {x:-.563+.008*yank0-.007*yank1,z:curve(redZ,f),h:.045*yank0-.028*yank1,ang:[.37+.94*yank0-.15*yank1,.02,.01,0]};
 }
 const h=curve(blueH,f),x=curve(blueX,f),z=curve(blueZ,f);
 const miss=p(f,200,210,226,248),rough=p(f,266,279,313,334);
 const slew=.12*s(f,170,180)-.11*s(f,185,196);
 const set=s(f,334,353),clean=s(f,456,477);
 const near=lerp(-.46*miss-.72*rough+slew,lerp(-.97,.823*h,clean),set);
 const far=.025-.13*miss-.17*rough+.086*set*(1-clean);
 return {x,z,h,ang:[near,far,0,0]};
};
const world=(x,z,r)=>[r.x+Math.cos(r.h)*x+Math.sin(r.h)*z,r.z-Math.sin(r.h)*x+Math.cos(r.h)*z];
const wheels=[[-.225,.418],[.225,.418],[-.218,-.370],[.218,-.370]];
const tireRadius=.063;
export const wheelTrack={};
for(const w of ['red','blue']){
 wheelTrack[w]=wheels.map((wheel,i)=>{
  const spin=[0];let prev=null;
  for(let f=0;f<589;f++){
   const r=cartRoute(w,f),[ax,az]=wheel,q=r.ang[i],h=r.h+q;
   const [x,z]=world(ax-.043*Math.sin(q),az-.043*Math.cos(q),r);
   if(prev){
    const hMean=.5*(prev.h+h),d=(x-prev.x)*Math.sin(hMean)+(z-prev.z)*Math.cos(hMean);
    const lock=w==='red'&&i===0?1-.75*p(f,7,13,18,30):1;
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
const startX=[[0,-.565],[46,-.554],[101,-.559],[117,-.260],[137,.255],[154,.621],[168,.724]];
const startZ=[[0,-1.853],[20,-1.810],[39,-1.763],[49,-1.728],[63,-1.746],[107,-1.788],[128,-1.749],[148,-1.483],[167,-1.259]];
const outX=[[325,.145],[335,-.065],[350,-.382],[368,-.811],[384,-.812],[398,-.821],[419,-.752],[440,-.638],[459,-.603],[478,-.634],[508,-.648],[522,-.632],[544,-.626],[566,-.612],[588,-.578]];
const outZ=[[325,.236],[336,.249],[352,.436],[369,.784],[385,.877],[398,.919],[415,1.048],[438,1.338],[456,1.638],[478,1.849],[499,1.872],[518,1.872],[537,2.239],[560,2.679],[588,3.111]];
function path(f){
 if(f<=168)return {x:curve(startX,f),z:curve(startZ,f)};
 if(f>=325)return {x:curve(outX,f),z:curve(outZ,f)};
 const q=cartRoute('blue',f),factor=p(f,194,209,229,247),b=p(f,265,286,314,331);
 const t=world(-.034*factor+.020*b,-.934+.043*factor-.029*b,q);
 const k=s(f,168,178),d=s(f,311,326);
 return {x:lerp(lerp(.724,t[0],k),.145,d),z:lerp(lerp(-1.259,t[1],k),.236,d)};
}
export function bodyRoute(f){
 const a=path(f),b=path(Math.min(587,f+1)),c=path(Math.max(0,f-1));
 return {...a, pace:clamp(22*Math.hypot(b.x-c.x,b.z-c.z))};
}
const facing=[[0,.015],[89,.015],[107,.588],[126,.861],[143,.687],[166,.013],[195,.021],[213,-.234],[226,-.269],[251,.002],[273,-.175],[292,-.231],[320,-.154],[334,-.238],[347,-.640],[374,-.69],[390,-.66],[409,-.089],[434,.014],[456,.030],[480,.197],[503,.240],[529,.019],[588,.005]];
export const bodyTurn=(f)=>curve(facing,f);
const phases={
 L:[[24,47],[109,123],[135,150],[157,163],[186,205],[226,241],[255,273],[292,310],[317,330],[346,364],[420,437],[455,469],[540,559]],
 R:[[4,25],[95,109],[123,136],[150,159],[165,186],[207,226],[241,255],[273,292],[309,321],[330,346],[364,375],[399,419],[437,455],[469,487],[520,541],[559,580]]
};
const anchors={L:[],R:[]};
for(const side of ['L','R']){
 const sign=side==='L'?-1:1;
 anchors[side].push({x:-.563+sign*.103,z:-1.813+(side==='R'?-.079:.026),h:0,pitch:0,heading:.014});
 for(const [a,b] of phases[side]){
  const now=path(Math.min(587,b+5)),angle=bodyTurn(Math.min(587,b+2));
  const am=Math.hypot(path(Math.max(0,b-9)).x-now.x,path(Math.max(0,b-9)).z-now.z)>0.16?.105:.069;
  let x=now.x+sign*.111*Math.cos(angle)+am*Math.sin(angle),z=now.z-sign*.111*Math.sin(angle)+am*Math.cos(angle);
  // Foot glances off the edge while traversing the existing left aisle, not by purposeful kick.
  if(side==='R'&&b===455){const bump=bumpPoint();x=bump.x-.1105;z=bump.z-.134;}
  anchors[side].push({x,z,heading:angle,h:0,pitch:0});
 }
}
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
   const brush=side==='R'&&b===455;
   const pass=(side==='R'&&b===136?.185:side==='L'&&b===364?.159:0)*sign*arch,turn=bodyTurn(f);
   foot={x:lerp(foot.x,target.x,x)+sign*(brush?.019:(side==='R'&&b===292?.121:side==='R'&&b===487?-.063:.012))*arch+pass*Math.cos(turn),z:lerp(foot.z,target.z,x)-pass*Math.sin(turn),heading:lerp(foot.heading,target.heading,x),h:(brush?.049:.056)*arch,pitch:.15*arch*Math.sin(.45+Math.PI*1.75*t)};
   break;
  }
  out[side]=foot;
 }
 out.sway=(out.R.h-out.L.h)*8.1+.20*Math.sin(f*.107);
 return out;
}



