import bpy as b, numpy as np
from pathlib import Path
for p in Path(__file__).parent.glob('rigged/*.blend'):
 b.ops.wm.open_mainfile(filepath=str(p))
 sc=b.context.scene
 arms=[o for o in sc.objects if o.type=='ARMATURE']
 assert len(arms)==(3 if p.stem=='Pets' else 1)
 for arm in arms:
  objs=[o for o in arm.users_collection[0].objects if o.type=='MESH']
  assert all(o.modifiers[-1].object==arm for o in objs)
  dg=b.context.evaluated_depsgraph_get()
  def coords(o):
   e=o.evaluated_get(dg);a=np.empty(len(e.data.vertices)*3,np.float32);e.data.vertices.foreach_get('co',a)
   return a.reshape(-1,3)
  rest={o:coords(o) for o in objs}
  h=np.concatenate(list(rest.values()))[:,2]
  print('QA',p.stem,arm.name,len(arm.pose.bones),h.min(),h.max(),flush=True)
  if p.stem=='Pets':continue
  for bone in arm.pose.bones:
   bone.rotation_mode='XYZ';bone.rotation_euler.x=.15
   b.context.view_layer.update()
   assert max(np.abs(coords(o)-rest[o]).max() for o in objs)>.0001,bone.name
   bone.rotation_euler.x=0
  b.context.view_layer.update()
  assert max(np.abs(coords(o)-rest[o]).max() for o in objs)<.00001
  print('OK',p.stem)

