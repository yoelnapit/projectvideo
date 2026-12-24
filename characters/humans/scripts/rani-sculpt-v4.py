import bpy as B, math, os,sys, random
from math import sin,cos,pi,exp,sqrt
from mathutils import Vector as V
from pathlib import Path
D=Path(__file__).resolve().parent
B.ops.wm.read_factory_settings(use_empty=True)
S=B.context.scene
C=B.data.collections.new('RANI | Air mail')
S.collection.children.link(C)
random.seed(19)
def color(h):
 return tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))+(1,)
def mat(name,h,r=.48,m=0,grain=0):
 a=B.data.materials.new(name);a.diffuse_color=color(h);a.use_nodes=True
 t=a.node_tree;p=t.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=color(h);p.inputs['Roughness'].default_value=r;p.inputs['Metallic'].default_value=m
 if grain:
  n=t.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=grain;n.inputs['Detail'].default_value=2;n.location=(-620,0)
  b=t.nodes.new('ShaderNodeBump');b.inputs['Strength'].default_value=.24;b.inputs['Distance'].default_value=.002;b.location=(-340,0)
  t.links.new(n.outputs['Fac'],b.inputs['Height']);t.links.new(b.outputs[0],p.inputs['Normal'])
 return a
skin=mat('Honey','bf6948',.52,0,165)
skin.node_tree.nodes['Principled BSDF'].inputs['Subsurface Weight'].default_value=.07
lip=mat('Coral','a13832');dark=mat('Espresso','321623');hair=mat('Mahogany','321926',.34);tint=mat('Chestnut','51232a',.38);glint=mat('Cinnamon','77382f',.39)
jacket=mat('Flight twill','136061',.63,0,160);rib=mat('Storm rib','123941',.72,0,120);aqua=mat('Seam','3c8b83',.53);pant=mat('Indigo denim','293044',.68,0,180)
rust=mat('Persimmon','d7421b',.61,0,105);sun=mat('Saffron','ff9728');milk=mat('Canvas','ffdda1',.65,0,95)
brass=mat('Brushed brass','ee9841',.29,.73,90);boot=mat('Oxblood','642c25',.41,0,60);sole=mat('Sole','291d29',.62);glass=mat('Petrol lens','124351',.16,.55)
white=mat('Ivory','ffedda',.29);iris=mat('Amber','84401a',.24);black=mat('Pupil','130d17',.19);spark=mat('Catchlight','ffffff',.18)
spark.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value=(1,1,1,1);spark.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=1.8
def mesh(name,P,F,M,sub=0):
 g=B.data.meshes.new(name);g.from_pydata(P,[],F);g.update();o=B.data.objects.new(name,g);C.objects.link(o);g.materials.append(M)
 for f in g.polygons:f.use_smooth=True
 if sub:
  mod=o.modifiers.new('Silk','SUBSURF');mod.levels=mod.render_levels=sub
 return o
