import bpy as B
import math
import random
from math import sin, cos, pi, exp, sqrt
from mathutils import Vector as V, Matrix
from mathutils.bvhtree import BVHTree
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
BLEND_OUT = ROOT / 'characters' / 'humans' / 'blender' / 'Ibu.blend'
GLB_OUT = ROOT / 'characters' / 'humans' / 'models' / 'Ibu.glb'
PREVIEW_OUT = ROOT / 'characters' / 'humans' / 'blender' / 'Ibu-preview.png'

B.ops.wm.read_factory_settings(use_empty=True)
S = B.context.scene
C = B.data.collections.new('IBU | Ghibli Village Mother 60yo')
S.collection.children.link(C)
random.seed(202)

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
        p.inputs['Specular IOR Level'].default_value = 0.22 if rough > 0.62 else 0.38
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

# Warm 60yo Ghibli Village Mother Palette (silver-streaked hair bun, cozy plum cardigan, cream apron, sage-earth skirt!)
skin = mat('SoftPeach', 'e8b08c', 0.54)
face_skin = mat('FacePeach', 'e8b08c', 0.54)
ft = face_skin.node_tree
fp = ft.nodes['Principled BSDF']
attr_node = ft.nodes.new('ShaderNodeAttribute')
attr_node.attribute_name = 'BlushCol'
attr_node.attribute_type = 'GEOMETRY'
ft.links.new(attr_node.outputs['Color'], fp.inputs['Base Color'])

ear_inner_m = mat('EarConcha', 'd09070', 0.58)
lip_m = mat('WarmLip', 'd48272', 0.48)
mouth_line_m = mat('MouthLine', '6c3c2e', 0.50)
dark = mat('WarmEspresso', '2c1e18', 0.38)
brow_m = mat('SilverBrow', '68646a', 0.54)
crease_m = mat('LidCrease', '885946', 0.58)

hair = mat('SaltPepperHair', '5d5b64', 0.48, 0.0, 0.28)
hair_silver = mat('SilverStreak', 'a9aab4', 0.44, 0.0, 0.32)
bun_tie = mat('BunRibbon', '994d54', 0.72)

blouse = mat('WarmCream', 'f4ede0', 0.86, 0.0, 0.28, 160, 0.06)
cardigan = mat('WarmPlumKnit', '8c5560', 0.90, 0.0, 0.40, 175, 0.14)
cardigan_trim = mat('PlumRib', '73424c', 0.90, 0.0, 0.36)
btn_m = mat('WoodButton', '543420', 0.46)
skirt_m = mat('EarthOliveSkirt', '5c6349', 0.92, 0.0, 0.35, 190, 0.14)
apron_m = mat('LinenApron', 'ece3d0', 0.90, 0.0, 0.32, 170, 0.10)
sock_m = mat('CreamSock', 'd9d0be', 0.90)
shoe = mat('VillageShoe', '5c3b28', 0.56)
sole = mat('ShoeSole', '332219', 0.76)

white = mat('Ivory', 'fffaf4', 0.22)
iris = mat('WarmMotherIris', '443020', 0.18)
iris_low = mat('AmberRing', '755636', 0.18)
black = mat('Pupil', '161212', 0.12)
spark = mat('Catchlight', 'ffffff', 0.08)
spark.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1, 1, 1, 1)
spark.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 1.55

def mesh(name, P, F, M, sub=0):
    g = B.data.meshes.new(name)
    g.from_pydata(P, [], F)
    g.update()
    o = B.data.objects.new(name, g)
    C.objects.link(o)
    g.materials.append(M)
    for f in g.polygons: f.use_smooth = True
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
    o.location = p; o.rotation_euler = rot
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
    pts = [V(p) for p in pts]; rads = list(rads)
    tang0 = (pts[1] - pts[0]).normalized(); tangN = (pts[-1] - pts[-2]).normalized()
    ext_pts = [pts[0] - tang0 * (rads[0] * 0.45)] + pts + [pts[-1] + tangN * (rads[-1] * 0.46), pts[-1] + tangN * (rads[-1] * 0.82), pts[-1] + tangN * (rads[-1] * 0.98)]
    ext_rads = [rads[0] * 0.85] + rads + [rads[-1] * 0.88, rads[-1] * 0.56, rads[-1] * 0.16]
    return tube(name, ext_pts, ext_rads, M, n=n, sub=sub)

