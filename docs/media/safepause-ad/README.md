# Video quảng cáo SafePause (38,6 s · 1920×1080 · 60 fps)

**File xem ngay:** [`SafePause-quang-cao.mp4`](SafePause-quang-cao.mp4)

Video không lời đọc, kể một vụ giả công an: số lạ gọi → mở app ngân hàng → màn **"Khoan đã."** → một chạm báo Tuấn
qua Zalo → con gọi lại → tiền vẫn ở đây → trợ lý AI đọc tin lạ → 8 tính năng → logo
*SafePause Dừng. Hỏi. Bảo vệ.* Mở và kết bằng hero của landing (`/landing`, PR #33).

| Giây | Cảnh |
|---|---|
| 0–2,9 | Hero landing, khung xanh ngọc nở thành nền san hô |
| 2,5–5 | MỘT CUỘC GỌI *lạ.*, vòng chữ 3D, sticker câu lừa |
| 5–9,6 | Sen Bank (ngân hàng hư cấu), nhập 50.000.000 đ, chạm Xác nhận |
| 9,6–12,5 | Nhạc tắt, màn hình xé thành mảnh giấy, lắp lại thành "Khoan đã.", nhạc drop |
| 12,5–16 | Mạng gia đình polaroid, vệt sáng Mẹ → Tuấn |
| 16–20 | Zalo của Tuấn, chạm "Gọi mẹ ngay" |
| 20–24 | Tuấn gọi lại, ảnh mẹ: TIỀN VẪN Ở ĐÂY. |
| 24–28,4 | Trợ lý AI đọc tin lạ, bút dạ tô cụm từ bẫy, con dấu |
| 28,4–33 | Lưới 8 tính năng, camera lao qua ô khiên |
| 33–38,6 | Quay về hero, logo và câu chốt |

## Dựng lại

Dự án [HyperFrames](https://hyperframes.heygen.com) (HTML + GSAP, mỗi khung là hàm thuần của thời gian `t` trong `app.js`).

```bash
node build.mjs                                   # src.template + font + app.js -> index.html
npx --yes hyperframes@0.10.59 render . -o out/film.mp4 --fps 60 --quality delivery
```

Âm thanh dựng bằng skill `real-sound` từ `audio/sounddesign.json` (sinh bởi `audio/gen_design.py`). File nhạc và hiệu
ứng gốc của Mixkit **không** nằm trong repo (giấy phép không cho phát tán lại file gốc): tải lại theo id trong
`CREDITS.md` vào `audio/assets/{music,sfx}/` trước khi trộn. Earshot chấm bản trộn: launch-grade 22/23 chỉ số,
−14 LUFS, 88 % tiếng khớp điểm đổi hình.

Nguồn nhạc, tiếng, ảnh, font: [`CREDITS.md`](CREDITS.md).
