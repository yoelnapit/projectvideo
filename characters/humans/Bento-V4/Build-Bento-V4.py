import bpy, math, os, json, hashlib, sys
from math import pi, sin, cos, sqrt, atan2, exp
from mathutils import Vector
from pathlib import Path
from collections import Counter
D=Path(__file__).resolve().parent
SRC=D.parent/'blender'/'Sora.blend'
def h(p): return hashlib.sha256(Path(p).read_bytes()).hexdigest()
source=h(SRC)
v1=D.parent/'Bento'/'Bento.blend'
v1hash=h(v1)
v2=D.parent/'Bento-V2'/'Bento-V2.blend';v2hash=h(v2)
v3=D.parent/'Bento-V3'/'Bento-V3.blend';v3hash=h(v3)
bpy.ops.wm.open_mainfile(filepath=str(SRC))
old=bpy.data.objects['SoraBody']; rig=bpy.data.objects['Sora']
bpy.context.view_layer.objects.active=old
def sr(a):return a/12.92 if a<.04045 else ((a+.055)/1.055)**2.4
def mat(name,col,rough=.85):
 raw=tuple(int(col[i:i+2],16)/255 for i in [0,2,4]);lc=tuple(sr(x) for x in raw)
 m=bpy.data.materials.new(name);m.diffuse_color=(*lc,1);m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*lc,1);bs.inputs['Roughness'].default_value=rough
 return m
fleece=mat('Bento V4 | heather sage knitted body','86967e'); ribM=mat('Bento V4 | bound doubled rib knit','788b74');
inner=mat('Bento | soft hood lining','657763'); pocketM=mat('Bento | patch pocket','7F917A');
sageThread=mat('Bento | workwear topstitch','A4AA91'); cordM=mat('Bento | heather cotton laces','D3C8A6');
metal=mat('Bento | oxidized drawcord eyes','627268',.47); knit=mat('Bento | charcoal wool','42434A');
knitFold=mat('Bento | charcoal rib turnback','353740'); knitLine=mat('Bento | beanie crown seam','494A51'); tagM=mat('Bento | oat label','A89F87');
rm={'OxfordCream','OxfordSeam','SlateVest','SageJacket','SageTrim','WoodButton'}
def digest_preserved_vertices(mesh, skip):
 nms={i:m.name for i,m in enumerate(mesh.data.materials)}
 vs={i for f in mesh.data.polygons if nms[f.material_index] not in skip for i in f.vertices}
 return Counter(tuple(round(a,5) for a in mesh.data.vertices[i].co) for i in vs)
prev=digest_preserved_vertices(old,rm)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_mode(type='FACE');bpy.ops.mesh.select_all(action='DESELECT')
bpy.ops.object.mode_set(mode='OBJECT')
for p in old.data.polygons: p.select=old.material_slots[p.material_index].material.name in rm
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.delete(type='FACE');bpy.ops.object.mode_set(mode='OBJECT')
after=digest_preserved_vertices(old,set())
assert prev==after,(len(prev),len(after),sum((prev-after).values()),sum((after-prev).values()))
old.name='Bento | retained Sora face, hands, pants, boots';rig.name='Bento'
assert set(old.data.shape_keys.key_blocks.keys())=={'Basis','Blink','Smile'}
for m in bpy.data.materials:
 if m.name not in rm:continue
 for i in reversed(range(len(old.material_slots))):
  if old.material_slots[i].material==m: old.active_material_index=i;bpy.ops.object.material_slot_remove()
def clamp(t):return min(1,max(0,t))
def sm(t):return (lambda x:x*x*(3-2*x))(clamp(t))
def lerp(a,b,k):return a+(b-a)*k
# Stable material-defined face selection. All other geometry remains V1-identical.
headm={'FacePeach','Ivory','WarmEspresso','WarmAmberIris','AmberRing','Pupil','Catchlight','LidCrease','WarmBrow','MouthLine','WarmLip'}
chosen={v for f in old.data.polygons if old.material_slots[f.material_index].material.name in headm for v in f.vertices}
# The lower-lid strip shares the SoftPeach material with the hands; include only its orbital region.
for f in old.data.polygons:
 if old.material_slots[f.material_index].material.name=='SoftPeach':
  for i in f.vertices:
   x,y,z=old.data.vertices[i].co
   if .021<abs(x)<.154 and y<-.132 and 1.285<z<1.420:chosen.add(i)
