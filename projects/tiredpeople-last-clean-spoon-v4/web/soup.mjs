
export function bowlAndSoup(T,H){
 const {v,mat,group,mesh,sp,textu,rnd,S}=H,body=group(0,0,0);
 const prof=[[.0,.002],[.033,.002],[.048,.004],[.059,.008],[.059,.013],[.068,.017],[.081,.025],[.095,.039],[.108,.057],[.118,.076],[.120,.082],[.119,.086],[.116,.087],[.112,.084],[.111,.078],[.106,.066],[.099,.051],[.084,.035],[.061,.020],[.047,.017],[.0,.016]];
 const cs=['#675e5a','#675e56','#68776d','#647b6c','#43857c','#3f877b','#44887c','#5b9c90','#5d9d94','#74a79e','#78ab9f','#a4bda9','#e8cfaa','#eedbb8','#f3ddb3','#f7e9c6','#f8e0b1','#eed6a4','#e9c993','#f2d5a2','#f5dca8'].map(c=>new T.Color(c));
 const ringCount=64;
 const bowlG=new T.LatheGeometry(prof.map(p=>new T.Vector2(...p)),ringCount);
 const colors=[]; const pos=bowlG.attributes.position;
 for(let j=0;j<pos.count;j++){
   const ci=j%prof.length;const r=Math.sin(Math.floor(j/prof.length)*.585+ci*.372);
   const c=cs[ci].clone().multiplyScalar(.977+.044*r+.012*Math.sin(ci*1.51+Math.floor(j/prof.length)*2.27));
   colors.push(c.r,c.g,c.b);
 }
 bowlG.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const glaze=textu(256,128,(d,w,h)=>{
   d.fillStyle='#fcf7e9';d.fillRect(0,0,w,h);
   for(let i=0;i<2500;i++){d.fillStyle=i%2?'rgba(54,41,32,.095)':'rgba(162,124,95,.048)';d.fillRect(rnd()*w,rnd()*h,.65+rnd()*.55,.4+rnd()*.6);}
   for(let i=0;i<20;i++){const y=rnd()*h;d.fillStyle='rgba(178,157,133,.075)';d.fillRect(0,y,w,.55);}
 });
 const ceramic=mat('#ffffff',.36,{map:glaze,vertexColors:true,side:T.DoubleSide});
 mesh(bowlG,ceramic,0,0,0,body);
 // Liquid surface is authored as a world-level volume sliced by the actual bowl profile.
 const soupG=new T.BufferGeometry();
 const ar=new Float32Array((ringCount+1)*3),uv=new Float32Array((ringCount+1)*2),inds=[];
 for(let i=0;i<ringCount;i++) inds.push(0,i+1,(i+1)%ringCount+1);
 soupG.setAttribute('position',new T.BufferAttribute(ar,3));soupG.setAttribute('uv',new T.BufferAttribute(uv,2));soupG.setIndex(inds);
 const broth=textu(512,512,(d,w,h)=>{
   const g=d.createRadialGradient(w*.42,h*.43,w*.06,w*.52,h*.49,w*.59);
   for(const [at,c] of [[0,'#e5a04f'],[.22,'#c47b39'],[.46,'#d98c42'],[.68,'#b9672b'],[1,'#9c4726']])g.addColorStop(at,c);
   d.fillStyle=g;d.fillRect(0,0,w,h);
   for(let j=0;j<195;j++){const x=rnd()*w,y=rnd()*h,r=.8+rnd()*7;
    const g=d.createRadialGradient(x,y,.05,x,y,r);g.addColorStop(0,j%2?'rgba(255,221,121,.38)':'rgba(128,53,27,.32)');g.addColorStop(1,'rgba(192,97,32,0)');
    d.fillStyle=g;d.fillRect(x-r,y-r,r*2,r*2);
   }
   for(let j=0;j<20;j++){const x=rnd()*w,y=rnd()*h;d.strokeStyle='rgba(255,226,153,.26)';d.lineWidth=1.8+rnd()*3.3;d.beginPath();d.ellipse(x,y,2+rnd()*14,2+rnd()*6,rnd()*Math.PI,rnd()*6.2,Math.PI*2);d.stroke();}
 });
 const sw=mesh(soupG,mat('#edd0ab',.385,{map:broth,metalness:.06,side:T.DoubleSide}),0,0,0,S,false);
 sw.frustumCulled=false;
 const topping=[];
 const mats=['#eb9a43','#faf0ad','#587b4b','#79a65a','#e0c48c'].map((x,i)=>mat(x,i===0?.48:.61));
 for(let i=0;i<31;i++){
   const u=i*2.39996,r=.081*Math.sqrt((i+.20)/31),z0=v(r*Math.cos(u),0,r*Math.sin(u));
   const o=i%3===0?mesh(new T.BoxGeometry(.009+rnd()*.005,.003,.007+rnd()*.005),mats[i%5],0,0,0,S,false):sp(.0038+rnd()*.0034,mats[i%5],0,0,0);
   if(i%3!==0)o.scale.set(.92,.31,.57+rnd()*.51);
   o.castShadow=false;o.rotation.y=rnd()*Math.PI; topping.push({o,z0,i});
 }
 const inner=prof.slice(12).reverse();
 function innerRadius(y){
  for(let i=1;i<inner.length;i++){
    const [a,x]=inner[i-1],[b,z]=inner[i];
    if(y<=z && z>x)return T.MathUtils.lerp(a,b,Math.max(0,Math.min(1,(y-x)/(z-x))));
  }return y>.085?.112:0;
 }
 const inv=new T.Quaternion();
 function boundary(p,angle,Y){
   const g0=Y-p.y,d=v(Math.cos(angle),0,Math.sin(angle));
   let lo=0,hi=.12;
   for(let j=0;j<10;j++){
      const test=(lo+hi)/2, lp=v(test*d.x,g0,test*d.z).applyQuaternion(inv);
      if(lp.y>=.017&&lp.y<=.086&&Math.hypot(lp.x,lp.z)<innerRadius(lp.y)-.0009)lo=test;else hi=test;
   }return lo;
 }
 function level(frame,tilt,amount){
 const p=body.position;
 inv.copy(body.quaternion).invert();
 // Height falls with tilt and drops imperceptibly during the sip, remaining below the low rim.
 const level=.056-.007*Math.abs(tilt)-.010*amount-.005*Math.max(0,Math.abs(tilt)-.19);
 const Y=p.y+level;
 sw.position.set(p.x,Y,p.z);
 ar[0]=ar[1]=ar[2]=0;uv[0]=uv[1]=.5;
 for(let i=0;i<ringCount;i++){
  const a=i/ringCount*2*Math.PI,r=boundary(p,a,Y),x=r*Math.cos(a),z=r*Math.sin(a),j=i+1;
  ar[j*3]=x;ar[j*3+1]=.00029*Math.sin(x*139+frame*.077)*Math.sin(z*80+frame*.063);ar[j*3+2]=z;
  uv[j*2]=.5+x*4.88;uv[j*2+1]=.5+z*4.88;
 }
 soupG.attributes.position.needsUpdate=true;soupG.attributes.uv.needsUpdate=true;soupG.computeVertexNormals();
 for(const {o,z0,i} of topping){
   const x=z0.x*(.99-.10*amount)+.0017*Math.sin(i+frame*.045);
   const z=z0.z*(.99-.10*amount)-tilt*.025+.0015*Math.sin(i*1.35-frame*.049);
   const a=Math.atan2(z,x),r=boundary(p,a,Y),dist=Math.hypot(x,z),comp=Math.max(0,Math.min(1,(r-.006)/dist));
   o.visible=r>.017 && dist<r+.026;
   o.position.set(p.x+x*comp,Y+.0014,p.z+z*comp);
 }
 return Y;
 }
 return {body,level,ceramic,innerRadius,bowlG};
}
