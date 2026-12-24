from pathlib import Path
import bpy as b, numpy as np, math
from mathutils import Vector
from mathutils.bvhtree import BVHTree
P=Path(__file__).parent/'studio-v4'
def rgb(h): return (np.array(list(bytes.fromhex(h)))/255)**2.2
def colors(g,c):
 a=g.color_attributes.get('Coat')
 if a is None:a=g.color_attributes.new(name='Coat',type='FLOAT_COLOR',domain='POINT')
 rgba=np.ones((len(g.vertices),4),np.float32);rgba[:,:3]=c
 a.data.foreach_set('color',rgba.ravel())
def tube(name,path,radii,h):
 points=[];faces=[];N=12
 for i,(p,r) in enumerate(zip(path,radii)):
  tang=(Vector(path[min(i+1,len(path)-1)])-Vector(path[max(i-1,0)])).normalized()
  X=tang.cross(Vector((0,1,0))).normalized();Y=tang.cross(X)
  for k in range(N):
   a=k*math.tau/N
   points.append(Vector(p)+float(r)*(math.cos(a)*X+math.sin(a)*Y))
   if i:
    q=i*N+k;t=i*N+(k+1)%N
    faces.append((q-N,t-N,t,q))
 faces.extend([tuple(reversed(range(N))),tuple(range(len(points)-N,len(points)))])
 g=b.data.meshes.new(name);g.from_pydata(points,[],faces);g.update()
 o=b.data.objects.new(name,g);col.objects.link(o);o.parent=arm.parent
 colors(g,rgb(h));m=b.data.materials.get('Detail '+h)
 if m is None:
  m=b.data.materials.new('Detail '+h);m.diffuse_color=(*rgb(h),1);m.roughness=.38 if name=='Fang' else .76
 g.materials.append(m);g.polygons.foreach_set('use_smooth',np.ones(len(faces),bool))
 o.vertex_groups.new(name='Head').add(list(range(len(points))),1,'REPLACE')
 o.modifiers.new('Pose','ARMATURE').object=arm;o.hide_select=True
def eyes(o):
 g=o.data
 if len(g.vertices)==832:
  import bmesh
  bm=bmesh.new();bm.from_mesh(g)
  bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000001)
  bmesh.ops.triangulate(bm,faces=list(bm.faces))
  bmesh.ops.subdivide_edges(bm,edges=list(bm.edges),cuts=2,use_grid_fill=True)
  bm.to_mesh(g);bm.free();g.update()
  o.vertex_groups['Head'].add(list(range(len(g.vertices))),1,'REPLACE')
 v=np.array([tuple(pt.co) for pt in g.vertices])
 x,y,z=v.T
 u=(x-x.min())/np.ptp(x)*2-1;w=(z-z.min())/np.ptp(z)*2-1
 u+=.035*np.sign(x.mean())
 d=np.hypot(u*1.145,w);a=np.arctan2(w,u)
 tone=rgb(['e59530','dd8549','69d4ed'][j])
 c=np.tile(rgb('331920'),(len(x),1))
 c[np.hypot(u,w)<.955]=rgb('efd5b8')
 iris=d<.927
 c[iris]=rgb('25131a')
 ring=d<.86
 light=(.76-.48*w+.14*np.sin(a*52+np.cos(87*a))+.09*np.cos(a*99))*(.55+.55*np.exp(-((d-.68)/.115)**2))
 c[ring]=tone*light[ring,None]
 pupil=np.hypot(u*[1.63,1.14,1.23][j],w)
 c[pupil<.67]=rgb('110c18')
 c+=np.exp(-((w-.45)/.21)**2)[:,None]*rgb('263044')
 for xx,zz,r,h in [(-.255,.342,.148,'fffdf2'),(-.04,.504,.058,'fff5cf'),(.314,-.298,.072,'d5ebff')]:
  t=np.clip((r-np.hypot((u-xx)*1.17,w-zz))/.045+.5,0,1)
  c+=(rgb(h)-c)*t[:,None]
 colors(g,c)
 mat=g.materials[0];bs=mat.node_tree.nodes.get('Principled BSDF')
 bs.inputs['Roughness'].default_value=.145;bs.inputs['Coat Weight'].default_value=.3
 g.polygons.foreach_set('use_smooth',np.ones(len(g.polygons),bool))
for f in sorted(P.glob('*.blend')):
 b.ops.wm.open_mainfile(filepath=str(f))
 b.context.preferences.filepaths.save_version=0;b.context.preferences.filepaths.file_preview_type='NONE'
 sc=b.context.scene;sc.frame_set(1)
 for col in sc.collection.children:
  j=['Miso','Biscuit','Frost'].index(col.name)
  arm=next(o for o in col.objects if o.type=='ARMATURE')
  if arm.get('Midnight details'):continue
  fac=[.72,.99,1.23][j];up=[0,.008,.039][j]
  head=next(o for o in col.objects if o.name.split('.')[0] in ('hood','Balaclava'))
  tree=BVHTree.FromPolygons([v.co for v in head.data.vertices],[q.vertices[:] for q in head.data.polygons])
  def skin(x,z,h=0):
   pt=tree.ray_cast((x*fac,-1,(z+up)*fac),(0,1,0))[0]
   assert pt is not None
   return (pt.x,pt.y-h*fac,pt.z)
  for o in list(col.objects):
   if o.name.split('.')[0]=='eye':eyes(o)
  # A short, curved pair of milk teeth. One barely peeks out on Biscuit.
  for s in [-1,1]:
   xx=[.019,.017,.016][j]
   length=[.009,.008 if s<0 else .004,.012][j]
   zz=.266 if j==0 else .262
   path=[]
   for t in np.linspace(0,1,10):
    x=s*xx*(1-.17*t*t);z=zz-length*t
    y=skin(x,zz)[1]/fac if j==0 else (-.182 if j==1 else -.203)
    path.append((x*fac,(y+.002-.006*math.sin(t*2.25))*fac,(z+up)*fac))
   tube('Fang',path,fac*np.linspace(.0041,.00038,10),'fff1ce')
  # Visible repairs follow the actual curved balaclava.
  side=[1,-1,1][j];z0=[.411,.416,.414][j]
  thread=['bc9271','e6bb83','93929b'][j]
  for i in range([2,3,2][j]):
   x=side*(.037+i*.013);z=z0-.005*i
   for slope in [-1,1]:
    line=[skin(x+.0048*t,z+slope*.006*t,.00035+.0011*(1-t*t)) for t in np.linspace(-1,1,9)]
    tube('Cross stitch',line,[fac*.00114]*9,thread)
  if j==0:
   for s in [-1,1]:
    for i in range(3):
     start=skin(s*.027,.279-i*.005,.001)
     path=[(start[0]+s*fac*.073*t,start[1]-.018*math.sin(t*2),start[2]+fac*((.026-i*.017)*t-.012*t*t)) for t in np.linspace(0,1,16)]
     tube('Whisker',path,np.linspace(.00032,.00003,16),'edcfad')
  arm['Midnight details']=True
  print('EDIT',f.name,col.name,flush=True)
 b.ops.wm.save_as_mainfile(filepath=str(f),compress=True)


