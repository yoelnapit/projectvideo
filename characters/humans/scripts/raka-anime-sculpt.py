import bpy as B
import math
import random
from math import sin, cos, pi, exp, sqrt
from mathutils import Vector as V, Matrix
from mathutils.bvhtree import BVHTree
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
BLEND_OUT = ROOT / 'characters' / 'humans' / 'blender' / 'Raka.blend'
GLB_OUT = ROOT / 'characters' / 'humans' / 'models' / 'Raka.glb'
PREVIEW_OUT = ROOT / 'characters' / 'humans' / 'blender' / 'Raka-preview.png'

B.ops.wm.read_factory_settings(use_empty=True)
S = B.context.scene
C = B.data.collections.new('RAKA | Ghibli Office Worker 27yo')
S.collection.children.link(C)
random.seed(101)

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
        p.inputs['Specular IOR Level'].default_value = 0.24 if rough > 0.62 else 0.40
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

# Warm Ghibli 27yo Office Worker Palette (100% glTF Base Color safe!)
skin = mat('SoftPeach', 'eab08c', 0.50)
face_skin = mat('FacePeach', 'eab08c', 0.50)
ft = face_skin.node_tree
fp = ft.nodes['Principled BSDF']
attr_node = ft.nodes.new('ShaderNodeAttribute')
attr_node.attribute_name = 'BlushCol'
attr_node.attribute_type = 'GEOMETRY'
ft.links.new(attr_node.outputs['Color'], fp.inputs['Base Color'])

ear_inner_m = mat('EarConcha', 'd29270', 0.56)
lip_m = mat('WarmLip', 'cf8674', 0.46)
mouth_line_m = mat('MouthLine', '6c3c2e', 0.48)
dark = mat('WarmEspresso', '241712', 0.36)
brow_m = mat('WarmBrow', '2e2018', 0.50)
crease_m = mat('LidCrease', '84523e', 0.56)

hair = mat('DarkCoffeeHair', '2a1e18', 0.46, 0.0, 0.24)
shirt = mat('CrispWhiteShirt', 'f3f0e8', 0.84, 0.0, 0.25, 160, 0.06)
shirt_seam = mat('ShirtSeam', 'd4cfc3', 0.84)
tie_m = mat('SlateNavyTie', '374b66', 0.72, 0.0, 0.30)
blazer = mat('CharcoalBlazer', '3d4654', 0.88, 0.0, 0.30, 180, 0.10)
blazer_trim = mat('BlazerTrim', '2f3642', 0.88, 0.0, 0.28)
btn_m = mat('DarkButton', '272a30', 0.42)
pants = mat('NavySlacks', '313947', 0.88, 0.0, 0.26, 170, 0.09)
belt_m = mat('LeatherBelt', '4a2d1b', 0.45)
brass = mat('BeltBrass', 'c99a4a', 0.26, 0.82)
sock_m = mat('DarkSock', '3c414a', 0.90)
shoe = mat('OxfordLeather', '3b2417', 0.38)
sole = mat('ShoeSole', '221610', 0.75)

white = mat('Ivory', 'fffaf5', 0.20)
iris = mat('WarmBrownIris', '382518', 0.16)
iris_low = mat('AmberRing', '684829', 0.16)
black = mat('Pupil', '141010', 0.12)
spark = mat('Catchlight', 'ffffff', 0.08)
spark.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1, 1, 1, 1)
spark.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 1.65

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
    if cap_start: F.append(tuple(reversed(range(n))))
    if cap_end: F.append(tuple(range(n*(k-1), n*k)))
    return F

def loft(name, rows, M, W=None, n=40, sub=1):
    P = []
    for row in rows:
        z, w, d, y, x = (list(row) + [0, 0])[:5]
        for i in range(n):
            a = 2 * pi * i / n
            p = V((x + w * sin(a), y - d * cos(a), z))
            if W: W(p, a)
            P.append(p)
    return mesh(name, P, links(n, len(rows)), M, sub)

def squircle_loft(name, rows, M, exp_n=3.2, n=36, sub=1):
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
    P, prev_side = [], None
    cnt = len(pts)
    for i in range(cnt):
        tang = (pts[min(i + 1, cnt - 1)] - pts[max(i - 1, 0)]).normalized()
        out = nors[i]
        side = tang.cross(out)
        side = side.normalized() if side.length > 1e-4 else (prev_side or V((1, 0, 0)))
        if prev_side and side.dot(prev_side) < 0: side = -side
        prev_side = side
        out = side.cross(tang).normalized()
        for j in range(n_ring):
            a = 2 * pi * j / n_ring
            ca, sa = cos(a), sin(a)
            P.append(pts[i] + side * (math.copysign(abs(ca) ** 0.55, ca) * half_w) + out * (math.copysign(abs(sa) ** 0.72, sa) * half_t))
    return mesh(name, P, links(n_ring, cnt), M, sub)

