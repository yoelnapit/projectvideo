import bpy as B
import math
import random
from math import sin, cos, pi, exp, sqrt, atan2
from mathutils import Vector as V, Matrix
from mathutils.bvhtree import BVHTree
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
BLEND_OUT = ROOT / 'characters' / 'humans' / 'blender' / 'Hana.blend'
GLB_OUT = ROOT / 'characters' / 'humans' / 'models' / 'Hana.glb'
PREVIEW_OUT = ROOT / 'characters' / 'humans' / 'blender' / 'Hana-preview.png'
CLOSEUP_OUT = ROOT / 'characters' / 'humans' / 'blender' / 'Hana-closeup.png'
HAND_OUT = ROOT / 'characters' / 'humans' / 'blender' / 'Hana-hand-check.png'

B.ops.wm.read_factory_settings(use_empty=True)
S = B.context.scene
C = B.data.collections.new('HANA | Studio V7')
S.collection.children.link(C)
random.seed(42)

def srgb(h):
    return tuple(((int(h[i:i+2], 16) / 255.0 + 0.055) / 1.055) ** 2.4 for i in (0, 2, 4)) + (1.0,)

def mat(name, h, rough=0.68, metal=0.0, sheen=0.0, bump_scale=0.0, bump_str=0.0):
    a = B.data.materials.new(name)
    a.diffuse_color = srgb(h)
    a.use_nodes = True
    t = a.node_tree
    p = t.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = srgb(h)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if 'Specular IOR Level' in p.inputs:
        p.inputs['Specular IOR Level'].default_value = 0.28 if rough > 0.62 else 0.45
    if sheen > 0 and 'Sheen Weight' in p.inputs:
        p.inputs['Sheen Weight'].default_value = sheen
    if bump_scale > 0:
        tc = t.nodes.new('ShaderNodeTexCoord')
        n = t.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = bump_scale
        n.inputs['Detail'].default_value = 3.0
        b = t.nodes.new('ShaderNodeBump')
        b.inputs['Strength'].default_value = bump_str
        b.inputs['Distance'].default_value = 0.002
        t.links.new(tc.outputs['Object'], n.inputs['Vector'])
        t.links.new(n.outputs['Fac'], b.inputs['Height'])
        t.links.new(b.outputs[0], p.inputs['Normal'])
    return a

def knit_shader_mat(name, h, h_dark, rough=0.90, wales=66.0, courses=110.0, strength=0.68):
    a = mat(name, h, rough, 0.0, sheen=0.45)
    t = a.node_tree
    p = t.nodes.get('Principled BSDF')
    if 'Specular IOR Level' in p.inputs:
        p.inputs['Specular IOR Level'].default_value = 0.14
    tc = t.nodes.new('ShaderNodeTexCoord')
    w1 = t.nodes.new('ShaderNodeTexWave')
    w1.wave_type = 'BANDS'
    w1.bands_direction = 'X'
    w1.inputs['Scale'].default_value = wales
    w1.inputs['Distortion'].default_value = 1.6
    w2 = t.nodes.new('ShaderNodeTexWave')
    w2.wave_type = 'BANDS'
    w2.bands_direction = 'Z'
    w2.inputs['Scale'].default_value = courses
    w2.inputs['Distortion'].default_value = 1.2
    mix = t.nodes.new('ShaderNodeMix')
    mix.data_type = 'FLOAT'
    mix.inputs['Factor'].default_value = 0.40
    b = t.nodes.new('ShaderNodeBump')
    b.inputs['Strength'].default_value = strength
    b.inputs['Distance'].default_value = 0.0042
    t.links.new(tc.outputs['Object'], w1.inputs['Vector'])
    t.links.new(tc.outputs['Object'], w2.inputs['Vector'])
    t.links.new(w1.outputs['Fac'], mix.inputs['A'])
    t.links.new(w2.outputs['Fac'], mix.inputs['B'])
    t.links.new(mix.outputs['Result'], b.inputs['Height'])
    t.links.new(b.outputs[0], p.inputs['Normal'])
    return a

def hair_shader_mat(name, h, h_hi, rough=0.44):
    """Silky combed Ghibli chestnut hair shader with fine vertical strand micro-grooves & glTF-compatible Base Color."""
    a = mat(name, h, rough, 0.0, sheen=0.32)
    t = a.node_tree
    p = t.nodes.get('Principled BSDF')
    if 'Specular IOR Level' in p.inputs:
        p.inputs['Specular IOR Level'].default_value = 0.36
    tc = t.nodes.new('ShaderNodeTexCoord')
    mp = t.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (18.0, 18.0, 2.2)
    w = t.nodes.new('ShaderNodeTexNoise')
    w.inputs['Scale'].default_value = 6.5
    w.inputs['Detail'].default_value = 4.0
    w.inputs['Roughness'].default_value = 0.55
    b = t.nodes.new('ShaderNodeBump')
    b.inputs['Strength'].default_value = 0.14
    b.inputs['Distance'].default_value = 0.0018
    t.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    t.links.new(mp.outputs['Vector'], w.inputs['Vector'])
    t.links.new(w.outputs['Fac'], b.inputs['Height'])
    t.links.new(b.outputs[0], p.inputs['Normal'])
    return a

# =============================================================================
# WARM GHIBLI REFERENCE PALETTE
# =============================================================================
skin = mat('SoftPeach', 'f4bc98', 0.50)
p_skin = skin.node_tree.nodes['Principled BSDF']
p_skin.inputs['Subsurface Weight'].default_value = 0.24
if 'Subsurface Scale' in p_skin.inputs:
    p_skin.inputs['Subsurface Scale'].default_value = 0.012

face_skin = mat('FacePeach', 'f4bc98', 0.50)
ft = face_skin.node_tree
fp = ft.nodes['Principled BSDF']
fp.inputs['Subsurface Weight'].default_value = 0.24
if 'Subsurface Scale' in fp.inputs:
    fp.inputs['Subsurface Scale'].default_value = 0.012
attr_node = ft.nodes.new('ShaderNodeAttribute')
attr_node.attribute_name = 'BlushCol'
attr_node.attribute_type = 'GEOMETRY'
ft.links.new(attr_node.outputs['Color'], fp.inputs['Base Color'])

lip_m = mat('WarmLip', 'df8b76', 0.44)
mouth_line_m = mat('MouthLine', '7c4334', 0.48)
dark = mat('WarmEspresso', '2b1b14', 0.36)
brow_m = mat('WarmBrow', '563420', 0.50)
crease_m = mat('LidCrease', '8e5842', 0.56)

hair = hair_shader_mat('RichChestnut', '57341f', '6d4329', 0.44)
hair_inner = hair_shader_mat('InnerChestnut', '492a18', '5c3721', 0.50)

headband_m = mat('TerracottaRed', 'c83e32', 0.68, 0.0, 0.28, 130, 0.08)
blouse = mat('WarmCream', 'f4eee2', 0.84, 0.0, 0.28, 150, 0.06)
blouse_seam = mat('CreamSeam', 'd8cfbe', 0.84)
dress = mat('ForestPinafore', '33503a', 0.93, 0.0, 0.38, 210, 0.16)
if 'Specular IOR Level' in dress.node_tree.nodes['Principled BSDF'].inputs:
    dress.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.07
dress_dark = mat('DeepForest', '253d2b', 0.94, 0.0, 0.32)
dress_stitch = mat('ForestStitch', '4f7056', 0.88)

cardigan = knit_shader_mat('MustardKnit', 'ce9d44', 'a47629', 0.90, 62.0, 108.0, 0.66)
cardigan_rib = knit_shader_mat('MustardRib', 'c29039', '966a23', 0.90, 82.0, 125.0, 0.70)
patch_m = mat('ElbowPatch', '946437', 0.88, 0.0, 0.28, 160, 0.16)
btn_m = mat('WoodButton', '543119', 0.46)

satchel = mat('SatchelLeather', '7d4525', 0.42, 0.0, 0.0, 105, 0.14)
satchel_dark = mat('SatchelEdge', '572d16', 0.46)
satchel_stitch = mat('SatchelStitch', 'a67042', 0.72)
brass = mat('BuckleBrass', 'd19a44', 0.26, 0.80)

sock_m = knit_shader_mat('OatSock', 'c8bca2', 'a89b81', 0.92, 78.0, 118.0, 0.56)
boot = mat('BootLeather', '794324', 0.44, 0.0, 0.0, 105, 0.14)
boot_dark = mat('BootTrim', '522a15', 0.48)
sole = mat('BootSole', '382116', 0.76)
lace = mat('BootLace', '4c2814', 0.66)

white = mat('Ivory', 'fff9f4', 0.20)
iris = mat('WarmBrownIris', '4c3e20', 0.16)
iris_low = mat('AmberRing', '7e6b34', 0.16)
black = mat('Pupil', '171211', 0.12)
spark = mat('Catchlight', 'ffffff', 0.08)
spark.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1, 1, 1, 1)
spark.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 1.65

# =============================================================================
# GEOMETRY HELPERS
# =============================================================================
def mesh(name, P, F, M, sub=0):
    g = B.data.meshes.new(name)
    g.from_pydata(P, [], F)
    g.update()
    o = B.data.objects.new(name, g)
    C.objects.link(o)
    g.materials.append(M)
    for f in g.polygons:
        f.use_smooth = True
    if sub:
        mod = o.modifiers.new('Silk', 'SUBSURF')
        mod.levels = mod.render_levels = sub
    return o

def links(n, k, cap_start=True, cap_end=True):
    F = [(i*n+j, i*n+(j+1)%n, (i+1)*n+(j+1)%n, (i+1)*n+j) for i in range(k-1) for j in range(n)]
    if cap_start:
        F.append(tuple(reversed(range(n))))
    if cap_end:
        F.append(tuple(range(n*(k-1), n*k)))
    return F

def loft(name, rows, M, W=None, n=40, sub=1):
    P = []
    for row in rows:
        z, w, d, y, x = (list(row) + [0, 0])[:5]
        for i in range(n):
            a = 2 * pi * i / n
            p = V((x + w * sin(a), y - d * cos(a), z))
            if W:
                W(p, a)
            P.append(p)
    return mesh(name, P, links(n, len(rows)), M, sub)

def squircle_loft(name, rows, M, exp_n=3.4, n=36, sub=1):
    P = []
    for row in rows:
        z, w, d, y, x = (list(row) + [0, 0])[:5]
        for i in range(n):
            a = 2 * pi * i / n
            sa, ca = sin(a), cos(a)
            sx = math.copysign(abs(sa) ** (2.0 / exp_n), sa)
            cy = math.copysign(abs(ca) ** (2.0 / exp_n), ca)
            P.append(V((x + w * sx, y - d * cy, z)))
    return mesh(name, P, links(n, len(rows)), M, sub)

