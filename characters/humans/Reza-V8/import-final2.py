import bpy, pathlib
root=pathlib.Path(r"D:/Yoel/projectvideo/characters/humans/Reza-V8")
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root/"Reza-V8-Final2.glb"))
a=[o for o in bpy.data.objects if o.type=="ARMATURE"]
assert len(a)==1 and len(a[0].data.bones)==47
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(root/"Reza-V8-Final2.blend"))
print("BONES",len(a[0].data.bones),"PACKED IMAGES",sum(1 for i in bpy.data.images if i.packed_file),"MESHES",len([o for o in bpy.data.objects if o.type=="MESH"]))





