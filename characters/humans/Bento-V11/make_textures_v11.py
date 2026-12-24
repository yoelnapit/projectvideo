"""Generate upgraded Bento-V11 PBR textures (grounded on V9 Poly Haven CC0 maps):
  - Sweater & rib: +18% albedo lift so 3D folds & sleeves stay crisp on mobile/vertical video
  - Beanie: +10% lift so 2-ply fisherman rib & 'tiredfolks' patch pop cleanly
  - Hair: anisotropic warm-neutral strand albedo/normal/MR (preserves original WalnutHair COLOR_0!)
  - Skin: ultra-subtle micro-pore matte-satin skin normal + roughness (preserves exact FacePeach blush!)
  - Boot lining: warm matte dark-umber suede/leather for V10's annular hollow collar interior
  - Reuses V9's verified denim_worn_*, sock_*, label_*, boot_leather_*, boot_sole_*, boot_lace_*!
"""
from pathlib import Path
import shutil
import numpy as np
import bpy

HERE = Path(__file__).resolve().parent
V9_TEX = HERE.parent / "Bento-V9" / "textures"
OUT = HERE / "textures"
OUT.mkdir(parents=True, exist_ok=True)


def load_png(path: Path, colorspace: str = "sRGB") -> np.ndarray:
    img = bpy.data.images.load(str(path), check_existing=False)
    img.colorspace_settings.name = colorspace
    w, h = img.size[0], img.size[1]
    arr = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(arr)
    bpy.data.images.remove(img)
    return arr.reshape(h, w, 4)[..., :3]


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


def height_to_normal(height: np.ndarray, strength: float = 2.6) -> np.ndarray:
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5 * strength
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5 * strength
    nx, ny, nz = -dx, -dy, np.ones_like(height)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    return np.clip(np.stack([nx * inv * 0.5 + 0.5, ny * inv * 0.5 + 0.5, nz * inv * 0.5 + 0.5], axis=-1), 0.0, 1.0).astype(np.float32)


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


def main():
    # Copy all verified V9 textures as clean base
    for f in V9_TEX.glob("*.png"):
        if f.name == "label_text_mask.png":
            continue
        shutil.copy2(f, OUT / f.name)

    # 1) Lift sweater & rib charcoal-black albedo ~18% (linear) so folds read crisply on mobile screens!
    for name, lift_mul, lift_add in [
        ("sweater_albedo.png", 1.24, 0.008),
        ("sweater_rib_albedo.png", 1.22, 0.007),
        ("beanie_albedo.png", 1.12, 0.004),
    ]:
        arr = load_png(V9_TEX / name, "sRGB")
        save_rgb(name, np.clip(arr * lift_mul + lift_add, 0.0, 1.0), "sRGB")

    # 2) Anisotropic walnut hair strand maps (512x512, neutral-bright albedo multiplied by original COLOR_0!)
    s = 512
    yy, xx = np.mgrid[0:s, 0:s].astype(np.float32)
    u, v = xx / s, yy / s
    # Fine vertical hair clump streaks running top-to-bottom (gentle wave modulation)
    w_noise = tile_fbm(s, s, 701, octaves=3, base_freq=4)
    clump = 0.5 + 0.5 * np.sin((u * 38.0 + 0.35 * w_noise) * 2.0 * np.pi)
    fine = 0.5 + 0.5 * np.sin((u * 140.0 + 0.55 * w_noise) * 2.0 * np.pi)
    streak = tile_fbm(s, s, 702, octaves=4, base_freq=16)
    h_val = np.clip(0.45 * fine + 0.35 * clump + 0.20 * streak, 0.0, 1.0)
    # Near-white warm-neutral modulation so COLOR_0 preserves exact Bento WalnutHair identity!
    hair_alb = np.array([0.82, 0.78, 0.74], dtype=np.float32) + h_val[..., None] * np.array([0.28, 0.26, 0.24], dtype=np.float32)
    save_rgb("hair_albedo.png", np.clip(hair_alb, 0.0, 1.0), "sRGB")
    save_rgb("hair_normal.png", height_to_normal(h_val, 1.8), "Non-Color")
    save_rgb("hair_mr.png", pack_mr(np.clip(0.56 - 0.16 * h_val, 0.38, 0.64), 0.0), "Non-Color")

    # 3) Ultra-subtle soft peach skin micro-pore normal + matte-satin roughness (512x512)
    pore = tile_fbm(s, s, 801, octaves=4, base_freq=24)
    micro = tile_fbm(s, s, 802, octaves=3, base_freq=64)
    skin_h = 0.55 * pore + 0.45 * micro
    save_rgb("skin_normal.png", height_to_normal(skin_h, 0.48), "Non-Color")
    save_rgb("skin_mr.png", pack_mr(np.clip(0.62 + 0.12 * pore, 0.56, 0.76), 0.0), "Non-Color")

    # 4) Warm matte dark-umber suede/leather inner boot collar lining (512x512)
    suede = tile_fbm(s, s, 901, octaves=4, base_freq=18)
    suede_f = tile_fbm(s, s, 902, octaves=3, base_freq=64)
    lin_lo = np.array([0.022, 0.015, 0.011], dtype=np.float32)
    lin_hi = np.array([0.068, 0.044, 0.030], dtype=np.float32)
    save_rgb("boot_lining_albedo.png", lin_lo + (lin_hi - lin_lo) * (0.55 * suede + 0.45 * suede_f)[..., None], "sRGB")
    save_rgb("boot_lining_normal.png", height_to_normal(0.5 * suede + 0.5 * suede_f, 1.8), "Non-Color")
    save_rgb("boot_lining_mr.png", pack_mr(np.clip(0.86 + 0.09 * suede_f, 0.82, 0.96), 0.0), "Non-Color")

    # Sanity check ALL normal maps are strictly unbiased Non-Color!
    for fname in [
        "sweater_normal.png",
        "sweater_rib_normal.png",
        "beanie_normal.png",
        "sock_normal.png",
        "denim_worn_normal.png",
        "boot_leather_normal.png",
        "boot_lining_normal.png",
        "hair_normal.png",
        "skin_normal.png",
        "label_normal.png",
    ]:
        m = load_png(OUT / fname, "Non-Color").mean(axis=(0, 1))
        print(f"CHECK {fname}: mean={np.round(m, 3)}")
        assert 0.46 <= m[0] <= 0.54 and 0.46 <= m[1] <= 0.54 and m[2] >= 0.88, f"Biased normal {fname}: {m}"

    print(f"All V11 textures baked & verified in {OUT}")


if __name__ == "__main__":
    main()
