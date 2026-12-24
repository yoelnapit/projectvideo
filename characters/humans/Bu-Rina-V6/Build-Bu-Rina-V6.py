"""Bu Rina face study: work directly on the V5 head and preserve rig, mesh topology and cast."""
import bpy, os, json, math, struct, hashlib, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from collections import Counter, defaultdict
from pathlib import Path

ROOT=Path(r'D:\Yoel\projectvideo\characters\humans')
SOURCE=ROOT/'Bu-Rina-V5'/'Bu-Rina-V5.blend'
D=ROOT/'Bu-Rina-V6'
assert Path(bpy.data.filepath).resolve() == SOURCE.resolve()
head=bpy.data.objects['Bu Rina - unique mature face']
R=bpy.data.objects['BuRina']
mesh=head.data
if 'DEBUG_ONLY' in sys.argv:
    fs=[p for p in mesh.polygons if mesh.materials[p.material_index].name=='FacePeach']
    tree=BVHTree.FromPolygons([v.co for v in mesh.vertices], [list(p.vertices) for p in fs])
    for z in [1.173,1.186,1.199,1.212,1.225,1.236,1.247,1.258,1.269,1.280,1.291,1.305,1.317,1.33,1.346,1.365]:
        print(z,[round(hit.y,5) if (hit:=tree.ray_cast((x,-.55,z),(0,1,0),.70)[0]) is not None else None for x in [0,.013,.024,.043,.058,.075,.092,.113,.130]])
    raise SystemExit
hash_file=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
source_hash=hash_file(SOURCE)
v5_glb=SOURCE.with_suffix('.glb')
v5_glb_hash=hash_file(v5_glb)

def sat(v): return min(1.,max(0.,v))
def ramp(v,a,b): 
    x=sat((v-a)/(b-a)); return x*x*(3.-2.*x)
def g(x,s): return math.exp(-min(60.,(x/s)**2))
def blend(a,b,t): return a+(b-a)*t
def side(x): return 1 if x>=0 else -1
def rgb(h): return tuple(x/12.92 if x<.04045 else ((x+.055)/1.055)**2.4 for x in (int(h[i:i+2],16)/255 for i in (0,2,4)))

facial=False
eye_names={'Ivory','WarmEspresso','WarmBrownIris','AmberRing','Pupil','Catchlight','LidCrease'}
iris_names={'WarmBrownIris','AmberRing','Pupil','Catchlight'}
lip_names={'MouthLine','WarmLip'}
tags=[set() for _ in mesh.vertices]
group=defaultdict(list)
for p in mesh.polygons:
    n=mesh.materials[p.material_index].name
    group[n].append(tuple(p.vertices))
    for i in p.vertices:tags[i].add(n)
bases=[v.co.copy() for v in mesh.shape_keys.key_blocks['Basis'].data]
old_keys={k.name:[v.co.copy() for v in k.data] for k in mesh.shape_keys.key_blocks if k.name!='Basis'}
print('V5 face tags', {n: len(v) for n,v in group.items()})

def envelope(p):
    x,y,z=p
    a=abs(x)
    f=1-ramp(y,-.122,-.010)
    # A shorter, quieter cranium: ~24 mm lower crown, no hard line through the fringe.
    # Rebalance broad lower cheek and lengthen the interval under the eyes.
    z2=z-.020*ramp(z,1.365,1.523)-.0085*g(z-1.414,.064)*ramp(z,1.343,1.400)
    z2+=.0054*g(z-1.323,.043)*g(a-.056,.066)*f
    z2-=.0048*g(z-1.232,.055)*g(a-.015,.075)*f
    z2-=.0015*g(z-1.199,.028)*g(a,.048)*f
    x2=x*(1-.082*g(z-1.280,.058)*g(y+.076,.112)-.043*g(z-1.410,.079))
    x2+=side(x)*.0023*g(a-.091,.034)*g(z-1.216,.031)*g(y+.053,.081)
    # Keep the hair's same hairstyle and low roll, reduce back-heavy skull geometry.
    y2=y-.010*ramp(y,.025,.180)*g(z-1.379,.124)
    return Vector((x2,y2,z2))