def ball(name, p, size, M, rot=(0, 0, 0), n=20):
    rows = []
    for j in range(13):
        t = (j / 12 - 0.5) * 3.137
        rows.append((size[2] * sin(t), size[0] * cos(t), size[1] * cos(t)))
    o = loft(name, rows, M, n=n, sub=0)
    o.location = p
    o.rotation_euler = rot
    return o

def round_capsule_tube(name, path, radii, M, n=14, sub=1):
    """Tube with true hemispherical rounded dome tip at the end (NEVER pointy claws!)."""
    pts = [V(p) for p in path]
    rs = list(radii)
    # Append 3 hemispherical dome slices at the distal end so fingertips are plump rounded pads!
    tip_dir = (pts[-1] - pts[-2]).normalized()
    r_end = rs[-1]
    for ang_deg in (32, 62, 86):
        rad = math.radians(ang_deg)
        pts.append(pts[-1] + tip_dir * (r_end * sin(rad) * 0.85))
        # wait: use base tip point!
    # Recompute cleanly from original tip:
    orig_tip = V(path[-1])
    pts = [V(p) for p in path]
    rs = list(radii)
    for ang_deg in (30, 58, 82):
        rad = math.radians(ang_deg)
        pts.append(orig_tip + tip_dir * (r_end * sin(rad)))
        rs.append(max(0.002, r_end * cos(rad)))

    P = []
    axis = None
    for i, p in enumerate(pts):
        v = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        if axis is None:
            axis = v.orthogonal().normalized()
        axis = (axis - v * axis.dot(v)).normalized()
        b = v.cross(axis)
        R = rs[i]
        for j in range(n):
            a = j * 2 * pi / n
            P.append(p + R * (axis * cos(a) + b * sin(a)))
    return mesh(name, P, links(n, len(pts)), M, sub)

def tube(name, path, r, M, n=10, sub=1):
    P = []
    axis = None
    for i, p in enumerate(path):
        v = (V(path[min(i+1, len(path)-1)]) - V(path[max(i-1, 0)])).normalized()
        if axis is None:
            axis = v.orthogonal().normalized()
        axis = (axis - v * axis.dot(v)).normalized()
        b = v.cross(axis)
        R = r if isinstance(r, (float, int)) else r[i]
        for j in range(n):
            a = j * 2 * pi / n
            P.append(V(p) + R * (axis * cos(a) + b * sin(a)))
    return mesh(name, P, links(n, len(path)), M, sub)

def ribbon_tube(name, path, normals, width, thick, M, sub=1):
    P = []
    n_ring = 8
    pts = [V(p) for p in path]
    nors = [V(n).normalized() for n in normals]
    cnt = len(pts)
    for i in range(cnt):
        nxt = pts[min(i + 1, cnt - 1)]
        prv = pts[max(i - 1, 0)]
        tang = (nxt - prv).normalized()
        out = nors[i]
        side = tang.cross(out)
        if side.length < 1e-5:
            side = tang.orthogonal()
        side.normalize()
        out = side.cross(tang).normalized()
        w = width if isinstance(width, (int, float)) else width[i]
        th = thick if isinstance(thick, (int, float)) else thick[i]
        for j in range(n_ring):
            a = 2 * pi * j / n_ring
            ca, sa = cos(a), sin(a)
            sx = math.copysign(abs(ca) ** 0.65, ca) * w
            sy = math.copysign(abs(sa) ** 0.65, sa) * th
            P.append(pts[i] + side * sx + out * sy)
    return mesh(name, P, links(n_ring, cnt), M, sub)

def bell(u):
    return exp(-u * u)

def dense(rows, k):
    out = []
    for i in range(len(rows) - 1):
        for j in range(k):
            t = j / k
            out.append(tuple(
                b + 0.5 * t * (c - a + t * (2*a - 5*b + 4*c - d + t * (3*(b - c) + d - a)))
                for a, b, c, d in zip(rows[max(0, i-1)], rows[i], rows[i+1], rows[min(i+2, len(rows)-1)])
            ))
    return out + [rows[-1]]

def anime_lock(name, ctrl_pts, w_profile, d_profile, M, head_center=V((0, 0.04, 2.95)), ridge=0.14, sub=1):
    """Soft, silky Ghibli hair lock: low smooth arch, gentle curved underside, rounded organic taper."""
    pts = [V(p) for p in dense([tuple(p) for p in ctrl_pts], 4)]
    prof = dense([(w, d) for w, d in zip(w_profile, d_profile)], 4)
    ws = [r[0] for r in prof]
    ds = [r[1] for r in prof]
    n_ring = 12
    P = []
    cnt = len(pts)
    prev_side = None
    for i, p in enumerate(pts):
        tang = (pts[min(i + 1, cnt - 1)] - pts[max(i - 1, 0)]).normalized()
        out = (p - head_center)
        out.z *= 0.48
        if out.length < 1e-4:
            out = V((0, -1, 0))
        out.normalize()
        side = tang.cross(out)
        if side.length < 1e-4:
            side = prev_side if prev_side else V((1, 0, 0))
        else:
            side.normalize()
        if prev_side and side.dot(prev_side) < 0:
            side = -side
        prev_side = side
        out = side.cross(tang).normalized()
        w = max(0.0025, ws[i])
        d = max(0.0018, ds[i])
        for j in range(n_ring):
            a = 2 * pi * j / n_ring
            ca, sa = cos(a), sin(a)
            if sa >= 0:
                rad_out = d * (sa ** 0.85 + ridge * 0.30 * exp(-(ca / 0.48) ** 2) - 0.20 * (ca ** 2))
            else:
                rad_out = d * 0.45 * sa - d * 0.14 * (ca ** 2)
            P.append(p + side * (w * ca) + out * rad_out)
    return mesh(name, P, links(n_ring, cnt), M, sub)

def patch(name, fn, M, N=40, K=8, sub=0):
    P = [fn(i / N, j / K) for j in range(K + 1) for i in range(N + 1)]
    F = [(b, b+1, b+N+2, b+N+1) for j in range(K) for i in range(N) for b in [j*(N+1)+i]]
    return mesh(name, P, F, M, sub)

def ring(name, x, y, z, w, d, r, M, tilt=0):
    return tube(name, [(x + w * sin(i * pi / 20), y - d * cos(i * pi / 20), z + tilt * cos(i * pi / 20)) for i in range(-1, 42)], r, M, 8, 1)

# =============================================================================
# 1. SCULPTED GHIBLI CHILD HEAD, SOULFUL EYES, NOSE, LIPS, & NATURAL ROUND EARS
# =============================================================================
def headwarp(p, a):
    x, y, z = p
    u = abs(x)
    f = max(0.0, cos(a))
    p.y -= f * (
        0.084 * bell((u - 0.228) / 0.158) * bell((z - 2.680) / 0.128)
        - 0.032 * bell((u - 0.175) / 0.130) * bell((z - 2.852) / 0.108)
        + 0.022 * bell((z - 3.050) / 0.065)
        # Soft upturned rounded Ghibli button nose (NO sharp pointy beak in Side View!)
        + 0.056 * bell(x / 0.066) * bell((z - 2.752) / 0.044)
        + 0.014 * bell(x / 0.050) * bell((z - 2.810) / 0.072)
        + 0.016 * bell((u - 0.042) / 0.028) * bell((z - 2.736) / 0.025)
        # Soft rounded child chin cushion
        + 0.028 * bell(x / 0.118) * bell((z - 2.552) / 0.048)
    )
    h = z - (2.628 + 0.035 * (x / 0.118) ** 2)
    if y < 0 and u < 0.155:
        cupid = 1.0 - 0.22 * exp(-(x / 0.024) ** 2)
        p.y -= bell((x / 0.102) ** 2) * (
            0.015 * cupid * bell((h - 0.012) / 0.010)
            + 0.018 * bell((h + 0.015) / 0.013)
            - 0.010 * bell(h / 0.0050)
        )
        p.y += 0.012 * bell((u - 0.116) / 0.024) * bell((z - 2.655) / 0.024)

head_rows = [
    (2.475, 0.045, 0.055, -0.125),
    (2.505, 0.145, 0.175, -0.108),
    (2.575, 0.278, 0.292, -0.070),
    (2.675, 0.402, 0.388, -0.022),
    (2.795, 0.436, 0.428, 0.004),
    (2.935, 0.440, 0.446, 0.018),
    (3.095, 0.425, 0.438, 0.024),
    (3.235, 0.375, 0.395, 0.026),
    (3.355, 0.245, 0.260, 0.020),
    (3.410, 0.045, 0.050, 0.0),
]
face = loft('Hana | face', dense(head_rows, 9), face_skin, headwarp, 112, 1)

col_attr = face.data.color_attributes.new(name='BlushCol', type='FLOAT_COLOR', domain='POINT')
base_c = srgb('f4bc98')
blush_c = srgb('e87a6a')
for i, v in enumerate(face.data.vertices):
    x, y, z = v.co
    w = 0.0
    if y < -0.10:
        w = 0.56 * bell((abs(x) - 0.232) / 0.112) * bell((z - 2.712) / 0.078)
        w += 0.24 * bell(x / 0.058) * bell((z - 2.752) / 0.042)
    w = min(0.64, w)
    col_attr.data[i].color = (
        base_c[0] * (1 - w) + blush_c[0] * w,
        base_c[1] * (1 - w) + blush_c[1] * w,
        base_c[2] * (1 - w) + blush_c[2] * w,
        1.0,
    )

B.context.view_layer.update()
facemap = BVHTree.FromObject(face, B.context.evaluated_depsgraph_get())

def surface(x, z):
    hit = facemap.ray_cast(V((x, -1.5, z)), V((0, 1.0, 0)))[0]
    return hit.y if hit else -0.35

loft('Neck', [(2.24, 0.148, 0.142), (2.38, 0.120, 0.118), (2.52, 0.120, 0.118), (2.64, 0.162, 0.142)], skin, n=32, sub=1)

