import bpy as b
from pathlib import Path
for p in Path(__file__).parent.glob('out/*.blend'):
 b.ops.wm.open_mainfile(filepath=str(p))
 sc=b.context.scene
 print('QA',p.stem,len(sc.objects),[c.name for c in sc.collection.children],sum(bool(i.packed_file) for i in b.data.images),min((o.matrix_world@v.co).z for o in sc.objects if o.type=='MESH' for v in o.data.vertices))
