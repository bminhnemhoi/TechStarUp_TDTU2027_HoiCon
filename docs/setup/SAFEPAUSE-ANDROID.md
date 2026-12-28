# Đối chiếu SafePause trên Android ngày 21/12/2026

## Báo người thân khi có cuộc gọi (#23)

1. Cập nhật máy chủ **trước** app. Chạy migration đến ít nhất `0018`. Máy chủ cần nhận
   [lô sự kiện mới](../API.md) và phục vụ `/v2` tại gốc cùng máy chủ. Thêm đúng origin HTTPS của API
   vào `HOICON_WEB_ORIGINS` để nhận yêu cầu ghi của Android. Đặt `-PhoiconApiBaseUrl` theo máy chủ đó.
2. Trên web, thêm người thân có quyền nhận tin. Trên app, ghép đôi và cho phép báo người thân.
   Mở **Cài đặt → Báo người thân khi có cuộc gọi**. Mặc định là **Tôi tự quyết**.
3. Chọn một mức tự báo và đăng nhập bằng tài khoản SafePause của người được bảo vệ nếu được hỏi.
   Xác nhận bằng **Đồng ý và lưu**. Kiểm tra đúng vòng người thân trên web vì tài khoản này độc lập với
   mã ghép đôi thiết bị. App không lưu mật khẩu. Đăng nhập riêng chưa bật tự báo.
4. Chọn **Thêm nút vào Cài đặt nhanh**. Nếu máy yêu cầu, kéo bảng xuống, chọn chỉnh sửa và thêm
   **Trợ lý cuộc gọi**. Câu hỏi và hướng dẫn dùng được khi mất mạng. Việc gửi tin cần có mạng.
5. Muốn tắt, chọn **Tôi tự quyết → Tắt tự báo**. Khi ngoại tuyến, máy dừng ngay. Khi có mạng, lưu lại để
   cập nhật trên web. Ngắt kết nối chỉ tắt trên máy này. Hạ mức trên web chặn gửi vượt mức ở máy chủ.
   Nếu phiên hết hạn, đăng nhập và xác nhận lại.

Xem [kết quả kiểm thử và phạm vi nguồn](../../specs/062-dong-hanh-tu-dong/evidence.md).

## Ghép bằng một mã (P2-23)

- Con mở web SafePause → **Người thân → Ghép điện thoại ba mẹ**, đặt tên gọi, đưa mã QR hoặc 6 số. Máy ba mẹ bấm **Kết nối**, quét hoặc nhập mã, đồng ý, rồi chọn **Khi nào báo**. Không cần đăng nhập email.
- Từ chối ở bước đồng ý thì máy rời vòng ở cả hai phía; phần bảo vệ trên máy vẫn chạy.
- Thử trên máy ảo: `bash scripts/dev-safepause.sh` đã mở sẵn origin `http://10.0.2.2:18000`. Khởi động lại script là đổi khóa ký, máy phải ghép lại.
- "Ngân hàng Mẫu" không bao giờ báo người thân. Muốn thử lời báo: `./gradlew :demobank:assembleDebug -PdemobankApplicationId=<mã gói có trong data/bank_apps.vn.json>`, chỉ cài trên máy ảo rồi gỡ.

## Bản gộp 0.4.1 (#21, #28)

