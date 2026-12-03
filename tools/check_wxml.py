import re
from pathlib import Path

from lxml import etree

ROOT = Path(__file__).resolve().parents[1] / "miniprogram"
errors = 0

for page in sorted((ROOT / "pages").rglob("*.wxml")):
    text = page.read_text(encoding="utf-8")
    normalized = text.replace("wx:", "wx_")
    normalized = re.sub(r"\bwx_else(?=[\s>])", 'wx_else="true"', normalized)
    try:
        etree.fromstring(("<root>" + normalized + "</root>").encode("utf-8"))
    except Exception as exc:  # noqa: BLE001
        errors += 1
        print("BAD WXML", page, exc)

    js = page.with_suffix(".js").read_text(encoding="utf-8")
    for handler in sorted(set(re.findall(r'bind(?:tap|change|input|confirm)="([^"]+)"', text))):
        if not re.search(r"\b" + re.escape(handler) + r"\s*\(", js):
            errors += 1
            print("MISSING HANDLER", page, handler)

    for loop in re.findall(r"<[^>]*wx:for=[^>]*>", text):
        if "wx:key" not in loop:
            errors += 1
            print("MISSING KEY", page, loop[:80])

print("WXML/handler errors:", errors)
