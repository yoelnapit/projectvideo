import bpy, math, bmesh, collections, json, struct, os, array
from mathutils import Vector,Matrix,Quaternion
from mathutils.bvhtree import BVHTree
from math import sin,cos,pi,tau,sqrt,atan2,exp
D=r'D:\Yoel\projectvideo\characters\humans\Ari-v22';S=bpy.context.scene;R=bpy.data.objects['Ari'];O=next(x for x in R.children if 'unchanged V18' in x.name)
M=O.data;oldKeys=M.shape_keys.key_blocks;material=list(M.materials);names=[z.name for z in material]
wash=names.index('Ari washed indigo twill');trim=names.index('Ari deep indigo folds');skin=names.index('FacePeach');soft=names.index('SoftPeach');ear=names.index('EarConcha')
def cl(x):return max(0.,min(1.,x))
def sm(x,a,b):t=cl((x-a)/(b-a));return t*t*(3-2*t)
def g(x,w):return exp(-min(72.,(x/w)**2))
def mix(a,b,t):return a+(b-a)*t
def rgb(code):
 return tuple(x/12.92 if x<.04045 else ((x+.055)/1.055)**2.4 for x in [int(code[i:i+2],16)/255 for i in (0,2,4)])
def mat(n,c,r=.91,s=.075):
 m=bpy.data.materials.get(n)
 if m is None:m=bpy.data.materials.new(n);m.use_nodes=True
 p=next(z for z in m.node_tree.nodes if z.type=='BSDF_PRINCIPLED')
 m.diffuse_color=(*rgb(c),1.);p.inputs['Base Color'].default_value=m.diffuse_color;p.inputs['Specular IOR Level'].default_value=s;p.inputs['Roughness'].default_value=r
 return m
def useColor(m,layer):
 p=next(z for z in m.node_tree.nodes if z.type=='BSDF_PRINCIPLED');n=m.node_tree.nodes.new('ShaderNodeVertexColor');n.layer_name=layer;m.node_tree.links.new(n.outputs[0],p.inputs['Base Color'])
def faces(J,N):return [(j*N+i,j*N+(i+1)%N,(j+1)*N+(i+1)%N,(j+1)*N+i) for j in range(J-1) for i in range(N)]
def link(o,weight):
 ob=o.modifiers.new('Ari native Project Video weights','ARMATURE');ob.object=R;ob.use_deform_preserve_volume=True;o.parent=R
 if weight:
  v=o.vertex_groups.new(name=weight);v.add(list(range(len(o.data.vertices))),1.,'REPLACE')
def mk(n,p,ff,m,bone='head',smooth=True):
 me=bpy.data.meshes.new(n);me.from_pydata(p,[],ff);me.update();bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(me);bm.free()
 ob=bpy.data.objects.new(n,me);S.collection.objects.link(ob);ob.data.materials.append(m)
 for a in me.polygons:a.use_smooth=smooth
 link(ob,bone);return ob
def colattr(o,name,C):
 a=o.data.color_attributes.new(name=name,type='FLOAT_COLOR',domain='POINT')
 a.data.foreach_set('color',array.array('f',(q for v in C for q in v)));o.data.color_attributes.active_color=a
def wr(t):return atan2(sin(t),cos(t))
old=[v.co.copy() for v in oldKeys['Basis'].data]
tag=[set() for i in old]
for p in M.polygons:
 for i in p.vertices:tag[i].add(p.material_index)
def isEar(p):
 if p.material_index==ear:return True
 return p.material_index==soft and all(abs(old[i].x)>.118 and 1.192<old[i].z<1.349 and -.042<old[i].y<.065 for i in p.vertices)