def bell(u): return exp(-u * u)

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
    ws, ds = [r[0] for r in prof], [r[1] for r in prof]
    n_ring = 12
    P, prev_side = [], None
    cnt = len(pts)
    for i, p in enumerate(pts):
        tang = (pts[min(i + 1, cnt - 1)] - pts[max(i - 1, 0)]).normalized()
        out = (p - head_center); out.z *= 0.48
        out = out.normalized() if out.length > 1e-4 else V((0, -1, 0))
        side = tang.cross(out)
        side = side.normalized() if side.length > 1e-4 else (prev_side or V((1, 0, 0)))
        if prev_side and side.dot(prev_side) < 0: side = -side
        prev_side = side
        out = side.cross(tang).normalized()
        w, d = max(0.0025, ws[i]), max(0.0018, ds[i])
        for j in range(n_ring):
            a = 2 * pi * j / n_ring
            ca, sa = cos(a), sin(a)
            rad_out = d * (sa ** 0.85 + ridge * 0.30 * exp(-(ca / 0.48) ** 2) - 0.20 * (ca ** 2)) if sa >= 0 else d * 0.45 * sa - d * 0.14 * (ca ** 2)
            P.append(p + side * (w * ca) + out * rad_out)
    return mesh(name, P, links(n_ring, cnt), M, sub)

def patch(name, fn, M, N=40, K=8, sub=0):
    P = [fn(i / N, j / K) for j in range(K + 1) for i in range(N + 1)]
    F = [(b, b+1, b+N+2, b+N+1) for j in range(K) for i in range(N) for b in [j*(N+1)+i]]
    return mesh(name, P, F, M, sub)

def ring(name, x, y, z, w, d, r, M, tilt=0):
    return tube(name, [(x + w * sin(i * pi / 20), y - d * cos(i * pi / 20), z + tilt * cos(i * pi / 20)) for i in range(-1, 42)], r, M, 8, 1)

# 1. YOUNG ADULT (27yo) GHIBLI HEAD (slightly more defined jaw & bridge than child Sora!)
def headwarp(p, a):
    x, y, z = p
    u = abs(x)
    f = max(0.0, cos(a))
    p.y -= f * (
        0.056 * bell((u - 0.210) / 0.150) * bell((z - 2.685) / 0.125)
        - 0.032 * bell((u - 0.168) / 0.125) * bell((z - 2.852) / 0.104)
        + 0.024 * bell((z - 3.045) / 0.065)
        + 0.060 * bell(x / 0.058) * bell((z - 2.752) / 0.044)
        + 0.022 * bell(x / 0.046) * bell((z - 2.820) / 0.078)
        + 0.015 * bell((u - 0.038) / 0.026) * bell((z - 2.736) / 0.024)
        + 0.036 * bell(x / 0.106) * bell((z - 2.540) / 0.048)
    )
    h = z - (2.632 + 0.024 * (x / 0.114) ** 2)
    if y < 0 and u < 0.150:
        cupid = 1.0 - 0.20 * exp(-(x / 0.024) ** 2)
        p.y -= bell((x / 0.098) ** 2) * (0.014 * cupid * bell((h - 0.012) / 0.010) + 0.016 * bell((h + 0.015) / 0.012) - 0.010 * bell(h / 0.0050))

head_rows = [
    (2.465, 0.048, 0.056, -0.118),
    (2.500, 0.140, 0.172, -0.102),
    (2.575, 0.252, 0.282, -0.064),
    (2.680, 0.358, 0.372, -0.020),
    (2.800, 0.394, 0.408,  0.004),
    (2.940, 0.402, 0.424,  0.018),
    (3.095, 0.392, 0.418,  0.024),
    (3.235, 0.350, 0.376,  0.026),
    (3.350, 0.232, 0.248,  0.020),
    (3.405, 0.045, 0.050,  0.0),
]
face = loft('Raka | face', dense(head_rows, 9), face_skin, headwarp, 112, 1)

col_attr = face.data.color_attributes.new(name='BlushCol', type='FLOAT_COLOR', domain='POINT')
base_c, blush_c = srgb('eab08c'), srgb('de8674')
for i, v in enumerate(face.data.vertices):
    x, y, z = v.co
    w = 0.24 * bell((abs(x) - 0.210) / 0.100) * bell((z - 2.715) / 0.070) if y < -0.10 else 0.0
    col_attr.data[i].color = tuple(base_c[k] * (1 - w) + blush_c[k] * w for k in range(3)) + (1.0,)

B.context.view_layer.update()
facemap = BVHTree.FromObject(face, B.context.evaluated_depsgraph_get())
def surface(x, z):
    hit = facemap.ray_cast(V((x, -1.5, z)), V((0, 1.0, 0)))[0]
    return hit.y if hit else -0.35

loft('Neck', [(2.24, 0.158, 0.148), (2.38, 0.132, 0.128), (2.52, 0.132, 0.128), (2.64, 0.162, 0.146)], skin, n=32, sub=1)

