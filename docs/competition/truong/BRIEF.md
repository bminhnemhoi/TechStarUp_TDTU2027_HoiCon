# BRIEF chung — hồ sơ cấp Trường (InnoStartup Challenge 2026–2027)

> Mọi người làm slide, video, web demo, thuyết minh đều đọc file này trước. Tên dự án: **SafePause** (Minh chốt 20/11/2026;
> tên làm việc trước đó "Kịp" không còn dùng làm tên). Tên đọc từ `brand.json`.
> Thư mục gốc: `D:\tech_staruptdtu2627\docs\competition\truong\` (gọi tắt là ROOT).

## 1. Cuộc thi và hạn

- Đội **Fprinciples** vào Top 5 cấp Khoa CNTT (Tech Startup Challenger 2027) và được cử thi cấp Trường:
  **"Tìm kiếm ý tưởng khởi nghiệp sinh viên mở rộng TDTU năm học 2026–2027" (TDTU's InnoStartup Challenge 2026–2027)**.
- Hạn gửi hồ sơ cho thầy phụ trách: **09:00 ngày 20/11/2026**. Chỉ cần **bản thuyết minh (PDF)** và **video ≤ 2 phút**.
  Poster/canvas A1 nộp sau ở Bán kết.
- Vòng Sơ khảo (01–10/12) chấm trên thuyết minh + video, thang 100:
  **Năng lực tổ chức thực hiện 30** (đội ngũ và thực thi) · Tính sáng tạo 20 · Thị trường tiềm năng 20 ·
  Hiệu quả kinh tế hoặc tác động xã hội 10 · Ứng dụng công nghệ 10 · Mô hình kinh doanh 10.
- Bán kết 22–25/12 (poster, hỏi đáp tại gian). Chung kết 07/01/2027: 5 phút thuyết trình + video + slide, 10 phút phản biện.
- Thể lệ: hồ sơ không trung thực bị loại ngay; video dùng âm thanh/hình ảnh/trích dẫn có bản quyền phải **dẫn nguồn cụ thể**.

## 2. Đội (3 người, đều Khoa CNTT – TDTU)

| Thành viên | Vai trò |
|---|---|
| Ngô Bình Minh (trưởng nhóm) | Sản phẩm, chiến lược, thuyết trình |
| Ngô Lâm Tiến | Kỹ sư AI và hệ thống (backend, tác tử) |
| Lê Xuân Khánh | Kỹ sư Android |

Hai thành viên Khoa QTKD ở bản cũ **đã rời đội** — không nhắc "đội 5 người", không nhắc "đang tuyển CMO".
Không ghi số điện thoại, email, MSSV vào file trong repo (repo public).

## 3. Ý tưởng hợp nhất (bản mở rộng)

**Một câu:** Trợ lý AI chặn lừa đảo đúng khoảnh khắc nạn nhân sắp mất tiền — tạo một nhịp dừng, cho một ý kiến thứ hai
(AI + người thân tin cậy), trên mọi cửa ngõ kẻ gian dùng: cuộc gọi, tin nhắn/link, mã QR, app giả, lệnh chuyển tiền.

**Insight giữ nguyên từ bản cũ:** kẻ gian thắng khi nạn nhân **bị cô lập và bị hối thúc**. Công cụ hiện có hoặc bắt người
dùng tự nhớ đi tra cứu, hoặc chỉ cảnh báo ở bước chuyển tiền với tài khoản đã bị gắn cờ. Chưa ai đứng trong "khoảng thời
gian bị thao túng" và kéo người thân vào.

**Điểm mở rộng so với bản cấp Khoa (HỏiCon chỉ nói về người cao tuổi + con cháu):**
1. **Mọi lứa tuổi.** Người cao tuổi là điểm khởi đầu (MVP đã xây), nhưng sinh viên, người đi làm, người bán hàng online,
   phụ huynh đều có "khoảnh khắc bị thao túng" riêng. Số liệu chứng minh lấy từ `research/R1-*.md`.
2. **Mọi cửa ngõ, không chỉ cuộc gọi giả danh công an.** Link/tin nhắn giả, đầu tư giả, việc nhẹ lương cao,
   "bắt cóc online", deepfake người thân, chiếm tài khoản mạng xã hội, app giả VNeID, QR/bill giả…
3. **"Vòng tin cậy" thay cho "con cháu".** Người được hỏi có thể là con, cha mẹ, vợ chồng, bạn cùng phòng, đồng nghiệp.

**Năm lớp sản phẩm (dùng đúng các tên này ở mọi tài liệu):**

| Lớp | Làm gì | Trạng thái thật |
|---|---|---|
| **Lính gác** (tự động, luật tất định trên máy, không cần mạng) | Đang nghe số lạ mà mở app ngân hàng hoặc app điều khiển từ xa ⇒ bật **khoảng dừng an toàn** bằng màn hình + giọng nói; muốn đi tiếp phải giữ nút 3 giây | **Đã có** trên Android (máy ảo) |
| **Hỏi nhanh** (chủ động, AI) | Dán/chia sẻ tin nhắn, link, ảnh chụp màn hình, mã QR, số tài khoản, tin tuyển dụng ⇒ tác tử Xác minh trả lời trong vài giây: mức rủi ro, lý do, nên làm gì | Tra cứu số/link/tài khoản: **đã có** phía máy chủ. Ảnh chụp, QR, Zalo mini app, iOS: **lộ trình** |
| **Vòng tin cậy** (con người) | Người thân nhận cảnh báo qua Zalo kèm tóm tắt, quyết định trong ~30 giây; mật khẩu gia đình chống giả giọng/deepfake | **Đã có** (Zalo đang chạy bản giả lập, chưa có bot thật) |
| **Giờ vàng** (sau sự cố) | Dòng thời gian, kịch bản gọi ngân hàng phong tỏa, đơn trình báo, cảnh báo lừa "lấy lại tiền" | **Đã có** phía máy chủ |
| **Diễn tập** (miễn dịch) | Bài diễn tập lừa đảo an toàn theo đúng nhóm người dùng và thủ đoạn mới | **Đã có** (chờ duyệt kịch bản) |

Lộ trình (chưa xây, phải ghi rõ là lộ trình): lá chắn web chặn tên miền giả; cảnh báo cài app ngoài cửa hàng ngay sau
cuộc gọi; chế độ sinh viên/tân sinh viên; chế độ người bán hàng (bill/QR giả); gói cho trường học và doanh nghiệp;
mạng lưới cảnh báo cộng đồng + API cho đối tác; iOS rút gọn.

**Kiến trúc (giữ nguyên, đã xây):** trên máy chỉ có luật tất định (không LLM, không mạng, hiện ≤ 3 giây).
Trên máy chủ 5 tác tử — Chấm rủi ro, Can thiệp, Xác minh, Hồ sơ vụ việc, Huấn luyện — điều phối bằng LangGraph, gọi
công cụ qua MCP, có điểm dừng chờ con người duyệt. AI chỉ được **nâng** mức cảnh báo, không bao giờ hạ dưới mức của luật trên máy.

**Nguyên tắc không thỏa hiệp (là lợi thế cạnh tranh, phải có mặt trong mọi tài liệu):** không ghi âm cuộc gọi, không đọc
tin nhắn/giao dịch, không dùng Accessibility; che dữ liệu định danh trước khi gửi AI; cảnh báo chứ không khóa; công khai là AI
("Đây là trợ lý AI …"); đồng ý theo từng mục đích, rút lại được.

**Phân khúc:** (1) Gia đình có người cao tuổi — điểm khởi đầu, người trả tiền là con cái 25–45 tuổi;
(2) Sinh viên và người trẻ 16–30; (3) Người đi làm 30–55; (4) Hộ kinh doanh/người bán online;
(5) Tổ chức: ngân hàng, ví, bảo hiểm, nhà mạng (B2B2C), trường học và doanh nghiệp (B2B).

**Mô hình doanh thu:** Cá nhân 0 đ · Gia đình/Vòng tin cậy 49.000 đ/tháng · Đối tác B2B2C 5.000 đ/người dùng hoạt động/tháng
+ phí triển khai · Trường học/doanh nghiệp theo đầu người (giả định, chưa khảo sát giá) · tài trợ CSR.
Dự báo tài chính giữ **kịch bản cơ sở của bản cũ** (doanh thu 0,46 – 3,24 – 9,59 tỷ đồng 2027–2029, EBITDA dương 2029);
các phân khúc mở rộng ghi là **phần cộng thêm chưa đưa vào kịch bản cơ sở**.

**Tầm nhìn:** từ một app bảo vệ gia đình thành **lớp an toàn chống lừa đảo cho mọi giao dịch của người Việt** — ngân hàng,
ví, sàn thương mại điện tử, trường học gọi vào cùng một "vòng tin cậy". Sau đó là Đông Nam Á, nơi thủ đoạn tương tự.

## 4. Được nói gì, không được nói gì (trung thực = điều kiện không bị loại)

**Được nói (có bằng chứng trong repo, nhánh `tien-collab-dev`, trạng thái 25/10/2026):**
- MVP đang chạy trên **máy ảo Android** (API 34 và 36): từ lúc mở app ngân hàng tới lúc hiện màn dừng, p95 1,4–1,8 giây
  (n = 20 lần đo trên máy ảo) — **luôn ghi "trên máy ảo"**.
- 26 đặc tả tính năng, 531/561 đầu việc kỹ thuật đã hoàn thành; khoảng 2.900 kiểm thử tự động phía máy chủ; CI 5 luồng.
- Bộ đánh giá 110 kịch bản lừa đảo tiếng Việt + 17 ca tấn công chèn lệnh đã chạy ở **chế độ mô phỏng** (chưa chạy với mô hình ngôn ngữ thật).
- Danh mục 50 ứng dụng ngân hàng/ví; sổ đồng ý chỉ ghi thêm; số điện thoại được băm trước khi rời máy.
- Mã nguồn công khai trên GitHub.

**Không được nói:** đã có người dùng thật/gia đình thí điểm; đã đo trên máy thật; đã có đối tác, LOI, pháp nhân; đã lên
Google Play; kết quả khảo sát (chưa có số); "chặn được X% lừa đảo" ngoài bối cảnh bộ đánh giá mô phỏng; bất kỳ số liệu thị
trường nào không có nguồn trong `research/` hoặc trong danh mục tham khảo của bản cũ.

Số liệu ước tính của nhóm phải ghi "ước tính của nhóm" + giả định.

## 5. Nhận diện và thiết kế

Người xem là giám khảo đại học và doanh nghiệp. Mục tiêu: trông như **một báo cáo nghiên cứu nghiêm túc của một đội làm
sản phẩm thật**, không phải mẫu slide AI.

**Bảng màu (lấy từ design system thật của app, `design-system/hoicon/tokens.json`):**

| Vai trò | Mã |
|---|---|
| Mực (chữ chính, nền tối) | `#14273F` (đậm) · `#1F3A5F` (navy thương hiệu) |
| Giấy (nền sáng) | `#FBF8F3` · thẻ `#FFFFFF` · kẻ `#E4DED3` |
| Cam "dừng" (nhấn duy nhất) | `#C4561D` · chữ cam trên nền sáng `#843410` · trên nền tối `#F2A65A` |
| An toàn | `#1E7B53` (chữ `#115A3B`) |
| Nguy hiểm | `#DC2626` (chữ `#991B1B`) |
| Chữ phụ | `#5B6676` |

