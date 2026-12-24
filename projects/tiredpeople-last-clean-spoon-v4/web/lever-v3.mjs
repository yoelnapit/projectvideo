
export function makeLever(T,H){
 const {v,ss,set}=H, q=(f,a,b)=>ss(f,a,b),l=T.MathUtils.lerp;
 const pulse=(f,a,b,c,d)=>q(f,a,b)*(1-q(f,c,d));
 const g=(f,n,s)=>Math.exp(-(((f-n)/s)**2));
 // Contact is closed before loading. The wedged spoon rotates up, pressing into
 // the raised rack's loaded stack near its front rim. Rest spring begins only on release.
 const cue={approach:91,grasp:151,load:178,rattle:197,peak:216,release:229,releaseDone:241,settled:276,end:350};
 const setCal={"rise":0.017,"drag":0.021,"slope":0.141,"stackLift":0.072,"anchorX":-0.002575722595909609,"anchorY":-0.0020872102531138796,"anchorZ":0.08266624063812196,"turn":-1.26,"wave":-0.81,"pitch":-0.3040695810606703,"curls":[0.96,0.6705214147055522,0.15931474362371956,0.43826853257336196,0.1486877967029577]};
 function staticRest(f){return 1-pulse(f,178,209,233,270);}
 function prop(f){
  const held=q(f,cue.load,cue.peak);
  const ticks=Math.max(0,f-cue.release),d=ticks-1.48*(1-Math.exp(-ticks*.65)), live=f<cue.release?1:(.72*Math.exp(-d*.149)*Math.cos(d*.42)+.28*Math.exp(-d*.41));
  const pull=held*live;
  const wig=f<cue.rattle?0:pulse(f,cue.rattle,cue.rattle+2,cue.peak+6,cue.release)*Math.sin((f-cue.rattle)*.78)*Math.exp(-.105*(f-cue.rattle));
  const rel=f>=cue.release?(q(f,cue.release,cue.release+3)*Math.exp(-.123*d)*Math.sin(.45*d)) : 0;
  set.dirty.position.copy(set.spoonRest).add(v(.0013*pull,.028*pull,.029*pull));
  set.dirty.rotation.set(-.081-.094*pull,-.258+.018*pull,-.044+.021*wig,'YXZ');
  set.stack.position.copy(set.stackRest).add(v(.0023*pull,.0039*pull,.0048*pull));
  set.stack.rotation.set(-.186*pull-.035*wig+.049*rel,0,-.010*wig-.008*rel,'YXZ');
  for(const [i,o] of set.plates.entries()){
   const shift=i?.0016*i*(wig+.58*rel):0;
   o.position.copy(o.userData.base).add(v(shift,i?.0022*i*Math.abs(wig+rel):0,shift*.43));
   o.rotation.set(.007*i+.014*i*wig+.025*i*rel,.018*i,-.013*i+(i?.027*(wig-rel):0),'YXZ');
  }
  set.sink.updateMatrixWorld(true);
  const lowest=set.plates[0].children[0], pts=lowest.geometry.attributes.position;
 let low=Infinity;
 for(let i=0;i<pts.count;i+=3)low=Math.min(low,lowest.localToWorld(v().fromBufferAttribute(pts,i)).y);
 const rackY=set.pad.localToWorld(v(0,.011,0)).y;
 set.stack.position.y+=rackY+.0009-low; set.sink.updateMatrixWorld(true);
 const supported=rackY+.0009;
 const A=set.scoop.geometry.attributes.position, plate=set.plates[0], r0=.145;
 const edges=[[0,0],[r0*.38,0],[r0*.54,.003],[r0*.75,.013],[r0*.94,.021],[r0,.028]];
 const surface=(r)=>{for(let j=1;j<edges.length;j++){const a=edges[j-1],b=edges[j];if(r<=b[0])return l(a[1],b[1],(r-a[0])/(b[0]-a[0]));}return null;};
 function gap(){let p=-Infinity;
  for(let j=0;j<A.count;j+=2){const h=plate.worldToLocal(set.scoop.localToWorld(v().fromBufferAttribute(A,j))),y=surface(Math.hypot(h.x,h.z));
    if(y!==null)p=Math.max(p,h.y-y);}
  return p;
 }
 let press=gap();
 if(Number.isFinite(press)){
   const wanted=-.0014-staticRest(f)*.001;
   set.dirty.position.y+=wanted-press;set.sink.updateMatrixWorld(true);
   press=gap();set.dirty.position.y+=wanted-press;set.sink.updateMatrixWorld(true);press=gap();
 }
 const loadedScoop=set.dirty.localToWorld(v(0,.004,-.045));
  const lip=set.plates[0].worldToLocal(loadedScoop);
  return {pull,press,supported,rock:set.stack.rotation.x,plateLip:set.plates[0].localToWorld(v(0,.024,.130)).toArray(),
     shaft:set.dirty.localToWorld(v(0,.006,.073)).toArray(),lip:lip.toArray()};
 }
 function pose(f,P){
  if(f<188||f>=cue.end)return;
  const approach=q(f,201,234),reach=q(f,213,237),load=q(f,249,273),rattle=q(f,261,275),open=q(f,287,298);
  const steady=q(f,278,297),resign=q(f,311,343),toTable=q(f,347,373),bodyPull=pulse(f,252,273,283,304);
  const no=pulse(f,306,314,330,344)*Math.sin((f-311)*.167);
  P.feet={L:{z:.050,lift:0,out:.012},R:{z:.007,lift:0,out:.014}};
  P.drop=.014+.017*approach-.009*rattle+.007*resign;
  P.shift=.016+.018*reach-.034*bodyPull-.017*resign;
  P.travel=.075+.027*reach-.042*bodyPull-.025*open;
  P.tilt=.104+.188*reach-.083*bodyPull-.145*open-.056*toTable+.010*Math.sin(f*.048);
  P.twist=-.102+.071*approach-.085*bodyPull+.227*toTable+.027*no;
  P.pelvisYaw=-.049+.049*approach+.063*toTable;P.pelvisRoll=.017-.039*bodyPull;
  P.yaw=-.064-.081*reach+.098*steady+.14*resign+.456*toTable+.181*no;
  P.pitch=.183+.148*reach-.087*rattle-.143*open-.116*toTable;
  P.roll=-.012-.025*reach+.045*rattle+.02*no-.05*toTable;
  const notice=pulse(f,188,196,205,219);P.yaw-=.108*notice;P.gaze=[-.18*reach+.29*resign+.31*toTable-.22*notice,-.18-.22*reach+.17*rattle+.23*open+.22*toTable-.12*notice];
  P.blink=Math.max(.67*g(f,205,2.7),.68*g(f,249,2.3),.85*g(f,315,2.3));
  P.emotion='neutral';
  P.smile=.013*(1-open)+.048*toTable;
  const s=pulse(f,226,236,287,301);
  const c=setCal;
  P.arms.L={swing:.13+.246*reach-.25*resign,bend:.17+.20*reach+.108*rattle-.25*resign,raise:.046+.17*reach-.07*steady-.05*resign,
    turn:l(.47,c.turn,s),wave:l(-.055,c.wave,s),pitch:l(.065,c.pitch,s),
    gesture:'pinch',weight:s,fingers:c.curls.map((x,k)=>l([.16,.047,.16,.22,.24][k],x,s))};
  P.arms.R={swing:-.237-.079*reach+.033*resign,bend:.17+.034*reach,raise:.026+.026*resign,turn:-.15-.099*resign,gesture:'rest'};
 }
 function hand(f){
  if(f<cue.approach||f>=cue.end)return null;
  const to=q(f,cue.approach,cue.grasp),retreat=q(f,287,312),relax=q(f,325,360);
  const w=to*(1-relax);
  if(w<.0005)return null;
  const c=setCal;
  const target=set.dirty.localToWorld(v(c.anchorX,c.anchorY,c.anchorZ));
  const avoid=v(.905,1.062,-.290).lerp(v(.933,.994,-.264),q(f,315,345));
  target.lerp(avoid,retreat).add(v(0,.089*pulse(f,204,213,222,234)+.024*retreat*(1-retreat),0));
  return {L:{point:target,pole:v(1.009,.829,-.012),mix:w,arch:.021,phase:'pull-spoon',check:f>=238&&f<=285},R:null};
 }
 return {pose,prop,hand,cue,setCal};
}