for s in [-1, 1]:
    ear_c = V((s * 0.398, 0.012, 2.785))
    ball('EarShell', ear_c + V((s * 0.018, 0.004, 0.0)), (0.030, 0.060, 0.094), skin, rot=(0.06, -s * 0.10, -s * 0.44), n=20)
    ball('EarConcha', ear_c + V((s * 0.024, -0.004, -0.004)), (0.016, 0.036, 0.055), ear_inner_m, rot=(0.06, -s * 0.10, -s * 0.44), n=16)
    helix_pts, helix_r = [], []
    for k in range(21):
        u_e = k / 20
        ang = 2.30 - 3.92 * u_e
        cup_out = max(0.0, 0.36 + 0.64 * cos(ang - 0.15))
        helix_pts.append((s * (0.396 + 0.044 * cup_out), 0.010 + 0.060 * cos(ang), 2.788 + 0.090 * sin(ang)))
        helix_r.append(0.012 + 0.006 * sin(pi * u_e))
    tube('Ear | helix', helix_pts, helix_r, skin, 10, 1)

    ex_c, ez_c = 0.162, 2.848
    ew, eh_up, eh_dn = 0.090, 0.056, 0.052
    def eyeY(x, z):
        a = (abs(x) - ex_c) / ew
        b = (z - ez_c - 0.003 * a) / (eh_up if z > ez_c + 0.003 * a else eh_dn)
        return surface(x, z) - 0.0014 - 0.020 * max(0.0, 1.0 - a*a - b*b)
    def globe(t, r):
        a, b = cos(2 * pi * t) * r, sin(2 * pi * t) * r
        x = s * ex_c + ew * a
        z = ez_c + 0.003 * s * a + b * (eh_up if b > 0 else eh_dn)
        return x, eyeY(x, z), z
    patch('Eye', lambda t, r: globe(1 - t, r), white, 44, 8)
    def clamped_disc(name, cx, cz, w, h, dep, m):
        def point(t, r):
            a = cx + w * r * cos(2 * pi * t)
            b = cz - h * r * sin(2 * pi * t)
            ua = max(-0.98, min(0.98, (a - s * ex_c) / ew))
            lim_up = ez_c + 0.003 * s * ua + eh_up * sqrt(max(0.0, 1.0 - ua * ua))
            lim_dn = ez_c + 0.003 * s * ua - eh_dn * sqrt(max(0.0, 1.0 - ua * ua))
            b = max(lim_dn + 0.002, min(lim_up - 0.002, b))
            return a, eyeY(a, b) - dep, b
        patch(name, point, m, 36, 8)
    ix = s * 0.158
    clamped_disc('Iris rim', ix, ez_c + 0.005, 0.062, 0.064, 0.0010, dark)
    clamped_disc('Amber', ix, ez_c + 0.005, 0.057, 0.059, 0.0018, iris)
    clamped_disc('Amber low', ix, ez_c - 0.014, 0.042, 0.024, 0.0022, iris_low)
    clamped_disc('Pupil', ix, ez_c + 0.006, 0.032, 0.035, 0.0028, black)
    clamped_disc('Gleam', ix - 0.018, ez_c + 0.020, 0.012, 0.012, 0.0040, spark)

    tube('Upper lid', [globe(i / 48, 1.02) for i in range(25)], [0.003 + 0.011 * (sin(pi * i / 24) ** 0.85) for i in range(25)], dark, 8, 1)
    tube('Lower lid', [globe(0.5 + i / 48, 1.0) for i in range(25)], [0.002 + 0.003 * sin(pi * i / 24) for i in range(25)], skin, 8, 1)
    tube('LidCrease', [(s * (ex_c - 0.072 + 0.150 * (i/18)), surface(s * (ex_c - 0.072 + 0.150 * (i/18)), ez_c + 0.058 + 0.022 * sin(pi * i/18)) - 0.0025, ez_c + 0.058 + 0.022 * sin(pi * i/18)) for i in range(19)], [0.0014 + 0.0024 * sin(pi * i / 18) for i in range(19)], crease_m, 6, 1)
    brow_pts = [(s * bx, surface(s * bx, bz) - 0.007, bz) for bx, bz in [(0.072, 2.986), (0.122, 3.008), (0.178, 3.012), (0.236, 3.000), (0.278, 2.980)]]
    tube('Brow', brow_pts, [0.012, 0.024, 0.025, 0.019, 0.005], brow_m, 8, 1)

def mouth_crease(t, r):
    u = 2 * t - 1
    x = 0.112 * u
    z = 2.632 + 0.022 * u * u + (r - 0.5) * 0.006 * (1 - u*u) ** 0.5
    return x, surface(x, z) - 0.0016, z
patch('Smile crease', mouth_crease, mouth_line_m, 44, 4)

def lip_patch(t, r):
    u = 2 * t - 1
    x = 0.090 * u
    z_center = 2.632 + 0.022 * (x / 0.112) ** 2
    z = z_center + (r - 0.52) * 0.022 * (1 - u*u) ** 0.65
    return x, surface(x, z) - 0.0005, z
patch('Lip tint', lip_patch, lip_m, 40, 6)

