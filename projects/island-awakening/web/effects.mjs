import * as T from './lib/three.module.js';
import {V,P,C,L,S,fb,n2,rnd,fract,hash,group,M,mk,cylinder,texCanvas} from './world.mjs';
export function effects(sc,w){
 const fi=group(w.island),fx=-.66,fz=.77;fi.position.set(fx,w.h(fx,fz)+.015,fz);
 const noise=texCanvas(256,256,(u,v,x,y)=>{const q=fb(u*11,v*11),r=fb(u*26+1,v*26+11);return [255*q,255*r,255*fb(u*57,v*57),255]},true,false);
 const bark=texCanvas(512,256,(u,v,x,y)=>{const warp=fb(u*12,v*3)*.030+fb(u*27,v*7)*.009,ridge=Math.abs(Math.sin((u+warp)*197+Math.sin(v*7.6+u*11)*.52)),grain=fb(u*114,v*14),crack=S(ridge,.02,.22),cross=1-S(Math.abs(Math.sin(v*34+u*5+fb(u*17,v*13)*5)),.02,.15);const g=(17+grain*70)*(.30+.7*crack)*(1-.65*cross);return [g*1.11,g*.92,g*.78] },true);
 const barkM=M('#c2a58b',.85,.0,{map:bark,bumpMap:bark,bumpScale:.007});
 const coalT=texCanvas(256,256,(u,v)=>{let a=fb(u*10,v*8),b=fb(u*22+4,v*21-1),ridge=1-S(Math.abs(a-.50+.18*(b-.5)),.010,.065),hot=ridge*(.28+.72*S(b,.26,.75));return [Math.min(255,28+hot*239),8+hot**2*107,4+hot**4*24]},true);const coalM=M('#2e2020',.8,0,{map:coalT,emissive:'#ff7c2e',emissiveMap:coalT,emissiveIntensity:2.6});
 const logs=[];function logplot(a,b,r,seed){a=a.clone();b=b.clone();a.y+=w.h(fx+a.x,fz+a.z)-w.h(fx,fz);b.y+=w.h(fx+b.x,fz+b.z)-w.h(fx,fz);const axis=b.clone().sub(a),len=axis.length(),g=new T.CylinderGeometry(r*.72,r,len,23,9),v=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<v.count;i++){let x=v.getX(i),y=v.getY(i),z=v.getZ(i),k=.84+.24*fb(x*40+seed,y*5+z*33);v.setXYZ(i,x*k+.018*Math.sin(y*3+seed),y+Math.sin(x*74+z*84+seed)*.009,z*k);uv.setXY(i,uv.getX(i),y*2)}g.computeVertexNormals();let o=mk(fi,g,barkM);o.position.copy(a).lerp(b,.5);o.quaternion.setFromUnitVectors(V(0,1,0),axis.normalize());logs.push(o)}
 logplot(V(-.24,.07,.12),V(.22,.07,-.03),.065,1);logplot(V(-.19,.10,-.15),V(.23,.11,.12),.057,6);logplot(V(-.25,.075,.02),V(.09,.28,-.045),.048,12);logplot(V(-.03,.25,.02),V(.24,.063,-.20),.044,14);
 for(let i=0;i<60;i++){let a=rnd()*P*2,r=.26*Math.sqrt(rnd()),o=mk(fi,new T.IcosahedronGeometry(.017+rnd()*.027,0),i%6===0?barkM:coalM,Math.cos(a)*r,.030+rnd()*.018+w.h(fx+Math.cos(a)*r,fz+Math.sin(a)*r*.84)-w.h(fx,fz),Math.sin(a)*r*.84);o.scale.set(1,.5+rnd()*.55,.77+rnd()*.37);o.rotation.set(rnd()*3,rnd()*3,rnd()*3)}
 const flameM=new T.ShaderMaterial({uniforms:{t:{value:0},eye:{value:V()},noiseMap:{value:noise},power:{value:1}},transparent:true,depthWrite:false,side:T.FrontSide,vertexShader:`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
varying vec3 p;uniform vec3 eye;uniform float t,power;uniform sampler2D noiseMap;
float nf(vec3 q){vec2 uv=q.xz*.037+q.y*vec2(.014,.031);return texture2D(noiseMap,uv).r*.65+texture2D(noiseMap,uv*2.0+q.xy*.021).g*.35;}
void main(){vec3 rd=normalize(p-eye);vec3 inv=1./(rd+vec3(.00001));vec3 a=(-.5-eye)*inv,b=(.5-eye)*inv;vec3 mn=min(a,b),mx=max(a,b);float z0=max(max(mn.x,mn.y),mn.z),z1=min(min(mx.x,mx.y),mx.z);if(z1<z0)discard;float ds=(z1-z0)/25.;vec3 c=vec3(0);float acc=0.;
for(int i=0;i<25;i++){vec3 q=eye+rd*(z0+(float(i)+.5)*ds);float yy=q.y+.5,ht=yy/power;float n=nf(q*12.0+vec3(t*.54,-t*3.8,t*.36));vec2 w=q.xz;w.x-=.12*ht+.134*(n-.47)*(1.+ht);w.y+=.092*sin(ht*7.-t*1.9)*ht;w+=vec2(.046*sin(ht*10.+t*2.4),.042*cos(ht*8.-t*3.1))*(ht+.2);float e1=length((w-vec2(-.165,.028))*vec2(6.2,5.8)),e2=length((w-vec2(.092,-.11))*vec2(6.8,6.8)),e3=length((w-vec2(.035,.13))*vec2(8.,8.7));float lob=1.-min(min(e1,e2),e3+.12);float d=lob-ht*1.08+(n-.48)*1.65+.135*sin(ht*15.+t*3.3+w.x*11.);float density=smoothstep(-.035,.23,d)*smoothstep(.0,.19,yy)*(1.-smoothstep(.78,1.,ht));float alpha=1.-exp(-density*ds*3.6);float heat=clamp(d*.95+.35*(1.-ht),0.,1.);vec3 col=mix(vec3(1.03,.040,.002),vec3(2.75,.48,.023),smoothstep(.04,.55,heat));col=mix(col,vec3(3.65,1.59,.28),smoothstep(.55,.92,heat));c+=(1.-acc)*alpha*col;acc+=(1.-acc)*alpha;}if(acc<.012)discard;gl_FragColor=vec4(c/max(acc,.0001),acc);}
`});
 const flame=mk(fi,new T.BoxGeometry(1,1,1),flameM,.018,.305,.005);flame.scale.set(.53,.47,.42);flame.castShadow=flame.receiveShadow=false;flame.userData.ndSkip=true;
 const fireLight=new T.PointLight('#ff8a38',8.8,6.7,2);fireLight.position.set(0,.28,.04);fi.add(fireLight);
 const smokeTex=Array.from({length:4},(_,i)=>texCanvas(128,128,(u,v)=>{let x=u*2-1,y=v*2-1,r=x*x+y*y;let f=fb(4*u+i*5,5*v+i*2),a=Math.pow(Math.max(0,1-r),2.1)*S(f,.28,.72);return [218,229,233,a*252]},false));
 function cloud(g,n,col){let list=[];for(let i=0;i<n;i++){let m=new T.SpriteMaterial({map:smokeTex[i%4],color:col,transparent:true,opacity:0,depthWrite:false}),o=new T.Sprite(m);o.userData.k=rnd();o.userData.p=i/n;o.material.rotation=rnd()*P*2;g.add(o);list.push(o)}return list}
 const smoke=cloud(fi,33,'#777c7d'),mist=cloud(w.island,45,'#d9d2bd'),seaFog=cloud(sc,31,'#94a1ae'),wash=cloud(sc,60,'#d4e0df');
 for(let i=0;i<seaFog.length;i++){let o=seaFog[i],a=i*2.3999,r=7+rnd()*13;o.userData.x=Math.cos(a)*r;o.userData.z=Math.sin(a)*r;o.userData.y=-.82+.5*rnd();o.userData.size=3.5+rnd()*5}
 let sprT=texCanvas(32,32,(u,v)=>{let d=Math.hypot(2*u-1,2*v-1);return [255,172+75*Math.max(0,1-d*3),85+110*Math.max(0,1-d*3),255*Math.max(0,1-d)**2.5]});
 const sparks=[];for(let i=0;i<42;i++){let o=new T.Sprite(new T.SpriteMaterial({map:sprT,color:'#ff962e',blending:T.AdditiveBlending,transparent:true,depthWrite:false}));o.userData.k=rnd();o.userData.p=rnd();fi.add(o);sparks.push(o)}
 const ember=mk(w.island,new T.IcosahedronGeometry(.028,1),M('#b63c0c',.66,.02,{map:coalT,emissive:'#ff620a',emissiveMap:coalT,emissiveIntensity:8.2}));ember.scale.set(1.55,.68,.84);const emberL=new T.PointLight('#ff560c',.17,.65,2);ember.add(emberL);const emberHalo=new T.Sprite(new T.SpriteMaterial({map:sprT,color:'#ff6622',blending:T.AdditiveBlending,transparent:true,depthWrite:false}));emberHalo.scale.set(.139,.139,1);ember.add(emberHalo);
 const eyeM=new T.ShaderMaterial({uniforms:{t:{value:0},look:{value:0},open:{value:0},flashP:{value:V(.5,1.3,1.0)},fireP:{value:V(-.66,.6,.77)},sky:{value:w.skyTex},noiseMap:{value:noise}},vertexShader:`varying vec3 pos,wn,wp;void main(){pos=position;wn=normalize(transpose(inverse(mat3(modelMatrix)))*normal);wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,fragmentShader:`
varying vec3 pos,wn,wp;uniform float t,look,open;uniform vec3 flashP,fireP;uniform sampler2D sky,noiseMap;const float PI=3.14159265;
float nv(vec2 p){return texture2D(noiseMap,p).r;}void main(){vec3 V=normalize(cameraPosition-wp),N=normalize(wn);
// The iris is a pigment layer on a rotating optical sphere; projected center and foreshortening both change as the gaze turns.
vec3 north=normalize(pos);vec3 gaze=normalize(mix(vec3(-.154,.957,-.235),vec3(.084,.958,.257),look));vec3 uEye=normalize(cross(gaze,vec3(0.,0.,1.))),vEye=normalize(cross(uEye,gaze));
vec2 q=vec2(dot(north,uEye)*2.16,dot(north,vEye)*1.08);float angle=atan(q.y,q.x),rr0=length(q);vec2 pt=pos.xz*vec2(2.16,1.08);
float warp=nv(q*.54+vec2(1.2,4.1));float threads=nv(vec2(angle*.13+warp*.013,rr0*.45))*.58+nv(vec2(angle*.56+warp*.023,rr0*.29))*.30+nv(vec2(angle*1.73,rr0*.91))*.12;
float stroke=nv(vec2(angle*.96+(.009+.013*warp)*sin(rr0*13.+warp*3.),rr0*.61+warp*.048));float mar=nv(q*1.97+nv(q*4.3)*.17);
float irisR=.82+.015*sin(angle*7.+.64)+.016*(threads-.5),pupR=.276+.014*look+.008*sin(angle*5.+warp*2.);float radius=length(q*vec2(1.02,.96));float pupil=1.-smoothstep(pupR-.008,pupR+.007,radius),iris=1.-smoothstep(irisR-.033,irisR,radius);
float rim=exp(-abs(radius-pupR-.043)*19.);float limbal=smoothstep(irisR-.18,irisR-.035,radius);float cr=clamp((stroke-.25)*1.7,0.,1.);float canal=pow(abs(sin(angle*78.+6.*warp+5.*mar)),.68);float cov=(.19+1.25*threads+.98*cr+.23*canal);
vec3 skin=mix(vec3(.003,.0044,.006),vec3(.013,.011,.014),mar*.8);vec3 pigments=mix(vec3(.011,.0077,.0066),vec3(.038,.024,.012),threads*.60+rim*.28)*cov;
pigments*=1.-.65*limbal;pigments+=vec3(.012,.007,.003)*rim*cr;vec3 c=mix(skin,pigments,iris);c=mix(c,vec3(.00072,.00096,.00135),pupil);c*=.44+.59*open;
float thick=exp(-abs(abs(pos.z)-.74)*11.);c*=1.-.30*thick;
vec3 refl=reflect(-V,N);vec2 uv=vec2(atan(refl.z,refl.x)/(2.*PI)+.5,asin(clamp(refl.y,-1.,1.))/PI+.5);vec3 env=texture2D(sky,uv).rgb;float fr=.10+.65*pow(1.-max(dot(V,N),0.),3.2);float skyBand=exp(-pow((refl.y-(.16+.066*sin(3.*atan(refl.z,refl.x))))/.145,2.));float wetgloss=skyBand*(.48+.52*nv(refl.xz*1.33+vec2(3.,8.)));c+=env*(fr*.7+.031)+vec3(.018,.027,.036)*wetgloss*(.29+.7*pow(1.-max(dot(V,N),0.),.72));
float hf=pow(max(0.,dot(refl,normalize(fireP-wp))),1100.),hl=pow(max(0.,dot(refl,normalize(flashP-wp))),1320.);c+=vec3(.92,.23,.033)*hf+vec3(.34,.55,.65)*hl;
vec2 fg=pt-vec2(-.38,.16),lg=pt-vec2(.37,.24);float pin=exp(-dot(fg*vec2(1.,.57),fg*vec2(1.,.57))*4200.),ptl=exp(-dot(lg*vec2(.65,1.),lg*vec2(.65,1.))*3100.);
c+=vec3(.67,.15,.021)*pin*(.85+.15*sin(t*11.))+vec3(.35,.52,.64)*ptl;gl_FragColor=vec4(c,1.);}
`});
 const eye=mk(w.island,new T.SphereGeometry(1,128,72),eyeM,0,-.90,0);eye.scale.set(2.16,.96,1.08);eye.castShadow=false;const deep=mk(w.island,new T.SphereGeometry(1,80,36),M('#16131a',.46,.12),0,-.62,0);deep.position.y=-.88;deep.scale.set(2.39,.65,1.27);deep.castShadow=false;
 const fogSeed=seaFog.map(o=>o.userData);
 function pulse(t){let v=0;for(const ts of [11.28,23.28]){let d=t-ts;if(d>=0&&d<4.7)v+=S(d,0,.5)*(1-S(d,1.3,4.7))}return v}
 function emberAt(t){let u=S(t,30.45,32.18),x=L(fx+.09,-.46,u)+.029*Math.sin(u*14)*Math.sin(P*u),z=L(fz-.18,w.seam(-.46)+.013,u);let y=w.h(x,z)+.029+.018*Math.sin(u*P*8)**2*(1-u);if(t<30.45)y+=.092;else y+=.092*(1-S(t,30.45,30.72));const fall=C((t-32.18)/.32,0,1);y-=.38*fall*fall;return V(x,y,z)}
 function update(t,cam){const sink=S(t,67.58,70.55),lean=S(t,65.9,68.1);
 w.island.rotation.z=lean*-.071-sink*.44;w.island.rotation.x=sink*.19;w.island.position.set(sink*.96,-.36*sink-2.5*sink**2.3,sink*-.65);
 let twitch=.063*Math.sin((t-.42)*28)*Math.exp(-Math.max(0,t-.42)*5.2)*(t>.42&&t<1.30)+.061*Math.sin((t-6.18)*23)*Math.exp(-Math.max(0,t-6.18)*4.6)*(t>6.18&&t<7.3);
 const open=S(t,51.72,56.37),recoil=(S(t,32.37,32.54)*(1-S(t,32.71,33.5))+.48*S(t,34.0,35.6)*(1-S(t,37.3,39.3)))*.034;
 for(const o of w.terrain.concat(w.rims))o.morphTargetInfluences[0]=open;
 for(let o of w.terrain){o.userData.flex.value=twitch*1.7;o.userData.recoil.value=recoil*1.6}w.geology.scale.y=1;fi.position.y=w.h(fx,fz)+.015+twitch*1.56;fi.position.x=fx+twitch*.46;fi.rotation.z=twitch*2.45;fi.rotation.x=-twitch*.92;eye.position.y=-.90+.105*S(t,53.31,56.8);eyeM.uniforms.t.value=t;eyeM.uniforms.look.value=S(t,61.84,63.92);eyeM.uniforms.open.value=open;eye.visible=open>.012;w.island.updateMatrixWorld(true);w.seaMat.uniforms.invertGround.value.copy(w.island.matrixWorld).invert();
 const firePower=1-S(t,69.10,70.0);
 fi.visible=firePower>.01;flameM.uniforms.t.value=t;flameM.uniforms.power.value=Math.max(.02,firePower);flameM.uniforms.eye.value.copy(flame.worldToLocal(cam.position.clone()));fireLight.intensity=(2.75+.45*Math.sin(t*12.6)+.26*Math.sin(t*27.3)+.32*Math.sin(t*6.8))*firePower;
 const fireWorld=fi.localToWorld(V(0,.39,0));w.seaMat.uniforms.fireW.value.copy(fireWorld);eyeM.uniforms.fireP.value.copy(fireWorld);
 const stop=C((t-39.28)/.48,0,1);let clock=t<39.76?t:39.76+.03*(t-39.76);const steam=pulse(t);for(let i=0;i<smoke.length;i++){const o=smoke[i],k=o.userData.k,u=fract(o.userData.p+clock*(.19+k*.045));let x=.15*u+.41*u*u,grain=Math.sin(8*u+k*12+clock*.54);o.position.set(x+.076*grain*u+steam*.12*u,.17+u*.83,.02+.1*Math.cos(4*u+k*10)*u);const z=.19+u*.42;o.scale.set(z*1.35,z,1);o.material.opacity=firePower*.095*Math.sin(P*u)*(1-.64*stop)}
 for(let o of mist){let i=o.userData.p,k=o.userData.k,u=fract(i+t*(.22+k*.027));let x=-.80+1.55*k+.15*Math.sin(u*7.+k*10)*u;o.position.set(x,w.h(x,w.seam(x))+.01+u*(.45+k*.37),w.seam(x)-.02+u*.23);let sz=.075+u*.43;o.scale.set(sz*1.7,sz,1);o.material.opacity=steam*.73*Math.sin(P*u)**.8;o.visible=steam>.001}
 for(let o of seaFog){let k=o.userData;o.position.set(k.x+Math.sin(t*.052+k.k*9)*1.3,k.y+Math.sin(t*.07+k.k*5)*.07,k.z);o.material.rotation=.03*Math.sin(k.k*25.);o.scale.set(k.size*1.64,k.size*.20,1);o.material.opacity=.17+.05*Math.sin(k.k*6+t*.061)}
 for(let o of wash){let k=o.userData.k,i=o.userData.p,u=fract(i+t*.33),a=k*P*4,r=1.7+3.4*k+u*1.55;let dens=S(t,68.45,69.7)*(1-.97*S(t,69.90,71.10));o.position.set(Math.cos(a)*r*.95+sink*.66,-.95+u*(1.4+k*2.4),Math.sin(a)*r*.56-.25);let size=.65+u*2.3;o.scale.set(size*1.5,size,1);o.material.opacity=dens*(.38+.23*k)*Math.sin(P*u);o.visible=dens>.002}
 for(let o of sparks){let k=o.userData.k,u=fract(o.userData.p+t*(.41+.17*k));o.position.set((k-.5)*.19+u*(.20+.38*k)+.028*Math.sin(9*u+k*8),.12+u*(.4+.35*k),.045*Math.sin(6*u+8*k));let b=.004+.012*(1-u)**1.2;o.scale.set(b*.8,b*1.75,1);o.material.opacity=.76*Math.sin(P*u)**.6*firePower}
 ember.position.copy(emberAt(t));ember.visible=t>29.56&&t<32.49;ember.rotation.set(t*2+S(t,30.4,32.18)*14,1,.7);
 for(let o of w.loose){const k=S(t,32.47+o.id*.3,34.6+o.id*1.1),xn=o.x+(o.id-.5)*.035*k,zn=L(o.z,w.seam(xn)+.014+.043*o.id,k*.79);o.o.position.set(xn,w.h(xn,zn)+.01+o.r*.14*Math.sin(k*P),zn);o.o.rotation.z=k*(o.id-.5)*2.4;o.o.position.y-=1.25*S(t,52.02+o.id*.52,53.38+o.id*.65);o.o.visible=t<53.38+o.id*.65}
 w.seaMat.uniforms.time.value=t;w.seaMat.uniforms.surge.value=S(t,67.6,70.0)*(1-.35*S(t,70.6,71.4));w.seaMat.uniforms.calm.value=1-.95*S(t,35.,40.0);
 return {sink,open,steam,fireWorld}}
 return {fi,flame,ember,eye,eyeM,update,emberAt,pulse,fireLight};
}
