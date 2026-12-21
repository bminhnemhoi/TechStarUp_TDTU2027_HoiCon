# Nguồn âm thanh, hình ảnh, trích dẫn và công cụ dùng trong video

Thể lệ yêu cầu dẫn nguồn cụ thể cho âm thanh/hình ảnh/trích dẫn có bản quyền. File này là nguồn sự thật;
bảng ghi nguồn ở cuối video (cảnh c12 trong `scenes.html`) được sinh từ đúng các dữ liệu dưới đây
(mảng `NEWS`, danh sách nhạc trong `timeline.json`).

## Nhạc nền (đang dùng trong bản dựng cuối)

Của **Kevin MacLeod (incompetech.com)**, giấy phép **Creative Commons: By Attribution 4.0**
(<http://creativecommons.org/licenses/by/4.0/>). Trang giấy phép của tác giả, đã mở kiểm tra ngày 20/11/2026:
<https://incompetech.com/music/royalty-free/licenses/> — mục "Creative Commons — Free: No charge. Requires that
you credit the music"; mẫu ghi công do chính trang này sinh ra được dùng nguyên văn bên dưới.

| File trong `music/` | Tên bản | Dùng ở đâu | ISRC | Trang gốc |
|---|---|---|---|---|
| `stay-the-course.mp3` | Stay the Course | Phần tối, c01–c03 (0:00 → ~0:29) | USUAN1900018 | <https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1900018> |
| `almost-new.mp3` | Almost New | Phần sáng, c04–c12 (~0:28 → hết) | USUAN1800008 | <https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1800008> |

File tải từ `https://incompetech.com/music/royalty-free/mp3-royaltyfree/<Tên bản>.mp3`. Nhạc được cắt đoạn, chỉnh âm
lượng và hạ dưới giọng đọc (CC BY 4.0 cho phép chỉnh sửa, phải nêu là có chỉnh sửa).

### Dòng ghi công (đã có trong khung cuối của video; chép vào phần mô tả khi nộp)

```
Nhạc: "Stay the Course", "Almost New" — Kevin MacLeod (incompetech.com)
Giấy phép Creative Commons: By Attribution 4.0 — http://creativecommons.org/licenses/by/4.0/ (có cắt và chỉnh âm lượng)
```

### Đã tải nhưng KHÔNG dùng trong bản dựng cuối (không ghi công trong video)

| File | Tên bản | ISRC | Trang gốc |
|---|---|---|---|
| `inspired.mp3` | Inspired | USUAN1600022 | <https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1600022> |
| `lightless-dawn.mp3` | Lightless Dawn | USUAN1100655 | <https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100655> |

Cùng tác giả, cùng giấy phép. Nếu đổi nhạc trong `timeline.json`, bảng ghi nguồn trong video tự đổi theo; nhớ sửa file này.

## Hiệu ứng âm thanh

`sfx/*.wav` (rung điện thoại, ping, whoosh, nhịp tim, thump) do nhóm **tự tổng hợp bằng ffmpeg** từ sóng sin và nhiễu
(`make_sfx.py`) — không dùng mẫu thu sẵn nào, không cần ghi công.

## Giọng đọc

Giọng tổng hợp (AI) tiếng Việt của Microsoft Edge Text-to-Speech, gọi qua thư viện mã nguồn mở `edge-tts` (`tts.py`):
người dẫn `vi-VN-HoaiMyNeural`; giọng kẻ gian ở cảnh tái hiện `vi-VN-NamMinhNeural` (hạ cao độ, lọc kiểu điện thoại).
Trong video: cảnh c01 ghi "Tái hiện thủ đoạn giả danh cơ quan chức năng · giọng tổng hợp bằng AI"; khung cuối ghi
"Giọng đọc: tổng hợp bằng AI (Microsoft Edge TTS)".

Lời đọc **không đọc tên tiếng Anh của dự án**: ở c05 và c09 giọng nói cụm `name_spoken` trong `../brand.json`
("giải pháp của chúng tôi"), còn phụ đề và logo hiện tên thật.

## Logo dự án

`../assets/logos/brand-mark.svg`, `brand-wordmark.svg`, `brand-lockup.svg` (và bản `-on-dark`) của nhóm. Trong video tên
dự án luôn là chữ đã vẽ sẵn trong các file này, không gõ bằng font.

## Trích dẫn báo chí và số liệu (cảnh c02)

Cảnh c02 dùng **ảnh chụp tiêu đề bài báo thật** trong `../assets/news/` (bản `-title.png`: tên báo + tiêu đề + ngày giờ,
không có sapo, không có ảnh người). Ảnh giữ nguyên, không sửa, không che chữ; video chỉ vẽ thêm một nét gạch chân đỏ
dưới cụm số tiền/nhóm nạn nhân như chú giải biên tập, và ghi "Tên báo · ngày" dưới mỗi thẻ. Tên báo, tiêu đề, ngày, URL
chép từ `../assets/news/news.json` của nhóm tư liệu; người dựng video đã xem từng ảnh nhưng **không tự mở lại URL để đối chiếu**.

| Mốc trong video | Tiêu đề trong ảnh | Báo, ngày đăng | URL |
|---|---|---|---|
| c02, 0:09 (lời: "…cả đời dành dụm biến mất") | "Cụ ông, cụ bà rút sạch sổ tiết kiệm, nộp hết vàng cho kẻ lừa đảo" | Thanh Niên, 25/06/2026 | <https://thanhnien.vn/cu-ong-cu-ba-rut-sach-so-tiet-kiem-nop-het-vang-cho-ke-lua-dao-185260625193848022.htm> |
| c02, 0:12 ("Chuyện này xảy ra mỗi ngày") | "39 người giả công an lừa cài VNeID chứa mã độc, chiếm đoạt 160 tỷ đồng" | VnExpress, 16/09/2025 | <https://vnexpress.net/39-nguoi-gia-cong-an-lua-cai-vneid-chua-ma-doc-chiem-doat-160-ty-dong-4939663.html> |
| c02, 0:14 ("với cụ ông gần tám mươi tuổi") | "“Ma trận” lừa đảo trên không gian mạng nhằm vào người già, yếu thế" | Công an Nhân dân, 02/10/2026 | <https://cand.vn/ma-tran-lua-dao-tren-khong-gian-mang-nham-vao-nguoi-gia-yeu-the-post823770.html> |
| c02, 0:15 ("với sinh viên năm nhất") | "Trung bình 2 ngày xảy ra một vụ ‘bắt cóc online’: Nhà trường làm ngay điều này" | Thanh Niên, 01/02/2026 | <https://thanhnien.vn/trung-binh-2-ngay-xay-ra-mot-vu-bat-coc-online-nha-truong-lam-ngay-dieu-nay-1852601302002521.htm> |
| c02, 0:17 ("với cả người mẹ sống rất lý trí") | "Mẹ sống lý trí vẫn bị lừa đảo hơn 3 tỷ đồng" — thẻ ghi rõ "bài tâm sự độc giả" | VnExpress, 08/02/2026 | <https://vnexpress.net/me-song-ly-tri-van-bi-lua-dao-hon-3-ty-dong-5015313.html> |
| c02, 0:18 | "Dụ tìm việc nhẹ, lương cao rồi lôi kéo đầu tư tiền ảo, chiếm đoạt hơn 11 tỷ đồng" | VTV, 13/11/2026 | <https://vtv.vn/du-tim-viec-nhe-luong-cao-roi-loi-keo-dau-tu-tien-ao-chiem-doat-hon-11-ty-dong-100261113155745165.htm> |
| c02, 0:19 ("Năm năm, người Việt mất…") rồi đứng trên con số | "Bộ Công an: 5 năm Việt Nam mất gần 40.000 tỉ đồng vì lừa đảo trực tuyến" | Người Lao Động, 29/12/2025 (bài hiển thị trên nền tảng tuoitre.vn/nld; theo `news.json` phải dẫn là Người Lao Động) | <https://tuoitre.vn/nld/bo-cong-an-5-nam-viet-nam-mat-gan-40000-ti-dong-vi-lua-dao-truc-tuyen-19625122919210539.htm> |
| c02, 0:20, con số | "≈ 40.000 tỷ đồng" · "24.295 vụ lừa đảo trực tuyến · 2020–2025" | "Nguồn: Bộ Công an (báo Người Lao Động, 29/12/2025)" | như dòng trên |

Lựa chọn có chủ ý: không dùng cùng lúc hai bài về **cùng một vụ** (bài Tiền Phong 25/06/2026 "Mạo danh cảnh sát hình sự…" là
cùng vụ với bài Thanh Niên 25/06/2026 ở trên, nên chỉ dùng bài Thanh Niên); bài VnExpress về VNeID là bài năm 2025.

Khung cuối (c12) nhắc lại 7 bài (tên báo + ngày) và "Số liệu: Bộ Công an (báo Người Lao Động, 29/12/2025)".

## Hình ảnh sản phẩm (cảnh c06, c07, c08)

Ảnh điện thoại và cột "Tác tử AI đang làm gì" chụp từ web demo của nhóm (`../web-demo/`, tình huống a và b) bằng
`shoot.py` → `shots/`. Đây là **giao diện mô phỏng của nhóm**, không phải ảnh chụp ứng dụng trên máy thật; video ghi rõ
"Giao diện mô phỏng của nhóm. Kênh Zalo đang chạy bản giả lập." (c06), "giao diện mô phỏng của nhóm" (c07) và
"Hình ảnh sản phẩm: giao diện mô phỏng của nhóm" (c12). Số liệu ở c10 ghi rõ "Đo trên máy ảo Android" và
"Đã chạy ở chế độ mô phỏng".

Logo Trường Đại học Tôn Đức Thắng: `../assets/logos/tdtu-logo-600.png` (dùng theo tư cách đội dự thi của Trường).
Ảnh chân dung thành viên (cảnh c04): `team/minh.jpg`, `team/tien.jpg`, `team/khanh.jpg` do đội cung cấp (bản tông navy),
ghép với tên theo đúng tên file và thứ tự `members` trong `../brand.json`.

## Ảnh nền thật (c01–c03, c12)

Bốn ảnh từ `../web-demo/assets/photos/` (thông tin tác giả, nguồn, giấy phép chép từ `photos.json` của nhóm ảnh; chi tiết
từng ảnh ở `PHOTO-CREDITS.md` cùng thư mục). Cả hai giấy phép cho dùng miễn phí, không bắt buộc ghi công; video vẫn ghi
"Ảnh: Gilles Lambert / Unsplash · Thiện Nhân / Unsplash · Flint Huynh / Pexels · Dmax Tran / Pexels" ở bảng nguồn cuối.

| Cảnh | File ảnh | Tác giả | Nguồn / URL | Giấy phép |
|---|---|---|---|---|
| c01 (cuộc gọi) | `nen-ban-tay-dien-thoai-trong-toi.jpg` | Gilles Lambert | Unsplash — <https://unsplash.com/photos/pb_lF8VWaPU> | Unsplash License (<https://unsplash.com/license>) |
| c02 (mẩu báo) | `thanh-pho-ha-noi-dem-dong-xe-16x9.jpg` | Thiện Nhân | Unsplash — <https://unsplash.com/photos/a-city-street-filled-with-lots-of-traffic-at-night-OguAVbMfiAY> | Unsplash License |
| c02 (lúc con số hiện) và c03 | `thanh-pho-chung-cu-sang-den-16x9.jpg` | Flint Huynh | Pexels — <https://www.pexels.com/photo/illuminated-high-rise-apartment-building-at-night-40324038/> | Pexels License (<https://www.pexels.com/license/>) |
| c12 (kết) | `gia-dinh-hien-nha-buoi-toi-16x9.jpg` | Dmax Tran | Pexels — <https://www.pexels.com/photo/a-family-spending-time-together-at-home-8154146/> | Pexels License |

Chỉnh sửa trong video (`timeline.py` → `bake_backgrounds`, tham số ở khối `"bg"` của `timeline.json`): cắt 16:9, khử bão
hòa, phủ mực `#0E1A2B` 62–84%, thêm hạt nhẹ, phóng chậm; ảnh c12 đẩy xuống 20% và mờ dần vào mực ở phía trên. Nhóm ảnh đã
chỉnh trước đó: cắt bỏ bảng hiệu (ảnh Hà Nội), che một dòng chữ thương hiệu rất nhỏ trên áo (ảnh gia đình) — xem `photos.json`.
Phần tối c01–c03 không dùng ảnh lộ rõ mặt người. Không dùng dải ảnh ở c04 (để khung đội gọn).

## Phông chữ

- **Be Vietnam Pro** và **Source Serif 4** — SIL Open Font License 1.1 (<https://scripts.sil.org/OFL>), theo trường giấy phép
  ghi trong chính các file `.ttf` ở `../assets/fonts/`. OFL cho phép dùng trong video, không bắt buộc ghi công.

## Công cụ dựng (không xuất hiện trong video)

- GSAP 3.12.5 (`vendor/gsap.min.js`, tải từ cdnjs) — giấy phép miễn phí tiêu chuẩn của GreenSock: <https://gsap.com/standard-license>
- Chromium qua Playwright (chụp frame), ffmpeg 8.1 (mã hóa H.264/AAC, trộn tiếng).
