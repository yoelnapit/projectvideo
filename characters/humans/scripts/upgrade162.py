"""Extend the approved 1.70 m Rani rig. No camera, lighting or render work."""
import bpy as b
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
D=Path(__file__).parent
rig=b.data.objects['Rani']
body=b.data.objects['RaniBody']
mesh=body.data
names=['Thumb','Index','Middle','Ring','Little']
b.context.view_layer.objects.active=rig
b.ops.object.mode_set(mode='EDIT')
for s,k in [(-1,'L'),(1,'R')]:
 for j,name in enumerate(names):
  joint=rig.data.edit_bones.new(name+k)
  joint.parent=rig.data.edit_bones['hand'+k]
  joint.head=Vector((s*(.594 if not j else .626),-.19 if not j else -.21+(j-1)*.052,1.422 if not j else 1.34))*.45
  joint.tail=joint.head+Vector((0,0,.024))
b.ops.object.mode_set(mode='OBJECT')
for k in 'LR':
 hand=body.vertex_groups['hand'+k]
 groups=[body.vertex_groups.new(name=n+k) for n in names]
 for v in mesh.vertices:
  x,y,z=v.co/.45
  if z>1.45 or not any(w.group==hand.index and w.weight>.999 for w in v.groups):continue
  thumb=abs(x)<.59 and y<-.192
  j=0 if thumb else max(1,min(4,1+round((y+.21)/.052)))
  w=min(1,max(0,((1.45 if thumb else 1.37)-z)/.07))
  if w:
   groups[j].add([v.index],w,'REPLACE')
   hand.add([v.index],1-w,'REPLACE')
# Project iris motion onto the actual white of the eye, retaining layer offsets.
lid=body.vertex_groups['Eyelids'].index
ids={v.index for v in mesh.vertices if any(w.group==lid for w in v.groups)}
polys=[p for p in mesh.polygons if p.vertices[0] in ids]
def material(p):return mesh.materials[p.material_index].name
white=BVHTree.FromPolygons([v.co for v in mesh.vertices],[p.vertices[:] for p in polys if material(p)=='Ivory'])
iris={i for p in polys if material(p) in ('Amber','Espresso','Pupil','Catchlight') for i in p.vertices}
assert iris
def depth(x,z):
 hit=white.ray_cast(Vector((x,-1,z)),Vector((0,1,0)))[0]
 return hit.y if hit else None
for name,dx,dz in [('LookLeft',-.009,0),('LookRight',.009,0),('LookUp',0,.005),('LookDown',0,-.0036)]:
 key=body.shape_key_add(name=name,from_mix=False)
 for i in iris:
  x,y,z=mesh.vertices[i].co
  old=depth(x,z);new=depth(x+dx,z+dz)
  if old is not None and new is not None:key.data[i].co=Vector((x+dx,y+new-old,z+dz))
sad=body.shape_key_add(name='Frown',from_mix=False)
for v,d in zip(mesh.vertices,body.data.shape_keys.key_blocks['Smile'].data):
 sad.data[v.index].co=v.co-(d.co-v.co)*1.2
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=str(D/'out/Rani-16.2.blend'))
b.ops.export_scene.gltf(filepath=str(D/'out/Rani-16.2.glb'),use_selection=True,export_format='GLB',export_animations=False,export_morph=True,export_skins=True,export_morph_normal=False)

