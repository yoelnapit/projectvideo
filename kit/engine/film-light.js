import * as T from './lib/three.module.js'
const M=T.MathUtils
// Linear working space. Shadow tint, key tint, contrast, chroma, exposure, bloom.
export const palettes={
 goldenMemories:[0x95b6db,0xffca89,1.04,1.03,1.02,.19],
 morningMeadow:[0x9bbfc9,0xffebbd,1.02,1.05,1.08,.15],
 quietRain:[0x738fb5,0xe4ddcc,1.06,.87,1.01,.125],
 amberInterior:[0x9595c5,0xffbd79,1.06,1.02,1.07,.18],
 blueHour:[0x738bd1,0xffb67b,1.06,.95,.96,.22],
 moonlitDream:[0x8299dc,0xb6daff,.97,.93,1.04,.24],
 summerAdventure:[0x77bed2,0xffdd92,1.09,1.08,1.05,.14],
 lonelyCity:[0x7292b3,0xffcf9c,1.11,.81,.94,.13],
 winterSilence:[0xb5c8e6,0xffecdc,.98,.82,1.12,.17],
 emotionalFinale:[0x797ba7,0xffba72,1.13,1.02,1.01,.205]
}
export function choosePalette(t){
 const id=t.palette??(t.weather==='snow'?'winterSilence':t.weather==='rain'?'quietRain':
   t.mood==='night'?'moonlitDream':t.set==='loft'?'amberInterior':t.mood==='dusk'?'blueHour':
   t.mood==='day'?'morningMeadow':'goldenMemories')
 if(!Object.hasOwn(palettes,id))throw Error('Unknown film palette '+id)
 return id
}
const cubes=new Map()
export function gradeCube(id){
 if(cubes.has(id))return cubes.get(id)
 const [low,high,contrast,sat]=palettes[choosePalette({palette:id})]
 const dark=new T.Color(low),light=new T.Color(high),n=17
 const pixels=new Uint8Array(n**3*4)
 for(let b=0;b<n;b++)for(let g=0;g<n;g++)for(let r=0;r<n;r++){
  const rgb=[r/16,g/16,b/16],y=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]
  const k=(b*n*n+g*n+r)*4
  const tint=dark.clone().lerp(light,M.smoothstep(y,.02,.69))
  const luma=.2126*tint.r+.7152*tint.g+.0722*tint.b
  const skin=M.smoothstep(rgb[0]-rgb[1],0,.16)*M.smoothstep(rgb[1]-rgb[2],-.035,.11)
  const lift=y+.26*(contrast-1)*Math.sin(2*Math.PI*(y-.32))*Math.sin(Math.PI*y)
  const colors=tint.toArray()
  for(let i=0;i<3;i++){
   const v=lift+(rgb[i]-y)*sat+.23*(colors[i]-luma)*Math.sqrt(y)*(1-y)
   pixels[k+i]=Math.round(255*M.clamp(M.lerp(v,rgb[i],.56*skin),0,1))
  }
  pixels[k+3]=255
 }
 const tex=new T.DataTexture(pixels,17,289)
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true
 cubes.set(id,tex)
 return tex
}

// Sample static geometry only. Moving actors cannot leave ghosts in this field.
export function bakeField(nodes,{size=7,rays=32}={}){
 if(!Number.isInteger(size)||size<2||size>20||!Number.isInteger(rays)||rays<4||rays>128)throw Error('Probe budget')
 const objects=[...new Set(nodes)].filter(m=>m?.isMesh&&m.visible&&!m.isSkinnedMesh&&!m.isInstancedMesh)
 for(const m of objects)m.updateWorldMatrix(true,false)
 const ray=new T.Raycaster(),dir=new T.Vector3(),point=new T.Vector3()
 ray.near=.015;ray.far=6
 const data=[],hits=[]
 for(let z=0;z<size;z++)for(let x=0;x<size;x++){
  point.set(6*x/(size-1)-3,1.23,6*z/(size-1)-3)
  const v=new T.Vector4(0,0,0,0)
  for(let i=0;i<rays;i++){
   const y=2*(i+.5)/rays-1,r=Math.sqrt(1-y*y),a=i*2.399963
   ray.set(point,dir.set(r*Math.cos(a),y,r*Math.sin(a)))
   hits.length=0;ray.intersectObjects(objects,false,hits)
   const first=hits[0],color=first?.object.material.color
   if(!color)continue
   const weight=1/(1+first.distance**2*.38)/rays
   v.x+=color.r*weight;v.y+=color.g*weight;v.z+=color.b*weight;v.w+=weight
  }
  data.push(v)
 }
 return {size,rays,count:objects.length,sample(x,z){
  const u=M.clamp((x+3)/6,0,1)*(size-1),v=M.clamp((z+3)/6,0,1)*(size-1)
  const a=Math.min(size-2,Math.floor(u)),b=Math.min(size-2,Math.floor(v)),k=b*size+a
  return data[k].clone().lerp(data[k+1],u-a).lerp(data[k+size].clone().lerp(data[k+size+1],u-a),v-b)
 }}
}

