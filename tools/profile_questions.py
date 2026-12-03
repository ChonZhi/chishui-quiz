import collections
import json
import sys

import openpyxl

path = sys.argv[1] if len(sys.argv) > 1 else r"D:\QQTemp\四渡赤水题库总表.xlsx"
wb = openpyxl.load_workbook(path, data_only=True)
ws = wb["题库总表"]
headers = [c.value for c in ws[1]]
rows = []
for r in ws.iter_rows(min_row=2, values_only=True):
    if all(v is None or str(v).strip() == "" for v in r):
        continue
    rows.append(dict(zip(headers, r)))

print("TOTAL", len(rows))
for key in ("领域", "题型", "难度", "答案"):
    print(key, dict(collections.Counter(str(x.get(key)) for x in rows)))
print("blank options:", [x["序号"] for x in rows if any(not x.get(f"选项{k}") for k in "ABCD")])
print("blank analysis:", [x["序号"] for x in rows if not x.get("解析")])
print("blank stem:", [x["序号"] for x in rows if not x.get("题干")])
print("dup stems:", [k for k, v in collections.Counter(x["题干"] for x in rows).items() if v > 1])
print("newline cells:", sum(1 for x in rows for v in x.values() if isinstance(v, str) and "\n" in v))
print("max stem:", max(len(str(x["题干"])) for x in rows))
print("max option:", max(len(str(x[f"选项{k}"])) for x in rows for k in "ABCD"))
print("max analysis:", max(len(str(x["解析"])) for x in rows))
print("last row:", rows[-1])
with open("wechat-quiz/tools/raw_questions.json", "w", encoding="utf-8") as f:
    json.dump(rows, f, ensure_ascii=False, indent=2, default=str)