**Chữ:** tiêu đề lớn và con số: **Source Serif 4** (600–700). Còn lại: **Be Vietnam Pro** (400/500/600/700).
File font: `ROOT/assets/fonts/` (dùng `@font-face` trỏ file cục bộ, không gọi CDN).
**Logo:** `ROOT/assets/logos/tdtu-logo-600.png` (logo TDTU, nền trắng), `tdtu-seal-534.png` (logo TDTU trong vòng tròn trắng,
dùng trên nền tối), `it-logo-120.png`.
**Logo dự án SafePause (chốt 20/11/2026):** tấm khiên tách đôi = dấu "tạm dừng" = hai người đứng cạnh nhau.
Luôn dùng file có sẵn, **không tự gõ chữ "SafePause" làm logo**: `brand-lockup.svg` (biểu tượng + chữ, nền sáng),
`brand-lockup-on-dark.svg` (nền tối), `brand-mark.svg` / `brand-mark-on-dark.svg` (chỉ biểu tượng),
`brand-appicon.svg` (biểu tượng ứng dụng, ô vuông bo góc nền mực), `brand-wordmark*.svg` (chỉ chữ). Chữ trong logo đã chuyển
thành nét vẽ (Manrope: "Safe" 500 + "Pause" 800) nên không cần nạp font. Vùng trống quanh logo ≥ nửa chiều cao biểu tượng.
Trong câu văn thường thì viết "SafePause" bằng font thân bài. Khẩu hiệu tiếng Việt giữ nguyên: "Kịp dừng. Kịp hỏi. Kịp giữ."
("kịp" là từ thường, không còn là tên thương hiệu). Tên ở vòng cấp Khoa: HỏiCon.

