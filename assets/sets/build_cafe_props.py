"""
Reusable Blender 5.1 PBR cafe-prop generator for ProjectVideo (`assets/sets/`).
Reuses existing `assets/sets/textures/` oak & iron maps and creates beveled,
grounded (`min.z == 0` in Blender Z-up -> `min.y == 0` in glTF Y-up) GLB assets:
  - assets/sets/cafe_table.glb
  - assets/sets/cafe_chair.glb
  - assets/sets/coffee_mug.glb

Run:
  "C:\\Program Files\\Blender Foundation\\Blender 5.1\\blender.exe" --background --python assets/sets/build_cafe_props.py
"""
import math
import pathlib
import bpy
from mathutils import Vector

OUT_DIR = pathlib.Path(__file__).resolve().parent
TEX_DIR = OUT_DIR / "textures"


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def load_tex(name, colorspace):
    img = bpy.data.images.load(str(TEX_DIR / name), check_existing=True)
    img.colorspace_settings.name = colorspace
    img.pack()
    return img


def make_pbr_mat(name, prefix, metallic=0.0, uv_scale=2.0, nrm_strength=0.6):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = metallic
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (uv_scale, uv_scale, 1.0)
    nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])

    t_alb = nt.nodes.new("ShaderNodeTexImage")
    t_alb.image = load_tex(f"{prefix}_albedo.png", "sRGB")
    nt.links.new(mp.outputs["Vector"], t_alb.inputs["Vector"])
    nt.links.new(t_alb.outputs["Color"], bsdf.inputs["Base Color"])

    t_rgh = nt.nodes.new("ShaderNodeTexImage")
    t_rgh.image = load_tex(f"{prefix}_rough.png", "Non-Color")
    nt.links.new(mp.outputs["Vector"], t_rgh.inputs["Vector"])
    nt.links.new(t_rgh.outputs["Color"], bsdf.inputs["Roughness"])

    t_nrm = nt.nodes.new("ShaderNodeTexImage")
    t_nrm.image = load_tex(f"{prefix}_normal.png", "Non-Color")
    nt.links.new(mp.outputs["Vector"], t_nrm.inputs["Vector"])
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = nrm_strength
    nt.links.new(t_nrm.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def make_solid_mat(name, rgba, roughness=0.35, metallic=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return mat


def bevel_and_smooth(obj, width=0.005, segments=2):
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.ops.object.shade_smooth()


def box_uv(obj):
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.cube_project(cube_size=1.0)
    bpy.ops.object.mode_set(mode="OBJECT")


def ground_and_export(filename):
    bpy.ops.object.select_all(action="SELECT")
    depsgraph = bpy.context.evaluated_depsgraph_get()
    min_z = float("inf")
    max_z = float("-inf")
    xs, ys = [], []
    for obj in bpy.context.selected_objects:
        if obj.type != "MESH":
            continue
        ev = obj.evaluated_get(depsgraph)
        for corner in ev.bound_box:
            wc = ev.matrix_world @ Vector(corner)
            min_z = min(min_z, wc.z)
            max_z = max(max_z, wc.z)
            xs.append(wc.x)
            ys.append(wc.y)
    if min_z < float("inf"):
        for obj in bpy.context.selected_objects:
            obj.location.z -= min_z
    bpy.context.view_layer.update()
    out_path = OUT_DIR / filename
    bpy.ops.export_scene.gltf(
        filepath=str(out_path),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
    )
    print(
        f"EXPORTED {filename}: size={out_path.stat().st_size/1024:.1f} KB | "
        f"W={max(xs)-min(xs):.3f} D={max(ys)-min(ys):.3f} H={max_z-min_z:.3f} m"
    )


def build_cafe_table():
    clear_scene()
    oak = make_pbr_mat("CafeOak", "oak", metallic=0.0, uv_scale=1.6, nrm_strength=0.55)
    iron = make_pbr_mat("CafeIron", "iron", metallic=0.78, uv_scale=2.2, nrm_strength=0.45)

    # Round beveled walnut-oak tabletop at height 0.73m
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.34, depth=0.032, location=(0, 0, 0.714))
    top = bpy.context.active_object
    top.name = "TableTop"
    bevel_and_smooth(top, width=0.006, segments=3)
    box_uv(top)
    top.data.materials.append(oak)

    # Under-table mounting spider collar
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.14, depth=0.018, location=(0, 0, 0.689))
    spider = bpy.context.active_object
    spider.name = "TableSpider"
    bevel_and_smooth(spider, width=0.003, segments=2)
    box_uv(spider)
    spider.data.materials.append(iron)

    # Tapered central cast-iron column
    bpy.ops.mesh.primitive_cone_add(vertices=28, radius1=0.044, radius2=0.032, depth=0.65, location=(0, 0, 0.355))
    col = bpy.context.active_object
    col.name = "TableColumn"
    bpy.ops.object.shade_smooth()
    box_uv(col)
    col.data.materials.append(iron)

    # Weighted rounded base disc
    bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=0.22, depth=0.030, location=(0, 0, 0.015))
    base = bpy.context.active_object
    base.name = "TableBase"
    bevel_and_smooth(base, width=0.010, segments=3)
    box_uv(base)
    base.data.materials.append(iron)

    ground_and_export("cafe_table.glb")


