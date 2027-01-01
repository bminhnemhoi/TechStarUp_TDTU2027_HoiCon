"""Xuất poster A1 (594 × 841 mm) ra PDF và ảnh xem trước.

    python -X utf8 build.py            # bản Bán kết (poster.html)
    python -X utf8 build.py chung-ket  # bản Chung kết (chung-ket.html) → ../out/CHUNG-KET/1_Poster_SafePause.pdf|.png

Ra: ../out/TDTU_SafePause/TDTU_SafePause_Poster A1.pdf
    ../out/TDTU_SafePause/TDTU_SafePause_Poster A1 (xem truoc).png   (rộng 2400 px)
    out/crop-300dpi.png                                               (một vùng ở 300 dpi để soát độ nét)
In ra: độ phân giải từng ảnh khi in (cảnh báo nếu dưới 150 dpi), phần tử tràn khung, chữ nhỏ hơn mức tối thiểu.
"""

import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "out" / "TDTU_SafePause"
PDF = OUT / "TDTU_SafePause_Poster A1.pdf"
PNG = OUT / "TDTU_SafePause_Poster A1 (xem truoc).png"
CROP = HERE / "out" / "crop-300dpi.png"
KHOA = HERE / "assets" / "khoa-cntt.png"
SRC = HERE / "poster.html"
if "chung-ket" in sys.argv:
    SRC, OUT = HERE / "chung-ket.html", HERE.parent / "out" / "CHUNG-KET"
    PDF, PNG = OUT / "1_Poster_SafePause.pdf", OUT / "1_Poster_SafePause.png"
W, H = 2245, 3179  # 594 × 841 mm ở 96 px/inch

KHOA_SRC = HERE / "assets" / "khoa-cntt-goc.png"  # logo Khoa chính thức (ảnh chụp màn hình, nền trắng, góc có viền xanh)


def clean_khoa_logo() -> None:
    """Cắt viền chụp màn hình và làm nền trong suốt cho logo Khoa; giữ nguyên nét và màu (không vẽ lại)."""
    import numpy as np
    from PIL import Image

    a = np.asarray(Image.open(KHOA_SRC).convert("RGB")).astype(float)
    dark = (255 - a.min(axis=2)) / 255  # 0 = trắng
    strong = dark > 0.45
    c = 40  # bỏ bốn góc: viền xanh do chụp màn hình
    for ys in (slice(0, c), slice(-c, None)):
        for xs in (slice(0, c), slice(-c, None)):
            strong[ys, xs] = False
    ys, xs = np.where(strong)
    y1, y2, x1, x2 = max(ys.min() - 6, 0), ys.max() + 7, max(xs.min() - 6, 0), xs.max() + 7
    a, dark = a[y1:y2, x1:x2], dark[y1:y2, x1:x2]
    # bỏ màu trắng: alpha theo độ đậm, màu khôi phục sao cho đặt lên nền trắng trùng ảnh gốc
    alpha = np.where(dark < 0.08, 0, dark)[..., None]
    rgb = np.where(alpha > 0, (a - 255 * (1 - alpha)) / np.maximum(alpha, 1e-6), 0).clip(0, 255)
    Image.fromarray(np.dstack([rgb, alpha * 255]).astype(np.uint8), "RGBA").save(KHOA)
    print(f"Đã làm sạch logo Khoa: {KHOA}")


HERO_SRC = HERE.parent / "web-demo" / "assets" / "photos" / "hero-chu-xem-dien-thoai-pho-dem.jpg"
HERO = HERE / "assets" / "hero-hoa-nen.png"


def bake_hero() -> None:
    """Hòa sẵn ảnh hero vào màu nền. Không dùng CSS mask: có trình đọc PDF bỏ qua mask, in ra viền cứng."""
    import numpy as np
    from PIL import Image

    a = np.asarray(Image.open(HERO_SRC).convert("RGB")).astype(float)
    h, w = a.shape[:2]
    ramp = lambda n, lo, hi: ((np.arange(n) / n - lo) / (hi - lo)).clip(0, 1)
    alpha = (ramp(w, 0.04, 0.52)[None, :] * ramp(h, 0.02, 0.18)[:, None])[..., None]
    night = np.array([0x0E, 0x1A, 0x2B], float)
    Image.fromarray((a * alpha + night * (1 - alpha)).round().astype(np.uint8)).save(HERO)


