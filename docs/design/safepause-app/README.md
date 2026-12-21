# Bản mẫu giao diện app Android SafePause (v0.3)

Mở `index.html` qua một server tĩnh bất kỳ, chạy từ gốc repo:

```bash
python -m http.server 3197
# http://127.0.0.1:3197/docs/design/safepause-app/index.html
```

18 màn, khổ 360dp (1px = 1dp, 1rem = 16sp), theo chức năng đã có ở PR #26 (3 mức báo, trợ lý cuộc gọi),
#30 và #31 (cảnh báo khi đổ chuông, nghe cùng có đồng ý, kết nối người thân qua web). Ở cỡ chữ 100% không màn
nào phải cuộn; nút "Cỡ chữ 200%" để thử chữ to. Mỗi màn có nút **Nghe** (giọng Hoài My).

| Nhóm | Màn |
|---|---|
| Lần đầu mở | Chào · Kết nối người thân · Mức báo · Danh sách quyền · Quyền có hộp thoại · Quyền trong Cài đặt · Nghe cùng (tùy chọn) · Bật xong |
| Hằng ngày | Trang chính · Thiếu quyền |
| Khi số lạ gọi | Cảnh báo lúc đổ chuông · Trợ lý cuộc gọi · Nghe cùng phát hiện dấu hiệu |
| Lúc mở ngân hàng | Màn nhắc · Đã báo người thân · Người thân trả lời |
| Khi ngờ ngợ | Kiểm tra số, link, mã QR · Kết quả |

## Quyết định đã chốt với Tiến (21/12/2026)

- Nhãn và câu trung tính, không xưng hô; tên người thân thật hiện trên nút ("Gọi Lan · Con").
- Trang chính: 2 nút **Gọi người thân** và **Kiểm tra số, link**; thiếu quyền thì hiện thẻ hổ phách + "Bật lại"
  (lệch spec 022, cần Khánh đồng ý).
- Màn nhắc: tiêu đề **"Có thể là lừa đảo"**, câu công khai AI đứng đầu.
- Không có màn diễn tập trong cài đặt: muốn thử thì nhờ một số ngoài danh bạ gọi thật.
- Tối đa 3 người nhận cảnh báo, báo **lần lượt** (người 1 trước, 2 phút chưa xem thì tự báo người 2, rồi người 3).
- Hai số "số lạ gọi tuần này" và "lần đã nhắc dừng": đếm và lưu trên máy, không gửi đi, về 0 mỗi thứ Hai.
- Chỉ làm giao diện sáng ở bản này.
- Không dùng ảnh người thật trong app. Màn chào là motion graphic một tông mòng két, chuyển động chậm: logo như icon app phát sóng nhẹ, 4 việc app canh (cuộc gọi lạ, ngân hàng, mã OTP, người thân) bay quỹ đạo quanh logo; máy bật giảm chuyển động thì đứng yên. Trên Android làm bằng Compose (`rememberInfiniteTransition` + `graphicsLayer`).
  Tiêu đề: "Lớp bảo vệ chủ động trước lừa đảo qua điện thoại".
  Người thân hiện bằng chữ cái đầu vì app không đọc danh bạ.
- Giọng đọc chọn **Hoài My**: giọng người Việt gốc, nữ, chậm và rõ. Hai giọng ElevenLabs đã thử là giọng gốc tiếng
  Anh; danh sách giọng Việt của ElevenLabs không lấy được qua proxy nên chưa so được.
- Câu công khai AI đổi thành "Đây là trợ lý AI SafePause" (chuỗi và test ở app, phần của Khánh).

## Giọng đọc (`voice/`)

Câu đọc là câu cố định, không có tên thật, số điện thoại hay nội dung tin nhắn của người dùng.

| Thư mục | Giọng | Nguồn |
|---|---|---|
| `hoaimy` | Hoài My, nữ, giọng Bắc | Microsoft neural voice qua edge-tts |

File chỉ dùng **trong bản mẫu**. Trước khi đóng gói vào APK:

1. Tạo lại bằng gói có quyền dùng thương mại (Azure Speech cho Hoài My, hoặc một giọng tiếng Việt của ElevenLabs gói trả phí).
   edge-tts là đường không chính thức, không dùng cho bản phát hành.
2. **Đóng gói file âm thanh trong APK** cho mọi câu cố định: màn nhắc phải đọc được khi mất mạng (luật 4).
3. Câu có phần thay đổi (tên người thân, con số, nội dung tin đang kiểm tra) đọc bằng **TextToSpeech của Android** trên
   máy, không gửi lên dịch vụ ngoài (luật 1).
4. Khóa API chỉ nằm ở máy build, không nằm trong repo hay APK.

## Ảnh và phông

- Không có ảnh: mọi hình là SVG vẽ tay trong `index.html`.
- `fonts/`: Nunito và Be Vietnam Pro, SIL Open Font License 1.1 (`apps/web/src/app/fonts/OFL.txt`).