**Tránh (đây là những thứ khiến bản cũ bị chê "AI slop"):** nền tối + chữ xanh neon; quầng sáng gradient; thẻ bo góc xếp
lưới 3–4 ô với nửa dưới trống; nhãn chữ monospace viết hoa; kính mờ; emoji làm biểu tượng; mỗi slide một câu khẩu hiệu
mà không có dữ liệu; điện thoại nghiêng lơ lửng.

**Nên làm:** bố cục biên tập (lưới 12 cột, lề rộng, căn trái); mỗi trang một luận điểm viết thành câu hoàn chỉnh ở tiêu đề,
bên dưới là **bằng chứng** (biểu đồ, bảng so sánh, ảnh sản phẩm thật) có ghi nguồn cỡ nhỏ; biểu đồ vẽ bằng SVG, tối giản,
một màu nhấn; khoảng trắng có chủ đích; đường kẻ mảnh thay cho hộp; số liệu căn theo cột.

## 6. Giọng văn

Tiếng Việt chuẩn, câu ngắn, cụ thể, ấm áp, không gây hoảng sợ, không khoa trương ("đột phá", "cách mạng" — bỏ).
Xưng "nhóm" trong thuyết minh. Không viết tắt tùy tiện. Tên luật, nghị định ghi đủ số hiệu.

## 7. Tài liệu nguồn

- Thuyết minh cấp Khoa (64 trang, dạng text): `C:\Users\Admin\AppData\Local\Temp\claude\c2a4b00d6fdbd4ae\6e82f276-545a-4ac6-b7df-ea05e3c13b75\scratchpad\in\txt\report.txt`
- Tài liệu bổ sung cũ (nghiên cứu thị trường, BMC, ảnh app): `...\scratchpad\in\zip\HoiCon_TaiLieuBoSung\`
- Thể lệ + biểu mẫu cấp Trường (text): `...\scratchpad\in\txt\bieumau.txt`
- Nghiên cứu mới: `ROOT/research/R1-thuc-trang-nan-nhan.md`, `R2-khoa-hoc-va-can-thiep.md`, `R3-doi-thu-thi-truong.md`
- Trạng thái kỹ thuật thật: `git show origin/tien-collab-dev:docs/ROADMAP.md` (chạy trong `D:\tech_staruptdtu2627`)
