
import * as T from './lib/three.module.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
function tools(sc,seed=29961){
 let s=seed;const rnd=()=>((s=Math.imul(s,1664525)+1013904223)|0)>>>0;const R=()=>rnd()/4294967296;
 function tx(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const x=new T.CanvasTexture(c);x.colorSpace=T.SRGBColorSpace;x.anisotropy=4;return x;}
 const mat=(c,r=.75,p={})=>new T.MeshStandardMaterial({color:c,roughness:r,...p});
 const raw=(c)=>new T.MeshBasicMaterial({color:c,toneMapped:false});
 const group=(x=0,y=0,z=0,p=sc)=>{const o=new T.Group();o.position.set(x,y,z);p.add(o);return o;};
 const mesh=(g,m,x=0,y=0,z=0,p=sc)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;p.add(o);return o;};
 const box=(w,h,d,m,x,y,z,p)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p);
 const cyl=(u,l,h,m,x,y,z,p,n=24)=>mesh(new T.CylinderGeometry(u,l,h,n),m,x,y,z,p);
 const bead=(a,b,c,m,x,y,z,p)=>{const q=mesh(new T.SphereGeometry(1,18,12),m,x,y,z,p);q.scale.set(a,b,c);return q;};
 const tor=(r,w,m,x,y,z,p)=>mesh(new T.TorusGeometry(r,w,8,42),m,x,y,z,p);
 function bar(a,b,r,m,p){const d=b.clone().sub(a),q=cyl(r,r,d.length(),m,...a.clone().lerp(b,.5).toArray(),p,10);q.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return q;}
 function curve(points,r,m,p,n=22){return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),n,r,6,false),m,0,0,0,p);}
 function round(w,h,d,r,m,x,y,z,p){const w2=w/2,h2=h/2,k=new T.Shape(),b=Math.min(d*.24,r*.32);
  k.moveTo(-w2+r,-h2);k.lineTo(w2-r,-h2);k.quadraticCurveTo(w2,-h2,w2,-h2+r);k.lineTo(w2,h2-r);k.quadraticCurveTo(w2,h2,w2-r,h2);k.lineTo(-w2+r,h2);k.quadraticCurveTo(-w2,h2,-w2,h2-r);k.lineTo(-w2,-h2+r);k.quadraticCurveTo(-w2,-h2,-w2+r,-h2);
  const g=new T.ExtrudeGeometry(k,{depth:d-2*b,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:3,curveSegments:8,steps:1});
  g.translate(0,0,-d/2+b);return mesh(g,m,x,y,z,p);
 }
 function flat(w,d,m,x,y,z,p){const v=mesh(new T.PlaneGeometry(w,d),m,x,y,z,p);v.rotation.x=-Math.PI/2;return v;}
 function paint(base='#817565',marks=4500,grain=false){
  const u=tx(480,512,(c,w,h)=>{c.fillStyle=base;c.fillRect(0,0,w,h);
   for(let i=0;i<marks;i++){c.fillStyle=i%3?'rgba(220,198,160,.035)':'rgba(27,22,40,.045)';c.fillRect(R()*w,R()*h,.45+R()*(grain?29:6),.4+R()*(grain?1.1:4));}
   if(grain)for(let i=0;i<76;i++){let y=R()*h;c.strokeStyle=i%3?'rgba(54,35,32,.09)':'rgba(223,198,155,.085)';c.lineWidth=.6+R()*.9;c.beginPath();c.moveTo(0,y);for(let x=0;x<w+25;x+=24)c.lineTo(x,y+3*Math.sin(x*.023+i)+R()*1.65);c.stroke();}
  });u.wrapS=u.wrapT=T.RepeatWrapping;return u;
 }
 const solids=[],fixed=[];
 function solid(name,node,min,max,stationary=true){solids.push({name,node,min,max});if(stationary){if(node.isMesh){node.userData.staticBounce=true;fixed.push(node);}else node.traverse(o=>{if(o.isMesh){o.userData.staticBounce=true;fixed.push(o)}});}return node;}
 function window(x,y,z,w,h,warm){
  const picture=tx(620,610,(c,W,H)=>{const gr=c.createLinearGradient(0,0,0,H);gr.addColorStop(0,warm?'#263054':'#141c33');gr.addColorStop(.75,warm?'#3d495f':'#3b4f74');gr.addColorStop(1,'#545878');c.fillStyle=gr;c.fillRect(0,0,W,H);
   const halo=c.createRadialGradient(385,165,1,385,165,warm?136:180);halo.addColorStop(0,'rgba(203,222,255,.32)');halo.addColorStop(1,'rgba(187,202,254,0)');c.fillStyle=halo;c.fillRect(0,0,W,H);
   c.fillStyle='#d6e0ea';c.beginPath();c.arc(385,165,warm?27:38,0,7);c.fill();
   for(let j=0;j<55;j++){c.fillStyle='rgba(221,227,239,'+(.17+R()*.48)+')';c.fillRect(R()*W,R()*H*.74,1+R(),1+R());}
   for(let z=0;z<3;z++)for(let i=0;i<W;i+=16+z*9){const b=H*.72+z*52+R()*46,top=b-(12+R()*51+z*21),r=12+R()*(21+4*z);c.fillStyle=(warm?['#324258','#293649','#27343a']:['#445373','#26364b','#252932'])[z];c.beginPath();c.moveTo(i-r,b);c.lineTo(i,top);c.lineTo(i+r,b);c.lineTo(i+r,H);c.lineTo(i-r,H);c.fill();}
   if(!warm){for(let i=0;i<36;i++){const x=R()*W,y=H*.79+R()*H*.18;c.fillStyle=i%2?'#88785d':'#69768c';c.fillRect(x,y,4+R()*6,1.4+R()*4);}}
  });
  const o=mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:picture,toneMapped:false}),x,y,z);o.castShadow=false;
  const s=mat(warm?'#805f46':'#4f616c'),s2=mat(warm?'#a1704a':'#7b929c');
  for(const k of [-1,1]){box(.057,h+.10,.056,s,x+k*(w/2+.018),y,z+.034);box(w+.136,.055,.064,s,x,y+k*(h/2+.010),z+.040);}
  box(.034,h,.047,s2,x,y,z+.035);box(w,.031,.044,s2,x,y-.073,z+.037);
  box(w+.22,.048,.177,s,x,y-h/2-.04,z+.091);
  return o;
 }
 function chair(x,z,kind,seat=.400){
  const c=group(x,0,z),wide=kind==='home'?.40:.383,rear=wide*.455;
  const wood=mat(kind==='home'?'#9a6a48':'#6e7773',.74,{map:paint(kind==='home'?'#bda07d':'#b0b6ad',1800,true)});
  const pad=mat(kind==='home'?'#9d825a':'#657a79',.90,{map:paint('#c0afa5',2600)});
  const val=.224;
  for(const a of [-1,1])for(const b of [-1,1])bar(V(a*(rear+.016),.009,b*.177),V(a*rear,seat-.015,b*.158),.018,wood,c);
  for(const a of [-1,1]){bar(V(a*rear,seat-.013,.159),V(a*(rear*.99),seat+(kind==='home'?.419:.29),.203),.023,wood,c);bar(V(a*rear,seat-.09,-.158),V(a*rear,seat-.09,.158),.013,wood,c);}
  round(wide+.025,.028,.385,.021,wood,0,seat-.022,0,c);
  round(wide-.013,.027,.344,.025,pad,0,seat-.001,-.013,c);
  round(wide-.016,.053,.039,.019,wood,0,seat+(kind==='home'?.407:.285),.201,c);
  for(const a of [-2,-1,0,1,2])box(.021,kind==='home'?.291:.184,.024,wood,a*.065,seat+(kind==='home'?.232:.175),.190,c);
  return {g:c,seat,grip:V(-wide*.455,seat+(kind==='home'?.407:.285),.201),r:wide*.5};
 }
 function phone(x,y,z,yaw,tag){
  const g=group(x,y,z),caseM=mat('#202837',.44),metal=mat('#4f5c68',.38,{metalness:.46});g.rotation.y=yaw;
  round(.142,.255,.019,.019,caseM,0,0,0,g);round(.139,.250,.019,.017,metal,0,0,-.004,g);
  const displayMat=new T.MeshBasicMaterial({color:'#ffffff',toneMapped:false,side:T.FrontSide});
  const display=round(.129,.230,.003,.013,displayMat,0,0,.0114,g);display.castShadow=false;display.receiveShadow=false;
  // Explicit UVs on the front surface for a real render target texture (not world-sized extrusion UVs).
  const p=display.geometry.getAttribute('position'),uv=display.geometry.getAttribute('uv');for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/.135+.5,p.getY(i)/.236+.5);uv.needsUpdate=true;
  const sensor=bead(.0052,.0052,.001,raw('#121720'),0,.104,.0144,g);sensor.castShadow=false;
  const led=bead(.0024,.0024,.001,raw('#7dbba3'),-.025,.103,.0144,g);led.castShadow=false;
  const support=group(x,y-.138,z);support.rotation.y=yaw;
  const wood=mat(tag==='home'?'#7d563d':'#3e4b62',.78);
  round(.176,.022,.108,.012,wood,0,0,-.004,support);
  box(.145,.026,.009,wood,0,.019,.006,support);
  bar(V(-.048,.004,-.041),V(-.048,.078,-.010),.007,wood,support);bar(V(.048,.004,-.041),V(.048,.078,-.01),.007,wood,support);
  const touch=V(-.059,-.029,.013),lens=V(0,.104,.018);
  function screen(texture,tint='#ffffff'){displayMat.map=texture;displayMat.color.set(tint);displayMat.needsUpdate=true;}
  return {g,display,led,support,touch,lens,screen};
 }
 function linens(){
  const u=tx(448,512,(c,w,h)=>{c.fillStyle='#a79077';c.fillRect(0,0,w,h);for(let a=0;a<7500;a++){c.fillStyle=a%4?'rgba(225,212,181,.09)':'rgba(48,38,43,.065)';c.fillRect(R()*w,R()*h,.6+R()*4,1);}
   for(let x=25;x<w-5;x+=39)for(let y=20;y<h;y+=58){c.strokeStyle=x%2?'#7c6056':'#af8772';c.lineWidth=1.3;c.beginPath();c.moveTo(x-8,y);c.lineTo(x,y-15);c.lineTo(x+8,y);c.lineTo(x,y+15);c.closePath();c.stroke();}
   c.strokeStyle='#855346';c.lineWidth=4;for(const j of [18,26,w-18,w-26]){c.beginPath();c.moveTo(j,0);c.lineTo(j,h);c.stroke();}
  });return mat('#e8cfb2',.93,{map:u});
 }
 function plates(x,y,z,r,empty,col='#e7dbc9'){
  const c=group(x,y,z);const ceramic=mat(col,.30),red=mat('#9a6754',.47);
  cyl(r,r*.87,.022,ceramic,0,.010,0,c,32);const edge=tor(r*.92,.010,ceramic,0,.022,0,c);edge.rotation.x=Math.PI/2;
  const ring=tor(r*.82,.0018,red,0,.023,0,c);ring.rotation.x=Math.PI/2;
  if(empty){
   const inner=mesh(new T.CircleGeometry(r*.895,48),mat('#f3dfb4',.49,{emissive:'#bb9b64',emissiveIntensity:.12}),0,.026,0,c);
   inner.rotation.x=-Math.PI/2;inner.castShadow=false;
  }
  if(!empty){const rice=mat('#e9cf9a'),green=mat('#5c754b'),food=mat('#ac633d',.48);for(let j=0;j<11;j++){const a=j*2.39997,k=.010+(.008+j*.0032);bead(.025,.011+.012*R(),.016,rice,Math.cos(a)*k,.028,Math.sin(a)*k,c);}    
   for(let j=0;j<6;j++){const a=j*2.39997;bead(.016,.01,.014,green,.051+Math.cos(a)*.027,.026,.038+Math.sin(a)*.022,c);}
   for(let j=0;j<4;j++){const a=j*2.39997;bead(.022,.013,.014,food,-.048+Math.cos(a)*.021,.032,.011+Math.sin(a)*.030,c);}
  }return c;
 }
 function glass(x,y,z,p=sc){
  const g=group(x,y,z,p),clear=mat('#c7e1dd',.23,{transparent:true,opacity:.42,side:T.DoubleSide,depthWrite:false,metalness:.10}),tea=mat('#c48e50',.25,{transparent:true,opacity:.84});
  cyl(.028,.023,.088,clear,0,.048,0,g);cyl(.023,.020,.010,clear,0,.005,0,g);cyl(.025,.022,.069,tea,0,.038,0,g);
  const t=tor(.028,.0019,clear,0,.092,0,g);t.rotation.x=Math.PI/2;
  return {g,marker:V(-.026,.053,0),radius:.028};
 }
 return {V,R,rnd,tx,mat,raw,mesh,group,box,cyl,bar,bead,tor,curve,round,flat,paint,window,chair,phone,linens,plates,glass,solid,fixed,solids};
}
function christmasTree(S,x,z){
 const {group,cyl,mesh,mat,bead,bar,box,round,R}=S,p=group(x,0,z),bark=mat('#715646'),stem=cyl(.046,.061,1.42,bark,0,.805,0,p);cyl(.184,.165,.15,mat('#85614e'),0,.074,0,p);
 const qs=[];
 for(let tier=0;tier<12;tier++){const a=tier/11,y=.25+tier*.128,r=.413*(1-a)**.83+.045,n=15-Math.floor(a*6);
   const green=mat(['#325850','#265344','#456a49','#375c47'][tier%4],.92);
   for(let j=0;j<n;j++){const th=j/n*Math.PI*2+tier*.62;const len=r*(.83+R()*.23),a=V(0,y+.16,0),b=V(len*Math.cos(th),y-.065,len*Math.sin(th));const d=b.clone().sub(a);
    const q=mesh(new T.ConeGeometry(.075*(1-tier*.037),d.length(),7,2),green,...a.clone().lerp(b,.50).toArray(),p);
    q.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());q.rotateZ(.035*Math.sin(th*7));
    if(j%2===0&&tier<9){const e=[['#dba560',1.6],['#e5b979',1.7],['#b55246',.6],['#b3b98b',.91]][(j+tier)%4]; const hue=e[0];
     bead(.025,.028,.025,mat(hue,.25,{metalness:.39}),b.x*.93,b.y-.009,b.z*.93,p);
     const v=bead(.013,.013,.013,mat(hue,.44,{emissive:hue,emissiveIntensity:e[1]}),b.x*1.05,b.y+.056,b.z*1.05,p);
     v.castShadow=false;qs.push([v,e[1],j+tier*.35]);
    }
   }
 }
 const star=new T.Shape();for(let n=0;n<10;n++){const a=Math.PI/2+Math.PI*n/5,r=n%2?.062:.137;const x=r*Math.cos(a),y=r*Math.sin(a);n?star.lineTo(x,y):star.moveTo(x,y);}star.closePath();
 mesh(new T.ExtrudeGeometry(star,{depth:.016,bevelEnabled:true,bevelSize:.004,bevelThickness:.004,bevelSegments:2}),mat('#edbb68',.26,{emissive:'#d59a54',emissiveIntensity:.32,metalness:.28}),0,1.80,.026,p);
 for(const a of [[.283,.153,-.006,.24,.24,'#8e5540'],[-.27,.118,.135,.225,.164,'#b5805d'],[-.10,.093,.28,.26,.121,'#687d68']]){const [x,y,z,w,h,c]=a;const q=group(x,y,z,p);q.rotation.y=.37*x;round(w,h,.173,.013,mat(c),0,0,0,q);box(w+.003,.009,.020,mat('#d6b27b'),0,h/2+.006,0,q);box(.015,h+.013,.177,mat('#d6b27b'),0,0,0,q);}
 return {p,pulse:f=>{for(const [v,a,j] of qs)v.material.emissiveIntensity=a*(.89+.15*Math.sin(.077*f+j*2.1));}};
}
export function buildHome(sc){
 const k=tools(sc,83917),{tx,mat,group,round,box,bar,bead,tor,curve,cyl,flat,paint,window,chair,phone,solid,linens,plates,glass,raw}=k;
 const plaster=mat('#9f806d',.91,{map:paint('#c7ad91')}),wood=mat('#92745a',.72,{map:paint('#ae987c',2900,true)});
 box(7,3.05,.10,plaster,0,1.51,-1.91);box(.11,3.05,5.0,plaster,-2.43,1.51,.48);box(.11,3.05,5.0,plaster,2.48,1.51,.48);
 box(6.1,.099,.074,wood,0,.055,-1.845);box(5.9,.032,.053,wood,0,.84,-1.84);
 const floorTexture=tx(512,512,(c,w,h)=>{c.fillStyle='#876452';c.fillRect(0,0,w,h);
  for(let j=0;j<6;j++)for(let i=0;i<6;i++){const x=i*w/6,y=j*h/6,g=16+((i*9+j*12)%15);c.fillStyle='hsl('+g+',26%,'+(42+((i*j+3)%7))+'%)';c.fillRect(x+2,y+2,w/6-4,h/6-4);
   for(let o=0;o<22;o++){c.fillStyle=o%3?'#ad8d6720':'#65482e28';c.fillRect(x+3+k.R()*67,y+3+k.R()*67,4+k.R()*8,3+k.R()*3);}
  }
 });floorTexture.wrapS=floorTexture.wrapT=T.RepeatWrapping;floorTexture.repeat.set(2,2);
 const floor=flat(5.1,5.55,mat('#c5a287',.89,{map:floorTexture}),0,.001,.48);floor.userData.staticBounce=true;
 window(.03,1.76,-1.836,1.56,1.23,true);
 const drap=mat('#887368',.93,{map:paint('#c0aa98')});for(const m of [-1,1])for(let i=0;i<5;i++)bead(.064,.673,.058,drap,.03+m*.886+(i-2)*.039,1.73,-1.748);
 const hanging=group(.065,2.31,-.13),brass=mat('#a88850',.36,{metalness:.21});bar(V(0,0,0),V(0,.61,0),.012,brass,hanging);
 const shade=cyl(.141,.259,.138,mat('#b88c58',.65,{emissive:'#d4a05d',emissiveIntensity:.37}),0,-.046,0,hanging,40);
 const glow=raw('#ffe7ac');bead(.097,.019,.097,glow,0,-.087,0,hanging).castShadow=false;
 const tr=christmasTree(k,1.01,-.98);
 const table=group(0,0,-.14),topY=.735;
 round(1.61,.063,1.006,.084,wood,0,.704,0,table);
 for(const x of [-.706,.706])for(const z of [-.409,.409])bar(V(x,.010,z),V(x*.97,.676,z*.98),.028,wood,table);
 const runner=linens();flat(.32,.971,runner,-.027,.738,.007,table);
 round(.316,.105,.009,.057,runner,-.026,.686,.504,table);
 solid('tabletop',table,[-.80,.666,-.50],[.80,.735,.50]);
 const empty=plates(.007,.740,.146,.136,true);
 const napkin=round(.097,.008,.065,.019,mat('#b58569',.87),.261,.744,.167);napkin.rotation.y=.21;
 const side=plates(-.507,.738,.083,.117,false);
 const rear=plates(-.310,.738,-.479,.122,false);
 const tray=plates(.099,.738,-.426,.161,false,'#d8ceaa');
 // Long decorative bowl with three wax lights held away from faces and the empty plate.
 for(const [x,z] of [[.134,-.232],[.222,-.251],[.183,-.333]]){cyl(.017,.017,.054,mat('#d7a66c'),x,.767,z);bead(.009,.019,.008,raw('#f8d996'),x,.805,z).castShadow=false;}
 const glassA=glass(-.260,.736,-.462),glassB=glass(-.478,.736,.26);
 const seat=chair(.011,.57,'home',.402);seat.g.rotation.y=-.06;
 solid('seat of empty chair',seat.g,[-.213,.367,-.196],[.213,.412,.196],false);
 solid('chair rear rail',seat.g,[-.183,.787,.181],[.183,.839,.221],false);
 const call=phone(.232,.880,-.349,-1.14,'home');
 solid('home telephone stand',call.support,[-.092,-.011,-.061],[.092,.036,.054]);
 return {...k,table,floor,topY,tr,seat,call,glassA,glassB,empty};
}
export function buildKos(sc){
 const k=tools(sc,53301),{tx,mat,group,round,box,bar,bead,tor,curve,cyl,flat,paint,window,chair,phone,solid,raw,mesh}=k;
 const wall=mat('#818698',.90,{map:paint('#b8b5a9')});const trim=mat('#53596a'),panel=mat('#687789');
 box(5.8,2.81,.10,wall,0,1.40,-1.514);box(.09,2.81,4.8,wall,-1.68,1.40,.28);box(.09,2.81,4.8,wall,1.68,1.40,.28);
 box(5.8,.074,.073,trim,0,.043,-1.437);
 const floor=flat(3.47,5.10,mat('#89929a',.92,{map:paint('#b6b3a6',6000)}),0,.001,.29);floor.userData.staticBounce=true;
 const blue=window(.519,1.69,-1.444,1.19,1.01,false);
 for(let j=0;j<14;j++){const q=box(.016+(.016*(j%2)),1.11,.021,panel,1.135+Math.floor(j/7)*.061+(j%7)*.025,1.69,-1.370);q.rotation.y=.061*Math.sin(j);}
 const wood=mat('#78685f',.80,{map:paint('#b1a28d',2800,true)});
 const iron=mat('#536474',.45,{metalness:.35});
 const bedding=mat('#677884',.95,{map:paint('#abaca7',6500)}),sheet=mat('#7c829d',.92,{map:paint('#adb0b8',3900)});
 const bed=group(-1.12,0,-.20);
 box(.66,.083,1.45,iron,0,.206,0,bed);round(.659,.112,1.43,.044,bedding,0,.281,0,bed);
 round(.438,.048,.253,.051,sheet,0,.361,-.476,bed);round(.674,.026,.839,.031,sheet,0,.348,.255,bed);
 for(const x of [-.283,.283])for(const z of [-.638,.638])bar(V(x,.002,z),V(x,.211,z),.022,iron,bed);
 solid('narrow bed',bed,[-.335,.177,-.729],[.335,.354,.729]);
 const table=group(.094,0,.003);const topY=.695;
 round(1.010,.048,.514,.032,wood,0,.671,0,table);
 for(const x of [-.445,.445])for(const z of [-.210,.210])bar(V(x,.0,z),V(x*.99,.649,z),.023,iron,table);
 solid('kos desk top',table,[-.505,.646,-.258],[.505,.696,.258]);
 const seat=chair(.026,-.624,'kos',.366);
 solid('kos seat support',seat.g,[-.195,.326,-.193],[.195,.352,.193],false);
 seat.g.rotation.y=Math.PI;
 const call=phone(-.249,.842,.075,2.668,'kos');
 solid('kos phone stand',call.support,[-.091,-.013,-.057],[.091,.034,.051]);
 const coldLamp=group(.512,.694,-.045),glassM=mat('#e4bf91',.67,{emissive:'#d9a46c',emissiveIntensity:.27});
 cyl(.063,.071,.014,iron,0,.008,0,coldLamp);bar(V(0,.018,0),V(.024,.19,-.022),.010,iron,coldLamp);
 const sl=cyl(.061,.112,.075,glassM,.038,.197,-.042,coldLamp,24);sl.rotation.z=.159;
 const bulb=bead(.043,.018,.041,raw('#ffddad'),.039,.166,-.039,coldLamp);bulb.castShadow=false;
 const warmth=new T.PointLight('#ffc487',.18,1.68);warmth.position.set(.55,.87,-.09);sc.add(warmth);
 const template=tx(370,296,(c,w,h)=>{const gr=c.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#d9cbab');gr.addColorStop(1,'#ac8671');c.fillStyle=gr;c.fillRect(0,0,w,h);
  c.fillStyle='#5e6472';c.fillRect(15,14,w-30,h-28);c.fillStyle='#677a70';c.fillRect(21,166,w-42,h-184);
  for(const [x,y,r,t] of [[105,99,44,'#a57962'],[189,81,45,'#c08d6d'],[262,110,40,'#ad8b6b']]){c.fillStyle='#403b42';c.beginPath();c.arc(x,y-10,r,0,7);c.fill();c.fillStyle=t;c.beginPath();c.ellipse(x,y+5,r*.70,r*.71,0,0,7);c.fill();c.fillStyle='#bd9c83';c.beginPath();c.arc(x,166,r*.71,Math.PI,Math.PI*2);c.fill();}
 });const photoG=group(-.025,1.138,-1.437);photoG.rotation.z=-.085;box(.229,.182,.022,wood,0,0,0,photoG);mesh(new T.PlaneGeometry(.198,.151),new T.MeshBasicMaterial({map:template,toneMapped:false}),0,0,.013,photoG).castShadow=false;
 const hanger=group(-.282,1.536,-1.397);const star=new T.Shape();for(let j=0;j<10;j++){const a=Math.PI/2+j*Math.PI/5,d=j%2?.033:.080;const z=d*Math.cos(a),b=d*Math.sin(a);j?star.lineTo(z,b):star.moveTo(z,b);}star.closePath();
 mesh(new T.ShapeGeometry(star),mat('#bd9568',.64,{side:T.DoubleSide}),0,0,0,hanger);hanger.rotation.z=.165;bar(V(0,.059,0),V(.010,.171,0),.002,mat('#8f897b'),hanger);
 const bowl=group(.192,.700,-.120),paper=tx(568,182,(c,w,h)=>{c.fillStyle='#d1ba88';c.fillRect(0,0,w,h);c.fillStyle='#926751';c.fillRect(0,26,w,42);c.fillStyle='#7c715d';c.fillRect(0,136,w,h-136);c.strokeStyle='#f0d7a2';c.lineWidth=2;
  for(let i=0;i<12;i++){let x=i*w/12;c.beginPath();c.ellipse(x,h*.58,14,22,.35,0,7);c.stroke();}
 });const cupMat=mat('#e4ccaf',.79,{map:paper}),rim=mat('#d6c7ae',.75),inside=mat('#896845',.42);
 // Cup is open: exterior, actual lip, a low interior fluid surface and loose curled cooked noodles.
 mesh(new T.CylinderGeometry(.083,.058,.129,48,1,true),cupMat,0,.065,0,bowl);cyl(.057,.056,.011,rim,0,.006,0,bowl);
 const lip=tor(.082,.0043,rim,0,.130,0,bowl);lip.rotation.x=Math.PI/2;
 cyl(.078,.065,.042,inside,0,.094,0,bowl,36);
 const noodleMat=mat('#ddb278',.47);
 for(let j=0;j<20;j++){const x=(k.R()-.5)*.108,z=(k.R()-.5)*.098;if(x*x+z*z>.0042)continue;
  const a=j*2.4,pts=[];for(let n=0;n<10;n++)pts.push(V(x+.013*Math.cos(.49*n+a),.115+.003*k.R(),z+.011*Math.sin(.49*n+a)));
  curve(pts,.00165,noodleMat,bowl,15);
 }
 const someGreens=mat('#6e815d',.52);
 for(let j=0;j<12;j++){const a=k.R()*7,r=.012+k.R()*.049;bead(.0038,.0019,.0037,someGreens,r*Math.cos(a),.116,r*Math.sin(a),bowl);}
 const snackFork=group(.275,.704,-.028);const utensil=mat('#c0c7c5',.27,{metalness:.59});
 // In its local rest pose the handle sits flat, tines point away from Bento.
 round(.020,.006,.106,.007,utensil,0,0,.021,snackFork);round(.033,.006,.031,.006,utensil,0,0,-.041,snackFork);
 for(let j=0;j<4;j++){curve([V((j-1.5)*.007,0,-.050),V((j-1.5)*.007,.002,-.066),V((j-1.5)*.0065,.007,-.081)],.0022,utensil,snackFork,9);}
 const bite=group(0,.007,-.079,snackFork);for(let a=0;a<4;a++)curve([V(-.014,.002*a,.003),V(-.006,.008+.003*a,-.006),V(.009,.008+.003*a,.001),V(.014,-.012+.002*a,.006),V(.011,-.052+.005*a,.013)],.0017,noodleMat,bite,15);bite.visible=false;
 const steam=group(0,.153,0,bowl),steamCloud=[];
 const steamT=tx(80,112,(c,w,h)=>{const g=c.createRadialGradient(w*.5,h*.49,3,w*.5,h*.50,h*.50);g.addColorStop(0,'rgba(202,216,223,.34)');g.addColorStop(.37,'rgba(194,210,215,.19)');g.addColorStop(1,'rgba(197,208,211,0)');c.fillStyle=g;c.fillRect(0,0,w,h);});
 for(let a=0;a<9;a++){const sprite=new T.Sprite(new T.SpriteMaterial({map:steamT,transparent:true,depthWrite:false,opacity:.20,color:'#e5dbe0'}));steam.add(sprite);steamCloud.push(sprite);}
 const vent=f=>steamCloud.forEach((m,j)=>{const p=(f/116+j*.245)%1;m.position.set(.028*Math.sin(p*6+j),.244*p,.018*Math.cos(p*6+j*2));m.scale.set(.048+.064*p,.054+.09*p,1);m.material.opacity=.46*Math.sin(p*Math.PI)*(1-.45*p);});
 return {...k,table,floor,seat,call,bowl,fork:snackFork,bite,topY,vent};
}

