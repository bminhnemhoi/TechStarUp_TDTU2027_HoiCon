"""Xuất bộ slide ra PDF 16:9 (mỗi slide một trang) bằng Playwright.

    python -X utf8 build.py                 # sinh brand.js, soát bố cục, xuất PDF
    python -X utf8 build.py --png <thư mục> # thêm PNG từng slide (rộng 1280) và các tấm ghép 2×2 để soát bằng mắt
    python -X utf8 build.py --demo          # chụp lại ảnh sản phẩm từ ../web-demo vào img/ (sau khi web demo đổi)
    python -X utf8 build.py --photos        # cắt lại ảnh thật vào img/ và ghi PHOTO-CREDITS.md (sau khi đổi danh sách PHOTOS)

Tên dự án lấy từ ../brand.json; đổi tên thì chạy lại file này kèm --demo để ảnh sản phẩm mang tên mới.
"""

import io
import json
import pathlib
import sys
import urllib.request

from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
IMG = HERE / "img"
TEAM_PHOTOS = (
    ROOT / "web-demo" / "assets" / "photos"
)  # bộ ảnh của nhóm, có photos.json ghi tác giả và giấy phép

# Ảnh sản phẩm chụp từ trang mô phỏng: (tên file, tham số URL, phần tử cần chụp).
DEMO_SHOTS = [
    ("phone-call.png", "scenario=a&step=1", ".col-l .phone"),
    ("phone-bank.png", "scenario=a&step=2", ".col-l .phone"),
    ("phone-pause.png", "scenario=a&step=3", ".col-l .phone"),
    ("phone-guardian.png", "scenario=a&step=6", ".col-r .phone"),
    ("phone-ask.png", "scenario=b&step=4", ".col-l .phone"),
]

# Ảnh thật dùng trên slide. Mỗi dòng: tên file xuất | nguồn | khung cắt | kích thước xuất | slide.
#   nguồn     = tên ảnh trong bộ của nhóm (web-demo/assets/photos), hoặc "unsplash:<mã CDN>:<mã trang>:<tác giả>" cho ảnh nhóm slide tự tìm
#   khung cắt = tâm x, tâm y, bề rộng — theo tỷ lệ ảnh gốc; chọn sau khi mở xem ảnh để chủ thể không bị cắt
# Mọi ảnh giảm bão hòa còn 78% cho hợp bảng màu mực – giấy; nền tối thì phủ thêm lớp mực trong CSS.
PHOTOS = [
    row.split(" | ")
    for row in """\
p-cover | hero-chu-xem-dien-thoai-pho-dem | 0.5175 0.50 0.635 | 960 1006 | 1 Bìa
p-homes | thanh-pho-chung-cu-sang-den-16x9 | 0.50 0.50 1.00 | 1920 1080 | 2 Thực trạng (nền)
p-young | nguoi-tre-ca-phe-ben-cua-so | 0.52 0.42 0.72 | 760 500 | 3 Hai nhóm tuổi
p-older | hero-ban-tay-cu-cam-dien-thoai | 0.40 0.52 0.75 | 760 500 | 3 Hai nhóm tuổi
p-circle | gia-dinh-hien-nha-buoi-toi | 0.58 0.58 0.62 | 1122 1032 | 8 Vòng tin cậy
p-family | gia-dinh-bua-com-ba-the-he | 0.47 0.60 0.95 | 1412 560 | 19 Giá và doanh thu
p-hands | unsplash:1773234005378-ceebf3c877b9:mwGrAl1X514:Thomas Griggs | 0.50 0.56 1.00 | 1920 1080 | 22 Kết (nền)
""".splitlines()
]

