# Thuyết minh cấp Trường (Phụ lục 1 + Phụ lục 2)

Nguồn duy nhất: `thuyet-minh.html`. Không sửa file trong `build/` hay `out/` (đều do script sinh ra, đã nằm trong `.gitignore`).

```bash
python -X utf8 build.py            # PDF + DOCX
python -X utf8 build.py --no-docx  # chỉ PDF (nhanh hơn)
```

Kết quả: `../out/TDTU_<name_ascii>/TDTU_<name_ascii>_Phu luc 2_Thuyet minh du an.pdf` và `.docx`
(`name_ascii` lấy từ `../brand.json`). Cần: Python có `playwright` (Chromium), `pypdf`, `pymupdf`, `python-docx`; `pandoc` cho bản DOCX.

## Điền số điện thoại, email (không đưa vào repo)

Tạo `members.private.json` cạnh `build.py` (đã bị `.gitignore` chặn bằng mẫu `*.private.json`). Khóa của `members` là họ tên
viết đúng như trong `../brand.json`. Thiếu file hoặc thiếu trường nào thì PDF in dòng chấm để điền tay.

```json
{
  "members": {
    "Họ Tên Trưởng Nhóm": { "phone": "…", "email": "…" },
    "Họ Tên Thành Viên 2": { "phone": "…" },
    "Họ Tên Thành Viên 3": { "phone": "…" }
  },
  "repo_url": "https://github.com/…"
}
```

`repo_url` là tùy chọn: có thì Mục B.2 in đường dẫn kho mã nguồn, không có thì in "cung cấp theo yêu cầu của Ban Tổ chức".

## Quy ước trong `thuyet-minh.html`

- `{{NAME}}`, `{{FORMER}}`, `{{DESCRIPTOR}}`, `{{TAGLINE}}`, `{{MESSAGE}}`, `{{TEAM}}`, `{{FIELD}}`, `{{MEMBER_1..3}}`: lấy từ `brand.json`. Đổi tên dự án thì chỉ sửa `brand.json`.
- Trích nguồn viết `[@mã]` hoặc `[@mã1; @mã2]`; mỗi nguồn là một `<li data-key="mã">` trong `<ol id="refs">`.
  `build.py` đánh số `[n]` theo thứ tự xuất hiện, bỏ nguồn không được trích và báo lỗi nếu trích mã chưa có.
  Bảng `mã → [n]` của lần dựng gần nhất: `build/refs-map.txt`.
- Số bảng, số hình **không viết tay**: chú thích viết `Bảng {{T:nhãn}}. …` (trong `<p class="cap">`) hoặc `Hình {{F:nhãn}}. …`
  (trong `<figcaption>`), chỗ nhắc tới viết `Bảng {{T:nhãn}}` / `Hình {{F:nhãn}}`. `build.py` đánh số theo thứ tự chú thích và
  báo lỗi nếu nhắc một nhãn chưa có chú thích.
- `{{ROOT}}` = thư mục `truong/` (dạng `file://`), dùng cho ảnh dùng chung: ba ảnh giao diện ở `web-demo/assets/sim/`,
  ba ảnh thành viên ở `assets/team/`. Thiếu ảnh thì PDF vẫn dựng được nhưng ô ảnh trống.
- Bảng có ô rất cao thêm `class="flow"` để được phép ngắt giữa hàng (tránh khoảng trắng lớn cuối trang).

## Script tự kiểm sau khi dựng

- Trang tóm tắt: "Ý tưởng chính" ≤ 5 dòng, "Mô tả sản phẩm" ≤ 10 dòng (đếm trên PDF thật) — vượt thì dừng với lỗi.
- Không còn các cụm "5 thành viên", "đang tuyển"; không có tên cuộc thi cấp Khoa ở bìa và ba trang đầu.
- In số trang (mục tiêu của hồ sơ: 20–26 trang).

Dữ kiện và con số dùng chung cho slide, video: `../FACTS.md`.
