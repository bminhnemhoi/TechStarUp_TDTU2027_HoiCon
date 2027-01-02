"""Dựng 10 slide Chung kết (PPTX sửa được) rồi xuất PDF qua PowerPoint.

Chạy: python -X utf8 slides.py [--no-pdf]      Tệp ra: ../out/CHUNG-KET/1_Slide_SafePause.pptx|.pdf
Lời nói từng slide nằm ở notes.json và được chép vào phần ghi chú (Notes) của PowerPoint.
"""
import io
import json
import subprocess
import sys
from pathlib import Path

import pymupdf
from PIL import Image, ImageEnhance, ImageFont, ImageOps
from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.dml.color import RGBColor
from pptx.enum.chart import XL_CHART_TYPE, XL_LABEL_POSITION, XL_LEGEND_POSITION
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Emu, Pt
from lxml import etree

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = ROOT / "out" / "CHUNG-KET"
SHOTS = Path("D:/tmp/safepause-shots")
IMG = HERE / "img"
PHOTOS = ROOT / "web-demo" / "assets" / "photos"
BRAND = json.loads((ROOT / "brand.json").read_text(encoding="utf-8"))
NOTES = json.loads((HERE / "notes.json").read_text(encoding="utf-8"))

BG, WHITE, INK, MUTED = "FFF6F0", "FFFFFF", "1A1626", "5A3E36"
GREEN, MINT, YELLOW, CREAM = "0A4F46", "E3F1EE", "FFE15A", "FFF3C2"
CORAL, WARN, RUST, PEACH, LINE = "FF6E4F", "8C2F10", "C4561D", "FFE9DD", "E9CFC2"
HEAD, BODY = "Segoe UI Black", "Segoe UI"
L, C, R = PP_ALIGN.LEFT, PP_ALIGN.CENTER, PP_ALIGN.RIGHT
TOP, MID, BOT = MSO_ANCHOR.TOP, MSO_ANCHOR.MIDDLE, MSO_ANCHOR.BOTTOM

prs = Presentation()
prs.slide_width, prs.slide_height = Emu(12192000), Emu(6858000)  # 16:9; lưới vẽ 1920 × 1080 px
px = lambda v: Emu(int(round(v * 6350)))
rgb = RGBColor.from_string


FONTS = {(BODY, False): "segoeui.ttf", (BODY, True): "segoeuib.ttf", (HEAD, False): "seguibl.ttf", (HEAD, True): "seguibl.ttf",
         ("Consolas", False): "consola.ttf", ("Consolas", True): "consolab.ttf"}
OVERFLOW = []


def measure(runs, size, bold, font, width, gap, line):
    """Chiều cao chữ (px lưới) sau khi xuống dòng trong bề rộng width; đo bằng chính tệp phông của Windows."""
    total = 0.0
    for i, para in enumerate([runs] if isinstance(runs, str) else runs):
        cur, lines, big = 0.0, 1, 0
        for chunk in [para] if isinstance(para, str) else para:
            word, o = (chunk, {}) if isinstance(chunk, str) else chunk
            sz = o.get("size", size)
            f = ImageFont.truetype("C:/Windows/Fonts/" + FONTS[(o.get("font", font), bool(o.get("bold", bold)))], int(sz * 2))
            big = max(big, sz)
            for w in word.split(" "):
                wl = f.getlength(w)
                if cur and cur + wl > width:
                    cur, lines = 0.0, lines + 1
                cur += wl + f.getlength(" ")
        total += lines * big * 2 * 1.33 * line + (gap * 2 if i else 0)
    return total


def check(where, runs, size, bold, font, w, h, gap, line):
    need = measure(runs, size, bold, font, w, gap, line)
    if need > h + 4:
        flat = runs if isinstance(runs, str) else " / ".join(q if isinstance(q, str) else "".join(c if isinstance(c, str) else c[0] for c in q) for q in runs)
        OVERFLOW.append(f"slide {len(prs.slides)} {where}: cần {need:.0f}, có {h:.0f} | {flat[:60]}")


def text(s, x, y, w, h, runs, size=22, color=INK, bold=False, align=L, anchor=TOP, font=BODY, gap=0, line=0.9):
    """runs: chuỗi, hoặc danh sách đoạn; mỗi đoạn là chuỗi hoặc danh sách (chữ, {size,color,bold,font})."""
    t = s.shapes.add_textbox(px(x), px(y), px(w), px(h)).text_frame
    fill_text(t, runs, size, color, bold, align, anchor, font, gap, line)
    check((x, y), runs, size, bold, font, w, h, gap, line)
    return t


def fill_text(t, runs, size, color, bold, align, anchor, font, gap=0, line=0.9):
    t.word_wrap = True
    t.margin_left = t.margin_right = t.margin_top = t.margin_bottom = 0
    t.vertical_anchor = anchor
    for i, para in enumerate([runs] if isinstance(runs, str) else runs):
        p = t.paragraphs[0] if i == 0 else t.add_paragraph()
        p.alignment, p.line_spacing = align, line
        if i:
            p.space_before = Pt(gap)
        for chunk in [para] if isinstance(para, str) else para:
            word, o = (chunk, {}) if isinstance(chunk, str) else chunk
            r = p.add_run()
            r.text = word
            f = r.font
            f.size, f.bold, f.name = Pt(o.get("size", size)), o.get("bold", bold), o.get("font", font)
            f.color.rgb = rgb(o.get("color", color))
            r._r.get_or_add_rPr().set("lang", "vi-VN")


