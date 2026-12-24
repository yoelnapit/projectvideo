"""Render a crisp 1024x512 grayscale typography mask for 'tiredfolks' using PIL + Georgia Bold.
Blender's build_textures_v9.py reads this mask and weaves it into oat canvas albedo/normal/MR maps.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
OUT = HERE / "textures"
OUT.mkdir(parents=True, exist_ok=True)


def pick_font(size: int):
    fonts_dir = Path(r"C:\Windows\Fonts")
    for name in ("georgiab.ttf", "georgia.ttf", "constanb.ttf", "palab.ttf", "bahnschrift.ttf", "arialbd.ttf"):
        p = fonts_dir / name
        if p.exists():
            print(f"Using font: {p.name}")
            return ImageFont.truetype(str(p), size)
    return ImageFont.load_default()


def main():
    W, H = 1024, 512
    img = Image.new("L", (W, H), 0)
    draw = ImageDraw.Draw(img)
    word = "tiredfolks"
    font = pick_font(128)
    tracking = 5.0

    glyph_advances = [draw.textlength(ch, font=font) for ch in word]
    total_w = sum(glyph_advances) + tracking * (len(word) - 1)
    bbox = draw.textbbox((0, 0), word, font=font)
    th = bbox[3] - bbox[1]
    cur_x = (W - total_w) * 0.5
    start_y = (H - th) * 0.5 - bbox[1] - 4

    for ch, adv in zip(word, glyph_advances):
        draw.text((cur_x, start_y), ch, fill=255, font=font)
        cur_x += adv + tracking

    out_path = OUT / "label_text_mask.png"
    img.save(out_path)
    print(f"Saved {out_path} ({W}x{H})")


if __name__ == "__main__":
    main()