skin_ids={v for f in old.data.polygons if old.material_slots[f.material_index].material.name=='FacePeach' for v in f.vertices}
def bell(a):return exp(-a*a)
def smoothface(co):
 x,y,z=co
 u=abs(x); sg=1 if x>0 else -1
 front=sm((-.008-y)/.134);band=front*sm((z-1.174)/.030)*(1-sm((z-1.479)/.078))
 if band<.00001:return co
 # Keep the open eyes, softly sculpted cheek, and gentle lower lid from Sora.
 # Bento has a soft square jaw, firmer brow, and a slightly longer, more refined nose.
 jaw=bell((z-1.255)/.043)*sm((u-.016)/.151)
 X=x+band*(sg*.0072*jaw-sg*.0045*bell((z-1.383)/.050)*sm((u-.086)/.100))
 Y=y+band*(.006*bell((z-1.342)/.056)*bell((u-.144)/.085)-.0045*jaw)
 Z=z-band*.0045*bell((z-1.220)/.039)
 nose=band*bell(x/.043)*bell((z-1.351)/.066)
 Y-=.0108*nose
 Y+=.0022*band*bell(x/.024)*bell((z-1.315)/.022)
 # Slightly reduce the oversize eye, not the friendly round iris. Same warp for eyelid and eye surfaces.
 du=u-.0816; dz=z-1.354
 orbit=front*exp(-(du/.086)**4-(dz/.056)**4)
 Z+=orbit*(-.058*dz+.050*du+.0008)
 X-=orbit*sg*du*.050
 # Firmer straighter brows, with a softer outer tail.
 brow=front*bell((u-.095)/.070)*bell((z-1.433)/.023)
 Z+=brow*(-.0085+.038*(u-.084))
 # Preserve the clean original smile and keep subtler corners.
 mouth=front*bell((z-1.252)/.017)*bell((x/.072)**2)
 Z+=mouth*(-.0018*min(1.10,(x/.057)**2)+.0019*x/.055)
 Y-=mouth*.0024
 return Vector((X,Y,Z))
fringe={v for f in old.data.polygons if old.material_slots[f.material_index].material.name=='WalnutHair' for v in f.vertices}
def fringeform(co):
 x,y,z=co
 # Shift the visible center locks into one soft side-sweep under the untouched beanie.
 q=sm((-y-.092)/.086)*bell((z-1.460)/.052)*bell((x/.158)**2)
 return Vector((x+.018*max(0,q),y,z+q*(.007+.011*bell((x+.024)/.041))))
byMat={}
for f in old.data.polygons:
 n=old.material_slots[f.material_index].material.name
 byMat.setdefault(n,set()).update(f.vertices)
# Each corneal highlight is its own actual patch. Shave down the large highlight rather than changing eye size.
glints=byMat.get('Catchlight',set()); linked={i:[] for i in glints}
for e in old.data.edges:
 a,b=e.vertices
 if a in linked and b in linked:linked[a].append(b);linked[b].append(a)
groups=[]
while linked:
 k=next(iter(linked));work=[k];island=[]
 while work:
  j=work.pop()
  if j not in linked:continue
  work.extend(linked.pop(j));island.append(j)
 if len(island)>5:groups.append(island)
for key in old.data.shape_keys.key_blocks:
 for i in chosen:
  pos=smoothface(key.data[i].co)
  if key.name=='Smile':
   x,y,z=pos; cheek=sm((-.049-y)/.095)*bell((abs(x)-.092)/.045)*bell((z-1.282)/.032)
   pos.z+=.0038*cheek;pos.y-=.00165*cheek
  key.data[i].co=pos
 for i in fringe:key.data[i].co=fringeform(key.data[i].co)
 for g in groups:
  if len(g)<40:continue
  cn=sum((key.data[i].co for i in g),Vector())/len(g)
  for i in g:
   p=key.data[i].co;m=.87 if len(g)>145 else .945
   p.x=cn.x+(p.x-cn.x)*m;p.z=cn.z+(p.z-cn.z)*m
   if key.name!='Blink':p.y-=.00028
