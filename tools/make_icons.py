from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
DOCS_ICONS = ROOT / "docs" / "icons"
MINI_ICONS = ROOT / "miniprogram" / "assets" / "tab"
DOCS_ICONS.mkdir(parents=True, exist_ok=True)
MINI_ICONS.mkdir(parents=True, exist_ok=True)

FONT = r"C:\Windows\Fonts\simkai.ttf"
RED = (163, 50, 44, 255)
RED_DEEP = (122, 33, 29, 255)
CREAM = (255, 248, 232, 255)
GOLD = (212, 166, 93, 255)


def make_seal(size: int) -> Image.Image:
    scale = 4
    s = size * scale
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    radius = int(s * 0.22)
    draw.rounded_rectangle((0, 0, s - 1, s - 1), radius=radius, fill=RED_DEEP)
    inset = int(s * 0.055)
    draw.rounded_rectangle(
        (inset, inset, s - 1 - inset, s - 1 - inset),
        radius=int(radius * 0.76),
        outline=(232, 196, 138, 175),
        width=max(2, int(s * 0.008)),
    )
    font = ImageFont.truetype(FONT, int(s * 0.55))
    text = "赤"
    box = draw.textbbox((0, 0), text, font=font)
    tw, th = box[2] - box[0], box[3] - box[1]
    draw.text(
        ((s - tw) / 2 - box[0], (s - th) / 2 - box[1] - s * 0.035),
        text,
        font=font,
        fill=CREAM,
    )
    # four small crossings along the bottom
    dot_y = int(s * 0.79)
    gap = int(s * 0.085)
    total = gap * 3
    start = (s - total) / 2
    for i in range(4):
        cx = start + gap * i
        r = max(2, int(s * 0.011))
        draw.ellipse((cx - r, dot_y - r, cx + r, dot_y + r), fill=GOLD)
        if i < 3:
            draw.line(
                (cx + r + 2, dot_y, cx + gap - r - 2, dot_y),
                fill=(212, 166, 93, 120),
                width=max(1, int(s * 0.004)),
            )
    return img.resize((size, size), Image.LANCZOS)


seal = make_seal(512)
seal.save(DOCS_ICONS / "icon-512.png")
seal.resize((192, 192), Image.LANCZOS).save(DOCS_ICONS / "icon-192.png")
seal.resize((180, 180), Image.LANCZOS).save(DOCS_ICONS / "apple-touch-icon.png")
seal.resize((64, 64), Image.LANCZOS).save(DOCS_ICONS / "seal-64.png")
seal.resize((32, 32), Image.LANCZOS).save(DOCS_ICONS / "favicon-32.png")


def tab_icon(kind: str, color: tuple[int, int, int, int]) -> Image.Image:
    s = 324
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    w = 18
    line = dict(fill=color, width=w, joint="curve")
    arc = dict(fill=color, width=w)
    if kind == "book":
        # open book
        d.line([(48, 92), (48, 252)], **line)
        d.line([(276, 92), (276, 252)], **line)
        d.arc((48, 62, 162, 170), 180, 270, **arc)
        d.arc((162, 62, 276, 170), 270, 360, **arc)
        d.line([(162, 112), (162, 258)], **line)
        d.arc((48, 205, 162, 300), 90, 180, **arc)
        d.arc((162, 205, 276, 300), 0, 90, **arc)
    elif kind == "bookmark":
        d.line([(84, 54), (240, 54), (240, 270), (162, 214), (84, 270), (84, 54)], **line)
        d.polygon([(135, 112), (135, 196), (201, 154)], fill=color)
    else:  # report bars
        d.rounded_rectangle((54, 54, 270, 270), radius=30, outline=color, width=w)
        for x, top in ((104, 178), (153, 128), (202, 154)):
            d.line([(x, 224), (x, top)], **line)
        d.line([(90, 240), (234, 240)], fill=color, width=12)
    return img.resize((81, 81), Image.LANCZOS)


ACTIVE = (163, 50, 44, 255)
INACTIVE = (141, 131, 117, 255)
for name, kind in (("home", "book"), ("wrong", "bookmark"), ("report", "bars")):
    tab_icon(kind, INACTIVE).save(MINI_ICONS / f"{name}.png")
    tab_icon(kind, ACTIVE).save(MINI_ICONS / f"{name}-active.png")

print("icons written:", DOCS_ICONS, MINI_ICONS)
