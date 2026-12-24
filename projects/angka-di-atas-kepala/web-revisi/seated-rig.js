import * as T from './lib/three.module.js';
import {projectContactToCard} from './direction.js';

/** Chair anchors use +Z forward, Y up and metres. The pelvis mark denotes the
 * underside of the hips, and the sole marks sit on the floor. */
export function seatContacts(chair,{
  seatHeight,frontEdge,hipWidth=.24,hipDepth=.034,kneeReach=.16,soleSpread=.34,floor=0,
  heelOffset=-.074,toeOffset=.118,
}){
  const hip=new T.Vector3(0,seatHeight,hipDepth);
  const legs=[-1,1].map(side=>[
    new T.Vector3(side*hipWidth*.5,seatHeight+.034,hipDepth),
    new T.Vector3(side*hipWidth*.60,seatHeight+.035,frontEdge+kneeReach),
    new T.Vector3(side*soleSpread*.5,floor+.049,frontEdge+kneeReach+.065),
    new T.Vector3(side*soleSpread*.5,floor,frontEdge+kneeReach+.086),
  ]);
  chair.updateWorldMatrix(true,false);
  const footprints=legs.map(points=>{
    const sole=points[3];
    return [heelOffset,toeOffset].map(z=>chair.localToWorld(sole.clone().add(new T.Vector3(0,0,z))));
  });
  return {seat:chair.localToWorld(hip),legs:legs.map(points=>points.map(point=>chair.localToWorld(point.clone()))),footprints,
    blockers:{chair,seatHeight,frontEdge,floor}};
}

export function projectSeatedPose(contacts,camera,card,pixels){
  const project=anchor=>{
    const {x,y}=projectContactToCard(anchor.toArray(),camera,card,{width:pixels[0],height:pixels[1]});
    return [x,y];
  };
  return {seat:project(contacts.seat),legs:contacts.legs.map((points,i)=>{
    const [root,joint,tip,sole]=points.map(project);
    return {root,joint,tip,sole,footprint:contacts.footprints?.[i]?.map(project)};
  })};
}

/** Check that the painted shoe plane is on the visible side of the floor at
 * every planted heel and toe, while retaining their exact screen projection. */
export function inspectFootwearPlane(contacts,camera,card,pixels,minClearance=.002){
  const {chair,floor}=contacts.blockers;
  return contacts.footprints.flatMap(footprint=>footprint.flatMap(anchor=>{
    const {projected}=projectContactToCard(anchor.toArray(),camera,card,{width:pixels[0],height:pixels[1]});
    return chair.worldToLocal(projected).y<floor+minClearance?['Floor can occlude projected shoe']:[]; 
  }));
}

/** Check the supported thigh and ensure the shin/shoe clear the seat front. */
export function inspectSeatedPose({seat,legs,blockers,footprints=[]},radius=.033){
  const {chair,seatHeight,frontEdge,floor}=blockers;
  const local=point=>chair.worldToLocal(point.clone());
  const issues=[];
  if(Math.abs(local(seat).y-seatHeight)>.005)issues.push('Pelvis misses seat');
  for(const [hip,knee,ankle,sole] of legs.map(points=>points.map(local))){
    if(Math.min(hip.y,knee.y)-radius<seatHeight-.005)issues.push('Thigh intersects seat');
    if(Math.min(knee.z,ankle.z,sole.z)-radius<frontEdge)issues.push('Shin or shoe intersects seat front');
    if(Math.abs(sole.y-floor)>.005)issues.push('Sole misses floor');
  }
  for(const footprint of footprints){
    for(const end of footprint.map(local))if(Math.abs(end.y-floor)>.005)issues.push('Shoe footprint misses floor');
  }
  return issues;
}
