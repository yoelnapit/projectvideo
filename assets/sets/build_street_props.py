"""
Reusable Blender 5.1 PBR street-prop generator for ProjectVideo (`assets/sets/`).
Produces beveled, ergonomically shaped, textured GLB assets with embedded PNG PBR maps:
  - assets/sets/park_bench.glb
  - assets/sets/streetlamp.glb

Run:
  "C:\\Program Files\\Blender Foundation\\Blender 5.1\\blender.exe" --background --python assets/sets/build_street_props.py
"""
import math
import os
import pathlib
import numpy as np
import bpy
from mathutils import Vector

OUT_DIR = pathlib.Path(__file__).resolve().parent
TEX_DIR = OUT_DIR / "textures"
TEX_DIR.mkdir(parents=True, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def generate_wood_maps(size=512):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / size
    grain = (
        0.55 * np.sin(2.0 * math.pi * (y * 14.0 + 0.08 * np.sin(2.0 * math.pi * x * 2.0)))
        + 0.25 * np.sin(2.0 * math.pi * (y * 37.0 + 0.04 * np.cos(2.0 * math.pi * x * 3.0)))
        + 0.20 * np.sin(2.0 * math.pi * (y * 83.0 + 0.02 * np.sin(2.0 * math.pi * x * 5.0)))
    )
    rng = np.random.default_rng(7)
    fine = rng.normal(0.0, 0.05, (size, size)).astype(np.float32)
    h = np.clip(0.5 + 0.35 * grain + fine, 0.0, 1.0)

    # Warm weathered walnut-oak albedo
    albedo = np.zeros((size, size, 4), dtype=np.float32)
    albedo[..., 0] = 0.26 + 0.16 * h
    albedo[..., 1] = 0.16 + 0.10 * h
    albedo[..., 2] = 0.09 + 0.05 * h
    albedo[..., 3] = 1.0

    # Roughness (matte weathered wood: 0.68..0.88)
    rough = np.clip(0.68 + 0.20 * (1.0 - h), 0.0, 1.0)
    rough_rgba = np.stack([rough, rough, rough, np.ones_like(rough)], axis=-1)

    # Tangent-space OpenGL normal map
    dx = (np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)) * 1.4
    dy = (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) * 2.2
    nx, ny, nz = -dx, dy, np.ones_like(h)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-8
    nrm_rgba = np.stack([(nx / norm) * 0.5 + 0.5, (ny / norm) * 0.5 + 0.5, (nz / norm) * 0.5 + 0.5, np.ones_like(h)], axis=-1)

    def save_img(name, arr, colorspace):
        p = TEX_DIR / name
        img = bpy.data.images.new(name, width=size, height=size, alpha=False)
        img.colorspace_settings.name = colorspace
        img.pixels.foreach_set(arr.ravel())
        img.filepath_raw = str(p)
        img.file_format = "PNG"
        img.save()
        return img

    return (
        save_img("oak_albedo.png", albedo, "sRGB"),
        save_img("oak_rough.png", rough_rgba, "Non-Color"),
        save_img("oak_normal.png", nrm_rgba, "Non-Color"),
    )


def generate_iron_maps(size=256):
    rng = np.random.default_rng(19)
    n1 = rng.normal(0.5, 0.14, (size, size)).astype(np.float32)
    h = np.clip(0.5 * n1 + 0.25 * np.roll(n1, 1, axis=0) + 0.25 * np.roll(n1, 1, axis=1), 0.0, 1.0)
    albedo = np.zeros((size, size, 4), dtype=np.float32)
    albedo[..., 0] = 0.09 + 0.05 * h
    albedo[..., 1] = 0.10 + 0.05 * h
    albedo[..., 2] = 0.11 + 0.06 * h
    albedo[..., 3] = 1.0

    rough = np.clip(0.42 + 0.24 * h, 0.0, 1.0)
    rough_rgba = np.stack([rough, rough, rough, np.ones_like(rough)], axis=-1)

    dx = (np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)) * 0.9
    dy = (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) * 0.9
    nx, ny, nz = -dx, dy, np.ones_like(h)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-8
    nrm_rgba = np.stack([(nx / norm) * 0.5 + 0.5, (ny / norm) * 0.5 + 0.5, (nz / norm) * 0.5 + 0.5, np.ones_like(h)], axis=-1)

    def save_img(name, arr, colorspace):
        p = TEX_DIR / name
        img = bpy.data.images.new(name, width=size, height=size, alpha=False)
        img.colorspace_settings.name = colorspace
        img.pixels.foreach_set(arr.ravel())
        img.filepath_raw = str(p)
        img.file_format = "PNG"
        img.save()
        return img

    return (
        save_img("iron_albedo.png", albedo, "sRGB"),
        save_img("iron_rough.png", rough_rgba, "Non-Color"),
        save_img("iron_normal.png", nrm_rgba, "Non-Color"),
    )


