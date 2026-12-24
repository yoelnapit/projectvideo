// Distance in metres along local +Z. Both feet use the same contact grid.
// In stance, root + foot offset is constant even under acceleration.
export function travelStep(distance,{run=false,step=run?.63:.39}={}){
 if(!Number.isFinite(distance)||!Number.isFinite(step)||step<=0||step>.74)throw RangeError('Invalid travel');
 const stance=run?.73:1.16,cycle=2*step,steps={};
 for(const s of [-1,1]){
  const u=((distance/step+(s<0?1:0)+stance/2)%2+2)%2;
  const t=Math.max(0,(u-stance)/(2-stance)), lift=Math.sin(Math.PI*t)**2;
  steps[s]={x:0,z:step*(stance/2-u)+cycle*t*t*(3-2*t),
   y:(run?.213:.078)*lift*(1+.34*Math.cos(Math.PI*t)),planted:u<=stance};
 }
 const phase=Math.PI*distance/step, bounce=Math.sin(phase)**2;
 return {steps,stride:-Math.sin(phase),weight:(run?.022:.03)*Math.cos(phase),
  dip:run?.093-.087*bounce:.016+.026*bounce};
}

// The cloth and its UVs stay on a single mesh from belt to hem.
// Fit each horizontal ring around both animated legs in the actor's frame.
export function dressSurface(T,base,material,legs){
 const N=48,H=20,g=new T.BufferGeometry(),index=[],uv=[],pos=new T.BufferAttribute(new Float32Array((N+1)*(H+1)*3),3);
 for(let i=0;i<=H;i++)for(let j=0;j<=N;j++){
  uv.push(j/N,1-i/H);
  if(i&&j){const d=i*(N+1)+j,b=d-N-1;index.push(b-1,d-1,b,b,d-1,d)}
 }
 g.setIndex(index);g.setAttribute('position',pos);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 const cloth=new T.Mesh(g,material.clone());cloth.name='fitted-dress';cloth.castShadow=cloth.receiveShadow=true;cloth.frustumCulled=false;base.add(cloth);
 const sample=new T.Vector3(),matrix=new T.Matrix4(),front=[],back=[],width=[];
 let top,length,x;
 function visit(fn){
  for(const item of legs){
   const parts=item.joints?[item.joints.thigh.mesh,item.joints.shin.mesh,item.joints.knee]:[item.pants];
   for(const o of parts){
    o.updateMatrix();matrix.copy(o.matrix);
    if(o.parent!==base){o.parent.updateMatrix();matrix.premultiply(o.parent.matrix)}
    const p=o.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
     sample.fromBufferAttribute(p,i).applyMatrix4(matrix);
     const r=(top-sample.y)*H/length;
     if(r>=0&&r<=H)fn(r,sample.x-x,sample.z);
    }
   }
  }
 }
 const factor=(dx,w)=>Math.pow(Math.max(.001,1-(dx/w)**4),.25);
 function fit(hip,seated){
  top=hip.position.y+.02;x=hip.position.x;
  length=Math.min(.53-.12*seated,Math.max(.22,top-.21));
  for(let i=0;i<=H;i++){
   const t=i/H;
   width[i]=(.222+.085*t**.75+.021*seated*t)*hip.scale.x;
   front[i]=(.171+.067*t)*hip.scale.z;back[i]=(.171+.059*t)*hip.scale.z;
  }
  visit((r,dx,z)=>{
   for(let i=Math.floor(r);i<=Math.ceil(r);i++){
    width[i]=Math.max(width[i],Math.abs(dx)+.034);
    const a=z>0?front:back;
    a[i]=Math.max(a[i],(Math.abs(z)+.024)/factor(dx,width[i]));
   }
  });
  for(let a of [width,front,back]){
   for(let i=H-1;i>0;i--)a[i]=Math.max(a[i],a[i+1]-(a===front?.048:.015));
   for(let i=1;i<=H;i++)a[i]=Math.max(a[i],a[i-1]-.012);
   for(let n=0;n<4;n++){
    let b=a.slice();
    for(let i=1;i<H;i++)a[i]=Math.max(a[i],.5*(b[i-1]+b[i+1]));
   }
  }
  for(let i=0;i<=H;i++)for(let j=0;j<=N;j++){
   let theta=(j/N-.5)*Math.PI*2,dx=Math.sin(theta),dz=Math.cos(theta);
   const norm=(dx**4+dz**4)**-.25;
   const bulge=1+(norm-1)*Math.min(1,i/3);
   pos.setXYZ(i*(N+1)+j,x+width[i]*dx*bulge,top-length*i/H,(dz>0?front:back)[i]*dz*bulge);
  }
  pos.needsUpdate=true;g.computeVertexNormals();
 }
 function hits(){
  let bad=false;
  visit((r,dx,z)=>{
   const i=Math.floor(r),j=Math.ceil(r),t=r-i,a=z>0?front:back;
   const w=width[i]*(1-t)+width[j]*t,d=a[i]*(1-t)+a[j]*t;
   const exponent=2+2*Math.min(1,r/3);
   if((Math.abs(dx)/w)**exponent+(Math.abs(z)/d)**exponent>=.992)bad=true;
  });
  return bad?['leg outside dress']:[];
 }
 return {cloth,fit,hits};
}