keep=[p for p in M.polygons if not isEar(p)]
ids=sorted({i for p in keep for i in p.vertices});rename={i:j for j,i in enumerate(ids)};oldid={n:j for j,n in enumerate(ids)}
print('Inherited ears removed',len(M.polygons)-len(keep),'remaining vertices',len(ids),flush=True)
def cloth(i,p):
 p=p.copy()
 if wash not in tag[i] and trim not in tag[i]:return p
 x,y,z=p;side='L' if x<0 else 'R'
 # Only upper fabric away from the existing cuff. The lower wrist seam and its coverage stay byte-identical.
 groups={O.vertex_groups[v.group].name:v.weight for v in M.vertices[i].groups}
 wa=groups.get('arm'+side,0.)+groups.get('elbow'+side,0.)
 A=R.data.bones['arm'+side].head_local;E=R.data.bones['elbow'+side].head_local;W=R.data.bones['hand'+side].head_local
 if (p-W).length<.115:return p
 if wa>.22 and (abs(x)>.158):
  d=(E-A).normalized();vv=(p-A).dot(d);axis=A+d*vv;r=p-axis
  if vv>.216:
   d=(W-E).normalized();vv=(p-E).dot(d);axis=E+d*vv;r=p-axis
   envelope=(1-sm(vv,.052,.127))*sm(z,.676,.822)
  else:
   envelope=sm(vv,.007,.068)*(1-.46*sm(vv,.104,.210))
  # Short diagonal natural sleeve folds with reduced shoulder bulk, no change to arm length.
  a=atan2(y,abs(x)-abs(axis.x)+.001)
  rr=-.060*envelope+.024*envelope*sin(21*vv-2.2*a+.51)+.017*envelope*sin(39*vv+1.5*a)
  return p+r*rr*sm(wa,.22,.78)
 # Soft fall at the front opening without changing fit.
 depth=-.0023*(1-sm(y,-.138,-.080))*g(z-.933,.078)*g(abs(x)-.118,.036)
 p.y+=depth
 return p
present=[cloth(i,old[i]) for i in ids]
polys=[tuple(rename[z] for z in p.vertices) for p in keep]
K=bpy.data.meshes.new('V22 retained face, tailored workwear and existing lower cuffs')
K.from_pydata(present,[],polys);K.update()
B=bpy.data.objects.new('Ari V22 | outfit; face and rig retained',K);S.collection.objects.link(B)
for m in material:K.materials.append(m)
for new,original in zip(K.polygons,keep):new.material_index=original.material_index;new.use_smooth=original.use_smooth
gv={i.index:B.vertex_groups.new(name=i.name) for i in O.vertex_groups}
for ni,oi in enumerate(ids):
 for x in M.vertices[oi].groups:gv[x.group].add([ni],x.weight,'REPLACE')
for k in oldKeys:
 nk=B.shape_key_add(name=k.name,from_mix=False)
 for ni,oi in enumerate(ids):nk.data[ni].co=present[ni]+(k.data[oi].co-old[oi])
 nk.value=0.
link(B,None)
oldcol=M.color_attributes['BlushCol'];coat=[]
# Fine stationary pigmentation following the garment, not screen-space noise. Face vertex colors remain exact.
warp0=rgb('46536d')
for j,i in enumerate(ids):
 if wash not in tag[i]:
  coat.append(tuple(oldcol.data[i].color));continue
 x,y,z=present[j];a=abs(x)
 light=.035*sin(39*x+18*z+.7*sin(y*34))+.031*sin(31*z+18*y)+.022*sin(91*x+61*y+19*z)
 folded=.048*g(a-.152,.037)*g(z-.988,.145)
 plain=sm(z,.655,.885)*.032
 # Small broad/fine pigment differences complement actual geometry and stop at cuff (a separate material).
 coat.append(tuple(max(0.,p*(1.0+light+folded+plain)) for p in warp0)+(1.,))
colattr(B,'BlushCol',coat)
Denim=mat('Ari washed indigo twill','46536d',.94,.066);useColor(Denim,'BlushCol')
for x in list(R.children):
 if x is O or x.name.startswith(('Dark waved scalp','Folded indigo overshirt lapel','One brick maker tab')):bpy.data.objects.remove(x,do_unlink=True)
tree=BVHTree.FromPolygons(present,[tuple(p.vertices) for p in K.polygons if p.material_index==skin],all_triangles=False)
zc=max(present[i].z for f in K.polygons if f.material_index==skin for i in f.vertices)
def scalp(t,z):
 h=Vector((sin(t),-cos(t),0.));c=Vector((0,.012,z));p,_,_,_=tree.ray_cast(c+h*.38,-h,.56)
 if p is None:
  p,_,_,_=tree.ray_cast(c+h*.38-Vector((0,0,.0018)),-h,.56)
  if p is None:return c+h*.0018
  p.z=z
 return p
