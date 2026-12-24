"""Blender 5.1 headless, baked character layers. No camera-axis conversion:
the world stays in Three coordinates, both cameras use local -Z and +Y up."""
import bpy, sys, math, json, base64, pathlib, numpy as np
from mathutils import Matrix, Vector

engine, samples, *files = sys.argv[sys.argv.index('--')+1:]
full_scene=engine=='scene'
if full_scene:
    engine='cycles'
def unpack(text, kind):
    return np.frombuffer(base64.b64decode(text),dtype=kind)

def material(spec):
    name=spec['name'].lower()
    m=bpy.data.materials.new(spec['name'])
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*spec['color'],1)
    skin=any(k in name for k in ('peach','skin','cheek','concha'))
    eye=any(k in name for k in ('iris','pupil','catchlight','ivory'))
    cloth=any(k in name for k in ('denim','cloth','wool','sweater','skirt','rib','pinafore','knit','jacket','oxford','chino','vest','sock','twill'))
    hair=any(k in name for k in ('hair','chestnut','espresso waves'))
    leather='leather' in name
    if spec.get('colors'):
        attr=m.node_tree.nodes.new('ShaderNodeAttribute')
        attr.attribute_name='Tint'
        m.node_tree.links.new(attr.outputs['Color'],p.inputs['Base Color'])
    p.inputs['Roughness'].default_value=.23 if eye else .79 if cloth else .54
    if skin:
        p.inputs['Subsurface Weight'].default_value=.095
        p.inputs['Subsurface Scale'].default_value=.006
    if eye:
        p.inputs['Coat Weight'].default_value=.3
        p.inputs['Coat Roughness'].default_value=.19
    if hair:
        for socket in p.inputs:
            if socket.name.startswith('Anisotropic') and 'Rotation' not in socket.name:
                socket.default_value=.34
                break
    textile=spec.get('textile')
    if textile and spec.get('fiber'):
        if textile not in ('knit','rib','linen','denim','hair','leather'):
            raise ValueError('Unknown swatch')
        nodes=m.node_tree.nodes
        wire=m.node_tree.links.new
        rest=nodes.new('ShaderNodeAttribute')
        rest.attribute_name='Fiber'
        coords=nodes.new('ShaderNodeVectorMath')
        coords.operation='MULTIPLY'
        coords.inputs[1].default_value=(spec['tileScale'],)*3
        wire(rest.outputs['Vector'],coords.inputs[0])
        def sample_map(channel):
            path=pathlib.Path(__file__).resolve().parents[1]/'engine'/'textures'/(textile+'-'+channel+'.png')
            tex=nodes.new('ShaderNodeTexImage')
            tex.image=bpy.data.images.load(str(path),check_existing=True)
            tex.image.colorspace_settings.name='Non-Color'
            tex.projection='BOX'
            tex.projection_blend=.38
            wire(coords.outputs[0],tex.inputs['Vector'])
            return tex.outputs['Color']
        dye=sample_map('albedo')
        mix=nodes.new('ShaderNodeMixRGB')
        mix.blend_type='MULTIPLY'
        mix.inputs[0].default_value=1
        if spec.get('colors'):
            wire(attr.outputs['Color'],mix.inputs[1])
        else:
            mix.inputs[1].default_value=(*spec['color'],1)
        wire(dye,mix.inputs[2])
        gain=nodes.new('ShaderNodeVectorMath')
        gain.operation='SCALE'
        gain.inputs['Scale'].default_value=1.26
        wire(mix.outputs[0],gain.inputs[0])
        wire(gain.outputs[0],p.inputs['Base Color'])
        split=nodes.new('ShaderNodeSeparateColor')
        wire(sample_map('surface'),split.inputs[0])
        wire(split.outputs[2],p.inputs['Roughness'])
        bump=nodes.new('ShaderNodeBump')
        bump.inputs['Distance'].default_value=.0012
        bump.inputs['Strength'].default_value=.36
        wire(dye,bump.inputs['Height'])
        wire(bump.outputs[0],p.inputs['Normal'])
        p.inputs['Sheen Weight'].default_value=.038 if cloth else .012
    elif cloth or hair or leather:
        n=m.node_tree.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value=1
        if spec.get('fiber'):
            rest=m.node_tree.nodes.new('ShaderNodeAttribute')
            rest.attribute_name='Fiber'
            grain=m.node_tree.nodes.new('ShaderNodeVectorMath')
            grain.operation='MULTIPLY'
            grain.inputs[1].default_value=(320,19,270) if hair else (280,280,280) if leather else (190,102,164)
            m.node_tree.links.new(rest.outputs['Vector'],grain.inputs[0])
            m.node_tree.links.new(grain.outputs[0],n.inputs['Vector'])
        else:
            n.inputs['Scale'].default_value=165
        b=m.node_tree.nodes.new('ShaderNodeBump')
        b.inputs['Distance'].default_value=.0006
        b.inputs['Strength'].default_value=.17
        m.node_tree.links.new(n.outputs['Fac'],b.inputs['Height'])
        m.node_tree.links.new(b.outputs['Normal'],p.inputs['Normal'])
        p.inputs['Sheen Weight'].default_value=.038 if cloth else .012
    return m

