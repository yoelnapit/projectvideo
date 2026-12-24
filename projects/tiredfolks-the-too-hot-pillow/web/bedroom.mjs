import * as T from './lib/three.module.js';
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const M=T.MathUtils;
export function bedroom(scene,rig,beam){
 const g=(p=scene,x=0,y=0,z=0)=>{const t=new T.Group(); p.add(t);t.position.set(x,y,z);return t;};
 let seed=21811;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const canvas=(w,h,fn)=>{const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;};
 function linen(c,thread,warm){
  return canvas(256,256,(x,w,h)=>{
   x.fillStyle=c;x.fillRect(0,0,w,h);
   for(let i=0;i<2750;i++){x.fillStyle=i%4?thread:warm;x.fillRect(rand()*w,rand()*h,1+rand()*5,rand()*1.4+.16);}
   for(let i=0;i<256;i+=4){x.lineWidth=.4;x.strokeStyle=thread;x.beginPath();x.moveTo(i,.5);x.bezierCurveTo(i-3,103,i+3,165,i,h);x.stroke();}
  });
 }
 function grain(){return canvas(448,192,(x,w,h)=>{
  x.fillStyle='#715046';x.fillRect(0,0,w,h);
  for(let y=0;y<h;y+=2){x.lineWidth=.45+rand()*.67;x.strokeStyle=y%4?'#211d278e':'#dd9c6f6b';x.beginPath();x.moveTo(0,y);x.bezierCurveTo(149,y-6*rand(),270,y+8*rand(),w,y);x.stroke();}
  for(let i=0;i<120;i++){x.strokeStyle='#9d654253';x.beginPath();x.ellipse(rand()*w,rand()*h,3+rand()*33,.24+rand()*1,.0,0,6.29);x.stroke();}
 });}
 const fabrics={linen:linen('#aeb1b6','#554a603c','#e8dcba63'),indigo:linen('#62788d','#1428425d','#e8d3aa4f'),
    pearl:linen('#c1bec0','#645d7251','#eee6dd67'),cream:linen('#e5d2b6','#5c4d5952','#fffbe387'),
    stripe:linen('#5c8488','#182e3763','#d1ced16b'),curtain:linen('#8e7e80','#3f253844','#dab9a86b')};
 const woodTex=grain(), lightM=(c,r=.83,opts={})=>new T.MeshStandardMaterial({color:c,roughness:r,...opts});
 const wood=lightM('#d4a791',.73,{map:woodTex}), deepWood=lightM('#986c63',.76,{map:woodTex});
 const seam=lightM('#b7a9a1',.88), floorMat=lightM('#8e8290',.87,{map:woodTex}),
  bedding=lightM('#e9e0d8',.93,{map:fabrics.linen}), quiltMat=lightM('#b1c9cf',.96,{map:fabrics.indigo,side:T.FrontSide}),
  quiltUnder=lightM('#8d9da3',.94,{map:fabrics.stripe,side:T.BackSide}), needle=lightM('#b5cad1',.9),
  pMatA=lightM('#eae6df',.92,{map:fabrics.pearl}), pMatB=lightM('#e9d9c1',.92,{map:fabrics.cream});
 function sun(mat,strength=1){
  const native=mat.onBeforeCompile, stamp=mat.customProgramCacheKey;
  mat.customProgramCacheKey=()=>stamp.call(mat)+'pillow-dawn-'+strength;
  mat.onBeforeCompile=function(sh,r){
   native.call(this,sh,r);
   Object.assign(sh.uniforms,{pvBeamAt:beam.at,pvBeamGain:beam.gain,pvBeamStrength:{value:strength}});
   sh.vertexShader='varying vec3 pvPillowWorld;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n pvPillowWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
   sh.fragmentShader='varying vec3 pvPillowWorld; uniform float pvBeamAt,pvBeamGain,pvBeamStrength;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
      float slice=pvPillowWorld.z + .29*pvPillowWorld.x - .17*pvPillowWorld.y;
      float edge=1.-smoothstep(.021,.060,abs(slice-pvBeamAt));
      float around=1.-smoothstep(.52,.90,abs(pvPillowWorld.x+.07));
      vec3 sl=normalize((viewMatrix*vec4(.43,.75,-.36,0.)).xyz);
      float angle=max(0.,dot(normal,sl));
      outgoingLight+=diffuseColor.rgb*vec3(1.58,.98,.42)*pvBeamGain*pvBeamStrength*edge*around*(.31+.69*angle);
      #include <opaque_fragment>`);
  };
  mat.needsUpdate=true;
 }
 sun(quiltMat,.81);sun(needle,.69);sun(pMatA,.91);sun(pMatB,.80);sun(seam,.74);
 const m=(geom,mat,pos,parent=scene,shadow=true)=>{const o=new T.Mesh(geom,mat);o.position.copy(pos);parent.add(o);o.castShadow=shadow;o.receiveShadow=true;return o;};
 function rounded(w,h,d,r){
  const geo=new T.BoxGeometry(w,h,d,6,6,6),p=geo.attributes.position,n=geo.attributes.normal;
  const e=[w/2-r,h/2-r,d/2-r];
  for(let i=0;i<p.count;i++){
   const a=v().fromBufferAttribute(p,i), b=v(...a.toArray().map((q,j)=>M.clamp(q,-e[j],e[j]))), f=a.sub(b).normalize();
   const q=b.addScaledVector(f,r);p.setXYZ(i,q.x,q.y,q.z);n.setXYZ(i,f.x,f.y,f.z);
  }return geo;
 }
 const box=(w,h,d,r,ma,x,y,z,p=scene,sh=true)=>m(r?rounded(w,h,d,r):new T.BoxGeometry(w,h,d),ma,v(x,y,z),p,sh);
 const torusPath=(curve,r,mat,p,shadow=false)=>m(new T.TubeGeometry(curve,Math.max(18,curve.points?.length*2||48),r,6,!!curve.closed),mat,v(),p,shadow);
 const line=(a,b,r,mat,p=scene)=>{const d=b.clone().sub(a),len=d.length();const stem=m(new T.CylinderGeometry(r,r,len,8),mat,a.clone().lerp(b,.5),p);stem.quaternion.setFromUnitVectors(v(0,1,0),d.normalize());return stem;};
 const ball=(x,y,z,s,mat,p=scene)=>{const o=m(new T.SphereGeometry(1,22,14),mat,v(x,y,z),p);o.scale.set(...s);return o;};
 const stat=[];
 const floor=box(8,.09,9,0,floorMat,0,-.05,0,scene,false);
 for(let k=-11;k<12;k++) box(.008,.003,7,0,deepWood,k*.24,-.004,0,scene,false);
 const innerX=1.095,hBy=1.455,hBz=-1.385;
 const wall=lightM('#736e84',.96), baseTrim=lightM('#91869a',.8);stat.push(box(8,2.6,.07,0,wall,0,1.3,hBz-.045,scene,false));
 box(.068,2.6,7,0,wall,innerX+.047,1.29,1.7,scene,false);
 box(4.7,.09,.023,0,baseTrim,-.5,.048,hBz+.005,scene,false);
 // Deep routed wood platform, low sill and small adjoining side shelf.
 const bed=box(1.37,.17,2.26,.035,deepWood,0,.335,-.078);stat.push(bed);
 for(const x of [-.584,.584])for(const z of [-1.002,.867])box(.12,.29,.125,.022,wood,x,.158,z);
 const mattress=box(1.29,.18,2.19,.055,bedding,0,.443,-.079);stat.push(mattress);
 const mattressY=.533;
 for(const z of [-1.16,1.0])box(1.18,.017,.016,.005,seam,0,.44,z);
 for(const x of [-.635,.635])box(.016,.017,2.04,.005,seam,x,.44,-.08);
 box(1.39,.80,.090,.055,deepWood,0,.640,-1.19);
 for(const x of [-.552,-.39,-.229,-.065,.098,.265,.432,.596])box(.132,.733,.023,.009,wood,x,.650,-1.141);
 box(1.43,.074,.125,.027,wood,0,1.064,-1.19);
 const side=g(scene,.842,0,-.92);
 box(.43,.355,.42,.027,deepWood,0,.28,0,side);box(.465,.045,.45,.012,wood,0,.472,0,side);
 box(.372,.114,.029,.008,wood,0,.349,.218,side);
 const darkMetal=lightM('#646372',.45,{metalness:.37}), dry=lightM('#b99882',.8), page=lightM('#cbb7a0',.91), muted=lightM('#866974',.78);
 box(.079,.006,.012,.002,darkMetal,0,.351,.241,side);
 box(.221,.029,.149,.009,muted,-.036,.513,.02,side).rotation.y=-.17;
 box(.192,.015,.134,.005,page,-.039,.533,.02,side).rotation.y=-.165;
 const lamp=g(side,.115,.49,-.104);
 m(new T.CylinderGeometry(.069,.075,.032,30),darkMetal,v(0,.018,0),lamp);
 line(v(0,.031,0),v(0,.237,0),.011,darkMetal,lamp);
 m(new T.CylinderGeometry(.064,.114,.140,40,true),lightM('#c0a786',.92,{map:fabrics.cream,side:T.DoubleSide}),v(0,.255,0),lamp);
 const cupM=lightM('#9d8273',.37),coffee=m(new T.CylinderGeometry(.041,.034,.091,29),cupM,v(-.119,.523,-.096),side);
 coffee.castShadow=true; m(new T.TorusGeometry(.018,.0045,8,26),cupM,v(-.079,.522,-.096),side);
 // Moon-blue silhouettes outside a window with a genuine frame, depth and curtain.
 const window=g(scene,.538,1.63,hBz+.06);
 const canvasSky=document.createElement('canvas');canvasSky.width=512;canvasSky.height=432;
 const skyTex=new T.CanvasTexture(canvasSky);skyTex.colorSpace=T.SRGBColorSpace;
 const skyMat=new T.MeshBasicMaterial({map:skyTex});const vista=m(new T.PlaneGeometry(1.91,1.19),skyMat,v(0,0,-.022),window,false);
 const frameMat=lightM('#968891',.82),cinner=lightM('#5b6176',.76),cu=lightM('#c4ab9e',.92,{map:fabrics.curtain,side:T.DoubleSide});
 const glassMat=new T.MeshStandardMaterial({color:'#dee7ff',roughness:.53,transparent:true,opacity:.07,depthWrite:false,side:T.FrontSide});
 const glass=m(new T.PlaneGeometry(1.82,1.11),glassMat,v(0,0,.012),window,false);
 for(const x of [-.97,0,.97]){box(x?.073:.033,1.278,.102,.012,frameMat,x,0,.027,window);box(.011,1.174,.029,.003,cinner,x+(x===0?-.023:x>0?-.032:.032),0,.068,window);}
 for(const y of [-.61,.61])box(2.02,.073,.116,.01,frameMat,0,y,.033,window);
 box(2.16,.054,.25,.014,wood,0,-.655,.084,window);
 line(v(-1.067,.712,.16),v(1.075,.712,.16),.013,darkMetal,window);
 const curtainGeo=new T.PlaneGeometry(1,1,21,25);
 for(const side of [-1,1]){
  const c=curtainGeo.clone(),p=c.attributes.position;for(let i=0;i<p.count;i++){
   const u=p.getX(i)+.5,t=.5-p.getY(i),a=side*(.94-.345*u+.116*Math.sin(t*Math.PI)*u);
   p.setXYZ(i,a,.704-1.38*t+.026*Math.sin(6*u+t)*t,.145+.032*Math.cos(27*u+.9*t)+.044*Math.sin(t*Math.PI)*u);
  }c.computeVertexNormals();m(c,cu,v(),window);
 }
 const buildings=Array.from({length:42},(_,i)=>({x:i*13.6-12,h:20+rand()*74+(i%7===2?38:0),w:9+rand()*21,level:i%3,lit:Array.from({length:13},()=>rand())}));
 const stars=Array.from({length:29},()=>[rand()*512,rand()*290,.32+rand()*1.1]);
 const sky=(dawn)=>{
  const c=canvasSky.getContext('2d');const grad=c.createLinearGradient(0,0,0,432);
  const tint=(a,b)=>'rgb('+a.map((n,i)=>Math.round(M.lerp(n,b[i],dawn))).join(',')+')';
  grad.addColorStop(0,tint([19,35,77],[110,137,176]));grad.addColorStop(.62,tint([45,63,105],[209,162,151]));grad.addColorStop(1,tint([80,91,125],[253,199,148]));
  c.fillStyle=grad;c.fillRect(0,0,512,432);
  c.fillStyle='rgba(203,222,248,'+(1-dawn)*.73+')';
  for(const [x,y,s] of stars){c.beginPath();c.arc(x,y,s,0,Math.PI*2);c.fill();}
  for(let i=0;i<5;i++){
   c.fillStyle='rgba(244,195,153,'+dawn*(.06+i*.014)+')';
   c.beginPath();c.ellipse(132+i*41,242+13*i,194-i*12,2.1+i*.9,-.06,0,Math.PI*2);c.fill();
  }
  c.globalAlpha=dawn;
  const glow=c.createRadialGradient(276,373,3,276,373,100);
  glow.addColorStop(0,'rgba(255,226,169,.95)');glow.addColorStop(1,'rgba(255,203,158,0)');
  c.fillStyle=glow;c.fillRect(176,273,200,159);c.fillStyle='#ffe0a7';c.beginPath();c.arc(276,376,22,0,6.29);c.fill();c.globalAlpha=1;
  for(let i=0;i<3;i++)for(const b of buildings.filter(q=>q.level===i)){
   const y=438-b.h*(i*.21+.57);
   c.fillStyle=tint([27+i*9,37+i*8,64+i*9],[100-i*21,86-i*10,113-i*8]);c.fillRect(b.x,y,b.w,448-y);
   for(let j=0;j<b.lit.length;j++)if(b.lit[j]>.56){
    c.fillStyle='rgba(245,188,129,'+(.4+.4*b.lit[j])*(1-dawn*.92)+')';
    c.fillRect(b.x+2+(j%3)*Math.min(6,b.w/4),y+9+Math.floor(j/3)*9,1.5,2.1);
   }
  }
  skyTex.needsUpdate=true;
 };
 sky(0);
 // A form with a soft seam line and separately built upper and underside volumes.
 const pivot=g(scene);const P=g(pivot);
 const PW=.352,PD=.286,PH=.117;const exponent=4.55;
 const edge=(a)=>{const c=Math.cos(a),s=Math.sin(a),r=(Math.abs(c)**exponent+Math.abs(s)**exponent)**(-1/exponent);return [PW*r*c,PD*r*s];};
 const rimPts=Array.from({length:90},(_,i)=>{const [x,z]=edge(i*Math.PI*2/90);return v(x,.0007*Math.sin(i*.83),z);});
 const pipe=torusPath(new T.CatmullRomCurve3(rimPts,true,'centripetal'),.0037,seam,P);
 const pillowSides=[];
 function padded(x,z,side,pressure){
  const k=(Math.abs(x/PW)**exponent+Math.abs(z/PD)**exponent)**(1/exponent),p=Math.max(0,1-k**3.3);
  const wrinkle=(.0042*Math.sin(17*x+4*z)+.0021*Math.sin(36*z-14*x))*Math.sin(Math.PI*Math.min(1,k));
  const flat=pressure.amount*Math.exp(-(((x-pressure.x)/.215)**2+((z-pressure.z)/.179)**2))*p;
  return side*(PH*p**.57+wrinkle-flat);
 }
 let compression={amount:0,x:0,z:0,side:1};
 for(const side of [-1,1]){
  const pos=[],uv=[],idx=[];const n=70,rad=16;
  pos.push(0,side*PH,0);uv.push(.5,.5);
  for(let j=1;j<=rad;j++)for(let i=0;i<n;i++){
   const [X,Z]=edge(i*Math.PI*2/n),x=X*j/rad,z=Z*j/rad;
   pos.push(x,padded(x,z,side,compression),z);uv.push(.5+x/(2*PW),.5+z/(2*PD));
  }
  const tri=(a,b,c)=>{if(side>0)idx.push(a,c,b);else idx.push(a,b,c);};
  for(let i=0;i<n;i++)tri(0,1+i,1+(i+1)%n);
  for(let j=1;j<rad;j++)for(let i=0;i<n;i++){
   const a=(j-1)*n+i+1,b=(j-1)*n+(i+1)%n+1,c=j*n+i+1,d=j*n+(i+1)%n+1;
   tri(a,c,b);tri(b,c,d);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
  const ob=m(geo,side>0?pMatA:pMatB,v(),P);ob.frustumCulled=false;pillowSides.push({geo,side});
 }
 function compress(at,worldSide,amount){
  const p=P.worldToLocal(at.clone());compression={amount,x:p.x,z:p.z,side:worldSide};
  for(const {geo,side} of pillowSides) {
   const q=geo.attributes.position;
   for(let i=0;i<q.count;i++)q.setY(i,padded(q.getX(i),q.getZ(i),side,side===worldSide?compression:{...compression,amount:0}));
   q.needsUpdate=true;geo.computeVertexNormals();
  }
 }
 // The cover is worked as a vertical fold following the continuous top hem.
 const qGeo=new T.PlaneGeometry(1,1,54,65),qPos=qGeo.attributes.position;const qUV=qGeo.attributes.uv;
 const quilt=m(qGeo,quiltMat,v(),scene); quilt.frustumCulled=false;
 const reverse=m(qGeo,quiltUnder,v(),scene);reverse.frustumCulled=false;
 const edgePts=Array.from({length:51},(_,i)=>v((i/50-.5)*1.428,.69,.014));let border=torusPath(new T.CatmullRomCurve3(edgePts),.008,needle,scene);
 border.frustumCulled=false;
 const ribbon=new T.Mesh(new T.PlaneGeometry(1,1,54,2),needle);scene.add(ribbon);ribbon.frustumCulled=false;ribbon.castShadow=true;ribbon.receiveShadow=true;
 const row=new T.PlaneGeometry(1,1,54,5), details=[];
 for(let k=1;k<5;k++){const mesh=m(row.clone(),needle,v(),scene,false);mesh.frustumCulled=false;details.push(mesh);}
 const hem=(u,lift,endZ,yC,shift)=>{const x=(u-.5)*1.41;
  const reach=Math.max(0,1-(Math.abs(x-shift)/.70)**3);
  let z=endZ+.099*(Math.abs(u-.5)*2)**2-.015*Math.sin(u*9);
  let y=yC+.067*Math.cos((u-.5)*Math.PI)-.15*(Math.abs(u-.5)*2)**4+.017*Math.sin(u*15+3*lift);
  y+=.047*lift*reach;
  return v(x+.020*lift*Math.sin(u*Math.PI*2),y,z);
 };
 function cover(lift,endZ,yC,shift,f,bodyUpper){
  const limit=(p)=>{const y=bodyUpper(p.z,p.x);return Math.max(p.y,(y-.015)+.046*lift);};
  const hemAt=(u)=>{
   const p=hem(u,lift,endZ,yC,shift);
   p.y+=.118*M.smootherstep(f,580,590)*(1-M.smootherstep(f,596,605))*Math.exp(-(((p.x+.355)/.136)**2));
   p.y=M.lerp(p.y,limit(p),M.smootherstep(lift,.011,.207));
   return p;
  };
  function sheet(u,t){
   const e=hemAt(u);const x=e.x,z=M.lerp(e.z,1.075,t),w=(u-.5)*2;
   const thorax=.074*Math.exp(-(((x-shift)/.325)**4))*Math.exp(-(((z-.16)/.65)**2));
   const knee=.063*Math.exp(-(((x-.14)/.30)**2+((z-.58)/.24)**2));
   const behind=Math.max(0,bodyUpper(z,x)+.044-(.677+thorax+knee))*lift;
   const wrinkles=Math.sin(17.0*x+8.1*t+1.5*lift)*(.018+.014*Math.abs(w))+.011*Math.sin(32*x-17*t)*Math.sin(Math.PI*t);
   const foot=.158*M.smoothstep(z,.78,1.075),drop=.14*M.smoothstep(Math.abs(x),.49,.702);
   const base=.677+thorax+knee+behind+wrinkles-foot-drop+.0031*Math.sin(f*.047)*Math.exp(-(((z-.14)/.38)**2));
   const weight=1-M.smootherstep(t,0,.27+.23*lift);
   const p=v(x*(1+.071*Math.sin(Math.PI*t)),M.lerp(base,e.y,weight),z);
   p.y=M.lerp(p.y,limit(p),M.smootherstep(lift,.011,.207));
   return p;
  }
  for(let i=0;i<qPos.count;i++){
   const q=sheet(qUV.getX(i),1-qUV.getY(i));qPos.setXYZ(i,q.x,q.y,q.z);
  }qPos.needsUpdate=true;qGeo.computeVertexNormals();
  // Lift the bound edge 1mm, not a hovering line; narrow woven hems.
  const ui=ribbon.geometry.attributes.uv;const rp=ribbon.geometry.attributes.position;
  for(let i=0;i<rp.count;i++){const t=(1-ui.getY(i))*.025,x=sheet(ui.getX(i),t);rp.setXYZ(i,x.x,x.y+.0015,x.z);}
  rp.needsUpdate=true;ribbon.geometry.computeVertexNormals();
  for(let k=0;k<details.length;k++){const ge=details[k].geometry,p=ge.attributes.position,uv=ge.attributes.uv;
   for(let i=0;i<p.count;i++){const t=.176*(k+1)+(1-uv.getY(i))*.0028;const e=sheet(uv.getX(i),t);p.setXYZ(i,e.x,e.y+.0027,e.z);}
   p.needsUpdate=true;ge.computeVertexNormals();
  }
  // Use a deforming hem ribbon, not a second heavy Tube per frame.
  border.visible=false;
  return {hem:hemAt,sheet};
 }
 return {g,box,ball,m,line,v,stat,floor,mattress,mattressY,side,window,vista,sky,sun,pivot,P,PW,PD,PH,padded,compress,cover,pipe};
}



