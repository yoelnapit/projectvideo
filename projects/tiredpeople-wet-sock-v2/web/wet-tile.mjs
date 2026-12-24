import * as T from './lib/three.module.js';
const sin=Math.sin,cos=Math.cos,PI=Math.PI,smooth=T.MathUtils.smootherstep, V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const vert="varying vec2 floorXY; varying vec3 localWorld; void main(){vec4 world=modelMatrix*vec4(position,1.0);floorXY=position.xy;localWorld=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;}";
export function stageThinWater(scene, renderer, tile, fps){
 const width=.179,depth=.113,level=.00125;
 const opts={minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true};
 const rt=new T.WebGLRenderTarget(304,540,opts);
 const cam=new T.PerspectiveCamera(42,304/540,.020,31), proj=new T.Matrix4();
 const n=new T.Vector3(0,1,0),clipping=new T.Plane(n,-.003);
 const p0=tile.clone().add(V(-.102,0,.007)),p1=tile.clone().add(V(.101,0,-.003));
 const uniforms={ mirrorTex:{value:rt.texture},mirrorProj:{value:proj},time:{value:0},
                  event0:{value:-4},event1:{value:-4},hasMirror:{value:0}};
 const p= new T.ShaderMaterial({uniforms, vertexShader:vert,
  fragmentShader:
    "varying vec2 floorXY;varying vec3 localWorld;uniform sampler2D mirrorTex;uniform mat4 mirrorProj;"+
    "uniform float time,event0,event1,hasMirror;"+
    "float line(vec2 p,float t){float r=length(p);float q=(r-(0.022+t*.151))*(109.+44.*max(t,0.));float range=step(0.,t)*(1.-smoothstep(.035,.50,t));return exp(-q*q)*range;}"+
    "void main(){"+
       "vec2 p=floorXY/vec2(.179,.113);float a=atan(p.y,p.x);"+
       "float perimeter=1.0+.083*sin(3.*a+.82)+.069*sin(5.*a-.72)+.021*cos(9.*a+.42)+.015*sin(13.*a-.3);"+
       "float feather=smoothstep(0.,.081,perimeter-length(p));if(feather<.001)discard;"+
       "float f=pow(1.-abs(normalize(cameraPosition-localWorld).y),3.9);"+
       "float r0=line(floorXY-vec2(-.102,-.007),event0);float r1=line(floorXY-vec2(.101,.003),event1);"+
       "float r2=line(floorXY-vec2(-.102,-.007),event0-.11);float r3=line(floorXY-vec2(.101,.003),event1-.106);"+
       "float rip=r0+r1+.63*(r2+r3);"+
       "vec4 mirror=mirrorProj*vec4(localWorld,1.);"+
       "vec2 uv=mirror.xy/mirror.w*.5+.5;"+
       "uv+=vec2(.007*sin(floorXY.y*93.-event0*7.2),.008*cos(floorXY.x*91.-event1*7.1))*rip;"+
       "uv=clamp(uv,vec2(.005),vec2(.995));"+
       "vec3 c=texture2D(mirrorTex,uv).rgb*.48+.13*texture2D(mirrorTex,uv+vec2(.005,0.)).rgb"+
       "+.13*texture2D(mirrorTex,uv-vec2(.005,0.)).rgb+.13*texture2D(mirrorTex,uv+vec2(0.,.004)).rgb+.13*texture2D(mirrorTex,uv-vec2(0.,.004)).rgb;"+
       "float refl=(.075+.27*f)*hasMirror;"+
       "vec3 undertone=vec3(.078,.065,.041);"+
       "float glow = (.12+.26*f)*rip;"+
       "vec3 tone=mix(undertone,clamp(c,0.0,1.0),refl/(.30+refl)) + vec3(.24,.25,.20)*glow;"+
       "gl_FragColor=vec4(tone,feather*(.235+refl+glow*.34));"+
       "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n"+
    "}",
  side:T.DoubleSide,transparent:true,depthWrite:false
 });
 // This shader uses direct material blending: there is no raised water surface,
 // outline, painted white perimeter or physically modelled depth.
 const puddle=new T.Mesh(new T.PlaneGeometry(.455,.301,1,1),p);puddle.rotation.x=-PI/2;
 puddle.position.set(tile.x,level,tile.z);puddle.renderOrder=6;
 puddle.castShadow=false;puddle.receiveShadow=false;puddle.userData.ndSkip=true;scene.add(puddle);
 const dropGeo=new T.SphereGeometry(.002,8,6);
 const drops=Array.from({length:10},(_,i)=>{
  const m=new T.MeshBasicMaterial({color:i%3?'#ccc0a1':'#c4d5c0',transparent:true,depthWrite:false,opacity:.61});
  const o=new T.Mesh(dropGeo,m);o.userData.ndSkip=true;o.renderOrder=7;scene.add(o);return o;
 });
 const poly=Array.from({length:160},(_,i)=>{const t=2*PI*i/160,z=1+.083*sin(t*3+.82)+.069*sin(t*5-.72)+.021*cos(t*9+.42)+.015*sin(t*13-.3);return new T.Vector2(width*z*cos(t),depth*z*sin(t));});
 function hit(f,first,second){
  uniforms.time.value=f/fps;uniforms.event0.value=(f-first)/fps;uniforms.event1.value=(f-second)/fps;
  const m=f<second?first:second,cent=f<second?p0:p1;
  for(let i=0;i<drops.length;i++){
   const t=(f-m)/fps-(i%3)*.007,vy=.217+(i%4)*.074,y=.0018+t*vy-4.60*t*t;
   const a=i*2.39996;const o=drops[i];
   o.visible=t>=0&&t<.098&&y>.0024;
   o.position.set(cent.x+(.12+.010*i)*t*cos(a)+.01*cos(a),y,cent.z+(.11+.008*i)*t*sin(a)+.005*sin(a));
   o.scale.set(.76+.10*(i%3),1.06+.13*(i%2),.79);
   o.material.opacity=.54-.29*smooth(t,.03,.10);
  }
 }
 function reflect(main,enabled=true){
  uniforms.hasMirror.value=enabled?1:0;
  if(!enabled)return;
  const dir=main.getWorldDirection(V());
  cam.position.copy(main.position);cam.position.y=2*level-main.position.y;
  cam.up.copy(V(0,-1,0).transformDirection(main.matrixWorld));
  cam.up.y=-Math.abs(cam.up.y);
  cam.lookAt(cam.position.clone().add(V(dir.x,-dir.y,dir.z)));cam.fov=main.fov;cam.aspect=main.aspect;cam.near=main.near;cam.far=main.far;
  cam.updateProjectionMatrix();cam.updateMatrixWorld(true);proj.copy(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  const prev=renderer.getRenderTarget(),planes=renderer.clippingPlanes,upd=renderer.shadowMap.autoUpdate;
  const refs=drops.map(d=>d.visible);
  puddle.visible=false; for(const d of drops)d.visible=false;
  renderer.clippingPlanes=[clipping];renderer.shadowMap.autoUpdate=false;
  renderer.setRenderTarget(rt); renderer.clear(true,true,true);renderer.render(scene,cam);
  renderer.setRenderTarget(prev);renderer.clippingPlanes=planes;renderer.shadowMap.autoUpdate=upd;
  puddle.visible=true; drops.forEach((d,i)=>{d.visible=refs[i]});
 }
 return {arc:poly,hit,reflect,level,puddle};
}


export function wetTileSurface(materials,tile){
 for(const a of materials){
  a.onBeforeCompile = function(shader){
   shader.uniforms.wetTileCenter={value:tile.clone()};
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wetTileWorld;');
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n wetTileWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
   const inject=[
     'varying vec3 wetTileWorld;uniform vec3 wetTileCenter;',
     'float moistureShape(vec2 q){vec2 p=q/vec2(.179,.113); float theta=atan(-p.y,p.x); float boundary=1.+.083*sin(3.*theta+.82)+.069*sin(5.*theta-.72)+.021*cos(9.*theta+.42)+.015*sin(13.*theta-.3);return smoothstep(-.023,.120,boundary-length(p));}'
   ].join('\n');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+inject);
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat wetLocal=moistureShape(wetTileWorld.xz-wetTileCenter.xz); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.57,.62,.62),wetLocal*.77);');
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.24,wetLocal*.90);');
   shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nvec2 wr=wetTileWorld.xz-wetTileCenter.xz; float wr1=exp(-pow((wr.x+wr.y*.79-.019)*27.,2.));float wr2=exp(-pow((wr.x+wr.y*.85+.068)*57.,2.)); float fr=pow(1.-abs(normalize(cameraPosition-wetTileWorld).y),2.2);totalEmissiveRadiance+=vec3(.14,.19,.18)*wetLocal*fr*(wr1+wr2*.52)*.52;');
  };
  a.customProgramCacheKey=()=>'tiredpeople-wet-tile-with-preserved-grout-v2';
  a.needsUpdate=true;
 }
}

