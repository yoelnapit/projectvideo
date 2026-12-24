import bpy as b, math
from mathutils import Vector, Matrix
from pathlib import Path
D=Path(__file__).resolve().parent
S=b.context.scene
C=b.data.collections['RANI | Air mail']
b.ops.object.select_all(action='DESELECT')
actors=[o for o in C.objects if o.type=='MESH']
dg=b.context.evaluated_depsgraph_get()
parts=[]
for o in actors:
 for mod in o.modifiers:
  if mod.type=='SUBSURF':mod.levels=min(1,mod.levels)
b.context.view_layer.update()
for o in actors:
 g=b.data.meshes.new_from_object(o.evaluated_get(dg))
 g.transform(Matrix.Scale(.45,4)@o.matrix_world)
 obj=b.data.objects.new('Mesh_'+o.name,g)
 S.collection.objects.link(obj)
 parts.append((obj,o.name.split('.')[0]))
for o in list(C.objects):b.data.objects.remove(o,do_unlink=True)
S.unit_settings.scale_length=1
for o in list(S.objects):
 if not o.name.startswith('Mesh_'):b.data.objects.remove(o,do_unlink=True)
A=b.data.armatures.new('RaniRig')
rig=b.data.objects.new('Rani',A);S.collection.objects.link(rig)
b.context.view_layer.objects.active=rig
b.ops.object.mode_set(mode='EDIT')
def bone(name,p,parent=None):
 j=A.edit_bones.new(name);j.head=Vector(p)*.45;j.tail=j.head+Vector((0,0,.062))
 if parent:j.parent=A.edit_bones[parent]
bone('hips',(0,0,1.55))
bone('spine',(0,0,1.83),'hips')
bone('head',(0,0,2.72),'spine')
for s,L in [(-1,'L'),(1,'R')]:
 bone('thigh'+L,(s*.194,0,1.55),'hips')
 bone('shin'+L,(s*.22,-.02,.875),'thigh'+L)
 bone('foot'+L,(s*.24,0,.20),'shin'+L)
 bone('arm'+L,(s*.355,0,2.33),'spine')
 bone('elbow'+L,(s*.505,0,1.96),'arm'+L)
 bone('hand'+L,(s*.586,-.10,1.525),'elbow'+L)
 bone('brow'+L,(s*.2,-.405,3.35),'head')
b.ops.object.mode_set(mode='OBJECT')
def blend(z,lo,hi,a,b):
 t=max(0,min(1,(z-lo)/(hi-lo)));t=t*t*(3-2*t)
 return [(a,1-t),(b,t)]
eyes=('Eye','Iris rim','Amber','Pupil','Gleam','Upper lid','Lower lid')
for o,name in parts:
 g=o.data
 if len(g.polygons)>800 and name not in eyes and name not in ('Smile crease','Lip tint','Rani | face'):
  m=o.modifiers.new('LOD','DECIMATE');m.ratio=.32 if name=='Palm' else .22
  b.context.view_layer.objects.active=o;b.ops.object.modifier_apply(modifier=m.name)
 L='R' if sum(v.co.x for v in g.vertices)>0 else 'L'
 groups={}
 for v in g.vertices:
  x,y,z=v.co/.45
  if name=='Jodhpurs':
   w=blend(z,.71,1.04,'shin'+L,'thigh'+L) if z<1.29 else blend(z,1.36,1.655,'thigh'+L,'hips')
  elif name.startswith('Boot') or name in ('Welt','Laces'):w=[('foot'+L,1)]
  elif name in ('Sleeve','Cuff','Cuff trim','Squadron','Palm'):
   w=blend(z,1.45,1.59,'hand'+L,'elbow'+L) if z<1.7 else blend(z,1.82,2.09,'elbow'+L,'arm'+L)
  elif name=='Neck':w=blend(z,2.59,2.82,'spine','head')
  elif name=='Brow':w=[('brow'+L,1)]
  elif name in ('Bomber','Knit waistband','Zip','Stripe','Pocket welt','Pocket stitch','Wing','Badge','Silk kerchief','Hem','Scarf tail'):w=blend(z,1.735,2.13,'hips','spine')
  else:w=[('head',1)]
  for key,weight in w:
   if weight>.000001:
    if key not in groups:groups[key]=o.vertex_groups.new(name=key)
    groups[key].add([v.index],weight,'REPLACE')
 o.select_set(True)
 if name in eyes:o.vertex_groups.new(name='Eyelids').add(list(range(len(g.vertices))),1,'REPLACE')
 if name=='Rani | face':face=o
b.context.view_layer.objects.active=face
b.ops.object.join()
body=face;body.name='RaniBody'
body.parent=rig
m=body.modifiers.new('Deform','ARMATURE');m.object=rig
body.shape_key_add(name='Basis')
blink=body.shape_key_add(name='Blink')
smile=body.shape_key_add(name='Smile')
lid=body.vertex_groups['Eyelids'].index
for v in body.data.vertices:
 x,y,z=v.co/.45
 if any(a.group==lid for a in v.groups):
  blink.data[v.index].co.z=(3.15+.018*(1-((abs(x)-.202)/.125)**2)+(z-3.15)*.038)*.45
  blink.data[v.index].co.y+=.004
 if y<-.26 and 2.80<z<3.02:
  smile.data[v.index].co.z+=.014*math.exp(-((z-2.943)/.041)**2-((abs(x)-.129)/.062)**2)
b.context.view_layer.objects.active=rig;rig.select_set(True)
b.ops.wm.save_as_mainfile(filepath=str(D/'out/Rani-rig.blend'))
b.ops.export_scene.gltf(filepath=str(D/'inputs/rani.glb'),use_selection=True,export_format='GLB',export_animations=False,export_morph=True,export_skins=True)

