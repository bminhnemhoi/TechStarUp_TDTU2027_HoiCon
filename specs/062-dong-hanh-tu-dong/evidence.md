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

## SafePause 0.4.1 · 21/12/2026

Đối chiếu với mã nhận diện của Minh ở `7b63e89`. Các số đo từ cuộc gọi giả lập và từ tệp âm thanh tổng hợp được ghi riêng. Không dùng số điện thoại hay giọng nói cá nhân để đo.

| Phép thử | Kết quả |
|---|---|
| Kiểm tra bản gộp | Gradle đạt 355 kiểm thử app, 87 kiểm thử luật, 11 kiểm thử lõi nhận diện. Lint không có lỗi, có 19 cảnh báo debug, 20 cảnh báo demo và 1 cảnh báo lõi. Manifest release không có quyền micro, danh bạ hay trợ năng. |
| Màn dừng E7 và câu hỏi E8 trên Redmi Note 13 Pro, Android 16 | Bản debug cài riêng qua USB. Mở trực tiếp E7 nguy cơ cao, thấy nhãn đỏ “Rất cần cẩn thận” và nút “Hỏi con”. E8 diễn tập có nhãn tím, không đếm ngược. Hai kiểm thử Android về truyền yêu cầu dừng và chuyển dữ liệu Room đều đạt. |
| A2 trên Redmi, bản debug | Từ lệnh bấm ô “Đang bị giục” khi đã mở bảng Cài đặt nhanh đến khung hình đầu mất 1.682 ms lần đầu và 647 ms khi mở lại. Lượt đầu vượt 1 giây. |
| A2 trên Redmi, APK 0.4.1 tối ưu | Bấm ô khi bảng Cài đặt nhanh đã mở. Tính đến sự kiện `wm_activity_launch_time` của E7 trên cùng đồng hồ điện thoại, hai lượt mất 580 ms và 220 ms. Đây là thời gian mở thủ công. A1 cần đo riêng từ khi mở ứng dụng ngân hàng. |
| Bản cài chính | Nâng từ 0.3.0 lên 0.4.1, mã phiên bản 5. Kiểm chữ ký và 4 tệp mô hình trong APK. Màn chính mở được, mục Bảo vệ cuộc gọi chờ đồng ý, trang báo người thân hiện cả ba mức, nút Quay lại ở cuối hai trang hoạt động. |
| Nhận diện trực tiếp trên Redmi | Đưa 48 mẫu PCM tổng hợp 16 kHz vào `Ears.Asr`, `Spotter` và `DetectedCues` trong gói kiểm thử riêng, cửa sổ 6 giây, bước 3 giây. Cả 4 điều kiện đều cho 5 đỏ, 1 vàng, 0 bỏ sót, 0/6 báo nhầm. Nạp mô hình lần đầu mất 8.205 ms. 112 cửa sổ có thời gian trung bình theo nhóm từ 261 đến 290 ms, tối đa 381 ms. Chưa đo thời gian từ giọng người thật đến lúc nổi thẻ. |
| Dừng thủ công và gọi lại | Đã kiểm tra màn màu cam. Với số hư cấu, kiểm tra `ACTION_DIAL` đúng số và để trống sau khi xóa dữ liệu thử. Chặn lệnh tại ranh giới ứng dụng, không gọi đi. Đã gỡ hai gói kiểm thử và các ô tạm. Giữ ứng dụng sàng lọc cũ, không cấp thêm quyền. |
| A2 và A3 trên máy ảo API 36 | Bấm ô khi ngoại tuyến mất 427 ms ở cỡ chữ 100% và 602 ms ở 200%. Giữ “Vẫn tiếp tục” trên 3 giây rồi quay lại sau khoảng 2 giây không bị hỏi lại. Sau 70 giây có màn dừng mới. Kiểm thử luật bao phủ mốc 60 giây và đổi ứng dụng. |
| Độ trễ E7, máy ảo API 36 | [Trước tối ưu](../../docs/spikes/device-matrix.md) thấy màn dừng 3/3 lượt, chỉ 1/3 lượt trong 3 giây. Sau đó đã dời phát tiếng ra sau khung hình đầu và lấy mẫu mỗi 500 ms trong khi gọi. |
| `scripts/asr-keyword-bench.py` trên máy tính | 6 câu có dấu hiệu và 6 câu thường, mỗi câu qua 4 điều kiện âm thanh. Mỗi điều kiện cho 5 đỏ, 1 vàng, 0 bỏ sót, 0/6 báo nhầm. Mẫu lặp lại cùng lời thoại, không suy rộng thành độ chính xác ngoài thực tế. |

