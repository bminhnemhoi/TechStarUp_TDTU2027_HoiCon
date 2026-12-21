"""Xuất tờ A4 hai mặt phát tại gian: python -X utf8 build.py → ../out/TDTU_SafePause/TDTU_SafePause_To A4.pdf + out/mat-1.png, mat-2.png.

Thoát 1 nếu có phần tử tràn khung, thiếu ảnh, hoặc PDF không đúng 2 trang.
"""

import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
PDF = HERE.parent / "out" / "TDTU_SafePause" / "TDTU_SafePause_To A4.pdf"

CHECK = r"""() => {
  const out = [];
  document.querySelectorAll('.side').forEach((s, i) => {
    const S = s.getBoundingClientRect();
    s.querySelectorAll('*').forEach((e) => {
      const r = e.getBoundingClientRect(), t = (e.textContent || '').trim().slice(0, 50);
      if (r.width && (r.bottom > S.bottom - 8 || r.right > S.right - 8)) out.push(`mặt ${i + 1} tràn <${e.tagName}> ${t}`);
    });
    s.querySelectorAll('.canvas > div, .back, .canvas').forEach((e) => {
      if (e.scrollHeight > e.clientHeight + 1) out.push(`mặt ${i + 1} ô .${e.className} tràn ${e.scrollHeight - e.clientHeight}px`);
    });
    const body = s.querySelector('.back, .canvas').getBoundingClientRect(), foot = s.querySelector('footer').getBoundingClientRect();
    s.querySelectorAll('.back > section > *').forEach((e) => {
      if (e.getBoundingClientRect().bottom > foot.top) out.push(`mặt ${i + 1} đè chân trang: ${e.textContent.trim().slice(0, 50)}`);
    });
  });
  document.querySelectorAll('img').forEach((im) => { if (!im.naturalWidth) out.push('thiếu ảnh ' + im.src); });
  return out;
}"""


def main() -> int:
    (HERE / "out").mkdir(exist_ok=True)
    PDF.parent.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(
            viewport={"width": 1123, "height": 1600}, device_scale_factor=1.6
        )
        page.goto((HERE / "to-a4.html").as_uri())
        page.evaluate("document.fonts.ready")
        problems = page.evaluate(CHECK)
        for i, side in enumerate(page.locator(".side").all(), 1):
            side.screenshot(path=str(HERE / "out" / f"mat-{i}.png"))
        pdf = page.pdf(prefer_css_page_size=True, print_background=True)
        browser.close()
    PDF.write_bytes(pdf)
    pages = len(re.findall(rb"/Type\s*/Page\b(?!s)", pdf))
    if pages != 2:
        problems.append(f"PDF có {pages} trang, cần 2")
    print("\n".join(problems) or "không có lỗi trình bày")
    print(PDF)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