def hline(t):
 t=wr(t);d=abs(t)
 # Distinct three unequal tapered front lobes, open temples, short but softly uneven nape.
 return 1.301+.126*(1-sm(d,.91,1.56))+.054*g(d-1.62,.28)\
  +.015*g(t-.355,.24)-.047*g(t+.237,.125)-.020*g(t+.523,.147)-.017*g(t-.944,.199)\
  +(.0042*sin(10.2*t-.4)+.0024*cos(18*t+.8))*sm(d,1.15,2.73)
# Intentional wide bends make interlocking waves; root follows skull, and every wavy layer is one continuous shell.
WAVES=[
 (.63,-1.22,.992,.055,.0220,.259,-.71),
 (.55,-.853,.974,.031,.0228,.288,-.61),
 (.44,-.47,.953,.015,.0256,.299,-.58),
 (.53,-.125,.935,.006,.0205,.272,-.48),
 (.70,.323,.944,.155,.0166,.282,-.38),
 (.95,.747,.927,.133,.0191,.292,-.33),
 (1.31,1.09,.922,.064,.0146,.271,-.23),
 (1.54,1.51,.88,.034,.0125,.252,-.22),
 (1.79,1.984,.922,.051,.0155,.258,-.24),
 (2.18,2.353,.939,.048,.0116,.224,-.27),
 (2.54,2.788,.902,.021,.0106,.262,-.20),
 (2.93,-3.08,.91,.092,.0123,.275,-.27),
 (-2.96,-2.72,.93,.088,.0104,.284,-.24),
 (-2.57,-2.34,.891,.048,.0132,.274,-.24),
 (-2.23,-2.02,.90,.061,.0131,.288,-.25),
 (-1.89,-1.72,.895,.048,.0125,.275,-.22),
 (-1.51,-1.433,.92,.053,.0135,.256,-.37)]
def hair(t,u):
 t=wr(t);bot=hline(t);z=mix(bot,zc-.0011,sin(pi*.50*u))
 p=scalp(t,z)
 normal=Vector((sin(t),-cos(t),.17+.78*sm(u,.17,.98))).normalized()
 v=[];low=0.;paint=0.;dir0=0.
 for a,b,high,lo,rr,w,c in WAVES:
  if not lo<u<high:continue
  u0=cl((high-u)/(high-lo))
  cen=a+wr(b-a)*(u0*u0*(3-2*u0))+c*sin(pi*u0)
  d=wr(t-cen);w0=w*(.59+.55*sin(pi*u0)**.7)
  flow=sin(pi*u0)**.79
  if d<0:s0=w0*.84
  else:s0=w0*1.30
  k=g(d,s0)*flow
  v.append(rr*k);low+=.0021*g(d+w0*.74,w0*.27)*flow
  paint+=.325*g(d-w0*.14,w0*.84)*flow
  dir0+=.022*sin(d*182+u0*17+c)*k+.011*sin(d*434-u0*14)*k
 part=g(wr(t-.76-.27*u),.067)*g(u-.61,.269)
 volume=sum(z**4 for z in v)**.25 if v else 0.
 # Lower the high front relative to V21; local varying wave silhouette makes the haircut airy, not one solid front.
 crest=.0062*g(wr(t+.52),.69)*g(u-.718,.204)
 crest+=.0039*cos(11.73*t+.3)*g(u-.719,.22)*g(wr(t+.47),.96)
 taper=sm(abs(t),.92,2.69)
 lift=max(.0018,.0042+.0027*sm(u,.15,.55)+volume-low-.00135*part+crest)
 p+=normal*lift
 p.x-=.0093*g(wr(t+.44),.78)*g(u-.634,.278)
 p.z+=.0067*g(wr(t+.62),.64)*g(u-.747,.163)+.0027*cos(15.13*t+1.64)*g(u-.732,.193)*g(wr(t+.45),1.01)
 # Tiny fly-side amplitude integrated in scalp; no separate strip can float.
 p+=normal*.0036*sin(t*13.06+.57)*g(u-.14,.154)*taper
 return p,cl(.202+paint+dir0-.135*part)
N=384;J=130;P=[];F=[];C=[]
l=rgb('2a2524');hi=rgb('604d43')
for j in range(J):
 u=.995*(j/J)**1.055
 for i in range(N):
  t=tau*i/N;p,cc=hair(t,u);P.append(tuple(p))
  C.append(tuple(mix(x,y,cl(cc+ .037*sin(16.37*t+11*u))) for x,y in zip(l,hi))+(1.,))