# 2. NEAT WINDSWEPT GHIBLI 27yo YOUNG MAN HAIR
H_CENTER = V((0.0, 0.045, 2.96))
N_IA, N_IT = 96, 28
P_in = []
for i in range(N_IT):
    t = i / (N_IT - 1)
    for j in range(N_IA):
        a = 2 * pi * j / N_IA
        sx, cy = sin(a), -cos(a)
        back_m = 1.0 / (1.0 + exp(-(cy - 0.10) / 0.065))
        low = 2.64 * back_m + (3.26 - 0.28 * (abs(sx) ** 1.6)) * (1.0 - back_m)
        z = low + (3.485 - low) * (t ** 0.85)
        br = sqrt(max(0.0004, 1.0 - min(1.0, (z - 2.97) / 0.518) ** 2)) if z >= 2.97 else 1.0 - 0.45 * (min(1.0, (2.97 - z) / 0.36) ** 1.40)
        P_in.append((0.460 * sx * br, 0.048 + 0.462 * cy * br + 0.042 * (t ** 2), z))
F_in = [(i*N_IA+j, i*N_IA+(j+1)%N_IA, (i+1)*N_IA+(j+1)%N_IA, (i+1)*N_IA+j) for i in range(N_IT - 1) for j in range(N_IA)]
F_in.append(tuple(range(N_IA * (N_IT - 1), N_IA * N_IT)))
inner_dome = mesh('Hair | base dome', P_in, F_in, hair, sub=1)
ib_mod = inner_dome.modifiers.new('BaseThick', 'SOLIDIFY')
ib_mod.thickness = 0.032
ib_mod.offset = -1.0

B.context.view_layer.update()
base_tree = BVHTree.FromObject(inner_dome, B.context.evaluated_depsgraph_get())

def dome_pt(ang_deg, z, extra_r=0.005):
    ang = math.radians(ang_deg)
    u_up = min(0.9992, max(-0.85, (z - 2.97) / 0.516))
    r_h = sqrt(max(0.0008, 1.0 - u_up * u_up)) if u_up > 0 else 1.0
    d = V((r_h * sin(ang), r_h * cos(ang), u_up)).normalized()
    hit, _, _, _ = base_tree.ray_cast(H_CENTER + d * 1.2, -d)
    return (hit + d * extra_r) if hit is not None else (H_CENTER + d * (0.460 + extra_r))

for idx, (adeg, z_tip, r_mid, r_nape, r_tip, sway, wm) in enumerate([
    (-76, 2.69, 0.474, 0.435, 0.415, -5.0, 0.090),
    (-55, 2.63, 0.486, 0.422, 0.400, -3.5, 0.118),
    (-33, 2.59, 0.490, 0.410, 0.382,  2.5, 0.128),
    (-11, 2.57, 0.492, 0.404, 0.375, -2.0, 0.132),
    ( 12, 2.58, 0.492, 0.404, 0.378,  2.5, 0.132),
    ( 34, 2.60, 0.490, 0.412, 0.385, -2.5, 0.128),
    ( 56, 2.64, 0.486, 0.424, 0.404,  4.0, 0.118),
    ( 76, 2.69, 0.474, 0.438, 0.418,  5.0, 0.090),
]):
    a0, a_tip = math.radians(adeg), math.radians(adeg + sway)
    pts_b = [dome_pt(adeg, 3.482, -0.005), dome_pt(adeg, 3.35, -0.001),
             V((r_mid * sin(a0), 0.050 + r_mid * cos(a0), 3.00)),
             V((r_nape * sin(a0 * 0.96 + a_tip * 0.04), 0.048 + r_nape * cos(a0 * 0.96 + a_tip * 0.04), 2.75)),
             V((r_tip * sin(a_tip), 0.046 + r_tip * cos(a_tip), z_tip))]
    anime_lock(f'BackHair_{idx}', pts_b, [0.020, wm * 0.68, wm, wm * 0.72, 0.015], [0.004, 0.012, 0.026, 0.024, 0.008], hair, H_CENTER, ridge=0.16)

def bang_surf_pt(ang_deg, z, off=0.015):
    ar = math.radians(ang_deg)
    d_r = V((sin(ar), -cos(ar), 0.0)).normalized()
    hit = facemap.ray_cast(V((0.0, 0.015, min(3.30, max(2.70, z)))) + d_r * 1.2, -d_r)[0]
    return V((hit.x + d_r.x * off, hit.y + d_r.y * off, z)) if hit is not None else V((0.39 * sin(ar), -0.40 * cos(ar) - off, z))

def root_pt(ang_deg):
    ar = math.radians(ang_deg)
    u_up = min(0.98, max(0.20, (3.43 - 0.14 * (sin(ar) ** 2) - 2.97) / 0.516))
    r_h = sqrt(max(0.01, 1.0 - u_up * u_up))
    d = V((r_h * sin(ar), -r_h * cos(ar), u_up)).normalized()
    hit, _, _, _ = base_tree.ray_cast(H_CENTER + d * 1.2, -d)
    return (hit - d * 0.002) if hit is not None else (H_CENTER + d * 0.455)

