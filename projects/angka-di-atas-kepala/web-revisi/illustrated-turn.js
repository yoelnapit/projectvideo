import { continuousTrack, M, ramp } from './motion.js';

/** Interpolate registered drawing controls. Values are in drawing units. */
export function illustratedViews(views) {
  if(!Array.isArray(views)||views.length<2)throw Error('At least two illustrated views are required.');
  const names=Object.keys(views[0].art);
  if(!names.length||views.some(({art})=>!art||Object.keys(art).length!==names.length
    ||names.some(name=>!Number.isFinite(art[name]))))throw Error('All views need the same drawing controls.');
  const tracks=names.map(name=>continuousTrack(views.map(({angle,art})=>[angle,art[name]])));
  return angle=>Object.fromEntries(names.map((name,i)=>[name,tracks[i](angle)]));
}

/** Convert a world facing to a drawing view without pitching the illustration. */
export function drawingAngle(facing, viewAzimuth) {
  const angle=(facing-viewAzimuth)*180/Math.PI;
  return ((angle+180)%360+360)%360-180;
}

/** One facing controls costume and limbs. Permit a bounded expressive head lead. */
export function coordinatedDrawingView(facing, requestedHead, azimuth, maxLead=18) {
  if(![facing,requestedHead,azimuth,maxLead].every(Number.isFinite)||maxLead<=0)throw Error('Invalid illustration view.');
  const body=drawingAngle(facing,azimuth);
  const offset=drawingAngle(requestedHead,facing);
  const headOffset=maxLead*Math.tanh(offset/maxLead);
  return {body,head:drawingAngle(facing+headOffset*Math.PI/180,azimuth),headOffset};
}

/** Keep angular keys continuous through the signed angle seam. Use intermediate
 * keys for an intentional turn longer than 180 degrees. Values are radians. */
export function yawTrack(keys) {
  let previous;
  return continuousTrack(keys.map(([frame,angle])=>{
    if(!Number.isFinite(angle))throw Error('Expected a finite yaw.');
    previous=previous===undefined?angle:previous+Math.atan2(Math.sin(angle-previous),Math.cos(angle-previous));
    return [frame,previous];
  }));
}

/** Project 3D drawing-space landmarks onto an upright illustration. 
 * Screen Y is down; projected Z increases toward the viewer. */
export function facingProjection(facing, requestedHead, azimuth, maxLead=18) {
  const view=coordinatedDrawingView(facing,requestedHead,azimuth,maxLead);
  const convert=angle=>{
    const theta=angle*Math.PI/180, c=Math.cos(theta), s=Math.sin(theta);
    return ([x,y,z])=>({x:x*c+z*s,y,z:z*c-x*s});
  };
  return {...view,bodyPoint:convert(view.body),headPoint:convert(view.head)};
}

/** Anchor a painted detail to a curved facial surface and project its outward normal. */
export function projectFaceFeature(rig,{x,y,radius,width}, [rx,ry,rz]){
  if(!(rx>0&&ry>0&&rz>0&&width>0&&radius>0))throw Error('Invalid facial surface.');
  const remaining=1-(x/rx)**2-(y/ry)**2;
  if(remaining<=0)throw Error('Face feature outside its ellipsoid.');
  const z=rz*Math.sqrt(remaining);
  const normal=[x/rx**2,y/ry**2,z/rz**2], length=Math.hypot(...normal);
  const view=rig.headPoint(normal.map(value=>value/length));
  const position=rig.headPoint([x,y,z]);
  return {...position,facing:view.z,visible:view.z>0,
    radius:radius*Math.min(1,Math.max(0,view.z)/width)};
}

/** Hand off an interior nose mark to a profile silhouette without overlap. */
export function noseHandoff(angle,{frontStartDeg,frontEndDeg,profileStartDeg,profileFullDeg}){
  if(![frontStartDeg,frontEndDeg,profileStartDeg,profileFullDeg].every(Number.isFinite)
    ||!(0<=frontStartDeg&&frontStartDeg<frontEndDeg&&frontEndDeg<=profileStartDeg&&profileStartDeg<profileFullDeg)){
    throw Error('Nose handoff windows must be in order and exclusive.');
  }
  const view=Math.abs(angle);
  return {front:1-M.smooth(ramp(view,frontStartDeg,frontEndDeg)),
    profile:M.smooth(ramp(view,profileStartDeg,profileFullDeg))};
}

/** Position lateral face art and determine its visible width from surface facing. */
export function projectSideFeature(rig,{anchor,normal,hideFacing,fullFacing}){
  if(!(Number.isFinite(hideFacing)&&Number.isFinite(fullFacing)&&hideFacing<fullFacing)){
    throw Error('Expected an increasing facing range.');
  }
  const position=rig.headPoint(anchor);
  const facing=rig.headPoint(normal).z;
  return {...position,facing,extent:M.smooth(ramp(facing,hideFacing,fullFacing))};
}

