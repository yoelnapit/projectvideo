import * as T from './lib/three.module.js'

const finishes={
 oak:['#995a37',.83,0,1],plaster:['#56746e',.97,0,2],
 brass:['#b07a45',.42,.45,0],linen:['#a1503e',.88,0,3],
 clay:['#bf7353',.86,0,2]
}
export function studioMaterial(id,color){
 if(!Object.hasOwn(finishes,id))throw Error('Unknown finish '+id)
 const [base,roughness,metalness,kind]=finishes[id]
 const mat=new T.MeshStandardMaterial({color:color??base,roughness,metalness})
 if(!kind)return mat
 mat.customProgramCacheKey=()=>('studio-grain-'+kind)
 mat.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 grainP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n grainP=position;')
  const code=kind===1?'sin(93.*grainP.x+3.*sin(grainP.z*3.+grainP.y*12.))':kind===2?'sin(87.*grainP.x+sin(131.*grainP.y))*cos(grainP.y*67.)':'sin(322.*grainP.x)*cos(267.*grainP.y)'
  s.fragmentShader='varying vec3 grainP;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n float pvGrain='+code+'; diffuseColor.rgb*=1.+.084*pvGrain*(1.-smoothstep(.3,1.3,fwidth(pvGrain)));')
  s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    float pvWear=.5+.5*sin(grainP.y*29.+sin(7.*grainP.x)+grainP.z*4.);
    roughnessFactor=clamp(roughnessFactor-.065*pvWear+.038*pvGrain,.22,1.);
    diffuseColor.rgb*=1.-.032*pvWear;
  `)
 }
 return mat
}

// Three optical layers over the painted sky. One material, no full-screen cloud pass.
export function cloudLight(sky,clock,wet){
 const mat=sky.material
 mat.customProgramCacheKey=()=> 'studio-sky-v1'
 mat.onBeforeCompile=s=>{
  s.uniforms.cloudTime=clock
  s.uniforms.cloudCover={value:wet?.47:.19}
  s.vertexShader='varying vec3 skyRay;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n skyRay=position;')
  s.fragmentShader='varying vec3 skyRay; uniform float cloudTime,cloudCover;\n'+s.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    vec3 ray=normalize(skyRay);
    if(ray.y>.015){
      float optical=0.;
      for(int i=0;i<3;i++){
        float z=float(i);
        vec2 p=ray.xz*(1.6+.36*z)/(.24+ray.y)+vec2(.019*cloudTime,z*.37);
        float wave=sin(p.x+sin(2.3*p.y))+.53*cos(2.1*p.x-p.y)+.25*sin(5.*p.y+2.*p.x);
        optical+=smoothstep(.31,1.32,wave)*(.47-.1*z);
      }
      float veil=cloudCover*optical*smoothstep(.015,.24,ray.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.74,.79,.86)+vec3(.17,.16,.15),veil);
    }`)
 }
 mat.needsUpdate=true
}

export function dressSill(root,story){
 const theme=story.dressing??(story.weather==='rain'?'tea':'study')
 if(theme==='none')return
 if(!['tea','study'].includes(theme))throw Error('Unknown sill dressing')
 // One batch of books and keepsake boxes, seated on the three wall shelves.
 const volumes=[]
 for(const side of [-1,1])for(let row=0;row<3;row++){
  const y=.616+row*.84
  const color=['#31505d','#a65136','#b18a4f','#654449','#729181']
  const count=theme==='study'?5+row:3
  for(let k=0;k<count;k++){
   const h=.23+.047*((k+row)%4)
   volumes.push([side*(2.21+k*.072),y+h/2,-2.077,.067,h,.19,color[(k+row+1+side)%5]])
  }
  if(count<6)volumes.push([side*2.73,y+.078,-2.08,.28,.156,.21,'#ac7551'])
 }
 const books=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.89}),volumes.length)
 volumes.forEach(([x,y,z,w,h,d,c],i)=>{
  books.setMatrixAt(i,new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z))
  books.setColorAt(i,new T.Color(c))
 })
 books.receiveShadow=true
 root.add(books)
 const add=(geo,mat,x,y,z)=>{
  const m=new T.Mesh(geo,mat)
  m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;root.add(m)
  return m
 }
 const clay=studioMaterial('clay'),gold=studioMaterial('brass')
 add(new T.CylinderGeometry(.081,.063,.146,22),clay,.38,.786,-2.17)
 if(theme==='tea'){
  add(new T.CircleGeometry(.073,22),studioMaterial('oak','#462718'),.38,.86,-2.17).rotation.x=-Math.PI/2
  add(new T.TorusGeometry(.044,.01,8,18),clay,.46,.79,-2.17)
 }else for(let i=0;i<4;i++){
  add(new T.CylinderGeometry(.006,.006,.22+i*.016,6),gold,.343+i*.024,.887,-2.16).rotation.z=.19-.13*i
 }
}
