"""Chụp hình sản phẩm từ web demo (../web-demo) vào shots/ để dựng cảnh C6–C8.

  python -X utf8 shoot.py

Mỗi bước của tình huống a và b: ảnh cả khung 1920×1080 (để tham khảo) + ảnh riêng điện thoại trái (L),
điện thoại phải (R) nền trong suốt và cột "Tác tử AI đang làm gì" (M), chụp ở mật độ 2× để phóng to không vỡ.
shots/meta.json ghi vị trí từng dòng của cột M (để tô nổi một dòng trong video).
"""

import json
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).parent
DEMO = (
    HERE.parent / "web-demo" / "demo.html"
).as_uri()  # index.html nay là trang giới thiệu
OUT = HERE / "shots"
# Cột giữa: ẩn đoạn mô tả đang mở và ghi chú để mọi bước có cùng bố cục (mờ chồng giữa các bước không bị nhảy)
CSS = ".tl .row-d, .tl-note { display: none !important }"

if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    meta = {}
    with sync_playwright() as p:
        browser = p.chromium.launch(
            args=["--force-color-profile=srgb", "--hide-scrollbars"]
        )
        page = browser.new_page(
            viewport={"width": 1920, "height": 1080}, device_scale_factor=2
        )
        for sc in "ab":
            step = 0
            while True:
                page.goto(f"{DEMO}?scenario={sc}&clean=1&step={step}")
                page.evaluate("document.fonts.ready")
                rows = page.locator("#tl > li").count()
                page.screenshot(
                    path=OUT / f"{sc}{step}.png", animations="disabled", scale="css"
                )
                for tag, sel in (("L", ".col-l .phone"), ("R", ".col-r .phone")):
                    page.locator(sel).screenshot(
                        path=OUT / f"{sc}{step}-{tag}.png",
                        animations="disabled",
                        omit_background=True,
                    )
                page.add_style_tag(content=CSS)
                col = page.locator(".col-m")
                col.screenshot(path=OUT / f"{sc}{step}-M.png", animations="disabled")
                box = col.bounding_box()
                meta[f"{sc}{step}"] = {
                    "col": [round(box["width"], 1), round(box["height"], 1)],
                    "rows": [
                        [
                            round(r["x"] - box["x"], 1),
                            round(r["y"] - box["y"], 1),
                            round(r["width"], 1),
                            round(r["height"], 1),
                        ]
                        for r in (
                            li.bounding_box() for li in page.locator("#tl > li").all()
                        )
                    ],
                }
                print(sc, step, "/", rows)
                if step >= rows:
                    break
                step += 1
        browser.close()
    (OUT / "meta.json").write_text(json.dumps(meta, indent=1), "utf-8")