def make_pbr_mat(name, albedo_img, rough_img, nrm_img, metallic=0.0, uv_scale=2.0, nrm_strength=0.65):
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

    t_col = nt.nodes.new("ShaderNodeTexImage")
    t_col.image = albedo_img
    nt.links.new(mp.outputs["Vector"], t_col.inputs["Vector"])
    nt.links.new(t_col.outputs["Color"], bsdf.inputs["Base Color"])

    t_rgh = nt.nodes.new("ShaderNodeTexImage")
    t_rgh.image = rough_img
    nt.links.new(mp.outputs["Vector"], t_rgh.inputs["Vector"])
    nt.links.new(t_rgh.outputs["Color"], bsdf.inputs["Roughness"])

    t_nrm = nt.nodes.new("ShaderNodeTexImage")
    t_nrm.image = nrm_img
    nt.links.new(mp.outputs["Vector"], t_nrm.inputs["Vector"])
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = nrm_strength
    nt.links.new(t_nrm.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def add_beveled_box(name, size, loc, rot=(0, 0, 0), bevel_w=0.008, segs=2, mat=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bev = obj.modifiers.new("Bevel", "BEVEL")
    bev.width = bevel_w
    bev.segments = segs
    bpy.ops.object.modifier_apply(modifier="Bevel")
    bpy.ops.object.shade_smooth()
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.cube_project(cube_size=0.6)
    bpy.ops.object.mode_set(mode="OBJECT")
    if mat:
        obj.data.materials.append(mat)
    return obj


def build_park_bench():
    clear_scene()
    w_alb, w_rgh, w_nrm = generate_wood_maps()
    i_alb, i_rgh, i_nrm = generate_iron_maps()
    wood_mat = make_pbr_mat("WeatheredOak", w_alb, w_rgh, w_nrm, metallic=0.0, uv_scale=1.6, nrm_strength=0.8)
    iron_mat = make_pbr_mat("CastIron", i_alb, i_rgh, i_nrm, metallic=0.78, uv_scale=2.2, nrm_strength=0.55)
    brass_mat = bpy.data.materials.new("CarriageBoltBrass")
    brass_mat.use_nodes = True
    bsdf = brass_mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.76, 0.58, 0.28, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.90
    bsdf.inputs["Roughness"].default_value = 0.34

    parts = []
    # Curved ergonomic seat slats (5 beveled planks with subtle dip & front waterfall roll)
    seat_profile = [
        (-0.18, 0.405, -0.22),
        (-0.09, 0.418, -0.05),
        (0.00, 0.415, 0.04),
        (0.09, 0.410, 0.09),
        (0.175, 0.416, 0.14),
    ]
    for idx, (y_off, z_h, tilt) in enumerate(seat_profile):
        parts.append(add_beveled_box(f"SeatSlat_{idx}", (1.52, 0.074, 0.032), (0.0, y_off, z_h), (tilt, 0, 0), 0.007, 2, wood_mat))

    # Ergonomic reclined backrest slats (4 beveled planks)
    back_profile = [
        (0.205, 0.54, 1.38),
        (0.228, 0.64, 1.36),
        (0.250, 0.74, 1.35),
        (0.272, 0.84, 1.34),
    ]
    for idx, (y_off, z_h, tilt) in enumerate(back_profile):
        parts.append(add_beveled_box(f"BackSlat_{idx}", (1.52, 0.078, 0.030), (0.0, y_off, z_h), (tilt, 0, 0), 0.007, 2, wood_mat))

    # Cast-iron side frames + center support strap
    for s_idx, sx in enumerate((-0.66, 0.66)):
        parts.append(add_beveled_box(f"FrontLeg_{s_idx}", (0.048, 0.052, 0.41), (sx, -0.17, 0.205), (-0.08, 0, 0), 0.010, 2, iron_mat))
        parts.append(add_beveled_box(f"FootPadF_{s_idx}", (0.076, 0.092, 0.020), (sx, -0.1864, 0.010), (0, 0, 0), 0.004, 1, iron_mat))
        parts.append(add_beveled_box(f"BackLeg_{s_idx}", (0.048, 0.052, 0.88), (sx, 0.23, 0.43), (0.16, 0, 0), 0.010, 2, iron_mat))
        parts.append(add_beveled_box(f"FootPadB_{s_idx}", (0.076, 0.092, 0.020), (sx, 0.160, 0.010), (0, 0, 0), 0.004, 1, iron_mat))
        parts.append(add_beveled_box(f"SeatRail_{s_idx}", (0.042, 0.44, 0.042), (sx, 0.01, 0.388), (0.02, 0, 0), 0.008, 2, iron_mat))
        parts.append(add_beveled_box(f"ArmRest_{s_idx}", (0.062, 0.42, 0.028), (sx, 0.02, 0.595), (0.02, 0, 0), 0.009, 2, iron_mat))
        parts.append(add_beveled_box(f"ArmPost_{s_idx}", (0.040, 0.040, 0.20), (sx, -0.16, 0.495), (0, 0, 0), 0.008, 2, iron_mat))
        # Subtle brass carriage bolts on slats
        for by, bz in ((-0.18, 0.422), (0.00, 0.432), (0.175, 0.433)):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.008, location=(sx, by, bz))
            b = bpy.context.active_object
            b.scale = (1, 1, 0.45)
            b.data.materials.append(brass_mat)
            parts.append(b)

    # Center brace under seat
    parts.append(add_beveled_box("CenterCrossbar", (1.28, 0.036, 0.036), (0.0, 0.0, 0.34), (0, 0, 0), 0.006, 1, iron_mat))

    out_glb = OUT_DIR / "park_bench.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(out_glb),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
    )
    print(f"[OK] Exported {out_glb} ({out_glb.stat().st_size / 1e6:.2f} MB)")