def relief(p,t):
    x,y,z=p
    a=abs(x)
    out=envelope(p)
    f=1-ramp(y,-.106,-.04)
    # Smooth bridge flowing from glabella to nose tip, with a visible alar transition in side silhouette.
    out.y+=f*(-.0070*g(a,.025)*g(z-1.296,.049)-.0027*g(a,.026)*g(z-1.269,.019)
              +.0022*g(a-.028,.011)*g(z-1.250,.0108)-.0015*g(a-.019,.014)*g(z-1.261,.013))
    # Malar plane stands above softly hollowed lower cheek. Keep the warmth/flesh of her original face.
    out.y+=f*(-.0050*g(a-.083,.039)*g(z-1.287,.031)+.0035*g(a-.089,.036)*g(z-1.248,.030)
              -.0039*g(a-.093,.029)*g(z-1.216,.022)-.0021*g(a-.042,.042)*g(z-1.235,.017))
    # Genuine fold above orbital depth, with volume at lower lid rather than a painted line.
    out.y+=f*(.0034*g(a-.053,.032)*g(z-1.319,.018)-.0035*g(a-.057,.038)*g(z-1.341,.017)
              -.0020*g(a-.055,.036)*g(z-1.295,.011)+.0010*g(a-.056,.034)*g(z-1.285,.0086))
    # Chin carries some volume into jaw profile; mouth adopts a warmer single corner lift.
    out.y+=f*(-.0041*g(a,.054)*g(z-1.192,.024)+.0031*g(a,.034)*g(z-1.212,.006))
    if t & eye_names:
        s=side(x); u=x-s*.054
        out.x-=.105*u
        # Upper and lower apertures also move together with shape-key deformation.
        out.z-=.145*(z-1.307)
        out.z+=.040*(a-.054) + (.0007 if s<0 else -.0005)
        # The eyeball's surrounding structure shifts backward slightly without changing the profile space.
        out.y+=.0020-.0014*g(u,.021)
    if 'WarmBrow' in t:
        out.z-=.0031+.0010*g(a-.033,.028)
        out.z+=.0013*g(a-.062,.028)*side(x)
        out.y+=.0018
    if t & lip_names:
        out.x*=.931
        out.z+=.0015*g(x-.044,.031) - .0010*g(x+.040,.020) - .0007*g(x,.021)
    return out

face=group['FacePeach']
eye=group['Ivory']
new=[relief(p,t) for p,t in zip(bases,tags)]
# Anchor facial plates to the sculpt. Draw into surfaces, not flat boards floating over the cheeks.
face_tree=BVHTree.FromPolygons(new,face)
old_face_tree=BVHTree.FromPolygons(bases,face)
eye_tree=BVHTree.FromPolygons(new,eye)
eye_hits=defaultdict(int)
centers={s:sum((new[i] for i,t in enumerate(tags) if side(new[i].x)==s and 'Pupil' in t),Vector()) / sum(1 for i,t in enumerate(tags) if side(new[i].x)==s and 'Pupil' in t) for s in [-1,1]}
def surface_y(tree,x,z):
    p=tree.ray_cast(Vector((x,-.42,z)),Vector((0,1,0)),.65)[0]
    return p.y if p is not None else None
for i,(newp,orig,t) in enumerate(zip(new,bases,tags)):
    if t & iris_names and 'Ivory' not in t:
        s=side(orig.x)
        center=centers[s]
        x=center.x+.865*(newp.x-center.x)+.00105
        z=center.z+.875*(newp.z-center.z)+.0013
        y=surface_y(eye_tree,x,z)
        if y is None:
            x,z=newp.x,newp.z
            y=surface_y(eye_tree,x,z)
        if y is not None:
            pad=max(off for k,off in {'WarmBrownIris':.00099,'AmberRing':.00136,'Pupil':.00172,'Catchlight':.00209}.items() if k in t)
            newp.x,newp.y,newp.z=x,y-pad,z
            eye_hits['anchored']+=1
        else: eye_hits['nohit']+=1
    elif (t & lip_names or 'WarmBrow' in t) and 'FacePeach' not in t:
        y=surface_y(face_tree,newp.x,newp.z)
        if y is not None:
            # V5 brow and lip had separate shell offsets; retain minute room only to prevent z-fighting.
            pad=.00094 if 'WarmBrow' in t else (.00088+.00021*g(newp.x,.031) if 'MouthLine' in t else .00039+.00016*g(newp.x,.033))
            newp.y=y-pad

