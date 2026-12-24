import {solveLimb} from './motion.js';

// Solve the wrist and fingers as a bent two-link extension of the upper arm.
// The contact is the painted index tip, even while the wrist turns.
export function contactArm(root,target,upper,forearm,hand,bend,side=1){
  if(![...root,...target,upper,forearm,hand,bend].every(Number.isFinite)
    || Math.min(upper,forearm,hand)<=0 || Math.abs(bend)>Math.PI/2 || Math.abs(side)!==1)
    throw Error('Invalid contact arm');
  const x=forearm+hand*Math.cos(bend), y=hand*Math.sin(bend);
  const solve=solveLimb(root,target,upper,Math.hypot(x,y),side);
  const [ex,ey]=solve.joint;
  const angle=Math.atan2(solve.tip[1]-ey,solve.tip[0]-ex)-Math.atan2(y,x);
  const wrist=[ex+forearm*Math.cos(angle),ey+forearm*Math.sin(angle)];
  const direction=angle+bend;
  const point=(along,across)=>[wrist[0]+along*Math.cos(direction)-across*Math.sin(direction),
    wrist[1]+along*Math.sin(direction)+across*Math.cos(direction)];
  return {...solve,root,wrist,angle,direction,tip:point(hand,0),point};
}

// Signed side profile. The thumb closes against the index or folds back for support.
export function drawProfileHand(g,arm,{pinch=0,cup=0,load=0,skin,shadow,ink}){
  const length=Math.hypot(arm.tip[0]-arm.wrist[0],arm.tip[1]-arm.wrist[1]);
  const finger=5*cup, tx=29+17*pinch-9*cup, ty=-19+9*pinch+5*cup;
  g.save();
  g.translate(...arm.wrist);g.rotate(arm.direction);g.scale(length/48,length/48);
  g.lineJoin='round';g.lineCap='round';
  const palm=new Path2D(`M-6 -11 Q7 -11 13 -13 Q${tx-4} ${ty-5} ${tx} ${ty}
    Q${tx+2} ${ty+3} ${tx-6} ${ty+5} L${23+10*pinch} -8
    Q31 -8 43 -5 Q48 -4 48 0 Q47 3 43 3
    Q42 8 37 8 Q34 13 29 13 Q20 17 5 11 L-6 10Z`);
  g.lineWidth=3;g.strokeStyle=ink;g.fillStyle=skin;g.fill(palm);g.stroke(palm);
  g.strokeStyle=shadow;g.lineWidth=1.7;
  g.stroke(new Path2D(`M43 3 Q33 ${2+finger} 25 0 M37 8 Q30 ${8+finger} 21 5 M29 13 L20 10`));
  if(load>0){
    g.save();g.clip(palm);g.globalAlpha=.38*load;
    g.fillStyle=shadow;g.beginPath();g.ellipse(26,-6,9,3,0,0,Math.PI*2);g.fill();
    g.restore();
  }
  g.restore();
}


