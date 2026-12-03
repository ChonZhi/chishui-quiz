import re
from pathlib import Path

root = Path(__file__).resolve().parents[1] / "miniprogram" / "pages"
for wxml in root.rglob("*.wxml"):
    js = wxml.with_suffix(".js").read_text(encoding="utf-8")
    text = wxml.read_text(encoding="utf-8")
    names = set(re.findall(r'bind(?:tap|change|input|confirm)="([^"]+)"', text))
    for name in sorted(names):
        if not re.search(r"\b" + re.escape(name) + r"\s*\(", js):
            print("MISSING", wxml, name)
print("handlers checked")
