import * as T from './lib/three.module.js';
import { solveSpatialLimb } from './volume-rig.js';
import { clamp, lerp } from './motion.js';

const unit2=(a,b,fallback=[1,0])=>{
  const x=b[0]-a[0],y=b[1]-a[1], length=Math.hypot(x,y);
  return length>1e-5?[x/length,y/length]:fallback;
};

/** Solve the bend in chest space, then project the already-solved chain. */
export function projectIllustratedArm(rig, {root,target,pole,lengths,origin}){
  const solved=solveSpatialLimb(...[root,target,pole].map(point=>new T.Vector3(...point)),...lengths);
  const joints=[solved.root,solved.joint,solved.tip].map(point=>{
    const p=rig.bodyPoint(point.toArray());
    return [origin[0]+p.x,origin[1]+p.y,p.z];
  });
  const [a,b,c]=joints;
  const fallback=unit2(a,b), screenLength=Math.hypot(c[0]-b[0],c[1]-b[1]);
  const tangent=unit2(b,c,fallback);
  return {joints,root:a.slice(0,2),joint:b.slice(0,2),tip:c.slice(0,2),miss:solved.miss,
    handAngle:Math.atan2(tangent[1],tangent[0]),
    handDepthSlope:clamp((c[2]-b[2])/Math.max(6,screenLength),-1.5,1.5)};
}

/** Split a sleeve precisely where a projected bone crosses the coat plane. */
export function sleeveDepthPieces({joints},coatDepth,{jointOverlap=0.65}={}){
  const [a,b,c]=joints, first=unit2(a,b), last=unit2(b,c,first);
  const forward=unit2([0,0],[first[0]+last[0],first[1]+last[1]],first);
  const pieces=[];
  for(let i=0;i<2;i++){
    const start=joints[i],end=joints[i+1],axis=i?last:first;
    const cuts=[{t:0,plane:i?{point:b,tangent:forward,overlap:jointOverlap}:null}];
    if((start[2]-coatDepth)*(end[2]-coatDepth)<0){
      const t=(coatDepth-start[2])/(end[2]-start[2]);
      cuts.push({t,plane:{point:start.map((v,j)=>lerp(v,end[j],t)),tangent:axis,overlap:0}});
    }
    cuts.push({t:1,plane:i?null:{point:b,tangent:forward,overlap:jointOverlap}});
    for(let j=0;j<cuts.length-1;j++){
      const from=cuts[j],to=cuts[j+1];
      pieces.push({z:lerp(start[2],end[2],(from.t+to.t)/2),start:from.plane,end:to.plane});
    }
  }
  return pieces;
}

/** Apply the screen-side boundaries of a depth-sorted sleeve section. */
export function clipSleevePiece(g,{start,end}){
  function clip(plane,sign){
    if(!plane)return;
    const [ux,uy]=plane.tangent, [x,y]=plane.point;
    const px=x-sign*ux*plane.overlap,py=y-sign*uy*plane.overlap,r=4096;
    const part=new Path2D();
    part.moveTo(px-uy*r,py+ux*r);
    part.lineTo(px+uy*r,py-ux*r);
    part.lineTo(px+uy*r+sign*ux*r,py-ux*r+sign*uy*r);
    part.lineTo(px-uy*r+sign*ux*r,py+ux*r+sign*uy*r);
    part.closePath();g.clip(part);
  }
  clip(start,1);clip(end,-1);
}

/** Interval on the hand drawing visible in front of (or behind) the coat. */
export function handDepthWindow(arm,coatDepth,front,{left=-13,right=16}={}){
  const z=arm.joints[2][2], slope=arm.handDepthSlope;
  if(Math.abs(slope)<1e-5)return (z>=coatDepth)===front?[left,right]:null;
  const edge=clamp((coatDepth-z)/slope,left,right);
  const bounds=(slope>0)===front?[edge,right]:[left,edge];
  return bounds[1]-bounds[0]>.015?bounds:null;
}