/** Project an illustration wrapped around an oval, with longitude zero at the front. */
export function illustratedSurface(project,angle,{radiusX,radiusZ}){
  const yaw=angle*Math.PI/180;
  const near=Math.atan2(-Math.sin(yaw)/radiusX,Math.cos(yaw)/radiusZ);
  function point(longitude,y){
    const s=Math.sin(longitude),c=Math.cos(longitude);
    const facing=project([s/radiusX,0,c/radiusZ]).z/Math.hypot(s/radiusX,c/radiusZ);
    return {...project([radiusX*s,y,radiusZ*c]),longitude,facing};
  }
  function arc(yAt,{back=false,steps=24}={}){
    const start=near+(back?1:-1)*Math.PI/2;
    return Array.from({length:steps+1},(_,i)=>{
      const longitude=start+Math.PI*i/steps;
      return point(longitude,yAt(longitude));
    });
  }
  function visibleRange(start,end){
    const middle=(start+end)*.5;
    const center=near+2*Math.PI*Math.round((middle-near)/(2*Math.PI));
    return [Math.max(start,center-Math.PI/2),Math.min(end,center+Math.PI/2)];
  }
  return {point,arc,visibleRange};
}

/** Stable far-to-near ordering relative to the body layer. */
export function sortDrawingLayers(parts){
  return [...parts].sort((a,b)=>a.z-b.z||(a.order??0)-(b.order??0));
}

/** Fit an opaque projected eye wholly inside its face-side aperture. */
export function fitEyeAperture(feature,{angle,cutoff,collapseBand,minX,maxX,maxShift,outlineMargin=1,normalMin=0,
  normalBand=.16,shiftBandPx=2.5,minRadius=.38}){
  if(!feature.visible||feature.facing<=normalMin||Math.abs(angle)>=cutoff)return null;
  const left=minX+outlineMargin,right=maxX-outlineMargin;
  if(!(right>left))return null;
  const x=Math.max(left,Math.min(right,feature.x));
  if(Math.abs(x-feature.x)>maxShift)return null;
  const narrow=(1-M.smooth(ramp(Math.abs(angle),cutoff-collapseBand,cutoff)))*
    M.smooth(ramp(feature.facing,normalMin,normalMin+normalBand));
  const wanted=Math.min(feature.radius*narrow,(right-left)*.5);
  // Recenter only a small amount. Any remaining reduction is in the aperture.
  const centered=Math.min(right-wanted,Math.max(left+wanted,x));
  const center=Math.max(feature.x-maxShift,Math.min(feature.x+maxShift,centered));
  const shiftRoom=maxShift-Math.abs(x-feature.x);
  const edgeEase=M.smooth(ramp(shiftRoom,0,shiftBandPx));
  const radius=Math.min(wanted,center-left,right-center)*edgeEase;
  return radius>minRadius?{x:center,radius}:null;
}

/** Visible fractions for projected apertures. Use these to mask opaque drawings. */
export function illustratedVisibility(angle) {
  const absolute=Math.abs(angle);
  return {
    farEye:1-M.smooth(ramp(absolute,37,68)),
    nearEye:1-M.smooth(ramp(absolute,89,119)),
    frontCloth:1-M.smooth(ramp(absolute,49,87)),
    rearCloth:M.smooth(ramp(absolute,93,140)),
  };
}

/** Hide part of an opaque drawing behind a contour in its local canvas space. */
export function drawOccluded(g, {left,right,top,bottom,visible,keep='right'}, draw) {
  if(!(visible>0))return;
  const width=(right-left)*Math.min(1,visible);
  g.save();
  try{
    if(visible<1){
      const window=new Path2D();
      window.rect(keep==='right'?right-width:left,top,width,bottom-top);
      g.clip(window);
    }
    draw(g);
  }finally{g.restore();}
}

/** Attach painted artwork to a single authored cloth plane in drawing space. */
export function drawOnPanel(g, {origin,across,down}, draw) {
  g.save();
  try{
    g.transform(across[0]-origin[0],across[1]-origin[1],down[0]-origin[0],down[1]-origin[1],...origin);
    draw(g);
  }finally{g.restore();}
}

/** Fit the far eye behind the bridge and keep it separated from the near eye. */
export function placeFarEye({center,radius,nearCenter,nearRadius,bridge,gap=6}){
  if(!(radius>0))return null;
  return Math.min(center,bridge-radius-5,nearCenter-nearRadius-radius-gap);
}