F=faces(J,N)
F.append(tuple((J-1)*N+i for i in range(N)))
add=len(P)
for i in range(N):
 x,y,z=P[i];P.append((x*.938,.012+(y-.012)*.939,z+.00084));C.append(C[i])
for i in range(N):F.append((i,(i+1)%N,add+(i+1)%N,add+i))
F.append(tuple(add+i for i in range(N-1,-1,-1)))
Hmat=mat('Ari espresso waves','453932',.88,.060);useColor(Hmat,'Ari walnut pigment')
cap=mk('Ari V22 | one sculpted layered wave, asymmetric fringe',P,F,Hmat);colattr(cap,'Ari walnut pigment',C)
# A rooted shell for each ear: natural raised helix, lower lobe and recessed concha in one continuous component.
def hside(side,y,z):
 p,_,_,_=tree.ray_cast(Vector((side*.28,y,z)),Vector((-side,0,0)),.29)
 return p.x if p is not None else side*.145
E=mat('Ari ear skin matched color','e6aa84',.89,.054);useColor(E,'Ari ear pigment')
for si in (-1,1):
 p=[];colors=[];J=49;N=92
 for j in range(J):
  r=.001+.999*j/(J-1)
  for i in range(N):
   t=tau*i/N;c=cos(t);sn=sin(t)
   y=.014+r*(.0243*c+.0043*sn)+.0025*r*max(-sn,0.)
   z=1.276+r*(.0284*sn)+.0027*r*c-.0025*max(0,-sn)*r**2
   skull=hside(si,y,z)
   rim=.0107*g(r-.76,.171)*(.88+.12*sn)
   bowl=.0042*g(r-.17,.297)*g(c+.62,.88)
   tragus=.0062*g(r-.58,.143)*g(c+.99,.37)
   lobe=.0047*g(r-.75,.173)*max(-sn,0.)**2.7
   fold=.0023*g(r-.56,.137)*g(c-.42,.64)
   xx=skull+si*(.005+rim-bowl+tragus+lobe+fold-.0102*g(r-.999,.091))
   p.append((xx,y,z))
   t0=.36*g(r-.32,.277)*(1-.60*max(sn,0))+ .17*g(r-.58,.148)*g(c+.88,.5)
   ca=rgb('e4aa85');cb=rgb('bd7863')
   colors.append(tuple(mix(a,b,cl(t0)) for a,b in zip(ca,cb))+(1.,))
 f=faces(J,N)
 f.extend([tuple(range(N-1,-1,-1)),tuple((J-1)*N+i for i in range(N))])
 ob=mk('Ari compact rooted pinna '+str(si),p,f,E);colattr(ob,'Ari ear pigment',colors)
# Real lapel fold/pocket cloth on the body, tailored to its actual jacket/chest surface.
frontJ=BVHTree.FromPolygons(present,[tuple(p.vertices) for p in K.polygons if p.material_index in {wash,trim,names.index('OxfordCream'),names.index('Ari oatmeal undershirt')}],all_triangles=False)
def yy(x,z):
 q,_,_,_=frontJ.ray_cast(Vector((x,-.320,z)),Vector((0,1,0)),.65)
 return q.y if q is not None else -.087
Lapel=mat('Ari lightly faded denim lapels','4e607b',.93,.061)
Seam=mat('Ari faded blue stitch','68687d',.93,.065)
Edge=mat('Ari seam shadow dense denim','353e53',.96,.060)
Pocket=mat('Ari chest pocket cloth','4c5b72',.94,.065)
Rust=mat('Ari clay maker patch','9e5744',.94,.060)
Thread=mat('Ari saddle-colored patch thread','be8c64',.94,.06)
def panel(n,points,m,lift=-.003,height=.0025,body=yy):
 # Soft open clothing lips built as thin closed surfaces, without moving existing skin or fabric around wrists.
 p=[(x,body(x,z)+lift,z) for x,z in points];l=len(p)
 center=sum((Vector(q) for q in p),Vector())/l;center.y-=.0013
 p.append(tuple(center));p.extend((x,y+height,z) for x,y,z in p[:l])
 f=[(i,(i+1)%l,l) for i in range(l)]+[(i,l+1+i,l+1+(i+1)%l,(i+1)%l) for i in range(l)]+[tuple(l+1+i for i in range(l-1,-1,-1))]
 return mk(n,p,f,m,'spine',True)
