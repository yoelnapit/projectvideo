"""Compose real photo-scanned Poly Haven CC0 PBR texture sets for Bento-V9.1:
  - CRITICAL FIX: load ALL nor_gl.png & rough.png with colorspace='Non-Color'
    (fixes tilted fake normals [0.22,0.22,0.96] that caused dark arms & glossy denim hem!)
  - Beanie: real knitted_fleece + chunky 24-col fisherman rib + sculpted 2-ply V-stitch knit loops + lint
  - Label: clean woven oat canvas cuff patch with delicate border stitch
  - Sweater: real knitted_fleece tinted rich matte charcoal-black (0.88-0.98)
  - Sweater rib: knitted_fleece + tight 1x1 vertical rib (matte 0.88-0.98)
  - Denim leg (non-tiled full-leg UV): NATIVE 1K real denim_fabric_04 (visible cotton slubs & twill!)
    graded to authentic heavily worn vintage indigo blue, zero center seam, ultra-matte 0.90-0.99!
  - Boot leather: real seamless brown_leather tinted rich obsidian-black (roughness 0.38-0.68)
  - Boot sole & lace & sock: matte vulcanized rubber, braided waxed cotton, real knitted_fleece oat sock!
"""
from pathlib import Path
import numpy as np
import bpy

HERE = Path(__file__).resolve().parent
PH = HERE / "polyhaven"
OUT = HERE / "textures"
OUT.mkdir(parents=True, exist_ok=True)


def load_img_arr(rel_path: str, size: int = 1024, colorspace: str = "sRGB") -> np.ndarray:
    img = bpy.data.images.load(str(PH / rel_path), check_existing=False)
    img.colorspace_settings.name = colorspace
    if img.size[0] != size or img.size[1] != size:
        img.scale(size, size)
    arr = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(arr)
    bpy.data.images.remove(img)
    return arr.reshape(size, size, 4)[..., :3]


def save_rgb(name: str, arr: np.ndarray, colorspace: str = "sRGB"):
    h, w, _ = arr.shape
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[..., :3] = np.clip(arr, 0.0, 1.0)
    img = bpy.data.images.new(name, width=w, height=h, alpha=False)
    img.colorspace_settings.name = colorspace
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = str(OUT / name)
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)
    print(f"Saved {name} ({w}x{h})")


def pack_mr(rough: np.ndarray, metal: float = 0.0) -> np.ndarray:
    return np.stack([np.ones_like(rough), np.clip(rough, 0.0, 1.0), np.full_like(rough, metal)], axis=-1).astype(np.float32)


def height_to_normal(height: np.ndarray, strength: float = 3.0) -> np.ndarray:
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5 * strength
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5 * strength
    nx, ny, nz = -dx, -dy, np.ones_like(height)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    return np.clip(np.stack([nx * inv * 0.5 + 0.5, ny * inv * 0.5 + 0.5, nz * inv * 0.5 + 0.5], axis=-1), 0.0, 1.0).astype(np.float32)


def blend_normals_rnm(n1: np.ndarray, n2: np.ndarray, w2: float = 1.0) -> np.ndarray:
    """Blend two OpenGL tangent-space normal maps cleanly (expects Non-Color [0..1] centered at 0.5!)."""
    a = n1 * 2.0 - 1.0
    b = n2 * 2.0 - 1.0
    b[..., 0] *= w2
    b[..., 1] *= w2
    out = np.stack([a[..., 0] + b[..., 0], a[..., 1] + b[..., 1], a[..., 2] * np.maximum(0.2, b[..., 2])], axis=-1)
    inv = 1.0 / np.sqrt(np.sum(out * out, axis=-1, keepdims=True) + 1e-8)
    return np.clip(out * inv * 0.5 + 0.5, 0.0, 1.0).astype(np.float32)