for i,(a,b) in enumerate(zip(bases,new)):
    key=mesh.shape_keys.key_blocks['Basis'].data[i]
    key.co=b
    t=tags[i]
    for name,base in old_keys.items():
        delta=base[i]-a
        if name=='Blink' and t & eye_names and 'FacePeach' not in t:
            x=b.x
            side_x=side(x)
            c=centers[side_x]
            az=abs(x)
            u=(az-abs(c.x))/.036
            # Arc of a settled lid: lower than open midline, rounded across the eyeball, fading at canthi.
            close_z=1.302+.0063*(1-min(1,u*u)) + .034*(az-.049) + (.001 if side_x<0 else -.0005)
            if 'LidCrease' in t and not ('WarmEspresso' in t):
                close_z+=.0044+.0005*u*u
            elif 'WarmEspresso' in t:
                close_z+=max(-.00072,min(.00074,(b.z-c.z)*.052))
            cy=surface_y(face_tree,x,close_z)
            if cy is not None:
                outline='WarmEspresso' in t and not ('Ivory' in t)
                target_y=cy+(.0050 if not outline else (-.00133+.00077*min(1,abs(u)**2.9)))
                if 'LidCrease' in t and not ('WarmEspresso' in t):
                    target_y=cy+.0020
                mesh.shape_keys.key_blocks[name].data[i].co=Vector((x,target_y,close_z))
                continue
            delta.x*=.896;delta.z*=.860
        elif name=='Blink':
            delta.x*=.896;delta.z*=.860
        if name=='Smile':
            delta.x*=.794;delta.z*=.855
        mesh.shape_keys.key_blocks[name].data[i].co=b+delta
    mesh.vertices[i].co=b

warm=rgb('c8957a'); copper=rgb('b67365'); soft=rgb('ce9f84'); crease=rgb('b28275')
sk=mesh.color_attributes['BlushCol']
for i,(p,t) in enumerate(zip(bases,tags)):
    if 'FacePeach' not in t:continue
    x,y,z=p
    a=abs(x);f=1-ramp(y,-.145,-.056)
    cheek=.21*g(a-.083,.046)*g(z-1.274,.038)*f
    nose=.11*g(a,.038)*g(z-1.268,.025)*f
    jaw=.08*g(a-.069,.067)*g(z-1.209,.031)*f
    orbital=.103*g(a-.051,.038)*g(z-1.292,.014)*f
    sun=.15*g(a-.07,.059)*g(z-1.322,.038)*f+.063*g(a,.059)*g(z-1.390,.061)*f
    sk.data[i].color=tuple(blend(blend(blend(w,u,sat(cheek+nose+jaw)),v,orbital),b,sun) for w,u,v,b in zip(warm,copper,crease,soft))+(1.,)

modified={head.name}
assetParts=('side-part scalp','low swept bun','ear shell','ear stud')
for ob in bpy.data.objects:
    if ob.type=='MESH' and any(x in ob.name.lower() for x in assetParts):
        for v in ob.data.vertices:
            v.co=envelope(v.co)
        ob.data.update();modified.add(ob.name)
mesh.update()
# Retain skinning and key names; update only the two brow pivots to follow the sculpt.
bpy.ops.object.select_all(action='DESELECT');R.select_set(True);bpy.context.view_layer.objects.active=R
bpy.ops.object.mode_set(mode='EDIT')
for name in ['browL','browR']:
    b=R.data.edit_bones[name];span=b.tail-b.head
    b.head=relief(b.head,{'WarmBrow'});b.tail=b.head+span