def polyline(n,points,r,m,lift=-.005,body=yy):
 p=[];f=[];N=8
 for j,(x,z) in enumerate(points):
  src=Vector((x,body(x,z)+lift,z))
  ai=points[max(j-1,0)];bi=points[min(len(points)-1,j+1)]
  d=Vector((bi[0]-ai[0],0,bi[1]-ai[1])).normalized()
  out=Vector((0,-1,0));lat=d.cross(out).normalized()
  for k in range(N):
   t=tau*k/N;p.append(tuple(src+out*cos(t)*r+lat*sin(t)*r))
 f=faces(len(points),N)
 return mk(n,p,f,m,'spine')
def lineinterp(a):
 p=[]
 for i,c in enumerate(a[:-1]):
  b=a[i+1]
  for j in range(6):
   t=j/6;p.append((mix(c[0],b[0],t),mix(c[1],b[1],t)))
 return p+[a[-1]]
# Top of stand disappears behind neck seam; little notch remains visible where the two lapels fold into the jacket.
for side in (-1,1):
 coords=[(side*.044,1.082),(side*.063,1.100),(side*.081,1.095),(side*.101,1.074),(side*.116,1.051),
         (side*.102,1.038),(side*.101,1.020),(side*.082,1.027),(side*.060,1.045),(side*.053,1.058)]
 body=lambda x,z:yy(x,z)-.0038*g(z-1.083,.022)*g(abs(x)-.087,.042)
 panel('Folded collar with shaped notch '+str(side),coords,Lapel,-.0035,.0035,body)
 polyline('Tailored collar edge '+str(side),lineinterp([(side*.080,1.089),(side*.099,1.073),(side*.110,1.054),(side*.099,1.047),(side*.096,1.025),(side*.082,1.033),(side*.067,1.046)]),.00075,Seam,-.0057,body)
# One working chest pocket and its original brick signature tab.
c=[(.096,.983),(.152,.980),(.154,.922),(.147,.907),(.135,.904),(.108,.907),(.097,.919)]
d=panel('Indigo chest watch pocket',c,Pocket,-.0038,.0028)
polyline('Pocket double-stitched hem',lineinterp([(.101,.975),(.102,.920),(.110,.913),(.136,.909),(.147,.918),(.149,.974)]),.00072,Seam,-.0069)
polyline('Pocket opening line',lineinterp([(.097,.981),(.121,.979),(.152,.978)]),.00114,Edge,-.0064)
polyline('Pocket opening edge stitch',lineinterp([(.101,.975),(.120,.973),(.147,.972)]),.00059,Seam,-.0069)
p0=[(.132,.984),(.154,.983),(.154,.995),(.132,.996)]
panel('Ari brick label on chest pocket',p0,Rust,-.005,.002)
polyline('Brick label end thread',lineinterp([(.134,.994),(.151,.993)]),.00058,Thread,-.0071)
for si in (-1,1):
 p=[(si*.097,.867),(si*.099,.793),(si*.105,.781),(si*.144,.783),(si*.156,.798),(si*.159,.865)]
 polyline('Lower patch-pocket fine topstitch '+str(si),lineinterp(p),.00064,Seam,-.0046)
# Assets and required controls remain internal, forward-compatible with existing V21 shots.
for b in R.pose.bones:b.matrix_basis=Matrix.Identity(4)
S.frame_set(1);bpy.context.view_layer.update()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(D,'Ari-v22.blend'))
bpy.ops.object.select_all(action='DESELECT');R.select_set(True);bpy.context.view_layer.objects.active=R
for a in R.children:
 if a.type=='MESH':a.select_set(True)
p=os.path.join(D,'Ari-v22.glb')
bpy.ops.export_scene.gltf(filepath=p,export_format='GLB',use_selection=True,export_skins=True,export_morph=True,export_animations=False,export_yup=True)
with open(p,'rb') as f:
 assert struct.unpack('<III',f.read(12))==(0x46546c67,2,os.path.getsize(p))
 n,t=struct.unpack('<II',f.read(8));j=json.loads(f.read(n))
 k={z for x in j['meshes'] for z in x.get('extras',{}).get('targetNames',[])}
 assert k=={'Blink','Smile','GripL','GripR'} and len(R.data.bones)==17,(k,len(R.data.bones))
 print('Saved V22 GLB bytes',os.path.getsize(p),'required morphs',sorted(k),flush=True)