def ribbon_tube(name, pts, nors, half_w, half_t, M, sub=1):
    pts = [V(p) for p in pts]; nors = [V(nv).normalized() for nv in nors]
    n_ring = 10; P, prev_side = [], None; cnt = len(pts)
    for i in range(cnt):
        tang = (pts[min(i + 1, cnt - 1)] - pts[max(i - 1, 0)]).normalized()
        out = nors[i]; side = tang.cross(out)
        side = side.normalized() if side.length > 1e-4 else (prev_side or V((1, 0, 0)))
        if prev_side and side.dot(prev_side) < 0: side = -side
        prev_side = side; out = side.cross(tang).normalized()
        for j in range(n_ring):
            a = 2 * pi * j / n_ring; ca, sa = cos(a), sin(a)
            P.append(pts[i] + side * (math.copysign(abs(ca) ** 0.55, ca) * half_w) + out * (math.copysign(abs(sa) ** 0.72, sa) * half_t))
    return mesh(name, P, links(n_ring, cnt), M, sub)

def bell(u): return exp(-u * u)

def dense(rows, k):
    out = []
    for i in range(len(rows) - 1):
        for j in range(k):
            t = j / k
            out.append(tuple(b + 0.5 * t * (c - a + t * (2*a - 5*b + 4*c - d + t * (3*(b - c) + d - a))) for a, b, c, d in zip(rows[max(0, i-1)], rows[i], rows[i+1], rows[min(i+2, len(rows)-1)])))
    return out + [rows[-1]]

def anime_lock(name, ctrl_pts, w_profile, d_profile, M, head_center=V((0, 0.04, 2.95)), ridge=0.14, sub=1):
    pts = [V(p) for p in dense([tuple(p) for p in ctrl_pts], 4)]
    prof = dense([(w, d) for w, d in zip(w_profile, d_profile)], 4)
    ws, ds = [r[0] for r in prof], [r[1] for r in prof]
    n_ring = 12; P, prev_side = [], None; cnt = len(pts)
    for i, p in enumerate(pts):
        tang = (pts[min(i + 1, cnt - 1)] - pts[max(i - 1, 0)]).normalized()
        out = (p - head_center); out.z *= 0.48
        out = out.normalized() if out.length > 1e-4 else V((0, -1, 0))
        side = tang.cross(out)
        side = side.normalized() if side.length > 1e-4 else (prev_side or V((1, 0, 0)))
        if prev_side and side.dot(prev_side) < 0: side = -side
        prev_side = side; out = side.cross(tang).normalized()
        w, d = max(0.0025, ws[i]), max(0.0018, ds[i])
        for j in range(n_ring):
            a = 2 * pi * j / n_ring; ca, sa = cos(a), sin(a)
            rad_out = d * (sa ** 0.85 + ridge * 0.30 * exp(-(ca / 0.48) ** 2) - 0.20 * (ca ** 2)) if sa >= 0 else d * 0.45 * sa - d * 0.14 * (ca ** 2)
            P.append(p + side * (w * ca) + out * rad_out)
    return mesh(name, P, links(n_ring, cnt), M, sub)

def patch(name, fn, M, N=40, K=8, sub=0):
    P = [fn(i / N, j / K) for j in range(K + 1) for i in range(N + 1)]
    F = [(b, b+1, b+N+2, b+N+1) for j in range(K) for i in range(N) for b in [j*(N+1)+i]]
    return mesh(name, P, F, M, sub)

def ring(name, x, y, z, w, d, r, M, tilt=0):
    return tube(name, [(x + w * sin(i * pi / 20), y - d * cos(i * pi / 20), z + tilt * cos(i * pi / 20)) for i in range(-1, 42)], r, M, 8, 1)

# 1. WARM 60yo GHIBLI MOTHER HEAD, KIND EYES, & LOVING SMILE
def headwarp(p, a):
    x, y, z = p
    u = abs(x)
    f = max(0.0, cos(a))
    p.y -= f * (
        0.072 * bell((u - 0.220) / 0.158) * bell((z - 2.675) / 0.128)
        - 0.030 * bell((u - 0.172) / 0.125) * bell((z - 2.852) / 0.105)
        + 0.020 * bell((z - 3.045) / 0.065)
        + 0.058 * bell(x / 0.062) * bell((z - 2.752) / 0.044)
        + 0.018 * bell(x / 0.048) * bell((z - 2.815) / 0.074)
        + 0.016 * bell((u - 0.040) / 0.028) * bell((z - 2.736) / 0.025)
        + 0.028 * bell(x / 0.114) * bell((z - 2.550) / 0.048)
    )
    h = z - (2.630 + 0.036 * (x / 0.116) ** 2)
    if y < 0 and u < 0.155:
        cupid = 1.0 - 0.22 * exp(-(x / 0.024) ** 2)
        p.y -= bell((x / 0.100) ** 2) * (0.015 * cupid * bell((h - 0.012) / 0.010) + 0.018 * bell((h + 0.015) / 0.013) - 0.010 * bell(h / 0.0050))

