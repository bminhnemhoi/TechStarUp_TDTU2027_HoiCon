"""Sinh brand.js từ ../brand.json (nguồn duy nhất cho tên gọi).

Đổi tên dự án: sửa ../brand.json rồi chạy  python -X utf8 gen-brand.py
"""

import json
import pathlib

here = pathlib.Path(__file__).resolve().parent
brand = json.loads((here.parent / "brand.json").read_text("utf-8"))
brand.pop("_note", None)
(here / "brand.js").write_text(
    "// Sinh tự động từ ../brand.json bằng gen-brand.py — không sửa tay.\n"
    "window.BRAND = " + json.dumps(brand, ensure_ascii=False, indent=2) + ";\n",
    "utf-8",
)
print("brand.js:", brand["name"])
