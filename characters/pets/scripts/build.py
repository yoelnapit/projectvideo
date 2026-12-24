import bpy as b, json, numpy as np, math
from pathlib import Path
P=Path(__file__).parent
b.ops.wm.read_factory_settings(use_empty=True)
sc=b.context.scene
b.context.preferences.filepaths.save_version=0
b.context.preferences.filepaths.file_preview_type='NONE'
data=json.loads((P/'work/mesh.json').read_text())
photo=b.data.images.load(str(P/'inputs/kucing.jpeg'))
assert tuple(photo.size)==(1024,1024)
photo.pack()
def rgb(h):return np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])**2.2
def mat(name,h,attr=False,pic=False,grain=0,metal=0,rough=.63):
 m=b.data.materials.new(name);m.use_nodes=True
 m.diffuse_color=(*rgb(h),1)
 n=m.node_tree.nodes;link=m.node_tree.links.new
 bs=n.get('Principled BSDF');base=bs.inputs['Base Color']
 base.default_value=m.diffuse_color;bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal
 if attr:
  a=n.new('ShaderNodeVertexColor');a.layer_name='Coat';a.location=(-650,200)
  link(a.outputs[0],base)
 if pic:
  t=n.new('ShaderNodeTexImage');t.image=photo;t.location=(-700,0)
  mix=n.new('ShaderNodeMixRGB');mix.location=(-390,270)
  link(a.outputs[1],mix.inputs[0]);link(a.outputs[0],mix.inputs[1]);link(t.outputs[0],mix.inputs[2]);link(mix.outputs[0],base)
 if grain:
  noise=n.new('ShaderNodeTexNoise');noise.location=(-650,-360);noise.inputs['Scale'].default_value=grain
  bump=n.new('ShaderNodeBump');bump.location=(-360,-300);bump.inputs['Strength'].default_value=.32;bump.inputs['Distance'].default_value=.00055
  link(noise.outputs[0],bump.inputs['Height']);link(bump.outputs[0],bs.inputs['Normal'])
 return m
def add(o):
 col.objects.link(o);o.parent=root
def oval(name,xyz,r,m,angle=0):
 b.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=28,location=xyz)
 o=b.context.object;sc.collection.objects.unlink(o);add(o);o.name=name;o.scale=r;o.rotation_euler.y=angle
 o.data.materials.append(m);a=o.data.color_attributes.new(name='Coat',type='FLOAT_COLOR',domain='POINT');a.data.foreach_set('color',np.tile(np.array(m.diffuse_color,np.float32),len(o.data.vertices)));o.data.polygons.foreach_set('use_smooth',np.ones(len(o.data.polygons),bool))
def mesh(name,v,f,m,c=None,alpha=None,uv=None):
 g=b.data.meshes.new(name);g.from_pydata(v.tolist(),[],f.tolist());g.update()
 o=b.data.objects.new(name,g);add(o);g.materials.append(m)
 g.polygons.foreach_set('use_smooth',np.ones(len(g.polygons),bool))
 if uv is not None:
  l=g.uv_layers.new();idx=np.empty(len(g.loops),np.int32);g.loops.foreach_get('vertex_index',idx)
  l.data.foreach_set('uv',np.asarray(uv[idx],np.float32).ravel())
 if c is None:c=m.diffuse_color[:3]
 if c is not None:
  a=g.color_attributes.new(name='Coat',type='FLOAT_COLOR',domain='POINT')
  rgba=np.ones((len(v),4),np.float32);rgba[:,:3]=c
  if alpha is not None:rgba[:,3]=alpha
  a.data.foreach_set('color',rgba.ravel())
 return o
def ear(s):
 # tapered, rounded pinna
 rows=[(.111,.381,.056,.039),(.121,.416,.058,.037),(.139,.47,.036,.023),(.151,.515,.012,.009),(.152,.522,.001,.001)]
 for inner in (0,1):
  v=[];faces=[]
  for i,(x,z,w,d) in enumerate(rows):
   for j in range(40):
    a=j*math.pi/20
    v.append((s*x+w*math.cos(a)*(1-.35*inner),-.028+d*math.sin(a)-inner*d*.42,z-inner*.011))
    k=i*40+j;q=i*40+(j+1)%40
    if i:faces.append([k-40,q-40,q,k])
  o=mesh('Pinna',np.array(v),np.array(faces),lining if inner else dark)
  o.modifiers.new('Soft edge','SUBSURF').levels=2
