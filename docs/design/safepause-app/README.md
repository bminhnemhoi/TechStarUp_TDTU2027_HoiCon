# Bản mẫu giao diện app Android SafePause (v0.2)

Mở `index.html` qua một server tĩnh bất kỳ, chạy từ gốc repo:

```bash
python -m http.server 3197
# http://127.0.0.1:3197/docs/design/safepause-app/index.html
```

13 màn, khổ 360dp (1px = 1dp, 1rem = 16sp). Ở cỡ chữ 100% không màn nào phải cuộn; nút "Cỡ chữ 200%" để thử chữ to.
Mỗi màn có nút **Nghe**; bộ chọn **Giọng đọc** ở đầu trang để so 4 giọng.

## Quyết định đã chốt với Tiến (21/12/2026)

- Nhãn và câu trung tính, không xưng hô; tên người thân thật hiện trên nút ("Gọi Lan · Con").
- Trang chính: 2 nút **Gọi người thân** và **Kiểm tra tin nhắn**; thiếu quyền thì hiện thẻ hổ phách + "Bật lại"
  (lệch spec 022, cần Khánh đồng ý).
- Màn nhắc: tiêu đề **"Có thể là lừa đảo"**, câu công khai AI đứng đầu.
- Không có màn diễn tập trong cài đặt: muốn thử thì nhờ một số ngoài danh bạ gọi thật.
- Tối đa 3 người nhận cảnh báo, báo **lần lượt** (người 1 trước, 2 phút chưa xem thì tự báo người 2, rồi người 3).
- Hai số "số lạ gọi tuần này" và "lần đã nhắc dừng": đếm và lưu trên máy, không gửi đi, về 0 mỗi thứ Hai.
- Chỉ làm giao diện sáng ở bản này.
- Câu công khai AI đổi thành "Đây là trợ lý AI SafePause" (chuỗi và test ở app, phần của Khánh).

## Giọng đọc (`voice/`)

Câu đọc là câu cố định, không có tên thật, số điện thoại hay nội dung tin nhắn của người dùng.

| Thư mục | Giọng | Nguồn |
|---|---|---|
| `hoaimy` | Hoài My, nữ, giọng Bắc | Microsoft neural voice qua edge-tts |
| `namminh` | Nam Minh, nam, giọng Bắc | Microsoft neural voice qua edge-tts |
| `el-sarah` | Sarah, nữ | ElevenLabs `eleven_v3` |
| `el-george` | George, nam | ElevenLabs `eleven_v3` |

File chỉ để **so giọng trong bản mẫu**. Trước khi đóng gói vào APK:

1. Tạo lại bằng gói có quyền dùng thương mại (ElevenLabs gói trả phí, hoặc Azure Speech cho Hoài My / Nam Minh).
   edge-tts là đường không chính thức, không dùng cho bản phát hành.
2. **Đóng gói file âm thanh trong APK** cho mọi câu cố định: màn nhắc phải đọc được khi mất mạng (luật 4).
3. Câu có phần thay đổi (tên người thân, con số, nội dung tin đang kiểm tra) đọc bằng **TextToSpeech của Android** trên
   máy, không gửi lên dịch vụ ngoài (luật 1).
4. Khóa API chỉ nằm ở máy build, không nằm trong repo hay APK.

## Ảnh và phông

- `img/`: bản sao 2 ảnh từ `apps/web/public/landing/` (Unsplash / Pexels License, ghi công ở
  `apps/web/public/landing/PHOTO-CREDITS.md` trên nhánh landing).
- `fonts/`: Nunito và Be Vietnam Pro, SIL Open Font License 1.1 (`apps/web/src/app/fonts/OFL.txt`).
