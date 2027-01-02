"""Dựng thuyết minh cấp Trường: thuyet-minh.html -> PDF A4 (+ DOCX gần đúng).

Chạy:  python -X utf8 build.py [--no-docx]
Đọc:   ../brand.json (tên dự án), members.private.json (tùy chọn: số điện thoại, email — KHÔNG commit).
Ghi:   ../out/CHUNG-KET/1_Thuyet minh_<name_ascii>.pdf|.docx, build/ (trung gian).
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

import fitz  # PyMuPDF: đếm trang, đếm dòng trang tóm tắt
from playwright.sync_api import sync_playwright
from pypdf import PdfWriter

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
BUILD = HERE / "build"
DOTS = "…………………………"
FOOTER = (
    "<div style=\"width:100%;text-align:center;font-family:'Times New Roman',serif;"
    'font-size:12pt;color:#000;padding-left:1cm;"><span class="pageNumber"></span></div>'
)
FORBIDDEN = ["đang tuyển", "Đang tuyển", "20% người Việt"]  # cấm ở mọi trang
FRONT_FORBIDDEN = ["Tech Startup Challenger"]  # cấm ở bìa, trang 1–3 (tên cuộc thi cấp Khoa)


def load_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


def fill_placeholders(html: str, brand: dict, priv: dict) -> str:
    members = priv.get("members", {})
    leader = brand["members"][0]["name"]
    values = {
        "NAME": brand["name"],
        "FORMER": brand["former_name"],
        "DESCRIPTOR": brand["descriptor"],
        "TAGLINE": brand["tagline"],
        "MESSAGE": brand["message"],
        "TEAM": brand["team"],
        "FIELD": brand["field"],
        "ROOT": ROOT.as_uri(),
        "LEADER_PHONE": members.get(leader, {}).get("phone") or DOTS,
        "LEADER_EMAIL": members.get(leader, {}).get("email") or DOTS,
        "REPO": priv.get("repo_url")
        or "đường dẫn kho mã nguồn được cung cấp theo yêu cầu của Ban Tổ chức",
    }
    for i, m in enumerate(brand["members"], 1):
        values[f"MEMBER_{i}"] = m["name"]
        values[f"PHONE_{i}"] = members.get(m["name"], {}).get("phone") or "…………"
    html = re.sub(
        r"\{\{(\w+)\}\}", lambda m: values[m.group(1)], html
    )  # KeyError = placeholder lạ
    return html


def number_citations(html: str) -> tuple[str, dict[str, int]]:
    """[@a; @b] -> [1, 2] theo thứ tự xuất hiện; sắp lại <ol id="refs">, bỏ nguồn không được trích."""
    head, sep, tail = html.partition('<ol id="refs">')
    assert sep, 'thiếu <ol id="refs">'
    refs_html, end, rest = tail.partition("</ol>")
    refs = dict(
        re.findall(r'<li data-key="([\w-]+)">(.*?)</li>', refs_html, flags=re.S)
    )
    order: dict[str, int] = {}

    def repl(m: re.Match) -> str:
        nums = []
        for key in re.findall(r"@([\w-]+)", m.group(1)):
            assert key in refs, f"trích nguồn chưa có trong danh mục: {key}"
            nums.append(order.setdefault(key, len(order) + 1))
        return "[" + ", ".join(str(n) for n in sorted(nums)) + "]"

    cite = re.compile(r"\[((?:@[\w-]+)(?:;\s*@[\w-]+)*)\]")
    head = cite.sub(repl, head)
    rest = cite.sub(repl, rest)
    unused = sorted(set(refs) - set(order))
    if unused:
        print("  (bỏ nguồn không được trích:", ", ".join(unused) + ")")
    items = "\n".join(f"<li>{refs[k].strip()}</li>" for k in order)
    return head + sep + "\n" + items + "\n" + end + rest, order


def number_labels(html: str) -> str:
    """Bảng {{T:nhãn}}, Hình {{F:nhãn}} -> số theo thứ tự chú thích; lỗi nếu nhắc nhãn chưa có chú thích."""
    captions = (("T", r'<p class="cap">Bảng \{\{T:(\w+)\}\}'), ("F", r"<figcaption>Hình \{\{F:(\w+)\}\}"))
    for kind, caption in captions:
        order = {key: i for i, key in enumerate(dict.fromkeys(re.findall(caption, html)), 1)}
        used = set(re.findall(r"\{\{%s:(\w+)\}\}" % kind, html))
        assert used <= set(order), f"nhãn {kind} chưa có chú thích: {sorted(used - set(order))}"
        html = re.sub(r"\{\{%s:(\w+)\}\}" % kind, lambda m: str(order[m.group(1)]), html)
    return html


def render_pdf(built: Path, out_pdf: Path, figs_dir: Path | None) -> None:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(device_scale_factor=2)
        page.goto(built.as_uri())
        page.wait_for_load_state("networkidle")
        if figs_dir:  # ảnh PNG của từng hình, chỉ để nhúng vào bản .docx
            page.set_viewport_size({"width": 720, "height": 900})
            for i, fig in enumerate(page.locator("figure svg").all(), 1):
                fig.screenshot(path=str(figs_dir / f"hinh-{i}.png"))
        parts = []
        for cls, footer in (("only-cover", False), ("no-cover", True)):
            page.evaluate("c => document.documentElement.className = c", cls)
            part = BUILD / f"{cls}.pdf"
            page.pdf(
                path=str(part),
                format="A4",
                print_background=True,
                prefer_css_page_size=True,
                display_header_footer=footer,
                header_template="<span></span>",
                footer_template=FOOTER,
                margin={"top": "2cm", "bottom": "2cm", "left": "3cm", "right": "2cm"},
            )
            parts.append(part)
        browser.close()
    writer = PdfWriter()
    for part in parts:
        writer.append(str(part))
    writer.add_metadata({"/Title": out_pdf.stem})
    with out_pdf.open("wb") as fh:
        writer.write(fh)


def check_pdf(pdf: Path) -> None:
    doc = fitz.open(pdf)
    text = [pg.get_text() for pg in doc]
    print(f"  số trang: {len(doc)} (1 bìa + {len(doc) - 1} trang đánh số)")
    for bad in FORBIDDEN:
        hits = [i for i, t in enumerate(text) if bad in t]
        assert not hits, f"còn cụm cấm '{bad}' ở trang PDF {hits}"
    for bad in FRONT_FORBIDDEN:
        assert not any(bad in t for t in text[:4]), f"còn '{bad}' ở bìa/trang đầu"
    # Trang tóm tắt = trang PDF thứ 3 (bìa, trang 1, trang 2): đếm dòng của hai đoạn theo tọa độ y.
    lines = sorted(
        {
            round(l["bbox"][1]): "".join(s["text"] for s in l["spans"])
            for b in doc[2].get_text("dict")["blocks"]
            if b["type"] == 0
            for l in b["lines"]
        }.items()
    )
    marks = [
        i
        for i, (_, t) in enumerate(lines)
        if t.strip().startswith(("Ý tưởng chính", "Mô tả sản phẩm"))
    ]
    assert len(marks) == 2, "không tìm thấy hai tiêu đề của trang tóm tắt"
    idea = marks[1] - marks[0] - 1
    desc = sum(
        1 for y, t in lines[marks[1] + 1 :] if t.strip() and not t.strip().isdigit()
    )
    print(f"  trang tóm tắt: ý tưởng chính {idea} dòng (≤ 5), mô tả {desc} dòng (≤ 10)")
    assert idea <= 5 and desc <= 10, "trang tóm tắt vượt số dòng của biểu mẫu"


WORD_CSS = """
@page { size: 21cm 29.7cm; margin: 2cm 2cm 2cm 3cm; }
@page S0 { size: 21cm 29.7cm; margin: 2cm 2cm 2cm 3cm; } div.S0 { page: S0; }
@page S1 { size: 21cm 29.7cm; margin: 2cm 2cm 2cm 3cm; } div.S1 { page: S1; }
@page S2 { size: 29.7cm 21cm; mso-page-orientation: landscape; margin: 2.2cm 2cm 1.6cm 2cm; } div.S2 { page: S2; }
@page S3 { size: 21cm 29.7cm; margin: 2cm 2cm 2cm 3cm; } div.S3 { page: S3; }
body, p, li, td, th, h1, h2 { font-family: "Times New Roman"; }
p.fig { text-align: center; text-indent: 0; margin: 6pt 0 2pt; page-break-after: avoid; }
p.figcap { text-align: center; text-indent: 0; font-size: 13pt; font-weight: bold; margin: 2pt 0 0; page-break-after: avoid; }
p.figsrc { text-align: center; text-indent: 0; font-size: 11.5pt; font-style: italic; margin: 0 0 8pt; }
table.plain td { border: none; text-align: center; font-size: 10.5pt; }
table.plain p { text-indent: 0; text-align: center; }
table.coverbox { height: 25cm; } table.coverbox td { border: 3pt double #000; vertical-align: middle; text-align: center; }
table.coverbox p { text-align: center; text-indent: 0; margin: 0 0 6pt; }
p.ref { text-indent: -1cm; margin: 0 0 2pt 1cm; font-size: 11pt; text-align: left; }
p.q, h2, p.cap { page-break-after: avoid; } tr { page-break-inside: avoid; }
"""


COVER_CSS = {
    "contest": "font-size:16pt;font-weight:bold;line-height:150%;margin:0",
    "label": "font-size:14pt;margin:48pt 0 8pt",
    "name": "font-size:44pt;font-weight:bold;margin:0",
    "desc": "font-size:18pt;font-weight:bold;margin:8pt 0 0",
    "former": "font-size:12pt;font-style:italic;margin:8pt 0 48pt",
    "place": "font-size:14pt;font-weight:bold;margin:60pt 0 0",
}


def make_docx(built_html: str, out_docx: Path) -> None:
    """HTML đã dựng -> HTML mà Word hiểu (hình thành PNG, ảnh xếp bằng bảng, 4 section) -> DOCX qua Word."""
    from urllib.parse import unquote, urlparse
    from urllib.request import url2pathname

    from PIL import Image

    n = 0

    def sized(uri: str, width: int) -> str:  # Word không tự giữ tỷ lệ ảnh khi chỉ có width
        w, h = Image.open(url2pathname(unquote(urlparse(uri).path))).size
        return f'<img src="{uri}" width="{width}" height="{round(width * h / w)}">'

    def img(_: re.Match) -> str:
        nonlocal n
        n += 1
        return f'<p class="fig">{sized((BUILD / "figs" / f"hinh-{n}.png").as_uri(), 604)}</p>'

    html = re.sub(r"<svg\b.*?</svg>", img, built_html, flags=re.S)
    imgs = lambda block, w: re.sub(r'<img src="([^"]+)"[^>]*>', lambda m: sized(m.group(1), w) + "<br>", block)  # noqa: E731

    def shots(m: re.Match) -> str:
        cells = re.findall(r"<div>(<img[^>]*>)<span>(.*?)</span></div>", m.group(1))
        return '<table class="plain"><tr>' + "".join(f"<td>{imgs(i, 112)}{t}</td>" for i, t in cells) + "</tr></table>"

    def news(m: re.Match) -> str:
        cols = re.findall(r"<div>(.*?)</div>", m.group(1), flags=re.S)
        return '<table class="plain"><tr>' + "".join(f"<td valign=top>{imgs(c, 190)}</td>" for c in cols) + "</tr></table>"

    html = re.sub(r'<div class="shots five">(.*?)</div>\s*<figcaption>', lambda m: shots(m) + "<figcaption>", html, flags=re.S)
    html = re.sub(r'<div class="news">(.*?)</div>\s*<figcaption>', lambda m: news(m) + "<figcaption>", html, flags=re.S)
    html = re.sub(r"<figcaption>(.*?)<span>(.*?)</span></figcaption>", r'<p class="figcap">\1</p><p class="figsrc">\2</p>', html, flags=re.S)
    html = re.sub(r"</?figure[^>]*>", "", html)
    refs = iter(range(1, 999))
    head, sep, tail = html.partition('<ol id="refs">')
    tail = re.sub(r"<li>(.*?)</li>", lambda m: f'<p class="ref">[{next(refs)}]&nbsp;&nbsp;{m.group(1)}</p>', tail, flags=re.S).replace("</ol>", "", 1)
    html = head + tail
    # Bốn section: bìa, hai trang biểu mẫu, BMC xoay ngang, phần còn lại.
    cover, rest = html.split('<section class="page form">', 1)
    front, rest = rest.split('<section class="bmc-page">', 1)
    bmc, rest = rest.split("</section>", 1)
    pre, cover = cover.split('<section class="cover"><div>', 1)
    cover = cover.replace("</div></section>", "").replace("<div>", "").replace("</div>", "<p>&nbsp;</p><p>&nbsp;</p>").replace('<div class="meta">', "")
    front = front.replace("</section>", "", 1).replace('<section class="page form">', '<br clear=all style="page-break-before:always">').replace("</section>", "")
    bmc = re.sub(r'<b class="h">(.*?)</b>', r'<p style="text-align:center;text-indent:0;margin:0 0 2pt"><b>\1</b></p>', bmc)
    bmc = re.sub(r"<li>(.*?)</li>", r'<p style="margin:0 0 1pt .35cm;text-indent:-.35cm;text-align:left">• \1</p>', bmc, flags=re.S)
    bmc = re.sub(r"</?ul>", "", bmc)
    for cls, css in COVER_CSS.items():
        cover = cover.replace(f'<p class="{cls}"', f'<p style="text-align:center;text-indent:0;{css}"')
    cover = cover.replace("<p>", '<p style="text-align:center;text-indent:0;font-size:14pt;margin:0 0 6pt">')
    brk = '<br clear=all style="page-break-before:always;mso-break-type:section-break">'
    html = (
        pre.replace("</style>", WORD_CSS + "</style>")
        + f'<div class="S0"><table class="coverbox" width="100%"><tr style="height:24.6cm"><td valign="middle">{cover}</td></tr></table></div>{brk}'
        + f'<div class="S1 form">{front}</div>{brk}<div class="S2">{bmc}</div>{brk}<div class="S3">'
        + rest.replace("</body>", "</div></body>")
    )
    src = BUILD / "word.html"
    src.write_text(html, encoding="utf-8-sig")
    subprocess.run(
        ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", str(HERE / "word.ps1"), str(src), str(out_docx), str(BUILD / "word-check.pdf")],
        check=True,
    )


def main() -> None:
    brand = load_json(ROOT / "brand.json")
    priv = load_json(HERE / "members.private.json")
    BUILD.mkdir(exist_ok=True)
    (BUILD / "figs").mkdir(exist_ok=True)
    html = fill_placeholders(
        (HERE / "thuyet-minh.html").read_text(encoding="utf-8"), brand, priv
    )
    html, order = number_citations(number_labels(html))
    built = BUILD / "thuyet-minh.built.html"
    built.write_text(html, encoding="utf-8")
    (BUILD / "refs-map.txt").write_text(
        "\n".join(f"{k}\t[{n}]" for k, n in order.items()), encoding="utf-8"
    )
    print(f"  {len(order)} nguồn được trích")

    out_dir = ROOT / "out" / "CHUNG-KET"
    out_dir.mkdir(parents=True, exist_ok=True)
    stem = f"1_Thuyet minh_{brand['name_ascii']}"
    pdf = out_dir / f"{stem}.pdf"
    docx = "--no-docx" not in sys.argv
    render_pdf(built, pdf, BUILD / "figs" if docx else None)
    print("  PDF:", pdf)
    check_pdf(pdf)
    if docx:
        make_docx(html, out_dir / f"{stem}.docx")
        print("  DOCX:", out_dir / f"{stem}.docx")


if __name__ == "__main__":
    main()
