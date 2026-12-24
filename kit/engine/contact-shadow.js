import * as T from './lib/three.module.js';

/** A soft local contact shadow for a card or a small prop over a flat surface. */
export function createContactShadows(count, {width=.34, depth=.25, opacity=.45, spreadHeight=.24}={}) {
  const size=40, pixels=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const radius=Math.hypot((x+.5)/size*2-1,(y+.5)/size*2-1);
    pixels[(y*size+x)*4+3]=Math.round(255*Math.max(0,1-radius*radius)**3);
  }
  const map=new T.DataTexture(pixels,size,size);
  map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
  const geometry=new T.PlaneGeometry(1,1);
  return Array.from({length:count},()=>{
    const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({
      map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
    }));
    mesh.rotation.x=-Math.PI/2;
    mesh.userData.ndSkip=true;
    return {
      mesh,
      place([x,y,z],surfaceY){
        const rise=Math.max(0,y-surfaceY)/spreadHeight;
        const spread=1+Math.min(1,rise)*.62;
        mesh.position.set(x,surfaceY+.003,z);
        mesh.scale.set(width*spread,depth*spread,1);
        mesh.material.opacity=opacity/(1+rise*4);
      },
    };
  });
}

// Two small soft patches per performer, driven by posed feet, without another shadow pass.
export function shoeShadows(scene,humans,{floorAt=()=>0,opacity=.44}={}){
  const feet=humans.flatMap(({actor})=>['L','R'].map(side=>({actor,side,foot:actor.bones['foot'+side]})))
  const patches=createContactShadows(feet.length,{width:.31,depth:.44,opacity,spreadHeight:.12})
  for(const {mesh} of patches)scene.add(mesh)
  const seats=createContactShadows(humans.length,{width:.63,depth:.49,opacity:.49,spreadHeight:.22})
  for(const patch of seats)scene.add(patch.mesh)
  const p=new T.Vector3(),axis=new T.Vector3()
  return ()=>{
    humans.forEach(({actor},i)=>{
      const {mesh,place}=seats[i]
      mesh.visible=false
      if(!actor.root.visible||!actor.bones.hips)return
      actor.bones.hips.getWorldPosition(p)
      const floor=floorAt(p.x,p.z),scale=actor.profile?.scale??1
      const height=(p.y-floor)/scale
      if(!Number.isFinite(height)||height>.38)return
      mesh.visible=true
      place([p.x,floor+Math.max(0,height-.105),p.z],floor)
      mesh.scale.multiplyScalar(scale)
      mesh.material.opacity*=1-T.MathUtils.smoothstep(height,.14,.38)
    })
    feet.forEach(({actor,side,foot},i)=>{
      const {mesh,place}=patches[i]
      const scale=actor.profile?.scale??1
      foot.localToWorld(p.set(0,0,.042*scale))
      const floor=floorAt(p.x,p.z)
      mesh.visible=actor.root.visible&&Number.isFinite(floor)
      if(!mesh.visible)return
      const rise=Math.max(0,actor.plants?.[side]?.lift??0,p.y-floor-.087*scale)
      place([p.x,floor+rise,p.z],floor)
      mesh.scale.multiplyScalar(scale)
      axis.set(0,0,1).transformDirection(foot.matrixWorld)
      mesh.rotation.set(-Math.PI/2,Math.atan2(axis.x,axis.z),0,'YXZ')
      mesh.material.opacity*=1-T.MathUtils.smoothstep(rise,.07,.19)
    })
  }
}
