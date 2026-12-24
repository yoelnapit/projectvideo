import { continuousTrack, solveLimb } from './motion.js';

/** Word cues control articulation. The measured frame envelope controls opening. */
export function speechPerformance(time, envelope, words) {
  const word=words.find(([start,end])=>time>=start&&time<end)
    ?? words.find(([start,end])=>time>=start-.045&&time<end+.045);
  if(!word)return {opening:0,round:0,accent:0};
  const [start,end,label]=word;
  const progress=Math.max(0,Math.min(.999,(time-start)/Math.max(.05,end-start)));
  const vowels=label.toLowerCase().match(/[aiueo]/g)??[];
  const rounded=/[ou]/.test(vowels[Math.floor(progress*vowels.length)]??'');
  const strength=Math.max(0,Math.min(1,(envelope-.008)*11));
  const attack=Math.min(1,(time-start+.045)/.065);
  const release=Math.min(1,(end+.045-time)/.085);
  return {opening:strength*attack*release,round:rounded?strength:0,
    accent:strength*Math.exp(-Math.pow((progress-.19)/.29,2))};
}

/** Project an authored shallow 3D drawing rig in the card's local plane. */
export function turnRig(joints, {pivot, keys, delay = {}, limit = Math.PI*.46}) {
  if (!(Number.isFinite(limit)&&limit>0&&limit<Math.PI/2)) throw Error('Expected a shallow drawing rig.');
  const angle = continuousTrack(keys.map(([frame,yaw])=>[frame,Math.max(-limit,Math.min(limit,yaw))]));
  return frame => Object.fromEntries(Object.entries(joints).map(([name, [x,y,z,section]]) => {
    const yaw = angle(frame-(delay[section] ?? 0));
    const side = x-pivot[0];
    return [name, {x:pivot[0]+side*Math.cos(yaw)+z*Math.sin(yaw),y,
      depth:z*Math.cos(yaw)-side*Math.sin(yaw),yaw}];
  }));
}

/** Keep the attachment at its projected socket even if the target is unreachable. */
export function attachedLimb(socket, target, upper, lower, bend) {
  const root=[socket.x,socket.y];
  return {root,...solveLimb(root,target,upper,lower,bend)};
}

/** Place a drawn hand along the solved forearm, with an overlap at the cuff. */
export function atLimbEnd(g, {joint,tip,handAngle}, draw) {
  const angle=handAngle??Math.atan2(tip[1]-joint[1],tip[0]-joint[0]);
  g.save();
  try{g.translate(...tip);g.rotate(angle);draw(g);}
  finally{g.restore();}
}

/** A tapered silhouette whose seams share actual joint centers. */
export function paintLimb(g, limb, radii, paint, outline) {
  const points=[limb.root,limb.joint,limb.tip];
  g.save();
  const layer=new Path2D();
  for(let i=0;i<points.length-1;i++){
    const [a,b]=points.slice(i,i+2), dx=b[0]-a[0], dy=b[1]-a[1], length=Math.hypot(dx,dy);
    if(length<1e-6)continue;
    const nx=-dy/length, ny=dx/length;
    layer.moveTo(a[0]+nx*radii[i],a[1]+ny*radii[i]);
    layer.lineTo(a[0]-nx*radii[i],a[1]-ny*radii[i]);
    layer.lineTo(b[0]-nx*radii[i+1],b[1]-ny*radii[i+1]);
    layer.lineTo(b[0]+nx*radii[i+1],b[1]+ny*radii[i+1]);
    layer.closePath();
  }
  points.forEach(([x,y],i)=>{layer.moveTo(x+radii[i],y);layer.arc(x,y,radii[i],0,Math.PI*2);});
  // Canvas uses one filled path so adjacent parts never expose a transparent seam.
  if(outline){g.save();g.lineJoin='round';g.strokeStyle=outline;g.lineWidth=4;g.stroke(layer);g.restore();}
  g.fillStyle=paint;g.fill(layer);
  g.restore();
}

/** Outline for a tapered sleeve or trouser leg in drawing coordinates. */
export function joinedLimbPath({root,joint,tip}, radii, {socketOverlap=0,cuffOverlap=0}={}) {
  const stations=[root,joint,tip];
  function normal(a,b){
    const x=b[0]-a[0],y=b[1]-a[1], length=Math.hypot(x,y);
    return length>1e-6?[-y/length,x/length]:[0,1];
  }
  const a=normal(root,joint), b=normal(joint,tip);
  // Extend the painted material along the bone, keeping the solved contacts intact.
  stations[0]=[root[0]-a[1]*socketOverlap,root[1]+a[0]*socketOverlap];
  stations[2]=[tip[0]+b[1]*cuffOverlap,tip[1]-b[0]*cuffOverlap];
  const sum=[a[0]+b[0],a[1]+b[1]], size=Math.hypot(...sum);
  const middle=size>.15?sum.map(v=>v/size):a;
  const norms=[a,middle,b];
  const edge=sign=>stations.map((point,i)=>point.map((v,j)=>v+sign*radii[i]*norms[i][j]));
  const plus=edge(1), minus=edge(-1);
  const average=(a,b)=>a.map((v,i)=>(v+b[i])*.5);
  const shape=new Path2D();
  shape.moveTo(...plus[0]);
  shape.lineTo(...average(plus[0],plus[1]));
  shape.quadraticCurveTo(...plus[1],...average(plus[1],plus[2]));
  shape.lineTo(...plus[2]);
  shape.quadraticCurveTo(...stations[2],...minus[2]);
  shape.lineTo(...average(minus[2],minus[1]));
  shape.quadraticCurveTo(...minus[1],...average(minus[1],minus[0]));
  shape.lineTo(...minus[0]);shape.closePath();
  return {shape,minus};
}