# Soft, natural rounded Ghibli child ears (true (Y, Z) C-helix + warm concha shadow bowl — crystal clear in Front & Side views!)
ear_inner_m = mat('EarConcha', 'de9d7b', 0.56)
for s in [-1, 1]:
    ear_c = V((s * 0.438, 0.012, 2.785))
    # Cupped outer ear shell tilted 26 deg outward from skull
    ball('EarShell', ear_c + V((s * 0.020, 0.004, 0.0)), (0.032, 0.064, 0.098), skin, rot=(0.06, -s * 0.10, -s * 0.44), n=22)
    # Recessed warm inner concha bowl so ear structure reads clearly in Side & 3/4 views
    ball('EarConcha', ear_c + V((s * 0.026, -0.004, -0.004)), (0.018, 0.038, 0.058), ear_inner_m, rot=(0.06, -s * 0.10, -s * 0.44), n=18)
    # True C-shaped outer helix rim in (Y, Z) plane: cos(ang)->+Y back, sin(ang)->+Z up!
    helix_pts = []
    helix_r = []
    for k in range(21):
        u_e = k / 20
        ang = 2.30 - 3.92 * u_e  # +132 deg (front-upper root) -> 0 deg (back rim) -> -93 deg (plump lobe)
        cup_out = max(0.0, 0.36 + 0.64 * cos(ang - 0.15))
        lx = s * (0.436 + 0.048 * cup_out)
        ly = 0.010 + 0.064 * cos(ang)
        lz = 2.788 + 0.094 * sin(ang)
        helix_pts.append((lx, ly, lz))
        helix_r.append(0.013 + 0.007 * sin(pi * u_e))
    tube('Ear | helix', helix_pts, helix_r, skin, 10, 1)
    # Cute tragus bump at front ear canal entrance + soft plump earlobe
    ball('EarTragus', ear_c + V((s * 0.018, -0.044, -0.014)), (0.016, 0.018, 0.022), skin, n=12)
    ball('Lobe', ear_c + V((s * 0.018, -0.006, -0.084)), (0.028, 0.034, 0.034), skin, n=16)

    # Soulful calm olive-hazel Ghibli eyes (gently relaxed upper lid overlapping top of iris -> warm & gentle, NOT wide-eyed!)
    ex_c, ez_c = 0.174, 2.848
    ew, eh_up, eh_dn = 0.102, 0.074, 0.066

    def eyeY(x, z):
        a = (abs(x) - ex_c) / ew
        b = (z - ez_c - 0.005 * a) / (eh_up if z > ez_c + 0.005 * a else eh_dn)
        return surface(x, z) - 0.0014 - 0.022 * max(0.0, 1.0 - a*a - b*b)

    def globe(t, r):
        a = cos(2 * pi * t) * r
        b = sin(2 * pi * t) * r
        x = s * ex_c + ew * a
        z = ez_c + 0.005 * s * a + b * (eh_up if b > 0 else eh_dn)
        return x, eyeY(x, z), z

    patch('Eye', lambda t, r: globe(1 - t, r), white, 48, 8)

    def clamped_disc(name, cx, cz, w, h, dep, m):
        def point(t, r):
            a = cx + w * r * cos(2 * pi * t)
            b = cz - h * r * sin(2 * pi * t)
            ua = max(-0.98, min(0.98, (a - s * ex_c) / ew))
            lim_up = ez_c + 0.005 * s * ua + eh_up * sqrt(max(0.0, 1.0 - ua * ua))
            lim_dn = ez_c + 0.005 * s * ua - eh_dn * sqrt(max(0.0, 1.0 - ua * ua))
            b = max(lim_dn + 0.002, min(lim_up - 0.002, b))
            return a, eyeY(a, b) - dep, b
        patch(name, point, m, 40, 8)

    ix = s * 0.170
    clamped_disc('Iris rim', ix, ez_c + 0.008, 0.078, 0.082, 0.0010, dark)
    clamped_disc('Amber', ix, ez_c + 0.008, 0.072, 0.076, 0.0018, iris)
    clamped_disc('Amber low', ix, ez_c - 0.018, 0.052, 0.032, 0.0022, iris_low)
    clamped_disc('Pupil', ix, ez_c + 0.009, 0.041, 0.045, 0.0028, black)
    clamped_disc('Gleam', ix - 0.022, ez_c + 0.028, 0.015, 0.015, 0.0040, spark)
    clamped_disc('Gleam2', ix + 0.020, ez_c - 0.018, 0.006, 0.006, 0.0040, spark)

    lash_pts = [globe(i / 48, 1.02) for i in range(25)]
    lash_r = [0.0032 + 0.0135 * (sin(pi * i / 24) ** 0.84) for i in range(25)]
    tube('Upper lid', lash_pts, lash_r, dark, 8, 1)
    tube('Lower lid', [globe(0.5 + i / 48, 1.0) for i in range(25)], [0.002 + 0.004 * sin(pi * i / 24) for i in range(25)], skin, 8, 1)

    crease_pts = []
    for i in range(19):
        u = i / 18
        cx = s * (ex_c - 0.080 + 0.166 * u)
        cz = ez_c + 0.072 + 0.030 * sin(pi * u) - 0.010 * u
        crease_pts.append((cx, surface(cx, cz) - 0.0025, cz))
    tube('LidCrease', crease_pts, [0.0015 + 0.0030 * sin(pi * i / 18) for i in range(19)], crease_m, 6, 1)

    brow_pts = []
    for bx, bz in [(0.082, 3.005), (0.132, 3.035), (0.188, 3.040), (0.246, 3.022), (0.292, 2.992)]:
        brow_pts.append((s * bx, surface(s * bx, bz) - 0.007, bz))
    tube('Brow', brow_pts, [0.009, 0.020, 0.021, 0.016, 0.004], brow_m, 8, 1)

def mouth_crease(t, r):
    u = 2 * t - 1
    x = 0.118 * u
    z = 2.628 + 0.035 * u * u + (r - 0.5) * 0.007 * (1 - u*u) ** 0.5
    return x, surface(x, z) - 0.0016, z
patch('Smile crease', mouth_crease, mouth_line_m, 48, 4)

def lip_patch(t, r):
    u = 2 * t - 1
    x = 0.098 * u
    cupid = 1.0 - 0.25 * exp(-(u / 0.18) ** 2)
    z_center = 2.628 + 0.035 * (x / 0.118) ** 2
    z = z_center + (r - 0.52) * 0.026 * cupid * (1 - u*u) ** 0.65
    return x, surface(x, z) - 0.0005, z
patch('Lip tint', lip_patch, lip_m, 44, 6)

# =============================================================================
# 2. TRUE GHIBLI LAYERED BOB HAIR + SOFT SWEPT BANGS + ZERO-CLIPPING HEADBAND
#    - NO mid-head scales! NO horizontal buzzcut band! NO lampshade flat hem!
#    - Smooth cohesive upper crown seamlessly dividing into soft curved tapered
#      Ghibli locks at the lower bob hem + gentle S-curve side flicks!
#    - Soft thin swept bangs strictly UNDER the red headband (zero poke-through!).
# =============================================================================
H_CENTER = V((0.0, 0.045, 2.96))

# A) ROUNDED CRANIUM & INWARD-CUPPING NAPE BASE (`RichChestnut` `hair` material)
#    Curves smoothly INWARD around lower skull/neck (`br -> 0.60` at `z=2.55`) so ZERO square brown curtain
#    ever hangs behind the front chin, while providing seamless opaque volume behind sculpted 3D locks!
N_IA, N_IT = 96, 30
P_in = []
for i in range(N_IT):
    t = i / (N_IT - 1)
    for j in range(N_IA):
        a = 2 * pi * j / N_IA
        sx, cy = sin(a), -cos(a)
        # Smooth mask: 1.0 behind ears (`cy > 0.14`), 0.0 over ears & forehead (`cy < 0.04`) so ears stay 100% clear!
        back_m = 1.0 / (1.0 + exp(-(cy - 0.11) / 0.065))
        # Front lip of `inner_bob` ends cleanly UNDER the red headband (`z=3.34`) so ZERO horizontal cliff ever appears on the forehead!
        low_front = 3.34 - 0.34 * (abs(sx) ** 1.7)
        low = 2.55 * back_m + low_front * (1.0 - back_m)
        z = low + (3.512 - low) * (t ** 0.85)
        if z >= 2.97:
            u_up = min(1.0, (z - 2.97) / 0.545)
            br = sqrt(max(0.0004, 1.0 - u_up * u_up))
        else:
            u_dn = min(1.0, (2.97 - z) / 0.43)
            # Strong spherical inward tuck toward the nape (`br -> 0.60`), NEVER a vertical bell or buzzcut band!
            br = 1.0 - 0.40 * (u_dn ** 1.45)
        P_in.append((0.506 * sx * br, 0.056 + 0.500 * cy * br + 0.048 * (t ** 2), z))

F_in = [(i*N_IA+j, i*N_IA+(j+1)%N_IA, (i+1)*N_IA+(j+1)%N_IA, (i+1)*N_IA+j) for i in range(N_IT - 1) for j in range(N_IA)]
F_in.append(tuple(range(N_IA * (N_IT - 1), N_IA * N_IT)))
inner_bob = mesh('Hair | base dome', P_in, F_in, hair, sub=1)
ib_mod = inner_bob.modifiers.new('BaseThick', 'SOLIDIFY')
ib_mod.thickness = 0.038
ib_mod.offset = -1.0

B.context.view_layer.update()
base_tree = BVHTree.FromObject(inner_bob, B.context.evaluated_depsgraph_get())

def dome_pt(ang_deg, z, extra_r=0.006, shift_ang_deg=0.0):
    """True spherical elevation projection onto `inner_bob` so ALL locks converge at the lofty crown whorl apex (z=3.512)!"""
    ang = math.radians(ang_deg + shift_ang_deg)
    u_up = min(0.9992, max(-0.85, (z - 2.97) / 0.542))
    r_horiz = sqrt(max(0.0008, 1.0 - u_up * u_up)) if u_up > 0 else 1.0
    d = V((r_horiz * sin(ang), r_horiz * cos(ang), u_up)).normalized()
    hit, _, _, _ = base_tree.ray_cast(H_CENTER + d * 1.2, -d)
    if hit is not None:
        return hit + d * extra_r
    return H_CENTER + d * (0.502 + extra_r)

