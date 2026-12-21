# Đối chiếu SafePause trên Android ngày 21/12/2026

Đã lấy danh sách 15 nhánh trên origin và đối chiếu các thay đổi kể từ tổ tiên chung của từng nhánh với `35109ac`. Không có thay đổi Android trên nhánh khác kể từ mốc chung. Các thay đổi Android đang thử nằm trong thư mục làm việc.

| Nhánh | Mốc | Nội dung liên quan |
|---|---|---|
| [feat/safepause-product](https://github.com/bminhnemhoi/TechStarUp_TDTU2027_HoiCon/pull/19) | `6a2b523` | Web, API v2, dữ liệu, spec 060 và 061. Spec 060 chốt tên SafePause, giữ tên gói mã hoicon. Nhánh vẫn dùng tên cũ trong tài nguyên Android |
| [docs/innostartup-safepause](https://github.com/bminhnemhoi/TechStarUp_TDTU2027_HoiCon/pull/16) | `a34158b` | Hồ sơ, kịch bản trình bày. Gộp thử với `35109ac` không xung đột |
| [feat/p1-05-android-motion](https://github.com/bminhnemhoi/TechStarUp_TDTU2027_HoiCon/pull/18) | `152fec4` | Luồng mở ứng dụng và chuyển màn hình. Đã nằm trong lịch sử nhánh Android hiện tại |
| feat/p2-08-priority-one | `35109ac` | Android, backend gia đình, tra cứu, cảnh báo. Chưa gộp API v2 |
| tien-collab-dev | `e763fe6` | Tổ tiên chung của nhánh sản phẩm và nhánh Android |

## Phạm vi đồng bộ

- Tên ứng dụng và nhãn hệ thống dùng SafePause. Hai nửa khiên, màu nền và màu biểu tượng lấy từ `apps/web/public/brand/appicon.svg` trên nhánh sản phẩm. Giữ chuyển động khi mở.
- Giữ `vn.hoicon.sentinel` và hậu tố `.demo` của APK cài trực tiếp. Giữ định danh API và văn bản đồng ý đã ghim với máy chủ. Việc thay tên trong văn bản đã đồng ý cần phát hành phiên bản đồng ý tương ứng.
- [Bộ lọc cục bộ](LINK-GUARD.md) dùng 17 địa chỉ trang chủ HTTPS khớp chính xác, cùng danh mục trên máy chủ v1. Nhánh sản phẩm có 118 tên miền trong `data/safepause/official_domains.vn.json`. Hai danh sách khác tiêu chí. Không tự chuyển toàn bộ tên miền thành quyền bỏ qua cảnh báo.
- `git merge-tree --write-tree origin/feat/safepause-product HEAD` báo một xung đột ở `backend/src/hoicon/config.py`. Hai nhánh thêm cấu hình khác nhau tại cùng vị trí. Khi tích hợp cần giữ các tùy chọn nguồn cảnh báo và nhóm cấu hình SafePause, kiểm tra ngân sách, giới hạn và thông báo đẩy. Chưa gộp hoặc thay đổi nhánh của thành viên khác.

## Bản cài thử trên Redmi Note 13 Pro

APK `SafePause-0.3.0-BaoVeLink.apk` đã đối chiếu SHA-256 sau khi cài qua USB. Android 16 giữ trạng thái ghép gia đình. Bộ lọc tải 244.115 mục, chặn một truy vấn giả mạo có chứa tên miền VNeID và đăng thông báo, trong khi `example.net` vẫn phân giải được khi DNS để Tự động. Nút tắt VPN đã đóng đường hầm. Sau khi khôi phục cấu hình DNS riêng, ứng dụng không cho bật VPN trong cấu hình xung đột. Kiểm tra mạng sau phục hồi đạt.

Gradle báo 341 bài app và 81 bài rules đạt, 0 lỗi, 0 bỏ qua. Lint báo 0 lỗi và 18 cảnh báo ở từng biến thể debug, demo. Kiểm tra truy vết 26 spec không lỗi.
