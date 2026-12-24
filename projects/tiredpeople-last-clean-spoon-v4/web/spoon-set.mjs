
export function furnish(T,h){
 const {v,mat,group,mesh,box,sp,cy,tube,rod,textu,nTex,S,rnd,record}=h;
 const clay=mat('#dea381',.84,{map:nTex('#e6cfb2')}),ty=[clay,mat('#ca936e',.84,{map:nTex('#dfc2a3')}),mat('#dcb397',.84,{map:nTex('#e4caba')}),mat('#c18f78',.84,{map:nTex('#e7cdb9')})];
 const oak=mat('#d5a376',.72,{map:nTex('#cda07a',true)}),beam=mat('#8b614c',.79,{map:nTex('#c99a72',true)}),heart=mat('#b9906c',.83,{map:nTex('#d5b492',true)});
 const sage=mat('#7c9f92',.84,{map:nTex('#ccbba0',true)}),dark=mat('#526b65',.86,{map:nTex('#cbb790',true)}),ivory=mat('#eed9b6',.85,{map:nTex('#e8d8c2')});
 const brass=mat('#997451',.37,{metalness:.58}),steel=mat('#b2c3c1',.33,{metalness:.52}),black=mat('#2d4141',.67);
 const lin=mat('#e3bd98',.95,{map:nTex('#e3ceac',true)}),linen=mat('#c09e83',1,{map:nTex('#dec9aa')});
 box(5.38,.076,4.38,heart,0,-.048,.27,S,0);
 for(let z=-5;z<8;z++)for(let x=-6;x<7;x++){const o=box(.428,.013,.430,ty[Math.floor(rnd()*ty.length)],x*.442,-.0075,z*.441-.018);o.rotation.y=(rnd()-.5)*.0018;}
 const wall=mat('#eddac2',.92,{map:nTex('#dcd2bc')});
 const wx=-1.36;box(5.4,.88,.110,wall,0,.44,wx,S,0);box(5.4,.77,.110,wall,0,2.39,wx,S,0);
 box(1.4,1.37,.110,wall,-1.93,1.557,wx,S,0);box(2.54,1.37,.110,wall,1.505,1.557,wx,S,0);
 box(.114,2.8,4.35,wall,-2.57,1.4,.34,S,0);
 const win=group(-.493,1.52,wx+.073);
 for(const x of [-.79,.79])box(.075,1.20,.076,oak,x,0,0,win);
 for(const y of [-.56,.56])box(1.604,.078,.080,oak,0,y,0,win);
 box(1.63,.066,.158,heart,0,-.579,.020,win);box(.035,1.114,.055,ivory,0,0,.01,win);
 box(1.5,.023,.056,ivory,0,.074,.01,win);
 for(const x of [-1.743,1.388]){const board=box(.454,.036,.169,oak,x,1.45,-1.249);
   for(let j=0;j<4;j++){const m=mat(['#d1ae8d','#b5bca2','#b99c7d','#899f8b'][j],.65);
    const b=cy(.041,.034,.106+(.015*j),m,x+(j-1.5)*.094,1.53+.007*j,-1.235);cy(.047,.047,.009,dark,b.position.x,b.position.y+.052+.007*j,b.position.z);
   }
 }
 const kitchenZ=-.757, dz=-.432, counterY=.843;
 const base=box(2.29,.75,.564,dark,.435,.397,kitchenZ);
 // Counter remains solid except through the open sink basin cutout.
 const tops=[
  box(1.418,.055,.648,ivory,-.025,.815,kitchenZ),
  box(.614,.055,.164,ivory,.995,.815,-.51),
  box(.614,.055,.104,ivory,.995,.815,-1.04),
  box(.277,.055,.648,ivory,1.44,.815,kitchenZ)
 ];tops.forEach((p,i)=>record(p,'counter section '+i));
 for(const x of [-.389,.18,.746,1.302]){
  box(.543,.489,.042,sage,x,.339,-.459);
  box(.471,.414,.021,dark,x,.339,-.436,.0||S,.010);
  box(.448,.390,.023,sage,x,.339,-.426,S,.008);
  box(.141,.017,.027,brass,x+.075,.515,-.404);
  if(x!==.18){
    box(.543,.128,.045,sage,x,.694,-.452);
    box(.146,.014,.027,brass,x+.057,.694,-.419);
  }
 }
 box(2.306,.052,.063,heart,.45,.056,-.46);
 box(2.297,.011,.024,beam,.44,.778,-.423);
 // The drawer is an actual rigid assembly, with a removable utensil organizer and a distinct empty spoon well.
 const drawer=group(.18,.699,dz);
 const drawerDepth=.371;
 box(.539,.131,.039,sage,0,0,.007,drawer);
 box(.479,.087,.015,dark,0,0,.025,drawer,.008);
 box(.452,.071,.019,sage,0,0,.028,drawer,.009);
 const dFloor=box(.457,.024,drawerDepth,oak,0,-.041,-.181,drawer,.006);record(dFloor,'moving drawer floor');
 for(const x of [-.229,.229])box(.022,.074,drawerDepth,oak,x,-.004,-.178,drawer,.005);
 box(.458,.075,.021,oak,0,-.002,-.365,drawer);
 const tray=box(.404,.012,.331,lin,0,-.024,-.177,drawer);
 for(const x of [-.198,-.097,.025,.117,.199])box(.010,.034,.326,oak,x,-.003,-.177,drawer,.004);
 for(const z of [-.34,-.019])box(.407,.034,.010,oak,0,-.003,z,drawer,.004);
 const handlePts=[[-.074,.002,.030],[-.069,.002,.054],[-.053,.002,.075],[-.031,.002,.078],[.030,.002,.078],[.053,.002,.074],[.069,.002,.055],[.074,.002,.030]];
 tube(handlePts,.0096,brass,drawer);for(const x of [-.071,.071])sp(.012,brass,x,.002,.034,drawer).scale.set(1,.85,.65);
 // Used dishes remain recessed in a visible sink; the spoon protrudes from the front saucer, not detached.
 const sink=group(.984,.760,-.767);
 box(.597,.018,.449,steel,0,.071,0,sink,.022);
 box(.548,.016,.399,mat('#596c6e',.47,{metalness:.43}),0,.080,0,sink,.019);
 box(.516,.016,.367,black,0,.081,0,sink,.016);
 box(.486,.013,.334,steel,0,.086,0,sink,.012);
 box(.455,.010,.301,black,0,.091,0,sink,.012);
 cy(.035,.047,.038,steel,-.03,.111,-.182,sink);
 tube([[-.03,.112,-.181],[-.03,.251,-.186],[-.03,.358,-.182],[-.03,.396,-.122],[-.03,.361,-.080],[-.03,.320,-.078]],.0155,steel,sink);
 rod(v(.019,.151,-.152),v(.085,.166,-.148),.006,brass,sink);
 const dishM=mat('#dfd5b6',.44), emerald=mat('#86a698',.44),faint=mat('#7f5140',.92),oil=mat('#875e3f',.51);
 function plateGeometry(r){
   return new T.LatheGeometry([[0,0],[r*.38,0],[r*.54,.003],[r*.75,.013],[r*.94,.021],[r,.028],[r,.032],[r*.95,.030],[r*.74,.022],[r*.56,.012],[0,.012]].map(c=>new T.Vector2(...c)),40);
 }
 const stackRest=v(-.099,.166,-.093), spoonRest=v(-.010,.174,.184);
 const island=group(-.982,.536,.587);island.rotation.y=-2.34;
 box(.342,.032,.323,heart,-.103,.128,.028,island,.008);
 const stack=group(...stackRest.toArray(),island),plates=[];
 // The ridged drain pad is real support, with its rear edge below the stack pivot.
 const pad=box(.330,.018,.310,mat('#606e64',.86),-.103,.153,.026,island,.013);
 for(const x of [-.242,-.202,-.162,-.122,-.082,-.042,-.002,.038])
  box(.003,.004,.258,mat('#9dad9f',.78),x,.162,.028,island,.002);
 for(let i=0;i<3;i++){
   const g=group(.011*i,.023*i,.116-.009*i,stack);
   g.userData.base=g.position.clone();plates.push(g);
   g.rotation.set(.007*i,.018*i,-.013*i);
   mesh(plateGeometry(.145-i*.013),i===1?emerald:dishM,0,0,0,g);
   for(let j=0;j<8;j++){const x=(rnd()-.5)*.112,z=(rnd()-.5)*.125;
    const a=sp(.007+rnd()*.008,j%3?faint:oil,x,.0138,z,g);a.scale.set(1,.055,.38+rnd()*.68);a.rotation.y=rnd()*3.14;
   }
   if(i===2){
       const a=sp(.016,oil,.026,.014,-.012,g);a.scale.set(1.64,.032,.51);a.rotation.y=.38;
       const b=sp(.012,faint,.037,.014,.005,g);b.scale.set(1.51,.045,.40);b.rotation.y=-.53;
   }
 }
 const dirty=group(...spoonRest.toArray(),island);dirty.rotation.set(-.081,-.258,-.044,'YXZ');
 const spoonSilver=mat('#e4e0d0',.23,{metalness:.34,emissive:'#44423c',emissiveIntensity:.17});const spoonH=box(.017,.006,.139,spoonSilver,0,.001,.032,dirty,.0045);
 sp(.0115,spoonSilver,0,0,.098,dirty).scale.set(.91,.26,1.22);
 const spoon=(m)=>{
  const xy=[],idx=[],r=32;
  for(let ri=0;ri<=8;ri++){
   const u=ri/8;
   for(let i=0;i<r;i++){const a=i/r*Math.PI*2;xy.push(Math.cos(a)*.0279*u,.0098*u*u,Math.sin(a)*.040*u-.069);}
  }
  for(let k=0;k<8;k++)for(let j=0;j<r;j++){const a=k*r+j,b=k*r+(j+1)%r,c=a+r,d=b+r;idx.push(a,c,b,c,d,b);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xy,3));g.setIndex(idx);g.computeVertexNormals();
  return mesh(g,m,0,0,0,dirty);
 };
 const spoonCup=spoonSilver.clone();spoonCup.side=T.DoubleSide;const scoop=spoon(spoonCup);
 for(let i=0;i<11;i++){
  const x=(i<5?-.009:.005)+(rnd()-.5)*.024,z=-.073+(rnd()-.5)*.052;
  const d=sp(.005+rnd()*.0032,i%2?faint:oil,x,.003+(x/.027)**2*.012+((z+.069)/.036)**2*.006,z,dirty);
  d.scale.set(1,.16,.62+rnd()*.55);
 }
 const cup=cy(.048,.041,.082,emerald,.191,.137,.020,sink);cup.rotation.z=.39;
 tube([[.218,.175,.014],[.257,.174,.014],[.270,.146,.014],[.252,.116,.014],[.219,.115,.014]],.0073,emerald,sink);
 // A low dining table and matching fitted bench, offset from the working aisle.
 const tx=-.616,tz=.731,topY=.649;
 const table=group(tx,0,tz);
 const upper=box(.994,.041,.726,oak,-.076,topY-.0205,0,table,.017);record(upper,'dining tabletop');
 box(.971,.028,.698,beam,-.076,topY-.045,0,table,.018);
 const legs=[];
 for(const x of [-.331,.331])for(const z of [-.239,.239]){
  const g=rod(v(x,.606,z),v(x*1.051,.009,z*1.11),.027,beam,table);g.name='table leg';legs.push(g);
 }
 const trim=box(.898,.053,.018,heart,-.067,.576,.320,table,.005);
 tube([[-.552,.623,.354],[.410,.623,.354]],.0031,oak,table);
 const stool=group(tx,0,.006);
 const seatY=.340;
 const seat=box(.558,.042,.366,oak,0,seatY-.021,-.098,stool,.012);
 for(const x of [-.223,.223])for(const z of [-.144,.136]) rod(v(x,.298,z-.098),v(x*1.08,.005,z*1.16-.098),.022,beam,stool);
 const napkin=group(tx+.137,topY,.511); napkin.rotation.y=-.18;
 box(.105,.005,.149,linen,0,.004,0,napkin,.005);
 for(let x of [-.044,.044])box(.004,.0017,.135,lin,x,.007,0,napkin,.001);
 // Empty napkin is intentionally the only utensil-shaped space by the bowl.
 const linenR=mat('#bc7663',.96,{map:nTex('#e2ba9f')});
 for(let i=0;i<8;i++){const x=-1.401+.09*i;box(.074,.158,.009,linenR,x,.735,-.452).rotation.z=(i-3.5)*.02;}
 const plant=group(1.638,.0,-.817);
 cy(.119,.084,.175,mat('#bd8063',.89),0,.091,0,plant);cy(.122,.121,.031,mat('#d3a481'),0,.177,0,plant);
 for(let i=0;i<6;i++){const end=v((rnd()-.5)*.39,.29+rnd()*.28,(rnd()-.5)*.23);rod(v(0,.16,0),end,.0049,dark,plant);
  for(const j of [0,1]) {const leaf=sp(.08,i%2?sage:mat('#a2aa71'),end.x*(.74+j*.24),end.y*(.84+j*.15),end.z,plant);leaf.scale.set(.99,.19,.53);leaf.rotation.z=(j-.5)*.89;}
 }
 return {drawer,drawerDepth,handle:v(.006,.002,.078),seat,seatY,table:upper,legs,tx,tz,topY,sink:island,kitchenSink:sink,dirty,spoonH,napkin,stack,stackRest,spoonRest,plates,pad,scoop};
}








