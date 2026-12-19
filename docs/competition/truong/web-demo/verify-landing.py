"""Tự kiểm trang giới thiệu (index.html + landing.css/js): ảnh chụp, lỗi console, tràn ngang, axe, tương phản chữ trên ảnh, bàn phím.

Chạy:  python -X utf8 verify-landing.py      → screenshots/landing-*.png
"""

import io
import pathlib
import sys

from PIL import Image, ImageFilter
from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent
URL = (HERE / "index.html").as_uri()
SHOTS = HERE / "screenshots"
SHOTS.mkdir(exist_ok=True)
AXE = next(
    HERE.parents[3].glob(
        "node_modules/.pnpm/axe-core@*/node_modules/axe-core/axe.min.js"
    ),
    None,
)
SECTIONS = [
    "van-de",
    "khoang-trong",
    "cach-hoat-dong",
    "mo-phong",
    "giao-dien",
    "danh-cho-ai",
    "nguyen-tac",
    "that-toi-dau",
    "doi",
]

problems: list[str] = []


def check(ok: bool, msg: str) -> None:
    print(("  ok  " if ok else "  LỖI ") + msg)
    if not ok:
        problems.append(msg)


def open_page(browser, w, h, **ctx):
    page = browser.new_page(viewport={"width": w, "height": h}, **ctx)
    page.on(
        "console", lambda m: m.type == "error" and problems.append(f"console: {m.text}")
    )
    page.on("pageerror", lambda e: problems.append(f"pageerror: {e}"))
    page.goto(URL)
    page.evaluate("document.fonts.ready")
    page.evaluate(
        "Promise.all([...document.querySelectorAll('.hero-media img')].map(i => i.decode().catch(() => 0)))"
    )  # ảnh hero giải mã xong mới chụp
    page.wait_for_timeout(500)
    return page


def scroll_through(page):
    """Cuộn hết trang để kích hoạt hiệu ứng xuất hiện và ảnh lazy, rồi chờ ảnh tải xong."""
    page.evaluate(
        """async () => { for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.6) { scrollTo(0, y); await new Promise(r => setTimeout(r, 140)); }
              await Promise.race([new Promise(r => setTimeout(r, 8000)), Promise.all([...document.images].filter(i => i.getClientRects().length).map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })))]); scrollTo(0, 0); }"""
    )
    page.wait_for_timeout(900)


def lum(c):
    r, g, b = (
        ((v / 255) / 12.92)
        if v / 255 <= 0.04045
        else (((v / 255) + 0.055) / 1.055) ** 2.4
        for v in c[:3]
    )
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast_on_photo(page, section_sel, text_sels, label, need=7.0):
    """Tương phản chữ trên ảnh, đo trên ảnh chụp thật.

    Lấy khung của từng DÒNG CHỮ (Range.getClientRects, không phải hộp khối rộng hơn chữ), ẩn chữ, chụp nền
    (ảnh + lớp phủ + hạt nhiễu), làm mịn 5×5 px để bỏ hạt nhiễu đơn lẻ rồi lấy điểm SÁNG nhất dưới mỗi dòng.
    """
    sec = page.locator(section_sel)
    sec.scroll_into_view_if_needed()
    page.evaluate(
        "sel => Promise.all([...document.querySelectorAll(sel + ' img.ph')].map(i => i.decode().catch(() => 0)))",
        section_sel,
    )
    page.wait_for_timeout(300)
    boxes = page.evaluate(
        """([sec, sels]) => { const s = document.querySelector(sec).getBoundingClientRect();
              return sels.flatMap(q => [...document.querySelectorAll(sec + ' ' + q)].flatMap(e => {
                if (e.getBoundingClientRect().width <= 1) return [];  // chữ ẩn cho trình đọc màn hình (khung 1 px): không đo
                const c = getComputedStyle(e).color.match(/[0-9.]+/g).map(Number), r = document.createRange(); r.selectNodeContents(e);
                return [...r.getClientRects()].map(b => ({q, x: b.left - s.left, y: b.top - s.top, w: b.width, h: b.height, color: c})); })); }""",
        [section_sel, text_sels],
    )
    page.add_style_tag(
        content=f"{section_sel} .wrap, .nav, .skip {{ visibility: hidden !important; }}"  # phần tử cố định (thanh điều hướng, liên kết bỏ qua) không được lọt vào ảnh đo
    )
    img = (
        Image.open(io.BytesIO(sec.screenshot()))
        .convert("RGB")
        .filter(ImageFilter.BoxBlur(2))
    )
    page.evaluate("document.head.lastElementChild.remove()")
    worst, low = {}, 99.0
    for b in boxes:
        x0, y0 = max(0, int(b["x"])), max(0, int(b["y"]))
        x1, y1 = (
            min(img.width, int(b["x"] + b["w"]) + 1),
            min(img.height, int(b["y"] + b["h"]) + 1),
        )
        if x1 - x0 < 2 or y1 - y0 < 2:
            continue
        region = img.crop((x0, y0, x1, y1))
        bg = max(
            lum(region.getpixel((x, y)))
            for x in range(region.width)
            for y in range(region.height)
        )
        fg = lum(b["color"])
        ratio = (max(fg, bg) + 0.05) / (min(fg, bg) + 0.05)
        worst[b["q"]] = min(worst.get(b["q"], 99.0), ratio)
        low = min(low, ratio)
    bad = {q: round(r, 1) for q, r in worst.items() if r < need}
    check(
        not bad,
        f"{label}: tương phản chữ trên ảnh ≥ {need}:1 ở mọi dòng (thấp nhất {low:.1f}:1) {bad or ''}",
    )


