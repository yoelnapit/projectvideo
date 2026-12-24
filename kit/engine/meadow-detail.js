import * as T from './lib/three.module.js'

// Join the grain and seed heads in one vertex-coloured batch. Local wind
// depends on world position, not instance index or render order.
export function prairie(scene,random,lane,width,mood){
 const positions=[],colors=[],indices=[],weights=[]
 const tone=new T.Color()
 function point(x,y,z,w,color){
  positions.push(x,y,z);weights.push(w)
  tone.set(color);colors.push(tone.r,tone.g,tone.b)
 }
 for(let j=0;j<560;j++){
  const side=j%2?1:-1,z=random()*10-7,x=lane(z)+side*(width*.51+.76*random())
  const h=.09+random()*.26
  for(let blade=0;blade<7;blade++){
   const a=random()*Math.PI*2,s=Math.sin(a),c=Math.cos(a)
   const off=.044*random(),rise=h*(.56+.46*random()),start=weights.length
   const top=['#ddc564','#afbe55','#9eb95e','#ccd875'][j%4]
   for(let k=0;k<4;k++){
    const t=k/3,r=off+.105*t*t,w=.009*(1-t*t)+.0003
    for(const sign of [-1,1])point(x+c*r+s*w*sign,rise*t,z+s*r-c*w*sign,t*t,k===0?'#39553e':k===1?'#739341':top)
    const i=start+2*k
    if(k)indices.push(i-2,i-1,i,i-1,i+1,i)
   }
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setAttribute('flex',new T.Float32BufferAttribute(weights,1))
 geo.setIndex(indices)
 const clock={value:0}
 const tint={night:'#454c83',dusk:'#eead9b',golden:'#ffe4b6',day:'#ffffff'}
 const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,color:tint[mood]??'#ffffff'})
 mat.onBeforeCompile=shader=>{
  shader.uniforms.windTime=clock
  shader.vertexShader='attribute float flex; uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   vec3 transformed=position;
   float w=windTime+position.x*.81+position.z*.48;
   transformed.x+=flex*(.029*sin(w)+.009*sin(w*2.39));
   transformed.y-=flex*.009*abs(sin(w));`)
 }
 const field=new T.Mesh(geo,mat);field.userData.ndSkip=true;scene.add(field)
 return sec=>{clock.value=sec*1.65}
}

export function hillsideMill(scene,night){
 const mill=new T.Group(),wheel=new T.Group()
 const wood=new T.MeshStandardMaterial({color:'#75412d'}),canvas=new T.MeshStandardMaterial({color:'#ffe4ac',side:T.DoubleSide})
 const stone=new T.MeshStandardMaterial({color:'#edc89b'})
 const window=new T.MeshBasicMaterial({color:night?'#ffc46a':'#395262'})
 function part(parent,geo,mat,x,y,z){
  const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);parent.add(mesh);return mesh
 }
 const tower=part(mill,new T.CylinderGeometry(.74,1.14,3.5,18),stone,0,1.75,0)
 part(mill,new T.ConeGeometry(1.08,1,18),new T.MeshStandardMaterial({color:'#983e2c'}),0,4,0)
 for(const y of [.22,2.25,3.48])part(mill,new T.CylinderGeometry(1.2-y*.11,1.21-y*.11,.12,18),wood,0,y,0)
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4
  part(mill,new T.BoxGeometry(.24,.48,.075),window,Math.sin(a)*.99,1.52,Math.cos(a)*.99).rotation.y=a
 }
 part(mill,new T.BoxGeometry(.51,1.05,.14),wood,0,.525,1.11)
 wheel.position.set(0,3.07,1.16);mill.add(wheel)
 part(wheel,new T.SphereGeometry(.21,14,10),wood,0,0,0)
 for(let i=0;i<4;i++){
  const arm=new T.Group();arm.rotation.z=i*Math.PI/2;wheel.add(arm)
  part(arm,new T.BoxGeometry(.082,2.55,.09),wood,0,1.275,0)
  const cloth=part(arm,new T.PlaneGeometry(.45,1.85),canvas,.25,1.56,.01)
  cloth.rotation.y=-.17
  for(let n=0;n<5;n++)part(arm,new T.BoxGeometry(.55,.035,.038),wood,.24,.66+n*.45,.066)
 }
 // Scale the geometry rather than the blocker transform.
 const scale=.54
 mill.traverse(o=>{if(o.geometry)o.geometry.scale(scale,scale,scale);o.position.multiplyScalar(scale)})
 mill.position.set(4.65,2.43,-14.8);mill.rotation.y=-.4
 mill.traverse(o=>o.userData.ndSkip=true);scene.add(mill)
 return {tower,update(sec){wheel.rotation.z=.46-.32*sec-.044*Math.sin(.91*sec)}}
}
