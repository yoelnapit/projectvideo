import * as T from './lib/three.module.js';
const sat=x=>T.MathUtils.clamp(x,0,1), integ=x=>x**3-.5*x**4, sm=(x,a,b)=>T.MathUtils.smootherstep(x,a,b);
export const P=.438, START=-.666,A=.805,B=1.64,SLOPE=.443,BOTTOM=.025,TOP=BOTTOM+(2.48-BOTTOM)*SLOPE/.523,ED=(A+B)/2;
export const LAND=TOP+.014, COMB=2.142, WALK_LIP=2.114;
const onSlope=z=>TOP+SLOPE*(z-ED),lowEdge=ED+(BOTTOM-TOP)/SLOPE-.3,highEdge=lowEdge+.6;
export const yAt=z=>{
 if(z>=B)return TOP;
 if(z>A){const u=sat((z-A)/(B-A));return TOP-SLOPE*(B-A)*(.5-u+integ(u));}
 if(z>=highEdge)return onSlope(z);
 if(z>lowEdge)return BOTTOM+SLOPE*.6*integ(sat((z-lowEdge)/.6));
 return BOTTOM;
};
export const speed=.503,moveAt=f=>{
 if(f<=63)return -speed*(78-f)/30;
 if(f<93){const u=(f-63)/30;return -speed*(.5-u+integ(u));}
 if(f<=338)return 0;
 if(f<374)return speed*36*integ((f-338)/36)/30;
 return speed*(18+f-374)/30;
};
export const stairZ=i=>START+i*P;
const DX=.032, WEB=.019, TOOTH=.0097, NFIN=35, crest=.001, markCrest=.0020;
const moveY=z=>yAt(z)-.675*sm(z,2.361,2.995)-.17*sm(z,2.94,3.31);
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const at=(i,n,x,y,z,xx=1,yy=1,zz=1)=>n.setMatrixAt(i,new T.Matrix4().makeScale(xx,yy,zz).setPosition(x,y,z));
function inst(g,m,n,p){
 const batch=new T.InstancedMesh(g,m,n);batch.castShadow=true;batch.receiveShadow=true;p.add(batch);return batch;
}
function finBatch(go,m,p,ix,y,z){
 const g=inst(go,m,ix.length,p);
 ix.forEach((k,i)=>at(i,g,k*DX,y,z));g.instanceMatrix.needsUpdate=true;return g;
}
export function buildMachine(scene,K){
 const {box,mat,mesh,bar,ribbon,canvas}=K;
 const grain=canvas(384,256,(c,w,h)=>{
  c.fillStyle='#b0ada5';c.fillRect(0,0,w,h);
  for(let k=0;k<3700;k++){c.fillStyle=k%3?'rgba(50,62,66,.055)':'rgba(255,248,213,.16)';c.fillRect((k*149.7)%w,(k*223.3)%h,2+k%28,.52+(k%5)*.066);}
  for(let k=0;k<28;k++){c.fillStyle='rgba(255,238,203,.10)';c.fillRect((k*151)%w,(k*61.7)%h,80,1);}
 });
 const treads=mat('#a1a2a0',.60,.37,{map:grain}),dark=mat('#596367',.75,.25),riserM=mat('#788286',.62,.33,{map:grain});
 const brushed=mat('#b4b7ae',.47,.39,{map:grain}),caseM=mat('#56737b',.67,.30),caseDark=mat('#3d5157',.77,.23);
 const grooveMat=mat('#54606b',.66,.28),edge=mat('#efb844',.65,.10,{emissive:'#8d560c',emissiveIntensity:.18});
 const interrupted=mat('#f9d589',.56,.13,{emissive:'#875a19',emissiveIntensity:.12}),ridgeG=new T.BoxGeometry(WEB,.010,P-.008);
 const noseG=new T.BoxGeometry(WEB-.001,.0029,.036),indexG=new T.BoxGeometry(WEB-.001,.0019,.068);
 const ints=Array.from({length:NFIN},(_,i)=>i-17),steps=[];
 for(let i=0;i<36;i++){
  const g=new T.Group();scene.add(g);
  box(1.162,.022,P-.010,dark,0,-.020,0,g);
  finBatch(ridgeG,treads,g,ints,-.004,0);
  finBatch(noseG,edge,g,ints,0,-P*.5+.031);
  finBatch(new T.BoxGeometry(WEB,.0018,P-.010),edge,g,[-17,17],.0006,0);
  if(i%3===0)finBatch(indexG,interrupted,g,[-13,-12,-11,11,12,13],.00105,-.027);
  const fascia=box(1.157,1,.012,riserM,0,-.05,-P*.5+.007,g);
  const slats=finBatch(new T.BoxGeometry(.008,1,.005),grooveMat,g,ints,-.05,-P*.5+.0005);
  steps.push({g,fascia,slats});
 }
 const lo=-5.58,hi=2.115;
 const prof=(z,d=0)=>yAt(z)+d; const casing=(z,d=0)=>prof(z,d)-.087*sm(z,2.060,2.295);
 for(const x of [-.616,.616]){
  ribbon([x-.028,x+.030],.043,-.220,lo,2.65,126,casing,caseM);
  ribbon([x-.030,x+.032],.046,.018,lo,2.202,124,casing,brushed);
  ribbon([x-.028,x+.025],-.188,-.320,lo,2.60,124,casing,caseDark);
 }
 ribbon([-.635,.635],-.13,-.38,lo,2.66,131,prof,caseM);
 const rubber=mat('#35444b',.67,.105), stem=mat('#7d9391',.54,.31);
 const glass=(color,opacity)=>new T.MeshPhysicalMaterial({color,roughness:.28,transparent:true,opacity,depthWrite:false,side:T.DoubleSide});
 const windows=[glass('#a7cac3',.115),glass('#99c6b5',.43)],markers=[],pieces=[];

 function railLine(x){
  const p=[];
  for(let i=0;i<=18;i++){const u=Math.PI*(1-i/18);p.push(v(x,BOTTOM+.754-.208*(1-Math.cos(u)),lo-.208*Math.sin(u)));}
  const to=1.95;
  for(let i=1;i<=122;i++){const z=T.MathUtils.lerp(lo,to,i/122);p.push(v(x,prof(z,.754),z));}
  for(let i=1;i<=24;i++){const u=Math.PI*i/24;p.push(v(x,TOP+.754-.249*(1-Math.cos(u)),to+.249*Math.sin(u)));}
  return p;
 }
 function sweep(p,rx,rr,m){
  const a=[],ix=[],rings=10;
  for(let i=0;i<p.length;i++){
   const d=p[Math.min(p.length-1,i+1)].clone().sub(p[Math.max(0,i-1)]).normalize();
   for(let k=0;k<rings;k++){const h=2*Math.PI*k/rings;
    a.push(p[i].x+rx*Math.cos(h),p[i].y+rr*d.z*Math.sin(h),p[i].z-rr*d.y*Math.sin(h));
    if(i===p.length-1)continue;
    const c=i*rings+k,b=i*rings+((k+1)%rings);ix.push(c,b,c+rings,b,b+rings,c+rings);
   }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setIndex(ix);g.computeVertexNormals();
  return mesh(g,m);
 }
 function glazing(x,z0,z1,material,k){
  const g=new T.BufferGeometry(),ps=[],is=[];
  for(let i=0;i<=18;i++){
   const z=T.MathUtils.lerp(z0,z1,i/18),cap=z>1.95?-.249*(1-Math.sqrt(Math.max(0,1-((z-1.95)/.249)**2))):0;
   ps.push(x,prof(z,.052),z,x,prof(z,.720+cap),z);
   if(i<18){const b=i*2;is.push(b,b+1,b+2,b+1,b+3,b+2);}
  }
  g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setIndex(is);g.computeVertexNormals();
  const m=mesh(g,material,0,0,0,scene,false);m.receiveShadow=false;m.renderOrder=k?2:5;
 }
 for(const [side,x] of [-.654,.654].entries()){
  const p=railLine(x),lens=[0];
  for(let i=1;i<p.length;i++)lens[i]=lens[i-1]+p[i].distanceTo(p[i-1]);
  sweep(p,.037,.024,rubber);
  const joints=[lo+.012,-4.49,-3.27,-2.05,-.83,.39,1.55,2.103];
  for(let i=0;i<joints.length-1;i++)glazing(x,joints[i]+.006,joints[i+1]-.006,windows[side],side);
  for(const z of joints){
   const cap=z>1.95?-.249*(1-Math.sqrt(Math.max(0,1-((z-1.95)/.249)**2))):0;
   box(.058,.061,.112,brushed,x,prof(z,.039),z);
   bar(v(x,prof(z,.061),z),v(x,prof(z,.711+cap),z),.0095,stem,scene,9);
  }
  // Rigid base and rolled balustrade terminal, meeting the curved rubber return.
  for(const z of [lo,2.067]){
   const baseY=yAt(z);
   box(.163,.071,.304,brushed,x,baseY-.021,z);
   box(.127,.370,.216,caseM,x,baseY+.152,z);
   box(.106,.183,.186,brushed,x,baseY+.307,z);
   for(const dz of [-.084,.084])bar(v(x-.064,baseY+.098,z+dz),v(x-.066,baseY+.098,z+dz),.011,grooveMat,scene,7);
  }
  for(let i=0;i<18;i++){
   const node=box(.043,.0034,.066,brushed,x,0,0,scene);markers.push({node,p,lens,k:i});
  }
 }
 const toeStart=2.040;
 const combTop=z=>TOP-.0049+.0059*sm(z,toeStart,2.100)+.013*sm(z,2.106,COMB);
 function teethGeometry(){
  const ps=[],is=[],N=10;
  for(let i=0;i<=N;i++){
   const z=T.MathUtils.lerp(toeStart,COMB,i/N),y=combTop(z);
   const taper=.43+.57*sm(z,toeStart,toeStart+.033),x=TOOTH*.5*taper;
   ps.push(-x,y,z,x,y,z,x,y-.0025,z,-x,y-.0025,z);
   if(i<N)for(let j=0;j<4;j++){const a=i*4+j,b=i*4+(j+1)%4;is.push(a,a+4,b,b,a+4,b+4);}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setIndex(is);g.computeVertexNormals();return g;
 }
 const claws=inst(teethGeometry(),edge,NFIN-1,scene);
 for(let i=0;i<NFIN-1;i++)at(i,claws,(i-16.5)*DX,0,0);
 claws.instanceMatrix.needsUpdate=true;
 box(1.368,.008,2.358-COMB,brushed,0,LAND-.004,(COMB+2.358)*.5);
 box(1.360,.009,.009,grooveMat,0,LAND-.009,2.362);
 const treadBridge=mat('#d4a33c',.69,.18);
 box(1.161,.0024,.023,treadBridge,0,LAND+.0008,COMB+.024);
 // Closed cassette sides and floating clearance above all steps in the recessed well.
 for(const x of [-.688,.688]){
  box(.151,.224,.52,caseM,x,TOP-.173,2.297);
  box(.151,.047,.524,brushed,x,TOP-.061,2.294);
  box(.153,.022,.359,caseDark,x,TOP-.194,2.304);
 }
 box(1.36,.10,.52,caseDark,0,TOP-.584,2.313);
 const skirtEnd=2.715;
 ribbon([-.694,-.523],-.23,-.52,1.64,skirtEnd,48,prof,caseDark);
 ribbon([.523,.694],-.23,-.52,1.64,skirtEnd,48,prof,caseDark);
 const centerAt=(z,offset)=>START+offset+Math.round((z-START-offset)/P)*P;
 const surface=(z,offset)=>z>=COMB?LAND:
   Math.max(yAt(centerAt(z,offset))+crest,z>=toeStart?combTop(z):-5);
 let metrics=null;
 return {
  centerAt,surface,extents:{lo,hi,newel:2.067,landing:COMB,sideInner:.588},
  metrics:()=>metrics,
  frame(f){
   const offset=moveAt(f);let over=Infinity,clearR=Infinity,minH=Infinity,maxH=0;
   for(let i=0;i<steps.length;i++){
    const {g,fascia,slats}=steps[i],z=START+offset+(i-19)*P,y=moveY(z);
    const raw=y-moveY(z-P);
    const h=Math.max(.004,raw+.006);
    g.position.set(0,y,z);
    g.visible=z>lo-.225&&z<3.28;
    fascia.scale.y=h;fascia.position.y=-h*.5-.002;
    slats.scale.y=h;slats.position.y=-h*.5-.002;
    if(g.visible&&z+P*.5>=COMB&&z-P*.5<=2.358)over=Math.min(over, LAND-.008-(y+markCrest));
    if(g.visible&&z<2.30){minH=Math.min(minH,h);maxH=Math.max(maxH,h);clearR=Math.min(clearR,P-(P-.008));}
   }
   for(const {node,p,lens,k} of markers){
    const total=lens.at(-1),s=((offset*1.11+k*.618+.2)%total+total)%total;
    let i=0;while(i+1<lens.length-1&&lens[i+1]<s)i++;
    const a=p[i],b=p[i+1],q=(s-lens[i])/(lens[i+1]-lens[i]),d=b.clone().sub(a).normalize();
    node.position.copy(a).lerp(b,q).add(v(0,.024*d.z,-.024*d.y));
    node.rotation.x=-Math.atan2(d.y,d.z);
    node.visible=s>.14&&s<total-.16&&d.z>-.10;
   }
   metrics={plateUnderpass:over,ribToComb:(DX-WEB-TOOTH)/2,risers:minH,maxRiser:maxH,housingZ:2.361,treadSeam:clearR};
   return offset;
  }
 };
}