head_rows = [
    (2.470, 0.048, 0.056, -0.120),
    (2.502, 0.146, 0.174, -0.104),
    (2.575, 0.268, 0.286, -0.066),
    (2.678, 0.378, 0.378, -0.022),
    (2.798, 0.408, 0.414,  0.004),
    (2.938, 0.414, 0.430,  0.018),
    (3.095, 0.402, 0.424,  0.024),
    (3.235, 0.358, 0.382,  0.026),
    (3.350, 0.236, 0.252,  0.020),
    (3.405, 0.045, 0.050,  0.0),
]
face = loft('Ibu | face', dense(head_rows, 9), face_skin, headwarp, 112, 1)

col_attr = face.data.color_attributes.new(name='BlushCol', type='FLOAT_COLOR', domain='POINT')
base_c, blush_c = srgb('e8b08c'), srgb('de8274')
for i, v in enumerate(face.data.vertices):
    x, y, z = v.co
    w = 0.38 * bell((abs(x) - 0.222) / 0.110) * bell((z - 2.710) / 0.074) if y < -0.10 else 0.0
    col_attr.data[i].color = tuple(base_c[k] * (1 - w) + blush_c[k] * w for k in range(3)) + (1.0,)

B.context.view_layer.update()
facemap = BVHTree.FromObject(face, B.context.evaluated_depsgraph_get())
def surface(x, z):
    hit = facemap.ray_cast(V((x, -1.5, z)), V((0, 1.0, 0)))[0]
    return hit.y if hit else -0.35

loft('Neck', [(2.24, 0.152, 0.144), (2.38, 0.126, 0.122), (2.52, 0.126, 0.122), (2.64, 0.160, 0.144)], skin, n=32, sub=1)

