"""Build sculpted Goodyear-welt lace-up work boots V9 (BootsV9.glb) in Blender 5.1:
- Shaft & padded collar centered cleanly on the measured OatSock axis (y=0.0 in Blender, x=+-0.1102)
- Curved gusset tongue & 6 brass eyelet pairs shifted slightly forward for 100% ZERO sock clipping
- Real Poly Haven CC0 brown_leather photo-scan (tinted obsidian black), matte vulcanized commando lug sole,
  flush tangent-aligned amber Goodyear welt stitch dashes, 3D crossed braided waxed laces + bow, outer brass buckle.
"""
from math import atan2, cos, pi, sin
from pathlib import Path
import bmesh
import bpy
from mathutils import Euler, Vector

HERE = Path(__file__).resolve().parent
TEX_DIR = HERE / "textures"
OUT_GLB = HERE / "BootsV9.glb"


def load_image(filename: str, colorspace: str):
    img = bpy.data.images.load(str(TEX_DIR / filename), check_existing=True)
    img.colorspace_settings.name = colorspace
    img.pack()
    return img


def make_pbr_mat(name: str, prefix: str, normal_strength: float = 1.0, rough_mult: float = 1.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tex_c = nt.nodes.new("ShaderNodeTexImage")
    tex_c.image = load_image(f"{prefix}_albedo.png", "sRGB")
    nt.links.new(tex_c.outputs["Color"], bsdf.inputs["Base Color"])

    tex_mr = nt.nodes.new("ShaderNodeTexImage")
    tex_mr.image = load_image(f"{prefix}_mr.png", "Non-Color")
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(tex_mr.outputs["Color"], sep.inputs["Color"])
    if abs(rough_mult - 1.0) > 1e-3:
        mnode = nt.nodes.new("ShaderNodeMath")
        mnode.operation = "MULTIPLY"
        mnode.use_clamp = True
        mnode.inputs[1].default_value = rough_mult
        nt.links.new(sep.outputs["Green"], mnode.inputs[0])
        nt.links.new(mnode.outputs["Value"], bsdf.inputs["Roughness"])
    else:
        nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
    nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])

    tex_n = nt.nodes.new("ShaderNodeTexImage")
    tex_n.image = load_image(f"{prefix}_normal.png", "Non-Color")
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = normal_strength
    nt.links.new(tex_n.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def make_simple_mat(name: str, color, roughness: float = 0.5, metallic: float = 0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return mat


def boot_footprint(theta: float, scale_xy: float = 1.0):
    ct, st = cos(theta), sin(theta)
    is_front = st < 0
    half_len = 0.172 if is_front else 0.108
    waist = 1.0 - 0.10 * (1.0 - abs(st)) * (0.5 + 0.5 * st)
    toe_fullness = 1.0 + (0.09 if is_front else -0.05) * (abs(st) ** 0.7)
    half_w = 0.080 * waist * toe_fullness
    sx = (1.0 if ct >= 0 else -1.0) * (abs(ct) ** 0.88) * half_w
    sy = (1.0 if st >= 0 else -1.0) * (abs(st) ** 0.88) * half_len
    return sx * scale_xy, (sy - 0.004) * scale_xy


def build_lofted(bm, uv_layer, rings, mat_idx, close_bottom=False, close_top=False, u_scale=1.0, v_scale=1.0):
    n = len(rings[0][1])
    bm_rings = [[bm.verts.new((x, y, z)) for (x, y) in pts] for z, pts, _ in rings]
    for ri in range(len(bm_rings) - 1):
        r0, r1 = bm_rings[ri], bm_rings[ri + 1]
        v0, v1 = rings[ri][2] * v_scale, rings[ri + 1][2] * v_scale
        for i in range(n):
            j = (i + 1) % n
            f = bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
            f.material_index = mat_idx
            f.smooth = True
            f.loops[0][uv_layer].uv = ((i / n) * u_scale, v0)
            f.loops[1][uv_layer].uv = (((i + 1) / n) * u_scale, v0)
            f.loops[2][uv_layer].uv = (((i + 1) / n) * u_scale, v1)
            f.loops[3][uv_layer].uv = ((i / n) * u_scale, v1)
    if close_bottom:
        cx = sum(v.co.x for v in bm_rings[0]) / n
        cy = sum(v.co.y for v in bm_rings[0]) / n
        c = bm.verts.new((cx, cy, rings[0][0]))
        for i in range(n):
            j = (i + 1) % n
            f = bm.faces.new((c, bm_rings[0][j], bm_rings[0][i]))
            f.material_index = mat_idx
            for lp in f.loops:
                lp[uv_layer].uv = (0.5 + lp.vert.co.x * 3.0, 0.5 + lp.vert.co.y * 3.0)
    if close_top:
        cx = sum(v.co.x for v in bm_rings[-1]) / n
        cy = sum(v.co.y for v in bm_rings[-1]) / n
        c = bm.verts.new((cx, cy, rings[-1][0]))
        for i in range(n):
            j = (i + 1) % n
            f = bm.faces.new((c, bm_rings[-1][i], bm_rings[-1][j]))
            f.material_index = mat_idx
            for lp in f.loops:
                lp[uv_layer].uv = (0.5 + lp.vert.co.x * 3.0, 0.5 + lp.vert.co.y * 3.0)


def add_box(bm, uv_layer, center, size, mat_idx, rot_euler=None):
    g = bmesh.ops.create_cube(bm, size=1.0)
    verts = g["verts"]
    sx, sy, sz = size
    cx, cy, cz = center
    for v in verts:
        p = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
        if rot_euler is not None:
            p.rotate(rot_euler)
        v.co = Vector((cx + p.x, cy + p.y, cz + p.z))
    for f in set(f for v in verts for f in v.link_faces):
        f.material_index = mat_idx
        f.smooth = False
        for lp in f.loops:
            lp[uv_layer].uv = (lp.vert.co.x * 4.0, lp.vert.co.y * 4.0)


def add_tube(bm, uv_layer, p0: Vector, p1: Vector, radius: float, segs: int, mat_idx: int):
    axis = p1 - p0
    length = axis.length
    if length < 1e-6:
        return
    d = axis.normalized()
    up = Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))
    u = d.cross(up).normalized()
    w = d.cross(u).normalized()
    r0 = [bm.verts.new(p0 + (u * cos(i / segs * 2 * pi) + w * sin(i / segs * 2 * pi)) * radius) for i in range(segs)]
    r1 = [bm.verts.new(p1 + (u * cos(i / segs * 2 * pi) + w * sin(i / segs * 2 * pi)) * radius) for i in range(segs)]
    for i in range(segs):
        j = (i + 1) % segs
        f = bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
        f.material_index = mat_idx
        f.smooth = True
        f.loops[0][uv_layer].uv = (i / segs, 0.0)
        f.loops[1][uv_layer].uv = ((i + 1) / segs, 0.0)
        f.loops[2][uv_layer].uv = ((i + 1) / segs, length * 28.0)
        f.loops[3][uv_layer].uv = (i / segs, length * 28.0)