for idx, (a0, a1, a2, a3, zt, wm, dm, om) in enumerate([
    (-68, -70, -72, -73, 2.79, 0.060, 0.015, 0.013),
    (-54, -58, -62, -64, 2.90, 0.072, 0.017, 0.016),
    (-39, -43, -47, -51, 2.98, 0.078, 0.018, 0.018),
    (-25, -29, -34, -38, 3.03, 0.074, 0.018, 0.019),
    (-14,  -8,  -1,   5, 3.01, 0.082, 0.019, 0.021),
    ( -2,   5,  13,  19, 2.98, 0.086, 0.020, 0.021),
    ( 10,  17,  24,  30, 2.99, 0.084, 0.019, 0.020),
    ( 24,  31,  38,  44, 2.97, 0.080, 0.018, 0.018),
    ( 40,  46,  52,  57, 2.91, 0.074, 0.017, 0.016),
    ( 56,  62,  68,  72, 2.79, 0.062, 0.015, 0.013),
]):
    z_m0 = 3.31 - 0.14 * (sin(math.radians(a1)) ** 2)
    pts_f = [root_pt(a0), bang_surf_pt(a1, z_m0, om * 0.85), bang_surf_pt((a1 + a2) * 0.5, zt + (z_m0 - zt) * 0.62, om), bang_surf_pt(a2, zt + (z_m0 - zt) * 0.28, om * 0.80), bang_surf_pt(a3, zt, 0.008)]
    anime_lock(f'FrontBang_{idx}', pts_f, [wm * 0.56, wm * 0.94, wm, wm * 0.72, 0.010], [dm * 0.55, dm * 0.92, dm, dm * 0.76, 0.006], hair, H_CENTER, ridge=0.15)

# 3. OFFICE SHIRT + CONTINUOUS COLLAR + NECKTIE + OPEN CHARCOAL BLAZER + TAILORED SLACKS
loft('Shirt', [(1.58, 0.282, 0.198, 0.0), (2.15, 0.280, 0.198, 0.0), (2.30, 0.230, 0.172, -0.01), (2.41, 0.154, 0.146, -0.015)], shirt, n=36, sub=1)

def bcollar_full(t, r):
    a = -pi + 2.0 * pi * t
    front_notch = 1.0 - 0.54 * exp(-(a / 0.24) ** 2)
    back_taper = 0.52 + 0.48 * (0.5 + 0.5 * cos(a))
    w = 0.146 * front_notch * back_taper
    rx, ry = 0.148 + w * r, 0.144 + w * r
    z = 2.430 - 0.068 * r * max(0.25, cos(a * 0.65)) - 0.012 * r
    return (rx * sin(a), -ry * cos(a) - 0.012, z)
pc = patch('ShirtCollar', bcollar_full, shirt, 64, 6, sub=1)
pc_m = pc.modifiers.new('CollarThick', 'SOLIDIFY')
pc_m.thickness = 0.013
pc_m.offset = 0.55

# Necktie knot + crisp tapered blade resting flush on shirt front
ball('TieKnot', (0.0, -0.200, 2.315), (0.036, 0.024, 0.036), tie_m, n=14)
tie_pts = [(0.0, -0.206, 2.30), (0.0, -0.209, 2.08), (0.0, -0.210, 1.82), (0.0, -0.208, 1.66)]
ribbon_tube('Necktie', tie_pts, [(0, -1, 0)] * 4, 0.044, 0.008, tie_m, sub=1)

# Tailored Charcoal Office Jacket (open front showing white shirt & slate necktie!)
def jacket_base(a, t):
    ang = 0.38 + (2 * pi - 0.76) * a
    z = 1.38 + 0.99 * t - 0.048 * (t ** 2) * (sin(ang) ** 2)
    slope = 1.0 - 0.50 * (max(0.0, (t - 0.73) / 0.27) ** 1.8)
    rx = (0.422 - 0.018 * sin(pi * t)) * slope
    ry = (0.296 - 0.014 * sin(pi * t)) * (1.0 - 0.36 * (max(0.0, (t - 0.73) / 0.27) ** 1.8))
    return (rx * sin(ang), -ry * cos(ang), z)

N_CA, N_CT = 96, 26
j_obj = mesh('JacketBody', [jacket_base(i / N_CA, j / N_CT) for j in range(N_CT + 1) for i in range(N_CA + 1)],
             [(j*(N_CA+1)+i, j*(N_CA+1)+i+1, (j+1)*(N_CA+1)+i+1, (j+1)*(N_CA+1)+i) for j in range(N_CT) for i in range(N_CA)], blazer, 1)
j_mod = j_obj.modifiers.new('JacketThick', 'SOLIDIFY')
j_mod.thickness = 0.032
j_mod.offset = 0.5

for s_i, ang_e in [(-1, 2 * pi - 0.38), (1, 0.38)]:
    pts_pl = [V(jacket_base(1.0 if s_i < 0 else 0.0, k / 19)) for k in range(20)]
    ribbon_tube('JacketLapel', pts_pl, [V((sin(ang_e), -cos(ang_e), 0)).normalized()] * 20, 0.030, 0.016, blazer_trim, sub=1)
for bz in [1.56, 1.80]:
    bp = V(jacket_base(0.0, (bz - 1.38) / 0.99))
    ball('JacketBtn', bp + V((-0.012, -0.020, 0.0)), (0.018, 0.009, 0.018), btn_m, n=12)