# Soát bố cục trong trình duyệt: tiêu đề quá 2 dòng, phần tử tràn khung nội dung, chữ nhỏ hơn mức cho phép, ảnh thiếu.
CHECK_JS = r"""() => {
  const out = [];
  document.querySelectorAll('.slide').forEach((s, i) => {
    const n = i + 1, body = s.querySelector('.body').getBoundingClientRect();
    const ttl = s.querySelector('.ttl');
    if (ttl) {
      const lines = Math.round(ttl.getBoundingClientRect().height / parseFloat(getComputedStyle(ttl).lineHeight));
      if (lines > 2) out.push(`slide ${n}: tiêu đề ${lines} dòng`);
    }
    s.querySelectorAll('.body *').forEach((e) => {
      const r = e.getBoundingClientRect(), txt = (e.textContent || '').trim().slice(0, 40);
      if (!r.width || !r.height || e.matches('.frame img')) return; // ảnh báo dài hơn khung là chủ ý: khung che phần cuối
      if (r.right > body.right + 1 || r.left < body.left - 1 || r.bottom > body.bottom + 1 || r.top < body.top - 12)
        out.push(`slide ${n}: tràn khung <${e.tagName.toLowerCase()} class="${e.getAttribute('class') || ''}"> ${txt}`);
      if ([...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) {
        const fs = parseFloat(getComputedStyle(e).fontSize), min = e.closest('.credit') ? 14 : e.closest('.src, .by, .refs, .ctx i, .wall, .np, .newslist') ? 16 : 20;
        if (fs < min - 0.01) out.push(`slide ${n}: chữ ${fs}px nhỏ hơn ${min}px: ${txt}`);
      }
    });
    s.querySelectorAll('img').forEach((im) => { if (!im.naturalWidth) out.push(`slide ${n}: thiếu ảnh ${im.getAttribute('src')}`); });
  });
  return out;
}"""


def capture_demo(browser, brand_name: str) -> None:
    """Mở ../web-demo, nhảy tới bước cần và chụp riêng từng phần tử vào img/ (nền trong suốt)."""
    demo = ROOT / "web-demo" / "demo.html"  # trang mô phỏng (index.html nay là trang giới thiệu)
    if not demo.exists():
        sys.exit("Chưa có web-demo/demo.html nên không chụp được ảnh sản phẩm.")
    IMG.mkdir(exist_ok=True)
    page = browser.new_page(
        viewport={"width": 1920, "height": 1080}, device_scale_factor=1.5
    )
    for name, query, selector in DEMO_SHOTS:
        page.goto(f"{demo.as_uri()}?{query}&clean=1")
        page.evaluate("document.fonts.ready")
        page.wait_for_timeout(1500)  # chờ chữ và bong bóng tin nhắn hiện xong
        shown = page.evaluate("window.BRAND && window.BRAND.name")
        if shown != brand_name:  # ảnh chụp không được mang tên cũ
            sys.exit(
                f"web-demo/brand.js đang là “{shown}”, cần “{brand_name}”: chạy python -X utf8 ../web-demo/gen-brand.py trước."
            )
        # nền trong suốt để khung điện thoại đặt được lên ảnh thật lẫn nền giấy
        page.add_style_tag(
            content="html, body, .sim, .stage { background: transparent !important; }"
        )
        page.wait_for_timeout(300)
        page.locator(selector).screenshot(path=str(IMG / name), omit_background=True)
    page.close()