def links(n,k):
 return [(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(k-1) for j in range(n)]+[tuple(reversed(range(n))),tuple(range(n*(k-1),n*k))]
def loft(name,rows,M,W=None,n=40,sub=2):
 P=[]
 for row in rows:
  z,w,d,y,x=(list(row)+[0,0])[:5]
  for i in range(n):
   a=2*pi*i/n;p=V((x+w*sin(a),y-d*cos(a),z))
   if W:W(p,a)
   P.append(p)
 return mesh(name,P,links(n,len(rows)),M,sub)
def ball(name,p,size,M,rot=(0,0,0),n=24):
 rows=[]
 for j in range(17):
  t=(j/16-.5)*3.137
  rows.append((size[2]*sin(t),size[0]*cos(t),size[1]*cos(t)))
 o=loft(name,rows,M,n=n,sub=0);o.location=p;o.rotation_euler=rot;return o
def tube(name,path,r,M,n=10,sub=2):
 P=[];axis=None
 for i,p in enumerate(path):
  v=(V(path[min(i+1,len(path)-1)])-V(path[max(i-1,0)])).normalized()
  if axis is None:axis=v.orthogonal().normalized()
  axis=(axis-v*axis.dot(v)).normalized();b=v.cross(axis)
  R=r if isinstance(r,(float,int)) else r[i]
  for j in range(n):
   a=j*2*pi/n;P.append(V(p)+R*(axis*cos(a)+b*sin(a)))
 return mesh(name,P,links(n,len(path)),M,sub)
def ring(name,x,y,z,w,d,r,M,tilt=0):
 return tube(name,[(x+w*sin(i*pi/24),y-d*cos(i*pi/24),z+tilt*cos(i*pi/24)) for i in range(-1,50)],r,M,8,1)
def bell(u):return exp(-u*u)
def headwarp(p,a):
 x,y,z=p;u=abs(x)
 p.y-=max(0,cos(a))*(.055*bell((u-.27)/.15)*bell((z-3.08)/.119)-.036*bell((u-.202)/.136)*bell((z-3.238)/.119)+.036*bell((z-3.40)/.055)+.074*bell(x/.080)*bell((z-3.089)/.059)+.038*bell(x/.057)*bell((z-3.16)/.133)+.028*bell((u-.05)/.032)*bell((z-3.075)/.029)+.018*bell(x/.14)*bell((z-3.002)/.049))
 if z>3.48:
  f=max(0,cos(a))
  bottom=2.941+.577*f**.48+.055*sin(3*a)*f
  p.y+=.046*f*f*min(1,max(0,(z-bottom+.028)/.06))
 h=z-(2.99+.035*(x/.134)**2)
 if y<0 and u<.155:
  p.y-=bell((x/.118)**2)*(.010*bell((h-.009)/.010)+.012*bell((h+.014)/.013)-.006*bell(h/.005))
rows=[(2.823,.04,.06,-.164),(2.845,.14,.17,-.133),(2.91,.26,.263,-.083),(3.015,.393,.348,-.025),(3.122,.461,.395,.001),(3.25,.485,.428,.014),(3.42,.48,.435,.021),(3.56,.432,.4,.026),(3.71,.28,.28,.02),(3.77,.04,.05)]
def dense(rows,k):
 out=[]
 for i in range(len(rows)-1):
  for j in range(k):
   t=j/k
   out.append(tuple(b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a))) for a,b,c,d in zip(rows[max(0,i-1)],rows[i],rows[i+1],rows[min(i+2,len(rows)-1)])))
 return out+[rows[-1]]
face=loft('Rani | face',dense(rows,11),skin,headwarp,144,1)
B.context.view_layer.update()
from mathutils.bvhtree import BVHTree
facemap=BVHTree.FromObject(face,B.context.evaluated_depsgraph_get())
def surface(x,z):
 return facemap.ray_cast(V((x,-1,z)),V((0,1,0)))[0].y
def patch(name,fn,mat,N=48,K=8):
 P=[fn(i/N,j/K) for j in range(K+1) for i in range(N+1)]
 F=[(b,b+1,b+N+2,b+N+1) for j in range(K) for i in range(N) for b in [j*(N+1)+i]]
 return mesh(name,P,F,mat)
