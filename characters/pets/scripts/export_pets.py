from pathlib import Path
import bpy as b, numpy as np, hashlib,json
base=Path(__file__).parent
out=base/'work/pets'
out.mkdir(exist_ok=True,parents=True)
for name in ['Miso','Biscuit','Frost']:
 src=base/'studio-v4'/(name+'.blend')
 target=out/(name+'.glb')
 key=hashlib.sha256(src.read_bytes()+Path(__file__).read_bytes()).hexdigest()
 stamp=target.with_suffix('.json')
 if stamp.exists() and target.exists() and json.loads(stamp.read_text())==[key,hashlib.sha256(target.read_bytes()).hexdigest()]:
  print('HIT',name);continue
 b.ops.wm.open_mainfile(filepath=str(src))
 sc=b.context.scene
 arm=next(o for o in sc.objects if o.type=='ARMATURE')
 arm.animation_data_clear()
 for bone in arm.pose.bones:bone.matrix_basis.identity()
 b.context.view_layer.update()
 # Extract evaluated surfaces in neutral pose, retaining skin groups and baked Coat colours.
 dg=b.context.evaluated_depsgraph_get()
 for o in list(sc.objects):
  if o.type!='MESH':continue
  o.hide_select=False
  for mod in o.modifiers:
   if mod.type=='ARMATURE':mod.show_viewport=False
 b.context.view_layer.update()
 for o in list(sc.objects):
  if o.type!='MESH':continue
  g=b.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg)
  for mod in list(o.modifiers):
   if mod.type!='ARMATURE':o.modifiers.remove(mod)
   else:mod.show_viewport=True
  o.data=g
  a=g.color_attributes['Coat'];c=np.empty((len(g.vertices),4),np.float32)
  a.data.foreach_get('color',c.ravel());c[:,3]=1
  if o.name=='hood':
   # Remove photographed pupils under the movable eyes, using nearby tabby fur.
   xyz=np.array([v.co[:] for v in g.vertices])
   x,y,z=xyz.T
   dx=(np.abs(x)-.0314)/.0184; dz=(z-.244)/.0158
   inside=(y<-.08)&(dx*dx+dz*dz<1.13)
   c[inside,:3]=np.array([.67,.26,.055])*(.85+.15*np.sin(x[inside,None]*1357))
  a.data.foreach_set('color',c.ravel())
  old=g.materials[0]
  m=b.data.materials.new(o.name+' coat');m.diffuse_color=(1,1,1,1)
  bs=old.node_tree.nodes.get('Principled BSDF') if old.node_tree else None
  m.roughness=bs.inputs['Roughness'].default_value if bs else old.roughness
  m.metallic=bs.inputs['Metallic'].default_value if bs else old.metallic
  g.materials.clear();g.materials.append(m)
  for layer in list(g.uv_layers):g.uv_layers.remove(layer)
 b.context.view_layer.update()
 result=b.ops.export_scene.gltf(filepath=str(target),export_format='GLB',export_animations=False,export_skins=True,export_vertex_color='ACTIVE',export_image_format='NONE',export_yup=True,export_texcoords=False)
 assert 'FINISHED' in result
 stamp.write_text(json.dumps([key,hashlib.sha256(target.read_bytes()).hexdigest()]))
 print('EXPORTED',name,target.stat().st_size)

