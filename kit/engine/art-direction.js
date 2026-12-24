import {cloudLight} from './studio-palette.js'
import * as T from './lib/three.module.js'

// Animate the existing light budget. No extra scene pass or history buffers.
export function artDirection(scene,world,rig,timeline){
 const {key,fill,rim,look}=rig
 const wet=timeline.weather==='rain',outside=timeline.set!=='loft'
 const night=timeline.mood==='night',warm=['golden','dusk'].includes(timeline.mood)
 const sky=world.skyDome.material,baseSky=sky.color.clone(),fog=scene.fog
 const initial=[key,fill,rim].map(l=>[l.intensity,l.color.clone()])
 const baseFog=fog?.color.clone(),density=fog?.density
 const clock={value:0},moisture={value:wet?1:0}
 if(!night)cloudLight(world.skyDome,clock,wet)
 const cycle=timeline.daylight??[]
 if(!Array.isArray(cycle)||cycle.some(([f,v],i)=>!Number.isInteger(f)||f<0||!Number.isFinite(v)||v<0||v>1||i&&cycle[i-1][0]>=f))throw Error('Invalid daylight curve')
 for(const mesh of [world.ground,world.pathMesh]){
  if(!outside)break
  const mat=mesh.material
  const old=mat.onBeforeCompile,tag=mat.customProgramCacheKey()
  const lane=mesh===world.pathMesh
  mat.customProgramCacheKey=()=>tag+'-meadow-v2-'+lane
  mat.onBeforeCompile=function(shader,renderer){
   old.call(this,shader,renderer)
   Object.assign(shader.uniforms,{pvTime:clock,pvWet:moisture})
   shader.vertexShader='varying vec3 pvGround;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n pvGround=(modelMatrix*vec4(transformed,1.)).xyz;')
   shader.fragmentShader='varying vec3 pvGround; uniform float pvTime,pvWet;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 field=pvGround.xz;
    float wash=sin(dot(field,vec2(1.52,.96))+.13*pvTime)+.62*sin(field.y*2.75+sin(field.x*3.7)-.17*pvTime);
    float veil=smoothstep(-.7,1.36,wash);
    outgoingLight*=mix(vec3(.77,.84,.94),vec3(1.07,1.035,.99),veil);
    ${lane?`if(pvWet>0.){
      float pool=smoothstep(.55,1.45,wash+.17*sin(field.x*11.+field.y*6.));
      float f=pow(1.-clamp(dot(normalize(cameraPosition-pvGround),vec3(0.,1.,0.)),0.,1.),3.);
      float rings=sin(38.*length(fract(field*1.4)-.5)-pvTime*7.);
      outgoingLight=mix(outgoingLight*.83,vec3(.43,.55,.69)*(.9+.035*rings),pool*(.09+.31*f));
    }`:''}
    #include <opaque_fragment>`)
  }
  mat.needsUpdate=true
 }
 const tint=new T.Color(),blue=new T.Color('#758dcc'),amber=new T.Color('#ffca94')
 return (frame,direction)=>{
  clock.value=frame/timeline.fps
  const idx=cycle.findIndex(([f])=>f>=frame)
  const level=!cycle.length?1:idx<0?cycle.at(-1)[1]:idx===0?cycle[0][1]:
   T.MathUtils.lerp(cycle[idx-1][1],cycle[idx][1],T.MathUtils.smootherstep(frame,cycle[idx-1][0],cycle[idx][0]))
  const dark=1-level,cool=direction.grade==='cool',gold=direction.grade==='warm'
  sky.color.copy(baseSky).lerp(blue,dark*.91).multiplyScalar((1-.64*dark)*(wet?.83:1))
  if(fog){
   fog.color.copy(baseFog).lerp(blue,.72*dark+(wet?.17:0))
   fog.density=density*(1+.18*dark)
  }
  ;[key,fill,rim].forEach((l,i)=>{
   l.color.copy(initial[i][1]).lerp(blue,dark*.78)
   if(cool||gold)l.color.lerp(gold?amber:blue,i===1?.12:.055)
   l.intensity=initial[i][0]*(1-dark*[.71,.54,.35][i])*(wet&&i===0?.78:1)
  })
  if(outside){
   look.halation*=night?.93:warm?1.06:1
   look.sat*=wet?.97:1.012
   if(!night&&warm)look.gain=tint.set(look.gain).multiplyScalar(.976).getHex()
  }
 }
}