# Highlights, iris and blush all retain vertex-level real rendering data.
for i in chosen | fringe:old.data.vertices[i].co=old.data.shape_keys.key_blocks['Basis'].data[i].co
hc=old.data.color_attributes.get('BlushCol')
def update_color(name,hex):
 m=bpy.data.materials.get(name)
 if not m:return
 c=tuple(sr(int(hex[j:j+2],16)/255) for j in [0,2,4])+(1,)
 m.diffuse_color=c;m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=c
update_color('AmberRing','AB835D');update_color('Ivory','F6EEE3')
update_color('MouthLine','784437');update_color('WarmLip','D89A82');update_color('Pupil','2D211C')
if hc:
 warmFace=tuple(sr(t) for t in (.83,.58,.44))
 frecks=[(-.037,1.314,.006),(-.061,1.313,.0062),(-.077,1.305,.0048),(-.097,1.306,.0062),(-.117,1.299,.0047),(-.141,1.299,.0055),
         (.033,1.316,.0053),(.055,1.310,.0047),(.071,1.309,.0063),(.089,1.302,.0055),(.111,1.306,.0045),(.128,1.296,.0053)]
 for i in skin_ids:
  p=old.data.vertices[i].co;x,y,z=p;oldc=hc.data[i].color
  if y<-.085 and 1.226<z<1.463:
   light=sm((-.09-y)/.071)
   cheek=.29*bell((abs(x)-.107)/.062)*bell((z-1.303)/.040)
   nostril=.11*bell((abs(x)-.0108)/.012)*bell((z-1.302)/.008)
   freckles=max((.198*exp(-(((x-fx)/rad)**2+((z-fz)/(rad*.73))**2)) for fx,fz,rad in frecks),default=0)
   frac=min(.41,light*(cheek+nostril+freckles))
   hc.data[i].color=tuple(lerp(lerp(oldc[j],warmFace[j],frac),sr((.64,.445,.31)[j]),.22*freckles*light) for j in range(3))+(1,)
 # Add complex iris detail in the existing iris patch, no geometry layered above the cornea.
 iris=bpy.data.materials.get('WarmAmberIris')
 iv=iris.node_tree.nodes.new('ShaderNodeVertexColor');iv.layer_name='BlushCol'
 bs=iris.node_tree.nodes.get('Principled BSDF')
 iris.node_tree.links.new(iv.outputs['Color'],bs.inputs['Base Color'])
 for i in byMat.get('WarmAmberIris',set()):
  x,y,z=old.data.vertices[i].co
  X=(x- (.080 if x>0 else -.080))/.027;Y=(z-1.357)/.027
  a=atan2(Y,X);r=sqrt(X*X+Y*Y)
  rays=(.55*sin(a*23+r*8)+.45*sin(a*39-r*5))*bell((r-.67)/.29)
  minor=(.031*rays+.027*bell((r-.48)/.2)-.056*sm((r-.74)/.32))
  gradient=.056*sm((.25-Y)/1.06)
  clr=[.44+minor+gradient,.327+minor*.73+gradient*.76,.212+minor*.58+gradient*.70]
  hc.data[i].color=tuple(sr(clamp(j)) for j in clr)+(1,)
old.name='Bento V4 | jaw, eyelids and profile; original body and hand rig'
def blends(a,b,f):
 return {k: a.get(k,0)*(1-f)+b.get(k,0)*f for k in a.keys() | b.keys()}
def torsoW(z):return {'hips':1-sm((z-.75)/.265),'spine':sm((z-.75)/.265)}
def bind(obj, wg):
 groups={}
 for i,p in enumerate(obj.data.vertices):
  w=wg(i,p.co) if callable(wg) else wg
  for k,val in w.items():
   if val<1e-6:continue
   if k not in groups:groups[k]=obj.vertex_groups.new(name=k)
   groups[k].add([i],val,'REPLACE')
 ob=obj.modifiers.new('Sora skeleton retained','ARMATURE');ob.object=rig
 obj.parent=rig
