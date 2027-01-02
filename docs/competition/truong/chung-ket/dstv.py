"""Điền danh sách thành viên theo mẫu BTC. Không in thông tin cá nhân ra màn hình; tệp ra nằm trong out/ (không commit).

Chạy: uv run --no-project --with openpyxl --with python-docx python -X utf8 dstv.py <mau.xlsx>
"""
import copy
import json
import re
import sys
from pathlib import Path

import openpyxl
from docx import Document

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "out" / "CHUNG-KET" / "1_DSTV_SafePause.xlsx"
MSSV = re.compile(r"\b\d{3}[A-Z]\d{4}\b")


def cells(doc):
    for t in doc.tables:
        for r in t.rows:
            yield [c.text.strip() for c in r.cells]
    for p in doc.paragraphs:
        yield [p.text]


def known_ids(names):
    found = {}
    for f in (ROOT.parent / "btc" / "nop").glob("*.docx"):
        for row in cells(Document(str(f))):
            text = " ".join(row)
            hits = {n for n in names if n.lower() in text.lower()}
            ids = set(MSSV.findall(text.upper()))
            if len(hits) == 1 and len(ids) == 1:
                found.setdefault(hits.pop(), set()).update(ids)
    return {n: i.pop() for n, i in found.items() if len(i) == 1}


brand = json.loads((ROOT / "brand.json").read_text(encoding="utf-8"))
priv = json.loads((ROOT / "thuyet-minh" / "members.private.json").read_text(encoding="utf-8"))["members"]
names = [m["name"] for m in brand["members"]]
ids = known_ids(names) | {n: v["mssv"] for n, v in priv.items() if "mssv" in v}
wb = openpyxl.load_workbook(sys.argv[1])
ws = wb.active
ws["A3"] = f"1. Tên Dự án: {brand['name']} - {brand['descriptor']}"
ws["A4"] = "2. Đơn vị: Trường Đại học Tôn Đức Thắng / Khoa Công nghệ thông tin"
missing = []
for i, name in enumerate(names):
    r = 7 + i
    row = [i + 1, name, "Công nghệ thông tin", "Đại học Tôn Đức Thắng", ids.get(name), priv.get(name, {}).get("phone"),
           "Ba", "Trưởng nhóm" if i == 0 else "Thành viên"]
    missing += [f"{name}: {k}" for k, v in (("MSSV", row[4]), ("SĐT", row[5])) if not v]
    for c, v in enumerate(row, 1):
        cell = ws.cell(r, c, v)
        src = ws.cell(7, c)
        cell.font, cell.border, cell.alignment = copy.copy(src.font), copy.copy(src.border), copy.copy(src.alignment)
        if c == 6:
            cell.number_format = "@"
ws.column_dimensions["D"].width = 30
wb.save(OUT)
print("Đã ghi", OUT.name, "-", len(names), "thành viên. Còn thiếu:", "; ".join(missing) or "không")
