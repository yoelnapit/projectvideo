import {capsuleBoxClearance} from './blocking-clearance.mjs';
import {solveSpatialLimb} from './volume-rig.js';
import {projectContactToCard} from './direction.js';

/** Solve true world-space prop contacts, then map the same joints into 2D ink. */
export function worldIllustratedArm({root,target,pole,lengths},camera,card,pixels){
  const chain=solveSpatialLimb(root,target,pole,...lengths);
  const world=[chain.root,chain.joint,chain.tip];
  const joints=world.map(p=>{
    const {x,y}=projectContactToCard(p.toArray(),camera,card,{width:pixels[0],height:pixels[1]});
    return [x,y,card.worldToLocal(p.clone()).z];
  });
  const [a,b,c]=joints,span=Math.hypot(c[0]-b[0],c[1]-b[1]);
  return {root:a.slice(0,2),joint:b.slice(0,2),tip:c.slice(0,2),world,joints,miss:chain.miss,
    handAngle:Math.atan2(c[1]-b[1],c[0]-b[0]),handDepthSlope:(c[2]-b[2])/Math.max(1,span)};
}

/** The socket may meet the coat. The rest of the chain, including the palm,
 * must clear the torso in depth before a crossed-arm pose can overlap it on screen. */
export function armBodyVolumes(arm,{socketOverlap=.095,upperRadius=.041,foreRadius=.035,palmRadius=.032}={}){
  const [a,b,c]=arm.world;
  const cut=a.clone().lerp(b,Math.min(1,socketOverlap/a.distanceTo(b)));
  return [
    {name:'upper arm',start:cut,end:b,radius:upperRadius},
    {name:'forearm',start:b,end:c,radius:foreRadius},
    {name:'palm',start:c,end:c,radius:palmRadius},
  ];
}

/** Body capsules are in world space. Blocker boxes belong to rigid set nodes.
 * Use geometry dimensions for the bounds and leave the blocker node at unit scale. */
export function inspectStageClearance(capsules,blockers,{tolerance=.003}={}){
  const issues=[];
  for(const {start,end,radius,name} of capsules)for(const box of blockers){
    const from=box.node.worldToLocal(start.clone()).toArray();
    const to=box.node.worldToLocal(end.clone()).toArray();
    const {gap}=capsuleBoxClearance(from,to,radius,box.min,box.max);
    if(gap < -tolerance)issues.push(`${name} intersects ${box.name} by ${(-gap*100).toFixed(1)} cm`);
  }
  return issues;
}