def build_cafe_chair():
    clear_scene()
    oak = make_pbr_mat("ChairOak", "oak", metallic=0.0, uv_scale=1.8, nrm_strength=0.55)
    iron = make_pbr_mat("ChairIron", "iron", metallic=0.80, uv_scale=2.2, nrm_strength=0.45)

    # Seat slab at 0.45m top height
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.435))
    seat = bpy.context.active_object
    seat.name = "ChairSeat"
    seat.scale = (0.42, 0.40, 0.030)
    bpy.ops.object.transform_apply(scale=True)
    bevel_and_smooth(seat, width=0.009, segments=3)
    box_uv(seat)
    seat.data.materials.append(oak)

    # Slightly reclined backrest panel
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -0.195, 0.72), rotation=(math.radians(-10), 0, 0))
    back = bpy.context.active_object
    back.name = "ChairBack"
    back.scale = (0.39, 0.024, 0.20)
    bpy.ops.object.transform_apply(scale=True)
    bevel_and_smooth(back, width=0.008, segments=3)
    box_uv(back)
    back.data.materials.append(oak)

    # 4 splayed tapered iron legs
    leg_coords = [(-0.165, 0.155, -0.05, -0.05), (0.165, 0.155, -0.05, 0.05), (-0.165, -0.155, 0.05, -0.05), (0.165, -0.155, 0.05, 0.05)]
    for i, (lx, ly, rx, ry) in enumerate(leg_coords):
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.013, depth=0.43, location=(lx, ly, 0.215), rotation=(rx, ry, 0))
        leg = bpy.context.active_object
        leg.name = f"ChairLeg_{i}"
        bpy.ops.object.shade_smooth()
        box_uv(leg)
        leg.data.materials.append(iron)

    # Twin iron backrest uprights
    for i, ux in enumerate([-0.135, 0.135]):
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.011, depth=0.33, location=(ux, -0.175, 0.565), rotation=(math.radians(-10), 0, 0))
        up = bpy.context.active_object
        up.name = f"ChairPost_{i}"
        bpy.ops.object.shade_smooth()
        box_uv(up)
        up.data.materials.append(iron)

    ground_and_export("cafe_chair.glb")


def build_coffee_mug():
    clear_scene()
    ceramic = make_solid_mat("StonewareCream", (0.88, 0.85, 0.80, 1.0), roughness=0.22, metallic=0.0)
    coffee = make_solid_mat("DarkCoffee", (0.08, 0.04, 0.02, 1.0), roughness=0.10, metallic=0.0)

    # Thick hollow stoneware mug via cylinder + solidify-style inner cup
    bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=0.041, depth=0.095, location=(0, 0, 0.0475))
    body = bpy.context.active_object
    body.name = "MugBody"
    bevel_and_smooth(body, width=0.003, segments=2)
    body.data.materials.append(ceramic)

    # Coffee liquid disc slightly recessed inside top rim
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.036, depth=0.003, location=(0, 0, 0.094))
    liq = bpy.context.active_object
    liq.name = "CoffeeLiquid"
    bpy.ops.object.shade_smooth()
    liq.data.materials.append(coffee)

    # Curved ergonomic handle
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.026,
        minor_radius=0.0055,
        major_segments=24,
        minor_segments=12,
        location=(0.040, 0, 0.050),
        rotation=(math.radians(90), 0, 0),
    )
    handle = bpy.context.active_object
    handle.name = "MugHandle"
    bpy.ops.object.shade_smooth()
    handle.data.materials.append(ceramic)

    ground_and_export("coffee_mug.glb")


if __name__ == "__main__":
    build_cafe_table()
    build_cafe_chair()
    build_coffee_mug()