def make_photos() -> None:
    """Cắt ảnh theo khung đã chọn, giảm bão hòa, lưu JPEG vào img/ và ghi PHOTO-CREDITS.md cho các ảnh đang dùng."""
    from PIL import Image, ImageEnhance

    IMG.mkdir(exist_ok=True)
    meta = {
        pathlib.Path(p["file"]).stem: p
        for p in json.loads((TEAM_PHOTOS / "photos.json").read_text("utf-8"))["photos"]
    }
    rows, credits = [], []
    for name, source, crop, size, use in PHOTOS:
        (cx, cy, wf), (ow, oh) = map(float, crop.split()), map(int, size.split())
        if source.startswith(
            "unsplash:"
        ):  # ảnh nhóm slide tự tìm, tải thẳng từ Unsplash
            _, cdn, pg, author = source.split(":")
            with urllib.request.urlopen(
                f"https://images.unsplash.com/photo-{cdn}?w=2400&q=85&fm=jpg&fit=max",
                timeout=60,
            ) as r:
                im = Image.open(io.BytesIO(r.read()))
            site, url, lic = (
                "Unsplash",
                f"https://unsplash.com/photos/{pg}",
                "Unsplash License",
            )
        else:
            m = meta[source.removesuffix("-16x9")]
            im = Image.open(TEAM_PHOTOS / f"{source}.jpg")
            author, site, url, lic = (
                m["author"],
                m["source"],
                m["source_url"],
                m["license"],
            )
        im = im.convert("RGB")
        w, h = im.size
        cw = wf * w
        ch = cw * oh / ow
        x0 = min(max(cx * w - cw / 2, 0), w - cw)
        y0 = min(max(cy * h - ch / 2, 0), h - ch)
        im = im.crop((round(x0), round(y0), round(x0 + cw), round(y0 + ch))).resize(
            (ow, oh), Image.LANCZOS
        )
        ImageEnhance.Color(im).enhance(0.78).save(
            IMG / f"{name}.jpg", quality=82, optimize=True
        )
        rows.append(f"| `img/{name}.jpg` | {use} | {author} | {site} | {url} | {lic} |")
        credits.append(f"{author} / {site}")
        print(f"{name}.jpg {im.size}  Ảnh: {author} / {site}")
    # danh sách ghi công cho slide phụ lục "nguồn và ghi công ảnh"
    (HERE / "credits.js").write_text(
        "// Sinh tự động bằng build.py --photos — không sửa tay.\n"
        "window.CREDITS = " + json.dumps(list(dict.fromkeys(credits)), ensure_ascii=False) + ";\n",
        "utf-8",
    )
    (HERE / "PHOTO-CREDITS.md").write_text(
        "# Ghi công ảnh dùng trong bộ slide\n\n"
        "Sinh tự động từ danh sách `PHOTOS` trong `build.py` (chạy `python -X utf8 build.py --photos`); sửa ở đó, không sửa tay file này.\n\n"
        "Ảnh lấy từ bộ ảnh chung của nhóm ở `../web-demo/assets/photos/` (tác giả, giấy phép và ngày kiểm tra ghi trong `photos.json` và\n"
        "`PHOTO-CREDITS.md` của thư mục đó). Riêng `p-hands.jpg` do nhóm slide tự tìm trên Unsplash; giấy phép kiểm trên trang ảnh ngày 20/11/2026.\n"
        "Chỉ dùng Unsplash License và Pexels License; không có ảnh Unsplash+, không có ảnh báo chí.\n"
        "Mọi ảnh đều được cắt và giảm bão hòa còn 78%; ảnh nền được phủ thêm lớp mực `#0E1A2B`.\n"
        "Người trong ảnh là người trong ảnh kho, không liên quan tới vụ việc nào; chú thích trên slide giữ trung tính.\n\n"
        "| File | Slide | Tác giả | Nguồn | Trang ảnh | Giấy phép |\n|---|---|---|---|---|---|\n"
        + "\n".join(rows)
        + "\n\n"
        "Ảnh màn hình điện thoại `img/phone-*.png` là giao diện mô phỏng của nhóm, chụp từ `../web-demo/demo.html`\n"
        "bằng `build.py --demo`; nhân vật và số điện thoại trong đó là hư cấu. Nguyên mẫu ứng dụng và web lấy thẳng từ\n"
        "`../web-demo/screens/` (trạng thái từng màn: `screens/index.json`). Ảnh chụp trang báo lấy thẳng từ `../assets/news/`\n"
        "(tên báo, tiêu đề, ngày, đường dẫn: `NEWS-CREDITS.md` ở đó). Logo lấy từ `../assets/logos/`.\n",
        "utf-8",
    )