- Chuẩn bị [mô hình nhận diện và máy chủ 0019](../../specs/062-dong-hanh-tu-dong/spec.md#bản-gộp-trên-máy-phát-triển-041). Bản cài trực tiếp dùng cùng mã gói với 0.3.0. Kiểm tra chữ ký trước khi cập nhật để giữ dữ liệu.
- Có thể thêm ô **Nghi lừa đảo** trong phần chỉnh sửa Cài đặt nhanh. Ô này mở ngay màn dừng kể cả khi chưa mở ngân hàng. Ô **Trợ lý cuộc gọi** vẫn mở bộ câu hỏi.
- Chỉ thử trên cuộc gọi SIM đến từ số ngoài danh bạ khi cả hai bên đồng ý. Kiểm tra ứng dụng sàng lọc đang được chọn, quyền micro và trợ năng trong **Cài đặt → Bảo vệ cuộc gọi**. Dùng hai tài khoản thử khi kiểm tra báo người thân. Khôi phục các quyền đã thay đổi sau buổi thử.

## Đối chiếu trước Issue #23

Đã đối chiếu 15 nhánh trên origin với `35109ac`. Không có thay đổi Android trên nhánh khác kể từ tổ tiên chung. Bản Android mới nằm ở `f2d84a2`.

| Nhánh | Mốc | Nội dung liên quan |
|---|---|---|
| [feat/safepause-product](https://github.com/bminhnemhoi/TechStarUp_TDTU2027_HoiCon/pull/19) | `6a2b523` | Web, API v2, dữ liệu, spec 060 và 061. Spec 060 chốt tên SafePause, giữ tên gói mã hoicon. Nhánh vẫn dùng tên cũ trong tài nguyên Android |
| [docs/innostartup-safepause](https://github.com/bminhnemhoi/TechStarUp_TDTU2027_HoiCon/pull/16) | `a34158b` | Hồ sơ, kịch bản trình bày. Gộp thử với `35109ac` không xung đột |
| [feat/p1-05-android-motion](https://github.com/bminhnemhoi/TechStarUp_TDTU2027_HoiCon/pull/18) | `152fec4` | Luồng mở ứng dụng và chuyển màn hình. Đã nằm trong lịch sử nhánh Android hiện tại |
| feat/p2-08-priority-one | `35109ac` | Mốc Android, backend gia đình, tra cứu và cảnh báo trước khi tích hợp API v2 |
| tien-collab-dev | `e763fe6` | Tổ tiên chung của nhánh sản phẩm và nhánh Android |

## Phạm vi đồng bộ

- Tên ứng dụng và nhãn hệ thống dùng SafePause. Hai nửa khiên, màu nền và màu biểu tượng lấy từ `apps/web/public/brand/appicon.svg` trên nhánh sản phẩm. Giữ chuyển động khi mở.
- Giữ `vn.hoicon.sentinel` và hậu tố `.demo` của APK cài trực tiếp. Giữ định danh API và văn bản đồng ý đã ghim với máy chủ. Việc thay tên trong văn bản đã đồng ý cần phát hành phiên bản đồng ý tương ứng.
- [Bộ lọc cục bộ](LINK-GUARD.md) kết hợp 17 địa chỉ trang chủ ban đầu với tên miền và máy chủ nguồn trong `data/safepause/official_domains.vn.json` khi build. Chỉ tự chuyển trang chủ HTTPS khớp chính xác. Không áp dụng cho mọi đường dẫn hay tên miền con.
- Đã tích hợp `6a2b523` vào `feat/p2-08-priority-one` và xử lý xung đột duy nhất tại `backend/src/hoicon/config.py`. Giữ cấu hình nguồn cảnh báo URL và số điện thoại cùng ngân sách LLM, hạn mức API v2, tra cứu RDAP và khóa VAPID của SafePause.

## Bản cài thử trên Redmi Note 13 Pro

APK `SafePause-0.3.0-BaoVeLink.apk` đã đối chiếu SHA-256 sau khi cài qua USB. Android 16 giữ trạng thái ghép gia đình. Bộ lọc tải 244.115 mục, chặn một truy vấn giả mạo có chứa tên miền VNeID và đăng thông báo, trong khi `example.net` vẫn phân giải được khi DNS để Tự động. Nút tắt VPN đã đóng đường hầm. Sau khi khôi phục cấu hình DNS riêng, ứng dụng không cho bật VPN trong cấu hình xung đột. Kiểm tra mạng sau phục hồi đạt.

Gradle báo 341 bài app và 81 bài rules đạt, 0 lỗi, 0 bỏ qua. Lint báo 0 lỗi và 18 cảnh báo ở từng biến thể debug, demo. Kiểm tra truy vết 26 spec không lỗi.
