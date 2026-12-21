"""Dựng thuyết minh cấp Trường: thuyet-minh.html -> PDF A4 (+ DOCX gần đúng).

Chạy:  python -X utf8 build.py [--no-docx]
Đọc:   ../brand.json (tên dự án), members.private.json (tùy chọn: số điện thoại, email — KHÔNG commit).
Ghi:   ../out/TDTU_<name_ascii>/TDTU_<name_ascii>_Phu luc 2_Thuyet minh du an.pdf|.docx, build/ (trung gian).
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
FORBIDDEN = ["5 thành viên", "đang tuyển", "Đang tuyển", "20% người Việt"]  # cấm ở mọi trang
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


def make_docx(built_html: str, out_docx: Path) -> None:
    n = 0

    def img(_: re.Match) -> str:
        nonlocal n
        n += 1
        return f'<img src="figs/hinh-{n}.png" style="width:16cm" />'

    html = re.sub(r"<svg\b.*?</svg>", img, built_html, flags=re.S).replace(ROOT.as_uri(), ROOT.as_posix())
    src = BUILD / "docx.html"
    src.write_text(html, encoding="utf-8")
    subprocess.run(
        [
            "pandoc",
            str(src),
            "-f",
            "html",
            "-t",
            "docx",
            "--resource-path",
            str(BUILD),
            "-o",
            str(out_docx),
        ],
        check=True,
        cwd=BUILD,
    )
    from docx import Document  # chỉnh phông và lề cho gần biểu mẫu
    from docx.shared import Cm, Pt

    d = Document(str(out_docx))
    for style in d.styles:
        if getattr(style, "font", None) is not None:
            style.font.name = "Times New Roman"
    d.styles["Normal"].font.size = Pt(14)
    for s in d.sections:
        s.left_margin, s.right_margin, s.top_margin, s.bottom_margin = (
            Cm(3),
            Cm(2),
            Cm(2),
            Cm(2),
        )
    d.save(str(out_docx))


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

    out_dir = ROOT / "out" / f"TDTU_{brand['name_ascii']}"
    out_dir.mkdir(parents=True, exist_ok=True)
    stem = f"TDTU_{brand['name_ascii']}_Phu luc 2_Thuyet minh du an"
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