# Belt & Flat-front tailored slacks pelvis (ZERO crotch bulge!)
ring('Belt', 0.0, 0.0, 1.58, 0.304, 0.200, 0.016, belt_m)
ball('BeltBuckle', (0.0, -0.205, 1.58), (0.034, 0.012, 0.022), brass, n=12)
squircle_loft('PantsHips', [
    (1.33, 0.236, 0.148, 0.012, 0.0),
    (1.43, 0.302, 0.188, 0.006, 0.0),
    (1.54, 0.306, 0.194, 0.002, 0.0),
    (1.63, 0.292, 0.188, 0.000, 0.0),
], pants, exp_n=3.0, n=44, sub=1)

# 4. SLEEVES, ANATOMICAL 5-FINGER HANDS, TAILORED SLACKS, & OXFORD DRESS SHOES
def build_anatomical_hand(s):
    wrist_p = V((s * 0.900, -0.026, 1.405))
    w_ax = V((s * 0.53, -0.045, -0.845)).normalized()
    b_raw = V((s * 0.82, -0.22, 0.52)).normalized()
    b_ax = (b_raw - w_ax * b_raw.dot(w_ax)).normalized()
    sp_ax = b_ax.cross(w_ax).normalized()
    if sp_ax.y < 0: sp_ax = -sp_ax
    def hpt(u_len, sp, bk): return wrist_p + w_ax * u_len + sp_ax * sp + b_ax * bk
    palm_slices = [(-0.025, 0.040, 0.035, 0, 0), (0.010, 0.046, 0.033, -0.002, 0), (0.042, 0.056, 0.030, -0.004, -0.001),
                   (0.074, 0.058, 0.026, 0.001, -0.001), (0.096, 0.056, 0.022, 0.002, -0.001), (0.106, 0.046, 0.015, 0.002, -0.001)]
    n_p = 32
    P_palm = [hpt(u_l, csp + math.copysign(abs(cos(2*pi*i/n_p))**0.74, cos(2*pi*i/n_p))*hw, cbk + math.copysign(abs(sin(2*pi*i/n_p))**0.82, sin(2*pi*i/n_p))*ht + (-0.005*(cos(2*pi*i/n_p)**2) if u_l>0.045 else 0)) for u_l, hw, ht, csp, cbk in palm_slices for i in range(n_p)]
    palm_obj = mesh('Palm', P_palm, links(n_p, len(palm_slices)), skin, sub=0)
    hand_parts = [palm_obj, round_capsule_tube('Thenar', [hpt(0.020, -0.030, -0.004), hpt(0.044, -0.054, -0.006), hpt(0.064, -0.074, -0.007)], [0.025, 0.026, 0.021], skin, n=14)]
    for sp0, u0, flen, splay_deg, rb, rm, rt, curl in [(-0.044, 0.096, 0.092, -5.0, 0.014, 0.013, 0.0115, 0.018), (-0.015, 0.100, 0.102, -1.2, 0.0146, 0.0136, 0.012, 0.020), (0.015, 0.097, 0.094, 2.8, 0.014, 0.013, 0.0115, 0.021), (0.043, 0.091, 0.078, 7.5, 0.0128, 0.0118, 0.0105, 0.019)]:
        f_dir = (w_ax * cos(math.radians(splay_deg)) + sp_ax * sin(math.radians(splay_deg))).normalized()
        hand_parts.append(round_capsule_tube('Finger', [hpt(u0-0.012, sp0*0.96, -0.001), hpt(u0, sp0, 0)+f_dir*(flen*0.3)-b_ax*(curl*0.22), hpt(u0, sp0, 0)+f_dir*(flen*0.65)-b_ax*(curl*0.62), hpt(u0, sp0, 0)+f_dir*flen-b_ax*curl], [rb, rb*0.97, rm, rt], skin, n=14))
    hand_parts.append(round_capsule_tube('Thumb', [hpt(0.028, -0.038, -0.003), hpt(0.054, -0.072, -0.005), hpt(0.082, -0.098, -0.007), hpt(0.106, -0.114, -0.008)], [0.020, 0.018, 0.0155, 0.0136], skin, n=14))
    B.ops.object.select_all(action='DESELECT')
    for o in hand_parts: o.select_set(True)
    B.context.view_layer.objects.active = palm_obj
    B.ops.object.join()
    palm_obj.modifiers.clear()
    palm_obj.data.remesh_voxel_size = 0.0030
    B.ops.object.voxel_remesh()
    for f in palm_obj.data.polygons: f.use_smooth = True
    sm = palm_obj.modifiers.new('SoftHand', 'SMOOTH'); sm.factor = 0.5; sm.iterations = 4
    return palm_obj