CHECK_JS = r"""() => {
  const out = [], dpi = [], P = document.querySelector('.poster').getBoundingClientRect();
  document.querySelectorAll('.poster *').forEach((e) => {
    const r = e.getBoundingClientRect(), txt = (e.textContent || '').trim().slice(0, 40);
    if (!r.width || !r.height || e.matches('.frame img, .hero .photo, main, .sources')) return; // ảnh báo dài hơn khung là chủ ý
    if (r.right > P.right - 40 || r.left < P.left + 40 || r.bottom > P.bottom - 8 || r.top < P.top)
      if (!e.closest('.hero, .top')) out.push(`tràn lề <${e.tagName.toLowerCase()} class="${e.getAttribute('class') || ''}"> ${txt}`);
    if ([...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) {
      const fs = parseFloat(getComputedStyle(e).fontSize), min = e.closest('.sources, .credit') ? 12 : 21;
      if (fs < min - 0.01) out.push(`chữ ${fs}px < ${min}px: ${txt}`);
    }
  });
  // main phải chứa vừa các mục
  const m = document.querySelector('main');
  if (m.scrollHeight > m.clientHeight + 1) out.push(`main tràn ${m.scrollHeight - m.clientHeight}px`);
  document.querySelectorAll('img').forEach((im) => {
    if (!im.naturalWidth) { out.push(`thiếu ảnh ${im.getAttribute('src')}`); return; }
    if (/\.svg$/.test(im.getAttribute('src'))) return; // ảnh vector, không tính dpi
    const r = im.getBoundingClientRect(), cover = getComputedStyle(im).objectFit === 'cover';
    const scale = cover ? Math.max(r.width / im.naturalWidth, r.height / im.naturalHeight) : r.width / im.naturalWidth;
    dpi.push([im.getAttribute('src'), im.naturalWidth + '×' + im.naturalHeight, Math.round(r.width * 25.4 / 96) + ' mm', Math.round(96 / scale)]);
  });
  return { out, dpi };
}"""


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    CROP.parent.mkdir(exist_ok=True)
    if not KHOA.exists() or KHOA.stat().st_mtime < KHOA_SRC.stat().st_mtime:
        clean_khoa_logo()
    bake_hero()
    with sync_playwright() as p:
        browser = p.chromium.launch()
        def open_page(scale: float):
            pg = browser.new_page(
                viewport={"width": W, "height": H}, device_scale_factor=scale
            )
            errors: list[str] = []
            pg.on("pageerror", lambda e: errors.append(f"lỗi JS: {e}"))
            pg.goto(SRC.as_uri())
            pg.evaluate("document.fonts.ready")
            pg.wait_for_timeout(800)
            return pg, errors

        page, errors = open_page(1)
        res = page.evaluate(CHECK_JS)
        problems = errors + res["out"]
        pdf = page.pdf(width="594mm", height="841mm", print_background=True, prefer_css_page_size=True)
        try:
            PDF.write_bytes(pdf)
        except PermissionError:  # file đang mở trong trình xem PDF
            alt = PDF.with_name(PDF.stem + " (moi).pdf")
            alt.write_bytes(pdf)
            problems.append(f"PDF đang mở nên không ghi đè được, đã ghi sang {alt.name}")
        page.close()

        page, _ = open_page(2400 / W)
        page.locator(".poster").screenshot(path=str(PNG))
        page.close()

        page, _ = open_page(
            300 / 96
        )  # vùng sản phẩm: ảnh điện thoại và sơ đồ kiến trúc
        box = page.locator(".prod, .flow").first.bounding_box()
        page.screenshot(
            path=str(CROP),
            clip={"x": box["x"], "y": box["y"], "width": 1100, "height": 760},
        )
        page.close()
        browser.close()

    print("Độ phân giải ảnh khi in (dpi):")
    low = 0
    for src, nat, mm, dpi in res["dpi"]:
        flag = "  <-- dưới 150 dpi" if dpi < 150 else ""
        low += dpi < 150
        print(f"  {dpi:5d}  {mm:>7}  {nat:>10}  {src}{flag}")
    for x in problems:
        print("CẢNH BÁO:", x)
    print(f"PDF: {PDF}\nPNG: {PNG}\nCrop 300 dpi: {CROP}")
    return 1 if problems or low else 0


if __name__ == "__main__":
    sys.exit(main())
