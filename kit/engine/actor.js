import {M,solveLimb,clamp} from './motion.js';
import {illustratedViews} from './illustrated-turn.js';

// A step exchanges the supporting foot. Endpoints have both feet planted.
export function walkSegment(frame,{start,end,from,to,steps,stance=45,lift=26}){
  if(!(end>start&&Number.isInteger(steps)&&steps>=2&&stance>0))throw Error('Invalid stride');
  const t=clamp((frame-start)/(end-start))*steps;
  const ease=k=>k*k*(2-k);
  const u=t<1?ease(t):t>steps-1?steps-ease(steps-t):t;
  const n=Math.min(steps-1,Math.floor(u)), phase=u-n;
  const stride=(to-from)/steps, bounce=Math.sin(Math.PI*phase)**2;
  const feet=[-1,1].map((side,i)=>{
    const at=k=>k<0?from+side*stance:k>=steps-2?to+side*stance:from+stride*(k+1.5);
    const moving=n%2===i;
    const x=moving?at(n-2)+(at(n)-at(n-2))*M.smooth(phase):at(n-1);
    return {x,lift:moving?lift*bounce:0,planted:!moving||bounce<1e-8};
  });
  return {x:from+stride*u,feet,bob:-5*bounce,swing:Math.sin(Math.PI*u)};
}

export function defineActor(spec){
  const {id,palette,body,views,voice,wardrobe,performance}=spec;
  if(!id||!voice||!wardrobe||!performance||!palette?.ink||
    !['upper','forearm','hand','thigh','shin','hip','shoulder'].every(k=>Number.isFinite(body?.[k])&&body[k]>0))
    throw Error('Incomplete actor definition');
  const sample=illustratedViews(views);
  return {id,palette,body,voice,wardrobe,performance,view(degrees){
    const a=((degrees+180)%360+360)%360-180;
    return {...sample(Math.abs(a)),side:Math.sign(a)||1};
  }};
}
export function plantLeg(actor,hip,foot,bend=-1){
  const {thigh,shin}=actor.body;
  return {root:hip,...solveLimb(hip,foot,thigh,shin,bend)};
}
export function checkSupports(current,previous,tolerance=.05){
  const issues=[];
  current.forEach((leg,i)=>{
    if(!Number.isFinite(leg.miss)||leg.miss>tolerance)issues.push('unreachable foot '+i);
    const before=previous?.[i];
    if(leg.planted&&before?.planted&&Math.hypot(...leg.tip.map((v,j)=>v-before.tip[j]))>tolerance)
      issues.push('sliding foot '+i);
  });
  return issues;
}


// A running cycle has a flight phase where neither sole touches the floor.
export function runningStride(frame,{start=0,stepFrames=8,stride=78,lift=62}={}){
 if(!(stepFrames>0&&lift>0))throw Error('Invalid run cycle');
 const t=(frame-start)/stepFrames;
 const feet=[0,1].map(i=>{
  const k=2*Math.floor((t-i)/2)+i, phase=t-k;
  const u=clamp((phase-.68)/1.32);
  return {x:stride*(k+.34+2*M.smooth(u)),lift:lift*Math.sin(Math.PI*u)**2,planted:phase<=.68};
 });
 return {x:stride*t,feet,bob:10*Math.sin(2*Math.PI*(t-.09)),swing:Math.cos(Math.PI*t)};
}

export function sittingPose(actor,{x,seatY,floorY,sole=23}){
 const {thigh,shin}=actor.body;
 const h=seatY-18, ankle=floorY-sole, dy=ankle-h;
 if(dy<0||dy>shin)throw Error('Seat height incompatible with shin');
 return [-1,1].map(i=>{
  const u=x+i*10;
  return {root:[u,h],joint:[u+thigh,h],tip:[u+thigh+Math.sqrt(shin**2-dy**2),ankle],planted:true,miss:0};
 });
}

