# Android · Issue #23 · 21/12/2026

## Phạm vi

- **Tôi tự quyết** là mặc định. Mức 1 tự báo khi luật R1 phát hiện số lạ đi cùng việc mở ứng dụng tài chính hoặc khi trả lời “Có”. Mức 2 thêm lúc mở màn dừng hoặc trợ lý. Không nghe cuộc gọi hay đo ngưỡng nghe máy N phút.
- Android gửi lời nhắn cố định, không kèm số hay nội dung cuộc gọi. Dùng phiên v2 riêng, hai mục đích `alert_risk`, `alert_open` phiên bản `2026-12-21b`. Quyền trên máy và trên máy chủ đều phải cho phép. Không tự phát lại tin khi mạng trở lại.
- Ngăn gửi lặp cho cùng một màn trong tiến trình (giữ tối đa 64 khóa). Không dùng sự kiện v1 làm đường gửi tự động dự phòng. Cần [triển khai máy chủ trước APK](../../docs/setup/SAFEPAUSE-ANDROID.md).
- App đang dùng trên Redmi được giữ riêng. Bản đo cài song song dùng máy chủ thử trên Mac qua USB, hai tài khoản giả và kênh gửi giả lập. Không thử đẩy tin ra dịch vụ bên ngoài.

## Kết quả

| Kiểm tra | Kết quả |
|---|---|
| Gradle Android | 351 kiểm thử app và 81 kiểm thử luật qua. Lint debug và demo mỗi bản có 0 lỗi, 18 cảnh báo. Manifest release không chứa màn đo, quyền phát hiện quay hay quyền micro |
| Máy chủ PostgreSQL thử, migration 0018 | 84 kiểm thử qua, gồm kiểm quyền v2, rút quyền, luồng v1 chỉ gửi khi chủ động và có quyền. 55 cảnh báo SQLAlchemy về DISTINCT ON ở mã cũ |
| Máy ảo Android 16 và Redmi Android 16 qua USB | Tạo vòng người thân thử. Mức 0 nhận 0 tin. Mức 1 mở màn không báo, bấm Có nhận 1, R1 mô phỏng nhận thêm 1. Mức 2 mở rồi bấm Có nhận thêm 1. Diễn tập không báo. Hạ về mức 1 trên web rồi mở và chọn Có nhận thêm đúng 1. Rút cả hai quyền không nhận thêm. Đếm trong hộp tin tài khoản nhận |
| Ô Cài đặt nhanh | Mở trợ lý trên hai máy ảo API 34 và 36 và Redmi. Kiểm tra ngoại tuyến, chữ 200% trên máy ảo 36 |
| `scripts/emu-scenario.py --scenario fake_police` | API 36 đạt 1/1, 1.606 ms. API 34 lần đầu 4.170 ms vượt mốc 3.000 ms, watchdog hoạt động. Đo lại 3/3 đạt, p50 1.785 ms, p95 2.319 ms. Chưa đủ kết luận về khởi động nguội hoặc độ trễ máy thật |
| Chia sẻ một ứng dụng trên Redmi | Màn đo debug nhận đúng lúc đang chia sẻ và khi dừng trong phiên MediaProjection cục bộ 8 giây. Đã gỡ ba gói thử. Chưa thử qua Zalo hoặc Meet |
| Cuộc gọi thật | [R14 §9](../../docs/research/R14-tu-dong-quanh-cuoc-goi.md) còn chờ thành viên đội và nhà mạng |

## Nguồn của PR #22

- [AI-Number-Blocklist tại 6f4f4ab](https://github.com/Shalom-Karr/AI-Number-Blocklist/tree/6f4f4abaafe026e9b3b8909b2325041f4e8ddb39) không khai báo giấy phép tại mốc kiểm tra. Đếm trong bộ nhớ 44.191 số khác nhau đúng dạng E.164, 44.169 số mang mã +1 (khu vực NANP, bao gồm Mỹ và Canada), 0 số +84. Chỉ là tín hiệu cuộc gọi tự động, không kết luận lừa đảo. Chưa xác lập quyền sử dụng thương mại hay phân phối lại. Cấu hình `HOICON_AUTOMATED_CALLS_ENABLED=false` khi triển khai cho tới khi làm rõ quyền. Cấu hình mặc định hiện có vẫn bật nguồn.
- [PhishTank](https://phishtank.org/developer_info.php) công bố tệp cập nhật hàng giờ, yêu cầu User-Agent nhận diện ứng dụng và giới hạn truy vấn. Mã hiện tại tải CSV mỗi 12 giờ, đối chiếu URL chính xác, không gửi URL người dùng lên PhishTank. [Trang điều khoản](https://phishtank.org/terms.php) đánh dấu phần điều khoản cũ là lưu trữ và trỏ sang [điều khoản Cisco](https://www.cisco.com/c/dam/en_us/about/doing_business/legal/Cisco_General_Terms.pdf). Cần xác minh quyền sử dụng thương mại và phân phối lại trước triển khai.