# B) SCULPTURAL 3D MULTI-LAYERED GHIBLI BOB CLUMPS (True Crown-Whorl-to-Tip 3D Lofted Locks!)
#    1) Cheek/Jaw-Framing Side Clumps: stay STRICTLY BEHIND ear (`y >= +0.165`) at ear height so the rounded C-ear
#       is 100% uncovered in Side View, then curve gracefully forward & INWARD below the earlobe (`z < 2.62`) to frame the jawline!
for s in [-1, 1]:
    pts_cheek = [
        dome_pt(s * 82, 3.510, -0.006),
        dome_pt(s * 84, 3.39,  -0.002),
        V((s * 0.504, 0.168, 2.98)),
        V((s * 0.526, 0.165, 2.75)),
        V((s * 0.486, 0.092, 2.57)),
        V((s * 0.422, 0.046, 2.475)),
    ]
    anime_lock(f'BobCheek_{s}', pts_cheek,
               [0.018, 0.068, 0.096, 0.090, 0.082, 0.028],
               [0.004, 0.010, 0.026, 0.036, 0.030, 0.011],
               hair, H_CENTER, ridge=0.14)

    pts_side2 = [
        dome_pt(s * 68, 3.510, -0.006),
        dome_pt(s * 70, 3.39,  -0.002),
        V((s * 0.500, 0.235, 2.97)),
        V((s * 0.524, 0.238, 2.74)),
        V((s * 0.490, 0.214, 2.56)),
        V((s * 0.452, 0.196, 2.462)),
    ]
    anime_lock(f'BobSideBack_{s}', pts_side2,
               [0.020, 0.078, 0.130, 0.128, 0.106, 0.034],
               [0.004, 0.011, 0.028, 0.038, 0.032, 0.012],
               hair, H_CENTER, ridge=0.15)

    # Playful Breezy Ghibli Outer Side Feather-Flicks (soft organic curve behind ear, flicking gently outward in Front & Back views!)
    pts_flick_hi = [
        dome_pt(s * 78, 3.510, -0.005),
        dome_pt(s * 80, 3.39,  -0.001),
        V((s * 0.508, 0.185, 2.98)),
        V((s * 0.544, 0.182, 2.82)),
        V((s * 0.588, 0.180, 2.71)),
    ]
    anime_lock(f'SideFlickHi_{s}', pts_flick_hi,
               [0.018, 0.054, 0.076, 0.056, 0.012],
               [0.004, 0.009, 0.020, 0.018, 0.006],
               hair, H_CENTER, ridge=0.14)

    pts_flick_lo = [
        dome_pt(s * 73, 3.510, -0.005),
        dome_pt(s * 75, 3.39,  -0.001),
        V((s * 0.506, 0.205, 2.97)),
        V((s * 0.536, 0.200, 2.75)),
        V((s * 0.552, 0.192, 2.63)),
        V((s * 0.582, 0.188, 2.55)),
    ]
    anime_lock(f'SideFlickLo_{s}', pts_flick_lo,
               [0.020, 0.058, 0.086, 0.080, 0.054, 0.012],
               [0.004, 0.010, 0.022, 0.024, 0.018, 0.006],
               hair, H_CENTER, ridge=0.15)

#    2) 6 Plush Broad Back Ghibli Bob Panels (`-52 deg` to `+52 deg`): pillowy rounded nape curve with soft organic ends (NO spiky uniform teeth!)
back_main_specs = [
    (-52, 2.468, 0.538, 0.468, 0.448, -3.0),
    (-31, 2.452, 0.542, 0.456, 0.434,  2.5),
    (-10, 2.448, 0.544, 0.448, 0.422, -2.0),
    ( 11, 2.446, 0.544, 0.448, 0.424,  2.2),
    ( 32, 2.454, 0.542, 0.458, 0.436, -2.5),
    ( 53, 2.470, 0.538, 0.470, 0.452,  3.2),
]
for idx, (adeg, z_tip, r_mid, r_nape, r_tip, sway) in enumerate(back_main_specs):
    a0 = math.radians(adeg)
    a_tip = math.radians(adeg + sway)
    pts_b = [
        dome_pt(adeg, 3.510, -0.006),
        dome_pt(adeg, 3.39,  -0.002),
        V((r_mid * sin(a0), 0.058 + r_mid * cos(a0), 2.96)),
        V(((r_mid - 0.018) * sin(a0), 0.058 + (r_mid - 0.018) * cos(a0), 2.75)),
        V((r_nape * sin(a0 * 0.97 + a_tip * 0.03), 0.055 + r_nape * cos(a0 * 0.97 + a_tip * 0.03), 2.56)),
        V((r_tip * sin(a_tip), 0.052 + r_tip * cos(a_tip), z_tip)),
    ]
    anime_lock(f'BobBackMain_{idx}', pts_b,
               [0.022, 0.088, 0.162, 0.158, 0.128, 0.042],
               [0.004, 0.011, 0.032, 0.042, 0.034, 0.015],
               hair, H_CENTER, ridge=0.16)

#    3) 4 Asymmetric Soft Layered Back-Quarter Wisps (subtle organic Ghibli depth without spiky repetition!)
back_layer_specs = [
    (-56, 2.61, 0.546, -4.0),
    (-24, 2.59, 0.520,  2.5),
    ( 22, 2.58, 0.522, -2.5),
    ( 54, 2.62, 0.546,  4.0),
]
for idx, (adeg, z_tip, r_fl, sway) in enumerate(back_layer_specs):
    a0 = math.radians(adeg)
    a_tip = math.radians(adeg + sway)
    pts_bl = [
        dome_pt(adeg, 3.511, -0.005),
        dome_pt(adeg, 3.39,  -0.001),
        V((0.542 * sin(a0), 0.058 + 0.542 * cos(a0), 2.98)),
        V((0.530 * sin(a0), 0.058 + 0.530 * cos(a0), 2.77)),
        V((r_fl * sin(a_tip), 0.058 + r_fl * cos(a_tip), z_tip)),
    ]
    anime_lock(f'BobBackTier2_{idx}', pts_bl,
               [0.018, 0.066, 0.106, 0.084, 0.016],
               [0.004, 0.009, 0.024, 0.022, 0.007],
               hair, H_CENTER, ridge=0.14)

# C) RED CLOTH HEADBAND: Sits slightly forward on the crown (`gz` max ~3.43) so FLUFFY CHESTNUT CROWN HAIR (`z=3.51`)
#    rises visibly ABOVE the red headband in Front View — matching the exact reference silhouette!
B.context.view_layer.update()
dg_hair = B.context.evaluated_depsgraph_get()
crown_verts, crown_polys = [], []
for ho in C.objects:
    if ho.type == 'MESH' and (ho.name.startswith('Hair | base') or ho.name.startswith('Bob')):
        ev = ho.evaluated_get(dg_hair)
        off_v = len(crown_verts)
        crown_verts.extend([ev.matrix_world @ v.co for v in ev.data.vertices])
        crown_polys.extend([[off_v + k for k in p.vertices] for p in ev.data.polygons])
crown_tree = BVHTree.FromPolygons(crown_verts, crown_polys)

def headband_fn(t, r):
    u = 2.0 * t - 1.0
    ang = u * 1.32
    w = (r - 0.5) * 0.128
    gx = 0.495 * sin(ang)
    gy = -0.185 * cos(ang) + 0.255 * (sin(ang) ** 2) + w * (0.86 * cos(ang) + 0.24)
    gz = 2.66 + 0.785 * cos(ang) - w * 0.14 * abs(sin(ang))
    guide = V((gx, gy, gz))
    d = (guide - H_CENTER).normalized()
    hit, _, _, _ = crown_tree.ray_cast(H_CENTER + d * 1.2, -d)
    tuck = 0.026 * max(0.0, (abs(u) - 0.78) / 0.22) ** 1.5
    if hit is not None:
        rad = (hit - H_CENTER).length + 0.004 - tuck
        return H_CENTER + d * rad
    return guide

band = patch('Headband', headband_fn, headband_m, 68, 6, sub=1)
b_mod = band.modifiers.new('BandThick', 'SOLIDIFY')
b_mod.thickness = 0.022
b_mod.offset = 0.90

# Cute asymmetric red nape ribbon tails peeking below hair hem on viewer's right (+X)
ball('NapeKnot', (0.13, 0.27, 2.47), (0.025, 0.020, 0.022), headband_m, n=14)
anime_lock('NapeTailA', [(0.13, 0.27, 2.47), (0.23, 0.28, 2.42), (0.33, 0.27, 2.38)],
           [0.018, 0.036, 0.005], [0.008, 0.011, 0.004], headband_m, head_center=V((0, 0.1, 2.5)), ridge=0.06)
anime_lock('NapeTailB', [(0.12, 0.28, 2.46), (0.19, 0.33, 2.40), (0.26, 0.36, 2.34)],
           [0.017, 0.033, 0.005], [0.008, 0.011, 0.004], headband_m, head_center=V((0, 0.1, 2.5)), ridge=0.06)

# D) SEAMLESS CONTINUOUS GHIBLI FOREHEAD-TO-TEMPLE BANGS (ZERO DETACHED PAD, ZERO HORIZONTAL SHELF, ZERO SIDE CLEFT!)
#    All 12 graduated front-to-temple locks originate FLUSH under the red headband on the crown dome curve,
#    flow smoothly down the forehead hugging `facemap` (`off=0.015->0.008`), and taper into delicate natural sweeping tips!
def bang_surf_pt(ang_deg, z, off=0.015):
    """Smooth spherical-cylindrical projection onto `facemap` from left temple (-72 deg) across forehead (0 deg) to right temple (+72 deg)."""
    ar = math.radians(ang_deg)
    d_r = V((sin(ar), -cos(ar), 0.0)).normalized()
    z_q = min(3.30, max(2.68, z))
    hit = facemap.ray_cast(V((0.0, 0.015, z_q)) + d_r * 1.2, -d_r)[0]
    if hit is not None:
        return V((hit.x + d_r.x * off, hit.y + d_r.y * off, z))
    return V((0.43 * sin(ar), -0.43 * cos(ar) - off, z))

def bang_root_pt(ang_deg, z_root=3.43):
    """Starts each bang lock strictly INSIDE/FLUSH beneath the red headband on the upper dome so ZERO step or root poke-through exists!"""
    ar = math.radians(ang_deg)
    # Match upper crown curve right under `Headband` (z~3.42 at center, dropping smoothly toward temples)
    z_r = z_root - 0.30 * (sin(ar) ** 2)
    u_up = min(0.96, max(0.05, (z_r - 2.97) / 0.542))
    r_h = sqrt(max(0.01, 1.0 - u_up * u_up))
    d = V((r_h * sin(ar), -r_h * cos(ar), u_up)).normalized()
    hit, _, _, _ = base_tree.ray_cast(H_CENTER + d * 1.2, -d)
    if hit is not None:
        return hit - d * 0.004  # tucked 4mm cleanly beneath the crown/headband!
    return H_CENTER + d * 0.485

# Recessed thin hairline under-layer strictly under the upper forehead locks (`z >= 3.22`) so zero skin pinholes show under the headband
def base_fringe_clean(u, v):
    ang = (2.0 * u - 1.0) * 1.38
    z_low = 3.22 - 0.25 * (abs(sin(ang)) ** 1.6)
    z_hi = 3.41 - 0.36 * (sin(ang) ** 2)
    z = z_low + (z_hi - z_low) * v
    d_ray = V((sin(ang), -cos(ang), 0.14 * v)).normalized()
    origin_c = V((0.0, 0.015, min(3.26, z)))
    hit = facemap.ray_cast(origin_c + d_ray * 1.2, -d_ray)[0]
    if hit is not None:
        return hit + d_ray * (0.004 + 0.004 * sin(pi * v))
    return V((0.435 * sin(ang), -0.42 * cos(ang), z))

bf_obj = patch('Hair | fringe base', base_fringe_clean, hair, 64, 10, sub=1)
bf_mod = bf_obj.modifiers.new('FringeThick', 'SOLIDIFY')
bf_mod.thickness = 0.008
bf_mod.offset = 0.4