loft('Neck',[(2.43,.18,.17),(2.62,.141,.139),(2.85,.133,.134),(3,.2,.16)],skin)
for s in [-1,1]:
 def ear(u,v,h):
  return (s*(.48+.75*u+.66*h),-.052+.66*u-.75*h,3.118+v)
 P=[]
 for r,h in [(.01,-.066),(.8,-.049),(1,-.016),(1,.018),(.88,.043),(.73,.042),(.65,.012),(.47,.003),(.21,.003),(.01,.004)]:
  for j in range(48):
   t=s*j*pi/24;v=r*.126*sin(t)
   P.append(ear(r*.083*cos(t)*(1+v*2)+.19*v,v,h))
 mesh('Ear | helix',P,links(48,10),skin,2)
 tube('Antihelix',[ear(u,v,.022) for u,v in [(-.03,-.049),(.017,-.018),(.029,.014),(.009,.061),(-.026,.064)]],[.002,.013,.014,.011,.002],skin)
 ball('Lobe',ear(-.022,-.087,.012),(.042,.036,.047),skin)
 ball('Stud',ear(-.024,-.091,.05),(.025,.025,.025),brass)
 ball('Turquoise',ear(-.024,-.091,.067),(.016,.016,.016),glass)
 def line(name,pts,r,m):return tube(name,[(s*x,y,z) for x,y,z in pts],r,m)
 def eyeY(x,z):
  a=(abs(x)-.202)/.123
  b=(z-3.229-.007*a)/(.108 if z>3.229+.007*a else .096)
  return surface(x,z)-.0015-.036*max(0,1-a*a-b*b)
 def globe(t,r):
  a=cos(2*pi*t)*r;b=sin(2*pi*t)*r
  x=s*.202+.123*a;z=3.229+.007*s*a+b*(.108 if b>0 else .096)
  return x,eyeY(x,z),z
 patch('Eye',lambda t,r:globe(1-t,r),white,80,16)
 def disc(name,x,z,w,h,dep,m):
  def point(t,r):
   a=x+w*r*cos(2*pi*t);b=z-h*r*sin(2*pi*t)
   return a,eyeY(a,b)-dep,b
  patch(name,point,m,56,10)
 disc('Iris rim',s*.194,3.228,.077,.086,.001,dark)
 disc('Amber',s*.194,3.228,.070,.08,.0019,iris)
 disc('Pupil',s*.194,3.232,.052,.062,.0028,black)
 for dx,dz,r in [(-.022,.038,.014),(.027,-.03,.005)]:disc('Gleam',s*.194+dx,3.228+dz,r,r,.004,spark)
 tube('Upper lid',[globe(i/60,1) for i in range(31)],[.002+.007*sin(pi*i/30) for i in range(31)],dark,8,1)
 tube('Lower lid',[globe(.5+i/60,1) for i in range(31)],[.001+.004*sin(pi*i/30) for i in range(31)],skin,8,1)
 line('Brow',[(.089,-.43,3.412),(.124,-.43,3.43),(.21,-.404,3.456),(.28,-.36,3.452),(.341,-.303,3.405)],[.009,.024,.025,.019,.002],hair)
 for x,z in [(.23,3.077),(.263,3.064),(.28,3.092),(.301,3.077),(.245,3.10)]:
  B.context.view_layer.update()
  ok,pt,_,_=face.ray_cast(V((s*x,-1,z)),V((0,1,0)))
  if ok:ball('Freckle',pt,(.007,.002,.006),boot,n=10)
def mouth(t,r):
 u=2*t-1;x=.133*u
 z=2.99+.035*u*u+(r-.52)*.010*(1-u*u)**.52
 return x,surface(x,z)-.0009,z
patch('Smile crease',mouth,dark,80,6)
def vermilion(t,r):
 u=t*2-1;x=.105*u
 z=2.99+.035*(x/.134)**2-(.004+.017*(1-r))*(1-u*u)
 return x,surface(x,z)-.00055,z
patch('Lip tint',vermilion,lip,64,8)
# Swept side part and layered nape
P=[]
for i in range(28):
 t=i/27
 for j in range(112):
  a=2*pi*j/112;f=max(0,cos(a))
  low=2.941+.577*f**.48+(.038*sin(7*a)+.025*cos(13*a)+.036*cos(21*a))*(1-f)**7+.055*sin(3*a)*f
  b=math.asin((low-3.32)/.54);b+=t*(1.57-b)
  r=cos(b)*(1+.012*sin(28*a+7*t)+.019*sin(15*a+5*t)+(.162+.017*sin(31*a+4*t))*(1-f)**5*bell((t-.12)/.19))
  P.append((.54*sin(a)*r-.058*t,.06-.512*cos(a)*r,3.32+.54*sin(b)))
mesh('Hair | cropped waves',P,links(112,28)[:-2],hair,1)
def lock(points,r,m):
 tube('Sweep',points,r,m,16)
 for k in range(5):
  u=(k-2)*.31
  path=[(x,y-w*sqrt(1-u*u),z+u*w) for (x,y,z),w in zip(points,r)]
  tube('Silk thread',path,[v*.012 for v in r],glint if k==1 else tint,5,2)
for i in range(4):
 lock([(.223,-.299,3.566+i*.015),(.076,-.39+i*.016,3.55+i*.017),(-.146,-.395+i*.013,3.514+i*.025),(-.329,-.309+i*.015,3.465+i*.038),(-.493,-.196,3.36+i*.047),(-.503,-.137,3.231+i*.049)],[.002,.038,.042,.041,.031,.002],hair if i%2==0 else tint)
for s in [-1,1]:
 for j in range(2):
  lock([(s*.354,-.149+j*.152,3.59),(s*.457,-.14+j*.135,3.416),(s*.487,-.132+j*.131,3.28),(s*.453,-.105+j*.117,3.12)],[.048,.072,.038,.001],hair)