def build_streetlamp():
    clear_scene()
    i_alb, i_rgh, i_nrm = generate_iron_maps()
    iron_mat = make_pbr_mat("LampCastIron", i_alb, i_rgh, i_nrm, metallic=0.80, uv_scale=2.0, nrm_strength=0.6)
    glass_mat = bpy.data.materials.new("WarmLanternGlass")
    glass_mat.use_nodes = True
    bsdf = glass_mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (1.0, 0.88, 0.65, 1.0)
    bsdf.inputs["Emission Color"].default_value = (1.0, 0.78, 0.42, 1.0)
    bsdf.inputs["Emission Strength"].default_value = 3.2
    bsdf.inputs["Roughness"].default_value = 0.22

    def add_cyl(name, r1, r2, depth, z, verts=16, mat=iron_mat):
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=(0, 0, z))
        o = bpy.context.active_object
        o.name = name
        bpy.ops.object.shade_smooth()
        o.data.materials.append(mat)
        return o

    # Stepped ornamental base
    add_cyl("BasePlinth", 0.16, 0.14, 0.14, 0.07, 12)
    add_cyl("BaseTaper", 0.13, 0.072, 0.56, 0.42, 12)
    add_cyl("CollarLow", 0.095, 0.095, 0.05, 0.72, 16)
    # Tapered column
    add_cyl("Column", 0.058, 0.036, 1.72, 1.60, 16)
    add_cyl("CollarTop", 0.068, 0.068, 0.045, 2.47, 16)
    # Hexagonal lantern base, glowing glass core, struts, and roof cap
    add_cyl("LanternFloor", 0.095, 0.14, 0.09, 2.53, 6)
    add_cyl("LanternGlass", 0.115, 0.145, 0.30, 2.72, 6, glass_mat)
    for k in range(6):
        ang = k * (math.pi / 3.0)
        x = math.cos(ang) * 0.132
        y = math.sin(ang) * 0.132
        add_beveled_box(f"Strut_{k}", (0.014, 0.014, 0.32), (x, y, 2.72), (0, 0, ang), 0.002, 1, iron_mat)
    add_cyl("LanternRoof", 0.23, 0.05, 0.16, 2.95, 6)
    add_cyl("Finial", 0.032, 0.006, 0.10, 3.08, 10)

    out_glb = OUT_DIR / "streetlamp.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(out_glb),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
    )
    print(f"[OK] Exported {out_glb} ({out_glb.stat().st_size / 1e6:.2f} MB)")


if __name__ == "__main__":
    build_park_bench()
    build_streetlamp()