# Continuous 12-lock graduated fan from left sideburn (-70 deg) -> brows -> soft off-center part -> right sideburn (+70 deg)!
# Format: (root_ang, mid1_ang, mid2_ang, tip_ang, z_tip, w_mid, d_mid, off_mid)
bang_fan_specs = [
    # Left continuous temple-to-sideburn taper (-X, right in front of left ear — ZERO vertical cleft!)
    (-68, -70, -72, -73, 2.77, 0.068, 0.015, 0.014),
    (-56, -60, -63, -65, 2.86, 0.076, 0.016, 0.016),
    (-43, -47, -51, -54, 2.93, 0.082, 0.017, 0.018),
    # Left brow sweeping curtain locks (gently curving outward-left)
    (-30, -34, -38, -41, 2.97, 0.086, 0.017, 0.019),
    (-19, -22, -26, -29, 2.99, 0.082, 0.017, 0.019),
    # Delicate airy off-center part strand (slight natural Ghibli parting around -10 deg!)
    (-10, -11, -13, -15, 3.04, 0.060, 0.015, 0.018),
    # Main center-to-right sweeping Ghibli curtain strands (flowing gracefully right across center forehead!)
    ( -3,  -1,   3,   6, 2.98, 0.086, 0.018, 0.020),
    (  8,  11,  15,  19, 2.97, 0.088, 0.018, 0.020),
    ( 19,  23,  27,  31, 2.98, 0.086, 0.017, 0.019),
    ( 31,  35,  39,  43, 2.95, 0.084, 0.017, 0.018),
    # Right continuous temple-to-sideburn taper (+X, right in front of right ear — ZERO vertical cleft!)
    ( 44,  49,  53,  56, 2.88, 0.078, 0.016, 0.016),
    ( 58,  63,  68,  72, 2.77, 0.070, 0.015, 0.014),
]

for idx, (a0, a1, a2, a3, zt, wm, dm, om) in enumerate(bang_fan_specs):
    # Smooth continuous 5-point arc: root under headband -> upper forehead transition -> mid forehead -> lower brow -> soft tapered tip
    z_m0 = 3.29 - 0.16 * (sin(math.radians(a1)) ** 2)
    z_m1 = zt + (z_m0 - zt) * 0.62
    z_m2 = zt + (z_m0 - zt) * 0.28
    pts_f = [
        bang_root_pt(a0, 3.43),
        bang_surf_pt(a1, z_m0, om * 0.82),
        bang_surf_pt((a1 + a2) * 0.5, z_m1, om),
        bang_surf_pt(a2, z_m2, om * 0.78),
        bang_surf_pt(a3, zt, 0.007),
    ]
    anime_lock(f'FrontBang_{idx}', pts_f,
               [wm * 0.62, wm * 0.96, wm, wm * 0.70, 0.010],
               [dm * 0.55, dm * 0.92, dm, dm * 0.76, 0.005],
               hair, H_CENTER, ridge=0.14)

# =============================================================================
# 3. CRISP BLOUSE COLLAR (ZERO PINAFORE POKE-THROUGH!), PINAFORE, & KNIT CARDIGAN
# =============================================================================
loft('Blouse', [
    (1.80, 0.245, 0.182, 0.0),
    (2.15, 0.255, 0.188, 0.0),
    (2.30, 0.218, 0.166, -0.01),
    (2.41, 0.145, 0.138, -0.015),
], blouse, n=36, sub=1)
tube('BlousePlacket', [(0.0, -0.190, 2.20), (0.0, -0.184, 2.34)], 0.005, blouse_seam, 6, 0)

# Single continuous closed wrap-around Peter Pan collar sitting cleanly OVER cardigan neckline (ZERO split, ZERO jacket poke-through!)
def pcollar_full(t, r):
    a = -pi + 2.0 * pi * t
    front_notch = 1.0 - 0.58 * exp(-(a / 0.22) ** 2)
    back_taper = 0.50 + 0.50 * (0.5 + 0.5 * cos(a))
    w = 0.148 * front_notch * back_taper
    rx = 0.142 + w * r
    ry = 0.140 + w * r
    z = 2.426 - 0.068 * r * max(0.25, cos(a * 0.65)) - 0.012 * r
    return (rx * sin(a), -ry * cos(a) - 0.012, z)
pc = patch('PeterPanCollar', pcollar_full, blouse, 64, 6, sub=1)
pc_m = pc.modifiers.new('CollarThick', 'SOLIDIFY')
pc_m.thickness = 0.014
pc_m.offset = 0.55
ball('CollarBtn', (0.0, -0.184, 2.340), (0.013, 0.007, 0.013), blouse_seam, n=12)

loft('PinaforeBib', [
    (1.56, 0.296, 0.210, 0.0),
    (1.78, 0.290, 0.208, 0.0),
    (2.06, 0.284, 0.206, 0.0),
    (2.195, 0.278, 0.202, 0.0),
    (2.205, 0.274, 0.199, 0.0),
    (2.206, 0.250, 0.185, 0.0),
], dress, n=48, sub=1)
tube('BibTopSeam', [((0.275 * sin(a)), -(0.201 * cos(a)), 2.198) for a in [-0.58 + 1.16 * i / 20 for i in range(21)]], 0.005, dress_stitch, 6, 0)

# Pinafore straps end at z=2.275 & tuck INWARD (`y=-0.165`) strictly BELOW `PeterPanCollar` (z=2.31+) -> ZERO green dots on white collar!
for s in [-1, 1]:
    ribbon_tube('PinaforeStrap',
                [(s * 0.155, -0.200, 2.18), (s * 0.158, -0.194, 2.24), (s * 0.156, -0.168, 2.28)],
                [(0, -1, 0), (0, -0.95, 0.3), (0, -0.85, 0.5)],
                0.030, 0.008, dress, sub=1)

ring('DressWaist', 0, 0, 1.62, 0.304, 0.218, 0.014, dress_dark)

def skirt_fn(a, t):
    # Deep sculpted organic cloth pleats & gathers (NO stiff plastic traffic cone!)
    flare = (1 - t) ** 1.18
    pleat = (
        0.048 * sin(8 * a + 0.20) * ((1 - t) ** 1.08)
        + 0.022 * cos(16 * a - 0.35) * ((1 - t) ** 1.30)
        + 0.015 * sin(4 * a + 0.15) * (1 - t)
    )
    z = 0.89 + 0.74 * t + 0.012 * cos(8 * a + 0.20) * (1 - t)
    rx = 0.305 + 0.285 * flare + pleat
    ry = 0.220 + 0.272 * flare + pleat * 0.88
    return (rx * sin(a), -ry * cos(a), z)
sk = mesh('PleatedSkirt', [skirt_fn(i * pi / 64, j / 24) for j in range(25) for i in range(128)], links(128, 25)[:-2], dress, 1)
sk_mod = sk.modifiers.new('SkirtThick', 'SOLIDIFY')
sk_mod.thickness = 0.014
sk_mod.offset = -0.5
tube('SkirtStitch', [skirt_fn(i * pi / 64, 0.042) for i in range(129)], 0.0038, dress_stitch, 6, 0)

def cardi_base(a, t):
    ang = 0.43 + (2 * pi - 0.86) * a
    z = 1.42 + 0.94 * t - 0.055 * (t ** 2) * (sin(ang) ** 2)
    slope = 1.0 - 0.56 * (max(0.0, (t - 0.68) / 0.32) ** 1.8)
    rib = 0.0072 * sin(56.0 * ang) * (0.45 + 0.55 * sin(pi * min(1.0, t / 0.85)))
    rx = (0.408 - 0.022 * sin(pi * t)) * slope + rib
    ry = (0.296 - 0.016 * sin(pi * t)) * (1.0 - 0.40 * (max(0.0, (t - 0.68) / 0.32) ** 1.8)) + rib
    return (rx * sin(ang), -ry * cos(ang), z)

N_CA, N_CT = 112, 28
card_obj = mesh('CardiganBody', [cardi_base(i / N_CA, j / N_CT) for j in range(N_CT + 1) for i in range(N_CA + 1)],
                [(j*(N_CA+1)+i, j*(N_CA+1)+i+1, (j+1)*(N_CA+1)+i+1, (j+1)*(N_CA+1)+i) for j in range(N_CT) for i in range(N_CA)], cardigan, 1)
c_mod = card_obj.modifiers.new('CardiThick', 'SOLIDIFY')
c_mod.thickness = 0.044
c_mod.offset = 0.5

def hem_fn(i_u, j_v):
    ang = 0.41 + (2 * pi - 0.82) * i_u
    z = 1.380 + 0.095 * j_v
    rib = 0.0085 * sin(72.0 * ang)
    bulge = 0.013 * sin(pi * j_v)
    rx = 0.422 + rib + bulge
    ry = 0.310 + rib + bulge
    return (rx * sin(ang), -ry * cos(ang), z)
hem_obj = patch('CardiHem', hem_fn, cardigan_rib, 112, 6, sub=1)
hm_mod = hem_obj.modifiers.new('HemThick', 'SOLIDIFY')
hm_mod.thickness = 0.026
hm_mod.offset = 0.2

pl_pts = []
pl_nors = []
for j in range(20):
    p = V(cardi_base(0.0, j / 19))
    n = V((p.x, p.y, 0.0)).normalized()
    pl_pts.append(p + n * 0.014)
    pl_nors.append(n)
for i in range(1, 28):
    p = V(cardi_base(i / 28, 1.0))
    n = V((p.x, p.y, 0.35)).normalized()
    pl_pts.append(p + n * 0.012)
    pl_nors.append(n)
for j in range(19, -1, -1):
    p = V(cardi_base(1.0, j / 19))
    n = V((p.x, p.y, 0.0)).normalized()
    pl_pts.append(p + n * 0.014)
    pl_nors.append(n)
ribbon_tube('CardiPlacket', pl_pts, pl_nors, 0.026, 0.018, cardigan_rib, sub=1)

B.context.view_layer.update()
cardi_tree = BVHTree.FromObject(card_obj, B.context.evaluated_depsgraph_get())

for s in [-1, 1]:
    def pocket_fn(u, v):
        ang = (0.58 + 0.36 * u) if s > 0 else (2 * pi - 0.58 - 0.36 * u)
        z = 1.48 + 0.22 * v
        d = V((sin(ang), -cos(ang), 0.0)).normalized()
        origin = V((0.0, 0.0, z)) + d * 1.0
        hit, _, _, _ = cardi_tree.ray_cast(origin, -d)
        base_p = hit if hit else V((0.42 * sin(ang), -0.31 * cos(ang), z))
        rib = 0.005 * sin(20.0 * pi * u) if v > 0.76 else 0.003 * sin(14.0 * pi * u)
        edge_taper = sin(pi * min(1.0, u * 6.0)) if u < 0.16 else (sin(pi * min(1.0, (1 - u) * 6.0)) if u > 0.84 else 1.0)
        return base_p + d * (0.003 + (0.016 + rib) * edge_taper)
    pk = patch('CardiPocket', pocket_fn, cardigan_rib, 22, 10, sub=1)
    pkm = pk.modifiers.new('PocketThick', 'SOLIDIFY')
    pkm.thickness = 0.013
    pkm.offset = 0.5