def axe(page, label):
    if not AXE:
        print("  --  bỏ qua axe (không tìm thấy axe-core)")
        return
    page.add_script_tag(path=str(AXE))
    bad = page.evaluate(
        """async () => (await axe.run(document, {resultTypes: ['violations'], preload: false, iframes: false})).violations
              .filter(v => ['serious', 'critical'].includes(v.impact))
              .map(v => v.id + ' ×' + v.nodes.length + ' → ' + v.nodes.map(n => n.target.join(' ')).slice(0, 4).join(' | '))"""
    )
    check(not bad, f"{label}: axe không có lỗi serious/critical {bad or ''}")


def photo_contrast(page, tag):
    """Ba phần có chữ nằm trên ảnh: hero, Vấn đề, Nguyên tắc."""
    contrast_on_photo(
        page,
        ".hero",
        [
            "h1",
            ".lead",
            ".kicker",
            ".btn-line",
            ".hero-stats dt",
            ".hero-stats dd",
            ".hero-stats cite",
        ],
        f"hero {tag}",
    )
    contrast_on_photo(
        page,
        "#van-de",
        [
            "h2",
            ".vd-insight",
            ".vd-note",
            ".vd-news h3",
            ".clips blockquote",
            ".clips cite",
            ".clip figcaption b",
            ".clip figcaption span",
            ".clip figcaption i",
            ".clip figcaption q",
            ".label",
        ],
        f"vấn đề {tag}",
    )
    contrast_on_photo(
        page,
        "#nguyen-tac",
        ["h2", ".nt-list b", ".nt-list li > span", ".label"],
        f"nguyên tắc {tag}",
    )


