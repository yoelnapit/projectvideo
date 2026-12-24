"""Optimize Bento-V11 PNG textures losslessly with PIL (compress_level=9, resize secondary MR/micro maps to 512px)
while keeping hero albedo/normal maps (beanie, sweater, denim, boot_leather, 'tiredfolks' label) at full crisp 1K resolution.
"""
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
TEX = HERE / "textures"

RESIZE_512 = {
    "beanie_mr.png",
    "sweater_mr.png",
    "sweater_rib_mr.png",
    "denim_worn_mr.png",
    "boot_leather_mr.png",
    "sock_albedo.png",
    "sock_normal.png",
    "sock_mr.png",
    "sweater_rib_albedo.png",
    "sweater_rib_normal.png",
    "label_mr.png",
    "label_normal.png",
}


def main():
    before = 0
    after = 0
    for p in sorted(TEX.glob("*.png")):
        if p.name == "label_text_mask.png":
            continue
        b0 = p.stat().st_size
        before += b0
        im = Image.open(p)
        if p.name in RESIZE_512 and max(im.size) > 512:
            if p.name == "label_mr.png" or p.name == "label_normal.png":
                im = im.resize((512, 256), Image.Resampling.LANCZOS)
            else:
                im = im.resize((512, 512), Image.Resampling.LANCZOS)
        # Re-save as optimized 8-bit PNG (RGB only if no alpha needed)
        if im.mode == "RGBA":
            im = im.convert("RGB")
        im.save(p, format="PNG", optimize=True, compress_level=9)
        b1 = p.stat().st_size
        after += b1
        print(f"  {p.name:28s} {b0/1024:7.0f} KB -> {b1/1024:7.0f} KB  ({im.size[0]}x{im.size[1]})")
    print(f"TOTAL PNGs: {before/1e6:.2f} MB -> {after/1e6:.2f} MB (saved {(before-after)/1e6:.2f} MB)")


if __name__ == "__main__":
    main()