for bt in (0.13, 0.32, 0.51, 0.70):
    bp = V(cardi_base(0.0, bt))
    bn = V((bp.x, bp.y, 0.0)).normalized()
    b_center = bp + bn * 0.034
    rot_z = atan2(bn.y, bn.x) + pi / 2
    ball('CardiBtn', b_center, (0.026, 0.010, 0.026), btn_m, rot=(0, 0, rot_z), n=18)
    ball('CardiBtnThread', b_center + bn * 0.006, (0.009, 0.004, 0.009), dark, rot=(0, 0, rot_z), n=10)

# =============================================================================
# 4. SLEEVES, ANATOMICAL PLUMP 5-FINGER CHILD HANDS (ZERO FORK WEBBING!), LEGS & BOOTS
# =============================================================================
def build_anatomical_hand(s):
    """
    Builds a plump, soft, anatomical stylized child hand aligned with the 35-deg forearm axis:
    - True orthonormal hand frame: `w_ax` (forearm-to-middle-finger), `b_ax` (dorsal back of hand), `sp_ax` (-sp_ax = thumb/index front -Y, +sp_ax = pinky rear +Y).
    - Separated splayed fingers (`gap > 2.2 * voxel_size`) with true hemispherical rounded fingertips (ZERO fork prongs, ZERO inter-finger webbing!).
    """
    wrist_p = V((s * 0.880, -0.026, 1.402))
    w_ax = V((s * 0.53, -0.045, -0.845)).normalized()
    # Slight natural pronation (~25 deg) so Side view shows dorsal hand + 4 separated fingers & thumb, and Front view shows graceful 3/4 hand silhouette!
    b_raw = V((s * 0.82, -0.22, 0.52)).normalized()
    b_ax = (b_raw - w_ax * b_raw.dot(w_ax)).normalized()
    sp_ax = b_ax.cross(w_ax).normalized()
    if sp_ax.y < 0:
        sp_ax = -sp_ax  # Ensure -sp_ax ALWAYS points forward (-Y, thumb/index) and +sp_ax ALWAYS points backward (+Y, pinky)!

    def hpt(u_len, sp, bk):
        return wrist_p + w_ax * u_len + sp_ax * sp + b_ax * bk

    # 1) Sculpted Squircle Palm lofted along `w_ax` (from inside cuff u=-0.025 down to arched knuckle line u=0.098)
    palm_slices = [
        # (u_len, half_width_sp, half_thick_bk, center_sp, center_bk)
        (-0.025, 0.039, 0.035,  0.000,  0.000),  # circular wrist tucked inside ribbed cuff
        ( 0.010, 0.045, 0.033, -0.002,  0.000),  # wrist joint
        ( 0.042, 0.056, 0.030, -0.004, -0.001),  # mid-palm broadening toward thumb base
        ( 0.074, 0.058, 0.026,  0.001, -0.001),  # distal palm
        ( 0.096, 0.056, 0.022,  0.002, -0.001),  # knuckle ridge
        ( 0.106, 0.046, 0.015,  0.002, -0.001),  # smooth bevelled knuckle cap
    ]
    n_p = 32
    P_palm = []
    for u_l, hw, ht, csp, cbk in palm_slices:
        for i in range(n_p):
            a = 2 * pi * i / n_p
            ca, sa = cos(a), sin(a)
            sx_p = math.copysign(abs(ca) ** 0.74, ca) * hw
            sy_p = math.copysign(abs(sa) ** 0.82, sa) * ht
            arch = -0.005 * (ca ** 2) if u_l > 0.045 else 0.0
            P_palm.append(hpt(u_l, csp + sx_p, cbk + sy_p + arch))
    palm_obj = mesh('Palm', P_palm, links(n_p, len(palm_slices)), skin, sub=0)
    hand_parts = [palm_obj]

    # Soft Thenar thumb-base muscle cushion on radial-front side of palm
    thenar_pts = [hpt(0.020, -0.030, -0.004), hpt(0.044, -0.054, -0.006), hpt(0.064, -0.074, -0.007)]
    hand_parts.append(round_capsule_tube('Thenar', thenar_pts, [0.025, 0.026, 0.021], skin, n=14, sub=0))

    # 2) Four Clearly Separated, Plump, Adorable Child Fingers (`Index`, `Middle`, `Ring`, `Pinky`)
    finger_specs = [
        # (sp_knuckle, u_knuckle, length, splay_deg, r_base, r_mid, r_tip, curl)
        (-0.044, 0.096, 0.088, -5.0, 0.0142, 0.0132, 0.0118, 0.018),  # Index
        (-0.015, 0.100, 0.098, -1.2, 0.0148, 0.0138, 0.0124, 0.020),  # Middle
        ( 0.015, 0.097, 0.090,  2.8, 0.0142, 0.0132, 0.0118, 0.021),  # Ring
        ( 0.043, 0.091, 0.074,  7.5, 0.0130, 0.0120, 0.0108, 0.019),  # Pinky
    ]
    for sp0, u0, flen, splay_deg, rb, rm, rt, curl in finger_specs:
        sp_rad = math.radians(splay_deg)
        f_dir = (w_ax * cos(sp_rad) + sp_ax * sin(sp_rad)).normalized()
        f_pts = [
            hpt(u0 - 0.012, sp0 * 0.96, -0.001),
            hpt(u0, sp0, 0.000) + f_dir * (flen * 0.30) - b_ax * (curl * 0.22),
            hpt(u0, sp0, 0.000) + f_dir * (flen * 0.65) - b_ax * (curl * 0.62),
            hpt(u0, sp0, 0.000) + f_dir * flen - b_ax * curl,
        ]
        hand_parts.append(round_capsule_tube('Finger', f_pts, [rb, rb * 0.97, rm, rt], skin, n=14, sub=0))

    # 3) Plump, Clearly Abducted Opposable Child Thumb (angled ~38 deg forward-outward in plane so ALL 5 digits read clearly in Side, Front, & Back views!)
    t_pts = [
        hpt(0.028, -0.038, -0.003),
        hpt(0.054, -0.072, -0.005),
        hpt(0.082, -0.098, -0.007),
        hpt(0.106, -0.114, -0.008),
    ]
    hand_parts.append(round_capsule_tube('Thumb', t_pts, [0.021, 0.0180, 0.0156, 0.0138], skin, n=14, sub=0))

    # Fuse ONLY at fine voxel resolution (0.0030m) so palm-to-knuckles blend seamlessly while all 5 finger crotches NEVER web!
    B.ops.object.select_all(action='DESELECT')
    for o in hand_parts:
        o.select_set(True)
    B.context.view_layer.objects.active = palm_obj
    B.ops.object.join()
    palm_obj.modifiers.clear()
    palm_obj.data.remesh_voxel_size = 0.0030
    B.ops.object.voxel_remesh()
    for f in palm_obj.data.polygons:
        f.use_smooth = True
    sm = palm_obj.modifiers.new('SoftHand', 'SMOOTH')
    sm.factor = 0.5
    sm.iterations = 4
    return palm_obj

for s in [-1, 1]:
    def piece(name, rows, m, W=None, n=40, sub=1):
        return loft(name, [(z, w, d, y, s * x) for z, w, d, y, x in rows], m, W, n=n, sub=sub)

    def sleeve_knit(p, a):
        p.x += 0.0055 * sin(24 * a) * sin(a)
        p.y -= 0.0055 * sin(24 * a) * cos(a)

    slv = piece('Sleeve', [
        (1.48, 0.104, 0.104, -0.020, 0.835),
        (1.55, 0.178, 0.180, -0.016, 0.782),  # soft cozy bloused knit gather above cuff!
        (1.70, 0.168, 0.170, -0.006, 0.660),
        (1.90, 0.164, 0.166, 0.0, 0.530),
        (2.12, 0.168, 0.170, 0.0, 0.400),
        (2.26, 0.142, 0.154, 0.0, 0.290),
        (2.33, 0.088, 0.112, 0.0, 0.210),
    ], cardigan, W=sleeve_knit, n=48, sub=1)

    def cuff_knit(p, a):
        p.x += 0.0068 * sin(22 * a) * sin(a)
        p.y -= 0.0068 * sin(22 * a) * cos(a)

    piece('Cuff', [
        (1.385, 0.086, 0.086, -0.026, 0.880),
        (1.440, 0.106, 0.106, -0.023, 0.852),
        (1.505, 0.114, 0.114, -0.020, 0.822),
    ], cardigan_rib, W=cuff_knit, n=44, sub=1)

    B.context.view_layer.update()
    slv_tree = BVHTree.FromObject(slv, B.context.evaluated_depsgraph_get())
    ep_center = V((s * 0.60, 0.0, 1.83))
    def ep_fn(t, r):
        a = 2 * pi * t
        dx = s * 0.070 * r * cos(a)
        dz = 0.102 * r * sin(a)
        target = V((ep_center.x + dx, 0.0, ep_center.z + dz - dx * s * 0.55))
        ray_dir = V((s * 0.28, 1.0, 0.18)).normalized()
        hit, _, _, _ = slv_tree.ray_cast(target + ray_dir * 0.5, -ray_dir)
        base_p = hit if hit else (target + V((0, 0.15, 0)))
        return base_p + ray_dir * 0.004
    ep = patch('ElbowPatch', ep_fn, patch_m, 28, 6, sub=1)
    epm = ep.modifiers.new('PatchThick', 'SOLIDIFY')
    epm.thickness = 0.008
    epm.offset = 0.5

    # Build clean anatomical child hand!
    build_anatomical_hand(s)

    piece('Thigh', [
        (0.42, 0.090, 0.096, 0.004, 0.232),
        (0.64, 0.124, 0.136, 0.016, 0.224),
        (0.84, 0.118, 0.126, -0.010, 0.218),
        (1.06, 0.150, 0.158, -0.004, 0.206),
        (1.36, 0.176, 0.184, 0.004, 0.185),
        (1.56, 0.164, 0.174, 0.0, 0.166),
    ], skin, n=36, sub=1)

    def sock_rib(p, a):
        p.x += 0.0055 * sin(24 * a) * sin(a)
        p.y -= 0.0055 * sin(24 * a) * cos(a)

    piece('Sock', [
        (0.375, 0.102, 0.106, 0.002, 0.235),  # tucked cleanly INSIDE boot shaft (boot=0.130) -> ZERO boot-wall clipping!
        (0.422, 0.128, 0.132, 0.003, 0.233),  # emerges smoothly right above BootCollar (z=0.412)
        (0.465, 0.125, 0.129, 0.004, 0.230),
        (0.515, 0.138, 0.142, 0.005, 0.228),
        (0.562, 0.140, 0.144, 0.005, 0.226),
        (0.600, 0.122, 0.126, 0.004, 0.226),
    ], sock_m, W=sock_rib, n=44, sub=1)

    def sole_warp(p, a):
        if p.z < 0.032 and -0.09 < p.y < 0.02:
            p.z = max(p.z, 0.026)

    piece('Boot sole', [
        (0.000, 0.144, 0.264, -0.070, 0.235),
        (0.024, 0.166, 0.294, -0.070, 0.235),
        (0.070, 0.166, 0.292, -0.070, 0.235),
        (0.080, 0.158, 0.282, -0.070, 0.235),
    ], sole, W=sole_warp, n=40, sub=1)

    piece('Boot leather', [
        (0.070, 0.158, 0.280, -0.070, 0.235),
        (0.125, 0.160, 0.278, -0.068, 0.235),
        (0.178, 0.146, 0.248, -0.052, 0.235),
        (0.225, 0.130, 0.188, -0.018, 0.235),
        (0.300, 0.120, 0.132, 0.005, 0.235),
        (0.375, 0.124, 0.132, 0.004, 0.235),
        (0.415, 0.130, 0.136, 0.002, 0.235),
    ], boot, n=40, sub=1)

    ring('Welt', s * 0.235, -0.070, 0.078, 0.161, 0.283, 0.0085, boot_dark)
    ring('BootCollar', s * 0.235, 0.002, 0.412, 0.130, 0.136, 0.010, boot_dark)
    tube('BootLoop', [
        (s * 0.235, 0.128, 0.385),
        (s * 0.235, 0.170, 0.432),
        (s * 0.235, 0.156, 0.462),
        (s * 0.235, 0.124, 0.415),
    ], 0.0085, boot_dark, 8, 1)

    for j in range(4):
        z0 = 0.195 + j * 0.044
        z1 = z0 + 0.040
        y0 = [-0.220, -0.176, -0.144, -0.132][j]
        y1 = [-0.176, -0.144, -0.132, -0.128][j]
        # Tiny brass boot eyelets flanking laces!
        for es in [-1, 1]:
            ball('BootEyelet', (s * 0.235 + es * 0.050, y0 + 0.012, z0), (0.0085, 0.007, 0.0085), brass, n=8)
        tube('Laces', [(s * 0.235 - 0.048, y0 + 0.016, z0), (s * 0.235, (y0 + y1) * 0.5 - 0.014, (z0 + z1) * 0.5), (s * 0.235 + 0.048, y1 + 0.016, z1)], 0.0075, lace, 8, 1)
        tube('Laces', [(s * 0.235 + 0.048, y0 + 0.016, z0), (s * 0.235, (y0 + y1) * 0.5 - 0.014, (z0 + z1) * 0.5), (s * 0.235 - 0.048, y1 + 0.016, z1)], 0.0075, lace, 8, 1)
    # Crisp stitched toe-cap seam across front boot vamp
    toe_seam = [(s * 0.235 + 0.150 * sin(a), -0.078 - 0.242 * cos(a), 0.145 + 0.036 * cos(a)) for a in [-1.15 + 2.30 * k / 18 for k in range(19)]]
    tube('BootToeCap', toe_seam, 0.0045, boot_dark, 6, 1)
    for ls in [-1, 1]:
        tube('LaceBow', [
            (s * 0.235, -0.134, 0.372),
            (s * 0.235 + ls * 0.048, -0.150, 0.388),
            (s * 0.235 + ls * 0.036, -0.147, 0.358),
            (s * 0.235, -0.134, 0.370),
        ], 0.0065, lace, 8, 1)