def make(name,pts,fs,mats,mids=None,wg=None,sub=0):
 me=bpy.data.meshes.new(name);me.from_pydata(pts,[],fs);me.update()
 obj=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(obj)
 for ma in mats:me.materials.append(ma)
 for i,f in enumerate(me.polygons):f.use_smooth=True;f.material_index=mids[i] if mids else 0
 # Correct signed topology for ordinary Blender editing and glTF.
 import bmesh
 bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.normal_update()
 if name.startswith('Crewneck V4'):
  front=[f for f in bm.faces if (lambda p:abs(p.x)<.073 and .770<p.z<.87 and p.y<-.07)(f.calc_center_median())]
  assert front
  if sum(f.normal.y for f in front)>0:
   bmesh.ops.reverse_faces(bm,faces=list(bm.faces));bm.normal_update()
  assert sum(f.normal.y for f in front)<0
 bm.to_mesh(me);bm.free();me.update()
 if sub:
  a=obj.modifiers.new('Smooth cloth surface','SUBSURF');a.levels=sub;a.render_levels=sub
 if wg is not None:bind(obj,wg)
 return obj
def embroid(name,P,rad,ma,wg):
 cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.resolution_u=3;cu.bevel_depth=rad;cu.bevel_resolution=2
 sp=cu.splines.new('POLY');sp.points.add(len(P)-1)
 for pt,xyz in zip(sp.points,P):pt.co=(*xyz,1)
 cu.materials.append(ma);ob=bpy.data.objects.new(name,cu);bpy.context.collection.objects.link(ob)
 bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob;bpy.ops.object.convert(target='MESH');ob=bpy.context.object
 for f in ob.data.polygons:f.use_smooth=True
 bind(ob,wg); return ob
def rows_pts(rows,a):
 for ii in range(len(rows)-1):
  lo,hi=rows[ii],rows[ii+1]
  if a<=hi[0]:
   t=clamp((a-lo[0])/(hi[0]-lo[0]));return tuple(lerp(x,y,t) for x,y in zip(lo[1:],hi[1:]))
 return rows[-1][1:]
# Crewneck silhouette: smaller sleeve crown, fitted neck opening, relaxed sweater body.
rows=[
(.674,.172,.109),(.681,.178,.113),(.699,.178,.115),(.718,.179,.117),(.735,.184,.123),(.755,.192,.130),(.808,.203,.137),(.868,.204,.135),(.925,.204,.134),
(.952,.201,.137),(.979,.195,.137),(1.005,.192,.135),(1.031,.190,.133),(1.057,.186,.129),(1.083,.174,.125),(1.106,.154,.117),
(1.120,.122,.102),(1.132,.106,.094),(1.141,.101,.091),(1.149,.097,.090),(1.155,.095,.087),
(1.158,.092,.083),(1.1587,.086,.077),(1.153,.081,.071),(1.142,.079,.069)]
baseRows=rows[:];rows=[]
for j,(z,wx,dy) in enumerate(baseRows[:-1]):
 rows.append((z,wx,dy));hi=baseRows[j+1]
 if hi[0]>z:
  seg=max(1,int((hi[0]-z)/.0042))
  for k in range(1,seg):
   rows.append(tuple(lerp(a,b,k/seg) for a,b in zip((z,wx,dy),hi)))
rows.append(baseRows[-1])
def bodyPt(z,wx,dy,a):
 angle=abs(atan2(sin(a),cos(a))); neck=sm((z-1.105)/.047);dip=.0190*bell(angle/.89)*neck
 fold=.0049*sin(4*a+34*z)*bell((z-.771)/.100)+.0055*sin(7*a+16*z)*bell((z-.735)/.046)
 fold+=.0018*sin(5*a+27*z)*bell((z-.884)/.12)
 band=1-sm((z-.730)/.010);collar=sm((z-1.128)/.011)
 fold+= (.00128*band*cos(73*a)+.00125*collar*cos(61*a))*max(.57,sin(pi*min(.89,max(.12,(z-.659)/.075))))
 return ((wx+fold)*sin(a),-(dy+fold)*cos(a)+.003,z-dip+.0038*cos(a)*bell((z-.723)/.053))
