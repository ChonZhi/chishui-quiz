from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets-src" / "maoqi-logo.jpg"
OUT = ROOT / "docs" / "icons" / "maoqi-logo.png"
MINI = ROOT / "miniprogram" / "assets" / "maoqi-logo.png"
PREVIEW_CREAM = ROOT / "qa" / "logo-on-cream.png"
PREVIEW_RED = ROOT / "qa" / "logo-on-red.png"

img = Image.open(SOURCE).convert("RGB")
img = img.crop((292, 203, 1464, 665))
img = img.resize((600, round(600 * img.height / img.width)), Image.LANCZOS)

rgb = np.asarray(img).astype(np.float32)
high = rgb.max(axis=2)
low = rgb.min(axis=2)
chroma = high - low

# White and neutral greys have no chroma. The mark is teal/yellow, so chroma
# gives a clean matte without eating the white holes inside the robot/letters.
t = np.clip((chroma - 4.0) / 26.0, 0.0, 1.0)
alpha = t * t * (3.0 - 2.0 * t)
alpha[chroma < 6.0] = 0.0

# Erode one source pixel and soften it again. This removes the light fringe
# left by JPEG anti-aliasing, which would otherwise glow on a dark background.
alpha_img = Image.fromarray((alpha * 255.0).astype(np.uint8), "L")
alpha_img = alpha_img.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.55))
alpha = np.asarray(alpha_img).astype(np.float32) / 255.0

a = alpha[..., None]
unblended = (rgb - 255.0 * (1.0 - a)) / np.maximum(a, 1e-6)
unblended = np.clip(unblended, 0.0, 255.0)

out = np.dstack([unblended, alpha * 255.0]).astype(np.uint8)
logo = Image.fromarray(out, "RGBA")
OUT.parent.mkdir(parents=True, exist_ok=True)
MINI.parent.mkdir(parents=True, exist_ok=True)
logo.save(OUT, optimize=True)
logo.save(MINI, optimize=True)

PREVIEW_CREAM.parent.mkdir(parents=True, exist_ok=True)
for color, path in (((244, 239, 228), PREVIEW_CREAM), ((122, 33, 29), PREVIEW_RED)):
    canvas = Image.new("RGB", logo.size, color)
    canvas.paste(logo, (0, 0), logo)
    canvas.save(path, optimize=True)

print(OUT, logo.size, OUT.stat().st_size)
print(PREVIEW_CREAM, PREVIEW_RED)