# =============================================================================
# 5. SATCHEL BAG & SMOOTH KINKS-FREE SURFACE-RAYCASTED LEATHER STRAP
#    (Exclude `PeterPanCollar` & place shoulder anchor outside collar edge -> ZERO strap kink!)
# =============================================================================
B.context.view_layer.update()
dg_cloth = B.context.evaluated_depsgraph_get()

cloth_names = ('CardiganBody', 'CardiHem', 'CardiPlacket', 'CardiPocket', 'PinaforeBib', 'PinaforeStrap', 'DressWaist', 'PleatedSkirt', 'Blouse', 'Sleeve')
cloth_verts = []
cloth_polys = []
for co_obj in C.objects:
    if co_obj.type == 'MESH' and co_obj.name.startswith(cloth_names):
        ev = co_obj.evaluated_get(dg_cloth)
        off = len(cloth_verts)
        cloth_verts.extend([ev.matrix_world @ v.co for v in ev.data.vertices])
        cloth_polys.extend([[off + idx for idx in poly.vertices] for poly in ev.data.polygons])
torso_tree = BVHTree.FromPolygons(cloth_verts, cloth_polys)

sx, sy, sz = 0.448, 0.022, 1.29
bag_tilt = (0.02, -0.17, 0.04)

sat_body = squircle_loft('SatchelBody', [
    (-0.162, 0.076, 0.184, 0.0, 0.0),
    (-0.128, 0.092, 0.204, 0.0, 0.0),
    ( 0.128, 0.086, 0.198, 0.0, 0.0),
    ( 0.162, 0.068, 0.178, 0.0, 0.0),
], satchel, exp_n=3.2, n=36, sub=1)
sat_body.location = (sx, sy, sz)
sat_body.rotation_euler = bag_tilt

sat_flap = squircle_loft('SatchelFlap', [
    (-0.024, 0.066, 0.194, 0.0, 0.036),
    ( 0.038, 0.078, 0.204, 0.0, 0.038),
    ( 0.145, 0.080, 0.202, 0.0, 0.022),
    ( 0.174, 0.072, 0.186, 0.0, 0.002),
], satchel_dark, exp_n=3.2, n=36, sub=1)
sat_flap.location = (sx, sy, sz)
sat_flap.rotation_euler = bag_tilt

B.context.view_layer.update()
bag_mat = sat_body.matrix_world.copy()

tongue = squircle_loft('SatchelTongue', [
    (-0.108, 0.016, 0.030, 0.0, 0.092),
    ( 0.015, 0.016, 0.030, 0.0, 0.096),
], satchel, exp_n=3.8, n=16, sub=1)
tongue.matrix_world = bag_mat

buckle = squircle_loft('SatchelBuckle', [
    (-0.078, 0.013, 0.040, 0.0, 0.102),
    (-0.020, 0.013, 0.040, 0.0, 0.102),
], brass, exp_n=4.0, n=16, sub=1)
buckle.matrix_world = bag_mat

anchor_front = bag_mat @ V((0.005, -0.176, 0.152))
anchor_back  = bag_mat @ V((0.005,  0.176, 0.152))
for anc in (anchor_front, anchor_back):
    ring('SatchelRing', anc.x, anc.y, anc.z, 0.020, 0.020, 0.0055, brass)

N_ST = 96
raw_pts = []
raw_nors = []
# Shoulder top sits cleanly at x=-0.268 on the cardigan shoulder, completely outside PeterPanCollar (|x|<=0.245) -> ZERO kink!
shoulder_top = V((-0.268, 0.005, 2.355))

for i in range(N_ST + 1):
    u = i / N_ST
    if u <= 0.5:
        s_t = u * 2.0
        # Linear diagonal (X, Z) geodesic so strap NEVER turns vertical or kinks below shoulder!
        gx = anchor_front.x * (1 - s_t) + shoulder_top.x * s_t
        gz = anchor_front.z * (1 - s_t) + shoulder_top.z * s_t + 0.035 * sin(pi * s_t)
        gy = -0.34 * sin(pi * (0.18 + 0.68 * s_t))
        if s_t < 0.15:
            gy = anchor_front.y * (1 - s_t / 0.15) + gy * (s_t / 0.15)
    else:
        s_t = (u - 0.5) * 2.0
        gx = shoulder_top.x * (1 - s_t) + anchor_back.x * s_t
        gz = shoulder_top.z * (1 - s_t) + anchor_back.z * s_t + 0.035 * sin(pi * s_t)
        gy = 0.36 * sin(pi * (0.14 + 0.72 * s_t))
        if s_t > 0.85:
            w_end = (s_t - 0.85) / 0.15
            gy = gy * (1 - w_end) + anchor_back.y * w_end

    guide = V((gx, gy, gz))
    center_z = V((0.0, 0.0, min(2.24, max(1.32, gz))))
    ray_dir = (guide - center_z)
    if ray_dir.length < 1e-4:
        ray_dir = V((0, -1, 0))
    ray_dir.normalize()

    hit, _, _, _ = torso_tree.ray_cast(center_z + ray_dir * 1.2, -ray_dir)
    if hit is not None:
        surf_dist = (hit - center_z).length + 0.015
        g_dist = (guide - center_z).length
        pin = bell(u / 0.06) + bell((1.0 - u) / 0.06)
        final_dist = max(surf_dist, g_dist * pin + surf_dist * (1.0 - min(1.0, pin)))
        pt = center_z + ray_dir * final_dist
    else:
        pt = guide
    if i == 0:
        pt = anchor_front
    elif i == N_ST:
        pt = anchor_back
    raw_pts.append(pt)
    raw_nors.append(ray_dir)

for _ in range(10):
    sm = [raw_pts[0]]
    for i in range(1, N_ST):
        p = (raw_pts[i - 1] + raw_pts[i] * 2.0 + raw_pts[i + 1]) * 0.25
        cz = V((0.0, 0.0, min(2.24, max(1.32, p.z))))
        rd = (p - cz).normalized()
        hit, _, _, _ = torso_tree.ray_cast(cz + rd * 1.2, -rd)
        if hit is not None and (p - cz).length < (hit - cz).length + 0.013:
            p = cz + rd * ((hit - cz).length + 0.013)
        sm.append(p)
    sm.append(raw_pts[-1])
    raw_pts = sm

ribbon_tube('SatchelStrap', raw_pts, raw_nors, 0.026, 0.0085, satchel, sub=1)

# =============================================================================
# 6. BAKE CLEAN QUADS, RIG V16, SHAPE KEYS, EXPORT GLB
# =============================================================================
B.ops.object.select_all(action='DESELECT')
actors = [o for o in C.objects if o.type == 'MESH']
for o in actors:
    for mod in o.modifiers:
        if mod.type == 'SUBSURF':
            mod.levels = min(1, mod.levels)
B.context.view_layer.update()
dg = B.context.evaluated_depsgraph_get()

parts = []
for o in actors:
    g = B.data.meshes.new_from_object(o.evaluated_get(dg))
    g.transform(Matrix.Scale(0.45, 4) @ o.matrix_world)
    obj = B.data.objects.new('Mesh_' + o.name, g)
    S.collection.objects.link(obj)
    parts.append((obj, o.name.split('.')[0]))

for o in list(C.objects):
    B.data.objects.remove(o, do_unlink=True)
B.data.collections.remove(C)
S.unit_settings.scale_length = 1.0