pts=[]; FS=[]; MI=[]; skin=[]; fabric=[]
def vert(p,w,cloth=(0,0,0)):
 pts.append(tuple(p));skin.append(w);fabric.append(cloth);return len(pts)-1
def face(p,m=0):FS.append(tuple(p));MI.append(m)
N=192; R=len(rows)
wins=[(30,66,'R',1),(126,162,'L',-1)]; a0=min(range(R),key=lambda k:abs(rows[k][0]-.952)); a1=min(range(R),key=lambda k:abs(rows[k][0]-1.106))
for iz,(z,wx,dy) in enumerate(rows):
 for ia in range(N):
  a=2*pi*ia/N;f=bodyPt(z,wx,dy,a);w=torsoW(z)
  for lo,hi,side,sg in wins:
   if lo<=ia<=hi and a0<=iz<=a1:
    blend=.14+.22*sin(pi*(ia-lo)/(hi-lo))*sin(pi*(iz-a0)/(a1-a0))
    w=blends(w,{'arm'+side:1},blend)
  vert(f,w,(1.04*ia/N,z-.67,max(1-sm((z-.724)/.018),sm((z-1.124)/.013))))
idx=lambda iz,ia: iz*N+ia%N
for j in range(R-1):
 for i in range(N):
  if a0<=j<a1 and any(lo<=i<hi for lo,hi,k,sg in wins):continue
  face([idx(j,i),idx(j,i+1),idx(j+1,i+1),idx(j+1,i)],1 if rows[j][0]<.727 or rows[j][0]>1.133 else 0)
# Inset the lower hem to keep a real fabric edge, not a cut surface.
hr=[]
for i in range(N):
 x,y,z=pts[i];hr.append(vert((x*.914,y*.914,z+.010),{'hips':1},(1.04*i/N,0,1)))
for i in range(N):face([i,hr[i],hr[(i+1)%N],(i+1)%N],1)
for lo,hi,side,sg in wins:
 border=([idx(a0,i) for i in range(lo,hi)]+[idx(j,hi) for j in range(a0,a1)]+[idx(a1,i) for i in range(hi,lo,-1)]+[idx(j,lo) for j in range(a1,a0,-1)])
 A=rig.data.bones['arm'+side].head_local;E=rig.data.bones['elbow'+side].head_local;W=rig.data.bones['hand'+side].head_local
 front=Vector((0,-1,0));toward=(E-A).normalized();up=Vector((sg*(-toward.z),0,abs(toward.x)))
 center=(A+E)*.5;center.z=1.035;center.x=sg*.203
 angles=[]
 for k in border:
  d=Vector(pts[k])-center;angles.append(atan2(d.dot(up),d.dot(front)))
 # Reparameterize the square-ish armhole onto a uniformly spaced round sleeve.
 def fit(sign):
  step=sign*2*pi/len(angles); u=sum(cos(ph-step*i) for i,ph in enumerate(angles));v=sum(sin(ph-step*i) for i,ph in enumerate(angles));return (u*u+v*v,atan2(v,u),step)
 _,phase,step=max(fit(-1),fit(1)); angles=[phase+step*i for i in range(len(angles))]
 last=border
 cross=[(.153,.081,.073),(.198,.080,.073),(.248,.078,.074),(.290,.078,.075),(.33,.077,.076),(.46,.075,.073),(.505,.074,.071),(.596,.071,.067),(.746,.072,.069),(.845,.075,.067),(.891,.069,.061),(.927,.056,.049),(.944,.048,.044),(.967,.047,.044),(.992,.044,.041),(1.002,.042,.039),(1.006,.038,.036),(1.003,.035,.033)]
 dense=[]
 for ii,q in enumerate(cross[:-1]):
  nxt=cross[ii+1];dense.append(q)
  if ii>=3 and q[0]<.927:
   segments=max(1,int((nxt[0]-q[0])/.0094))
   for ll in range(1,segments):
    f=ll/segments;dense.append(tuple(lerp(a,b,f) for a,b in zip(q,nxt)))
 dense.append(cross[-1])
 for j,(t,rx,ry) in enumerate(dense):
  if t<=.5:cen=A.lerp(E,t*2)
  else:cen=E.lerp(W,(t-.5)*2)
  di=toward.lerp((W-E).normalized(),sm((t-.43)/.17)).normalized()
  cen.y+=.003*sin(t*pi)**2
  aUp=Vector((sg*(-di.z),0,abs(di.x))).normalized()
  pf=front-di*front.dot(di);pf.normalize()
  trip=sm((t-.366)/.292);handW=sm((t-.841)/.160)
  weight={'arm'+side:(1-trip)*(1-handW),'elbow'+side:trip*(1-handW),'hand'+side:handW}
  out=[]
  for i,an in enumerate(angles):
   phi=an;wrinkle=.00165*sin(4*phi+29*t)*sin(pi*clamp((t-.20)/.75))+.0011*bell((t-.828)/.082)*sin(phi*6+65*t)
   if .940<t<1.004:wrinkle+=.00135*cos(phi*37)
   p=cen+pf*((rx+wrinkle)*cos(phi))+aUp*((ry+wrinkle)*sin(phi))
   if j<=3:
    orig=Vector(pts[border[i]]);mix=[.28,.51,.72,.89][j];p=orig.lerp(p,mix)
   w=blends(skin[border[i]],weight,[.31,.54,.76,.94][j]) if j<=3 else weight
   out.append(vert(p,w,(.44*(phi%(2*pi))/(2*pi),.47*(1-t),sm((t-.916)/.029))))
  for i in range(len(out)): face([last[i],last[(i+1)%len(out)],out[(i+1)%len(out)],out[i]], 1 if t>=.946 else 0)
  last=out