export function filmLights(scene,world,rig,environment,humans,t){
 const {key,fill,rim,bounce,look}=rig
 const palette=choosePalette(t),preset=palettes[palette]
 if(t.gradeStrength!=null&&!(Number.isFinite(t.gradeStrength)&&t.gradeStrength>=0&&t.gradeStrength<=1))throw Error('gradeStrength must be 0..1')
 for(const s of t.shots??[]){
  const e=s.direction?.exposure
  if(e!=null&&(!Number.isFinite(e)||e<=0||e>4))throw Error('Invalid exposure multiplier')
 }
 const loft=t.set==='loft',staticSet=[...environment.blockers.map(b=>b.node),...world.solids,world.ground]
 if(loft)scene.traverseVisible(o=>{if(o.userData.staticBounce)staticSet.push(o)})
 const field=bakeField(staticSet,{size:t.quality==='draft'?4:7,rays:t.quality==='draft'?12:32})
 if(loft){
  key.position.set(-1.76,3.65,-4.6)
  rim.position.set(-3.1,2.64,3.2)
  key.shadow.intensity=.69
  bounce.position.set(2.3,.22,2.1)
 }else key.shadow.intensity=t.weather==='rain'?.43:.82
 const initial=bounce.color.clone(),power=bounce.intensity
 const reflected=new T.Color(),warm=new T.Color('#ffd99b'),cool=new T.Color('#a5bfdc')
 const uv=new T.Vector3(),fallback=new T.Color('#d4e0ed'),lut=gradeCube(palette)
 const focus=new T.Vector3(),lamp=new T.Vector3(-1.15,2,-1.48)
 const run=(frame,direction,camera)=>{
  const who=humans.find(h=>h.name===direction.focus)??humans[0]
  if(who)who.actor.bones.spine.getWorldPosition(focus)
  else focus.copy(key.target.position)
  const probe=field.sample(focus.x,focus.z)
  reflected.setRGB(probe.x,probe.y,probe.z).multiplyScalar(1/Math.max(.025,probe.w))
  bounce.color.copy(initial).lerp(reflected,.33*M.smoothstep(probe.w,0,.025))
  bounce.intensity=power*(1+probe.w*.34)
  fill.intensity*=1-.28*probe.w
  if(loft){
   const light=M.clamp(1-focus.distanceTo(lamp)/4,0,1)
   rim.color.lerp(warm,.32)
   rim.intensity*=.82+.18*light
   key.intensity*=.76
   fill.intensity*=1.17
   bounce.intensity*=1.34
   fill.color.lerp(cool,.2)
  }
  const reaction=direction.intent==='reaction'
  look.lut=lut;look.gradeMix=t.gradeStrength??.81
  look.halation=preset[5]*(reaction?.87:1)
  look.exposure=preset[4]*(direction.exposure??1)
  look.wetReflection=!loft&&t.weather==='rain'&&t.reflections!==false
  look.air=loft?.014:t.weather==='rain'?.027:.019
  look.airColor=scene.fog?.color??fallback
  look.keyUV=uv.copy(key.position).project(camera)
  look.keyUV.set(.5+.5*look.keyUV.x,.5+.5*look.keyUV.y,0)
 }
 run.stats={palette,size:field.size,rays:field.rays,objects:field.count}
 return run
}