def box(s, x, y, w, h, fill=WHITE, line=None, radius=22, runs=None, size=20, color=INK, bold=False, align=C, anchor=MID,
        pad=16, weight=1.5, font=BODY, gap=0, dash=False):
    sh = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE, px(x), px(y), px(w), px(h))
    if radius:
        sh.adjustments[0] = min(0.5, radius / min(w, h))
    sh.shadow.inherit = False
    if fill:
        sh.fill.solid()
        sh.fill.fore_color.rgb = rgb(fill)
    else:
        sh.fill.background()
    if line:
        sh.line.color.rgb, sh.line.width = rgb(line), Pt(weight)
        if dash:
            sh.line._get_or_add_ln().append(etree.fromstring(
                '<a:prstDash xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" val="dash"/>'))
    else:
        sh.line.fill.background()
    if runs is not None:
        fill_text(sh.text_frame, runs, size, color, bold, align, anchor, font, gap)
        sh.text_frame.margin_left = sh.text_frame.margin_right = px(pad)
        sh.text_frame.margin_top = sh.text_frame.margin_bottom = px(pad / 2)
        check((x, y), runs, size, bold, font, w - 2 * pad, h - pad, gap, 0.9)
    return sh


def arrow(s, x1, y1, x2, y2, color=GREEN, weight=3.0, dash=False):
    c = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, px(x1), px(y1), px(x2), px(y2))
    c.line.color.rgb, c.line.width = rgb(color), Pt(weight)
    ln = c.line._get_or_add_ln()
    a = "http://schemas.openxmlformats.org/drawingml/2006/main"
    if dash:
        ln.append(etree.fromstring(f'<a:prstDash xmlns:a="{a}" val="dash"/>'))
    ln.append(etree.fromstring(f'<a:tailEnd xmlns:a="{a}" type="triangle" w="med" len="med"/>'))


def picture(s, im, x, y, w, h, radius=0, focus=(0.5, 0.5), border=None, alt="", maxw=1400):
    """Cắt ảnh vừa khung (cover) quanh điểm focus rồi đặt vào slide."""
    im = im if isinstance(im, Image.Image) else Image.open(im)
    im = ImageOps.fit(im.convert("RGB"), (int(min(maxw, w * 2)), int(min(maxw, w * 2) * h / w)), Image.LANCZOS, centering=focus)
    b = io.BytesIO()
    im.save(b, "JPEG", quality=90)
    p = s.shapes.add_picture(b, px(x), px(y), px(w), px(h))
    if radius:
        p.auto_shape_type = MSO_SHAPE.ROUNDED_RECTANGLE
        etree.SubElement(p._element.spPr.find(qn("a:prstGeom")).find(qn("a:avLst")), qn("a:gd"),
                         name="adj", fmla=f"val {int(radius / min(w, h) * 100000)}")
    if border:
        p.line.color.rgb, p.line.width = rgb(border), Pt(1.5)
    p._element.nvPicPr.cNvPr.set("descr", alt)
    return p


def phone(s, path, x, y, h, crop=None, alt=""):
    """Ảnh màn hình trong khung điện thoại; crop = (trên, dưới) theo tỷ lệ chiều cao ảnh."""
    im = Image.open(path).convert("RGB")
    if crop:
        im = im.crop((0, int(im.height * crop[0]), im.width, int(im.height * crop[1])))
    w = h * im.width / im.height
    b = h * 0.018
    box(s, x - b, y - b, w + 2 * b, h + 2 * b, fill=INK, radius=h * 0.05)
    b2 = io.BytesIO()
    im.save(b2, "PNG")
    p = s.shapes.add_picture(b2, px(x), px(y), px(w), px(h))
    p.auto_shape_type = MSO_SHAPE.ROUNDED_RECTANGLE
    etree.SubElement(p._element.spPr.find(qn("a:prstGeom")).find(qn("a:avLst")), qn("a:gd"),
                     name="adj", fmla=f"val {int(0.036 * h / w * 100000)}")
    p._element.nvPicPr.cNvPr.set("descr", alt)
    return w


def mark(left=GREEN, right=RUST):
    svg = (ROOT / "assets/logos/brand-mark.svg").read_text(encoding="utf-8").replace("#1F3A5F", f"#{left}").replace("#C4561D", f"#{right}")
    pix = pymupdf.open(stream=svg.encode(), filetype="svg")[0].get_pixmap(matrix=pymupdf.Matrix(6, 6), alpha=True)
    return io.BytesIO(pix.tobytes("png"))


def khoa():
    """Logo Khoa có nền xám nhạt do nén ảnh; đưa các điểm gần trắng về trắng hẳn, không đổi hình."""
    im = Image.open(ROOT / "assets/logos/khoa-cntt-tdtu.png").convert("RGBA")
    im = Image.alpha_composite(Image.new("RGBA", im.size, "white"), im).convert("RGB")
    im.putdata([(255, 255, 255) if min(q) > 222 else q for q in im.getdata()])
    b = io.BytesIO()
    im.save(b, "PNG")
    b.seek(0)
    return b


