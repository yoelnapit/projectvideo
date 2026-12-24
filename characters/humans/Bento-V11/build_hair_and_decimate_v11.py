"""Blender 5.1 helper for Bento-V11:
  1) Builds sculpted temple/sideburn hair tufts (closing bald temple gaps under beanie)
     + smooth inner nape hair shell (eliminating harsh dark horizontal bar in back view) -> HairPatch.glb
  2) Cleanly decimates SweaterRaw.glb (Bento black wool 272k -> ~60k tris, rib 42k -> ~19k tris) -> SweaterOpt.glb
"""
from math import cos, pi, sin
from pathlib import Path
import bmesh
import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
RAW_SWEATER = HERE / "SweaterRaw.glb"
OUT_HAIR = HERE / "HairPatch.glb"
OUT_SWEATER = HERE / "SweaterOpt.glb"


def build_hair_lock(bm, uv_layer, spine_pts, radii_x, radii_z, segs=12, side_sign=1.0):
    """Build a smooth rounded tapered hair tuft along a 3D spine curve in Three.js Y-up coords (converted to Blender Z-up)."""
    # Three.js (x, y, z) -> Blender (x, -z, y)
    def to_bl(p):
        return Vector((p[0], -p[2], p[1]))

    pts = [to_bl(p) for p in spine_pts]
    rings = []
    n_rows = len(pts)
    for r_i, c in enumerate(pts):
        if r_i == 0:
            tangent = (pts[1] - pts[0]).normalized()
        elif r_i == n_rows - 1:
            tangent = (pts[-1] - pts[-2]).normalized()
        else:
            tangent = (pts[r_i + 1] - pts[r_i - 1]).normalized()
        # Outward normal roughly horizontal radial away from head X=0
        out = Vector((side_sign, 0.0, 0.0))
        u = tangent.cross(out)
        if u.length < 1e-4:
            u = Vector((0.0, 1.0, 0.0))
        else:
            u.normalize()
        v_dir = u.cross(tangent).normalized()
        rx, rz = radii_x[r_i], radii_z[r_i]
        ring = []
        for s in range(segs):
            a = (s / segs) * 2.0 * pi
            p = c + v_dir * (cos(a) * rx) + u * (sin(a) * rz)
            ring.append(bm.verts.new(p))
        rings.append(ring)

    for r_i in range(n_rows - 1):
        r0, r1 = rings[r_i], rings[r_i + 1]
        v0, v1 = r_i / (n_rows - 1), (r_i + 1) / (n_rows - 1)
        for s in range(segs):
            ns = (s + 1) % segs
            f = bm.faces.new((r0[s], r0[ns], r1[ns], r1[s]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (s / segs, v0)
            f.loops[1][uv_layer].uv = ((s + 1) / segs, v0)
            f.loops[2][uv_layer].uv = ((s + 1) / segs, v1)
            f.loops[3][uv_layer].uv = (s / segs, v1)

    # Smooth capped root & tip
    c_top = bm.verts.new(pts[0])
    c_bot = bm.verts.new(pts[-1])
    for s in range(segs):
        ns = (s + 1) % segs
        ft = bm.faces.new((c_top, rings[0][ns], rings[0][s]))
        fb = bm.faces.new((c_bot, rings[-1][s], rings[-1][ns]))
        ft.smooth = True
        fb.smooth = True
        for f in (ft, fb):
            for lp in f.loops:
                lp[uv_layer].uv = (0.5, 0.0 if f is ft else 1.0)


def build_nape_shell(bm, uv_layer):
    """Smooth curved inner nape hair skirt hugging the rear skull behind pointed back hair tips."""
    # Covers angle phi in [pi - 0.92, pi + 0.92] around rear (-Z in Three.js -> +Y in Blender)
    cols = 20
    # (Three.js y, outer radiusX, outer radiusZ, thickness)
    rows = [
        (1.445, 0.212, 0.232, 0.016),
        (1.390, 0.215, 0.234, 0.018),
        (1.335, 0.210, 0.224, 0.018),
        (1.288, 0.194, 0.200, 0.015),
        (1.258, 0.168, 0.168, 0.008),
    ]
    grid_out = []
    grid_in = []
    for ri, (ty, rx, rz, thick) in enumerate(rows):
        row_o, row_i = [], []
        for ci in range(cols + 1):
            frac = ci / cols
            ang = (frac - 0.5) * 1.95  # radians centered at back (-Z)
            sx = sin(ang)
            cz = -cos(ang)
            # Three.js (x, y, z) -> Blender (x, -z, y)
            # Slight downward wave at bottom edge so it blends softly behind hair tips
            wy = ty - (0.012 * cos(frac * 5.0 * pi) if ri == len(rows) - 1 else 0.0)
            row_o.append(bm.verts.new((sx * rx, -cz * rz, wy)))
            row_i.append(bm.verts.new((sx * (rx - thick), -cz * (rz - thick), wy)))
        grid_out.append(row_o)
        grid_in.append(row_i)

    for ri in range(len(rows) - 1):
        v0, v1 = ri / (len(rows) - 1), (ri + 1) / (len(rows) - 1)
        for ci in range(cols):
            u0, u1 = ci / cols, (ci + 1) / cols
            fo = bm.faces.new((grid_out[ri][ci], grid_out[ri][ci + 1], grid_out[ri + 1][ci + 1], grid_out[ri + 1][ci]))
            fi = bm.faces.new((grid_in[ri][ci], grid_in[ri + 1][ci], grid_in[ri + 1][ci + 1], grid_in[ri][ci + 1]))
            for f in (fo, fi):
                f.smooth = True
                f.loops[0][uv_layer].uv = (u0, v0)
                f.loops[1][uv_layer].uv = (u1, v0)
                f.loops[2][uv_layer].uv = (u1, v1)
                f.loops[3][uv_layer].uv = (u0, v1)
    # Close bottom edge cleanly
    last = len(rows) - 1
    for ci in range(cols):
        f = bm.faces.new((grid_out[last][ci], grid_out[last][ci + 1], grid_in[last][ci + 1], grid_in[last][ci]))
        f.smooth = True
        for lp in f.loops:
            lp[uv_layer].uv = (0.5, 1.0)


def build_hair_patch():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mesh = bpy.data.meshes.new("HairPatchMesh")
    obj = bpy.data.objects.new("HairPatch", mesh)
    bpy.context.collection.objects.link(obj)
    mat = bpy.data.materials.new("WalnutHair")
    mat.use_nodes = True
    mesh.materials.append(mat)

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    # Left (+1) & Right (-1) temple/sideburn locks covering the exact bald gap in front of the ears
    # Measured FacePeach edge: y=1.34..1.46 z=0.02..0.10 -> x=0.178..0.203 (ear sits at z=-0.02, x=0.231!)
    for s in (1.0, -1.0):
        # Primary front-of-ear sideburn tuft (tucked under beanie at y=1.485 -> down past upper cheek edge to 1.328)
        build_hair_lock(
            bm, uv_layer,
            spine_pts=[
                (s * 0.194, 1.485, 0.045),
                (s * 0.205, 1.445, 0.042),
                (s * 0.209, 1.402, 0.036),
                (s * 0.204, 1.362, 0.030),
                (s * 0.195, 1.328, 0.028),
            ],
            radii_x=[0.018, 0.022, 0.021, 0.015, 0.004],
            radii_z=[0.026, 0.034, 0.033, 0.024, 0.005],
            side_sign=s,
        )
        # Secondary forward temple blend tuft bridging cleanly toward front bangs (z=0.075..0.105)
        build_hair_lock(
            bm, uv_layer,
            spine_pts=[
                (s * 0.180, 1.488, 0.088),
                (s * 0.190, 1.448, 0.088),
                (s * 0.192, 1.408, 0.082),
                (s * 0.186, 1.372, 0.078),
                (s * 0.178, 1.344, 0.078),
            ],
            radii_x=[0.016, 0.020, 0.019, 0.014, 0.004],
            radii_z=[0.024, 0.028, 0.026, 0.020, 0.005],
            side_sign=s,
        )
        # Soft back-of-ear fill tuft bridging toward rear hair (z=-0.035..0.00)
        build_hair_lock(
            bm, uv_layer,
            spine_pts=[
                (s * 0.204, 1.480, -0.025),
                (s * 0.214, 1.442, -0.030),
                (s * 0.216, 1.406, -0.034),
                (s * 0.210, 1.378, -0.036),
            ],
            radii_x=[0.016, 0.020, 0.018, 0.006],
            radii_z=[0.028, 0.030, 0.026, 0.008],
            side_sign=s,
        )

    build_nape_shell(bm, uv_layer)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(
        filepath=str(OUT_HAIR),
        export_format="GLB",
        use_selection=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_yup=True,
        export_skins=False,
    )
    print(f"Exported {OUT_HAIR}")


def decimate_sweater():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(RAW_SWEATER))
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    for o in objs:
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        mat_name = o.data.materials[0].name if o.data.materials else ""
        before = len(o.data.polygons)
        ratio = 0.24 if "black wool" in mat_name else 0.45
        mod = o.modifiers.new("DecimateOpt", type="DECIMATE")
        mod.decimate_type = "COLLAPSE"
        mod.ratio = ratio
        mod.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=mod.name)
        after = len(o.data.polygons)
        print(f"Decimated {o.name} ({mat_name}): {before} -> {after} tris (ratio={ratio})")

    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUT_SWEATER),
        export_format="GLB",
        use_selection=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_yup=True,
        export_skins=False,
    )
    print(f"Exported {OUT_SWEATER}")


def main():
    build_hair_patch()
    decimate_sweater()


if __name__ == "__main__":
    main()