for s in [-1, 1]:
    ear_c = V((s * 0.410, 0.012, 2.785))
    ball('EarShell', ear_c + V((s * 0.018, 0.004, 0.0)), (0.030, 0.060, 0.094), skin, rot=(0.06, -s * 0.10, -s * 0.44), n=20)
    ball('EarConcha', ear_c + V((s * 0.024, -0.004, -0.004)), (0.016, 0.036, 0.055), ear_inner_m, rot=(0.06, -s * 0.10, -s * 0.44), n=16)
    helix_pts, helix_r = [], []
    for k in range(21):
        u_e = k / 20; ang = 2.30 - 3.92 * u_e; cup_out = max(0.0, 0.36 + 0.64 * cos(ang - 0.15))
        helix_pts.append((s * (0.408 + 0.044 * cup_out), 0.010 + 0.060 * cos(ang), 2.788 + 0.090 * sin(ang)))
        helix_r.append(0.012 + 0.006 * sin(pi * u_e))
    tube('Ear | helix', helix_pts, helix_r, skin, 10, 1)

    # Warm gentle smiling mother eyes
    ex_c, ez_c = 0.166, 2.848
    ew, eh_up, eh_dn = 0.090, 0.058, 0.050
    def eyeY(x, z):
        a = (abs(x) - ex_c) / ew
        b = (z - ez_c - 0.002 * a) / (eh_up if z > ez_c + 0.002 * a else eh_dn)
        return surface(x, z) - 0.0014 - 0.020 * max(0.0, 1.0 - a*a - b*b)
    def globe(t, r):
        a, b = cos(2 * pi * t) * r, sin(2 * pi * t) * r
        x = s * ex_c + ew * a
        z = ez_c + 0.002 * s * a + b * (eh_up if b > 0 else eh_dn)
        return x, eyeY(x, z), z
    patch('Eye', lambda t, r: globe(1 - t, r), white, 44, 8)
    def clamped_disc(name, cx, cz, w, h, dep, m):
        def point(t, r):
            a = cx + w * r * cos(2 * pi * t); b = cz - h * r * sin(2 * pi * t)
            ua = max(-0.98, min(0.98, (a - s * ex_c) / ew))
            lim_up = ez_c + 0.002 * s * ua + eh_up * sqrt(max(0.0, 1.0 - ua * ua))
            lim_dn = ez_c + 0.002 * s * ua - eh_dn * sqrt(max(0.0, 1.0 - ua * ua))
            return a, eyeY(a, max(lim_dn + 0.002, min(lim_up - 0.002, b))) - dep, max(lim_dn + 0.002, min(lim_up - 0.002, b))
        patch(name, point, m, 36, 8)
    ix = s * 0.162
    clamped_disc('Iris rim', ix, ez_c + 0.004, 0.062, 0.064, 0.0010, dark)
    clamped_disc('Amber', ix, ez_c + 0.004, 0.056, 0.058, 0.0018, iris)
    clamped_disc('Amber low', ix, ez_c - 0.014, 0.042, 0.024, 0.0022, iris_low)
    clamped_disc('Pupil', ix, ez_c + 0.005, 0.032, 0.035, 0.0028, black)
    clamped_disc('Gleam', ix - 0.018, ez_c + 0.020, 0.012, 0.012, 0.0040, spark)

    tube('Upper lid', [globe(i / 48, 1.02) for i in range(25)], [0.003 + 0.011 * (sin(pi * i / 24) ** 0.85) for i in range(25)], dark, 8, 1)
    tube('Lower lid', [globe(0.5 + i / 48, 1.0) for i in range(25)], [0.002 + 0.003 * sin(pi * i / 24) for i in range(25)], skin, 8, 1)
    # Soft gentle laugh-line creases at outer eye corners & cheeks (warm 60yo character!)
    tube('LidCrease', [(s * (ex_c - 0.072 + 0.150 * (i/18)), surface(s * (ex_c - 0.072 + 0.150 * (i/18)), ez_c + 0.058 + 0.022 * sin(pi * i/18)) - 0.0025, ez_c + 0.058 + 0.022 * sin(pi * i/18)) for i in range(19)], [0.0014 + 0.0024 * sin(pi * i / 18) for i in range(19)], crease_m, 6, 1)
    tube('SmileLine', [(s * (0.145 + 0.022 * (i/8)), surface(s * (0.145 + 0.022 * (i/8)), 2.715 - 0.075 * (i/8)) - 0.0015, 2.715 - 0.075 * (i/8)) for i in range(9)], [0.0015 + 0.0022 * sin(pi * i / 8) for i in range(9)], crease_m, 6, 1)
    brow_pts = [(s * bx, surface(s * bx, bz) - 0.007, bz) for bx, bz in [(0.078, 2.996), (0.128, 3.018), (0.184, 3.020), (0.242, 3.004), (0.284, 2.982)]]
    tube('Brow', brow_pts, [0.009, 0.016, 0.017, 0.013, 0.004], brow_m, 8, 1)

def mouth_crease(t, r):
    u = 2 * t - 1; x = 0.118 * u
    z = 2.630 + 0.036 * u * u + (r - 0.5) * 0.007 * (1 - u*u) ** 0.5
    return x, surface(x, z) - 0.0016, z
patch('Smile crease', mouth_crease, mouth_line_m, 44, 4)

def lip_patch(t, r):
    u = 2 * t - 1; x = 0.096 * u
    z_center = 2.630 + 0.036 * (x / 0.118) ** 2
    return x, surface(x, z_center + (r - 0.52) * 0.024 * (1 - u*u) ** 0.65) - 0.0005, z_center + (r - 0.52) * 0.024 * (1 - u*u) ** 0.65
patch('Lip tint', lip_patch, lip_m, 40, 6)

# 2. WARM SILVER-STREAKED MOTHER HAIR SWEPT INTO A SOFT LOW GHIBLI BUN!
H_CENTER = V((0.0, 0.045, 2.96))
N_IA, N_IT = 96, 28
P_in = []
for i in range(N_IT):
    t = i / (N_IT - 1)
    for j in range(N_IA):
        a = 2 * pi * j / N_IA; sx, cy = sin(a), -cos(a)
        back_m = 1.0 / (1.0 + exp(-(cy - 0.08) / 0.07))
        low = 2.62 * back_m + (3.22 - 0.28 * (abs(sx) ** 1.6)) * (1.0 - back_m)
        z = low + (3.475 - low) * (t ** 0.85)
        br = sqrt(max(0.0004, 1.0 - min(1.0, (z - 2.97) / 0.508) ** 2)) if z >= 2.97 else 1.0 - 0.42 * (min(1.0, (2.97 - z) / 0.38) ** 1.35)
        P_in.append((0.468 * sx * br, 0.050 + 0.470 * cy * br + 0.042 * (t ** 2), z))
