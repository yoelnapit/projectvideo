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
