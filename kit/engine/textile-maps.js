import * as T from './lib/three.module.js'
const maps=new Map()
const repeats={knit:4.2,rib:5.8,denim:4.8,linen:4.3,leather:6.1,hair:2.7}
export function textileKind(name){
 if(/hair|chestnut|espresso waves/i.test(name))return 'hair'
 if(/leather/i.test(name))return 'leather'
 if(/denim|chino|twill/i.test(name))return 'denim'
 if(/rib|cuff|turnback/i.test(name))return 'rib'
 if(/knit|wool|sweater|sock/i.test(name))return 'knit'
 if(/oxford|pinafore|vest|linen|coat|jacket|shirt|fabric|scarf/i.test(name))return 'linen'
}
export async function loadTextiles(cast,renderer){
 const kinds=new Set()
 for(const {actor} of cast)for(const m of actor.meshes??[]){
  const k=textileKind(m.material.name)
  if(k&&!m.material.map)kinds.add(k)
 }
 const loader=new T.TextureLoader()
 await Promise.all([...kinds].map(async kind=>{
  if(maps.has(kind))return
  const pair=await Promise.all(['albedo','surface'].map(async channel=>{
   const t=await loader.loadAsync(new URL('./textures/'+kind+'-'+channel+'.png',import.meta.url).href)
   t.wrapS=t.wrapT=T.RepeatWrapping
   t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
   t.flipY=false
   return t
  }))
  maps.set(kind,pair)
 }))
}
export function useTextile(material){
 const kind=textileKind(material.name)
 if(!maps.has(kind)||material.map)return
 const [albedo,surface]=maps.get(kind)
 const prior=material.onBeforeCompile
 material.userData.textile=kind
 material.userData.tileScale=repeats[kind]
 material.customProgramCacheKey=()=> 'woven-v1-'+kind
 material.onBeforeCompile=(s,r)=>{
  if(kind==='hair')prior.call(material,s,r)
  s.uniforms.pvAlbedo={value:albedo};s.uniforms.pvSurface={value:surface}
  s.vertexShader=(kind==='hair'?'':'attribute vec3 restFiber;')+'varying vec3 pvP,pvN;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    pvP=restFiber*${repeats[kind].toFixed(2)};pvN=normal;`)
  s.fragmentShader='varying vec3 pvP,pvN; uniform sampler2D pvAlbedo,pvSurface;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec3 weightPV=pow(abs(pvN),vec3(5.));
    weightPV/=max(.0001,dot(weightPV,vec3(1.)));
    float tintPV=dot(weightPV,vec3(texture2D(pvAlbedo,pvP.zy).r,texture2D(pvAlbedo,pvP.xz).r,texture2D(pvAlbedo,pvP.xy).r));
    vec3 sxPV=texture2D(pvSurface,pvP.zy).rgb;
    vec3 syPV=texture2D(pvSurface,pvP.xz).rgb;
    vec3 szPV=texture2D(pvSurface,pvP.xy).rgb;
    float roughPV=dot(weightPV,vec3(sxPV.b,syPV.b,szPV.b));
    sxPV.xy-=vec2(.502);syPV.xy-=vec2(.502);szPV.xy-=vec2(.502);
    vec3 slopePV=weightPV.x*vec3(0.,sxPV.yx)+weightPV.y*vec3(syPV.x,0.,syPV.y)+weightPV.z*vec3(szPV.xy,0.);
    vec3 pxPV=dFdx(-vViewPosition),pyPV=dFdy(-vViewPosition);
    vec3 Xpv=cross(pyPV,normal),Ypv=cross(normal,pxPV);
    float detPV=dot(pxPV,Xpv);
    vec3 gradPV=dot(dFdx(pvP),slopePV)*Xpv+dot(dFdy(pvP),slopePV)*Ypv;
    normal=normalize(normal+.14*sign(detPV)*gradPV/max(abs(detPV),1.e-10));
    diffuseColor.rgb*=clamp(1.+(tintPV-.79)*1.24,.59,1.32);
  `).replace('#include <opaque_fragment>',`
    float sheenPV=pow(max(0.,dot(normal,normalize(vec3(-.35,.55,1.)))),mix(48.,9.,roughPV));
    outgoingLight+=vec3(.093,.082,.071)*sheenPV*(1.-roughPV);
    #include <opaque_fragment>`)
 }
}