Chờ người gọi đã đồng ý cho A1, #23 và #28. Cần đo rung khi vừa nhấc máy, 10 lượt mở Ngân hàng Mẫu, ba lượt đọc kịch bản và một cuộc bình thường, thẻ sau khi cúp máy và tin đến tài khoản người thân thử.

## Đường gửi tin cục bộ và PR #32 · 21/12/2026

Hai lượt kiểm thử độc lập trên Redmi Android 16 dùng APK thử riêng, tệp âm thanh tổng hợp và hai tài khoản
giả qua HTTPS trên USB. Micro bị từ chối. Dịch vụ Zalo giả lập, không đăng ký đẩy thật. Đã xóa hai tài khoản
sau mỗi lượt và gỡ hai gói thử. Bản cài chính 0.4.1 giữ nguyên.

| Phép thử | Quan sát |
|---|---|
| Lượt đầu, 17,347 giây | Mức 0 không gửi. Ba lần nhận diện đỏ, mỗi lần gọi lại với cùng mã cuộc gọi, tạo đúng ba lời nhắn. Từ kích hoạt đến kiểm tra hộp thư, gồm gọi lặp, lần lượt 668, 659, 659 ms. |
| Lượt sau, 18,669 giây | Lưu và đọc thứ tự người nhận. Ba lượt đỏ mất 771, 767, 703 ms theo cùng phép đo. Tài khoản nhận xác nhận đã xem và trả lời “lừa đảo”. Android bên gửi đọc đúng phản hồi. |
| Chống gửi thừa | Không thêm lời nhắn khi diễn tập, rút đồng ý nghe trên máy hoặc tắt tự báo trên máy chủ. Mức 2 mở màn dừng rồi báo đỏ cùng lần chỉ thêm một tin. |
| Hàng đợi | Lượt sau tạo trực tiếp một tác vụ báo tay. Khi có mạng, người nhận nhận thêm đúng một tin cố định, tổng cộng năm tin. Không tắt mạng điện thoại. Điều kiện mất mạng, hết hạn và không gửi lại sau POST được kiểm tra riêng bằng unit test. |
| Máy chủ PostgreSQL, 0021 | Kiểm tra mốc 120 giây bằng đồng hồ cơ sở dữ liệu. Đưa mốc đến hạn sớm trong dữ liệu thử để đo hai tiến trình cùng chạy, tiếp tục sau khởi động lại, chặn người chưa tới lượt, loại người bị tắt, hết hạn và rút đồng ý. |
| Web | Hai bài kiểm thử hồ sơ Android trên Chromium đạt. Trang nền không xác nhận đã xem, khi hiện trên màn hình mới xác nhận. Phản hồi qua link công khai không ngăn thành viên nhận tin. |

Thời gian trên đo đường gửi và đọc lại qua USB, không bao gồm nhận dạng cuộc gọi thật hay thông báo đẩy
qua Internet. Chưa thử thông báo trên màn khóa với quyền thật, chưa nối màn chọn thứ tự trên nhánh của Tiến.

## Rà soát bản gộp #39 · 30/12/2026

Đối chiếu ba tệp với `main` tại `34444ee`. Không thực hiện cuộc gọi SIM.

- `ListeningService` dừng micro và dựng lại thẻ khi đã phát hiện dấu hiệu. Bài thử `CallSessionTest` kiểm tra
  thẻ đỏ đang chờ mạng giữ nút gọi, không mời gửi thêm và không báo đã gửi.
- `MainActivity` đọc lại yêu cầu xác nhận khi trở lại app và truyền trạng thái cho trang chính cùng Cài đặt.
  Bài thử `AlertPolicyTest` kiểm tra mức tự báo cũ cần xác nhận lại.
- `AutoAlerts` từng bỏ qua chống gửi trùng nếu mất mạng trước POST. Hai yêu cầu báo tay từ hai cuộc gọi còn
  dùng chung tên tác vụ khiến WorkManager có thể giữ một yêu cầu. Đã tái hiện hai lỗi bằng kiểm thử đơn vị.
  Bản sửa giữ lượt báo trước khi xếp hàng, trả lại lượt nếu không xếp được và gắn tên tác vụ với từng lần gọi.
  Kiểm thử có cả tín hiệu mở app tài chính trong lúc xếp hàng và sau khi xếp hàng.

