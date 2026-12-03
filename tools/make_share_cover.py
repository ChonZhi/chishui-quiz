from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT_MINI = ROOT / "miniprogram" / "assets" / "share-cover.png"
OUT_DOCS = ROOT / "docs" / "icons" / "share-cover.png"
LOGO = ROOT / "docs" / "icons" / "maoqi-logo.png"
OUT_MINI.parent.mkdir(parents=True, exist_ok=True)

W, H = 500, 400
BAND_TOP = 312
CREAM = (244, 239, 228)
RED_TOP = (152, 52, 44)
RED_BOTTOM = (103, 25, 22)

img = Image.new("RGB", (W, H), RED_BOTTOM)
draw = ImageDraw.Draw(img)
for y in range(BAND_TOP):
    t = y / BAND_TOP
    r = int(RED_TOP[0] + (RED_BOTTOM[0] - RED_TOP[0]) * t)
    g = int(RED_TOP[1] + (RED_BOTTOM[1] - RED_TOP[1]) * t)
    b = int(RED_TOP[2] + (RED_BOTTOM[2] - RED_TOP[2]) * t)
    draw.line([(0, y), (W, y)], fill=(r, g, b))
draw.rectangle((0, BAND_TOP, W, H), fill=CREAM)
draw.line((0, BAND_TOP, W, BAND_TOP), fill=(190, 145, 86), width=1)

# soft contour rings
for i in range(7):
    radius = 130 + i * 42
    draw.arc(
        (W - radius, -radius // 2, W + radius, radius * 1.5),
        0,
        360,
        fill=(255, 238, 208),
        width=1,
    )

font_kai = r"C:\Windows\Fonts\simkai.ttf"
font_hei = r"C:\Windows\Fonts\msyh.ttc"
font_kai_big = ImageFont.truetype(font_kai, 112)
font_hei_small = ImageFont.truetype(font_hei, 20)
font_hei_tiny = ImageFont.truetype(font_hei, 16)

draw.text((42, 50), "赤水知行", font=font_kai_big, fill=(255, 248, 232))
draw.text((46, 182), "四渡赤水 · 研学题库", font=font_hei_small, fill=(232, 196, 138))
draw.text((46, 214), "80 道题 · 选完即判 · 错题自动收集", font=font_hei_tiny, fill=(247, 228, 196))

# four crossings
for i in range(4):
    x = 48 + i * 62
    y = 270
    draw.ellipse((x - 4, y - 4, x + 4, y + 4), fill=(212, 166, 93))
    if i < 3:
        draw.line((x + 6, y, x + 56, y), fill=(212, 166, 93), width=1)
draw.text((46, 286), "一渡 · 二渡 · 三渡 · 四渡", font=font_hei_tiny, fill=(238, 204, 155))

# transparent institution logo on the paper band
logo = Image.open(LOGO).convert("RGBA")
logo.thumbnail((214, 86), Image.LANCZOS)
logo_x = (W - logo.width) // 2
logo_y = BAND_TOP + (H - BAND_TOP - logo.height) // 2 + 2
img.paste(logo, (logo_x, logo_y), logo)

# watermark character
watermark = Image.new("RGBA", (W, H), (0, 0, 0, 0))
wd = ImageDraw.Draw(watermark)
wd.text((300, -68), "赤", font=ImageFont.truetype(font_kai, 330), fill=(255, 247, 230, 18))
img = Image.alpha_composite(img.convert("RGBA"), watermark).convert("RGB")
img.save(OUT_MINI, optimize=True)
img.save(OUT_DOCS, optimize=True)
print(OUT_MINI, OUT_DOCS)
