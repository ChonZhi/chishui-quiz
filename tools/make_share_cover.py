from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT_MINI = ROOT / "miniprogram" / "assets" / "share-cover.png"
OUT_DOCS = ROOT / "docs" / "icons" / "share-cover.png"
OUT_MINI.parent.mkdir(parents=True, exist_ok=True)

W, H = 500, 400
img = Image.new("RGB", (W, H), (122, 33, 29))
draw = ImageDraw.Draw(img)
for y in range(H):
    t = y / H
    r = int(152 + (103 - 152) * t)
    g = int(52 + (25 - 52) * t)
    b = int(44 + (22 - 44) * t)
    draw.line([(0, y), (W, y)], fill=(r, g, b))

# soft contour rings
for i in range(7):
    radius = 120 + i * 40
    draw.arc(
        (W - radius, -radius // 2, W + radius, radius * 1.5),
        0,
        360,
        fill=(255, 238, 208),
        width=1,
    )

font_kai = r"C:\Windows\Fonts\simkai.ttf"
font_hei = r"C:\Windows\Fonts\msyh.ttc"
font_kai_big = ImageFont.truetype(font_kai, 118)
font_hei_small = ImageFont.truetype(font_hei, 20)
font_hei_tiny = ImageFont.truetype(font_hei, 16)

draw.text((42, 54), "赤水知行", font=font_kai_big, fill=(255, 248, 232))
draw.text((46, 192), "四渡赤水 · 研学题库", font=font_hei_small, fill=(232, 196, 138))
draw.text((46, 224), "80 道题 · 选完即判 · 错题自动收集", font=font_hei_tiny, fill=(247, 228, 196))

# four crossings
for i in range(4):
    x = 48 + i * 62
    y = 334
    draw.ellipse((x - 4, y - 4, x + 4, y + 4), fill=(212, 166, 93))
    if i < 3:
        draw.line((x + 6, y, x + 56, y), fill=(212, 166, 93), width=1)
draw.text((46, 350), "一渡 · 二渡 · 三渡 · 四渡", font=font_hei_tiny, fill=(238, 204, 155))

# partner logo card
logo = Image.open(ROOT / "assets-src" / "maoqi-logo.jpg").convert("RGB").crop((292, 203, 1464, 665))
logo.thumbnail((180, 72), Image.LANCZOS)
card_w, card_h = 204, 88
card_x, card_y = 274, 296
draw.rounded_rectangle(
    (card_x, card_y, card_x + card_w, card_y + card_h),
    radius=10,
    fill=(255, 253, 248),
)
img.paste(logo, (card_x + (card_w - logo.width) // 2, card_y + (card_h - logo.height) // 2))

# watermark character
watermark = Image.new("RGBA", (W, H), (0, 0, 0, 0))
wd = ImageDraw.Draw(watermark)
wd.text((300, -68), "赤", font=ImageFont.truetype(font_kai, 330), fill=(255, 247, 230, 18))
img = Image.alpha_composite(img.convert("RGBA"), watermark).convert("RGB")
img.save(OUT_MINI, optimize=True)
img.save(OUT_DOCS, optimize=True)
print(OUT_MINI, OUT_DOCS)
