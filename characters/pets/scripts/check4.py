from pathlib import Path
import bpy as b,numpy as np
files=list(Path(__file__).parent.glob('studio-v4/*.blend'))
assert len(files)==4
for p in files:
 b.ops.wm.open_mainfile(filepath=str(p))
 s=b.context.scene
 arms=[o for o in s.objects if o.type=='ARMATURE']
 assert len(arms)==(3 if p.stem=='Pets' else 1)
 print('OPEN',p.name,len(arms),flush=True)
 for a in arms:
  detail=[o for o in a.users_collection[0].objects if o.name.split('.')[0] in ('eye','Fang','Cross stitch','Whisker')]
  assert sum(o.name.startswith('Fang') for o in detail)==2
  assert sum(o.name.startswith('eye') and len(o.data.vertices)>4000 for o in detail)==2
  for o in detail:
   assert o.modifiers[-1].object==a
   group=o.vertex_groups['Head']
   assert all(group.weight(v.index)>.999 for v in o.data.vertices)
  print('DETAIL',a.name,len(detail))
  if a.name.startswith('Miso'):continue
  objs=[o for o in a.users_collection[0].objects if o.type=='MESH']
  assert not any(o.name.startswith(('Scarf','Bow','Bell','Snow')) for o in objs)
  assert any(o.name.startswith('Pendant') for o in objs)
  assert a.animation_data.action
  if p.stem=='Pets':continue
  bones=a.pose.bones
  for o in objs:
   if o.name.startswith(('Mic foam','Earcup shell','Padded leather','Anodised rail','EQ','Boom and fittings')):
    assert max(o.data.materials[0].diffuse_color[:3])<.025
  ms=[]; paws=[];tails=[]
  dg=b.context.evaluated_depsgraph_get()
  for i in range(1,122):
   s.frame_set(i)
   ms.append([np.array(x.matrix.to_quaternion()) for x in bones])
   def positions(k):
    points=[]
    for o in objs:
     if o.name.startswith(k):
      me=o.evaluated_get(dg).data
      v=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',v)
      points.append(v.reshape(-1,3))
    return np.concatenate(points)
   paws.append(positions(('Toe','forepaw')))
   tails.append(positions('Tail')[:,2].min()+a.parent.location.z)
  q=np.array(ms)
  delta=2*np.arccos(np.clip(abs((q[1:]*q[:-1]).sum(axis=2)),0,1))*180/np.pi
  slip=np.max(np.linalg.norm(np.array(paws)-paws[0],axis=2))
  print('MOTION',a.name,'loop',abs(q[0]-q[-1]).max(),'peak degrees',delta.max(),'paw mm',slip*1000,'tail min',min(tails),flush=True)
  assert abs(q[0]-q[-1]).max()<.0001 and slip<.001 and min(tails)>-.0001 and delta.max()<13