bpy.ops.object.mode_set(mode='OBJECT')

for n,he in {'Ivory':'dccbb8','WarmEspresso':'533c33','WarmBrownIris':'553b30','AmberRing':'785043','Pupil':'322823','Catchlight':'bba493','LidCrease':'aa796d','WarmBrow':'4e3530','MouthLine':'8c524b','WarmLip':'b87870'}.items():
    m=bpy.data.materials.get(n)
    if not m or not m.node_tree:continue
    col=rgb(he)+(1.,)
    m.diffuse_color=col
    for node in m.node_tree.nodes:
        if node.type=='BSDF_PRINCIPLED':node.inputs['Base Color'].default_value=col
if eyebrow:=bpy.data.materials.get('WarmBrow'):
    print('Brow',eyebrow.diffuse_color[:])

S=bpy.context.scene
S['character_version']='Bu Rina V6 - Face Study'
S['production_note']='V5 original untouched; revised facial geometry; hair silhouette adjusted only to fit revised skull; original outfit, body and rig retained.'
head['V6 facial reform']='Cranium, malar & orbital landscape, nasal profile, asymmetrical mouth and skin tone'
for k in mesh.shape_keys.key_blocks[1:]: k.value=0.
for k in ('Blink','Smile'):
    assert max((v.co-b.co).length for v,b in zip(mesh.shape_keys.key_blocks[k].data,mesh.shape_keys.key_blocks['Basis'].data))>.001
bpy.context.view_layer.update()
bpy.context.preferences.filepaths.save_version=0
out=D/'Bu-Rina-V6.blend'
glb=D/'Bu-Rina-V6.glb'
bpy.ops.wm.save_as_mainfile(filepath=str(out))
for ob in bpy.data.objects:
    if ob.type=='MESH':ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_skins=True,export_morph=True,export_animations=False,export_yup=True)
with open(glb,'rb') as f:
    a,b,c=struct.unpack('<III',f.read(12))
    assert (a,b,c)==(0x46546c67,2,glb.stat().st_size)
    size,kind=struct.unpack('<II',f.read(8))
    info=json.loads(f.read(size))
def inspect(p):
    with open(p,'rb') as f:
        f.seek(12)
        size,_=struct.unpack('<II',f.read(8))
        j=json.loads(f.read(size))
    return {m['name']:m for m in j['meshes']},j
oldmeshes,old_j=inspect(v5_glb)
newmeshes,new_j=inspect(glb)
assert len(info['skins'])==len(old_j['skins'])
assert len(info['skins'][0]['joints'])==len(R.data.bones)==17
keys={n for ob in info['meshes'] for n in ob.get('extras',{}).get('targetNames',[])}
assert keys=={'Blink','Smile','GripL','GripR'}
assert source_hash==hash_file(SOURCE) and v5_glb_hash==hash_file(v5_glb)
v=[(p-a).length for p,a,t in zip(new,bases,tags) if 'FacePeach' in t]
assert len([d for d in v if d>.002])>8000
report={'unchanged_v5_source_sha256':source_hash,'unchanged_v5_glb_sha256':v5_glb_hash,
 'visible_mesh_data_changed':sorted(modified), 'face_vertices':len(v),'face_vertices_moved_over_2mm':len([d for d in v if d>.002]),
 'max_face_move_mm':round(max(v)*1000,2),'crown_delta_mm':round((max(p.z for p,t in zip(bases,tags) if 'FacePeach' in t)-max(p.z for p,t in zip(new,tags) if 'FacePeach' in t))*1000,2),
 'bones':len(R.data.bones),'exported_morphs':sorted(keys),'v5_mesh_count':len(oldmeshes),'v6_mesh_count':len(newmeshes),
 'iris_surface':eye_hits,
 'files':{p.name:p.stat().st_size for p in [out,glb]}}
(D/'face-study-audit.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps(report,indent=2))