def run(src):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene
    data=json.loads(pathlib.Path(src+'.scene.json').read_text())
    s.render.engine={'cycles':'CYCLES','eevee':'BLENDER_EEVEE'}[engine]
    if engine=='cycles':
        s.cycles.samples=int(samples)
        s.cycles.max_bounces=4
        s.cycles.use_denoising=True
        s.cycles.device='CPU'
    else:
        s.eevee.taa_render_samples=int(samples)
    s.render.film_transparent=True
    s.render.resolution_percentage=100
    w,h=data['width'],data['height']
    s.render.resolution_x=w
    s.render.resolution_y=h
    def link(name,block):
        obj=bpy.data.objects.new(name,block)
        s.collection.objects.link(obj)
        return obj
    cam=bpy.data.cameras.new('Approved camera')
    cam.sensor_fit='VERTICAL'
    cam.lens=cam.sensor_height*data['zoom']/(2*math.tan(math.radians(data['fov'])/2))
    cam.clip_start=.08
    s.camera=link('Camera',cam)
    s.camera.matrix_world=Matrix(np.array(data['matrix']).reshape(4,4).T.tolist())
    for spec in data['meshes']:
        pos=unpack(spec['pos'],'<f4').reshape(-1,3)
        faces=unpack(spec['idx'],'<u4').reshape(-1,3)
        mesh=bpy.data.meshes.new(spec['name'])
        mesh.from_pydata(pos.tolist(),[],faces.tolist())
        mesh.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=bool))
        if spec.get('fiber'):
            coords=mesh.attributes.new(name='Fiber',type='FLOAT_VECTOR',domain='POINT')
            coords.data.foreach_set('vector',unpack(spec['fiber'],'<f4').copy())
        if spec.get('colors'):
            tint=mesh.color_attributes.new(name='Tint',type='FLOAT_COLOR',domain='POINT')
            tint.data.foreach_set('color',unpack(spec['colors'],'<f4').copy())
        mesh.update()
        link(spec['name'],mesh)
        mesh.materials.append(material(spec))
    if engine=='cycles' and data.get('set'):
        env=data['set']
        shapes={}
        for part in env['shapes']:
            geom=bpy.data.meshes.new('Bounce geometry')
            geom.from_pydata(unpack(part['pos'],'<f4').reshape(-1,3).tolist(),[],unpack(part['idx'],'<u4').reshape(-1,3).tolist())
            geom.update()
            shapes[part['id']]=geom
        materials={}
        for item in env['instances']:
            geo=shapes[item['id']]
            key=tuple(item['color'])+(item['roughness'],item['metal'])
            if key not in materials:
                mat=bpy.data.materials.new('Indirect surface')
                mat.use_nodes=True
                shader=mat.node_tree.nodes.get('Principled BSDF')
                shader.inputs['Base Color'].default_value=(*item['color'],1)
                shader.inputs['Roughness'].default_value=item['roughness']
                shader.inputs['Metallic'].default_value=item['metal']
                materials[key]=mat
            if len(geo.materials)==0:
                geo.materials.append(materials[key])
            obj=link('Set bounce',geo)
            obj.material_slots[0].link='OBJECT'
            obj.material_slots[0].material=materials[key]
            obj.matrix_world=Matrix(np.array(item['matrix']).reshape(4,4).T.tolist())
            obj.visible_camera=full_scene
        for spec in env['points']:
            source=bpy.data.lights.new('Practical','POINT')
            source.energy=spec['power']*10
            source.color=spec['color']
            source.shadow_soft_size=.15
            link('Practical',source).location=spec['position']
        s.cycles.use_adaptive_sampling=True
        s.cycles.adaptive_threshold=.04
    s.world=bpy.data.worlds.new('Skylight')
    s.world.color=(.38,.42,.51)
    for light in data['lights']:
        sun=bpy.data.lights.new('Soft key','SUN')
        sun.energy=light['energy']*1.28
        sun.color=light['color']
        sun.angle=.19
        obj=link('Sun',sun)
        obj.rotation_euler=(-Vector(light['dir'])).to_track_quat('-Z','Y').to_euler()
    s.render.image_settings.file_format='PNG'
    s.render.image_settings.color_mode='RGBA'
    s.view_settings.view_transform='AgX'
    s.render.filepath=src+'.light.png'
    bpy.ops.render.render(write_still=True)
    def rgba(file):
        im=bpy.data.images.load(file,check_existing=False)
        a=np.empty(w*h*4,dtype=np.float32)
        im.pixels.foreach_get(a)
        return a.reshape(-1,4)
    base=rgba(src)
    mask=rgba(src+'.mask.png')[:,0]
    layer=rgba(src+'.light.png')
    valid=(mask>.9)&(layer[:,3]>.95)
    coverage=valid.sum()/max(1,(mask>.9).sum())
    if (mask>.9).sum()==0 and (layer[:,3]>.95).sum()==0:
        coverage=1
    if full_scene and not data.get('set',{}).get('instances'):
        raise ValueError('Missing opaque environment')
    if coverage<.92:
        raise ValueError('Check projection, coverage '+str(coverage))
    # Retain original ink at antialiased edges. Avoid binary alpha noise on moving silhouettes.
    matte=(mask*layer[:,3]).reshape(h,w)
    inside=np.pad(matte,1,mode='edge')
    feather=sum(inside[j:j+h,i:i+w] for i in range(3) for j in range(3))/9
    mix=.68*mask*np.clip((layer[:,3]-.22)/.78,0,1)*feather.ravel()
    if full_scene:
        mix=np.clip(layer[:,3],0,1)
    # Mix in linear light. PNG and JPEG buffers from the loader are display encoded.
    def decode(rgb):
        return np.where(rgb<=.04045,rgb/12.92,((rgb+.055)/1.055)**2.4)
    rgb=decode(base[:,:3])*(1-mix[:,None])+decode(layer[:,:3])*mix[:,None]
    base[:,:3]=np.where(rgb<=.0031308,rgb*12.92,1.055*rgb**(1/2.4)-.055)
    out=bpy.data.images.new('Composite',width=w,height=h,float_buffer=False)
    out.pixels.foreach_set(base.ravel())
    out.file_format='PNG'
    out.filepath_raw=src+'.png'
    out.save()
    print('CINEMA',src,'coverage',round(coverage,5),flush=True)
for file in files:
    run(file)