def tile_fbm(h: int, w: int, seed: int, octaves: int = 4, base_freq: int = 4) -> np.ndarray:
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    u, v = xx / w, yy / h
    acc = np.zeros((h, w), dtype=np.float32)
    amp, norm = 0.5, 0.0
    for o in range(octaves):
        f = base_freq * (2 ** o)
        gh, gw = max(2, min(h, f)), max(2, min(w, f))
        grid = rng.random((gh, gw), dtype=np.float32)
        fx, fy = u * gw, v * gh
        ix = np.floor(fx).astype(np.int32) % gw
        iy = np.floor(fy).astype(np.int32) % gh
        tx, ty = fx - np.floor(fx), fy - np.floor(fy)
        tx = tx * tx * (3.0 - 2.0 * tx)
        ty = ty * ty * (3.0 - 2.0 * ty)
        ix1, iy1 = (ix + 1) % gw, (iy + 1) % gh
        n = grid[iy, ix] * (1 - tx) * (1 - ty) + grid[iy, ix1] * tx * (1 - ty) + grid[iy1, ix] * (1 - tx) * ty + grid[iy1, ix1] * tx * ty
        acc += amp * n
        norm += amp
        amp *= 0.5
    return acc / max(norm, 1e-6)


def tile2x2(arr: np.ndarray) -> np.ndarray:
    small = arr[::2, ::2]
    return np.tile(small, (2, 2, 1))


def lum(rgb: np.ndarray) -> np.ndarray:
    return rgb[..., 0] * 0.299 + rgb[..., 1] * 0.587 + rgb[..., 2] * 0.114