def main() -> int:
    brand = json.loads((ROOT / "brand.json").read_text("utf-8"))
    brand = {k: v for k, v in brand.items() if not k.startswith("_")}
    (HERE / "brand.js").write_text(
        "// Sinh tự động từ ../brand.json bằng build.py — không sửa tay.\n"
        "window.BRAND = " + json.dumps(brand, ensure_ascii=False, indent=2) + ";\n",
        "utf-8",
    )
    if "--photos" in sys.argv or not (IMG / "p-cover.jpg").exists():
        make_photos()
    # danh sách bài báo đã chụp (tên báo, tiêu đề, ngày, tên file) cho slide 2, 4 và phụ lục A7
    keys = ("n", "bao", "tieu_de", "ngay_dang", "file", "file_page")
    news = [{k: a[k] for k in keys} for a in json.loads((ROOT / "assets" / "news" / "news.json").read_text("utf-8"))]
    (HERE / "news.js").write_text(
        "// Sinh tự động từ ../assets/news/news.json bằng build.py — không sửa tay.\n"
        "window.NEWS = " + json.dumps(news, ensure_ascii=False, indent=1) + ";\n",
        "utf-8",
    )
    out_dir = ROOT / "out" / f"TDTU_{brand['name_ascii']}"
    out_dir.mkdir(parents=True, exist_ok=True)
    pdf = out_dir / f"TDTU_{brand['name_ascii']}_Slide thuyet trinh.pdf"
    png_dir = (
        pathlib.Path(sys.argv[sys.argv.index("--png") + 1])
        if "--png" in sys.argv
        else None
    )

    with sync_playwright() as p:
        browser = p.chromium.launch()
        if "--demo" in sys.argv or not (IMG / "phone-pause.png").exists():
            capture_demo(browser, brand["name"])
        # Hệ số 2/3 để ảnh chụp từng slide rộng đúng 1280; không ảnh hưởng PDF.
        page = browser.new_page(
            viewport={"width": 1920, "height": 1080}, device_scale_factor=2 / 3
        )
        errors: list[str] = []
        page.on("pageerror", lambda e: errors.append(f"lỗi JS: {e}"))
        page.on(
            "requestfailed",
            lambda r: (
                None if "/team/" in r.url else errors.append(f"không tải được: {r.url}")
            ),
        )
        page.goto((HERE / "index.html").as_uri() + "?print=1")
        page.evaluate("document.fonts.ready")
        page.wait_for_load_state("networkidle")
        problems = errors + page.evaluate(CHECK_JS)
        text = page.inner_text("body")
        problems += [
            f"còn tên cũ trên slide: {w}"
            for w in ("Kịp ·", "· Kịp", "Kịp đặt", "HỏiCon")
            if w in text
        ]
        n = page.locator(".slide").count()
        page.pdf(
            path=str(pdf),
            width="1920px",
            height="1080px",
            print_background=True,
            prefer_css_page_size=True,
        )
        if png_dir:
            png_dir.mkdir(parents=True, exist_ok=True)
            for f in png_dir.glob("*.png"):
                f.unlink()
            for i in range(n):
                page.locator(".slide").nth(i).screenshot(
                    path=str(png_dir / f"s{i + 1:02d}.png")
                )
        browser.close()

    if png_dir:
        from PIL import Image

        shots = sorted(png_dir.glob("s??.png"))
        for k in range(0, len(shots), 4):
            sheet = Image.new("RGB", (2560, 1440), "#888")
            for j, f in enumerate(shots[k : k + 4]):
                sheet.paste(Image.open(f), ((j % 2) * 1280, (j // 2) * 720))
            sheet.save(png_dir / f"sheet{k // 4 + 1}.png")

    from pypdf import PdfReader

    reader = PdfReader(str(pdf))
    sizes = {
        (round(float(pg.mediabox.width)), round(float(pg.mediabox.height)))
        for pg in reader.pages
    }
    mb = pdf.stat().st_size / 1e6
    if len(reader.pages) != n:
        problems.append(f"PDF có {len(reader.pages)} trang, cần {n}")
    if sizes != {(1440, 810)}:  # 1920×1080 px = 1440×810 pt
        problems.append(f"kích thước trang PDF lạ: {sizes}")
    if mb > 30:
        problems.append(f"PDF nặng {mb:.1f} MB, vượt 30 MB")
    for line in problems:
        print("CẢNH BÁO:", line)
    print(f"{pdf} — {len(reader.pages)} trang, {mb:.1f} MB, {len(problems)} cảnh báo")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
