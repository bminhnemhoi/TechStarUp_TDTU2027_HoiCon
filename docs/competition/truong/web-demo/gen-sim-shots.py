"""Chụp ba màn hình điện thoại từ phần mô phỏng (demo.html) để trang giới thiệu dùng làm ảnh sản phẩm.

Chạy:  python -X utf8 gen-sim-shots.py     → assets/sim/phone-pause.png, phone-alert.png, phone-ask.png (nền trong suốt, 2x)
"""

import pathlib

from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE / "assets" / "sim"
OUT.mkdir(parents=True, exist_ok=True)
SHOTS = [  # (tên file, tham số URL, cột)
    ("phone-pause", "?scenario=a&step=3", ".col-l"),
    ("phone-alert", "?scenario=a&step=6", ".col-r"),
    ("phone-ask", "?scenario=b&step=4", ".col-l"),
]

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(
        viewport={"width": 1440, "height": 900}, device_scale_factor=2
    )
    for name, query, col in SHOTS:
        page.goto((HERE / "demo.html").as_uri() + query)
        page.evaluate("document.fonts.ready")
        page.add_style_tag(
            content="html, body, .sim, .ctrl { background: transparent !important; }"
        )
        page.wait_for_timeout(500)
        page.locator(f"{col} .phone").screenshot(
            path=OUT / f"{name}.png", omit_background=True
        )
        print(OUT / f"{name}.png")
    browser.close()
