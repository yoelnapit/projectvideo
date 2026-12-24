import bpy as B
import math
import random
from math import sin, cos, pi, exp, sqrt, atan2
from mathutils import Vector as V, Matrix
from mathutils.bvhtree import BVHTree
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
BLEND_OUT = ROOT / 'characters' / 'humans' / 'blender' / 'Sora.blend'
GLB_OUT = ROOT / 'characters' / 'humans' / 'models' / 'Sora.glb'
PREVIEW_OUT = ROOT / 'characters' / 'humans' / 'blender' / 'Sora-preview.png'
CLOSEUP_OUT = ROOT / 'characters' / 'humans' / 'blender' / 'Sora-closeup.png'

B.ops.wm.read_factory_settings(use_empty=True)
S = B.context.scene
C = B.data.collections.new('SORA | Ghibli Boy V1')
S.collection.children.link(C)
random.seed(77)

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
        p.inputs['Specular IOR Level'].default_value = 0.24 if rough > 0.62 else 0.42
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

def hair_shader_mat(name, h, rough=0.44):
    """glTF-safe combed Ghibli hair shader (direct Base Color + fine vertical strand normal bump)."""
    a = mat(name, h, rough, 0.0, sheen=0.28)
    t = a.node_tree
    p = t.nodes.get('Principled BSDF')
    if 'Specular IOR Level' in p.inputs:
        p.inputs['Specular IOR Level'].default_value = 0.34
    tc = t.nodes.new('ShaderNodeTexCoord')
    mp = t.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (18.0, 18.0, 2.2)
    w = t.nodes.new('ShaderNodeTexNoise')
    w.inputs['Scale'].default_value = 6.5
    w.inputs['Detail'].default_value = 4.0
    b = t.nodes.new('ShaderNodeBump')
    b.inputs['Strength'].default_value = 0.14
    b.inputs['Distance'].default_value = 0.0018
    t.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    t.links.new(mp.outputs['Vector'], w.inputs['Vector'])
    t.links.new(w.outputs['Fac'], b.inputs['Height'])
    t.links.new(b.outputs[0], p.inputs['Normal'])
    return a

def knit_shader_mat(name, h, rough=0.90, wales=68.0, courses=110.0, strength=0.55):
    """glTF-safe knit/canvas texture shader (direct Base Color + wave normal bump)."""
    a = mat(name, h, rough, 0.0, sheen=0.38)
    t = a.node_tree
    p = t.nodes.get('Principled BSDF')
    if 'Specular IOR Level' in p.inputs:
        p.inputs['Specular IOR Level'].default_value = 0.14
    tc = t.nodes.new('ShaderNodeTexCoord')
    w1 = t.nodes.new('ShaderNodeTexWave')
    w1.wave_type = 'BANDS'
    w1.bands_direction = 'X'
    w1.inputs['Scale'].default_value = wales
    w1.inputs['Distortion'].default_value = 1.5
    w2 = t.nodes.new('ShaderNodeTexWave')
    w2.wave_type = 'BANDS'
    w2.bands_direction = 'Z'
    w2.inputs['Scale'].default_value = courses
    w2.inputs['Distortion'].default_value = 1.1
    mix = t.nodes.new('ShaderNodeMix')
    mix.data_type = 'FLOAT'
    mix.inputs['Factor'].default_value = 0.40
    b = t.nodes.new('ShaderNodeBump')
    b.inputs['Strength'].default_value = strength
    b.inputs['Distance'].default_value = 0.0038
    t.links.new(tc.outputs['Object'], w1.inputs['Vector'])
    t.links.new(tc.outputs['Object'], w2.inputs['Vector'])
    t.links.new(w1.outputs['Fac'], mix.inputs['A'])
    t.links.new(w2.outputs['Fac'], mix.inputs['B'])
    t.links.new(mix.outputs['Result'], b.inputs['Height'])
    t.links.new(b.outputs[0], p.inputs['Normal'])
    return a

# =============================================================================
# WARM GHIBLI BOY PALETTE (HARMONIZES WITH HANA)
# =============================================================================
skin = mat('SoftPeach', 'efb48f', 0.50)
p_skin = skin.node_tree.nodes['Principled BSDF']
p_skin.inputs['Subsurface Weight'].default_value = 0.22
if 'Subsurface Scale' in p_skin.inputs:
    p_skin.inputs['Subsurface Scale'].default_value = 0.012

face_skin = mat('FacePeach', 'efb48f', 0.50)
ft = face_skin.node_tree
fp = ft.nodes['Principled BSDF']
fp.inputs['Subsurface Weight'].default_value = 0.22
if 'Subsurface Scale' in fp.inputs:
    fp.inputs['Subsurface Scale'].default_value = 0.012
attr_node = ft.nodes.new('ShaderNodeAttribute')
attr_node.attribute_name = 'BlushCol'
attr_node.attribute_type = 'GEOMETRY'
ft.links.new(attr_node.outputs['Color'], fp.inputs['Base Color'])

ear_inner_m = mat('EarConcha', 'd89775', 0.56)
lip_m = mat('WarmLip', 'd68975', 0.46)
mouth_line_m = mat('MouthLine', '723e30', 0.48)
dark = mat('WarmEspresso', '261812', 0.36)
brow_m = mat('WarmBrow', '382419', 0.50)
crease_m = mat('LidCrease', '88543e', 0.56)

hair = hair_shader_mat('WalnutHair', '3c281c', 0.44)

shirt = mat('OxfordCream', 'f3ede0', 0.84, 0.0, 0.26, 150, 0.06)
shirt_seam = mat('OxfordSeam', 'd6ccb8', 0.84)
vest = knit_shader_mat('SlateVest', '3d4f63', 0.90, 74.0, 118.0, 0.55)
jacket = mat('SageJacket', '5c7054', 0.88, 0.0, 0.34, 180, 0.14)
jacket_trim = mat('SageTrim', '495c43', 0.90, 0.0, 0.30, 180, 0.14)
btn_m = mat('WoodButton', '54321c', 0.46)

pants = mat('ChinoBrown', '755942', 0.90, 0.0, 0.28, 175, 0.12)
pants_cuff = mat('ChinoCuff', '614834', 0.90, 0.0, 0.28)