B.context.view_layer.update()
cap=C.objects['Hair | cropped waves'].evaluated_get(B.context.evaluated_depsgraph_get())
center=V((0,.052,3.32))
scalp=BVHTree.FromObject(C.objects['Hair | cropped waves'],B.context.evaluated_depsgraph_get())
def shell(a,b,off):
 d=V((sin(a)*cos(b),-cos(a)*cos(b),sin(b)))
 hit=scalp.ray_cast(center+d,-d)[0]
 return center+d*((hit-center).length+off)
def belt(t,r):
 a=.81+t*(2*pi-1.62)
 return shell(a,.663+.293*cos(a)+.121*(r-.5),.014)
strap=patch('Leather band',belt,boot,160,6)
strap.modifiers.new('Leather thickness','SOLIDIFY').thickness=.012
for k in [.06,.94]:tube('Strap stitch',[belt(i/140,k) for i in range(141)],.003,brass,6,1)
for s in [-1,1]:
 def g(x,z,off):
  d=V((s*.17,-.296,.422)).normalized()
  right=V((.296,s*.17,0)).normalized()
  up=d.cross(right)
  p=(d*.536+right*x+up*z).normalized()
  return center+p*(.56+off-.04*p.x-.018*p.x*p.x)
 for rad,depth,M in [(.148,.014,boot),(.136,.024,brass),(.12,.028,sole),(.11,.033,glass)]:
  def lens(t,r):
   return g(rad*r*cos(2*pi*t),-.85*rad*r*sin(2*pi*t),depth+.009*(1-r*r))
  layer=patch('Aviator',lens,M,72,14)
  import bmesh
  bm=bmesh.new();bm.from_mesh(layer.data)
  bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00001)
  bm.to_mesh(layer.data);bm.free();layer.data.update()
  layer.modifiers.new('Inset','SOLIDIFY').thickness=.012
 for radius,depth,wire in [(.133,.025,.006),(.11,.034,.004)]:
  tube('Bezel',[g(radius*cos(j*pi/32),radius*.85*sin(j*pi/32),depth) for j in range(-1,66)],wire,brass,8,1)
 anchor=g(s*.14,0,.021)
 end=belt(.011 if s>0 else .989,.5)
 tube('Hinge',[anchor,anchor.lerp(end,.5)+V((s*.006,-.017,.012)),end],.019,boot)
 ball('Rivet',anchor,(.018,.018,.018),brass)
tube('Bridge',[shell(.23*i/12,.947+.042*cos(i*pi/24),.043) for i in range(-12,13)],.013,brass)
from mathutils.bvhtree import BVHTree
B.context.view_layer.update()
dg=B.context.evaluated_depsgraph_get()
def tree(obj):
 a=obj.evaluated_get(dg)
 return BVHTree.FromPolygons([a.matrix_world@v.co for v in a.data.vertices],[p.vertices[:] for p in a.data.polygons])
hairparts=[tree(a) for a in C.objects if a.name.startswith(('Hair','Sweep','Silk thread'))]
for obj in C.objects:
 if obj.name.startswith(('Aviator','Bezel','Bridge','Hinge','Rivet')):
  b=tree(obj)
  if any(b.overlap(h) for h in hairparts):raise ValueError('HAIR HIT '+obj.name)
for obj in C.objects:
 if not obj.parent and obj.name!='Neck':obj.location.z-=.075
# Jacket with eased waistband
def folds(p,a):
 z=p.z;p.y-=(.013*sin(48*z+3*sin(a))+.007*cos(83*z-4*a))*bell((z-1.844)/.142)
loft('Bomber',[(1.66,.32,.211),(1.74,.351,.235),(1.80,.387,.258),(1.91,.361,.247),(2.06,.33,.224),(2.27,.396,.27),(2.395,.392,.225),(2.465,.329,.187),(2.51,.152,.15)],jacket,folds,64)
loft('Knit waistband',[(1.611,.319,.21),(1.62,.359,.24),(1.72,.367,.242),(1.74,.34,.229)],rib)
for z in (1.641,1.668):ring('Stripe',0,0,z,.36,.24,.006,milk)
tube('Zip',[(0,-.244,1.624),(0,-.247,1.739),(0,-.275,1.815),(0,-.244,2.026),(0,-.278,2.27),(0,-.236,2.4),(0,-.202,2.51)],.014,brass)
# Bias-cut kerchief, rolled edges with diagonal folds
def fabric(a,t):
 f=max(0,cos(a));dip=bell((sin(a)+.21)/.38)*f
 h=2.452-.163*dip+.024*sin(2*a)
 z=h+(2.64+.023*sin(a+.4)-h)*t
 u=t+.16*sin(a*2-.43)+.045*sin(3*a+t*3)
 r=.009*sin(u*13)+.004*cos(u*21)+.008*cos(7*a+5*t)
 return ((.302-.126*t+r)*sin(a),-(.235-.061*t+r+.044*dip*(1-t)+.022*f**2*(1-t))*cos(a)-.008+.022*dip*(1-t),z)