for s in [-1, 1]:
    def piece(name, rows, m, W=None, n=40, sub=1):
        return loft(name, [(z, w, d, y, s * x) for z, w, d, y, x in rows], m, W, n=n, sub=sub)
    piece('Sleeve', [(1.45, 0.114, 0.114, -0.021, 0.858), (1.58, 0.136, 0.138, -0.014, 0.770), (1.68, 0.148, 0.150, -0.008, 0.700), (1.92, 0.154, 0.156, 0.0, 0.550), (2.15, 0.168, 0.170, 0.0, 0.420), (2.29, 0.146, 0.156, 0.0, 0.310), (2.36, 0.094, 0.114, 0.0, 0.220)], blazer, n=40, sub=1)
    piece('Cuff', [(1.385, 0.088, 0.088, -0.026, 0.895), (1.415, 0.098, 0.098, -0.024, 0.880), (1.455, 0.106, 0.106, -0.022, 0.860), (1.495, 0.108, 0.108, -0.020, 0.840)], shirt, n=36, sub=1)
    build_anatomical_hand(s)

    piece('PantsLeg', [
        (0.36, 0.136, 0.142, 0.003, 0.224),
        (0.56, 0.144, 0.150, 0.004, 0.222),
        (0.84, 0.156, 0.162, -0.004, 0.214),
        (1.08, 0.174, 0.180, -0.002, 0.198),
        (1.32, 0.182, 0.188, 0.002, 0.172),
        (1.48, 0.180, 0.186, 0.002, 0.150),
        (1.56, 0.166, 0.174, 0.002, 0.142),
    ], pants, n=40, sub=1)
    piece('Sock', [(0.22, 0.104, 0.108, 0.002, 0.228), (0.30, 0.110, 0.114, 0.002, 0.227), (0.38, 0.116, 0.120, 0.003, 0.225), (0.46, 0.118, 0.122, 0.003, 0.224)], sock_m, n=32, sub=1)
    piece('Boot sole', [(0.000, 0.140, 0.280, -0.075, 0.228), (0.048, 0.154, 0.300, -0.075, 0.228), (0.064, 0.148, 0.290, -0.075, 0.228)], sole, n=36, sub=1)
    piece('Boot leather', [(0.058, 0.148, 0.288, -0.075, 0.228), (0.120, 0.150, 0.282, -0.070, 0.228), (0.185, 0.132, 0.228, -0.036, 0.228), (0.265, 0.118, 0.138, 0.002, 0.228), (0.315, 0.120, 0.136, 0.002, 0.228)], shoe, n=36, sub=1)

# 5. BAKE, 17-BONE RIG, BLINK/SMILE MORPHS, GLB EXPORT
SCALE = 0.505  # ~1.76m tall Ghibli 27yo adult!
B.ops.object.select_all(action='DESELECT')
actors = [o for o in C.objects if o.type == 'MESH']
for o in actors:
    for mod in o.modifiers:
        if mod.type == 'SUBSURF': mod.levels = min(1, mod.levels)
B.context.view_layer.update()
dg = B.context.evaluated_depsgraph_get()

parts = []
for o in actors:
    g = B.data.meshes.new_from_object(o.evaluated_get(dg))
    g.transform(Matrix.Scale(SCALE, 4) @ o.matrix_world)
    obj = B.data.objects.new('Mesh_' + o.name, g)
    S.collection.objects.link(obj)
    parts.append((obj, o.name.split('.')[0]))

for o in list(C.objects): B.data.objects.remove(o, do_unlink=True)
B.data.collections.remove(C)
S.unit_settings.scale_length = 1.0

A = B.data.armatures.new('RakaRig')
rig = B.data.objects.new('Raka', A)
S.collection.objects.link(rig)
B.context.view_layer.objects.active = rig
B.ops.object.mode_set(mode='EDIT')

def bone(name, p, parent=None):
    j = A.edit_bones.new(name)
    j.head = V(p) * SCALE
    j.tail = j.head + V((0, 0, 0.068))
    if parent: j.parent = A.edit_bones[parent]

bone('hips', (0, 0, 1.48))
bone('spine', (0, 0, 1.76), 'hips')
bone('head', (0, 0, 2.48), 'spine')
for s, L in [(-1, 'L'), (1, 'R')]:
    bone('thigh' + L, (s * 0.185, 0, 1.48), 'hips')
    bone('shin' + L, (s * 0.215, -0.01, 0.80), 'thigh' + L)
    bone('foot' + L, (s * 0.228, 0, 0.16), 'shin' + L)
    bone('arm' + L, (s * 0.35, 0, 2.25), 'spine')
    bone('elbow' + L, (s * 0.62, 0, 1.84), 'arm' + L)
    bone('hand' + L, (s * 0.90, -0.03, 1.405), 'elbow' + L)
    bone('brow' + L, (s * 0.18, -0.38, 3.01), 'head')

B.ops.object.mode_set(mode='OBJECT')

def blend(z, lo, hi, a, b):
    t = max(0.0, min(1.0, (z - lo) / (hi - lo)))
    t = t * t * (3 - 2 * t)
    return [(a, 1 - t), (b, t)]

