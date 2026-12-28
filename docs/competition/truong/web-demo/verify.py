"""Tự kiểm web demo: chụp ảnh, lỗi console, luật Hỏi nhanh, nút giữ 3 giây, bàn phím, tràn ngang, axe.

Chạy:  python -X utf8 verify.py        (cần Playwright + Chromium; axe-core lấy từ node_modules của repo nếu có)
"""

import pathlib
import re
import sys

from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent
URL = (HERE / "demo.html").as_uri()
SHOTS = HERE / "screenshots"
SHOTS.mkdir(exist_ok=True)
AXE = next(
    HERE.parents[3].glob(
        "node_modules/.pnpm/axe-core@*/node_modules/axe-core/axe.min.js"
    ),
    None,
)

problems: list[str] = []


def check(ok: bool, msg: str) -> None:
    print(("  ok  " if ok else "  LỖI ") + msg)
    if not ok:
        problems.append(msg)


def open_page(browser, w, h, query=""):
    page = browser.new_page(viewport={"width": w, "height": h})
    page.on(
        "console", lambda m: m.type == "error" and problems.append(f"console: {m.text}")
    )
    page.on("pageerror", lambda e: problems.append(f"pageerror: {e}"))
    page.goto(URL + query)
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(350)
    return page


def no_overflow(page, label):
    wide = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    check(wide <= 0, f"{label}: không tràn ngang (dư {wide}px)")
    # chữ trong hai điện thoại không bị cắt
    clipped = page.evaluate(
        """() => [...document.querySelectorAll('.screen .view, .screen .qa')]
              .filter(e => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)
              .map(e => e.className)"""
    )
    check(not clipped, f"{label}: nội dung điện thoại không bị cắt {clipped or ''}")


def axe(page, label):
    if not AXE:
        print("  --  bỏ qua axe (không tìm thấy axe-core)")
        return
    page.add_script_tag(path=str(AXE))
    bad = page.evaluate(
        """async () => (await axe.run(document, {resultTypes: ['violations'], preload: false})).violations
              .filter(v => ['serious', 'critical'].includes(v.impact))
              .map(v => v.id + ' ×' + v.nodes.length + ' → ' + v.nodes.map(n => n.target.join(' ')).slice(0, 4).join(' | '))"""
    )
    check(not bad, f"{label}: axe không có lỗi serious/critical {bad or ''}")