with sync_playwright() as p:
    b = p.chromium.launch()

    print("Desktop 1440×900")
    page = open_page(b, 1440, 900)
    page.screenshot(path=SHOTS / "landing-1440-hero.png")
    photos = page.evaluate("document.querySelectorAll('.shot > img.ph').length")
    slots = page.evaluate("document.querySelectorAll('[data-slot]').length")
    check(photos == slots, f"mọi ô ảnh đã có ảnh thật ({photos}/{slots})")
    scroll_through(page)
    broken = page.evaluate(
        "[...document.images].filter(i => i.getClientRects().length && !i.naturalWidth).map(i => i.getAttribute('src'))"
    )
    check(not broken, f"không có ảnh hỏng {broken or ''}")
    page.screenshot(path=SHOTS / "landing-1440-full.png", full_page=True)
    wide = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    check(wide <= 0, f"desktop: không tràn ngang (dư {wide}px)")
    for sid in SECTIONS:
        page.evaluate("id => document.getElementById(id).scrollIntoView()", sid)
        page.wait_for_timeout(1700 if sid == "mo-phong" else 500)
        page.screenshot(path=SHOTS / f"landing-1440-{sid}.png")
    page.evaluate("scrollTo(0, document.body.scrollHeight)")
    page.wait_for_timeout(400)
    page.screenshot(path=SHOTS / "landing-1440-footer.png")
    photo_contrast(page, "1440")
    check(
        page.evaluate("document.getElementById('nav').classList.contains('is-solid')"),
        "thanh điều hướng đổi sang nền giấy khi đã qua hero",
    )
    check(
        "scenario=a" in page.get_attribute("#simFrame", "src"),
        "khung mô phỏng đã nạp tình huống a",
    )
    page.click("#simTabs button[data-sc=c]")
    check(
        "scenario=c" in page.get_attribute("#simFrame", "src")
        and "scenario=c" in page.get_attribute("#simOpen", "href"),
        "bộ chọn đổi tình huống của khung nhúng và của liên kết mở toàn màn hình",
    )
    fr = page.frame_locator("#simFrame")
    fr.locator("#tl .row").first.wait_for(timeout=8000)
    check(
        fr.locator("#capL").inner_text().startswith("Anh Huy"),
        "khung nhúng hiện đúng tình huống đã chọn",
    )
    clips = page.evaluate(
        """() => [...document.querySelectorAll('.clips.is-news a.clip')].map(a => ({ok: /^https:\\/\\//.test(a.href) && a.target === '_blank' && a.rel.includes('noopener'),
              img: a.querySelector('img').naturalWidth > 0, cap: a.querySelector('figcaption').innerText.trim().length > 12}))"""
    )
    check(
        5 <= len(clips) <= 6 and all(c["ok"] and c["img"] and c["cap"] for c in clips),
        f"báo chí ghi nhận: {len(clips)} ảnh bài báo thật, có chú thích, mở bài gốc ở thẻ mới (rel=noopener)",
    )
    lay = page.evaluate(
        """() => { const li = [...document.querySelectorAll('.clips.is-news li')], x = li.map(e => Math.round(e.getBoundingClientRect().left));
              const cols = [...new Set(x)].sort((a, b) => a - b), ol = document.querySelector('.clips').getBoundingClientRect();
              return {pages: li.filter(e => /-page\\.jpg$/.test(e.querySelector('img').getAttribute('src'))).length, cols: cols.length,
                      firstIsPage: cols.every(c => li.find(e => Math.round(e.getBoundingClientRect().left) === c).classList.contains('is-page')),
                      inside: li.every(e => e.getBoundingClientRect().right <= ol.right + 1)}; }"""
    )
    check(
        lay["pages"] == 3 and lay["cols"] == 3 and lay["firstIsPage"] and lay["inside"],
        f"báo chí ghi nhận: 3 thẻ là trang báo có ảnh, masonry 3 cột, mỗi cột mở đầu bằng một trang báo {lay}",
    )
    page.add_style_tag(
        content=".nav, .skip { visibility: hidden !important; } .rv { opacity: 1 !important; transform: none !important; }"
    )
    page.locator(".vd-news").screenshot(path=SHOTS / "landing-1440-bao-chi.png")
    page.locator("#van-de").screenshot(path=SHOTS / "landing-1440-van-de-full.png")
    page.evaluate("document.head.lastElementChild.remove()")
    who = page.evaluate(
        "[...document.querySelectorAll('.who-news a')].filter(a => /^https:\\/\\//.test(a.href) && a.target === '_blank' && a.rel.includes('noopener')).length"
    )
    check(who == 5, f"dành cho ai: mỗi nhóm một bài báo liên quan ({who}/5)")
    faces = page.evaluate(
        "[...document.querySelectorAll('#team .face img')].map(i => ({ok: i.naturalWidth > 0, r: i.getBoundingClientRect().width / i.getBoundingClientRect().height, fit: getComputedStyle(i).objectFit}))"
    )
    check(
        len(faces) == 3
        and all(
            f["ok"] and abs(f["r"] - 0.8) < 0.01 and f["fit"] == "cover" for f in faces
        ),
        "đội: 3 ảnh chân dung, khung dọc 4:5, không méo",
    )
    axe(page, "desktop")

    print("Bàn phím")
    page.close()
    page = open_page(b, 1440, 900)
    page.keyboard.press("Tab")
    check(
        page.evaluate("document.activeElement.className") == "skip"
        and page.evaluate(
            "(() => { const r = document.activeElement.getBoundingClientRect(); return r.width > 100 && r.height >= 44 && r.top >= 0; })()"
        ),
        "Tab đầu tiên là liên kết bỏ qua, hiện rõ khi được focus",
    )
    page.screenshot(
        path=SHOTS / "landing-1440-skip-focus.png",
        clip={"x": 0, "y": 0, "width": 700, "height": 120},
    )
    order = []
    for _ in range(8):
        page.keyboard.press("Tab")
        order.append(
            page.evaluate("document.activeElement.textContent.trim().slice(0, 24)")
        )
    check(
        "Vấn đề" in order and "Xem mô phỏng 60 giây" in order,
        f"Tab đi qua điều hướng và nút hero: {order}",
    )
    page.close()

    for w, h in ((1920, 1080), (1024, 768)):
        print(f"Màn {w}×{h}")
        page = open_page(b, w, h)
        page.screenshot(path=SHOTS / f"landing-{w}-hero.png")
        scroll_through(page)
        page.screenshot(path=SHOTS / f"landing-{w}-full.png", full_page=True)
        wide = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        check(wide <= 0, f"{w}: không tràn ngang (dư {wide}px)")
        photo_contrast(page, str(w))
        page.close()

    print("Mobile 390×844")
    page = open_page(b, 390, 844)
    page.screenshot(path=SHOTS / "landing-390-hero.png")
    scroll_through(page)
    page.screenshot(path=SHOTS / "landing-390-full.png", full_page=True)
    photo_contrast(page, "390")
    page.evaluate(
        "document.querySelector('.vd-news').scrollIntoView({block: 'start'}); scrollBy(0, -70)"
    )
    page.wait_for_timeout(500)
    page.screenshot(path=SHOTS / "landing-390-bao-chi.png")
    strip = page.evaluate(
        "(() => { const o = document.querySelector('.clips.is-news'); return o.scrollWidth > o.clientWidth + 50 && getComputedStyle(o).overflowX === 'auto'; })()"
    )
    check(strip, "mobile: báo chí ghi nhận là dải cuộn ngang")
    page.evaluate(
        "document.querySelector('.clips.is-news').scrollTo({left: 9999}); scrollTo(0, 0)"
    )
    wide = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    check(wide <= 0, f"mobile: không tràn ngang (dư {wide}px)")
    check(
        page.evaluate("getComputedStyle(document.querySelector('.sim-frame')).display")
        == "none"
        and not (page.get_attribute("#simFrame", "src") or "").count("autoplay=1"),
        "mobile: thay khung nhúng bằng ảnh chụp",
    )
    axe(page, "mobile")
    page.close()

    print("Giảm chuyển động")
    ctx = b.new_context(
        viewport={"width": 1440, "height": 900}, reduced_motion="reduce"
    )
    page = ctx.new_page()
    page.goto(URL)
    page.wait_for_timeout(400)
    page.evaluate("scrollTo(0, 500)")
    page.wait_for_timeout(300)
    check(
        page.evaluate("document.querySelector('.hero-media').style.transform") == "",
        "giảm chuyển động: không parallax",
    )
    check(
        page.evaluate("getComputedStyle(document.querySelector('#doi .rv')).opacity")
        == "1",
        "giảm chuyển động: nội dung hiện sẵn",
    )
    ctx.close()

    print("Đường dẫn cũ của trang mô phỏng")
    page = b.new_page(viewport={"width": 1920, "height": 1080})
    page.on("pageerror", lambda e: problems.append(f"pageerror: {e}"))
    page.goto(URL + "?scenario=b&clean=1&step=3")  # đúng kiểu gọi của video/shoot.py
    page.wait_for_url("**/demo.html?scenario=b&clean=1&step=3", timeout=8000)
    rows = page.locator("#tl > li").count()
    check(
        rows == 7
        and page.evaluate("SimDemo.state.i") == 3
        and page.locator(".col-l .phone").is_visible(),
        f"index.html?scenario=…&clean=1&step=… chuyển tiếp sang demo.html, giữ nguyên tham số ({rows} bước)",
    )
    page.goto(URL + "#mo-phong")
    page.wait_for_timeout(300)
    check(
        page.url.split("/")[-1].startswith("index.html"),
        "index.html không tham số vẫn là trang giới thiệu",
    )
    page.close()
    b.close()

print("Mã nguồn")
src = "".join(
    (HERE / f).read_text("utf-8") for f in ("index.html", "landing.js", "landing.css")
)
import re  # noqa: E402

check(
    not re.search(r"(?:\+84|\b0)\d{9}\b", src),
    "không có số điện thoại đầy đủ trong mã nguồn",
)
check(not re.search(r"https?://(?!www\.w3\.org)", src), "không gọi CDN hay URL ngoài")

print(f"\n{'ĐẠT' if not problems else 'CHƯA ĐẠT'} — {len(problems)} vấn đề")
for x in problems:
    print(" -", x)
sys.exit(1 if problems else 0)
