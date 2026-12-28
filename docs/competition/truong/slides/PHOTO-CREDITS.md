# Ghi công ảnh dùng trong bộ slide

Sinh tự động từ danh sách `PHOTOS` trong `build.py` (chạy `python -X utf8 build.py --photos`); sửa ở đó, không sửa tay file này.

Ảnh lấy từ bộ ảnh chung của nhóm ở `../web-demo/assets/photos/` (tác giả, giấy phép và ngày kiểm tra ghi trong `photos.json` và
`PHOTO-CREDITS.md` của thư mục đó). Riêng `p-hands.jpg` do nhóm slide tự tìm trên Unsplash; giấy phép kiểm trên trang ảnh ngày 20/11/2026.
Chỉ dùng Unsplash License và Pexels License; không có ảnh Unsplash+, không có ảnh báo chí.
Mọi ảnh đều được cắt và giảm bão hòa còn 78%; ảnh nền được phủ thêm lớp mực `#0E1A2B`.
Người trong ảnh là người trong ảnh kho, không liên quan tới vụ việc nào; chú thích trên slide giữ trung tính.

| File | Slide | Tác giả | Nguồn | Trang ảnh | Giấy phép |
|---|---|---|---|---|---|
| `img/p-cover.jpg` | 1 Bìa | Nguyễn Hoàng Văn | Pexels | https://www.pexels.com/photo/elderly-man-using-smartphone-in-urban-setting-28443481/ | Pexels License |
| `img/p-homes.jpg` | 2 Thực trạng (nền) | Flint Huynh | Pexels | https://www.pexels.com/photo/illuminated-high-rise-apartment-building-at-night-40324038/ | Pexels License |
| `img/p-young.jpg` | 3 Hai nhóm tuổi | Dương Nhân | Pexels | https://www.pexels.com/photo/woman-using-smartphone-1510154/ | Pexels License |
| `img/p-older.jpg` | 3 Hai nhóm tuổi | Joshua Hoehne | Unsplash | https://unsplash.com/photos/a-close-up-of-a-person-holding-a-cell-phone-RrPJ7LXGdjo | Unsplash License |
| `img/p-circle.jpg` | 8 Vòng tin cậy | Dmax Tran | Pexels | https://www.pexels.com/photo/a-family-spending-time-together-at-home-8154146/ | Pexels License |
| `img/p-family.jpg` | 19 Giá và doanh thu | Trung Manh cong | Unsplash | https://unsplash.com/photos/a-group-of-people-sitting-around-a-table-eating-food-dN4ZSTyjMmw | Unsplash License |
| `img/p-hands.jpg` | 22 Kết (nền) | Thomas Griggs | Unsplash | https://unsplash.com/photos/mwGrAl1X514 | Unsplash License |

Ảnh màn hình điện thoại `img/phone-*.png` là giao diện mô phỏng của nhóm, chụp từ `../web-demo/demo.html`
bằng `build.py --demo`; nhân vật và số điện thoại trong đó là hư cấu. Nguyên mẫu ứng dụng và web lấy thẳng từ
`../web-demo/screens/` (trạng thái từng màn: `screens/index.json`). Ảnh chụp trang báo lấy thẳng từ `../assets/news/`
(tên báo, tiêu đề, ngày, đường dẫn: `NEWS-CREDITS.md` ở đó). Logo lấy từ `../assets/logos/`.