F_in = [(i*N_IA+j, i*N_IA+(j+1)%N_IA, (i+1)*N_IA+(j+1)%N_IA, (i+1)*N_IA+j) for i in range(N_IT - 1) for j in range(N_IA)]
F_in.append(tuple(range(N_IA * (N_IT - 1), N_IA * N_IT)))
inner_dome = mesh('Hair | base dome', P_in, F_in, hair, sub=1)
ib_mod = inner_dome.modifiers.new('BaseThick', 'SOLIDIFY'); ib_mod.thickness = 0.032; ib_mod.offset = -1.0

# Soft swept-back side waves + silver temple streaks converging into a cozy low chignon bun at the back nape!
for s in [-1, 1]:
    wave_pts = [(s * 0.04, -0.26, 3.38), (s * 0.25, -0.34, 3.24), (s * 0.43, -0.14, 3.04), (s * 0.46, 0.14, 2.86), (s * 0.22, 0.45, 2.74), (0.0, 0.52, 2.72)]
    anime_lock(f'MotherWave_{s}', wave_pts, [0.070, 0.115, 0.125, 0.115, 0.085, 0.040], [0.015, 0.028, 0.034, 0.030, 0.022, 0.014], hair, H_CENTER, ridge=0.14)
    # Graceful silver streaks at temples!
    silv_pts = [(s * 0.14, -0.28, 3.34), (s * 0.34, -0.26, 3.16), (s * 0.45, -0.06, 2.98), (s * 0.44, 0.20, 2.82), (s * 0.18, 0.46, 2.74)]
    anime_lock(f'SilverStreak_{s}', silv_pts, [0.032, 0.052, 0.054, 0.046, 0.022], [0.010, 0.020, 0.022, 0.018, 0.010], hair_silver, H_CENTER, ridge=0.12)

# Cozy low rounded Ghibli bun + ribbon tie at the nape!
ball('IbuBun', (0.0, 0.56, 2.74), (0.205, 0.175, 0.185), hair, n=26, sub=1)
ball('IbuBunSilver', (0.04, 0.59, 2.78), (0.145, 0.130, 0.135), hair_silver, n=20, sub=1)
ring('BunTie', 0.0, 0.46, 2.75, 0.155, 0.045, 0.020, bun_tie)

# 3. VILLAGE BLOUSE (CONTINUOUS COLLAR!), COZY PLUM CARDIGAN, LONG A-LINE SKIRT, & CREAM APRON
loft('Blouse', [(1.60, 0.285, 0.205, 0.0), (2.15, 0.275, 0.200, 0.0), (2.30, 0.226, 0.172, -0.01), (2.41, 0.150, 0.142, -0.015)], blouse, n=36, sub=1)
def mcollar_full(t, r):
    a = -pi + 2.0 * pi * t
    w = 0.142 * (1.0 - 0.58 * exp(-(a / 0.22) ** 2)) * (0.50 + 0.50 * (0.5 + 0.5 * cos(a)))
    rx, ry = 0.144 + w * r, 0.140 + w * r
    return (rx * sin(a), -ry * cos(a) - 0.012, 2.428 - 0.068 * r * max(0.25, cos(a * 0.65)) - 0.012 * r)
pc = patch('MotherCollar', mcollar_full, blouse, 64, 6, sub=1)
pc_m = pc.modifiers.new('CollarThick', 'SOLIDIFY'); pc_m.thickness = 0.013; pc_m.offset = 0.55

# Cozy warm plum knit cardigan (slightly softer, maternal silhouette)
def cardi_base(a, t):
    ang = 0.36 + (2 * pi - 0.72) * a
    z = 1.40 + 0.96 * t - 0.052 * (t ** 2) * (sin(ang) ** 2)
    slope = 1.0 - 0.54 * (max(0.0, (t - 0.70) / 0.30) ** 1.8)
    rx = (0.415 - 0.015 * sin(pi * t)) * slope
    ry = (0.308 - 0.014 * sin(pi * t)) * (1.0 - 0.38 * (max(0.0, (t - 0.70) / 0.30) ** 1.8))
    return (rx * sin(ang), -ry * cos(ang), z)

