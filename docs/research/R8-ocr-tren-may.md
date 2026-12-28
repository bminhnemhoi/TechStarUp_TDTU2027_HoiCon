# R8. Đọc chữ trong ảnh ngay trên máy

Ngày đo: 21/12/2026. Mã: `apps/web/src/lib/sp/device/ocr.ts`. Chạy lại:
`pnpm --dir apps/web exec playwright test -c playwright.sp.config.ts --project=iphone --project=android sp-ocr`
(thêm `SP_OCR_TEXT=1` để in chữ đọc được).

## Chốt

- Bộ máy: tesseract.js 7.0.0, lõi `tesseract-core-simd-lstm`, dữ liệu `vie` bản **fast** (531.275 byte, từ `tesseract-ocr/tessdata_fast`,
  SHA-256 `79df64ca…d5bfa1`). Cả bộ nặng 4,4 MB, tự lưu ở `apps/web/public/ocr/`, chỉ tải khi người dùng chọn ảnh lần đầu.
- Ảnh được co giãn về bề ngang 1242 px, chuyển xám, đọc kiểu một cột (`pageseg_mode 4`), bỏ dòng có độ tin cậy dưới 35.
- Ảnh không rời máy: ảnh đi từ bộ nhớ trình duyệt vào Web Worker. Ca e2e soi toàn bộ request để giữ điều này.

## Số đo

10 ảnh tự dựng bằng HTML rồi chụp ở 414×896, 3x. Nội dung hư cấu theo thủ đoạn thường gặp. Tỷ lệ ký tự đúng = 1 − số lỗi sửa
(Levenshtein) / số ký tự của tin, so với đoạn khớp nhất trong chữ đọc được; chữ thừa ở thanh trạng thái không tính là lỗi.

| Bề ngang | WebKit (họ Safari) | ảnh tệ nhất | Chromium | ảnh tệ nhất |
|---|---|---|---|---|
| 700 px | 89,7% | 70,8% | 89,2% | 70,8% |
| 828 px | 96,9% | 87,8% | 97,6% | 92,7% |
| 1000 px | 98,4% | 89,0% | 99,6% | 98,7% |
| 1150 px | 99,4% | 97,4% | 99,5% | 97,4% |
| **1242 px (đang dùng)** | **99,6%** | **98,1%** | **99,4%** | **97,4%** |
| 1500 px | 99,6% | 98,1% | 99,6% | 98,1% |

Ở 1242 px, mỗi ảnh mất khoảng 0,24–0,67 giây trên máy phát triển (PC Windows), gồm cả lần nạp bộ máy ở ảnh đầu tiên.

## Đã thử và bỏ

Tách nền từng vùng để chữ trắng trên bong bóng màu thành chữ đen (Chromium, 1000 px): trung bình giảm từ 99,5% xuống 95,9%, có ảnh
chỉ còn 74,4%. Bộ đọc LSTM tự xử lý chữ sáng trên nền tối tốt hơn, nên bỏ bước này.

## Giới hạn, cần nói thật

- Đây là ảnh tự dựng, phông Segoe UI. **Chưa đo trên ảnh chụp Zalo hay Messenger thật** và chưa có ảnh đại diện, nhãn dán, hình nền.
  Đừng trích 99% như độ chính xác ngoài đời.
- WebKit của Playwright trên Windows không phải Safari trên iPhone: thời gian và bộ nhớ trên iPhone 11 Pro Max **chưa đo**.
- Lỗi còn gặp: nhầm dấu ở chữ nén mạnh ("toán" thành "toản"), giờ trên thanh trạng thái, dấu chấm than thành chữ "t".
- Liên kết bị ngắt dòng trong bong bóng được nối lại khi dòng trên kết thúc bằng `-`, `.` hoặc `/`. Ngắt ở chỗ khác thì chỉ lấy được
  phần trên cùng dòng.
- Cần WebAssembly SIMD: iOS từ 16.4, Chrome từ 91. Máy cũ hơn nhận câu hướng dẫn gõ lại nội dung.
