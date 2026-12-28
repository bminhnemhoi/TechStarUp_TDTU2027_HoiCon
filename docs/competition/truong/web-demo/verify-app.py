"""Tự kiểm nguyên mẫu giao diện (app.html): console, tràn, chuẩn chữ lớn, các luồng bấm, bàn phím, axe, chế độ chụp.

Chạy:  python -X utf8 verify-app.py      → screenshots/app-*.png  (ảnh sản phẩm 2x nằm ở screens/, do gen-screens.py xuất)
"""

import json
import pathlib
import re
import sys

from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent
URL = (HERE / "app.html").as_uri()
SHOTS = HERE / "screenshots"
SHOTS.mkdir(exist_ok=True)
AXE = next(
    HERE.parents[3].glob(
        "node_modules/.pnpm/axe-core@*/node_modules/axe-core/axe.min.js"
    ),
    None,
)
problems: list[str] = []

MOBILE = {  # thẻ → các trạng thái mở thẳng bằng &s=
    "home": [""],
    "ask": ["", "loading", "error", "shot1", "shot2", "shot3", "qr", "voice", "result"],
    "circle": ["", "check"],
    "drill": ["", "chat", "review"],
    "golden": ["", "report"],
}


def check(ok: bool, msg: str) -> None:
    print(("  ok  " if ok else "  LỖI ") + msg)
    if not ok:
        problems.append(msg)


def new_page(browser, w, h, **kw):
    page = browser.new_page(viewport={"width": w, "height": h}, **kw)
    page.on(
        "console", lambda m: m.type == "error" and problems.append(f"console: {m.text}")
    )
    page.on("pageerror", lambda e: problems.append(f"pageerror: {e}"))
    return page


def go(page, query):
    page.goto(URL + query)
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(250)


def fits(page, label):
    wide = page.evaluate("document.documentElement.scrollWidth - innerWidth")
    inner = page.evaluate(
        """() => [...document.querySelectorAll('#pScreen .p-app, #pScreen .p-body, #pScreen .p-chat, #pScreen .p-sheet, #wMain')]
              .filter(e => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map(e => e.className || e.id)"""
    )
    check(
        wide <= 0 and not inner,
        f"{label}: không tràn ngang {(wide, inner) if wide > 0 or inner else ''}",
    )


LARGE_JS = """() => {
  const app = document.querySelector('#pScreen .p-app'), shown = e => e.getClientRects().length > 0;
  const scope = app.querySelector('.p-modal') || app;
  const small = [...app.querySelectorAll('*')].filter(e => shown(e) && !e.closest('.p-shot, .sr-only, svg') &&
      [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 20)
    .map(e => e.textContent.trim().slice(0, 24) + ' ' + getComputedStyle(e).fontSize);
  const low = [...scope.querySelectorAll('button, summary, label:not(.sr-only)')].filter(e => shown(e) && !e.inert && !e.closest('[inert]'))
    .filter(e => (e.matches('label') ? e.closest('li') || e : e).getBoundingClientRect().height < 63.5)
    .map(e => e.textContent.trim().slice(0, 24) + ' ' + Math.round(e.getBoundingClientRect().height));
  const main = [...scope.querySelectorAll('.p-btn')].filter(e => shown(e) && !e.closest('[inert]')).length;
  return {small, low, main};
}"""


def axe(page, label):
    if not AXE:
        return print("  --  bỏ qua axe (không tìm thấy axe-core)")
    page.add_script_tag(path=str(AXE))
    bad = page.evaluate(
        """async () => (await axe.run(document, {resultTypes: ['violations'], preload: false})).violations
              .filter(v => ['serious', 'critical'].includes(v.impact))
              .map(v => v.id + ' ×' + v.nodes.length + ' → ' + v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(' | '))"""
    )
    check(not bad, f"{label}: axe không có lỗi serious/critical {bad or ''}")