N_CA, N_CT = 96, 26
c_obj = mesh('CardiganBody', [cardi_base(i / N_CA, j / N_CT) for j in range(N_CT + 1) for i in range(N_CA + 1)],
             [(j*(N_CA+1)+i, j*(N_CA+1)+i+1, (j+1)*(N_CA+1)+i+1, (j+1)*(N_CA+1)+i) for j in range(N_CT) for i in range(N_CA)], cardigan, 1)
c_mod = c_obj.modifiers.new('CardiThick', 'SOLIDIFY'); c_mod.thickness = 0.036; c_mod.offset = 0.5
for bz in [1.56, 1.78, 2.00, 2.20]:
    bp = V(cardi_base(0.0, (bz - 1.40) / 0.96))
    ball('CardiBtn', bp + V((-0.012, -0.022, 0.0)), (0.018, 0.009, 0.018), btn_m, n=12)

# Long cozy village A-line skirt (reaches mid-calf z=0.62, draped pleats, thigh-blended skinning!)
def skirt_fn(a, t):
    flare = (1 - t) ** 1.15
    pleat = 0.038 * sin(8 * a + 0.2) * ((1 - t) ** 1.05) + 0.016 * cos(16 * a) * ((1 - t) ** 1.25)
    z = 0.62 + 1.01 * t + 0.010 * cos(8 * a + 0.2) * (1 - t)
    rx = 0.312 + 0.265 * flare + pleat
    ry = 0.232 + 0.250 * flare + pleat * 0.88
    return (rx * sin(a), -ry * cos(a), z)
sk = mesh('PleatedSkirt', [skirt_fn(i * pi / 64, j / 24) for j in range(25) for i in range(128)], links(128, 25)[:-2], skirt_m, 1)
sk_mod = sk.modifiers.new('SkirtThick', 'SOLIDIFY'); sk_mod.thickness = 0.014; sk_mod.offset = -0.5

# Cozy warm cream linen waist apron over the front of the skirt!
def apron_fn(u, v):
    ang = (2.0 * u - 1.0) * 1.05
    t_sk = 0.26 + v * 0.74
    sx, sy, sz = skirt_fn(ang, t_sk)
    return (sx * 1.045, sy * 1.045 - 0.014, sz)
ap = patch('Apron', apron_fn, apron_m, 40, 14, sub=1)
ap_mod = ap.modifiers.new('ApronThick', 'SOLIDIFY'); ap_mod.thickness = 0.012; ap_mod.offset = 0.6
ring('ApronWaist', 0.0, 0.0, 1.615, 0.328, 0.248, 0.022, apron_m)

