
export function makeCounterAct(T,H){
 const {v,ss,set,lever}=H;
 const l=T.MathUtils.lerp, cut=(f,a,b)=>ss(f,a,b);
 const pulse=(f,a,b,c,d)=>cut(f,a,b)*(1-cut(f,c,d));
 const G=(f,o,w)=>Math.exp(-(((f-o)/w)**2));
 const C={see:57,reach:91,closed:151,pull:178,peak:217,release:229,stable:276,choose:302,bowl:350};
 const c=lever.setCal;
 function pose(f,P){
  if(f>=C.bowl)return;
  const empty=pulse(f,5,20,42,72),see=cut(f,48,89),reach=cut(f,96,151);
  const pull=pulse(f,178,215,227,252),alarmed=pulse(f,196,215,235,271);
  const catchAct=pulse(f,226,246,266,301),back=cut(f,289,340),glad=cut(f,332,349);
  const readWeight=pulse(f,151,161,169,180);const breath=.006*Math.sin(.063*f)+.0032*Math.sin(.110*f+.24);
  P.feet={L:{z:.256,lift:0,out:.011},R:{z:.236,lift:0,out:.021}};
  P.travel=-.109+.024*empty+.066*reach-.041*pull-.035*back;
  P.drop=.278+.008*empty+.015*reach-.012*pull+.006*catchAct-.016*back;
  P.shift=.010*empty-.084*reach+.043*pull+.055*back;
  P.pelvisYaw=-.046*reach+.045*back;P.pelvisRoll=.009*empty+.034*reach-.043*pull+.008*catchAct;
  P.tilt=.091+.127*empty+.108*reach-.093*pull+.078*catchAct-.087*back+.031*readWeight+breath;
  P.twist=.041*empty-.164*reach+.053*pull-.042*catchAct+.164*back;
  P.yaw=.023+.297*empty-.433*see-.082*reach-.029*alarmed+.480*back-.031*readWeight;
  P.pitch=.127+.222*empty+.134*reach-.114*alarmed-.052*catchAct+.036*back;
  P.roll=.010-.020*empty+.062*reach-.024*alarmed-.025*back;
  P.gaze=[.32*empty-.40*see+.15*reach+.06*alarmed+.42*back-.073*readWeight,-.20-.21*empty-.16*reach+.04*catchAct+.10*back];
  P.blink=Math.max(.15*G(f,13,2.05),.12*G(f,76,1.9),.14*G(f,309,2.1));
  P.emotion='neutral';P.smile=.062*glad;
  const held=pulse(f,131,150,229,244);
  P.arms.L={swing:.167+.292*reach-.095*pull-.070*back,bend:.342+.252*reach+.204*alarmed-.150*back,raise:.037+.107*reach+.084*catchAct,
    turn:l(.515-.70*catchAct,c.turn,held),pitch:l(.022+.159*catchAct,c.pitch,held),wave:l(-.104+.038*catchAct,c.wave,held),
    gesture:'pinch',weight:held,
    fingers:c.curls.map((x,i)=>l([.18,.10,.14,.20,.21][i],x,held))};
  P.arms.R={swing:.13+.31*empty+.041*alarmed,bend:.34+.19*empty+.10*alarmed,raise:.043+.04*empty,
    turn:.025+.29*empty+.06*alarmed,pitch:-.083*empty,wave:-.10*empty,
    gesture:'open',weight:.78*empty,fingers:[.12,.06,.10,.16,.20]};
 }
 function hand(f){
  if(f<81){
    const seq=pulse(f,3,20,44,72), sweep=cut(f,11,40);
    const place=set.napkin.localToWorld(v(l(-.054,.032,sweep),.072,l(-.047,-.007,sweep)));
    const p=v(set.tx+.207,.733,.341).lerp(place,seq);
    p.y+=.034*Math.sin(Math.PI*seq);
    const fade=1-cut(f,62,81);
    if(fade>.004)return {L:null,R:{point:p,pole:v(set.tx+.352,.747,.310),mix:fade,arch:.029,phase:'empty-place'}};
  }
  if(f<C.reach||f>=C.bowl)return null;
  const inTime=cut(f,C.reach,C.closed),catchTime=cut(f,229,249),pullBack=cut(f,268,313),release=cut(f,307,347);
  const weight=inTime*(1-release);if(weight<.004)return null;
  const grip=set.dirty.localToWorld(v(c.anchorX,c.anchorY,c.anchorZ));
  // The fingers open in view first, then the palm flinches towards the front edge
  // of the top plate. It stops short: the rack, not a hidden hand, supports the stack.
  const catchPoint=set.plates[0].localToWorld(v(-.046,.085,.126));
  const recovery=v(set.tx-.231,.803,.352);
  catchPoint.lerp(recovery,pullBack);
  const target=grip.lerp(catchPoint,catchTime).add(v(0,.064*pulse(f,104,116,134,147)+.074*pulse(f,118,124,133,146)+.050*pulse(f,230,236,242,254),0));
  return {R:null,L:{point:target,pole:v(set.tx-.405,.731,.266),mix:weight,arch:.038,
           phase:f>=229?'catch-open':'pull-spoon',check:f>=154&&f<=227}};
 }
 return {pose,hand,C};
}