satchel = mat('SatchelLeather', '6c3c22', 0.44, 0.0, 0.0, 100, 0.12)
satchel_dark = mat('SatchelEdge', '4d2815', 0.48)
brass = mat('BuckleBrass', 'd19a44', 0.26, 0.80)

sock_m = knit_shader_mat('OatSock', 'c8bca2', 0.92, 78.0, 118.0, 0.50)
boot = mat('BootLeather', '68381e', 0.44, 0.0, 0.0, 105, 0.14)
boot_dark = mat('BootTrim', '472312', 0.48)
sole = mat('BootSole', '301c13', 0.76)
lace = mat('BootLace', '442412', 0.66)

white = mat('Ivory', 'fff9f4', 0.20)
iris = mat('WarmAmberIris', '3e2c1a', 0.16)
iris_low = mat('AmberRing', '74542b', 0.16)
black = mat('Pupil', '151110', 0.12)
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
            ca, sa = cos(a), sin(a)
            sx = math.copysign(abs(sa) ** (2.0 / exp_n), sa)
            cy = math.copysign(abs(ca) ** (2.0 / exp_n), ca)
            P.append(V((x + w * sx, y - d * cy, z)))
    return mesh(name, P, links(n, len(rows)), M, sub)

def ball(name, p, r, M, rot=(0, 0, 0), n=20, sub=0):
    rx, ry, rz = r if isinstance(r, tuple) else (r, r, r)
    P = [V((rx * sin(v) * sin(u), -ry * sin(v) * cos(u), rz * cos(v)))
         for j in range(1, n) for v in [pi * j / n]
         for i in range(n) for u in [2 * pi * i / n]]
    P += [V((0, 0, rz)), V((0, 0, -rz))]
    top, bot = len(P) - 2, len(P) - 1
    F = [(top, (i + 1) % n, i) for i in range(n)]
    F += [(bot, (n - 2) * n + i, (n - 2) * n + (i + 1) % n) for i in range(n)]
    F += [((j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n, j * n + i)
          for j in range(n - 2) for i in range(n)]
    o = mesh(name, P, F, M, sub)
    o.location = p
    o.rotation_euler = rot
    return o

def tube(name, pts, rads, M, n=12, sub=1):
    pts = [V(p) for p in pts]
    rads = [rads] * len(pts) if isinstance(rads, (int, float)) else list(rads)
    P, u = [], V((1, 0, 0))
    for i, (p, r) in enumerate(zip(pts, rads)):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        u = (u - t * u.dot(t))
        u = u.normalized() if u.length > 1e-4 else V((0, 1, 0))
        v = t.cross(u)
        for j in range(n):
            a = 2 * pi * j / n
            P.append(p + (u * cos(a) + v * sin(a)) * r)
    return mesh(name, P, links(n, len(pts)), M, sub)

def round_capsule_tube(name, pts, rads, M, n=14, sub=0):
    pts = [V(p) for p in pts]
    rads = list(rads)
    tang0 = (pts[1] - pts[0]).normalized()
    tangN = (pts[-1] - pts[-2]).normalized()
    ext_pts = [pts[0] - tang0 * (rads[0] * 0.45)] + pts + [
        pts[-1] + tangN * (rads[-1] * 0.46),
        pts[-1] + tangN * (rads[-1] * 0.82),
        pts[-1] + tangN * (rads[-1] * 0.98),
    ]
    ext_rads = [rads[0] * 0.85] + rads + [rads[-1] * 0.88, rads[-1] * 0.56, rads[-1] * 0.16]
    return tube(name, ext_pts, ext_rads, M, n=n, sub=sub)

def ribbon_tube(name, pts, nors, half_w, half_t, M, sub=1):
    pts = [V(p) for p in pts]
    nors = [V(nv).normalized() for nv in nors]
    n_ring = 10
    P = []
    cnt = len(pts)
    prev_side = None
    for i in range(cnt):
        tang = (pts[min(i + 1, cnt - 1)] - pts[max(i - 1, 0)]).normalized()
        out = nors[i]
        side = tang.cross(out)
        if side.length < 1e-4:
            side = prev_side if prev_side else V((1, 0, 0))
        else:
            side.normalize()
        if prev_side and side.dot(prev_side) < 0:
            side = -side
        prev_side = side
        out = side.cross(tang).normalized()
        for j in range(n_ring):
            a = 2 * pi * j / n_ring
            ca, sa = cos(a), sin(a)
            sx = math.copysign(abs(ca) ** 0.55, ca) * half_w
            sy = math.copysign(abs(sa) ** 0.72, sa) * half_t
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
# 1. GHIBLI BOY HEAD, FRIENDLY EYES, BUTTON NOSE, & ROUNDED C-EARS
# =============================================================================
def headwarp(p, a):
    x, y, z = p
    u = abs(x)
    f = max(0.0, cos(a))
    p.y -= f * (
        0.068 * bell((u - 0.220) / 0.155) * bell((z - 2.680) / 0.125)
        - 0.032 * bell((u - 0.175) / 0.130) * bell((z - 2.852) / 0.106)
        + 0.022 * bell((z - 3.050) / 0.065)
        + 0.058 * bell(x / 0.064) * bell((z - 2.752) / 0.045)
        + 0.016 * bell(x / 0.050) * bell((z - 2.812) / 0.072)
        + 0.016 * bell((u - 0.040) / 0.028) * bell((z - 2.736) / 0.025)
        + 0.034 * bell(x / 0.112) * bell((z - 2.548) / 0.048)
    )
    h = z - (2.630 + 0.030 * (x / 0.118) ** 2)
    if y < 0 and u < 0.155:
        cupid = 1.0 - 0.20 * exp(-(x / 0.024) ** 2)
        p.y -= bell((x / 0.100) ** 2) * (
            0.014 * cupid * bell((h - 0.012) / 0.010)
            + 0.017 * bell((h + 0.015) / 0.013)
            - 0.010 * bell(h / 0.0050)
        )
        p.y += 0.012 * bell((u - 0.116) / 0.024) * bell((z - 2.655) / 0.024)

head_rows = [
    (2.470, 0.048, 0.058, -0.122),
    (2.502, 0.148, 0.176, -0.105),
    (2.575, 0.270, 0.290, -0.068),
    (2.675, 0.386, 0.384, -0.022),
    (2.795, 0.422, 0.424, 0.004),
    (2.935, 0.428, 0.442, 0.018),
    (3.095, 0.415, 0.435, 0.024),
    (3.235, 0.368, 0.392, 0.026),
    (3.355, 0.242, 0.258, 0.020),
    (3.410, 0.045, 0.050, 0.0),
]
face = loft('Sora | face', dense(head_rows, 9), face_skin, headwarp, 112, 1)

col_attr = face.data.color_attributes.new(name='BlushCol', type='FLOAT_COLOR', domain='POINT')
base_c = srgb('efb48f')
blush_c = srgb('e38070')
for i, v in enumerate(face.data.vertices):
    x, y, z = v.co
    w = 0.0
    if y < -0.10:
        w = 0.36 * bell((abs(x) - 0.224) / 0.106) * bell((z - 2.714) / 0.074)
        w += 0.18 * bell(x / 0.056) * bell((z - 2.752) / 0.040)
    w = min(0.42, w)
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

loft('Neck', [(2.24, 0.156, 0.148), (2.38, 0.130, 0.126), (2.52, 0.130, 0.126), (2.64, 0.168, 0.148)], skin, n=32, sub=1)

# Rounded C-helix ears + calm expressive Ghibli boy eyes & slightly thicker brows
for s in [-1, 1]:
    ear_c = V((s * 0.425, 0.012, 2.785))
    ball('EarShell', ear_c + V((s * 0.020, 0.004, 0.0)), (0.032, 0.064, 0.098), skin, rot=(0.06, -s * 0.10, -s * 0.44), n=22)
    ball('EarConcha', ear_c + V((s * 0.026, -0.004, -0.004)), (0.018, 0.038, 0.058), ear_inner_m, rot=(0.06, -s * 0.10, -s * 0.44), n=18)
    helix_pts, helix_r = [], []
    for k in range(21):
        u_e = k / 20
        ang = 2.30 - 3.92 * u_e
        cup_out = max(0.0, 0.36 + 0.64 * cos(ang - 0.15))
        helix_pts.append((s * (0.424 + 0.048 * cup_out), 0.010 + 0.064 * cos(ang), 2.788 + 0.094 * sin(ang)))
        helix_r.append(0.013 + 0.007 * sin(pi * u_e))
    tube('Ear | helix', helix_pts, helix_r, skin, 10, 1)
    ball('EarTragus', ear_c + V((s * 0.018, -0.044, -0.014)), (0.016, 0.018, 0.022), skin, n=12)
    ball('Lobe', ear_c + V((s * 0.018, -0.006, -0.084)), (0.028, 0.034, 0.034), skin, n=16)

    ex_c, ez_c = 0.172, 2.848
    ew, eh_up, eh_dn = 0.098, 0.066, 0.060

    def eyeY(x, z):
        a = (abs(x) - ex_c) / ew
        b = (z - ez_c - 0.004 * a) / (eh_up if z > ez_c + 0.004 * a else eh_dn)
        return surface(x, z) - 0.0014 - 0.022 * max(0.0, 1.0 - a*a - b*b)

    def globe(t, r):
        a = cos(2 * pi * t) * r
        b = sin(2 * pi * t) * r
        x = s * ex_c + ew * a
        z = ez_c + 0.004 * s * a + b * (eh_up if b > 0 else eh_dn)
        return x, eyeY(x, z), z

    patch('Eye', lambda t, r: globe(1 - t, r), white, 48, 8)

    def clamped_disc(name, cx, cz, w, h, dep, m):
        def point(t, r):
            a = cx + w * r * cos(2 * pi * t)
            b = cz - h * r * sin(2 * pi * t)
            ua = max(-0.98, min(0.98, (a - s * ex_c) / ew))
            lim_up = ez_c + 0.004 * s * ua + eh_up * sqrt(max(0.0, 1.0 - ua * ua))
            lim_dn = ez_c + 0.004 * s * ua - eh_dn * sqrt(max(0.0, 1.0 - ua * ua))
            b = max(lim_dn + 0.002, min(lim_up - 0.002, b))
            return a, eyeY(a, b) - dep, b
        patch(name, point, m, 40, 8)

    ix = s * 0.168
    clamped_disc('Iris rim', ix, ez_c + 0.006, 0.072, 0.074, 0.0010, dark)
    clamped_disc('Amber', ix, ez_c + 0.006, 0.066, 0.068, 0.0018, iris)
    clamped_disc('Amber low', ix, ez_c - 0.016, 0.048, 0.028, 0.0022, iris_low)
    clamped_disc('Pupil', ix, ez_c + 0.007, 0.038, 0.041, 0.0028, black)
    clamped_disc('Gleam', ix - 0.020, ez_c + 0.024, 0.014, 0.014, 0.0040, spark)
    clamped_disc('Gleam2', ix + 0.018, ez_c - 0.015, 0.0055, 0.0055, 0.0040, spark)

    lash_pts = [globe(i / 48, 1.02) for i in range(25)]
    lash_r = [0.003 + 0.012 * (sin(pi * i / 24) ** 0.85) for i in range(25)]
    tube('Upper lid', lash_pts, lash_r, dark, 8, 1)
    tube('Lower lid', [globe(0.5 + i / 48, 1.0) for i in range(25)], [0.002 + 0.0038 * sin(pi * i / 24) for i in range(25)], skin, 8, 1)

    crease_pts = []
    for i in range(19):
        u = i / 18
        cx = s * (ex_c - 0.078 + 0.162 * u)
        cz = ez_c + 0.066 + 0.026 * sin(pi * u) - 0.008 * u
        crease_pts.append((cx, surface(cx, cz) - 0.0025, cz))
    tube('LidCrease', crease_pts, [0.0015 + 0.0028 * sin(pi * i / 18) for i in range(19)], crease_m, 6, 1)

    brow_pts = []
    for bx, bz in [(0.078, 2.996), (0.130, 3.020), (0.188, 3.024), (0.246, 3.012), (0.292, 2.988)]:
        brow_pts.append((s * bx, surface(s * bx, bz) - 0.007, bz))
    tube('Brow', brow_pts, [0.012, 0.025, 0.026, 0.020, 0.005], brow_m, 8, 1)

def mouth_crease(t, r):
    u = 2 * t - 1
    x = 0.116 * u
    z = 2.630 + 0.030 * u * u + (r - 0.5) * 0.007 * (1 - u*u) ** 0.5
    return x, surface(x, z) - 0.0016, z
patch('Smile crease', mouth_crease, mouth_line_m, 48, 4)

def lip_patch(t, r):
    u = 2 * t - 1
    x = 0.094 * u
    cupid = 1.0 - 0.22 * exp(-(u / 0.18) ** 2)
    z_center = 2.630 + 0.030 * (x / 0.116) ** 2
    z = z_center + (r - 0.52) * 0.024 * cupid * (1 - u*u) ** 0.65
    return x, surface(x, z) - 0.0005, z
patch('Lip tint', lip_patch, lip_m, 44, 6)

# =============================================================================
# 2. TOUSLED WINDSWEPT GHIBLI BOY HAIR (SEAMLESS CROWN-TO-TIP LOCKS!)
# =============================================================================
H_CENTER = V((0.0, 0.045, 2.96))

N_IA, N_IT = 96, 30
P_in = []
for i in range(N_IT):
    t = i / (N_IT - 1)
    for j in range(N_IA):
        a = 2 * pi * j / N_IA
        sx, cy = sin(a), -cos(a)
        back_m = 1.0 / (1.0 + exp(-(cy - 0.10) / 0.065))
        low_front = 3.26 - 0.28 * (abs(sx) ** 1.6)
        low = 2.62 * back_m + low_front * (1.0 - back_m)
        z = low + (3.495 - low) * (t ** 0.85)
        if z >= 2.97:
            u_up = min(1.0, (z - 2.97) / 0.528)
            br = sqrt(max(0.0004, 1.0 - u_up * u_up))
        else:
            u_dn = min(1.0, (2.97 - z) / 0.38)
            br = 1.0 - 0.44 * (u_dn ** 1.40)
        P_in.append((0.488 * sx * br, 0.050 + 0.482 * cy * br + 0.044 * (t ** 2), z))

F_in = [(i*N_IA+j, i*N_IA+(j+1)%N_IA, (i+1)*N_IA+(j+1)%N_IA, (i+1)*N_IA+j) for i in range(N_IT - 1) for j in range(N_IA)]
F_in.append(tuple(range(N_IA * (N_IT - 1), N_IA * N_IT)))
inner_dome = mesh('Hair | base dome', P_in, F_in, hair, sub=1)
ib_mod = inner_dome.modifiers.new('BaseThick', 'SOLIDIFY')
ib_mod.thickness = 0.036
ib_mod.offset = -1.0

B.context.view_layer.update()
base_tree = BVHTree.FromObject(inner_dome, B.context.evaluated_depsgraph_get())

def dome_pt(ang_deg, z, extra_r=0.005):
    ang = math.radians(ang_deg)
    u_up = min(0.9992, max(-0.85, (z - 2.97) / 0.526))
    r_horiz = sqrt(max(0.0008, 1.0 - u_up * u_up)) if u_up > 0 else 1.0
    d = V((r_horiz * sin(ang), r_horiz * cos(ang), u_up)).normalized()
    hit, _, _, _ = base_tree.ray_cast(H_CENTER + d * 1.2, -d)
    if hit is not None:
        return hit + d * extra_r
    return H_CENTER + d * (0.488 + extra_r)

# Short, breezy layered back & behind-ear locks (converging cleanly into crown whorl, curving neatly into nape!)
boy_back_specs = [
    (-76, 2.66, 0.500, 0.460, 0.440, -6.0, 0.095),
    (-56, 2.61, 0.514, 0.445, 0.422, -4.0, 0.125),
    (-34, 2.57, 0.518, 0.432, 0.402,  3.0, 0.135),
    (-12, 2.55, 0.520, 0.426, 0.392, -2.5, 0.140),
    ( 12, 2.56, 0.520, 0.426, 0.395,  3.0, 0.140),
    ( 35, 2.58, 0.518, 0.434, 0.406, -3.0, 0.135),
    ( 57, 2.62, 0.514, 0.448, 0.426,  4.5, 0.125),
    ( 76, 2.67, 0.500, 0.462, 0.442,  6.0, 0.095),
]
for idx, (adeg, z_tip, r_mid, r_nape, r_tip, sway, wm) in enumerate(boy_back_specs):
    a0 = math.radians(adeg)
    a_tip = math.radians(adeg + sway)
    pts_b = [
        dome_pt(adeg, 3.492, -0.005),
        dome_pt(adeg, 3.36,  -0.001),
        V((r_mid * sin(a0), 0.052 + r_mid * cos(a0), 3.00)),
        V((r_nape * sin(a0 * 0.96 + a_tip * 0.04), 0.050 + r_nape * cos(a0 * 0.96 + a_tip * 0.04), 2.75)),
        V((r_tip * sin(a_tip), 0.048 + r_tip * cos(a_tip), z_tip)),
    ]
    anime_lock(f'BoyBack_{idx}', pts_b,
               [0.020, wm * 0.68, wm, wm * 0.72, 0.016],
               [0.004, 0.012, 0.028, 0.026, 0.008],
               hair, H_CENTER, ridge=0.18)

# Playful windswept Ghibli boy tousled outer tufts (starting flush from crown whorl -> breezy soft flicks!)
tousle_specs = [
    (-72, 2.86, 0.542, -7.0),
    (-45, 2.78, 0.548, -5.0),
    ( 48, 2.79, 0.546,  5.5),
    ( 74, 2.88, 0.540,  7.0),
]
for idx, (adeg, z_tip, r_fl, sway) in enumerate(tousle_specs):
    a0 = math.radians(adeg)
    a_tip = math.radians(adeg + sway)
    pts_t = [
        dome_pt(adeg, 3.492, -0.004),
        dome_pt(adeg, 3.36,   0.002),
        V((0.515 * sin(a0), 0.054 + 0.515 * cos(a0), 3.04)),
        V((r_fl * sin(a_tip), 0.054 + r_fl * cos(a_tip), z_tip)),
    ]
    anime_lock(f'BoyTousle_{idx}', pts_t,
               [0.018, 0.056, 0.082, 0.010],
               [0.004, 0.012, 0.022, 0.006],
               hair, H_CENTER, ridge=0.16)

# Seamless Continuous Crown-to-Forehead Side-Swept Ghibli Boy Bangs (ZERO horizontal step, ZERO side cleft!)
def bang_surf_pt(ang_deg, z, off=0.016):
    ar = math.radians(ang_deg)
    d_r = V((sin(ar), -cos(ar), 0.0)).normalized()
    z_q = min(3.30, max(2.70, z))
    hit = facemap.ray_cast(V((0.0, 0.015, z_q)) + d_r * 1.2, -d_r)[0]
    if hit is not None:
        return V((hit.x + d_r.x * off, hit.y + d_r.y * off, z))
    return V((0.42 * sin(ar), -0.42 * cos(ar) - off, z))

def boy_root_pt(ang_deg):
    ar = math.radians(ang_deg)
    # All front bangs radiate smoothly from a natural off-center crown part around (-0.08, -0.04, 3.475)!
    u_up = min(0.98, max(0.20, (3.44 - 0.14 * (sin(ar) ** 2) - 2.97) / 0.526))
    r_h = sqrt(max(0.01, 1.0 - u_up * u_up))
    d = V((r_h * sin(ar), -r_h * cos(ar), u_up)).normalized()
    hit, _, _, _ = base_tree.ray_cast(H_CENTER + d * 1.2, -d)
    if hit is not None:
        return hit - d * 0.002
    return H_CENTER + d * 0.48

boy_bang_specs = [
    # Left temple sideburn taper (-X, right in front of ear)
    (-68, -70, -72, -73, 2.79, 0.064, 0.016, 0.014),
    (-54, -58, -62, -64, 2.89, 0.076, 0.018, 0.017),
    (-40, -44, -48, -52, 2.96, 0.084, 0.019, 0.019),
    # Short breezy side-swept bangs sweeping gracefully to viewer's right (+X) from off-center part (-24 deg)
    (-26, -30, -34, -38, 3.00, 0.078, 0.019, 0.020),
    (-16, -12,  -6,  -2, 2.99, 0.086, 0.020, 0.022),
    ( -4,   2,   9,  14, 2.96, 0.092, 0.021, 0.023),
    (  8,  14,  21,  26, 2.97, 0.090, 0.020, 0.022),
    ( 20,  26,  33,  38, 2.99, 0.086, 0.019, 0.020),
    ( 34,  40,  46,  50, 2.95, 0.082, 0.018, 0.018),
    # Right temple sideburn taper (+X, right in front of ear)
    ( 48,  54,  59,  63, 2.88, 0.076, 0.017, 0.016),
    ( 60,  65,  69,  73, 2.79, 0.066, 0.016, 0.014),
]
for idx, (a0, a1, a2, a3, zt, wm, dm, om) in enumerate(boy_bang_specs):
    z_m0 = 3.31 - 0.14 * (sin(math.radians(a1)) ** 2)
    z_m1 = zt + (z_m0 - zt) * 0.62
    z_m2 = zt + (z_m0 - zt) * 0.28
    pts_f = [
        boy_root_pt(a0),
        bang_surf_pt(a1, z_m0, om * 0.85),
        bang_surf_pt((a1 + a2) * 0.5, z_m1, om),
        bang_surf_pt(a2, z_m2, om * 0.80),
        bang_surf_pt(a3, zt, 0.008),
    ]
    anime_lock(f'FrontBang_{idx}', pts_f,
               [wm * 0.58, wm * 0.96, wm, wm * 0.72, 0.010],
               [dm * 0.55, dm * 0.92, dm, dm * 0.76, 0.006],
               hair, H_CENTER, ridge=0.16)

# =============================================================================
# 3. OXFORD SHIRT, SLATE KNIT VEST, & OPEN SAGE-OLIVE GHIBLI FIELD JACKET
# =============================================================================
loft('Shirt', [
    (1.62, 0.280, 0.200, 0.0),
    (2.15, 0.275, 0.198, 0.0),
    (2.30, 0.228, 0.172, -0.01),
    (2.41, 0.154, 0.146, -0.015),
], shirt, n=36, sub=1)
tube('ShirtPlacket', [(0.0, -0.200, 2.18), (0.0, -0.194, 2.34)], 0.005, shirt_seam, 6, 0)

# Single continuous closed wrap-around Oxford boy collar sitting cleanly OVER jacket neckline (ZERO split, ZERO jacket poke-through!)
def bcollar_full(t, r):
    a = -pi + 2.0 * pi * t
    front_notch = 1.0 - 0.56 * exp(-(a / 0.24) ** 2)
    back_taper = 0.52 + 0.48 * (0.5 + 0.5 * cos(a))
    w = 0.148 * front_notch * back_taper
    rx = 0.148 + w * r
    ry = 0.144 + w * r
    z = 2.430 - 0.070 * r * max(0.25, cos(a * 0.65)) - 0.012 * r
    return (rx * sin(a), -ry * cos(a) - 0.012, z)
pc = patch('ShirtCollar', bcollar_full, shirt, 64, 6, sub=1)
pc_m = pc.modifiers.new('CollarThick', 'SOLIDIFY')
pc_m.thickness = 0.013
pc_m.offset = 0.55
ball('CollarBtn', (0.0, -0.194, 2.340), (0.012, 0.007, 0.012), shirt_seam, n=12)

# Slate-Navy Knit Vest under the open field jacket (V-neck opening showing cream oxford shirt!)
def vest_fn(a, t):
    ang = a * 2 * pi
    z_top = 2.26 - 0.16 * max(0.0, cos(ang)) ** 2.2  # crisp V-neck in front
    z = 1.50 + (z_top - 1.50) * t
    rx = 0.312 - 0.025 * (t ** 2)
    ry = 0.220 - 0.018 * (t ** 2)
    return (rx * sin(ang), -ry * cos(ang), z)
v_obj = mesh('KnitVest', [vest_fn(i / 64, j / 16) for j in range(17) for i in range(64)], links(64, 17)[:-2], vest, 1)
v_mod = v_obj.modifiers.new('VestThick', 'SOLIDIFY')
v_mod.thickness = 0.020
v_mod.offset = 0.5

# Open Sage-Olive Field Jacket (broader boy shoulders, crisp front hem, wooden buttons, flap pockets)
def jacket_base(a, t):
    ang = 0.42 + (2 * pi - 0.84) * a
    z = 1.40 + 0.96 * t - 0.050 * (t ** 2) * (sin(ang) ** 2)
    slope = 1.0 - 0.52 * (max(0.0, (t - 0.72) / 0.28) ** 1.8)
    rx = (0.418 - 0.014 * sin(pi * t)) * slope
    ry = (0.302 - 0.012 * sin(pi * t)) * (1.0 - 0.38 * (max(0.0, (t - 0.72) / 0.28) ** 1.8))
    return (rx * sin(ang), -ry * cos(ang), z)

N_CA, N_CT = 96, 26
j_obj = mesh('JacketBody', [jacket_base(i / N_CA, j / N_CT) for j in range(N_CT + 1) for i in range(N_CA + 1)],
             [(j*(N_CA+1)+i, j*(N_CA+1)+i+1, (j+1)*(N_CA+1)+i+1, (j+1)*(N_CA+1)+i) for j in range(N_CT) for i in range(N_CA)], jacket, 1)
j_mod = j_obj.modifiers.new('JacketThick', 'SOLIDIFY')
j_mod.thickness = 0.036
j_mod.offset = 0.5

# Jacket front placket trims & wooden buttons
for s_i, ang_e in [(-1, 2 * pi - 0.42), (1, 0.42)]:
    pts_pl = []
    nors_pl = []
    for k in range(20):
        t = k / 19
        p = V(jacket_base(1.0 if s_i < 0 else 0.0, t))
        pts_pl.append(p)
        nors_pl.append(V((sin(ang_e), -cos(ang_e), 0)).normalized())
    ribbon_tube('JacketPlacket', pts_pl, nors_pl, 0.026, 0.020, jacket_trim, sub=1)

for bz in [1.54, 1.76, 1.98, 2.18]:
    t_b = (bz - 1.40) / 0.96
    bp = V(jacket_base(0.0, t_b))
    ball('JacketBtn', bp + V((-0.012, -0.022, 0.0)), (0.020, 0.010, 0.020), btn_m, n=14)

# Jacket front flap pockets
B.context.view_layer.update()
j_tree = BVHTree.FromObject(j_obj, B.context.evaluated_depsgraph_get())
for s in [-1, 1]:
    def pkt_fn(u, v):
        ang = s * (0.66 + u * 0.42)
        z = 1.48 + v * 0.25
        rd = V((sin(ang), -cos(ang), 0)).normalized()
        hit, _, _, _ = j_tree.ray_cast(V((0, 0, z)) + rd * 1.2, -rd)
        bp = hit if hit else V((0.40 * sin(ang), -0.30 * cos(ang), z))
        return bp + rd * 0.014
    pk = patch('JacketPocket', pkt_fn, jacket_trim, 16, 10, sub=1)
    pkm = pk.modifiers.new('PktThick', 'SOLIDIFY')
    pkm.thickness = 0.016
    pkm.offset = 0.5

# Flat-front tailored Chino Waistband & Pelvis (tapers cleanly behind leg rise -> ZERO crotch bulge!)
squircle_loft('PantsHips', [
    (1.32, 0.240, 0.152, 0.012, 0.0),
    (1.42, 0.308, 0.192, 0.006, 0.0),
    (1.54, 0.312, 0.198, 0.002, 0.0),
    (1.65, 0.296, 0.192, 0.000, 0.0),
], pants, exp_n=3.0, n=44, sub=1)

# =============================================================================
# 4. SLEEVES, ANATOMICAL 5-FINGER HANDS, CUFFED CHINO TROUSERS, SOCKS, & BOOTS
# =============================================================================
def build_anatomical_hand(s):
    wrist_p = V((s * 0.895, -0.026, 1.405))
    w_ax = V((s * 0.53, -0.045, -0.845)).normalized()
    b_raw = V((s * 0.82, -0.22, 0.52)).normalized()
    b_ax = (b_raw - w_ax * b_raw.dot(w_ax)).normalized()
    sp_ax = b_ax.cross(w_ax).normalized()
    if sp_ax.y < 0:
        sp_ax = -sp_ax

    def hpt(u_len, sp, bk):
        return wrist_p + w_ax * u_len + sp_ax * sp + b_ax * bk

    palm_slices = [
        (-0.025, 0.041, 0.036,  0.000,  0.000),
        ( 0.010, 0.047, 0.034, -0.002,  0.000),
        ( 0.042, 0.058, 0.031, -0.004, -0.001),
        ( 0.074, 0.060, 0.027,  0.001, -0.001),
        ( 0.096, 0.058, 0.023,  0.002, -0.001),
        ( 0.106, 0.048, 0.016,  0.002, -0.001),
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

    thenar_pts = [hpt(0.020, -0.031, -0.004), hpt(0.044, -0.055, -0.006), hpt(0.064, -0.075, -0.007)]
    hand_parts.append(round_capsule_tube('Thenar', thenar_pts, [0.026, 0.027, 0.022], skin, n=14, sub=0))

    finger_specs = [
        (-0.045, 0.096, 0.090, -5.0, 0.0144, 0.0134, 0.0120, 0.018),
        (-0.015, 0.100, 0.100, -1.2, 0.0150, 0.0140, 0.0126, 0.020),
        ( 0.015, 0.097, 0.092,  2.8, 0.0144, 0.0134, 0.0120, 0.021),
        ( 0.044, 0.091, 0.076,  7.5, 0.0132, 0.0122, 0.0110, 0.019),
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

    t_pts = [hpt(0.028, -0.039, -0.003), hpt(0.054, -0.073, -0.005), hpt(0.082, -0.099, -0.007), hpt(0.108, -0.116, -0.008)]
    hand_parts.append(round_capsule_tube('Thumb', t_pts, [0.021, 0.0185, 0.0160, 0.0140], skin, n=14, sub=0))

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

    piece('Sleeve', [
        (1.48, 0.112, 0.112, -0.020, 0.850),
        (1.56, 0.168, 0.170, -0.016, 0.798),
        (1.72, 0.162, 0.164, -0.006, 0.675),
        (1.92, 0.164, 0.166, 0.0, 0.545),
        (2.14, 0.172, 0.174, 0.0, 0.415),
        (2.28, 0.148, 0.158, 0.0, 0.305),
        (2.35, 0.094, 0.116, 0.0, 0.220),
    ], jacket, n=44, sub=1)

    piece('Cuff', [
        (1.385, 0.094, 0.094, -0.026, 0.895),
        (1.445, 0.118, 0.118, -0.023, 0.866),
        (1.505, 0.122, 0.122, -0.020, 0.836),
    ], jacket_trim, n=40, sub=1)

    build_anatomical_hand(s)

    # Tailored Chino Trouser Legs (meet cleanly at tailored flat front rise -> ZERO awkward pelvis bulge!)
    piece('PantsLeg', [
        (0.56, 0.144, 0.148, 0.004, 0.224),
        (0.68, 0.156, 0.162, 0.006, 0.222),
        (0.86, 0.162, 0.168, -0.004, 0.216),
        (1.08, 0.178, 0.184, -0.002, 0.200),
        (1.32, 0.186, 0.194, 0.002, 0.174),
        (1.48, 0.184, 0.192, 0.002, 0.152),
        (1.56, 0.168, 0.178, 0.002, 0.144),
    ], pants, n=40, sub=1)

    # Rolled chino ankle cuff
    piece('PantsCuff', [
        (0.54, 0.154, 0.158, 0.004, 0.224),
        (0.58, 0.166, 0.170, 0.004, 0.224),
        (0.63, 0.158, 0.162, 0.004, 0.224),
    ], pants_cuff, n=36, sub=1)

    def sock_rib(p, a):
        p.x += 0.005 * sin(24 * a) * sin(a)
        p.y -= 0.005 * sin(24 * a) * cos(a)

    piece('Sock', [
        (0.375, 0.104, 0.108, 0.002, 0.232),  # tucked cleanly INSIDE boot shaft (boot=0.134) -> ZERO boot-wall clipping!
        (0.422, 0.126, 0.130, 0.003, 0.230),  # emerges smoothly right above BootCollar (z=0.412)
        (0.510, 0.132, 0.136, 0.004, 0.226),
        (0.580, 0.122, 0.126, 0.004, 0.225),
    ], sock_m, W=sock_rib, n=40, sub=1)

    def sole_warp(p, a):
        if p.z < 0.032 and -0.09 < p.y < 0.02:
            p.z = max(p.z, 0.026)

    piece('Boot sole', [
        (0.000, 0.148, 0.272, -0.070, 0.232),
        (0.024, 0.170, 0.302, -0.070, 0.232),
        (0.070, 0.170, 0.300, -0.070, 0.232),
        (0.080, 0.162, 0.290, -0.070, 0.232),
    ], sole, W=sole_warp, n=40, sub=1)

    piece('Boot leather', [
        (0.070, 0.162, 0.288, -0.070, 0.232),
        (0.125, 0.164, 0.286, -0.068, 0.232),
        (0.178, 0.150, 0.254, -0.052, 0.232),
        (0.225, 0.134, 0.194, -0.018, 0.232),
        (0.300, 0.124, 0.136, 0.005, 0.232),
        (0.375, 0.128, 0.136, 0.004, 0.232),
        (0.415, 0.134, 0.140, 0.002, 0.232),
    ], boot, n=40, sub=1)

    ring('Welt', s * 0.232, -0.070, 0.078, 0.165, 0.291, 0.0085, boot_dark)
    ring('BootCollar', s * 0.232, 0.002, 0.412, 0.134, 0.140, 0.010, boot_dark)
    tube('BootLoop', [
        (s * 0.232, 0.132, 0.385),
        (s * 0.232, 0.174, 0.432),
        (s * 0.232, 0.160, 0.462),
        (s * 0.232, 0.128, 0.415),
    ], 0.0085, boot_dark, 8, 1)

    for j in range(4):
        z0 = 0.195 + j * 0.044
        z1 = z0 + 0.040
        y0 = [-0.226, -0.180, -0.148, -0.136][j]
        y1 = [-0.180, -0.148, -0.136, -0.132][j]
        for es in [-1, 1]:
            ball('BootEyelet', (s * 0.232 + es * 0.050, y0 + 0.012, z0), (0.0085, 0.007, 0.0085), brass, n=8)
        tube('Laces', [(s * 0.232 - 0.048, y0 + 0.016, z0), (s * 0.232, (y0 + y1) * 0.5 - 0.014, (z0 + z1) * 0.5), (s * 0.232 + 0.048, y1 + 0.016, z1)], 0.0075, lace, 8, 1)
        tube('Laces', [(s * 0.232 + 0.048, y0 + 0.016, z0), (s * 0.232, (y0 + y1) * 0.5 - 0.014, (z0 + z1) * 0.5), (s * 0.232 - 0.048, y1 + 0.016, z1)], 0.0075, lace, 8, 1)
    toe_seam = [(s * 0.232 + 0.154 * sin(a), -0.078 - 0.250 * cos(a), 0.145 + 0.036 * cos(a)) for a in [-1.15 + 2.30 * k / 18 for k in range(19)]]
    tube('BootToeCap', toe_seam, 0.0045, boot_dark, 6, 1)

# =============================================================================
# 6. BAKE CLEAN QUADS, STANDARD 17-BONE HUMAN RIG, SHAPE KEYS, GLB EXPORT
# =============================================================================
SCALE = 0.475  # ~5.5% taller than Hana (0.45) for natural Ghibli boy-girl pairing!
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
    g.transform(Matrix.Scale(SCALE, 4) @ o.matrix_world)
    obj = B.data.objects.new('Mesh_' + o.name, g)
    S.collection.objects.link(obj)
    parts.append((obj, o.name.split('.')[0]))

for o in list(C.objects):
    B.data.objects.remove(o, do_unlink=True)
B.data.collections.remove(C)
S.unit_settings.scale_length = 1.0

A = B.data.armatures.new('SoraRig')
rig = B.data.objects.new('Sora', A)
S.collection.objects.link(rig)
B.context.view_layer.objects.active = rig
B.ops.object.mode_set(mode='EDIT')

def bone(name, p, parent=None):
    j = A.edit_bones.new(name)
    j.head = V(p) * SCALE
    j.tail = j.head + V((0, 0, 0.065))
    if parent:
        j.parent = A.edit_bones[parent]

bone('hips', (0, 0, 1.48))
bone('spine', (0, 0, 1.76), 'hips')
bone('head', (0, 0, 2.48), 'spine')
for s, L in [(-1, 'L'), (1, 'R')]:
    bone('thigh' + L, (s * 0.19, 0, 1.48), 'hips')
    bone('shin' + L, (s * 0.22, -0.01, 0.80), 'thigh' + L)
    bone('foot' + L, (s * 0.232, 0, 0.18), 'shin' + L)
    bone('arm' + L, (s * 0.35, 0, 2.24), 'spine')
    bone('elbow' + L, (s * 0.62, 0, 1.84), 'arm' + L)
    bone('hand' + L, (s * 0.895, -0.03, 1.405), 'elbow' + L)
    bone('brow' + L, (s * 0.19, -0.40, 3.02), 'head')

B.ops.object.mode_set(mode='OBJECT')

def blend(z, lo, hi, a, b):
    t = max(0.0, min(1.0, (z - lo) / (hi - lo)))
    t = t * t * (3 - 2 * t)
    return [(a, 1 - t), (b, t)]

eyes = ('Eye', 'Iris rim', 'Amber', 'Amber low', 'Pupil', 'Gleam', 'Gleam2', 'Upper lid', 'Lower lid', 'LidCrease')
torso_parts = (
    'Shirt', 'ShirtPlacket', 'ShirtCollar', 'CollarBtn', 'KnitVest',
    'JacketBody', 'JacketPlacket', 'JacketBtn', 'JacketPocket',
    'SatchelStrap', 'SatchelBody', 'SatchelFlap', 'SatchelTongue', 'SatchelBuckle', 'SatchelRing'
)
face_mesh = None
for o, name in parts:
    g = o.data
    if name == 'Palm' and len(g.polygons) > 3000:
        m = o.modifiers.new('LOD', 'DECIMATE')
        m.ratio = 0.32
        B.context.view_layer.objects.active = o
        B.ops.object.modifier_apply(modifier=m.name)
    L = 'R' if sum(v.co.x for v in g.vertices) > 0 else 'L'
    groups = {}
    for v in g.vertices:
        x, y, z = v.co / SCALE
        if name in ('PantsLeg', 'PantsCuff'):
            w = blend(z, 0.65, 0.96, 'shin' + L, 'thigh' + L) if z < 1.20 else blend(z, 1.28, 1.54, 'thigh' + L, 'hips')
        elif name == 'Sock':
            # Harmonized ankle blend matching upper Boot shaft (`0.28 -> 0.48`) -> ZERO sock-through-boot clipping on ankle pitch!
            w = blend(z, 0.28, 0.48, 'foot' + L, 'shin' + L) if z < 0.52 else [('shin' + L, 1.0)]
        elif name == 'PantsHips':
            w = blend(z, 1.42, 1.62, 'hips', 'spine') if z > 1.42 else [('hips', 1.0)]
        elif name.startswith(('Boot', 'Lace')) or name == 'Welt':
            w = blend(z, 0.28, 0.48, 'foot' + L, 'shin' + L) if z > 0.28 else [('foot' + L, 1.0)]
        elif name in ('Sleeve', 'Cuff', 'Palm'):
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
    if name == 'Sora | face':
        face_mesh = o

B.context.view_layer.objects.active = face_mesh
B.ops.object.join()
body = face_mesh
body.name = 'SoraBody'
body.parent = rig
mod = body.modifiers.new('Deform', 'ARMATURE')
mod.object = rig

# Set non-face BlushCol vertices to pure WHITE (1,1,1,1) for 100% glTF color safety in Three.js!
if 'BlushCol' in body.data.color_attributes:
    blush_attr = body.data.color_attributes['BlushCol']
    body.data.color_attributes.active_color = blush_attr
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
    x, y, z = v.co / SCALE
    if any(a.group == lid for a in v.groups):
        blink.data[v.index].co.z = (2.848 + 0.012 * (1.0 - ((abs(x) - 0.172) / 0.104) ** 2) + (z - 2.848) * 0.036) * SCALE
        blink.data[v.index].co.y += 0.003
    if y < -0.24 and 2.50 < z < 2.74:
        smile.data[v.index].co.z += 0.013 * exp(-((z - 2.630) / 0.038) ** 2 - ((abs(x) - 0.116) / 0.052) ** 2)
blink.value = 0.0
smile.value = 0.0
body.active_shape_key_index = 0
body.data.update()

print(f"Final SoraBody vertices: {len(body.data.vertices)}, polygons: {len(body.data.polygons)}")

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
# 7. STUDIO 3-VIEW TURNAROUND + CLOSEUP HEAD/HAIR AUDIT RENDER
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

for dx, rz in [(0.0, 0.0), (1.18, -pi / 2), (2.36, pi)]:
    if dx == 0.0:
        rig.location = (-1.18, 0, 0)
        continue
    dup = body.copy()
    dup.data = body.data
    dup.parent = None
    dup.modifiers.clear()
    dup.location = (-1.18 + dx, 0, 0)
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
    aim(o, (0, 0, 0.85))

area_light((-2.4, -3.5, 3.8), 310, 4.2, (1.0, 0.96, 0.90))
area_light((2.6, -2.5, 2.8), 150, 4.0, (0.94, 0.97, 1.0))
area_light((0.0, 3.2, 3.2), 200, 4.0, (1.0, 0.95, 0.88))

B.ops.object.camera_add()
cam = B.context.object
S.camera = cam
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 3.60
cam.location = (0, -4.5, 0.84)
aim(cam, (0, 0, 0.82))

S.render.filepath = str(PREVIEW_OUT)
B.ops.render.render(write_still=True)

S.render.resolution_x = 1500
S.render.resolution_y = 560
cam.data.ortho_scale = 2.95
cam.location = (0, -4.5, 1.35)
aim(cam, (0, 0, 1.35))
S.render.filepath = str(CLOSEUP_OUT)
B.ops.render.render(write_still=True)
print(f"Exported {GLB_OUT}, {PREVIEW_OUT}, and {CLOSEUP_OUT}")