def slide(title=None, source=None, kicker=None):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    s.background.fill.solid()
    s.background.fill.fore_color.rgb = rgb(BG)
    n = len(prs.slides)
    # Dải đầu theo yêu cầu BTC: logo TDTU trái, tên dự án giữa, logo Khoa phải, có trên mọi slide.
    box(s, 0, 0, 1920, 112, fill=WHITE, radius=0)
    box(s, 0, 110, 1920, 4, fill=GREEN, radius=0)
    s.shapes.add_picture(str(ROOT / "assets/logos/tdtu-logo-600.png"), px(44), px(14), height=px(84))
    s.shapes.add_picture(khoa(), px(1920 - 44 - 92), px(10), height=px(92))
    s.shapes.add_picture(mark(), px(440), px(25), height=px(62))
    text(s, 512, 18, 1160, 76, [[("SafePause", dict(font=HEAD, size=25, color=GREEN)),
                                 ("  Trợ lý AI chặn lừa đảo kịp lúc cho mọi nhà", dict(size=19, color=MUTED, bold=True))]], anchor=MID)
    if title:
        text(s, 60, 138, 1800, 92, title, size=36, color=GREEN, font=HEAD, anchor=MID)
    if source:
        text(s, 60, 1034, 1680, 34, source, size=12, color=MUTED, anchor=MID)
    text(s, 1780, 1034, 80, 34, str(n), size=14, color=MUTED, bold=True, align=R, anchor=MID)
    s.notes_slide.notes_text_frame.text = NOTES[n - 1]
    return s


def chip(s, x, y, w, label, kind, h=44, size=16):
    fill, line, color = {"ok": (GREEN, None, WHITE), "proto": (YELLOW, None, INK), "plan": (WHITE, MUTED, MUTED)}[kind]
    return box(s, x, y, w, h, fill=fill, line=line, radius=h / 2, runs=label, size=size, color=color, bold=True, pad=6, dash=kind == "plan")


# 1 ─ Bìa ---------------------------------------------------------------------------------------------------
s = slide()
picture(s, PHOTOS / "hero-chu-xem-dien-thoai-pho-dem.jpg", 1010, 114, 910, 966, focus=(0.78, 0.5), alt="Người lớn tuổi xem điện thoại trên phố đêm")
phone(s, IMG / "app-dung-lai.png", 868, 268, 700, alt="Màn hình khoảng dừng của ứng dụng SafePause")
text(s, 64, 158, 780, 118, ["VÒNG CHUNG KẾT", "Tìm kiếm ý tưởng khởi nghiệp sinh viên mở rộng TDTU 2026–2027"], size=15, color=RUST, bold=True, gap=2)
text(s, 60, 276, 790, 172, "SafePause", size=70, color=GREEN, font=HEAD, anchor=MID)
text(s, 64, 452, 760, 138, "Trợ lý AI chặn lừa đảo kịp lúc cho mọi nhà", size=28, bold=True)
box(s, 64, 614, 700, 84, fill=YELLOW, radius=42, runs="Kịp dừng. Kịp hỏi. Kịp giữ.", size=24, font=HEAD)
text(s, 64, 736, 790, 46, f"Nhóm {BRAND['team']} · Khoa Công nghệ thông tin", size=18, color=GREEN, bold=True)
text(s, 64, 790, 760, 200, [" · ".join(m["name"] for m in BRAND["members"][:2]), BRAND["members"][2]["name"] + " · " + BRAND["members"][3]["name"],
                            BRAND["members"][4]["name"]], size=20, gap=6)
text(s, 64, 1000, 700, 42, "TP. Hồ Chí Minh, 07/01/2027", size=16, color=MUTED)

# 2 ─ Vấn đề ------------------------------------------------------------------------------------------------
s = slide("Kẻ gian thắng khi nạn nhân chỉ có một mình",
          "Nguồn: VOV, VietnamNet (2026); Cục Thống kê (điều tra năm 2024). Ảnh: Unsplash, Pexels; Vuong Tri Binh, Wikimedia Commons, CC BY-SA 4.0.")
box(s, 60, 256, 500, 270, fill=WHITE, line=LINE, runs=[[("8.000 tỷ đồng", dict(font=HEAD, size=31, color=WARN))], "mất vì lừa đảo trực tuyến trong năm 2025"], size=21, align=L, pad=30, gap=4)
box(s, 60, 548, 500, 270, fill=WHITE, line=LINE, runs=[[("Chỉ 32%", dict(font=HEAD, size=31, color=WARN))], "nạn nhân trình báo, nên con số thật còn lớn hơn"], size=21, align=L, pad=30, gap=4)
vh = ImageEnhance.Brightness(ImageOps.autocontrast(Image.open(HERE / "img" / "ban-lang-ha-giang.jpg").convert("RGB"), cutoff=1)).enhance(1.12)
cards = [(PHOTOS / "cao-tuoi-co-xem-dien-thoai-ben-mam-com.jpg", (0.5, 0.3), "Cha mẹ lớn tuổi", "Bị dọa bắt giam khi con không ở cạnh"),
         (PHOTOS / "di-lam-cho-tau-xem-dien-thoai.jpg", (0.35, 0.3), "Sinh viên", "Việc nhẹ lương cao, “bắt cóc online”"),
         (PHOTOS / "tieu-thuong-cho-hai-san-nghe-dien-thoai.jpg", (0.75, 0.3), "Tiểu thương", "Giả biên lai, giả người giao hàng"),
         (vh, (0.5, 0.55), "Đồng bào dân tộc", "Cảnh báo toàn chữ; 1/3 người Mông chưa đọc được")]