def make_knits(size: int = 1024):
    """Real Poly Haven knitted_fleece photo-scan for Sweater, Sweater Rib, Beanie, and Oat Sock!"""
    kf_diff = load_img_arr("knitted_fleece/diff.png", size, "sRGB")
    kf_nor = load_img_arr("knitted_fleece/nor_gl.png", size, "Non-Color")
    kf_rgh = load_img_arr("knitted_fleece/rough.png", size, "Non-Color")[..., 0]
    kf_l = lum(kf_diff)
    kf_l_norm = (kf_l - kf_l.min()) / max(1e-5, kf_l.max() - kf_l.min())

    kf_l_fine = tile2x2(kf_l_norm[..., None])[..., 0]
    kf_nor_fine = tile2x2(kf_nor)

    noise = tile_fbm(size, size, 12, octaves=4, base_freq=8)
    heather = tile_fbm(size, size, 13, octaves=3, base_freq=40)

    # 1) SWEATER: rich matte charcoal-black interlocking knit (linear values -> readable knit detail even full-body!)
    sw_lo = np.array([0.025, 0.026, 0.032], dtype=np.float32)
    sw_hi = np.array([0.118, 0.122, 0.138], dtype=np.float32)
    t_sw = np.clip(0.14 + 0.78 * kf_l_norm + 0.16 * (heather - 0.5) + 0.10 * (noise - 0.5), 0.0, 1.0)
    sw_alb = sw_lo + (sw_hi - sw_lo) * t_sw[..., None]
    sw_rgh = np.clip(0.89 + 0.09 * kf_rgh - 0.04 * kf_l_norm, 0.87, 0.99)
    save_rgb("sweater_albedo.png", sw_alb, "sRGB")
    save_rgb("sweater_normal.png", kf_nor, "Non-Color")
    save_rgb("sweater_mr.png", pack_mr(sw_rgh, 0.0), "Non-Color")

    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    u, v = xx / size, yy / size

    # 2) SWEATER RIB (1x1 collar/cuff/hem): real knit photo + crisp vertical rib relief
    rib_s = np.power(0.5 + 0.5 * np.cos(u * 38.0 * 2.0 * np.pi), 0.74)
    rib_n = height_to_normal(rib_s, 3.6)
    t_rb = np.clip(0.12 + 0.44 * rib_s + 0.44 * kf_l_fine * (0.45 + 0.55 * rib_s), 0.0, 1.0)
    rb_alb = sw_lo * 0.90 + (sw_hi * 0.98 - sw_lo * 0.90) * t_rb[..., None]
    rb_rgh = np.clip(0.90 + 0.08 * (1.0 - rib_s), 0.87, 0.99)
    save_rgb("sweater_rib_albedo.png", rb_alb, "sRGB")
    save_rgb("sweater_rib_normal.png", blend_normals_rnm(rib_n, kf_nor_fine, 0.75), "Non-Color")
    save_rgb("sweater_rib_mr.png", pack_mr(rb_rgh, 0.0), "Non-Color")

    # 3) BEANIE (Chunky fisherman rib watch cap):
    #    24 bold vertical columns x sculpted 2-ply diagonal V-stitch wool loops + real knitted_fleece fuzz!
    bn_cols = 24.0
    bn_rows = 46.0
    col_p = (u * bn_cols) % 1.0
    row_p = (v * bn_rows) % 1.0
    # Rounded plush rib column envelope (bright round ridges, soft deep purl valleys)
    d_col = (col_p - 0.5) * 2.0  # -1..+1 across one rib
    rib_profile = np.clip(1.0 - d_col * d_col, 0.0, 1.0)
    rib_round = np.power(rib_profile, 0.62)

    # Real 2-ply knit V-stitch chevrons running UP each chunky column!
    left_leg = np.exp(-(((d_col + 0.34) / 0.25) ** 2))
    right_leg = np.exp(-(((d_col - 0.34) / 0.25) ** 2))
    v_phase_l = (row_p + 0.55 * (d_col + 0.34)) % 1.0
    v_phase_r = (row_p - 0.55 * (d_col - 0.34)) % 1.0
    # Rounded yarn strand height along each leg of the V-stitch
    strand_l = np.sin(v_phase_l * np.pi) * left_leg
    strand_r = np.sin(v_phase_r * np.pi) * right_leg
    # Subtle micro-twist ply grooves along the wool yarn strand
    ply_l = 0.82 + 0.18 * np.sin((v_phase_l * 4.0 + d_col * 3.0) * 2.0 * np.pi)
    ply_r = 0.82 + 0.18 * np.sin((v_phase_r * 4.0 - d_col * 3.0) * 2.0 * np.pi)
    v_stitch = np.maximum(strand_l * ply_l, strand_r * ply_r)

    # Subtle recessed horizontal purl bumps in valleys between ribs
    valley = 1.0 - np.power(rib_profile, 0.45)
    purl = valley * (0.5 + 0.5 * np.sin(row_p * 2.0 * np.pi)) * 0.45

    bn_height = np.clip(0.48 * rib_round + 0.52 * v_stitch * (0.45 + 0.55 * rib_round) + purl, 0.0, 1.0)
    bn_n = blend_normals_rnm(height_to_normal(bn_height, 5.8), kf_nor, 0.60)

    bn_lo = np.array([0.022, 0.023, 0.029], dtype=np.float32)
    bn_hi = np.array([0.128, 0.133, 0.152], dtype=np.float32)
    lint = (tile_fbm(size, size, 19, octaves=3, base_freq=76) > 0.81).astype(np.float32)
    t_bn = np.clip(0.06 + 0.64 * bn_height + 0.28 * kf_l_norm * (0.35 + 0.65 * rib_round) + 0.12 * (noise - 0.5), 0.0, 1.0)
    bn_alb = bn_lo + (bn_hi - bn_lo) * t_bn[..., None] + lint[..., None] * np.array([0.024, 0.025, 0.030], dtype=np.float32)
    bn_rgh = np.clip(0.96 - 0.09 * bn_height + 0.04 * kf_rgh, 0.87, 0.99)
    save_rgb("beanie_albedo.png", bn_alb, "sRGB")
    save_rgb("beanie_normal.png", bn_n, "Non-Color")
    save_rgb("beanie_mr.png", pack_mr(bn_rgh, 0.0), "Non-Color")

    # 4) OAT SOCK: warm oatmeal knit photo-scan + subtle vertical sock rib
    sk_rib = np.power(0.5 + 0.5 * np.cos(u * 30.0 * 2.0 * np.pi), 0.78)
    sk_lo = np.array([0.22, 0.185, 0.145], dtype=np.float32)
    sk_hi = np.array([0.52, 0.455, 0.365], dtype=np.float32)
    t_sk = np.clip(0.16 + 0.42 * sk_rib + 0.42 * kf_l_fine, 0.0, 1.0)
    save_rgb("sock_albedo.png", sk_lo + (sk_hi - sk_lo) * t_sk[..., None], "sRGB")
    save_rgb("sock_normal.png", blend_normals_rnm(height_to_normal(sk_rib, 3.0), kf_nor_fine, 0.75), "Non-Color")
    save_rgb("sock_mr.png", pack_mr(np.clip(0.91 + 0.06 * (1.0 - sk_rib), 0.88, 0.99), 0.0), "Non-Color")