eyes = ('Eye', 'Iris rim', 'Amber', 'Amber low', 'Pupil', 'Gleam', 'Upper lid', 'Lower lid', 'LidCrease')
torso_parts = ('Shirt', 'ShirtCollar', 'TieKnot', 'Necktie', 'JacketBody', 'JacketLapel', 'JacketBtn', 'Belt', 'BeltBuckle')
face_mesh = None
for o, name in parts:
    g = o.data
    if name == 'Palm' and len(g.polygons) > 3000:
        m = o.modifiers.new('LOD', 'DECIMATE'); m.ratio = 0.32
        B.context.view_layer.objects.active = o; B.ops.object.modifier_apply(modifier=m.name)
    L = 'R' if sum(v.co.x for v in g.vertices) > 0 else 'L'
    groups = {}
    for v in g.vertices:
        x, y, z = v.co / SCALE
        if name == 'PantsLeg':
            w = blend(z, 0.24, 0.44, 'foot' + L, 'shin' + L) if z < 0.46 else (blend(z, 0.65, 0.96, 'shin' + L, 'thigh' + L) if z < 1.20 else blend(z, 1.28, 1.54, 'thigh' + L, 'hips'))
        elif name == 'Sock':
            w = blend(z, 0.24, 0.44, 'foot' + L, 'shin' + L)
        elif name == 'PantsHips':
            w = blend(z, 1.42, 1.62, 'hips', 'spine') if z > 1.42 else [('hips', 1.0)]
        elif name.startswith('Boot'):
            w = blend(z, 0.24, 0.44, 'foot' + L, 'shin' + L) if z > 0.24 else [('foot' + L, 1.0)]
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
                if key not in groups: groups[key] = o.vertex_groups.new(name=key)
                groups[key].add([v.index], weight, 'REPLACE')
    o.select_set(True)
    if name in eyes: o.vertex_groups.new(name='Eyelids').add(list(range(len(g.vertices))), 1.0, 'REPLACE')
    if name == 'Raka | face': face_mesh = o

B.context.view_layer.objects.active = face_mesh
B.ops.object.join()
body = face_mesh; body.name = 'RakaBody'; body.parent = rig
mod = body.modifiers.new('Deform', 'ARMATURE'); mod.object = rig

if 'BlushCol' in body.data.color_attributes:
    blush_attr = body.data.color_attributes['BlushCol']
    body.data.color_attributes.active_color = blush_attr
    face_mat_idx = next((i for i, m in enumerate(body.data.materials) if m and m.name == 'FacePeach'), -1)
    face_v_set = set()
    for poly in body.data.polygons:
        if poly.material_index == face_mat_idx: face_v_set.update(poly.vertices)
    for idx in range(len(body.data.vertices)):
        if idx not in face_v_set: blush_attr.data[idx].color = (1.0, 1.0, 1.0, 1.0)

body.shape_key_add(name='Basis')
blink = body.shape_key_add(name='Blink')
smile = body.shape_key_add(name='Smile')
lid = body.vertex_groups['Eyelids'].index
for v in body.data.vertices:
    x, y, z = v.co / SCALE
    if any(a.group == lid for a in v.groups):
        blink.data[v.index].co.z = (2.848 + 0.010 * (1.0 - ((abs(x) - 0.162) / 0.096) ** 2) + (z - 2.848) * 0.036) * SCALE
        blink.data[v.index].co.y += 0.003
    if y < -0.22 and 2.50 < z < 2.74:
        smile.data[v.index].co.z += 0.013 * exp(-((z - 2.632) / 0.038) ** 2 - ((abs(x) - 0.112) / 0.050) ** 2)
blink.value = 0.0; smile.value = 0.0; body.active_shape_key_index = 0; body.data.update()

BLEND_OUT.parent.mkdir(parents=True, exist_ok=True)
GLB_OUT.parent.mkdir(parents=True, exist_ok=True)
B.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT))
B.ops.object.select_all(action='SELECT')
B.ops.export_scene.gltf(filepath=str(GLB_OUT), export_format='GLB', export_yup=True, export_apply=False, export_skins=True, export_morph=True)

# Turnaround preview render
S.render.engine = 'CYCLES'; S.cycles.samples = 18; S.cycles.use_denoising = True; S.cycles.max_bounces = 4
S.render.resolution_x = 1280; S.render.resolution_y = 820
S.world = B.data.worlds.new('StudioWhite'); S.world.use_nodes = True
S.world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.93, 0.93, 0.94, 1.0)
S.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.92
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
for dx, rz in [(0.0, 0.0), (1.22, -pi / 2), (2.44, pi)]:
    if dx == 0.0: rig.location = (-1.22, 0, 0); continue
    dup = body.copy(); dup.data = body.data; dup.parent = None; dup.modifiers.clear()
    dup.location = (-1.22 + dx, 0, 0); dup.rotation_euler = (0, 0, rz); S.collection.objects.link(dup)
B.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0))
B.context.object.data.materials.append(mat('StudioFloor', 'f3f3f5', 0.88))
def aim(o, p): o.rotation_euler = (V(p) - o.location).to_track_quat('-Z', 'Y').to_euler()
for pos, pw, col in [((-2.4, -3.5, 3.8), 310, (1, 0.96, 0.90)), ((2.6, -2.5, 2.8), 150, (0.94, 0.97, 1.0)), ((0, 3.2, 3.2), 200, (1, 0.95, 0.88))]:
    B.ops.object.light_add(type='AREA', location=pos); o = B.context.object; o.data.energy = pw; o.data.size = 4.0; o.data.color = col; aim(o, (0, 0, 0.9))
B.ops.object.camera_add(); cam = B.context.object; S.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 3.75; cam.location = (0, -4.5, 0.88); aim(cam, (0, 0, 0.86))
S.render.filepath = str(PREVIEW_OUT); B.ops.render.render(write_still=True)
print(f"Exported {GLB_OUT} & {PREVIEW_OUT}")