def cloth(name,p,n,k):
 o=mesh(name,p,links(n,k)[:-2],rust,2)
 mod=o.modifiers.new('Folded hem','SOLIDIFY');mod.thickness=.009;mod.offset=0
 return o
cloth('Silk kerchief',[fabric(i*pi/48,j/30) for j in range(31) for i in range(96)],96,31)
for t,M,w in [(.014,rust,.006),(.067,sun,.003),(.976,rust,.006)]:
 tube('Hem',[fabric(i*pi/64,t) for i in range(-1,130)],w,M,6,1)
for s in [-1,1]:
 tube('Pocket welt',[(s*.187,-.23,1.8),(s*.24,-.196,1.887),(s*.296,-.139,1.968)],.019,rib)
 tube('Pocket stitch',[(s*.178,-.236,1.8),(s*.231,-.201,1.887),(s*.29,-.145,1.968)],.005,aqua)
 P=[]
 for i in range(17):
  t=i/16
  for j in range(24):
   a=j*pi/12;u=sin(a)
   P.append((s*(.061+.125*t+.059*u),.174+.124*sin(t*2.15)+.012*sin(5*u+t)-.009*cos(a),2.571-t*(.399+.045*s)+.054*u*t))
 cloth('Scarf tail',P,24,17)
ball('Badge',(.185,-.24,2.264),(.094,.017,.089),rib,(0,0,.31))
for s in [-1,1]:
 tube('Wing',[(.185,-.267,2.237),(.185+s*.032,-.266+s*.012,2.284),(.185+s*.072,-.268+s*.025,2.292)],[.007,.018,.003],sun)
# Legs and boots
for s in [-1,1]:
 def piece(name,rows,m,warp=None):return loft(name,[(z,w,d,y,s*x) for z,w,d,y,x in rows],m,warp)
 piece('Jodhpurs',[(.326,.117,.117,0,.235),(.49,.132,.135,0,.239),(.53,.159,.161,0,.232),(.57,.135,.142,0,.229),(.641,.161,.156,.018,.226),(.795,.142,.162,0,.22),(.86,.165,.18,-.023,.218),(.922,.142,.172,-.019,.217),(1.06,.179,.184,0,.209),(1.356,.207,.216,.008,.191),(1.56,.211,.223,.005,.167),(1.71,.154,.201,0,.149),(1.76,.071,.122,0,.151)],pant)
 piece('Boot sole',[(.001,.148,.274,-.079,.24),(.012,.178,.31,-.079,.24),(.064,.178,.309,-.079,.24),(.073,.17,.3,-.079,.24)],sole)
 piece('Boot leather',[(.066,.173,.301,-.079,.24),(.113,.176,.301,-.079,.24),(.17,.169,.29,-.075,.24),(.21,.162,.244,-.037,.24),(.278,.145,.155,.007,.24),(.358,.148,.145,.003,.24),(.434,.16,.158,0,.24),(.462,.149,.145,0,.24)],boot)
 ring('Welt',s*.24,-.079,.076,.172,.301,.009,sun)
 ring('Boot cuff',s*.24,0,.442,.153,.151,.02,sole)
 for j in range(4):
  z=.225+j*.05;y=[-.256,-.185,-.157,-.155][j]
  tube('Laces',[(s*.24-.075,y+.027,z),(s*.24,y-.02,z+.014),(s*.24+.075,y+.027,z+.025)],.009,milk)
 piece('Sleeve',[(1.55,.084,.083,-.098,.582),(1.63,.105,.113,-.087,.575),(1.69,.134,.137,-.067,.56),(1.74,.108,.12,-.052,.55),(1.8,.145,.147,-.037,.542),(1.936,.13,.14,0,.51),(2.002,.144,.148,.01,.487),(2.063,.129,.142,0,.478),(2.304,.167,.176,0,.401),(2.412,.129,.146,.003,.344),(2.441,.045,.089,0,.301)],jacket)
 piece('Cuff',[(1.512,.088,.092,-.103,.59),(1.53,.101,.108,-.098,.588),(1.633,.111,.12,-.082,.572),(1.644,.099,.104,-.08,.57)],rib)
 for z in [1.556,1.58]:ring('Cuff trim',s*.584,-.095,z,.103,.112,.005,milk)
 for z in [2.105,2.151]:ring('Squadron',s*(.468-(z-2.1)*.27),0,z,.142,.15,.014,sun)
 hand=[piece('Palm',[(1.302,.024,.061,-.143,.628),(1.347,.051,.114,-.132,.628),(1.402,.064,.112,-.125,.619),(1.494,.061,.073,-.108,.591),(1.566,.064,.075,-.098,.589)],skin)]
 for j,L in enumerate([.163,.188,.169,.128]):
  x=.626;y=-.21+.052*j
  hand.append(tube('Finger',[(s*x,y,1.383),(s*(x+.009),y,1.324),(s*(x+.004),y-.009,1.32-.51*L),(s*(x-.034),y-.023,1.328-L),(s*(x-.04),y-.024,1.326-L)],[.029,.027,.024,.02,.006],skin))
 hand.append(tube('Thumb',[(s*.607,-.162,1.469),(s*.584,-.209,1.403),(s*.554,-.247,1.36),(s*.548,-.268,1.296),(s*.554,-.267,1.282)],[.046,.049,.038,.029,.009],skin))
 B.ops.object.select_all(action='DESELECT')
 for o in hand:o.select_set(True)
 B.context.view_layer.objects.active=hand[0];B.ops.object.join()
 o=hand[0];o.modifiers.clear();o.data.remesh_voxel_size=.006;B.ops.object.voxel_remesh()
 for f in o.data.polygons:f.use_smooth=True
 mod=o.modifiers.new('Soft knuckles','SMOOTH');mod.iterations=5