A = B.data.armatures.new('HanaRig')
rig = B.data.objects.new('Hana', A)
S.collection.objects.link(rig)
B.context.view_layer.objects.active = rig
B.ops.object.mode_set(mode='EDIT')

def bone(name, p, parent=None):
    j = A.edit_bones.new(name)
    j.head = V(p) * 0.45
    j.tail = j.head + V((0, 0, 0.062))
    if parent:
        j.parent = A.edit_bones[parent]

bone('hips', (0, 0, 1.48))
bone('spine', (0, 0, 1.76), 'hips')
bone('head', (0, 0, 2.48), 'spine')
for s, L in [(-1, 'L'), (1, 'R')]:
    bone('thigh' + L, (s * 0.19, 0, 1.48), 'hips')
    bone('shin' + L, (s * 0.22, -0.01, 0.80), 'thigh' + L)
    bone('foot' + L, (s * 0.235, 0, 0.18), 'shin' + L)
    bone('arm' + L, (s * 0.34, 0, 2.22), 'spine')
    bone('elbow' + L, (s * 0.60, 0, 1.83), 'arm' + L)
    bone('hand' + L, (s * 0.88, -0.03, 1.40), 'elbow' + L)
    bone('brow' + L, (s * 0.19, -0.40, 3.03), 'head')

B.ops.object.mode_set(mode='OBJECT')

def blend(z, lo, hi, a, b):
    t = max(0.0, min(1.0, (z - lo) / (hi - lo)))
    t = t * t * (3 - 2 * t)
    return [(a, 1 - t), (b, t)]

eyes = ('Eye', 'Iris rim', 'Amber', 'Amber low', 'Pupil', 'Gleam', 'Gleam2', 'Upper lid', 'Lower lid', 'LidCrease')
torso_parts = (
    'Blouse', 'BlousePlacket', 'PeterPanCollar', 'CollarBtn', 'PinaforeBib', 'BibTopSeam', 'PinaforeStrap', 'DressWaist',
    'CardiganBody', 'CardiHem', 'CardiPlacket', 'CardiPocket', 'CardiBtn', 'CardiBtnThread',
    'SatchelStrap', 'SatchelBody', 'SatchelFlap', 'SatchelTongue', 'SatchelBuckle', 'SatchelRing'
)
face_mesh = None
for o, name in parts:
    g = o.data
    # Gentle planar-safe decimation on dense fine-voxel hands (`0.35` keeps ~6k smooth quads per hand, zero sharp triangles!)
    if name == 'Palm' and len(g.polygons) > 3000:
        m = o.modifiers.new('LOD', 'DECIMATE')
        m.ratio = 0.32
        B.context.view_layer.objects.active = o
        B.ops.object.modifier_apply(modifier=m.name)
    L = 'R' if sum(v.co.x for v in g.vertices) > 0 else 'L'
    groups = {}
    for v in g.vertices:
        x, y, z = v.co / 0.45
        if name == 'Thigh':
            w = blend(z, 0.65, 0.96, 'shin' + L, 'thigh' + L) if z < 1.20 else blend(z, 1.28, 1.56, 'thigh' + L, 'hips')
        elif name == 'Sock':
            # Harmonized ankle blend matching upper Boot shaft (`0.28 -> 0.48`) -> ZERO sock-through-boot clipping on ankle pitch!
            w = blend(z, 0.28, 0.48, 'foot' + L, 'shin' + L) if z < 0.52 else [('shin' + L, 1.0)]
        elif name in ('PleatedSkirt', 'SkirtStitch'):
            if z > 1.56:
                w = blend(z, 1.56, 1.66, 'hips', 'spine')
            else:
                # Smoothly follow thighL (-X) & thighR (+X) in harmony with Thigh bone ramp (1.56 -> 1.24) -> ZERO leg-through-skirt clipping!
                lt = max(0.0, min(1.0, (1.56 - z) / 0.34))
                lt = lt * lt * (3.0 - 2.0 * lt)
                w_leg = 0.96 * lt
                u_r = max(0.0, min(1.0, (x + 0.14) / 0.28))
                u_r = u_r * u_r * (3.0 - 2.0 * u_r)
                w = [('hips', 1.0 - w_leg), ('thighL', w_leg * (1.0 - u_r)), ('thighR', w_leg * u_r)]
        elif name.startswith(('Boot', 'Lace')) or name == 'Welt':
            w = blend(z, 0.28, 0.48, 'foot' + L, 'shin' + L) if z > 0.28 else [('foot' + L, 1.0)]
        elif name in ('Sleeve', 'Cuff', 'ElbowPatch', 'Palm'):
            w = blend(z, 1.38, 1.52, 'hand' + L, 'elbow' + L) if z < 1.66 else blend(z, 1.76, 2.02, 'elbow' + L, 'arm' + L)
        elif name == 'Neck':
            w = blend(z, 2.34, 2.54, 'spine', 'head')
        elif name == 'Brow':
            w = [('brow' + L, 1.0)]
        elif name in torso_parts:
            w = blend(z, 1.52, 1.98, 'hips', 'spine')
        else:
            w = [('head', 1.0)]
        for key, weight in w:
            if weight > 1e-6:
                if key not in groups:
                    groups[key] = o.vertex_groups.new(name=key)
                groups[key].add([v.index], weight, 'REPLACE')
    o.select_set(True)
    if name in eyes:
        o.vertex_groups.new(name='Eyelids').add(list(range(len(g.vertices))), 1.0, 'REPLACE')
    if name == 'Hana | face':
        face_mesh = o

B.context.view_layer.objects.active = face_mesh
B.ops.object.join()
body = face_mesh
body.name = 'HanaBody'
body.parent = rig
mod = body.modifiers.new('Deform', 'ARMATURE')
mod.object = rig

if 'BlushCol' in body.data.color_attributes:
    blush_attr = body.data.color_attributes['BlushCol']
    body.data.color_attributes.active_color = blush_attr
    # Fill all non-FacePeach vertices with pure WHITE (1,1,1,1) so glTF COLOR_0 never multiplies hair/eyes/clothes to black!
    face_mat_idx = next((i for i, m in enumerate(body.data.materials) if m and m.name == 'FacePeach'), -1)
    face_v_set = set()
    for poly in body.data.polygons:
        if poly.material_index == face_mat_idx:
            face_v_set.update(poly.vertices)
    for idx in range(len(body.data.vertices)):
        if idx not in face_v_set:
            blush_attr.data[idx].color = (1.0, 1.0, 1.0, 1.0)

body.shape_key_add(name='Basis')
blink = body.shape_key_add(name='Blink')
smile = body.shape_key_add(name='Smile')
lid = body.vertex_groups['Eyelids'].index
for v in body.data.vertices:
    x, y, z = v.co / 0.45
    if any(a.group == lid for a in v.groups):
        blink.data[v.index].co.z = (2.852 + 0.014 * (1.0 - ((abs(x) - 0.172) / 0.110) ** 2) + (z - 2.852) * 0.036) * 0.45
        blink.data[v.index].co.y += 0.003
    if y < -0.24 and 2.50 < z < 2.74:
        smile.data[v.index].co.z += 0.013 * exp(-((z - 2.625) / 0.038) ** 2 - ((abs(x) - 0.114) / 0.052) ** 2)
blink.value = 0.0
smile.value = 0.0
body.active_shape_key_index = 0
body.data.update()

print(f"Final V7 HanaBody vertices: {len(body.data.vertices)}, polygons: {len(body.data.polygons)}")

BLEND_OUT.parent.mkdir(parents=True, exist_ok=True)
GLB_OUT.parent.mkdir(parents=True, exist_ok=True)
B.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT))

B.ops.object.select_all(action='SELECT')
B.ops.export_scene.gltf(
    filepath=str(GLB_OUT),
    export_format='GLB',
    export_yup=True,
    export_apply=False,
    export_skins=True,
    export_morph=True,
)

# =============================================================================
# 7. STUDIO TURNAROUND + CLOSEUP HEAD/HAIR + DEDICATED HAND/FINGER MACRO CHECK
# =============================================================================
S.render.engine = 'CYCLES'
S.cycles.samples = 24
S.cycles.use_denoising = True
S.cycles.max_bounces = 4
S.render.resolution_x = 1440
S.render.resolution_y = 920
S.world = B.data.worlds.new('StudioWhite')
S.world.use_nodes = True
S.world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.93, 0.93, 0.94, 1.0)
S.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.92
S.view_settings.view_transform = 'AgX'
S.view_settings.look = 'AgX - Medium High Contrast'

for dx, rz in [(0.0, 0.0), (1.14, -pi / 2), (2.28, pi)]:
    if dx == 0.0:
        rig.location = (-1.14, 0, 0)
        continue
    dup = body.copy()
    dup.data = body.data
    dup.parent = None
    dup.modifiers.clear()
    dup.location = (-1.14 + dx, 0, 0)
    dup.rotation_euler = (0, 0, rz)
    S.collection.objects.link(dup)

B.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0))
floor = B.context.object
floor.data.materials.append(mat('StudioFloor', 'f3f3f5', 0.88))

def aim(o, p):
    o.rotation_euler = (V(p) - o.location).to_track_quat('-Z', 'Y').to_euler()

def area_light(pos, power, size, col):
    B.ops.object.light_add(type='AREA', location=pos)
    o = B.context.object
    o.data.energy = power
    o.data.shape = 'DISK'
    o.data.size = size
    o.data.color = col
    aim(o, (0, 0, 0.82))

area_light((-2.4, -3.5, 3.8), 310, 4.2, (1.0, 0.96, 0.90))
area_light((2.6, -2.5, 2.8), 150, 4.0, (0.94, 0.97, 1.0))
area_light((0.0, 3.2, 3.2), 200, 4.0, (1.0, 0.95, 0.88))

B.ops.object.camera_add()
cam = B.context.object
S.camera = cam
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 3.45
cam.location = (0, -4.5, 0.80)
aim(cam, (0, 0, 0.78))

S.render.filepath = str(PREVIEW_OUT)
B.ops.render.render(write_still=True)

# Head & Hair 3-view macro check (Front, Side, Back)
S.render.resolution_x = 1500
S.render.resolution_y = 560
cam.data.ortho_scale = 2.85
cam.location = (0, -4.5, 1.28)
aim(cam, (0, 0, 1.28))
S.render.filepath = str(CLOSEUP_OUT)
B.ops.render.render(write_still=True)

# Hand & Fingers macro check (focusing directly on Side-view hand & Front-view hand!)
S.render.resolution_x = 900
S.render.resolution_y = 450
cam.data.ortho_scale = 1.05
cam.location = (-0.34, -4.5, 0.58)
aim(cam, (-0.34, 0, 0.58))
S.render.filepath = str(HAND_OUT)
B.ops.render.render(write_still=True)
print(f"Exported V7 {GLB_OUT}, {PREVIEW_OUT}, {CLOSEUP_OUT}, and {HAND_OUT}")
