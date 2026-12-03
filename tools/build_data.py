#!/usr/bin/env python3
"""Build the quiz data used by both the H5 app and the WeChat mini program."""

from __future__ import annotations

import argparse
import json
import re
from collections import Counter
from pathlib import Path

import openpyxl

DOMAIN_ORDER = ["四渡赤水", "长征精神", "机器人原理与编程", "机器人竞赛与安全"]
TYPE_MAP = {"单选": "single", "多选": "multiple", "判断": "judge"}
TYPE_LABEL = {"single": "单选题", "multiple": "多选题", "judge": "判断题"}
LETTERS = "ABCD"


def clean(value) -> str:
    if value is None:
        return ""
    text = str(value).replace("\r\n", "\n").replace("\r", "\n")
    return re.sub(r"[ \t]+", " ", text).strip()


def parse_answer(raw: str, option_texts: dict[str, str], qtype: str) -> list[str]:
    text = clean(raw).upper()
    found = sorted(set(re.findall(r"[A-D]", text)))
    if found:
        return found
    normalized = text.replace(" ", "")
    truthy = {"正确", "对", "√", "TRUE", "T", "是", "1"}
    falsy = {"错误", "错", "×", "X", "FALSE", "F", "否", "0"}
    if normalized in truthy:
        return ["A"]
    if normalized in falsy:
        return ["B"]
    # Last resort: the answer cell may repeat the option text.
    for key, option in option_texts.items():
        if option and normalize_for_match(option) == normalize_for_match(text):
            return [key]
    raise ValueError(f"无法识别答案: {raw!r}")


def normalize_for_match(text: str) -> str:
    return re.sub(r"[\s，。！？、,.!?；;：:“”\"'（）()]", "", text).lower()


def strip_type_prefix(stem: str) -> str:
    return re.sub(r"^[（(]\s*(单选|多选|判断)题?\s*[）)]\s*", "", stem).strip()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("source", nargs="?", default=r"D:\QQTemp\四渡赤水题库总表.xlsx")
    parser.add_argument("--root", default=str(Path(__file__).resolve().parents[1]))
    args = parser.parse_args()

    root = Path(args.root)
    wb = openpyxl.load_workbook(args.source, data_only=True)
    ws = wb["题库总表"] if "题库总表" in wb.sheetnames else wb.worksheets[0]
    headers = [clean(c.value) for c in ws[1]]
    required = ["序号", "领域", "题型", "难度", "题干", "选项A", "选项B", "答案", "解析"]
    missing = [h for h in required if h not in headers]
    if missing:
        raise SystemExit(f"缺少列: {', '.join(missing)}")

    questions: list[dict] = []
    skipped: list[dict] = []
    seen_stems: set[str] = set()

    for row in ws.iter_rows(min_row=2, values_only=True):
        record = dict(zip(headers, row))
        if all(clean(v) == "" for v in record.values()):
            continue
        serial = clean(record.get("序号"))
        try:
            qtype = TYPE_MAP[clean(record.get("题型"))]
            stem = strip_type_prefix(clean(record.get("题干")))
            if not stem:
                raise ValueError("题干为空")
            if stem in seen_stems:
                raise ValueError("题干重复")
            seen_stems.add(stem)

            option_texts: dict[str, str] = {}
            for key in LETTERS:
                text = clean(record.get(f"选项{key}"))
                if text:
                    option_texts[key] = text
            if qtype == "judge" and not option_texts:
                option_texts = {"A": "正确", "B": "错误"}

            answer = parse_answer(clean(record.get("答案")), option_texts, qtype)
            if not answer:
                raise ValueError("答案为空")
            invalid = [a for a in answer if a not in option_texts]
            if invalid:
                raise ValueError(f"答案 {''.join(invalid)} 没有对应选项")
            if qtype == "single" and len(answer) != 1:
                raise ValueError(f"单选题答案不是一项: {''.join(answer)}")
            if qtype == "multiple" and len(answer) < 2:
                raise ValueError(f"多选题答案少于两项: {''.join(answer)}")
            if qtype == "judge" and answer not in (["A"], ["B"]):
                raise ValueError(f"判断题答案异常: {''.join(answer)}")

            tags = [t.strip() for t in re.split(r"[、,，;；]", clean(record.get("知识点标签"))) if t.strip()]
            questions.append(
                {
                    "id": int(float(serial)),
                    "code": clean(record.get("原编号")),
                    "domain": clean(record.get("领域")),
                    "type": qtype,
                    "difficulty": clean(record.get("难度")) or "基础",
                    "stem": stem,
                    "options": [
                        {"key": key, "text": option_texts[key]}
                        for key in LETTERS
                        if key in option_texts
                    ],
                    "answer": answer,
                    "analysis": clean(record.get("解析")),
                    "tags": tags,
                }
            )
        except Exception as exc:  # noqa: BLE001 - report every bad row
            skipped.append({"row": serial or "?", "reason": str(exc)})

    if skipped:
        print("SKIPPED:")
        for item in skipped:
            print(f"  row {item['row']}: {item['reason']}")

    domain_counts = Counter(q["domain"] for q in questions)
    type_counts = Counter(q["type"] for q in questions)
    difficulty_counts = Counter(q["difficulty"] for q in questions)
    ordered_domains = [d for d in DOMAIN_ORDER if d in domain_counts]
    ordered_domains += [d for d in domain_counts if d not in ordered_domains]

    meta = {
        "title": "赤水知行",
        "subtitle": "四渡赤水 · 机器人素养题库",
        "total": len(questions),
        "domains": [
            {
                "name": domain,
                "count": domain_counts[domain],
                "short": {
                    "四渡赤水": "奇兵",
                    "长征精神": "薪火",
                    "机器人原理与编程": "智造",
                    "机器人竞赛与安全": "赛场",
                }.get(domain, "研习"),
            }
            for domain in ordered_domains
        ],
        "types": {TYPE_LABEL[k]: type_counts[k] for k in TYPE_LABEL},
        "difficulties": dict(difficulty_counts),
    }
    payload = {"meta": meta, "questions": questions}

    docs = root / "docs"
    mini_data = root / "miniprogram" / "data"
    docs.mkdir(parents=True, exist_ok=True)
    mini_data.mkdir(parents=True, exist_ok=True)

    compact = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    (docs / "data.js").write_text(f"window.QUIZ_DATA={compact};\n", encoding="utf-8")
    (mini_data / "questions.js").write_text(
        "// 由 tools/build_data.py 自动生成，请勿手工修改。\n"
        f"module.exports={compact};\n",
        encoding="utf-8",
    )

    print(f"OK {len(questions)} questions -> {docs / 'data.js'} / {mini_data / 'questions.js'}")
    print("domains:", dict(domain_counts))
    print("types:", dict(type_counts))
    print("difficulty:", dict(difficulty_counts))
    print("answers:", dict(Counter("".join(q["answer"]) for q in questions)))


if __name__ == "__main__":
    main()