# 4. SLEEVES, ANATOMICAL 5-FINGER HANDS, LEGS, SOCKS, & COMFY VILLAGE SHOES
def build_anatomical_hand(s):
    wrist_p = V((s * 0.880, -0.026, 1.402))
    w_ax = V((s * 0.53, -0.045, -0.845)).normalized()
    b_raw = V((s * 0.82, -0.22, 0.52)).normalized()
    b_ax = (b_raw - w_ax * b_raw.dot(w_ax)).normalized()
    sp_ax = b_ax.cross(w_ax).normalized()
    if sp_ax.y < 0: sp_ax = -sp_ax
    def hpt(u_len, sp, bk): return wrist_p + w_ax * u_len + sp_ax * sp + b_ax * bk
    palm_slices = [(-0.025, 0.039, 0.035, 0, 0), (0.010, 0.045, 0.033, -0.002, 0), (0.042, 0.055, 0.030, -0.004, -0.001),
                   (0.074, 0.057, 0.026, 0.001, -0.001), (0.096, 0.055, 0.022, 0.002, -0.001), (0.106, 0.045, 0.015, 0.002, -0.001)]
    n_p = 32
    P_palm = [hpt(u_l, csp + math.copysign(abs(cos(2*pi*i/n_p))**0.74, cos(2*pi*i/n_p))*hw, cbk + math.copysign(abs(sin(2*pi*i/n_p))**0.82, sin(2*pi*i/n_p))*ht + (-0.005*(cos(2*pi*i/n_p)**2) if u_l>0.045 else 0)) for u_l, hw, ht, csp, cbk in palm_slices for i in range(n_p)]
    palm_obj = mesh('Palm', P_palm, links(n_p, len(palm_slices)), skin, sub=0)
    hand_parts = [palm_obj, round_capsule_tube('Thenar', [hpt(0.020, -0.030, -0.004), hpt(0.044, -0.054, -0.006), hpt(0.064, -0.074, -0.007)], [0.025, 0.026, 0.021], skin, n=14)]
    for sp0, u0, flen, splay_deg, rb, rm, rt, curl in [(-0.044, 0.096, 0.088, -5.0, 0.014, 0.013, 0.0115, 0.018), (-0.015, 0.100, 0.098, -1.2, 0.0146, 0.0136, 0.012, 0.020), (0.015, 0.097, 0.090, 2.8, 0.014, 0.013, 0.0115, 0.021), (0.043, 0.091, 0.074, 7.5, 0.0128, 0.0118, 0.0105, 0.019)]:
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
    piece('Sleeve', [(1.46, 0.112, 0.112, -0.021, 0.838), (1.58, 0.140, 0.142, -0.014, 0.750), (1.68, 0.156, 0.158, -0.008, 0.675), (1.92, 0.158, 0.160, 0.0, 0.535), (2.14, 0.168, 0.170, 0.0, 0.405), (2.28, 0.144, 0.154, 0.0, 0.295), (2.34, 0.090, 0.112, 0.0, 0.215)], cardigan, n=40, sub=1)
    piece('Cuff', [(1.385, 0.090, 0.090, -0.026, 0.880), (1.415, 0.102, 0.102, -0.024, 0.864), (1.455, 0.114, 0.114, -0.022, 0.842), (1.495, 0.116, 0.116, -0.020, 0.822)], cardigan_trim, n=36, sub=1)
    build_anatomical_hand(s)

    piece('Thigh', [(0.36, 0.092, 0.098, 0.004, 0.230), (0.64, 0.120, 0.130, 0.012, 0.222), (0.86, 0.116, 0.124, -0.008, 0.216), (1.10, 0.148, 0.156, -0.004, 0.204), (1.48, 0.164, 0.172, 0.0, 0.172)], skin, n=32, sub=1)
    piece('Sock', [(0.22, 0.100, 0.104, 0.002, 0.230), (0.36, 0.112, 0.116, 0.003, 0.228), (0.50, 0.116, 0.120, 0.004, 0.226)], sock_m, n=32, sub=1)
    piece('Boot sole', [(0.000, 0.140, 0.264, -0.068, 0.230), (0.048, 0.156, 0.284, -0.068, 0.230), (0.064, 0.148, 0.276, -0.068, 0.230)], sole, n=36, sub=1)
    piece('Boot leather', [(0.058, 0.148, 0.274, -0.068, 0.230), (0.120, 0.150, 0.268, -0.064, 0.230), (0.185, 0.132, 0.216, -0.032, 0.230), (0.265, 0.116, 0.136, 0.002, 0.230), (0.300, 0.118, 0.134, 0.002, 0.230)], shoe, n=36, sub=1)

# 5. BAKE, 17-BONE RIG, BLINK/SMILE MORPHS, GLB EXPORT
SCALE = 0.465  # ~1.62m warm maternal height beside 1.76m Raka!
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

A = B.data.armatures.new('IbuRig')
rig = B.data.objects.new('Ibu', A)
S.collection.objects.link(rig)
B.context.view_layer.objects.active = rig
B.ops.object.mode_set(mode='EDIT')

def bone(name, p, parent=None):
    j = A.edit_bones.new(name)
    j.head = V(p) * SCALE
    j.tail = j.head + V((0, 0, 0.064))
    if parent: j.parent = A.edit_bones[parent]

bone('hips', (0, 0, 1.48))
bone('spine', (0, 0, 1.76), 'hips')
bone('head', (0, 0, 2.48), 'spine')
for s, L in [(-1, 'L'), (1, 'R')]:
    bone('thigh' + L, (s * 0.19, 0, 1.48), 'hips')
    bone('shin' + L, (s * 0.22, -0.01, 0.80), 'thigh' + L)
    bone('foot' + L, (s * 0.23, 0, 0.16), 'shin' + L)
    bone('arm' + L, (s * 0.34, 0, 2.24), 'spine')
    bone('elbow' + L, (s * 0.60, 0, 1.84), 'arm' + L)
    bone('hand' + L, (s * 0.88, -0.03, 1.40), 'elbow' + L)
    bone('brow' + L, (s * 0.18, -0.38, 3.01), 'head')

B.ops.object.mode_set(mode='OBJECT')

def blend(z, lo, hi, a, b):
    t = max(0.0, min(1.0, (z - lo) / (hi - lo)))
    t = t * t * (3 - 2 * t)
    return [(a, 1 - t), (b, t)]

