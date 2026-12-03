from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets-src" / "maoqi-logo.jpg"
DOCS = ROOT / "docs" / "icons" / "maoqi-logo.png"
MINI = ROOT / "miniprogram" / "assets" / "maoqi-logo.png"

img = Image.open(SOURCE).convert("RGB")
left, top, right, bottom = 292, 203, 1464, 665
logo = img.crop((left, top, right, bottom))

# Keep a clean white card background so the supplied JPEG stays crisp.
canvas = Image.new("RGB", (logo.width, logo.height), (255, 255, 255))
canvas.paste(logo, (0, 0))
canvas = canvas.resize((1200, round(1200 * canvas.height / canvas.width)), Image.LANCZOS)
DOCS.parent.mkdir(parents=True, exist_ok=True)
MINI.parent.mkdir(parents=True, exist_ok=True)
canvas.save(DOCS, optimize=True)
canvas.save(MINI, optimize=True)
print(DOCS, canvas.size)
print(MINI, canvas.size)
