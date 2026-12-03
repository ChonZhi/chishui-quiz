import json
import sys

import openpyxl

path = sys.argv[1] if len(sys.argv) > 1 else r"D:\QQTemp\四渡赤水题库总表.xlsx"
wb = openpyxl.load_workbook(path, data_only=True)

print("SHEETS:", len(wb.sheetnames))
for ws in wb.worksheets:
    images = len(getattr(ws, "_images", []))
    print(
        f"[{ws.title}] dims={ws.dimensions} rows={ws.max_row} "
        f"cols={ws.max_column} images={images} merged={len(ws.merged_cells.ranges)}"
    )
    for row in ws.iter_rows(min_row=1, max_row=min(10, ws.max_row), values_only=True):
        vals = ["" if v is None else str(v).replace("\n", " / ")[:80] for v in row]
        print(" | ".join(vals))
    print("---")