S=2.36*.215/1.188
H=.789*S;D=.049*S;U=.86*S
for j,(name,coat,hood,trim,iris) in enumerate([('Miso','e78938','211c19','574b40','a35b21'),('Biscuit','c27942','283e39','d59351','924b22'),('Frost','556377','22273d','88bdd0','66bce0')]):
 col=b.data.collections.new(name);sc.collection.children.link(col)
 root=b.data.objects.new(name+' | move',None);col.objects.link(root);root.empty_display_size=.03
 fur=mat('Fleece '+name,coat,True,grain=128)
 face=mat('Hood '+name,hood,True,j==0,190)
 glass=mat('Eyes '+name,iris,True,rough=.19)
 knit=mat('Rib '+name,hood,grain=95)
 dark=mat('Ear '+name,'673922' if j==1 else coat,grain=100)
 lining=mat('Velvet','b77970',grain=90)
 milk=mat('Muzzle','ffe2b5' if j==1 else 'ebeff3',grain=85)
 nose=mat('Nose','21191b',grain=38,rough=.38)
 white=mat('Glint','fffaf3',rough=.15)
 hardware={h:mat('Audio '+h,trim if h=='52515c' else h,metal=.55 if h!='14121a' else 0,rough=.39) for h in ['14121a','52515c','23232c','f7d79f']}
 for d in data:
  k=d['kind'];v=np.array(d['p']).reshape(-1,3)[:,[0,2,1]];v[:,1]*=-1
  f=np.array(d.get('i') or range(len(v))).reshape(-1,3)
  x,y,z=v.T;c=uv=alpha=None
  if k=='hood':
   m=face;c=np.tile(rgb(hood),(len(v),1))
   if not j:
    uv=np.array(d['uv']).reshape(-1,2);alpha=d['mask']
    pixels=np.empty(1024*1024*4,np.float32);photo.pixels.foreach_get(pixels)
    ix,iy=np.clip(uv*1024,0,1023).astype(int).T
    c+=(pixels.reshape(1024,1024,4)[iy,ix,:3]**2.2-c)*np.array(alpha)[:,None]
   else:
    a=np.abs(x/U);w=(z-H)/U
    mask=(y<-.06)&(w<.14-.10*(a/.26)**6)&(w>-.022-.059*np.sin(np.minimum(a/.2,1)*1.57)**2)&(a<.253)
    c[mask]=rgb(coat)
    c[mask&((a<.023+.043*np.maximum(0,1-w/.1))|(((a-.119)/.091)**2+((w+.017)/.082)**2<1))]=rgb('ffdeaf' if j==1 else 'eaedf3')
    c[mask&(((a-.124)/.045)**2+((w-.082)/.019)**2<1)]=rgb('ffc878' if j==1 else 'f9f7ef')
    c*=np.random.default_rng(23).uniform(.85,1.15,(len(v),1))
  elif k=='eye':
   m=glass;u,w=np.array(d['eye']).reshape(-1,2).T;r=np.hypot(u*1.19,w)
   c=np.tile(rgb('241518'),(len(v),1));c[r<.93]=rgb('f7d9b3');c[r<.85]=rgb(iris);c[r<.65]=rgb('120e0d')
   c[np.hypot(u-.26,w-.34)<.15]=rgb('fffafa')
   if j:oval('Catchlight',(np.mean(x)+.006,-D-.335*U,H+.009),(.0026,)*3,white)
  elif k in hardware:
   if j and k=='f7d79f':continue
   m=hardware[k]
  elif k=='ffffff':m=knit;k='Boom foam'
  else:
   m=fur;c=np.tile(rgb(coat),(len(v),1))
   if 'color' in d:
    if d.get('i'):c*=np.array(d['color']).reshape(-1,3);k='Tail'
    else:
     k='Guard hairs'
     if not j:c=np.array(d['color']).reshape(-1,3)
   if j:
    c[((z<.034)&(y<-.06))|((np.abs(x)<.042)&(y<-.044)&(z>.08))]=rgb('ffe4be' if j==1 else 'ebeef4')
    if k=='Tail':c[x<.127]=rgb('f6e7ce')
   elif k!='Tail':c[(y<-.05)&(z>.045)&(z<.115)]*=(.78+.21*np.cos(z[(y<-.05)&(z>.045)&(z<.115)]*285))[:,None]
  mesh(k,v,f,m,c,alpha,uv)
 oval('Rolled collar',(0,-.008,.207),(.104,.097,.036),knit)
 if j:
  for s in [-1,1]:
   if j==1:oval('Drop ear',(s*.153,.016,.29),(.049,.036,.105),dark,-s*.21)
   else:ear(s)
   oval('Cheek',(s*.017,-.159,.276),(.029,.029,.025),milk)
   oval('Nostril',(s*.010,-.198,.289),(.004,.002,.003),nose)
  oval('Chin',(0,-.153,.258),(.037,.022,.017),milk)
  oval('Leather nose',(0,-.184,.29),(.024,.016,.015),nose)
  oval('Smile',(0,-.176,.262),(.019,.005,.005),nose)
  if j==1:oval('Tongue',(0,-.18,.253),(.012,.006,.014),lining)
  else:oval('Tag',(0,-.11,.18),(.018,.005,.019),hardware['52515c'])
 b.context.view_layer.update()
 root.location.z=-min((o.matrix_world@v.co).z for o in col.objects if o.type=='MESH' for v in o.data.vertices)
 b.context.view_layer.update()
 for area in b.context.screen.areas:
  if area.type=='VIEW_3D':
   from mathutils import Quaternion
   sp=area.spaces.active;sp.overlay.show_overlays=False;sp.shading.color_type='VERTEX'
   r=sp.region_3d;r.view_location=(0,0,.25);r.view_distance=.76;r.view_rotation=Quaternion((.707107,.707107,0,0));r.view_perspective='ORTHO'
 b.ops.wm.save_as_mainfile(filepath=str(P/'out'/(name+'.blend')),compress=True,copy=True)
 sc.collection.children.unlink(col)
for name,x in [('Miso',0),('Biscuit',-.48),('Frost',.48)]:
 col=b.data.collections[name];sc.collection.children.link(col);b.data.objects[name+' | move'].location.x=x
for area in b.context.screen.areas:
 if area.type=='VIEW_3D':
  from mathutils import Quaternion
  r=area.spaces.active.region_3d;r.view_location=(0,0,.25);r.view_distance=1.45;r.view_rotation=Quaternion((.707107,.707107,0,0));r.view_perspective='ORTHO'
b.ops.wm.save_as_mainfile(filepath=str(P/'out/Pets.blend'),compress=True)