eyes = ('Eye', 'Iris rim', 'Amber', 'Amber low', 'Pupil', 'Gleam', 'Upper lid', 'Lower lid', 'LidCrease')
torso_parts = ('Blouse', 'MotherCollar', 'CardiganBody', 'CardiBtn', 'ApronWaist')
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
        if name == 'Thigh':
            w = blend(z, 0.65, 0.96, 'shin' + L, 'thigh' + L) if z < 1.20 else blend(z, 1.28, 1.56, 'thigh' + L, 'hips')
        elif name == 'Sock':
            w = blend(z, 0.24, 0.42, 'foot' + L, 'shin' + L) if z < 0.44 else [('shin' + L, 1.0)]
        elif name in ('PleatedSkirt', 'Apron'):
            if z > 1.56:
                w = blend(z, 1.56, 1.66, 'hips', 'spine')
            else:
                lt = max(0.0, min(1.0, (1.56 - z) / 0.38)); lt = lt * lt * (3.0 - 2.0 * lt)
                w_leg = 0.94 * lt
                u_r = max(0.0, min(1.0, (x + 0.14) / 0.28)); u_r = u_r * u_r * (3.0 - 2.0 * u_r)
                w = [('hips', 1.0 - w_leg), ('thighL', w_leg * (1.0 - u_r)), ('thighR', w_leg * u_r)]
        elif name.startswith('Boot'):
            w = blend(z, 0.24, 0.42, 'foot' + L, 'shin' + L) if z > 0.24 else [('foot' + L, 1.0)]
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
    if name == 'Ibu | face': face_mesh = o

B.context.view_layer.objects.active = face_mesh
B.ops.object.join()
body = face_mesh; body.name = 'IbuBody'; body.parent = rig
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
        blink.data[v.index].co.z = (2.848 + 0.010 * (1.0 - ((abs(x) - 0.166) / 0.096) ** 2) + (z - 2.848) * 0.036) * SCALE
        blink.data[v.index].co.y += 0.003
    if y < -0.22 and 2.50 < z < 2.74:
        smile.data[v.index].co.z += 0.014 * exp(-((z - 2.630) / 0.038) ** 2 - ((abs(x) - 0.118) / 0.052) ** 2)
blink.value = 0.0; smile.value = 0.0; body.active_shape_key_index = 0; body.data.update()

BLEND_OUT.parent.mkdir(parents=True, exist_ok=True)
GLB_OUT.parent.mkdir(parents=True, exist_ok=True)
B.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT))
B.ops.object.select_all(action='SELECT')
B.ops.export_scene.gltf(filepath=str(GLB_OUT), export_format='GLB', export_yup=True, export_apply=False, export_skins=True, export_morph=True)

S.render.engine = 'CYCLES'; S.cycles.samples = 18; S.cycles.use_denoising = True; S.cycles.max_bounces = 4
S.render.resolution_x = 1280; S.render.resolution_y = 820
S.world = B.data.worlds.new('StudioWhite'); S.world.use_nodes = True
S.world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.93, 0.93, 0.94, 1.0)
S.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.92
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
for dx, rz in [(0.0, 0.0), (1.16, -pi / 2), (2.32, pi)]:
    if dx == 0.0: rig.location = (-1.16, 0, 0); continue
    dup = body.copy(); dup.data = body.data; dup.parent = None; dup.modifiers.clear()
    dup.location = (-1.16 + dx, 0, 0); dup.rotation_euler = (0, 0, rz); S.collection.objects.link(dup)
B.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0))
B.context.object.data.materials.append(mat('StudioFloor', 'f3f3f5', 0.88))
def aim(o, p): o.rotation_euler = (V(p) - o.location).to_track_quat('-Z', 'Y').to_euler()
for pos, pw, col in [((-2.4, -3.5, 3.8), 310, (1, 0.96, 0.90)), ((2.6, -2.5, 2.8), 150, (0.94, 0.97, 1.0)), ((0, 3.2, 3.2), 200, (1, 0.95, 0.88))]:
    B.ops.object.light_add(type='AREA', location=pos); o = B.context.object; o.data.energy = pw; o.data.size = 4.0; o.data.color = col; aim(o, (0, 0, 0.85))
B.ops.object.camera_add(); cam = B.context.object; S.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 3.55; cam.location = (0, -4.5, 0.82); aim(cam, (0, 0, 0.80))
S.render.filepath = str(PREVIEW_OUT); B.ops.render.render(write_still=True)
print(f"Exported {GLB_OUT} & {PREVIEW_OUT}")