/** Stroke each component first. Opaque overlapping fills hide the interior seams. */
export function paintConnectedParts(g, parts, outline, width=2.8) {
  g.save();
  g.strokeStyle=outline;g.lineJoin='round';g.lineWidth=width;
  for(const {shape} of parts)g.stroke(shape);
  for(const {shape,fill} of parts){g.fillStyle=fill;g.fill(shape);}
  g.restore();
}

/** Bounds of meaningful isolated ink on an otherwise transparent character layer. */
export function inspectSeparatedInk(g,{alpha=160,minPixels=18}={}){
  const {width,height}=g.canvas;
  const pixels=g.getImageData(0,0,width,height).data;
  const visited=new Uint8Array(width*height), stack=[];
  const islands=[];
  function add(index){
    if(!visited[index]&&pixels[index*4+3]>=alpha){visited[index]=1;stack.push(index);}
  }
  for(let i=0;i<visited.length;i++){
    add(i);
    if(!stack.length)continue;
    let minX=width,maxX=0,minY=height,maxY=0,area=0;
    while(stack.length){
      const index=stack.pop(), x=index%width,y=Math.floor(index/width);
      area++;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
      if(x)add(index-1);
      if(x+1<width)add(index+1);
      if(y)add(index-width);
      if(y+1<height)add(index+width);
    }
    if(area>=minPixels)islands.push({area,minX,minY,maxX,maxY});
  }
  return islands.sort((a,b)=>b.area-a.area).slice(1);
}

/** Outline the complete sleeve or trouser leg once, with no internal joint outlines. */
export function paintJoinedLimb(g, limb, radii, colors) {
  const {root,joint,tip}=limb;
  const {shape,minus}=joinedLimbPath(limb,radii);
  g.save();
  g.fillStyle=colors.fill;g.fill(shape);
  if(colors.shade){
    g.save();g.clip(shape);
    const ribbon=new Path2D();
    ribbon.moveTo(...root);
    ribbon.quadraticCurveTo(...joint,...tip);
    ribbon.lineTo(...minus[2]);ribbon.lineTo(...minus[1]);ribbon.lineTo(...minus[0]);ribbon.closePath();
    g.fillStyle=colors.shade;g.fill(ribbon);g.restore();
  }
  g.strokeStyle=colors.ink;g.lineJoin='round';g.lineWidth=2.4;g.stroke(shape);
  g.restore();
}

/** Compile once per actor. Cues use frames, gaze uses drawing units, blink keys mark closure. */
export function actingTrack({fps=30, gaze=[[0,0,0]], blinks=[], brow=[[0,0]],
  reaction=[[0,0]], words=[], envelope=[]}={}) {
  if (!(Number.isFinite(fps) && fps>0) || !blinks.every(Number.isFinite))
    throw Error('Invalid actor timing');
  const x=continuousTrack(gaze.map(([f,x])=>[f,x]));
  const y=continuousTrack(gaze.map(([f,,y])=>[f,y]));
  const eyebrow=continuousTrack(brow), expression=continuousTrack(reaction);
  const unit=v=>Math.min(1,Math.max(0,v));
  const smooth=t=>t*t*(3-2*t);
  let cursor=0;
  for(const [i,[start,end,label]] of words.entries()){
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||typeof label!=='string'
      ||(i && start<words[i-1][0])) throw Error('Expected ordered speaker words in seconds');
  }
  const speech=Array.from(envelope,(value,f)=>{
    if (!Number.isFinite(value)) throw Error('Invalid voice envelope');
    const time=f/fps;
    while(cursor<words.length && words[cursor][1]+.045<=time) cursor++;
    let last=cursor;
    while(last<words.length && words[last][0]<=time+.045) last++;
    return speechPerformance(time,value,words.slice(cursor,last));
  });
  return f=>{
    let lid=0;
    for(const key of blinks){
      const dt=(f-key)/fps;
      lid=Math.max(lid,smooth(unit(1-Math.abs(dt)/(dt<0 ? .067 : .105))));
    }
    const voice=speech[f] ?? {opening:0,round:0,accent:0};
    return {gaze:[x(f),y(f)],lid,brow:eyebrow(f),reaction:unit(expression(f)),
      breath:Math.sin(2*Math.PI*f/(fps*3.8)),...voice};
  };
}
