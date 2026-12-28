"""Xuất ảnh màn hình sản phẩm từ nguyên mẫu (app.html) vào screens/ + screens/index.json.

Chạy:  python -X utf8 gen-screens.py     (ảnh 2x: điện thoại 680×1380 nền trong suốt, web 2480×1600)
Tiêu đề, mô tả và trạng thái trong index.json lấy thẳng từ META của app-proto.js, không gõ lại ở đây.
"""

import json
import pathlib

from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE / "screens"
OUT.mkdir(exist_ok=True)
URL = (HERE / "app.html").as_uri()

# (tên file, tham số URL, ghi chú thêm cho tiêu đề, các nút cần bấm trước khi chụp)
SHOTS = [
    ("mobile-home", "?view=mobile&tab=home", "", []),
    ("mobile-home-large", "?view=mobile&tab=home&large=1", "chữ lớn", []),
    ("mobile-ask", "?view=mobile&tab=ask", "", []),
    ("mobile-ask-large", "?view=mobile&tab=ask&large=1", "chữ lớn", []),
    (
        "mobile-ask-shot-1-read",
        "?view=mobile&tab=ask&s=shot1",
        "bước 1: đọc chữ trên máy",
        [],
    ),
    (
        "mobile-ask-shot-2-preview",
        "?view=mobile&tab=ask&s=shot2",
        "bước 2: xem trước, đồng ý",
        [],
    ),
    ("mobile-ask-shot-3-result", "?view=mobile&tab=ask&s=shot3", "bước 3: kết quả", []),
    ("mobile-circle", "?view=mobile&tab=circle", "", []),
    ("mobile-drill", "?view=mobile&tab=drill", "", []),
    (
        "mobile-drill-chat",
        "?view=mobile&tab=drill&s=chat",
        "",
        ["[data-do=pick][data-v=safe]"],
    ),
    ("mobile-golden", "?view=mobile&tab=golden", "", []),
    ("web-family", "?view=web&page=family", "", []),
    ("web-agents", "?view=web&page=agents", "", []),
    ("web-partner", "?view=web&page=partner", "", []),
]

index = []
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(
        viewport={"width": 1440, "height": 1000},
        device_scale_factor=2,
        reduced_motion="reduce",
    )
    for name, query, extra, clicks in SHOTS:
        page.goto(URL + query)
        page.evaluate("document.fonts.ready")
        for sel in clicks:
            page.click(sel)
        page.add_style_tag(
            content="html, body { background: transparent !important; } .p-shot::after { display: none; }"
        )
        page.wait_for_timeout(450)
        web = "view=web" in query
        target = page.locator("#pBrowser" if web else "#pMobile .phone")
        target.screenshot(
            path=OUT / f"{name}.png", omit_background=True
        )  # góc bo trong suốt, đặt lên nền nào cũng được
        m = page.evaluate("Proto.meta()")
        index.append(
            {
                "file": f"{name}.png",
                "title": m["title"] + (f" ({extra})" if extra else ""),
                "platform": "web" if web else "mobile",
                "status": [s["label"] for s in m["status"]],
                "status_detail": [f"{s['label']}: {s['scope']}" for s in m["status"]],
                "description": m["desc"],
                "url": "app.html" + query,
            }
        )
        print(name, "·", " + ".join(index[-1]["status"]))
    browser.close()

(OUT / "index.json").write_text(
    json.dumps(
        {
            "note": "Nguyên mẫu giao diện, dữ liệu minh họa. Khi dùng ảnh trong slide, thuyết minh, video: ghi kèm trạng thái của màn (trường status).",
            "screens": index,
        },
        ensure_ascii=False,
        indent=2,
    )
    + "\n",
    "utf-8",
)
print("screens/index.json:", len(index), "màn")