# Relax the raglan transition around the sewn armholes, only, so cloth shadows do not show square corners.
adj=[set() for _ in pts]
for f in FS:
 for ia,a in enumerate(f):
  b=f[(ia+1)%len(f)];adj[a].add(b);adj[b].add(a)
borderIds=[]
for i,(x,y,z) in enumerate(pts):
 w=bell((abs(x)-.215)/.046)*bell((z-1.006)/.088)
 if w>.12 and len(adj[i])>2:borderIds.append((i,w))
for _ in range(7):
 spots={}
 for i,w in borderIds:
  p=Vector(pts[i]);mean=sum((Vector(pts[k]) for k in adj[i]),Vector())/len(adj[i])
  spots[i]=tuple(p.lerp(mean,.53*w))
 for i,p in spots.items():pts[i]=p
# Dense mesh uses knitted fabric color per vertex rather than a browser-only texture.
gar=make('Crewneck V4 | continuous knit body sleeves and rib bindings',pts,FS,[fleece,ribM],MI,lambda i,p:skin[i],1)
colors=gar.data.color_attributes.new(name='BentoKnit',type='FLOAT_COLOR',domain='POINT')
for k,(u,v,c) in enumerate(fabric):
 y=v/.0118; train=(abs(((u/.0104 + .14*sin(y*2.0))%1)-.5)-(.07+.14*(1-(y%1))))
 wale=bell(train/.120)*(.62+.38*cos(1.4*pi*(y%1))**2)
 mottled=.012*sin(u*2987+v*987)+.011*cos(u*821-v*482)+.009*sin(k*2.399963)
 shade=.030*(wale-.42)*(1-c)+.78*mottled
 main=(.541,.600,.516);edge=(.465,.535,.455)
 cv=tuple(sr(clamp(lerp(main[i],edge[i],c)+shade)) for i in range(3))
 colors.data[k].color=(*cv,1)