/** Use aligned phonetic cues in seconds when supplied. No guessed phonemes. */
export function articulation(cues){
  const controls={closed:[0,0,0],teeth:[.15,0,.6],wide:[.55,0,1],open:[1,0,.3],
    round:[.7,1,0],pursed:[.32,1,0],rest:[0,0,0]};
  const poses=cues.map(([start,end,key],i)=>{
    if(!Number.isFinite(start)||!(end>start)||!Number.isFinite(end)||!Object.hasOwn(controls,key)
       ||(i&&start<cues[i-1][1]))throw Error('Invalid viseme cue');
    return {start,end,v:controls[key]};
  });
  return (seconds,energy=1)=>{
    let lo=0,hi=poses.length;
    while(lo<hi){const mid=(lo+hi)>>1;if(poses[mid].end<=seconds)lo=mid+1;else hi=mid;}
    const p=poses[lo];
    if(!p||seconds<p.start)return {opening:0,round:0,spread:0};
    const before=poses[lo-1];
    const t=Math.min(1,(seconds-p.start)/Math.min(.035,(p.end-p.start)/2));
    const from=before?.end===p.start?before.v:controls.rest;
    const [opening,round,spread]=p.v.map((value,i)=>from[i]+(value-from[i])*t*t*(3-2*t));
    return {opening:opening*Math.max(0,Math.min(1,energy)),round,spread};
  };
}

/** One authored facing curve, sampled at different times for a planted turn. */
export function staggerTurn(sample,{shoulders=5,hips=9}={}){
 if(typeof sample!=='function'||!(hips>=shoulders&&shoulders>=0))throw Error('Invalid turn timing');
 return frame=>({head:sample(frame),body:sample(frame-shoulders),pelvis:sample(frame-hips)});
}

import {Vector3,Raycaster,Vector2} from './lib/three.module.js';
import {solveSpatialLimb} from './volume-rig.js';

// Canvas y points down. Positive depth points toward the viewer.
export function sleevePose(side, target, {shoulder=40, height=-239, upper=60, lower=60, depth=26}={}){
  const root=new Vector3(side*shoulder,height,0);
  const pole=root.clone().add(new Vector3(side*.52,1,0));
  const chain=solveSpatialLimb(root,new Vector3(...target,depth),pole,upper,lower);
  const xy=v=>[v.x,v.y];
  const sleeve=chain.root.clone().lerp(chain.joint,.53);
  return {root:xy(root),elbow:xy(chain.joint),wrist:xy(chain.tip),hem:xy(sleeve),
    miss:chain.miss,lengthError:Math.max(Math.abs(chain.root.distanceTo(chain.joint)-upper),
      Math.abs(chain.joint.distanceTo(chain.tip)-lower))};
}

// The stream grows only toward the cheek, then drains. Clip in face-local space.
export function cheekTear(g,{x,lidY,chinY,phase,width=2.6,color='#bce3e4'}){
  if(!(chinY>lidY+width && width>0))throw Error('Invalid tear channel');
  const t=phase-Math.floor(phase);
  const y=lidY+width+(chinY-lidY-2*width)*M.smooth(t);
  g.save();
  g.beginPath();g.rect(x-width,lidY,width*2,chinY-lidY);g.clip();
  g.globalAlpha*=M.smooth(t*8>1?1:t*8)*M.smooth(Math.min(1,(1-t)*5));
  g.fillStyle=color;
  g.fillRect(x-width*.42,lidY,width*.84,y-lidY);
  g.beginPath();g.arc(x,y,width,0,Math.PI*2);g.fill();
  g.restore();
}

// Pass only solid room boundaries. Foreground props cannot hide an uncovered edge.
export function inspectRoomEdges(camera,surfaces){
  const ray=new Raycaster(),issues=[];
  for(const side of [-1,1])for(const u of [-1,-.5,0,.5,1]){
    for(const point of [new Vector2(u,side),new Vector2(side,u)]){
      ray.setFromCamera(point,camera);
      if(!ray.intersectObjects(surfaces,false).length)issues.push('Uncovered room edge '+point.toArray());
    }
  }
  return issues;
}
