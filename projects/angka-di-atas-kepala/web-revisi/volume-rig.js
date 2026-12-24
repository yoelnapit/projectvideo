import * as T from './lib/three.module.js';

const up=new T.Vector3(0,1,0);

/** Artwork curved onto an ellipsoid. Positive longitude turns toward +X. */
export function surfacePatch(radii, {longitude,latitude,segments=20,rows=14,offset=.003,mapLatitude}) {
  const [rx,ry,rz]=radii, positions=[], uv=[], indices=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=segments;i++){
    const u=i/segments,v=j/rows;
    const a=T.MathUtils.lerp(...longitude,u);
    const b=mapLatitude?mapLatitude(a,v):T.MathUtils.lerp(...latitude,v);
    positions.push((rx+offset)*Math.cos(b)*Math.sin(a),(ry+offset)*Math.sin(b),(rz+offset)*Math.cos(b)*Math.cos(a));
    uv.push(u,v);
    if(i&&j){
      const d=j*(segments+1)+i,c=d-1,b=d-segments-1,a=b-1;
      indices.push(a,b,d,a,d,c);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
}

export function solveSpatialLimb(root,target,pole,upper,lower){
  if(!(upper>0&&lower>0))throw Error('Limb lengths must be positive.');
  const forward=target.clone().sub(root), distance=forward.length();
  if(distance<1e-7)forward.set(0,-1,0);else forward.divideScalar(distance);
  // Stay slightly short of a straight line so the pole still defines a joint plane.
  const span=T.MathUtils.clamp(distance,Math.abs(upper-lower)+.0001,upper+lower-.0001);
  const axis=pole.clone().sub(root);
  axis.addScaledVector(forward,-axis.dot(forward));
  if(axis.lengthSq()<1e-10){
    axis.set(Math.abs(forward.x)<.85?1:0,0,Math.abs(forward.x)<.85?0:1);
    axis.addScaledVector(forward,-axis.dot(forward));
  }
  axis.normalize();
  const alongside=(upper*upper-lower*lower+span*span)/(2*span);
  const outward=Math.sqrt(Math.max(0,upper*upper-alongside*alongside));
  return {root:root.clone(),joint:root.clone().addScaledVector(forward,alongside).addScaledVector(axis,outward),
    tip:root.clone().addScaledVector(forward,span),miss:Math.abs(distance-span)};
}

/** Bone segments and their rounded overlap use the same measured stations. */
export function volumeLimb(parent, {lengths,radii,materials}) {
  const [top,knee,end]=radii;
  const volumes=[
    new T.Mesh(new T.CylinderGeometry(knee,top,1,16),materials[0]),
    new T.Mesh(new T.CylinderGeometry(end,knee,1,16),materials[1]),
  ];
  const elbow=new T.Mesh(new T.SphereGeometry(knee,16,12),materials[0]);
  const socket=new T.Mesh(new T.SphereGeometry(top,16,12),materials[0]);
  parent.add(...volumes,elbow,socket);
  function pose(start,target,pole){
    const solved=solveSpatialLimb(start,target,pole,...lengths);
    const list=[solved.root,solved.joint,solved.tip];
    volumes.forEach((mesh,i)=>{
      const a=list[i], b=list[i+1], direction=b.clone().sub(a);
      mesh.position.copy(a).lerp(b,.5);
      mesh.scale.y=direction.length()+.012;
      mesh.quaternion.setFromUnitVectors(up,direction.normalize());
    });
    socket.position.copy(solved.root);elbow.position.copy(solved.joint);
    return solved;
  }
  return {pose};
}
