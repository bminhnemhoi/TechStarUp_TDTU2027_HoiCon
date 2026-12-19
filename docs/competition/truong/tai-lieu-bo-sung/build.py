"""Dựng tài liệu bổ sung: nghien-cuu-va-chien-luoc.html (+ assets/news/news.json cho phụ lục) -> PDF A4 có số trang.

Chạy:  python -X utf8 build.py [--shots THU_MUC]   (--shots: xuất thêm ảnh PNG từng trang để soát bằng mắt)
Đọc:   ../brand.json (tên dự án), ../assets/ (phông, logo).
Ghi:   ../out/Tai lieu bo sung/<name_ascii>_Nghien cuu mo rong va chien luoc san pham.pdf, build/ (trung gian).

Chân trang và số trang do CSS @page margin box vẽ (Chromium >= 131), nên dùng đúng phông của tài liệu.
"""

from __future__ import annotations

import html as html_lib
import importlib.util
import json
import re
import sys
from pathlib import Path

import pymupdf
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
BUILD = HERE / "build"
SRC = HERE / "nghien-cuu-va-chien-luoc.html"
NEWS = ROOT / "assets" / "news" / "news.json"
NEWS_FIGS = (
    12,
    4,
    10,
    38,
    30,
    14,
)  # ảnh tiêu biểu theo nhóm nạn nhân; mỗi vụ chỉ một ảnh (xem ghi_chu trong news.json)

# Dùng lại bộ điền tên dự án và đánh số trích dẫn [@mã] của bản thuyết minh: một quy ước cho cả hồ sơ.
_spec = importlib.util.spec_from_file_location(
    "tm_build", ROOT / "thuyet-minh" / "build.py"
)
tm = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(tm)


def check(pdf: Path) -> None:
    doc = pymupdf.open(pdf)
    pages = [pg.get_text() for pg in doc]
    text = "\n".join(pages)
    print(f"  số trang: {len(doc)}")
    assert 14 <= len(doc) <= 30, "ngoài khung 14–30 trang"
    for bad in [*tm.FORBIDDEN, "[@", "{{"]:
        assert bad not in text, f"còn '{bad}' trong PDF"
    # Repo public: không số điện thoại (kể cả viết cách), không email.
    assert not re.search(
        r"(?<![\w./-])(?:\+?84|0)[\s.-]?[35789](?:[\s.-]?\d){8}(?!\w)", text
    ), "có số điện thoại"
    assert not re.search(r"[\w.+-]+@[\w-]+\.\w+", text), "có địa chỉ email"
    sparse = [i + 1 for i, t in enumerate(pages) if len(t.strip()) < 400]
    assert not sparse, f"trang gần trống: {sparse}"


def render_news(html: str) -> str:
    """Phụ lục báo chí: điền bảng và ảnh từ assets/news/news.json; không có tệp thì bỏ cả phụ lục."""
    if not NEWS.exists():
        return re.sub(r"<!--NEWS_BEGIN-->.*?<!--NEWS_END-->", "", html, flags=re.S)
    items = json.loads(NEWS.read_text(encoding="utf-8"))
    esc = lambda v: html_lib.escape(
        str(v or "—").replace("theo R1", "theo báo cáo nền"), quote=False
    )
    rows = "\n".join(
        f"    <tr><td>{it['n']}</td><td>{esc(it['bao'])}</td><td>{esc(it['ngay_dang'])}</td>"
        f"<td>{esc(it['tieu_de'])}</td><td>{esc(it['so_tien'])}</td><td>{esc(it['nhom_nan_nhan'])}</td></tr>"
        for it in items
    )
    by_n = {it["n"]: it for it in items}
    figs = "\n".join(
        f'<figure><img src="../assets/news/{by_n[n]["file_title"]}" alt="">'
        f'<p class="note">{esc(by_n[n]["bao"])}, {esc(by_n[n]["ngay_dang"])}. “{esc(by_n[n]["tieu_de"])}”. {esc(by_n[n]["url"])}</p></figure>'
        for n in NEWS_FIGS
    )
    return (
        html.replace("<!--NEWS_ROWS-->", rows)
        .replace("<!--NEWS_FIGS-->", figs)
        .replace("<!--NEWS_N-->", str(len(items)))
    )


def main() -> None:
    brand = json.loads((ROOT / "brand.json").read_text(encoding="utf-8"))
    html = tm.fill_placeholders(render_news(SRC.read_text(encoding="utf-8")), brand, {})
    html, order = tm.number_citations(html)
    print(f"  {len(order)} nguồn được trích")
    # Bọc URL để CSS cho ngắt ở bất kỳ ký tự nào: địa chỉ không bị đẩy cả cụm xuống dòng mới.
    html = re.sub(r"(https?://[^\s<]+)", r'<span class="u">\g<1></span>', html)
    BUILD.mkdir(exist_ok=True)
    built = BUILD / "nghien-cuu.built.html"
    # Bản dựng nằm sâu hơn một cấp so với nguồn: <base> giữ nguyên đường dẫn ../assets của nguồn.
    built.write_text(
        html.replace("<head>", '<head><base href="../">', 1), encoding="utf-8"
    )

    out_dir = ROOT / "out" / "Tai lieu bo sung"
    out_dir.mkdir(parents=True, exist_ok=True)
    pdf = (
        out_dir / f"{brand['name_ascii']}_Nghien cuu mo rong va chien luoc san pham.pdf"
    )
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()
        page.goto(built.as_uri())
        page.wait_for_load_state("networkidle")
        page.evaluate("document.fonts.ready")
        missing = page.evaluate(
            "['400 10pt \"Be Vietnam Pro\"', '600 10pt \"Source Serif 4\"'].filter(f => !document.fonts.check(f))"
        )
        assert not missing, f"phông chưa nạp: {missing}"
        page.pdf(
            path=str(pdf), format="A4", print_background=True, prefer_css_page_size=True
        )
        browser.close()
    print("  PDF:", pdf)
    if "--shots" in sys.argv:
        shots = Path(sys.argv[sys.argv.index("--shots") + 1])
        shots.mkdir(parents=True, exist_ok=True)
        for i, pg in enumerate(pymupdf.open(pdf), 1):
            pg.get_pixmap(dpi=90).save(shots / f"p{i:02d}.png")
        print("  ảnh trang:", shots)
    check(pdf)


if __name__ == "__main__":
    main()
