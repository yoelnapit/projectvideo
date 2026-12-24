import bpy,sys,json,pathlib
argv=sys.argv[sys.argv.index('--')+1:]
src,dst=map(pathlib.Path,argv)
if dst.exists(): raise RuntimeError("Refusing to overwrite Blender file")
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(src))
armatures=[o for o in bpy.context.scene.objects if o.type=='ARMATURE']
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
if len(armatures)!=1 or len(armatures[0].data.bones)!=17:raise RuntimeError("Original 17-bone rig not retained")
bpy.ops.file.pack_all()
for o in bpy.context.selected_objects:o.select_set(False)
armatures[0].select_set(True);bpy.context.view_layer.objects.active=armatures[0]
bpy.ops.wm.save_as_mainfile(filepath=str(dst))
print(json.dumps({"blend":str(dst),"bones":len(armatures[0].data.bones),"meshObjects":len(meshes),"packedImages":sum(bool(i.packed_file) for i in bpy.data.images),"morphs":[(o.name,list(o.data.shape_keys.key_blocks.keys())) for o in meshes if o.data.shape_keys]},ensure_ascii=True))