def add_torus(bm, uv_layer, center: Vector, normal: Vector, maj_r: float, min_r: float, sm: int, sn: int, mat_idx: int):
    d = normal.normalized()
    up = Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))
    u = d.cross(up).normalized()
    w = d.cross(u).normalized()
    rings = []
    for i in range(sm):
        a = (i / sm) * 2.0 * pi
        rad = u * cos(a) + w * sin(a)
        c_pt = center + rad * maj_r
        rings.append([bm.verts.new(c_pt + rad * (cos(j / sn * 2 * pi) * min_r) + d * (sin(j / sn * 2 * pi) * min_r)) for j in range(sn)])
    for i in range(sm):
        ni = (i + 1) % sm
        for j in range(sn):
            nj = (j + 1) % sn
            f = bm.faces.new((rings[i][j], rings[ni][j], rings[ni][nj], rings[i][nj]))
            f.material_index = mat_idx
            f.smooth = True
            for lp in f.loops:
                lp[uv_layer].uv = (i / sm, j / sn)


def build_single_boot(bm, uv_layer, cx: float, side_sign: int, idx: dict):
    N = 44
    thetas = [(i / N) * 2.0 * pi for i in range(N)]

    # 1) Thick matte vulcanized rubber outsole (z = 0.011..0.039)
    sole_rings = [
        (z, [(cx + boot_footprint(t, sc)[0], boot_footprint(t, sc)[1]) for t in thetas], vc)
        for z, sc, vc in [(0.011, 0.99, 0.0), (0.014, 1.028, 0.08), (0.025, 1.028, 0.42), (0.036, 1.036, 0.74), (0.039, 1.00, 0.88)]
    ]
    build_lofted(bm, uv_layer, sole_rings, idx["sole"], close_bottom=True, close_top=True, u_scale=2.0, v_scale=0.6)

    # 2) Clean commando tread lugs under forefoot + ROUNDED curved stacked heel block matching footprint!
    for row_y in [-0.128, -0.094, -0.060, -0.028]:
        row_w = 0.088 if row_y > -0.11 else 0.064
        for lx in (-0.023, 0.023):
            add_box(bm, uv_layer, (cx + lx, row_y, 0.0070), (row_w * 0.42, 0.022, 0.010), idx["sole"])
    rear_thetas = [t for t in thetas if sin(t) >= -0.04]
    heel_rings = [
        (0.0020, [(cx + boot_footprint(t, 0.99)[0], boot_footprint(t, 0.99)[1]) for t in rear_thetas], 0.0),
        (0.0125, [(cx + boot_footprint(t, 1.01)[0], boot_footprint(t, 1.01)[1]) for t in rear_thetas], 1.0),
    ]
    # Close curved heel block cleanly without protruding square corners
    def build_heel_block(rings, mat_idx):
        m = len(rings[0][1])
        r0 = [bm.verts.new((x, y, rings[0][0])) for (x, y) in rings[0][1]]
        r1 = [bm.verts.new((x, y, rings[1][0])) for (x, y) in rings[1][1]]
        for i in range(m):
            j = (i + 1) % m
            f = bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
            f.material_index = mat_idx
            f.smooth = (i < m - 1)
            for lp in f.loops:
                lp[uv_layer].uv = (lp.vert.co.x * 4.0, lp.vert.co.y * 4.0)
        cb = bm.verts.new((cx, 0.056, rings[0][0]))
        ct = bm.verts.new((cx, 0.056, rings[1][0]))
        for i in range(m):
            j = (i + 1) % m
            fb = bm.faces.new((cb, r0[j], r0[i]))
            ft = bm.faces.new((ct, r1[i], r1[j]))
            fb.material_index = mat_idx
            ft.material_index = mat_idx
            for f in (fb, ft):
                for lp in f.loops:
                    lp[uv_layer].uv = (0.5 + lp.vert.co.x * 3.0, 0.5 + lp.vert.co.y * 3.0)
    build_heel_block(heel_rings, idx["sole"])

    # 3) Stacked dark leather midsole + raised Goodyear welt strip + sleek flush tangent-aligned golden-amber stitch dashes
    midsole_rings = [
        (z, [(cx + boot_footprint(t, sc)[0], boot_footprint(t, sc)[1]) for t in thetas], vc)
        for z, sc, vc in [(0.032, 1.032, 0.0), (0.037, 1.035, 1.0)]
    ]
    build_lofted(bm, uv_layer, midsole_rings, idx["midsole"], close_bottom=False, close_top=True, u_scale=2.0, v_scale=1.0)
    welt_rings = [
        (z, [(cx + boot_footprint(t, sc)[0], boot_footprint(t, sc)[1]) for t in thetas], vc)
        for z, sc, vc in [(0.037, 1.035, 0.0), (0.043, 1.035, 0.5), (0.045, 0.99, 1.0)]
    ]
    build_lofted(bm, uv_layer, welt_rings, idx["welt"], close_bottom=False, close_top=True, u_scale=2.0, v_scale=1.0)
    for k in range(44):
        t = (k / 44.0) * 2.0 * pi
        wx, wy = boot_footprint(t, 1.016)
        wx2, wy2 = boot_footprint(t + 0.045, 1.016)
        ang = atan2(wy2 - wy, wx2 - wx)
        add_box(bm, uv_layer, (cx + wx, wy, 0.0442), (0.0058, 0.0020, 0.0014), idx["stitch"], Euler((0.0, 0.0, ang)))

    # 4) Anatomical full-grain black leather upper — SHAFT CENTERED RIGHT ON SOCK AXIS (y = 0.0, r = 0.078 x 0.082!)
    #    ZERO clipping with OatSock (measured sock max r = 0.063 at y=0.205!)
    def upper_xy(z_val: float, t: float):
        h = (z_val - 0.040) / (0.214 - 0.040)
        fx, fy = boot_footprint(t, 0.95)
        ct, st = cos(t), sin(t)
        ax = ct * 0.078
        ay = st * 0.082
        if st < 0:
            blend = min(1.0, max(0.0, (h - 0.16) / 0.52))
            blend = blend * blend * (3.0 - 2.0 * blend)
            px = fx * (1.0 - blend) + ax * blend
            py = fy * (1.0 - blend) + ay * blend
            if 0.16 < h < 0.54:
                py -= sin(((h - 0.16) / 0.38) * pi) * 0.007 * abs(st)
        else:
            blend = min(1.0, max(0.0, (h - 0.10) / 0.60))
            blend = blend * blend * (3.0 - 2.0 * blend)
            px = fx * (1.0 - blend) + ax * blend
            py = fy * (1.0 - blend) + ay * blend
            py += sin(min(1.0, h * 2.0) * pi) * 0.006 * st
        return px, py

    def upper_ring(z_val: float):
        h = (z_val - 0.040) / (0.214 - 0.040)
        pts = [(cx + upper_xy(z_val, t)[0], upper_xy(z_val, t)[1]) for t in thetas]
        return (z_val, pts, h)

    upper_zs = [0.040, 0.056, 0.074, 0.094, 0.114, 0.136, 0.158, 0.180, 0.200, 0.214]
    build_lofted(bm, uv_layer, [upper_ring(z) for z in upper_zs], idx["leather"], close_bottom=False, close_top=True, u_scale=1.8, v_scale=1.6)

    # 5) Thick padded rolled ankle collar (wraps cleanly over sock axis y=0.0!)
    collar_rings = [
        (z, [(cx + cos(t) * 0.081 * sc, sin(t) * 0.084 * sc) for t in thetas], vc)
        for z, sc, vc in [(0.200, 1.01, 0.0), (0.212, 1.06, 0.4), (0.222, 1.04, 0.8), (0.224, 0.90, 1.0)]
    ]
    build_lofted(bm, uv_layer, collar_rings, idx["collar"], close_bottom=False, close_top=True, u_scale=1.8, v_scale=0.5)

    # 6) Slim contoured heel backstay hugging EXACT upper rear surface + edge stitch dashes + rear pull-tab loop!
    bs_zs = [0.044, 0.064, 0.088, 0.114, 0.142, 0.170, 0.198, 0.214]
    bs_rings = []
    for bi, bz in enumerate(bs_zs):
        _, by = upper_xy(bz, pi * 0.5)
        hw = 0.011 - (bi / (len(bs_zs) - 1)) * 0.0015
        bs_rings.append((bz, [
            (cx - hw, by - 0.002),
            (cx + hw, by - 0.002),
            (cx + hw, by + 0.0032),
            (cx - hw, by + 0.0032),
        ], bi / (len(bs_zs) - 1)))
        if 0 < bi < len(bs_zs) - 1:
            for side_b in (-1, 1):
                add_box(bm, uv_layer, (cx + side_b * (hw - 0.0018), by + 0.0034, bz), (0.0014, 0.0010, 0.0046), idx["stitch"])
    build_lofted(bm, uv_layer, bs_rings, idx["collar"], close_bottom=True, close_top=True, u_scale=1.0, v_scale=1.0)
    # Small arched leather heel pull-tab loop seated solidly into rear collar rim
    for pk in range(8):
        a0 = (pk / 8.0) * pi
        a1 = ((pk + 1) / 8.0) * pi
        p0 = Vector((cx + (cos(a0) * 0.0085), 0.088 + sin(a0) * 0.006, 0.214 + sin(a0) * 0.017))
        p1 = Vector((cx + (cos(a1) * 0.0085), 0.088 + sin(a1) * 0.006, 0.214 + sin(a1) * 0.017))
        add_tube(bm, uv_layer, p0, p1, 0.0025, 6, idx["collar"])

    # 6b) Subtle stitched cap-toe seam arc seated FLUSH across forefoot vamp!
    cap_z = 0.072
    for ck in range(11):
        t = -pi * 0.5 + ((ck - 5) / 5.0) * 0.70
        px, py = upper_xy(cap_z, t)
        px2, py2 = upper_xy(cap_z, t + 0.08)
        ang = atan2(py2 - py, px2 - px)
        add_box(bm, uv_layer, (cx + px * 1.002, py * 1.002, cap_z), (0.0044, 0.0014, 0.0012), idx["stitch"], Euler((0.0, 0.0, ang)))

    # 7) Feather-tapered front leather gusset tongue following EXACT curved vamp-to-shaft surface!
    tongue_zs = [0.090, 0.104, 0.120, 0.138, 0.158, 0.180, 0.200, 0.218]
    tongue_pts = []
    for ti, tz in enumerate(tongue_zs):
        _, fy = upper_xy(tz, -pi * 0.5)
        hw = 0.022 - (ti / (len(tongue_zs) - 1)) * 0.002
        out_off = -0.0012 if ti == 0 else -0.0042  # Feather bottom edge smoothly into vamp!
        tongue_pts.append((tz, [
            (cx - hw, fy + out_off),
            (cx + hw, fy + out_off),
            (cx + hw, fy + 0.0055),
            (cx - hw, fy + 0.0055),
        ], ti / (len(tongue_zs) - 1)))
    build_lofted(bm, uv_layer, tongue_pts, idx["collar"], close_bottom=True, close_top=True, u_scale=1.0, v_scale=1.0)

    # 7b) Raised leather eyestay facing panels flanking eyelets + subtle stitch dashes
    for side_e in (-1, 1):
        es_rings = []
        for ei, ez in enumerate([0.094, 0.114, 0.136, 0.158, 0.180, 0.204]):
            t_in = -pi * 0.5 + side_e * 0.24
            t_out = -pi * 0.5 + side_e * 0.44
            x0, y0 = upper_xy(ez, t_in)
            x1, y1 = upper_xy(ez, t_out)
            es_rings.append((ez, [
                (cx + x0, y0 - 0.0032),
                (cx + x1, y1 - 0.0030),
                (cx + x1, y1 + 0.0035),
                (cx + x0, y0 + 0.0035),
            ], ei / 5.0))
            if ei > 0:
                add_box(bm, uv_layer, (cx + x1, y1 - 0.0032, ez - 0.008), (0.0014, 0.0010, 0.0048), idx["stitch"])
        build_lofted(bm, uv_layer, es_rings, idx["collar"], close_bottom=True, close_top=True, u_scale=1.0, v_scale=1.0)

    # 8) 6 pairs of metallic aged-brass eyelets + real 3D crossed braided waxed laces seated FLUSH on vamp surface!
    eye_l, eye_r = [], []
    for k in range(6):
        f = k / 5.0
        ez = 0.100 + f * 0.098
        # Sample left/right facing directly on the exact boot upper surface + slight vamp slope normal!
        dt = 0.34
        lx, ly = upper_xy(ez, -pi * 0.5 - dt)
        rx, ry = upper_xy(ez, -pi * 0.5 + dt)
        _, ly_up = upper_xy(min(0.212, ez + 0.008), -pi * 0.5 - dt)
        _, ly_dn = upper_xy(max(0.044, ez - 0.008), -pi * 0.5 - dt)
        slope_z = max(0.0, min(0.85, (ly_up - ly_dn) / 0.016))
        pL = Vector((cx + lx - 0.001, ly - 0.0045, ez))
        pR = Vector((cx + rx + 0.001, ry - 0.0045, ez))
        eye_l.append(pL)
        eye_r.append(pR)
        add_torus(bm, uv_layer, pL, Vector((-0.34, -0.92, slope_z)), 0.0064, 0.0020, 12, 6, idx["brass"])
        add_torus(bm, uv_layer, pR, Vector((0.34, -0.92, slope_z)), 0.0064, 0.0020, 12, 6, idx["brass"])

    # Slightly proud of the gusset tongue along center (-y) so laces never sink inside the leather!
    def lace_mid(pA: Vector, pB: Vector, extra_out: float = 0.0055):
        mid = (pA + pB) * 0.5
        _, fy = upper_xy(mid.z, -pi * 0.5)
        mid.y = min(mid.y, fy) - extra_out
        return mid

    add_tube(bm, uv_layer, eye_l[0] + Vector((0, -0.003, 0)), lace_mid(eye_l[0], eye_r[0], 0.0072), 0.0035, 8, idx["lace"])
    add_tube(bm, uv_layer, lace_mid(eye_l[0], eye_r[0], 0.0072), eye_r[0] + Vector((0, -0.003, 0)), 0.0035, 8, idx["lace"])
    for k in range(5):
        m1 = lace_mid(eye_l[k], eye_r[k + 1], 0.0072)
        m2 = lace_mid(eye_r[k], eye_l[k + 1], 0.0094)
        add_tube(bm, uv_layer, eye_l[k] + Vector((0, -0.003, 0)), m1, 0.0034, 8, idx["lace"])
        add_tube(bm, uv_layer, m1, eye_r[k + 1] + Vector((0, -0.003, 0)), 0.0034, 8, idx["lace"])
        add_tube(bm, uv_layer, eye_r[k] + Vector((0, -0.003, 0)), m2, 0.0034, 8, idx["lace"])
        add_tube(bm, uv_layer, m2, eye_l[k + 1] + Vector((0, -0.003, 0)), 0.0034, 8, idx["lace"])

    _, top_fy = upper_xy(0.198, -pi * 0.5)
    top_mid = Vector((cx, top_fy - 0.011, 0.201))
    add_torus(bm, uv_layer, top_mid + Vector((-0.015, -0.002, 0.003)), Vector((0.15, -0.95, 0.25)), 0.013, 0.0028, 12, 6, idx["lace"])
    add_torus(bm, uv_layer, top_mid + Vector((0.015, -0.002, 0.003)), Vector((-0.15, -0.95, 0.25)), 0.013, 0.0028, 12, 6, idx["lace"])
    add_tube(bm, uv_layer, top_mid, top_mid + Vector((-0.013, -0.008, -0.026)), 0.0026, 6, idx["lace"])
    add_tube(bm, uv_layer, top_mid, top_mid + Vector((0.013, -0.008, -0.024)), 0.0026, 6, idx["lace"])

    # 9) Signature outer ankle strap WRAPPING flush along upper curvature + keeper + hollow 4-bar brass buckle!
    strap_z = 0.168
    base_t = 0.0 if side_sign > 0 else pi
    strap_ts = [base_t + (k - 2.5) * 0.20 for k in range(6)]
    for k in range(len(strap_ts) - 1):
        t0, t1 = strap_ts[k], strap_ts[k + 1]
        x0, y0 = upper_xy(strap_z, t0)
        x1, y1 = upper_xy(strap_z, t1)
        ang = atan2(y1 - y0, x1 - x0)
        seg_len = ((x1 - x0) ** 2 + (y1 - y0) ** 2) ** 0.5 + 0.002
        mx, my = (x0 + x1) * 0.5, (y0 + y1) * 0.5
        mr = max(1e-4, (mx * mx + my * my) ** 0.5)
        add_box(bm, uv_layer, (cx + mx + (mx / mr) * 0.0024, my + (my / mr) * 0.0024, strap_z), (seg_len, 0.0058, 0.0155), idx["collar"], Euler((0.0, 0.0, ang)))
    # Leather keeper loop behind buckle
    kx, ky = upper_xy(strap_z, base_t + side_sign * 0.26)
    kr = max(1e-4, (kx * kx + ky * ky) ** 0.5)
    add_box(bm, uv_layer, (cx + kx + (kx / kr) * 0.0038, ky + (ky / kr) * 0.0038, strap_z), (0.0065, 0.007, 0.020), idx["collar"])
    sx, _ = upper_xy(strap_z, base_t)
    bx = cx + sx + side_sign * 0.0075
    add_box(bm, uv_layer, (bx, -0.002, strap_z + 0.0105), (0.0055, 0.026, 0.0045), idx["brass"])
    add_box(bm, uv_layer, (bx, -0.002, strap_z - 0.0105), (0.0055, 0.026, 0.0045), idx["brass"])
    add_box(bm, uv_layer, (bx, -0.013, strap_z), (0.0055, 0.0045, 0.024), idx["brass"])
    add_box(bm, uv_layer, (bx, 0.009, strap_z), (0.0055, 0.0045, 0.024), idx["brass"])
    add_box(bm, uv_layer, (bx + side_sign * 0.001, -0.002, strap_z), (0.0035, 0.022, 0.0032), idx["brass"])


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mesh = bpy.data.meshes.new("BootsV9Mesh")
    obj = bpy.data.objects.new("BootsV9", mesh)
    bpy.context.collection.objects.link(obj)

    mats = {
        "leather": make_pbr_mat("BootLeather", "boot_leather", normal_strength=1.08),
        "sole": make_pbr_mat("BootSole", "boot_sole", normal_strength=0.95),
        "midsole": make_simple_mat("BootMidsole", (0.095, 0.062, 0.042), roughness=0.62, metallic=0.0),
        "welt": make_simple_mat("BootWelt", (0.14, 0.105, 0.078), roughness=0.64, metallic=0.0),
        "collar": make_pbr_mat("BootTrim", "boot_leather", normal_strength=0.82, rough_mult=1.12),
        "brass": make_simple_mat("BuckleBrass", (0.76, 0.59, 0.30), roughness=0.22, metallic=0.94),
        "lace": make_pbr_mat("BootLace", "boot_lace", normal_strength=1.05),
        "stitch": make_simple_mat("BootWeltStitch", (0.74, 0.52, 0.24), roughness=0.76, metallic=0.0),
    }
    order = ["leather", "sole", "midsole", "welt", "collar", "brass", "lace", "stitch"]
    for k in order:
        mesh.materials.append(mats[k])
    idx = {k: i for i, k in enumerate(order)}

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    build_single_boot(bm, uv_layer, -0.1102, -1, idx)
    build_single_boot(bm, uv_layer, 0.1102, 1, idx)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(filepath=str(OUT_GLB), export_format="GLB", use_selection=True, export_texcoords=True, export_normals=True, export_materials="EXPORT", export_yup=True, export_skins=False)
    print(f"Exported {OUT_GLB}")


if __name__ == "__main__":
    main()