with sync_playwright() as p:
    b = p.chromium.launch()

    print("Desktop 1440×900")
    page = open_page(b, 1440, 900)
    page.screenshot(path=SHOTS / "desktop-1440-full.png", full_page=True)
    page.screenshot(path=SHOTS / "desktop-1440-top.png")
    no_overflow(page, "desktop")
    axe(page, "desktop, bước 0")

    print("Luật Hỏi nhanh")
    levels = page.evaluate(
        """() => [...document.querySelectorAll('#exList button')].map(b => { b.click(); return document.querySelector('.out-level').textContent; })"""
    )
    check(
        levels == ["Nguy cơ cao", "Rất nguy hiểm", "Rất nguy hiểm", "Nguy cơ cao"],
        f"4 ví dụ ra đúng mức: {levels}",
    )
    fake_phone = (
        "09" + "0" * 5 + "482"
    )  # số hư cấu, ghép lúc chạy để không nằm nguyên trong mã nguồn
    r = page.evaluate(
        "t => SimDemo.analyze(t)",
        f"Tối nay 7 giờ họp lớp ở quán cũ nhé, gọi mình số {fake_phone}.",
    )
    check(
        r["level"] == "none" and r["masked"] == 1,
        f"tin vô hại ⇒ chưa thấy dấu hiệu, phát hiện 1 dãy số cần che: {r['level']}, {r['masked']}",
    )
    r = page.evaluate("t => SimDemo.analyze(t)", "Xem tại dichvucong.gov.vn")
    check(
        r["level"] == "none" and r["official"] == "dichvucong.gov.vn",
        "địa chỉ .gov.vn không bị báo nhầm",
    )
    r = page.evaluate(
        "t => SimDemo.analyze(t)", "<img src=x onerror=alert(1)> bit.ly/abc"
    )
    check(
        r["level"] != "none" and all("<img" not in s for s in r["signs"]),
        "không chèn nguyên văn người dùng nhập vào kết quả",
    )
    page.fill("#askIn", "")
    page.click("#askForm button[type=submit]")
    check(page.inner_text("#askErr") != "", "ô trống ⇒ có thông báo lỗi")
    page.click("#exList li:nth-child(2) button")
    page.locator("#hoi-nhanh").screenshot(path=SHOTS / "desktop-1440-hoi-nhanh.png")
    axe(page, "desktop, có kết quả Hỏi nhanh")
    page.close()

    for sc in "abcd":
        print(f"Tình huống {sc}")
        page = open_page(b, 1440, 900, f"?scenario={sc}&step=end")
        page.locator("#mo-phong").screenshot(path=SHOTS / f"scenario-{sc}-end.png")
        no_overflow(page, f"{sc} bước cuối")
        axe(page, f"{sc} bước cuối")
        n = page.evaluate("document.querySelectorAll('#tl .row').length")
        for step in range(1, n):  # mọi bước giữa: không tràn, không cắt chữ
            page.goto(URL + f"?scenario={sc}&step={step}")
            page.wait_for_timeout(120)
            no_overflow(page, f"{sc} bước {step}")
            if step in (3, 4, 6):
                page.locator("#stage").screenshot(
                    path=SHOTS / f"scenario-{sc}-step{step}.png"
                )
        page.close()

    print("Nút giữ 3 giây + bàn phím")
    page = open_page(b, 1440, 900, "?scenario=a&step=3")
    page.evaluate(
        "document.querySelector('.ctrl').scrollIntoView()"
    )  # cuộn trước: trang trượt dưới con trỏ sẽ hủy lần giữ
    hold = page.locator("[data-hold]")
    box = hold.bounding_box()
    check(
        box["height"] >= 64 and page.locator(".e-btn").bounding_box()["height"] >= 64,
        "nút trong máy bà Lan cao ≥ 64px",
    )
    small = page.evaluate(
        """() => [...document.querySelectorAll('#scrL .elder *')].filter(e => e.children.length === 0 && e.textContent.trim() && !e.closest('.sr-only') && parseFloat(getComputedStyle(e).fontSize) < 20).map(e => e.textContent)"""
    )
    check(not small, f"chữ trong màn dừng ≥ 20px {small or ''}")
    for st in (
        0,
        1,
        7,
        9,
    ):  # màn chính, màn gọi, con gọi lại, kết quả: cũng phải ≥ 20px (app ngân hàng giả và thanh trạng thái không tính)
        page.goto(URL + f"?scenario=a&step={st}")
        tiny = page.evaluate(
            """() => [...document.querySelectorAll('#scrL .view *')].filter(e => e.children.length === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 20).map(e => e.textContent)"""
        )
        check(not tiny, f"máy bà Lan bước {st}: chữ ≥ 20px {tiny or ''}")
    page.goto(URL + "?scenario=a&step=3")
    page.evaluate("document.querySelector('.ctrl').scrollIntoView()")
    box = page.locator("[data-hold]").bounding_box()
    page.mouse.move(box["x"] + 40, box["y"] + 20)
    page.mouse.down()
    page.wait_for_timeout(1200)
    page.mouse.up()
    check(
        page.evaluate("SimDemo.state.held") is False,
        "giữ 1,2 giây rồi thả ⇒ chưa đi tiếp",
    )
    page.mouse.down()
    page.wait_for_timeout(1600)
    page.screenshot(path=SHOTS / "scenario-a-holding.png")
    page.wait_for_timeout(1700)
    page.mouse.up()
    check(
        page.evaluate("SimDemo.state.held") is True,
        "giữ đủ 3 giây ⇒ đi tiếp và được ghi lại",
    )
    page.locator("#stage").screenshot(path=SHOTS / "scenario-a-held.png")

    page.goto(URL)
    page.focus("#tab-a")
    page.keyboard.press("ArrowRight")
    check(page.evaluate("SimDemo.state.id") == "b", "phím mũi tên chuyển tình huống")
    page.focus("#btnNext")
    for _ in range(5):
        page.keyboard.press("Enter")
    check(page.evaluate("SimDemo.state.i") == 5, "Bước tiếp bằng bàn phím")
    page.focus("#scrL .act")
    page.keyboard.press("Enter")
    check(
        page.evaluate("SimDemo.state.i") == 6
        and page.evaluate("document.activeElement !== document.body"),
        "bấm nút trong điện thoại bằng bàn phím, không mất focus",
    )
    page.goto(URL + "?scenario=a&step=5")
    page.click("#scrR .act[data-id=allow]")
    page.click("#btnNext")
    page.click("#btnNext")
    page.locator("#stage").screenshot(path=SHOTS / "scenario-a-allow.png")
    no_overflow(page, "a nhánh cho phép")
    page.close()

    print("Chế độ quay video 1920×1080")
    page = open_page(b, 1920, 1080, "?scenario=a&autoplay=1&clean=1&speed=6")
    page.wait_for_function(
        "SimDemo.state.i === 9 && !SimDemo.state.playing", timeout=30000
    )
    page.wait_for_timeout(400)
    page.screenshot(path=SHOTS / "clean-1920-a-end.png")
    check(
        page.evaluate("document.querySelector('.mast').offsetParent === null"),
        "clean: đầu trang đã ẩn",
    )
    fits = page.evaluate(
        "(() => { const r = document.querySelector('#stage').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; })()"
    )
    check(fits, "clean: 3 cột nằm trọn trong khung 1920×1080")
    page.goto(URL + "?scenario=a&clean=1&step=3")
    page.wait_for_timeout(300)
    page.screenshot(path=SHOTS / "clean-1920-a-pause.png")
    page.keyboard.press("ArrowRight")
    check(
        page.evaluate("SimDemo.state.i") == 4,
        "clean: phím → bước tiếp khi thanh điều khiển bị ẩn",
    )
    page.goto(URL + "?scenario=c&clean=1&step=end")
    page.wait_for_timeout(300)
    page.screenshot(path=SHOTS / "clean-1920-c-end.png")
    page.close()

    ctx = b.new_context(
        viewport={"width": 1440, "height": 900}, reduced_motion="reduce"
    )
    page = ctx.new_page()
    page.goto(URL + "?scenario=b&autoplay=1&speed=8")
    page.wait_for_function(
        "SimDemo.state.i === 7 && !SimDemo.state.playing", timeout=30000
    )
    check(True, "giảm chuyển động: tự chạy vẫn tới bước cuối")
    ctx.close()

    print("Mobile 390×844 và 360")
    page = open_page(b, 390, 844)
    page.screenshot(path=SHOTS / "mobile-390-full.png", full_page=True)
    page.screenshot(path=SHOTS / "mobile-390-top.png")
    no_overflow(page, "mobile 390")
    page.goto(URL + "?scenario=a&step=3")
    page.locator("#stage").scroll_into_view_if_needed()
    page.evaluate("document.querySelector('#stage').scrollIntoView()")
    page.wait_for_timeout(200)
    page.screenshot(path=SHOTS / "mobile-390-pause.png")
    page.goto(URL + "?scenario=b&step=end")
    page.screenshot(path=SHOTS / "mobile-390-b-end-full.png", full_page=True)
    no_overflow(page, "mobile 390, b bước cuối")
    axe(page, "mobile")
    page.close()
    page = open_page(b, 360, 740, "?scenario=d&step=end")
    no_overflow(page, "mobile 360")
    page.close()
    page = open_page(b, 1024, 768, "?scenario=a&step=6")
    page.screenshot(path=SHOTS / "tablet-1024-full.png", full_page=True)
    no_overflow(page, "tablet 1024")
    page.close()
    b.close()

print("Mã nguồn")
src = "".join(
    (HERE / f).read_text("utf-8")
    for f in ("demo.html", "app.js", "styles.css", "brand.js")
)
check(
    not re.search(r"(?:\+84|\b0)\d{9}\b", src),
    "không có số điện thoại đầy đủ trong mã nguồn",
)
check(not re.search(r"https?://(?!www\.w3\.org)", src), "không gọi CDN hay URL ngoài")

print(f"\n{'ĐẠT' if not problems else 'CHƯA ĐẠT'} — {len(problems)} vấn đề")
for x in problems:
    print(" -", x)
sys.exit(1 if problems else 0)