S.render.engine='CYCLES';S.cycles.samples=3;S.cycles.use_denoising=True;S.cycles.max_bounces=3
S.render.resolution_percentage=100;S.render.resolution_x=400;S.render.resolution_y=560
S.world=B.data.worlds.new('Dusk');S.world.color=(.18,.2,.29)
S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
def aim(o,p):o.rotation_euler=(V(p)-o.location).to_track_quat('-Z','Y').to_euler()
def light(pos,power,size,c):
 B.ops.object.light_add(type='AREA',location=pos);o=B.context.object;o.data.energy=power;o.data.shape='DISK';o.data.size=size;o.data.color=c;aim(o,(0,0,2))
light((-3,-4,5.6),520,3.5,(1,.79,.6));light((3,-2,3.5),210,3,(.59,.78,1));light((1.7,2,4.2),760,2,(1,.53,.23))
B.ops.mesh.primitive_plane_add(size=200,location=(0,0,0));floor=B.context.object;floor.data.materials.append(mat('Backdrop','243644',.88))
B.ops.object.camera_add();cam=B.context.object;S.camera=cam;cam.data.type='ORTHO'
def pose(angle):
 a=math.radians(angle);cam.location=(7*sin(a),-7*cos(a),3.08);aim(cam,(0,0,1.95));cam.data.ortho_scale=4.36
pose(0)
args=sys.argv[sys.argv.index('--')+1:]
final='final' in args
if final:
 S.render.resolution_x=768;S.render.resolution_y=1024;S.cycles.samples=12
 B.ops.object.select_all(action='DESELECT')
 for obj in C.objects:obj.select_set(True)
 root=B.data.objects.new('Rani | 170 cm',None);C.objects.link(root)
 for obj in C.objects:
  if obj!=root and not obj.parent:obj.parent=root
 root.select_set(True)
 S.unit_settings.scale_length=.45
 B.context.view_layer.objects.active=root
 B.context.preferences.filepaths.save_version=0
 B.ops.wm.save_as_mainfile(filepath=str(D/'out/Rani.blend'))
 root.scale=(.45,)*3
 B.context.view_layer.update()
 B.ops.export_scene.gltf(filepath=str(D/'out/Rani.glb'),use_selection=True,export_apply=True,export_format='GLB',export_animations=False)
 root.scale=(1,)*3
for angle in ([12,89,0,45,90,180] if final else [12,-90]):
 pose(angle)
 if angle in (12,89) or not final:
  aim(cam,(0,0,3.035));cam.data.ortho_scale=1.93
 S.render.filepath=str(D/('out' if final else 'work')/f'Rani-{angle}.png')
 B.ops.render.render(write_still=True)

