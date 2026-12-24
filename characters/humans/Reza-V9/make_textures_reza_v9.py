"""Build upgraded Reza-V9 PBR textures grounded on real Poly Haven CC0 denim_fabric_04:
  - Washed charcoal-black cotton denim (replaces uniform diagonal corduroy-like twill!)
  - Matching pocket denim (subtle tonal variation, no bright sticker contrast)
  - Softened taper-fade transition on reza_crop_hair_albedo.png
"""
from pathlib import Path
import numpy as np
import bpy

HERE = Path(__file__).resolve().parent
PH = HERE.parent / "Bento-V9" / "polyhaven"
OUT = HERE / "textures"
OUT.mkdir(parents=True, exist_ok=True)


def load_png(path: Path, size: int = 1024, colorspace: str = "sRGB") -> np.ndarray:
    img = bpy.data.images.load(str(path), check_existing=False)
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


def height_to_normal(height: np.ndarray, strength: float = 2.0) -> np.ndarray:
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5 * strength
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5 * strength
    nx, ny, nz = -dx, -dy, np.ones_like(height)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    return np.clip(np.stack([nx * inv * 0.5 + 0.5, ny * inv * 0.5 + 0.5, nz * inv * 0.5 + 0.5], axis=-1), 0.0, 1.0).astype(np.float32)


def blend_normals_rnm(n1: np.ndarray, n2: np.ndarray, w2: float = 0.5) -> np.ndarray:
    a = n1 * 2.0 - 1.0
    b = n2 * 2.0 - 1.0
    b[..., 0] *= w2
    b[..., 1] *= w2
    out = np.stack([a[..., 0] + b[..., 0], a[..., 1] + b[..., 1], a[..., 2] * np.maximum(0.25, b[..., 2])], axis=-1)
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


def make_washed_black_denim(size: int = 1024):
    """Real Poly Haven denim_fabric_04 graded to authentic ultra-matte washed charcoal-black cotton denim!"""
    d4_diff = load_png(PH / "denim_fabric_04" / "diff.png", size, "sRGB")
    d4_nor = load_png(PH / "denim_fabric_04" / "nor_gl.png", size, "Non-Color")
    lum = d4_diff[..., 0] * 0.299 + d4_diff[..., 1] * 0.587 + d4_diff[..., 2] * 0.114
    ln = (lum - lum.min()) / max(1e-5, lum.max() - lum.min())

    wash = tile_fbm(size, size, 901, octaves=5, base_freq=4)
    mottle = tile_fbm(size, size, 902, octaves=4, base_freq=10)
    # Vintage washed charcoal-black (clearly readable vertical cotton slubs & faded charcoal thighs!)
    lo = np.array([0.052, 0.052, 0.056], dtype=np.float32)
    hi = np.array([0.235, 0.230, 0.235], dtype=np.float32)
    t = np.clip(0.14 + 0.64 * ln + 0.28 * (wash - 0.5) + 0.18 * (mottle - 0.5), 0.0, 1.0)
    alb = lo + (hi - lo) * t[..., None]
    rgh = np.clip(0.91 + 0.07 * (1.0 - ln) + 0.03 * (wash - 0.5), 0.89, 0.99)
    nor = blend_normals_rnm(d4_nor, height_to_normal(0.6 * wash + 0.4 * mottle, 1.4), 0.35)

    save_rgb("reza_v9_washed_black_denim_albedo.png", alb, "sRGB")
    save_rgb("reza_v9_washed_black_denim_normal.png", nor, "Non-Color")
    save_rgb("reza_v9_washed_black_denim_mr.png", pack_mr(rgh, 0.0), "Non-Color")

    # Sanity verify unbiased Non-Color normal
    m = load_png(OUT / "reza_v9_washed_black_denim_normal.png", size, "Non-Color").mean(axis=(0, 1))
    print(f"CHECK reza_v9_washed_black_denim_normal.png: mean={np.round(m, 3)}")
    assert 0.46 <= m[0] <= 0.54 and 0.46 <= m[1] <= 0.54 and m[2] >= 0.88


def make_soft_fade_hair(size: int = 1024):
    """Soften horizontal fade line on Reza's src_reza_crop_hair_albedo.png with organic feathering."""
    src = OUT / "src_reza_crop_hair_albedo.png"
    arr = load_png(src, size, "sRGB")
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    v = yy / size  # 0 = bottom (fade), 1 = top (crown)
    jitter = tile_fbm(size, size, 915, octaves=4, base_freq=18)
    # Softly warm & lift the lower transition band (v in 0.0..0.28) so fade blends smoothly with stubble
    band = np.clip((0.30 - v + 0.09 * (jitter - 0.5)) / 0.30, 0.0, 1.0)[..., None]
    warm_scalp = np.array([0.075, 0.048, 0.032], dtype=np.float32)
    out = arr * (1.0 - 0.42 * band) + warm_scalp * (0.42 * band)
    save_rgb("reza_v9_crop_hair_albedo.png", out, "sRGB")


def main():
    make_washed_black_denim(1024)
    make_soft_fade_hair(1024)
    print(f"All Reza-V9 textures generated in {OUT}")


if __name__ == "__main__":
    main()
