import * as T from './lib/three.module.js';
const v=(x,y,z)=>new T.Vector3(x,y,z); const cp=(x,p)=>Math.sign(x)*Math.abs(x)**p;
export function taskChair(scene){
 const root=new T.Group(), lift=new T.Group();scene.add(root);root.add(lift);root.name='Aster drafting chair';
 const mat=(c,r=.62,m=0)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});
 const frame=mat(0x333638,.33,.38),end=mat(0x141b1d,.68,.05),wheel=mat(0x202427,.89),steel=mat(0xb6c0c4,.29,.76),brass=mat(0xcbb580,.34,.59),thread=mat(0x759895,.96);
 const cloth=document.createElement('canvas');cloth.width=cloth.height=256;let ctx=cloth.getContext('2d');let r=72;let rnd=()=>(r=(r*1664525+1013904223)>>>0)/4294967296;ctx.fillStyle='#547977';ctx.fillRect(0,0,256,256);for(let i=0;i<16384;i++){let x=(i%128)*2,y=Math.floor(i/128)*2,b=Math.floor(71+30*rnd());ctx.fillStyle='rgb('+b+','+(b+27)+','+(b+22)+')';ctx.fillRect(x,y,(i+Math.floor(i/128))%2?1:2,(i+Math.floor(i/128))%2?2:1)}let tx=new T.CanvasTexture(cloth);tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.repeat.set(3,2);tx.colorSpace=T.SRGBColorSpace;let textile=new T.MeshStandardMaterial({map:tx,roughness:.97,bumpMap:tx,bumpScale:.0018});
 const put=(g,m,node,x,y,z,name)=>{let o=new T.Mesh(g,m);node.add(o);o.position.set(x,y,z);o.name=name||'';o.castShadow=o.receiveShadow=true;return o};
 function tube(node,a,b,r1,r2,m){const dir=b.clone().sub(a),o=put(new T.CylinderGeometry(r2,r1,dir.length(),16),m,node,...a.clone().add(b).multiplyScalar(.5).toArray());o.quaternion.setFromUnitVectors(v(0,1,0),dir.normalize());return o}
 function curve(node,arr,r,m){let pts=arr.map(p=>v(...p));return put(new T.TubeGeometry(new T.CatmullRomCurve3(pts),Math.max(12,pts.length*2),r,7,false),m,node,0,0,0)}
 function cushion(node,w,h,d,x,y,z,material,name){const geo=new T.SphereGeometry(1,44,30),a=geo.attributes.position;for(let i=0;i<a.count;i++){a.setXYZ(i,cp(a.getX(i),.46)*w,cp(a.getY(i),.32)*h,cp(a.getZ(i),.48)*d)}geo.computeVertexNormals();return put(geo,material,node,x,y,z,name)}
 const disk=(node,y,rt,rb,h,m)=>put(new T.CylinderGeometry(rt,rb,h,32),m,node,0,y,-.036);
 disk(root,.105,.062,.071,.061,frame);disk(root,.126,.04,.05,.061,end);
 for(let i=0;i<5;i++){let a=(i*2*Math.PI/5)+.46;let side=v(Math.sin(a),0,Math.cos(a)),origin=v(0,.146,-.036),outer=origin.clone().addScaledVector(side,.322);outer.y=.077;tube(root,origin,outer,.037,.019,frame);let endp=outer.clone();endp.y=.049;tube(root,outer,endp,.015,.016,steel);let perp=v(Math.cos(a),0,-Math.sin(a));for(let j of [-1,1]){let pt=endp.clone().addScaledVector(perp,j*.015);pt.y=.035;let o=put(new T.CylinderGeometry(.035,.035,.024,24),wheel,root,...pt.toArray());o.quaternion.setFromUnitVectors(v(0,1,0),perp);let cap=pt.clone().addScaledVector(perp,j*.0125);let h=put(new T.CylinderGeometry(.014,.014,.0025,20),frame,root,...cap.toArray());h.quaternion.copy(o.quaternion)}}
 let gas=disk(root,.27,.025,.025,.20,steel);disk(root,.154,.043,.044,.0085,brass);
 const pan=cushion(lift,.224,.018,.167,0,-.077,-.065,end,'moulded pan');const seat=cushion(lift,.231,.043,.178,0,-.042,-.065,textile,'woven cushion');let load=1;const sm=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);function recess(x,z){let fall=sm(-.075,.110,z),trough=Math.exp(-Math.pow((Math.abs(x)-.096)/.100,4)),stitch= .0025*Math.exp(-Math.pow((Math.abs(x)-.196)/.017,2));return fall*(.058+trough*(.027+.028*load))-stitch}function shape(m,what){let g=m.geometry,attr=g.attributes.position,raw=attr.array.slice();return()=>{for(let i=0;i<attr.count;i++){let x=raw[i*3],y=raw[i*3+1],z=raw[i*3+2],zz=m.position.z+z,weight=what==='seat'?sm(-.037,.034,y):0;let hard=.095*sm(-.075,.110,zz);attr.setY(i,y-(what==='seat'?T.MathUtils.lerp(hard,recess(x,zz),weight):hard))}attr.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()}}let ds=shape(seat,'seat'),dshell=shape(pan,'pan');dshell();let previousLoad=-1;
 let piping=Array.from({length:81},(_,i)=>{let a=2*Math.PI*i/80;let x=.221*cp(Math.cos(a),.52),z=-.065+.172*cp(Math.sin(a),.52);return [x,-.047-.094*sm(-.075,.110,z),z]});curve(lift,piping,.0028,thread);
 for(let s of [-1,1]){curve(lift,[[s*.103,-.068,-.125],[s*.118,-.071,-.231],[s*.137,.018,-.281],[s*.16,.291,-.308],[s*.157,.436,-.311]],.014,frame);tube(lift,v(s*.141,.193,-.276),v(s*.141,.193,-.309),.009,.01,brass)}
 let back=cushion(lift,.222,.236,.024,0,.272,-.265,textile,'curved lumbar back');back.rotation.x=-.095;const backshell=cushion(lift,.223,.240,.019,0,.271,-.293,frame,'back shell');backshell.rotation.x=-.095;let edge=[];for(let i=0;i<=80;i++){let a=2*Math.PI*i/80;let yy=.272+.225*cp(Math.sin(a),.57);edge.push([.214*cp(Math.cos(a),.54),yy,-.260-.094*(yy-.272)])}curve(lift,edge,.0024,thread);
 // Ribbing and upholstery seams across the lower lumbar panel.
 for(let s of [-1,1])curve(lift,[[s*.166,.094,-.233],[s*.174,.178,-.238],[s*.177,.292,-.247],[s*.169,.405,-.261]],.0015,thread);

 // A real outside-mounted control: the pivot rotates about the lateral axle at the
 // RIGHT of the cushion, not inside the foam. Only two rear underside bosses
 // fasten to the hard shell. All operable hardware lives outside its silhouette.
 const bracket=new T.Group();bracket.name='Fixed under-pan bracket';lift.add(bracket);
 const leverParts=[];function part(o,n){o.name=n;leverParts.push(o);return o}
 for(let x of [.088,.151]){const bolt=tube(bracket,v(x,-.090,-.128),v(x,-.119,-.128),.010,.010,steel);bolt.name='Intentional underpan mounting bolt'}
 tube(bracket,v(.083,-.121,-.128),v(.272,-.121,-.128),.010,.010,frame).name='clear underside mounting crossbar';
 tube(bracket,v(.272,-.121,-.128),v(.272,-.087,-.105),.013,.012,frame).name='outboard bearing bracket';
 const axle=part(tube(bracket,v(.255,-.084,-.105),v(.294,-.084,-.105),.018,.018,brass),'Outboard axis');
 const lever=new T.Group();lift.add(lever);lever.position.set(.280,-.084,-.105);
 const rose=part(tube(lever,v(-.003,0,0),v(.012,0,0),.023,.024,frame),'Pivot collar');
 const shaft=part(curve(lever,[[.005,0,.006],[.008,-.005,.061],[.007,.001,.143],[.008,.040,.207],[.007,.048,.230]],.0066,steel),'Outboard continuous lever shaft');
 const pad=part(cushion(lever,.028,.009,.044,.0022,.052,.252,mat(0xad7d3d,.53,.18),'Ochre height paddle'),'Ochre height paddle');
 for(let z of [.223,.236,.249])part(curve(lever,[[-.0178,.055,z],[-.0088,.061,z],[.0092,.060,z],[.0212,.056,z]],.0011,frame),'Raised grip rib');
 const leverTouch=v(.031,.046,.265);
 // Exact upper face lookup: x/z interpolation on deformed upholstery TRiangles.
 // X/Z topology never changes, so the candidate index is built just once.
 function topSampler(mesh){let geo=mesh.geometry,attr=geo.attributes.position,ix=geo.index,tab=new Map(),step=.021,faces=ix?ix.count:attr.count;
  const id=(x,z)=>Math.floor(x/step)+','+Math.floor(z/step);
  for(let j=0;j<faces;j+=3){let a=ix?ix.getX(j):j,b=ix?ix.getX(j+1):j+1,c=ix?ix.getX(j+2):j+2;let ax=attr.getX(a),az=attr.getZ(a),bx=attr.getX(b),bz=attr.getZ(b),cx=attr.getX(c),cz=attr.getZ(c),den=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(den)<1e-11)continue;let rec=[a,b,c,ax,az,bx,bz,cx,cz,den];for(let i=Math.floor(Math.min(ax,bx,cx)/step);i<=Math.floor(Math.max(ax,bx,cx)/step);i++)for(let k=Math.floor(Math.min(az,bz,cz)/step);k<=Math.floor(Math.max(az,bz,cz)/step);k++){let key=i+','+k;if(!tab.has(key))tab.set(key,[]);tab.get(key).push(rec)}}
  return (X,Z)=>{let x=X-mesh.position.x,z=Z-mesh.position.z,top=-Infinity;for(let [a,b,c,ax,az,bx,bz,cx,cz,den] of (tab.get(id(x,z))||[])){let u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/den,w=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/den,vv=1-u-w;if(u>=-.00001&&w>=-.00001&&vv>=-.00001)top=Math.max(top,attr.getY(a)*u+attr.getY(b)*w+attr.getY(c)*vv)}return top+mesh.position.y+lift.position.y}}
 const actualTop=topSampler(seat);
 function update(h,pull,unload=0,catchAmount=0){load=1-unload;if(Math.abs(load-previousLoad)>.003){ds();previousLoad=load}lift.position.y=h;lever.rotation.x=-.161*pull;let hi=h-.071;let lo=.145;gas.position.y=(hi+lo)/2;gas.scale.y=Math.max(.02,(hi-lo)/.20);root.updateMatrixWorld(true)}
 return{root,lift,seat,pan,back,bracket,leverParts,lever,pad,update,leverContact:()=>lever.localToWorld(leverTouch.clone()),physicalTop:actualTop}}