for m in [fleece,ribM]:
 node=m.node_tree.nodes.new('ShaderNodeVertexColor');node.layer_name='BentoKnit'
 m.node_tree.links.new(node.outputs['Color'],m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
# Collar seam and heathered charcoal beanie. True rib geometry survives glTF export.
def hat_ring(a,t):
 z0=1.422+.054*cos(a)+.003*sin(a*2)
 R=[(0,.252,.248,.029),( .025,.263,.262,.031),(.072,.264,.264,.032),(.257,.258,.258,.036),(.285,.256,.254,.036),
 (.322,.251,.250,.038),(.44,.242,.240,.044),(.57,.225,.222,.050),(.695,.202,.198,.054),(.815,.163,.169,.060),(.905,.104,.115,.064),(.978,.047,.055,.068),(1,.0035,.0045,.069)]
 rx,ry,cy=rows_pts(R,t)
 rib=.0029*cos(46*a+.23*sin(a*3)+.31*t)*sin(pi*clamp((t+.24)/1.25)) if t<.285 else .0015*cos(46*a+1.3*t)*max(.16,sin(pi*t))
 z=lerp(z0,1.734,t)+.0024*cos(3*a)*sin(pi*t)
 extra=(.010+.006*(1-cos(a))*.5)*exp(-((t-.09)/.21)**2)
 return ((rx+rib+extra)*sin(a)-.014*t*t,cy-(ry+rib+extra)*cos(a),z)
hn=184;ht=[0,.012,.027,.045,.071,.100,.130,.170,.215,.245,.265,.284,.307,.34,.39,.44,.50,.56,.62,.68,.74,.80,.85,.90,.94,.969,.987,1]
H=[hat_ring(a*2*pi/hn,t) for t in ht for a in range(hn)];I=[];FF=[]
for j in range(len(ht)-1):
 for i in range(hn):
  k=j*hn;FF.append((k+i,k+(i+1)%hn,k+hn+(i+1)%hn,k+hn+i));I.append(0 if ht[j]>.283 else 1)
FF.append(tuple(range(len(H)-hn,len(H))));I.append(0)
# Closed folding fabric edge around brim.
for i in range(hn):
 x,y,z=H[i];H.append((x*.976,(y-.028)*.976+.028,z+.007))
Li=len(H)-hn
for i in range(hn):FF.append((i,Li+i,Li+(i+1)%hn,(i+1)%hn));I.append(1)
hat=make('Beanie | rib turnback and relaxed crown',H,FF,[knit,knitFold],I,{'head':1})
col=hat.data.color_attributes.new(name='KnitTint',type='FLOAT_COLOR',domain='POINT')
for i in range(len(H)):
 x,y,z=H[i];t=.985+.019*cos(i*.52)+.017*sin(x*570+z*187)+.008*cos(y*845)
 col.data[i].color=(t,t,t,1)
# Use explicit PBR color on both knit materials, with geometric rib stitches.
# The glTF exporter cannot preserve a shader MixRGB multiply node for PBR color.
a=.67;t=.142
TP=[]; TF=[]; U=9; V=3
for j in range(V):
 for i in range(U):
  aa=a+.151*(i/(U-1)-.5);tt=t+.066*(j/(V-1)-.5);x,y,z=hat_ring(aa,tt);TP.append((x+.0032*sin(aa),y-.0032*cos(aa),z))
for j in range(V-1):
 for i in range(U-1):
  q=j*U+i;TF.append((q,q+1,q+U+1,q+U))
tag=make('Beanie | unbranded oat woven label',TP,TF,[tagM],wg={'head':1})
sd=tag.modifiers.new('Cloth label thickness','SOLIDIFY');sd.thickness=.0013
# Accepted source facial geometry remains identical, material-face topology unchanged.
rB=rig.data.bones
assert len(rB)==17
bpy.context.scene.name='Bento V2 | ProjectVideo character'
scn=bpy.context.scene;scn['character_name']='Bento V4';scn['base_character']='Sora (Sayap-Senja-V3 exact production version)'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);bpy.context.view_layer.objects.active=rig
bpy.ops.wm.save_as_mainfile(filepath=str(D/'Bento-V4.blend'))
bpy.ops.export_scene.gltf(filepath=str(D/'Bento-V4.glb'),export_format='GLB',use_selection=False,export_apply=True,export_animations=True,export_materials='EXPORT')
assert source==h(SRC) and v1hash==h(v1) and v2hash==h(v2) and v3hash==h(v3)
(D/'build-report.json').write_text(json.dumps(dict(sourceSha256=source,v1Sha256=v1hash,v2Sha256=v2hash,v3Sha256=v3hash,retainedBeforeFaceSculpt=sum(prev.values()),redesignedFaceVertexCount=len(chosen),sweaterVertices=len(pts),boneCount=len(rB),morphs=['Blink','Smile'],app=bpy.app.version_string),indent=2),encoding='utf-8')
print('BENTO SOURCE AND EXPORT READY')