with sync_playwright() as p:
    b = p.chromium.launch()
    page = new_page(b, 1440, 900)

    print("Di động: mọi thẻ, mọi trạng thái, thường và chữ lớn")
    for tab, states in MOBILE.items():
        for s in states:
            for large in ("", "&large=1"):
                tag = f"{tab}{':' + s if s else ''}{' chữ lớn' if large else ''}"
                go(page, f"?view=mobile&tab={tab}{'&s=' + s if s else ''}{large}")
                fits(page, tag)
                if large:
                    r = page.evaluate(LARGE_JS)
                    check(
                        not r["small"], f"{tag}: mọi chữ ≥ 20px {r['small'][:4] or ''}"
                    )
                    check(
                        not r["low"],
                        f"{tag}: mọi vùng chạm ≥ 64px {r['low'][:4] or ''}",
                    )
                    check(
                        r["main"] <= 2,
                        f"{tag}: tối đa 2 nút chính (đang có {r['main']})",
                    )
                if s in (
                    "loading",
                    "error",
                    "qr",
                    "voice",
                    "check",
                    "review",
                    "report",
                    "result",
                ) or (large and not s):
                    page.locator("#pMobile .phone").screenshot(
                        path=SHOTS
                        / f"app-{tab}{'-' + s if s else ''}{'-large' if large else ''}.png"
                    )
                if not s:
                    axe(page, tag)

    print("Luồng Hỏi nhanh")
    go(page, "?view=mobile&tab=ask")
    page.click("#pScreen button[type=submit]")
    check(page.inner_text("#pqErr") != "", "ô trống ⇒ báo lỗi, không gửi")
    page.fill(
        "#pq",
        "Tôi là cán bộ công an. Chị chuyển ngay tiền vào tài khoản an toàn, không được nói với ai. <b>x</b>",
    )
    page.click("#pScreen button[type=submit]")
    check(page.locator(".p-loadhead").count() == 1, "gửi ⇒ hiện trạng thái đang tải")
    page.wait_for_selector("#pScreen .p-quote", timeout=4000)
    check(
        "Rất nguy hiểm" in page.inner_text("#pScreen")
        and page.locator("#pScreen .p-quote b").count() == 0,
        "ô nhập tự do dùng bộ luật của demo; nội dung nhập không bị chèn thành HTML",
    )
    page.click("[data-do=share]")
    check(
        "Đã gửi cho Hoa" in page.inner_text("#pScreen"),
        "gửi cho vòng tin cậy ⇒ có xác nhận",
    )
    page.click("[data-do=again]")
    page.click("#pScreen [data-do=shot]")
    check(
        page.locator(".p-shot").count() == 1, "ảnh chụp màn hình: bước đọc chữ trên máy"
    )
    page.wait_for_selector(".p-preview", timeout=5000)
    check(
        "Chỉ phần đã che được gửi đi" in page.inner_text("#pScreen")
        and not re.search(r"\d{6,}", page.inner_text(".p-preview")),
        "bản xem trước: đã che, hỏi đồng ý trước khi gửi",
    )
    page.click("[data-do=consent]")
    page.wait_for_selector("#pScreen .p-ai", timeout=4000)
    check(
        "Nguy cơ cao" in page.inner_text("#pScreen")
        and page.locator("#pScreen .p-list li").count() == 6,
        "kết quả: mức rủi ro, 3 dấu hiệu, 3 việc nên làm",
    )
    go(page, "?view=mobile&tab=ask&s=error")
    page.click("[data-do=retry]")
    page.wait_for_selector("#pScreen .p-quote", timeout=4000)
    check(True, "trạng thái lỗi ⇒ Thử lại chạy được")

    print("Vòng tin cậy, Diễn tập, Giờ vàng")
    go(page, "?view=mobile&tab=circle")
    page.click("[data-s=check]")
    check(
        page.evaluate("document.activeElement.closest('.p-modal') !== null"),
        "mở hộp thoại ⇒ focus vào hộp thoại",
    )
    page.click("[data-do=pw][data-v=bad]")
    check(
        "Dừng lại" in page.inner_text(".p-verdict"),
        "mật khẩu gia đình: trả lời sai ⇒ lời khuyên dừng lại",
    )
    page.keyboard.press("Escape")
    check(page.locator(".p-modal").count() == 0, "phím Esc đóng hộp thoại")
    go(page, "?view=mobile&tab=drill")
    check(page.locator(".p-drillbar").count() == 1, "danh sách bài có nhãn [DIỄN TẬP]")
    page.click("button.p-drill")
    for k in range(3):
        check(
            "[DIỄN TẬP]" in page.inner_text(".p-drillbar"),
            f"lượt {k + 1}: màn trò chuyện mang nhãn [DIỄN TẬP]",
        )
        page.click("[data-do=pick][data-v=safe]")
    check(
        "3/3" in page.inner_text("#pScreen")
        and page.locator(".p-points li").count() == 3
        and "[DIỄN TẬP]" in page.inner_text(".p-drillbar"),
        "cuối bài: nhận xét 3 điểm, vẫn có nhãn [DIỄN TẬP]",
    )
    go(page, "?view=mobile&tab=golden")
    page.locator("[data-chk='1']").check(force=True)
    page.click("[data-s=report]")
    check(
        "Bản nháp" in page.inner_text(".p-sheet")
        and "Đây là trợ lý AI" in page.inner_text(".p-sheet"),
        "đơn trình báo: bản nháp, có nhãn công khai AI",
    )
    page.click("[data-do=close]")
    check(
        page.locator("[data-chk='1']").is_checked()
        and page.locator("[data-chk]").count() == 4,
        "bốn việc tích được, giữ trạng thái sau khi vẽ lại",
    )

    print("Bàn phím và công tắc chữ lớn")
    go(page, "?view=mobile&tab=home")
    page.focus("#pScreen .p-tab[data-go=circle]")
    page.keyboard.press("Enter")
    check(
        page.evaluate("Proto.state.tab") == "circle"
        and page.evaluate("document.activeElement.dataset.go") == "circle",
        "Enter trên thanh điều hướng đổi thẻ, focus ở lại nút",
    )
    page.focus("[data-do=large]")
    page.keyboard.press("Space")
    check(
        page.evaluate("Proto.state.large")
        and page.get_attribute("[data-do=large]", "aria-checked") == "true"
        and "large=1" in page.url,
        "công tắc Chữ lớn bật bằng phím Cách, URL cập nhật",
    )
    check(
        page.locator("#pScreen .p-tabbar").is_hidden()
        and page.locator("#pScreen .p-back").is_visible(),
        "chữ lớn: thanh 5 thẻ nhường chỗ cho nút Trang chủ",
    )
    page.click("#pScreen .p-back")
    check(
        page.evaluate("Proto.state.tab") == "home"
        and page.locator("#pScreen .p-menu button").count() == 3,
        "chữ lớn: Trang chủ có lối vào 3 mục còn lại",
    )

    print("Web")
    for pg in ("family", "agents", "partner"):
        go(page, f"?view=web&page={pg}")
        check(
            page.locator("#pMobile").is_hidden()
            and page.locator("#pBrowser").is_visible(),
            f"web {pg}: chỉ hiện khung trình duyệt, khung điện thoại đã ẩn",
        )
        fits(page, f"web {pg}")
        over = page.evaluate(
            "document.querySelector('#wMain').scrollHeight - document.querySelector('#wMain').clientHeight"
        )
        check(
            over <= 0,
            f"web {pg}: nội dung vừa một khung, không phải cuộn (dư {over}px)",
        )
        axe(page, f"web {pg}")
        page.screenshot(path=SHOTS / f"app-web-{pg}-1440.png")
    go(page, "?view=web&page=family")
    page.click("[data-do=decide][data-v=call]")
    check(
        "Anh đã chọn: Gọi lại cho mẹ" in page.inner_text(".w-decide")
        and "Đã xử lý" in page.inner_text("#wMain"),
        "gia đình: bấm quyết định ⇒ thẻ và bảng thành viên cập nhật",
    )
    page.click("[data-page=agents]")
    check(
        page.locator(".w-node").count() == 9
        and page.locator(".w-st.road").count() == 3,
        "tác tử: 1 luật trên máy + 5 tuyến đầu (đã có) + 2 hậu trường + 1 cổng (lộ trình)",
    )
    page.click("[data-do=queue][data-id=q1][data-v=ok]")
    check(
        "Đã duyệt" in page.inner_text(".w-queue li:first-child"),
        "hàng chờ: bấm Duyệt ⇒ ghi nhận",
    )
    check(
        "chế độ mô phỏng" in page.inner_text("#wMain")
        and "%" not in page.inner_text("#wMain"),
        "kiểm thử: ghi chế độ mô phỏng, không nêu tỷ lệ",
    )
    page.click("[data-page=partner]")
    check(
        "Dữ liệu minh họa" in page.inner_text(".w-head")
        and "minh họa" in page.inner_text(".w-fine"),
        "đối tác: nhãn dữ liệu minh họa nằm ngay trong trang",
    )
    page.click("[data-view=mobile]")
    check(
        page.locator("#pMobile").is_visible() and page.locator("#pWeb").is_hidden(),
        "nút chuyển Di động / Web",
    )
    go(page, "?view=mobile&tab=ask")
    page.screenshot(path=SHOTS / "app-mobile-1440.png")
    page.close()

    print("Chế độ chụp ?clean=1 và màn hẹp")
    for w, h in ((1920, 1080), (1440, 900)):
        page = new_page(b, w, h)
        for q, sel in (
            ("?view=mobile&tab=home&clean=1", "#pMobile .phone"),
            ("?view=web&page=family&clean=1", "#pBrowser"),
        ):
            go(page, q)
            ok = page.evaluate(
                "s => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth; }",
                sel,
            )
            check(
                ok and page.locator(".p-bar").is_hidden(),
                f"clean {w}×{h} {q.split('&')[0][6:]}: khung nằm trọn trong khung nhìn, đầu trang đã ẩn",
            )
        page.screenshot(path=SHOTS / f"app-clean-web-{w}.png")
        page.close()
    page = new_page(b, 390, 844)
    go(page, "?view=mobile&tab=home")
    fits(page, "màn 390, di động")
    page.screenshot(path=SHOTS / "app-390-mobile.png", full_page=True)
    go(page, "?view=web&page=agents")
    fits(page, "màn 390, web (khung cuộn ngang bên trong)")
    page.screenshot(path=SHOTS / "app-390-web.png", full_page=True)
    axe(page, "màn 390")
    page.close()
    b.close()

print("Ảnh xuất và mã nguồn")
idx = json.loads((HERE / "screens" / "index.json").read_text("utf-8"))["screens"]
check(
    len(idx) == 14
    and all(
        (HERE / "screens" / s["file"]).is_file() and s["status"] and s["description"]
        for s in idx
    ),
    f"screens/index.json: {len(idx)} màn, đủ file, tiêu đề, trạng thái, mô tả",
)
src = "".join(
    (HERE / f).read_text("utf-8")
    for f in ("app.html", "app.css", "app-proto.js", "rules.js")
)
check(
    not re.search(r"(?:\+84|\b0)\d{9}\b", src),
    "không có số điện thoại đầy đủ trong mã nguồn",
)
check(
    not re.search(
        r"https?://(?!www\.w3\.org)", src.replace("(?:https?:\\\\/\\\\/|www\\\\.)", "")
    ),
    "không gọi CDN hay URL ngoài",
)

print(f"\n{'ĐẠT' if not problems else 'CHƯA ĐẠT'} — {len(problems)} vấn đề")
for x in problems:
    print(" -", x)
sys.exit(1 if problems else 0)