Kiểm thử đơn vị Android đạt 390 bài ứng dụng, 104 bài luật và 14 bài lõi cuộc gọi. Cơ chế chống trùng trực tiếp
dùng bộ nhớ của tiến trình. Chưa đo trường hợp hệ điều hành kết thúc tiến trình giữa cuộc gọi.

## P2-22 · Màn dừng trên Redmi ngày 30/12/2026

Redmi Note 13 Pro, Android 16, SafePause 0.4.1 debug tại `51877ea`. Máy thật nhận tín hiệu thử từ
`ScenarioReceiver` qua USB. Không có cuộc gọi SIM, không dùng micro hoặc đổi ứng dụng sàng lọc.
Không ghép tài khoản và không gửi tin cho người thân.

- **Sau khi buộc dừng SafePause** · Tín hiệu thử trả về `fgs_denied` rồi `window_failed`.
  Mở Ngân hàng Mẫu không thấy màn dừng. Lượt này không đi qua `CallScreeningService` của hệ thống.
  Chưa xác định hành vi khi có cuộc gọi thật vào lúc app ở nền.
- **Khi mở sẵn SafePause** · Khởi động lại app trước mỗi lượt, để màn chào ở phía trước rồi phát
  `PHONE` với `RINGING`, `flagged=true` và `CONNECTED`. Mở màn chuyển tiền của Ngân hàng Mẫu khi
  tín hiệu vẫn ở trạng thái đã kết nối. Màn “Có thể là lừa đảo” hiện trong 3 giây ở cả 10 lượt.
  Từ `app_foreground` đến `pause_shown` đo được 1.536, 1.286, 542, 697, 584, 1.108, 598, 890,
  1.039 và 562 ms. Trung vị 793,5 ms, p95 1.536 ms. Không có mốc thông báo dự phòng.
- **Hai ca không gắn cờ** · Sau cuộc gọi kết nối khoảng 3 giây rồi kết thúc, mở Ngân hàng Mẫu chỉ
  hiện nhắc nhẹ sau 541 ms. Cuộc gọi nhỡ đóng cửa sổ theo dõi với lý do `missed`. Cả hai lượt đều
  giữ Ngân hàng Mẫu ở phía trước.

Đã thu hồi quyền thông báo, xem ứng dụng đang dùng và hiển thị trên ứng dụng khác, sau đó gỡ hai
gói thử. A1 của spec 061 vẫn cần đo 10 lượt bằng cuộc gọi thật từ số ngoài danh bạ.

## Nguồn của PR #22

- [AI-Number-Blocklist tại 6f4f4ab](https://github.com/Shalom-Karr/AI-Number-Blocklist/tree/6f4f4abaafe026e9b3b8909b2325041f4e8ddb39) không khai báo giấy phép tại mốc kiểm tra. Đếm trong bộ nhớ 44.191 số khác nhau đúng dạng E.164, 44.169 số mang mã +1 (khu vực NANP, bao gồm Mỹ và Canada), 0 số +84. Chỉ là tín hiệu cuộc gọi tự động, không kết luận lừa đảo. Chưa xác lập quyền sử dụng thương mại hay phân phối lại. Cấu hình `HOICON_AUTOMATED_CALLS_ENABLED=false` khi triển khai cho tới khi làm rõ quyền. Cấu hình mặc định hiện có vẫn bật nguồn.
- [PhishTank](https://phishtank.org/developer_info.php) công bố tệp cập nhật hàng giờ, yêu cầu User-Agent nhận diện ứng dụng và giới hạn truy vấn. Mã hiện tại tải CSV mỗi 12 giờ, đối chiếu URL chính xác, không gửi URL người dùng lên PhishTank. [Trang điều khoản](https://phishtank.org/terms.php) đánh dấu phần điều khoản cũ là lưu trữ và trỏ sang [điều khoản Cisco](https://www.cisco.com/c/dam/en_us/about/doing_business/legal/Cisco_General_Terms.pdf). Cần xác minh quyền sử dụng thương mại và phân phối lại trước triển khai.