for i, (im, fc, name, pain) in enumerate(cards):
    x, y = 590 + (i % 2) * 642, 256 + (i // 2) * 292
    picture(s, im, x, y, 270, 270, radius=20, focus=fc, alt=name)
    text(s, x + 290, y + 10, 344, 250, [[(name, dict(font=HEAD, size=18, color=GREEN))], pain], size=19, anchor=MID, gap=6)
steps = ["Mạo danh", "Thúc giục", "Bắt giữ bí mật", "Chuyển tiền"]
text(s, 60, 852, 300, 140, ["Bốn bước", "thường gặp:"], size=20, bold=True, anchor=MID)
for i, t in enumerate(steps):
    x = 340 + i * 386
    box(s, x, 862, 330, 120, fill=WARN if i == 2 else PEACH, radius=20, runs=t, size=21, bold=True, color=WHITE if i == 2 else WARN)
    if i < 3:
        arrow(s, x + 334, 922, x + 380, 922, WARN)

# 3 ─ Giải pháp ---------------------------------------------------------------------------------------------
s = slide("Một nhịp dừng đúng lúc, một người thân bên cạnh",
          "Ảnh chụp app trên máy ảo, 22/12/2026; tên và số hư cấu. Đo bằng cuộc gọi giả lập. Máy Redmi thật, bản thử: 10/10 lượt dưới 3 giây.")
shots = [("app-cuoc-goi-den.png", "1", "Số lạ gọi đến", "Máy nhắc nhẹ và bắt đầu canh"),
         ("app-dung-lai.png", "2", "Mở ngân hàng", "Màn dừng hiện ra, có nút Nghe"),
         ("app-da-bao.png", "3", "Báo người thân", "Lần lượt, tối đa ba người")]
for i, (f, n, a, b) in enumerate(shots):
    x = 70 + i * 420
    w = phone(s, IMG / f, x, 262, 590, alt=a)
    box(s, x - 14, 876, 54, 54, fill=YELLOW, radius=27, runs=n, size=22, font=HEAD, pad=0)
    text(s, x + 54, 874, 350, 150, [[(a, dict(font=HEAD, size=20, color=GREEN))], b], size=18, gap=2)
box(s, 1330, 262, 530, 270, fill=GREEN, radius=26, runs=[[("18/18 lượt thử", dict(font=HEAD, size=28, color=YELLOW))],
    "trên máy ảo, màn dừng hiện trong dưới 0,9 giây, không cần mạng"], size=21, color=WHITE, align=L, pad=32, gap=6)
box(s, 1330, 556, 530, 296, fill=WHITE, line=LINE, radius=26, align=L, pad=32, gap=9, size=22, runs=[
    [("SafePause không", dict(font=HEAD, size=20, color=WARN))], "×  tự ý ghi âm", "×  đọc tin nhắn, số dư", "×  khóa tiền của ai"])
box(s, 1330, 876, 530, 126, fill=CREAM, radius=26, runs="Muốn đi tiếp, người dùng giữ nút 3 giây", size=21, bold=True)

# 4 ─ Hệ sinh thái ------------------------------------------------------------------------------------------
s = slide("Hệ sinh thái: một lõi, năm nhánh",
          "Mức sẵn sàng đến 30/12/2026; bản mẫu chạy để trình diễn, chưa có người dùng, đối tác. Ảnh bản làng: Vuong Tri Binh, Wikimedia Commons, CC BY-SA 4.0.")
crop = lambda f, a, b: (lambda im: im.crop((0, int(im.height * a), im.width, int(im.height * b))))(Image.open(f).convert("RGB"))
fam = Image.open(PHOTOS / "gia-dinh-hien-nha-buoi-toi.jpg")
branches = [(fam, (0.5, 0.45), "Gia đình", "Canh cuộc gọi, hỏi tin nhắn, link, mã QR", "Đã chạy thử", "ok"),
            (crop(SHOTS / "goi-video-result.png", 0.13, 0.365), (0.5, 0.5), "Gọi video", "Xác minh khi “người nhà” gọi video xin tiền", "Bản mẫu", "proto"),
            (crop(SHOTS / "thu-tuc-list.png", 0.355, 0.65), (0.5, 0.5), "Thủ tục công", "VNeID, thuế, bảo hiểm: làm đúng kênh", "Bản mẫu", "proto"),
            (vh, (0.5, 0.55), "Bản làng", "Cảnh báo bằng tiếng dân tộc, người bản ngữ đọc", "Kế hoạch 2027", "plan"),
            (None, None, "Connect", "Gắn vào ứng dụng ngân hàng, ví qua API, MCP", "Bản mẫu", "proto")]
for i, (im, fc, name, desc, st, kind) in enumerate(branches):
    x = 60 + i * 364
    box(s, x, 252, 344, 470, fill=WHITE, line=LINE, radius=26)
    if im is not None:
        picture(s, im, x + 14, 266, 316, 176, radius=16, focus=fc, alt=name)
    else:
        box(s, x + 14, 266, 316, 176, fill=INK, radius=16, align=L, pad=18, size=14, color="CFE7E2", gap=3, font="Consolas",
            runs=[[("pause_advice", dict(color=YELLOW, font="Consolas", bold=True))], "số lạ gọi: có", "mở ngân hàng: có",
                  [("→ nên dừng lại", dict(color=WHITE, font="Consolas", bold=True))]])
    text(s, x + 20, 450, 312, 56, name, size=21, color=GREEN, font=HEAD, anchor=MID)
    text(s, x + 20, 508, 312, 136, desc, size=18)
    chip(s, x + 20, 656, 270 if kind == "plan" else 210, st, kind, h=50)
    arrow(s, x + 172, 772, x + 172, 728, GREEN, 4)
box(s, 60, 776, 1800, 236, fill=GREEN, radius=30)
text(s, 100, 788, 1400, 62, [[("Lõi an toàn dùng chung", dict(font=HEAD, size=25, color=YELLOW)), ("   làm một lần, nhánh nào cũng dùng", dict(size=19, color=WHITE))]], anchor=MID)
chip(s, 1610, 794, 218, "Đã chạy thử", "proto", h=50)
for i, (a, b) in enumerate([("Lính gác", "dừng đúng lúc"), ("Hỏi nhanh", "kiểm tin, link, ảnh"), ("Vòng tin cậy", "báo người thân"),
                            ("Giờ vàng", "khi lỡ mất tiền"), ("Diễn tập", "tập trước ở nhà")]):
    box(s, 92 + i * 350, 860, 336, 128, fill=WHITE, radius=18, runs=[[(a, dict(font=HEAD, size=21, color=GREEN))], b], size=17, pad=12, gap=2)

# 5 ─ Đường đi một cuộc gọi ---------------------------------------------------------------------------------
s = slide("Máy dừng trước, AI giúp sau, con người quyết", "Sơ đồ theo mã nguồn của nhóm. Báo người thân đã chạy qua web, bot Zalo đang giả lập. Năm tác tử AI mới chạy trên kịch bản mô phỏng.")
box(s, 60, 250, 1800, 290, fill=PEACH, radius=30)
text(s, 92, 260, 1700, 62, [[("Trên điện thoại", dict(font=HEAD, size=24, color=WARN)), ("   luật cố định, không cần mạng, không dùng AI", dict(size=20, color=MUTED))]], anchor=MID)
row = [("1", "Số lạ gọi đến", "ngoài danh bạ"), ("2", "Mở ngân hàng", "đang gọi, hoặc trong 10 phút sau"), ("3", "Khoảng dừng", "hiện lời nhắc, có nút Nghe"), ("4", "Tự quyết định", "gọi con, hay đi tiếp")]
for i, (n, a, b) in enumerate(row):
    x = 92 + i * 440
    hot = i == 2
    box(s, x, 330, 390, 184, fill=RUST if hot else WHITE, radius=22, runs=[[(f"{n}. {a}", dict(font=HEAD, size=20, color=WHITE if hot else INK))], b], size=18, color=WHITE if hot else MUTED, gap=6, pad=14)
    if i < 3:
        arrow(s, x + 394, 422, x + 436, 422, WARN, 4)
arrow(s, 1167, 544, 1167, 604, GREEN, 4, dash=True)
text(s, 1190, 550, 560, 46, "chỉ gửi sự kiện đã che số", size=18, color=GREEN, bold=True, anchor=MID)
box(s, 60, 610, 1160, 290, fill=MINT, radius=30)
text(s, 92, 620, 1100, 62, [[("Trên máy chủ", dict(font=HEAD, size=24, color=GREEN)), ("   câu soạn sẵn báo ngay, AI lo phần sau", dict(size=20, color=MUTED))]], anchor=MID)
for i, (a, b) in enumerate([("5. Nhận sự kiện", "đã che số"), ("6. Lời nhắn", "câu soạn sẵn"), ("7. Báo lần lượt", "tối đa ba người")]):
    x = 92 + i * 372
    box(s, x, 690, 330, 184, fill=WHITE, radius=22, runs=[[(a, dict(font=HEAD, size=19, color=GREEN))], b], size=18, color=MUTED, gap=4, pad=10)
    if i < 2:
        arrow(s, x + 334, 782, x + 368, 782, GREEN, 4)
arrow(s, 1224, 782, 1272, 782, GREEN, 4)
box(s, 1280, 610, 580, 290, fill=YELLOW, radius=30, runs=[[("Người thân", dict(font=HEAD, size=25))], [("“Dừng lại, để con gọi mẹ”", dict(size=21, bold=True))], "Lời dặn hiện ngay trên máy cha mẹ"], size=20, gap=8, pad=24)
box(s, 60, 924, 1800, 90, fill=GREEN, radius=24, runs="Mất mạng hay AI lỗi: hàng trên vẫn chạy. AI chỉ được nâng mức cảnh báo, không bao giờ hạ.", size=20, bold=True, color=WHITE)

# 6 ─ Gọi video và thủ tục công -----------------------------------------------------------------------------
s = slide("Mặt giả, cán bộ giả: xác minh trước khi tin", "Ảnh chụp bản mẫu web, 30/12/2026; nội dung thủ tục đang duyệt. Deepfake-Eval-2024: AUC của mô hình chấm video giảm khoảng 50% trên video ngoài đời.")
def pair(x0, head, tint, items, line_):
    box(s, x0, 250, 890, 764, fill=tint, radius=30)
    text(s, x0 + 34, 264, 830, 56, head, size=25, color=GREEN, font=HEAD, anchor=MID)
    for (f, cr), y in zip(items, (0, 1)):
        phone(s, SHOTS / f, x0 + 44 + y * 278, 342, 500, crop=cr, alt=head)
    text(s, x0 + 594, 336, 286, 520, line_, size=18, gap=11, anchor=MID)
pair(60, "Người nhà gọi video xin tiền", MINT, [("goi-video-1.png", None), ("goi-video-result.png", None)],
     [[("Ba bước", dict(font=HEAD, size=20, color=WARN))], "1. Dừng, chưa chuyển", "2. Hỏi mật khẩu gia đình", "3. Cúp máy, gọi lại số đã lưu"])
box(s, 94, 878, 822, 112, fill=WHITE, radius=20, runs="Không hứa “bắt” được mặt giả, chỉ nói “đáng ngờ” hoặc “vẫn có thể là giả”.", size=18, bold=True, align=L, pad=24)
pair(970, "Có người bảo làm thủ tục", CREAM, [("thu-tuc-list.png", None), ("thu-tuc-vneid.png", None)],
     [[("Bảy nhóm việc", dict(font=HEAD, size=19, color=WARN))], "VNeID, thuế, bảo hiểm, tiền điện…", "Nói rõ cán bộ thật không làm gì", "Mở đúng kênh, có nguồn"])
box(s, 1004, 878, 822, 112, fill=WHITE, radius=20, runs="Có nút đọc to và nút hỏi người thân, cho người ít chữ, người lớn tuổi.", size=18, bold=True, align=L, pad=24)

# 7 ─ Khác biệt ---------------------------------------------------------------------------------------------
s = slide("SafePause đứng đúng khoảng trống ở giữa",
          "Rà soát của nhóm từ nguồn công khai, tính đến 12/2026; chi tiết ở Bảng 9 của bài dự thi.")
stages = ["Số lạ gọi đến", "Dọa, thúc giục", "Mở ngân hàng", "Bấm chuyển tiền", "Sau cuộc gọi"]
for i, t in enumerate(stages):
    sh = s.shapes.add_shape(MSO_SHAPE.PENTAGON if i == 0 else MSO_SHAPE.CHEVRON, px(60 + i * 356), px(252), px(376), px(96))
    sh.adjustments[0] = 0.28
    hot = i in (1, 2)
    sh.fill.solid(); sh.fill.fore_color.rgb = rgb(WARN if hot else PEACH); sh.line.fill.background(); sh.shadow.inherit = False
    fill_text(sh.text_frame, t, 20, WHITE if hot else WARN, True, C, MID, BODY)
text(s, 60, 352, 900, 50, "Công cụ hiện có", size=19, color=MUTED, bold=True, anchor=MID)
def tool(x, y, w, name, desc, dash=False):
    box(s, x, y, w, 142, fill=WHITE, line=MUTED if dash else LINE, radius=18, dash=dash, runs=[[(name, dict(bold=True, size=17))], desc], size=16, color=INK if not dash else MUTED, pad=10, gap=1)
tool(60, 406, 340, "Truecaller", "số bị gắn nhãn; người nhà ngắt từ xa")
tool(60, 560, 340, "nTrust, Chống Lừa Đảo", "phải tự nhớ mà tra")
box(s, 416, 400, 710, 312, fill=None, line=RUST, radius=20, dash=True, weight=2.25)
text(s, 440, 406, 662, 148, [[("Khoảng trống", dict(font=HEAD, size=23, color=RUST))], "Nạn nhân đang sợ, bị dặn giữ bí mật, không ai để hỏi"], size=19, color=WARN, anchor=MID, align=C)
tool(430, 560, 334, "ScamCheck, Honor", "gọi video; tự quét hoặc máy riêng", True)
tool(778, 560, 334, "Google", "khi chia sẻ màn hình; chưa có ở Việt Nam", True)
tool(1142, 406, 340, "Ngân hàng, SIMO", "tài khoản đã bị báo")
tool(1142, 560, 340, "Hạn mức, giờ chờ", "bắt buộc từ 03/2027")
tool(1498, 406, 352, "Công an, ngân hàng", "tố giác, phong tỏa")
tool(1498, 560, 352, "FAI 2.0 của FPT", "báo khi gọi xong")
box(s, 60, 728, 1790, 112, fill=GREEN, radius=26)
text(s, 92, 728, 320, 112, "SafePause", size=27, color=YELLOW, font=HEAD, anchor=MID)
box(s, 416, 740, 710, 88, fill=YELLOW, radius=20, runs="Tự dừng + người thân", size=25, font=HEAD)
text(s, 1160, 728, 680, 112, "Trước: Diễn tập.  Sau: Giờ vàng", size=20, color=WHITE, bold=True, anchor=MID)
for i, (a, b) in enumerate([("Theo chuỗi hành vi", "không cần danh sách số xấu"), ("Người thân cùng quyết", "phá thủ đoạn cô lập"), ("Trung lập", "chung cho nhiều ngân hàng")]):
    box(s, 60 + i * 602, 854, 586, 112, fill=WHITE, line=LINE, radius=20, runs=[[(a, dict(font=HEAD, size=20, color=GREEN))], b], size=18, gap=0, pad=14)
text(s, 60, 974, 1790, 48, "Theo sát: Viettel đang phát triển AI phân tích cuộc gọi trên máy, có cảnh báo gia đình (12/2026).", size=17, color=MUTED, anchor=MID, bold=True)

# 8 ─ Mô hình kinh doanh ------------------------------------------------------------------------------------
s = slide("Người yếu thế không phải trả tiền", "Giá và chi phí là ước tính của nhóm (Bảng 7, 13 của bài dự thi); chưa khảo sát giá, chưa có hợp đồng.")
text(s, 60, 236, 560, 58, "Ai trả tiền", size=22, color=MUTED, bold=True, anchor=MID)
text(s, 1330, 236, 530, 58, "Ai được bảo vệ miễn phí", size=22, color=MUTED, bold=True, anchor=MID)
pay = [("Con cái đi làm", "49.000 đ", "mỗi tháng, cả nhà"), ("Ngân hàng, ví, bảo hiểm", "5.000 đ", "mỗi người dùng, mỗi tháng"), ("Quỹ, doanh nghiệp tài trợ", "40 triệu", "mỗi trường, xã")]
for i, (a, p, b) in enumerate(pay):
    y = 298 + i * 176
    box(s, 60, y, 620, 160, fill=WHITE, line=LINE, radius=24)
    text(s, 84, y, 300, 160, a, size=20, bold=True, anchor=MID)
    text(s, 392, y, 276, 160, [[(p, dict(font=HEAD, size=30, color=RUST))], b], size=16, color=MUTED, anchor=MID)
    arrow(s, 688, y + 80, 768, 546 + (i - 1) * 60, RUST, 5)
box(s, 776, 380, 420, 340, fill=GREEN, radius=36, runs=[[("SafePause", dict(font=HEAD, size=34, color=YELLOW))], "một lõi dùng chung", "phần lớn chạy trên máy, chi phí thấp"], size=19, color=WHITE, gap=6, pad=28)
free = [("Cha mẹ, ông bà", "gia-dinh-bua-com-ba-the-he.jpg"), ("Sinh viên", "nguoi-tre-ca-phe-san-vuon.jpg"), ("Đồng bào dân tộc", None)]
for i, (a, f) in enumerate(free):
    y = 298 + i * 176
    arrow(s, 1204, 546 + (i - 1) * 60, 1320, y + 80, GREEN, 5)
    box(s, 1330, y, 530, 160, fill=MINT, radius=24)
    picture(s, PHOTOS / f if f else vh, 1344, y + 14, 200, 132, radius=14, focus=(0.5, 0.45), alt=a)
    text(s, 1566, y, 280, 160, [[(a, dict(bold=True, size=17))], [("0 đồng", dict(font=HEAD, size=22, color=GREEN))]], anchor=MID)
box(s, 60, 846, 885, 168, fill=YELLOW, radius=26, runs=[[("1 nuôi 63", dict(font=HEAD, size=32))], "một gia đình trả phí nuôi 63 gia đình miễn phí"], size=18, gap=0)
box(s, 975, 846, 885, 168, fill=CREAM, radius=26, runs=[[("1 nuôi 5", dict(font=HEAD, size=32))], "một người dùng Connect nuôi 5 gia đình miễn phí"], size=18, gap=0)

# 9 ─ Doanh thu và tác động ---------------------------------------------------------------------------------
s = slide("Dự kiến hòa vốn trong năm 2029", "Dự báo của nhóm, kịch bản cơ sở (Bảng 4, 15, 16 của bài dự thi); mọi số là giả định, chưa có doanh thu thật.")
box(s, 60, 250, 990, 764, fill=WHITE, line=LINE, radius=30)
text(s, 92, 264, 700, 50, "Doanh thu dự kiến (tỷ đồng)", size=22, bold=True, anchor=MID)
cd = CategoryChartData()
cd.categories = ["2027", "2028", "2029"]
for name, vals in [("Gia đình", (0.162, 0.972, 2.835)), ("Connect", (0.175, 1.950, 6.150)), ("Chương trình cộng đồng", (0.120, 0.320, 0.600))]:
    cd.add_series(name, vals)
g = s.shapes.add_chart(XL_CHART_TYPE.COLUMN_STACKED, px(84), px(316), px(940), px(684), cd)
ch = g.chart
ch.has_legend, ch.legend.position, ch.legend.include_in_layout = True, XL_LEGEND_POSITION.BOTTOM, False
ch.legend.font.size, ch.legend.font.name = Pt(17), BODY
ch.font.name = BODY
ch.value_axis.visible = False
ch.value_axis.has_major_gridlines = False
ch.value_axis.maximum_scale = 10.8
ch.category_axis.tick_labels.font.size, ch.category_axis.tick_labels.font.bold = Pt(20), True
ch.category_axis.format.line.color.rgb = rgb(LINE)
ch.plots[0].gap_width, ch.plots[0].overlap = 55, 100
for ser, col, lab in zip(ch.plots[0].series, (GREEN, RUST, "F2B705"), (WHITE, WHITE, None)):
    ser.format.fill.solid(); ser.format.fill.fore_color.rgb = rgb(col)
    for k, v in enumerate(ser.values):
        if lab and v >= 0.9:
            dl = ser.points[k].data_label
            dl.has_text_frame = True
            dl.text_frame.text = f"{v + 1e-9:.2f}".replace(".", ",")
            r = dl.text_frame.paragraphs[0].runs[0].font
            r.size, r.bold, r.color.rgb = Pt(18), True, rgb(lab)
# Nhãn tổng: hộp chữ riêng, đặt theo thang trục 0–10,8 tỷ của vùng vẽ (kiểm bằng ảnh xuất).
for i, (tot, y) in enumerate([("0,46", 744), ("3,24", 620), ("9,59", 326)]):
    text(s, 125 + i * 299, y, 260, 64, tot, size=25, color=INK, font=HEAD, align=C, anchor=MID)
cards = [(GREEN, WHITE, YELLOW, "Có đối tác", "Lãi sau thuế 1,27 tỷ năm 2029; hòa vốn khi doanh thu đạt 7,4 tỷ"),
         (WHITE, INK, RUST, "Không có đối tác nào", "Giữ đội 5–6 người, sống bằng gói gia đình và chương trình cộng đồng, vẫn hòa vốn"),
         (YELLOW, INK, INK, "Tác động xã hội", "Chỉ cần giảm khoảng 23% thiệt hại của nhóm được bảo vệ là lợi ích lớn hơn toàn bộ chi phí")]
for i, (f, c, hc, a, b) in enumerate(cards):
    box(s, 1080, 250 + i * 258, 780, 248, fill=f, line=LINE if f == WHITE else None, radius=28, align=L, pad=34, gap=6, runs=[[(a, dict(font=HEAD, size=24, color=hc))], b], size=20, color=c)

# 10 ─ Đội ngũ, lộ trình, đề nghị ---------------------------------------------------------------------------
s = slide("Đội đã làm ra sản phẩm, giờ cần nơi để thử thật", "Lộ trình là mục tiêu của nhóm; chưa có đối tác ký thỏa thuận.")
photo = {0: "minh-color.jpg", 1: "tien-color.jpg", 2: "khanh-color.jpg"}
done = ["Sản phẩm, kinh doanh", "Máy chủ, AI, giao diện", "Ứng dụng Android", "Dữ liệu, nội dung", "Kiểm thử, cộng đồng"]
for i, m in enumerate(BRAND["members"]):
    x = 60 + i * 364
    box(s, x, 250, 344, 350, fill=WHITE, line=LINE, radius=26)
    own = ROOT / "assets" / "team" / {3: "hieu-color.jpg", 4: "luan-color.jpg"}.get(i, photo.get(i, ""))
    if own.is_file():
        picture(s, own, x + 82, 266, 180, 200, radius=90, focus=(0.5, 0.15), alt=m["name"])
    else:
        box(s, x + 82, 266, 180, 200, fill=MINT, radius=90, runs=m["initials"], size=34, font=HEAD, color=GREEN, pad=0)
    text(s, x + 2, 478, 340, 112, [[(m["name"], dict(bold=True, size=19 if len(m["name"]) < 16 else 16))], [(done[i], dict(size=16, color=MUTED))]], align=C, gap=2)
road = [("01–02/2027", "Đo máy thật, thử với 20–30 gia đình"), ("Quý II/2027", "Lên Google Play, chọn xã thí điểm"), ("Từ quý III/2027", "Thử Connect với ví, ngân hàng số")]
box(s, 80, 650, 1760, 8, fill=GREEN, radius=4)
for i, (a, b) in enumerate(road):
    x = 60 + i * 608
    box(s, x + 14, 636, 36, 36, fill=YELLOW, line=GREEN, radius=18, weight=3)
    text(s, x + 14, 678, 580, 136, [[(a, dict(font=HEAD, size=20, color=GREEN))], b], size=18, gap=0)
box(s, 60, 826, 1800, 192, fill=GREEN, radius=30)
text(s, 96, 826, 420, 192, ["Nhóm đề nghị", "ba điều"], size=26, color=YELLOW, font=HEAD, anchor=MID)
for i, (a, b) in enumerate([("Một trường, một xã", "cho nhóm thí điểm"), ("Một ngân hàng, ví", "môi trường thử Connect"), ("Cố vấn, vốn 2 tỷ", "từ quý II/2027")]):
    box(s, 520 + i * 444, 850, 424, 144, fill=WHITE, radius=22, runs=[[(a, dict(font=HEAD, size=19, color=GREEN))], b], size=18, pad=8, gap=3)

# Kiểm tự động ----------------------------------------------------------------------------------------------
assert len(prs.slides) <= 10, "BTC giới hạn 10 slide"
assert len(NOTES) == len(prs.slides)
BAN = ["đầu tiên", "duy nhất", "chưa ai", "phát hiện deepfake", "HỏiCon", "đã tích hợp", "9x%"]
small = set()
for i, sl in enumerate(prs.slides, 1):
    words = " ".join(sh.text_frame.text for sh in sl.shapes if sh.has_text_frame)
    for b in BAN:
        assert b.lower() not in (words + NOTES[i - 1]).lower(), f"slide {i}: câu cấm “{b}”"
    for sh in sl.shapes:
        assert sh.left >= 0 and sh.left + sh.width <= prs.slide_width + 10 and sh.top + sh.height <= prs.slide_height + 10, (i, sh.name)
        if sh.has_text_frame:
            small |= {(i, r.font.size.pt) for p in sh.text_frame.paragraphs for r in p.runs if r.font.size.pt < 16 and r.text.strip()}
prs.core_properties.title, prs.core_properties.author = "SafePause - Trợ lý AI chặn lừa đảo kịp lúc cho mọi nhà", "Fprinciples"
OUT.mkdir(parents=True, exist_ok=True)
dst = OUT / "1_Slide_SafePause.pptx"
prs.save(dst)
print(*OVERFLOW, sep="\n")
print(f"{len(OVERFLOW)} ô tràn. {len(prs.slides)} slide; chữ dưới 16 pt (nguồn ảnh, số trang, mã): {sorted(small)}")
if "--no-pdf" not in sys.argv:
    r = subprocess.run(["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", str(HERE / "ppt2pdf.ps1"), str(dst), str(dst.with_suffix(".pdf"))],
                       capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=110)
    print(r.stdout.strip(), r.stderr.strip()[:400])