def make_label(w: int = 1024, h: int = 512):
    """Woven oat duck-canvas cuff patch featuring crisp small 'tiredfolks' wordmark + fine border stitch."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    u, v = xx / w, yy / h
    warp = 0.5 + 0.5 * np.sin(u * 210.0 * 2.0 * np.pi)
    weft = 0.5 + 0.5 * np.sin(v * 105.0 * 2.0 * np.pi)
    weave = 0.52 * warp + 0.48 * weft
    noise = tile_fbm(h, w, 108, octaves=4, base_freq=8)
    edge_ao = np.clip(
        np.minimum(np.minimum(u / 0.08, (1.0 - u) / 0.08), np.minimum(v / 0.14, (1.0 - v) / 0.14)),
        0.0,
        1.0,
    )
    edge_ao = 0.78 + 0.22 * edge_ao

    oat_hi = np.array([0.56, 0.48, 0.36], dtype=np.float32)
    oat_lo = np.array([0.36, 0.30, 0.22], dtype=np.float32)
    albedo = (oat_lo + (oat_hi - oat_lo) * (0.35 + 0.40 * weave + 0.25 * noise)[..., None]) * edge_ao[..., None]

    # Delicate fine stitched border frame
    tb = ((np.abs(v - 0.105) < 0.011) | (np.abs(v - 0.895) < 0.011)) & (u > 0.048) & (u < 0.952) & ((u * 42.0) % 1.0 < 0.50)
    lr = ((np.abs(u - 0.048) < 0.0058) | (np.abs(u - 0.952) < 0.0058)) & (v > 0.105) & (v < 0.895) & ((v * 20.0) % 1.0 < 0.50)
    stitch = tb | lr
    albedo[stitch] = np.array([0.10, 0.075, 0.052], dtype=np.float32)

    # Subtle woven rule lines framing the wordmark
    rule_t = (np.abs(v - 0.295) < 0.0042) & (u > 0.13) & (u < 0.87)
    rule_b = (np.abs(v - 0.705) < 0.0042) & (u > 0.13) & (u < 0.87)
    rules = rule_t | rule_b
    albedo[rules] = albedo[rules] * 0.42 + np.array([0.070, 0.052, 0.036], dtype=np.float32) * 0.58

    # Load crisp PIL-rendered 'tiredfolks' mask (Blender pixels are bottom-up, matches v=0 bottom!)
    mask_path = OUT / "label_text_mask.png"
    m_img = bpy.data.images.load(str(mask_path), check_existing=False)
    m_img.colorspace_settings.name = "Non-Color"
    if m_img.size[0] != w or m_img.size[1] != h:
        m_img.scale(w, h)
    m_arr = np.empty(w * h * 4, dtype=np.float32)
    m_img.pixels.foreach_get(m_arr)
    bpy.data.images.remove(m_img)
    text_alpha = np.clip(m_arr.reshape(h, w, 4)[..., 0], 0.0, 1.0)

    thread_mod = 0.86 + 0.14 * weave
    ink_col = np.array([0.032, 0.025, 0.020], dtype=np.float32)
    albedo = albedo * (1.0 - text_alpha[..., None] * 0.94) + (ink_col * thread_mod[..., None]) * (text_alpha[..., None] * 0.94)

    save_rgb("label_albedo.png", albedo, "sRGB")
    height = 0.45 * weave + stitch.astype(np.float32) * 0.40 + rules.astype(np.float32) * 0.14 + text_alpha * 0.34
    save_rgb("label_normal.png", height_to_normal(height, 2.5), "Non-Color")
    rough = np.clip(0.92 - 0.14 * text_alpha - 0.05 * stitch.astype(np.float32) + 0.03 * (noise - 0.5), 0.72, 0.97)
    save_rgb("label_mr.png", pack_mr(rough, 0.0), "Non-Color")


def make_worn_denim(size: int = 1024):
    """REAL photo-scanned Poly Haven denim_fabric_04 at NATIVE 1K scale (crisp slubs & twill grain!).
    ZERO center stripe, authentic heavily worn vintage indigo blue, ULTRA-MATTE cotton (0.90-0.99).
    u = angle around leg (0.0 & 1.0 = back seam, 0.5 = center FRONT of leg)
    v = height from bottom hem (0.0 = straight chain-stitched hem, 1.0 = upper thigh/hip)
    """
    d4_diff = load_img_arr("denim_fabric_04/diff.png", size, "sRGB")
    d4_nor = load_img_arr("denim_fabric_04/nor_gl.png", size, "Non-Color")

    # Smooth low-freq mottle from multi-octave periodic FBM (ZERO tiling seam lines!)
    noise_m = tile_fbm(size, size, 408, octaves=5, base_freq=5)
    noise_macro = tile_fbm(size, size, 405, octaves=4, base_freq=4)
    warp_w = tile_fbm(size, size, 412, octaves=4, base_freq=6)

    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    u = xx / size
    v = yy / size

    # Authentic worn indigo macro wear pools (narrower & richer than pale grey V9.0!)
    front = np.exp(-(((u - 0.50) / 0.21) ** 2))
    back = np.exp(-(((np.minimum(u, 1.0 - u)) / 0.22) ** 2))
    thigh_fade = front * np.exp(-(((v - 0.63) / 0.24) ** 2)) * 0.92
    knee_fade = front * np.exp(-(((v - 0.37) / 0.14) ** 2)) * 0.85
    shin_fade = front * np.exp(-(((v - 0.17) / 0.12) ** 2)) * 0.34
    seat_fade = back * np.exp(-(((v - 0.78) / 0.17) ** 2)) * 0.62

    # Natural subtle lap whiskers (visible right below sweater hem!)
    whisker_env = np.exp(-(((v - 0.76) / 0.11) ** 2)) * np.exp(-(((u - 0.50) / 0.27) ** 2)) * (0.45 + 0.55 * warp_w)
    whisker_arc = v + 0.15 * np.abs(u - 0.50)
    whisker_lines = np.power(0.5 + 0.5 * np.sin((whisker_arc * 36.0 + 1.9 * noise_m) * np.pi), 6.0)
    whiskers = whisker_env * whisker_lines * 0.58

    # Subtle behind-the-knee honeycombs
    hc_env = back * np.exp(-(((v - 0.44) / 0.13) ** 2)) * (0.40 + 0.60 * warp_w)
    hc_arc = v - 0.12 * np.abs(np.minimum(u, 1.0 - u))
    hc_lines = np.power(0.5 + 0.5 * np.sin((hc_arc * 42.0 + 1.7 * noise_m) * np.pi), 6.0)
    honeycombs = hc_env * hc_lines * 0.54

    # Soft ankle stacking creases near hem
    stack_env = np.exp(-(((v - 0.11) / 0.08) ** 2)) * (0.45 + 0.55 * warp_w)
    stack_lines = np.power(0.5 + 0.5 * np.sin((v * 50.0 + 2.2 * noise_m) * np.pi), 5.0)
    stacking = stack_env * stack_lines * 0.44

    # Subtle worn hem roping right along chain-stitched edge (no dark shadow band!)
    hem_wear = np.exp(-((v / 0.024) ** 2)) * (0.40 + 0.60 * (0.5 + 0.5 * np.sin(u * 58.0 + 3.0 * noise_m)))

    fade = np.clip(
        0.16
        + 0.48 * thigh_fade
        + 0.42 * knee_fade
        + 0.18 * shin_fade
        + 0.28 * seat_fade
        + 0.30 * whiskers
        + 0.24 * honeycombs
        + 0.20 * stacking
        + 0.42 * hem_wear
        + 0.22 * (noise_m - 0.5)
        + 0.14 * (noise_macro - 0.5),
        0.0,
        1.0,
    )

    # LINEAR color grading grounded directly on real Poly Haven denim_fabric_04 photo!
    # Preserves crisp visible cotton slubs & twill grain -> authentic heavily worn mid-vintage washed indigo!
    base = d4_diff * 1.18
    deep_indigo = np.array([0.036, 0.068, 0.128], dtype=np.float32)   # rich dark indigo seams
    faded_indigo = np.array([0.40, 0.50, 0.62], dtype=np.float32)     # authentic heavily worn vintage fade!
    low_t = np.clip((0.36 - fade) / 0.36, 0.0, 1.0)[..., None]
    hi_t = np.clip((fade - 0.26) / 0.74, 0.0, 1.0)[..., None]
    albedo = base * (1.0 - 0.48 * low_t) + deep_indigo * (0.48 * low_t)
    albedo = albedo * (1.0 - 0.68 * hi_t) + faded_indigo * (0.68 * hi_t)

    # Subtle authentic worn dusty cast
    dust = np.clip(noise_macro * 0.50 + 0.18 * knee_fade, 0.0, 1.0)[..., None]
    albedo = albedo * (1.0 - 0.08 * dust) + np.array([0.28, 0.25, 0.20], dtype=np.float32) * (0.08 * dust)

    # Fine muted tobacco-gold side felled seam & bottom chain-stitched hem line
    side_seam = (np.abs(u - 0.25) < 0.0020) | (np.abs(u - 0.75) < 0.0020)
    seam_fold = np.exp(-(((u - 0.25) / 0.010) ** 2)) + np.exp(-(((u - 0.75) / 0.010) ** 2))
    albedo *= (1.0 - 0.14 * np.clip(seam_fold, 0.0, 1.0)[..., None])
    stitch_dash_v = ((v * 185.0) % 1.0) < 0.56
    hem_line = np.abs(v - 0.032) < 0.0024
    stitch_dash_u = ((u * 145.0) % 1.0) < 0.58
    amber_thread = np.array([0.54, 0.28, 0.068], dtype=np.float32)  # rich tobacco-gold linear!
    stitch_mask = (side_seam & stitch_dash_v) | (hem_line & stitch_dash_u)
    albedo[stitch_mask] = amber_thread

    # Blend clean Non-Color denim_fabric_04 normal + gentle crease normal (ZERO bias!)
    crease_h = 0.22 * noise_m + 0.34 * whiskers + 0.28 * honeycombs + 0.30 * stacking + 0.32 * hem_wear + stitch_mask.astype(np.float32) * 0.30
    denim_nor = blend_normals_rnm(d4_nor, height_to_normal(crease_h, 2.0), 0.70)

    # ULTRA-MATTE REAL COTTON DENIM ROUGHNESS (0.91 - 0.99, ZERO shine!)
    denim_rgh = np.clip(0.92 + 0.06 * fade + 0.03 * (noise_macro - 0.5), 0.90, 0.99)

    save_rgb("denim_worn_albedo.png", albedo, "sRGB")
    save_rgb("denim_worn_normal.png", denim_nor, "Non-Color")
    save_rgb("denim_worn_mr.png", pack_mr(denim_rgh, 0.0), "Non-Color")


def make_boot_leather(size: int = 1024):
    """Real seamless Poly Haven brown_leather photo-scan tinted rich oiled pull-up obsidian-black cowhide!"""
    bl_diff = load_img_arr("brown_leather/diff.png", size, "sRGB")
    bl_nor = load_img_arr("brown_leather/nor_gl.png", size, "Non-Color")
    bl_rgh = load_img_arr("brown_leather/rough.png", size, "Non-Color")[..., 0]
    l = lum(bl_diff)
    ln = (l - l.min()) / max(1e-5, l.max() - l.min())
    wear = tile_fbm(size, size, 611, octaves=4, base_freq=5)
    fine_var = tile_fbm(size, size, 612, octaves=3, base_freq=24)

    # Rich oiled pull-up full-grain black leather (subtle warm espresso undertone ONLY on raised grain crowns!)
    dark = np.array([0.007, 0.0072, 0.0095], dtype=np.float32)
    hi = np.array([0.044, 0.041, 0.042], dtype=np.float32)
    pullup = np.array([0.072, 0.046, 0.030], dtype=np.float32)
    t_grain = np.clip(0.14 + 0.86 * ln + 0.12 * (wear - 0.5), 0.0, 1.0)
    alb = dark + (hi - dark) * t_grain[..., None]
    pull_mask = np.clip((ln - 0.58) / 0.42, 0.0, 1.0) * (0.35 + 0.65 * wear)
    alb = alb * (1.0 - 0.24 * pull_mask[..., None]) + pullup * (0.24 * pull_mask[..., None])

    # Conditioned satin-matte leather roughness (0.34 - 0.68: rich toe/crown glow, deeper matte pores!)
    rgh = np.clip(0.36 + 0.28 * bl_rgh + 0.08 * (1.0 - ln) + 0.06 * (fine_var - 0.5), 0.34, 0.68)
    save_rgb("boot_leather_albedo.png", alb, "sRGB")
    save_rgb("boot_leather_normal.png", bl_nor, "Non-Color")
    save_rgb("boot_leather_mr.png", pack_mr(rgh, 0.0), "Non-Color")


def make_sole_and_lace():
    s = 512
    n1 = tile_fbm(s, s, 501, octaves=4, base_freq=8)
    n2 = tile_fbm(s, s, 502, octaves=3, base_freq=64)
    alb = np.array([0.011, 0.0115, 0.014], dtype=np.float32) + np.clip(0.28 * n1 + 0.16 * n2, 0, 1)[..., None] * np.array([0.028, 0.025, 0.021], dtype=np.float32)
    save_rgb("boot_sole_albedo.png", alb, "sRGB")
    save_rgb("boot_sole_normal.png", height_to_normal(0.55 * n2 + 0.45 * n1, 2.8), "Non-Color")
    save_rgb("boot_sole_mr.png", pack_mr(np.clip(0.68 + 0.16 * n1, 0.64, 0.88), 0.0), "Non-Color")

    ls = 256
    yy, xx = np.mgrid[0:ls, 0:ls].astype(np.float32)
    u, v = xx / ls, yy / ls
    braid = np.maximum(0.5 + 0.5 * np.sin((u * 12 + v * 12) * 2 * np.pi), 0.5 + 0.5 * np.sin((u * 12 - v * 12) * 2 * np.pi))
    la = np.array([0.015, 0.015, 0.018], dtype=np.float32) + braid[..., None] * np.array([0.036, 0.033, 0.029], dtype=np.float32)
    save_rgb("boot_lace_albedo.png", la, "sRGB")
    save_rgb("boot_lace_normal.png", height_to_normal(braid, 4.0), "Non-Color")
    save_rgb("boot_lace_mr.png", pack_mr(np.clip(0.52 + 0.22 * (1.0 - braid), 0.46, 0.74), 0.0), "Non-Color")


def verify_normals():
    for fname in [
        "sweater_normal.png",
        "sweater_rib_normal.png",
        "beanie_normal.png",
        "sock_normal.png",
        "denim_worn_normal.png",
        "boot_leather_normal.png",
    ]:
        img = bpy.data.images.load(str(OUT / fname), check_existing=False)
        img.colorspace_settings.name = "Non-Color"
        a = np.empty(img.size[0] * img.size[1] * 4, dtype=np.float32)
        img.pixels.foreach_get(a)
        a = a.reshape(-1, 4)[..., :3]
        m = a.mean(axis=0)
        print(f"CHECK {fname}: mean={np.round(m, 3)}")
        assert 0.45 <= m[0] <= 0.55 and 0.45 <= m[1] <= 0.55 and m[2] >= 0.85, f"BIASED NORMAL in {fname}: {m}"
        bpy.data.images.remove(img)


def main():
    make_knits(1024)
    make_label(1024, 512)
    make_worn_denim(1024)
    make_boot_leather(1024)
    make_sole_and_lace()
    verify_normals()
    print(f"All V9.3 Poly-Haven-grounded PBR maps baked & verified to {OUT}")


if __name__ == "__main__":
    main()
