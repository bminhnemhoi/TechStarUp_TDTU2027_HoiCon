# Bảo vệ đường link trên Android

Mở **Cài đặt → Bảo vệ đường link**. Có hai tùy chọn độc lập, đều tắt khi mới cài. Cả hai kiểm tra tại chỗ và không cần máy chủ SafePause để quyết định mở hay chặn.

## Trước khi mở link

1. Đặt sẵn trình duyệt thường dùng, ví dụ Chrome. Chọn **Bật kiểm tra link** và đọc phần giải thích.
2. Đồng ý, sau đó chọn SafePause trong hộp thoại hệ thống. SafePause ghi nhớ trình duyệt trước đó để mở trang.
3. Để dừng, chọn **Đổi trình duyệt mặc định** và chọn lại Chrome hoặc trình duyệt cũ. Khi không đặt SafePause mặc định, vẫn có thể chia sẻ một URL dạng văn bản sang SafePause.

| Kết quả | Xử lý |
|---|---|
| Khớp chính xác trang chủ HTTPS đã kiểm tra | Chuyển cho trình duyệt từng được chọn khi nhận link trực tiếp. Khi chia sẻ, cần bấm mở |
| Chưa xác định | Chỉ có thể quay lại hoặc xem bản chữ bằng **Mở trong môi trường an toàn** |
| Đáng ngờ | Khuyên quay lại. Nếu chọn xem lựa chọn khác, chờ 3 giây rồi xác nhận trước khi mở |
| Trong danh sách chặn, chứa tên miền cơ quan giả mạo rõ ràng, tệp cài đặt hoặc URL không hợp lệ | Không chuyển sang trình duyệt |

SafePause nhận các link mà Android giao cho ứng dụng mặc định. Trang tự mở trong WebView, liên kết có ứng dụng riêng, điều hướng bên trong trình duyệt và một số chuyển hướng có thể không đi qua SafePause. Xem [cách Android xử lý link](https://developer.android.com/training/app-links/create-deeplinks).

### Giới hạn xem riêng

Chỉ hiển thị văn bản, tối đa 12.000 ký tự. Không dùng WebView, không tương tác với trang, không thực thi JavaScript, không tải ảnh, không gửi cookie trình duyệt, không theo chuyển hướng. Từ chối tệp đính kèm, URL nội bộ, địa chỉ mạng riêng, cổng lạ và nội dung trên 512 KiB. Không tự mở bằng Chrome nếu xem thất bại.

Máy chủ đích vẫn nhận yêu cầu HTTPS cùng địa chỉ IP khi bấm xem. Bản xem chữ không đảm bảo thông tin trên trang là đúng. Một đường dẫn xác nhận dùng một lần có thể bị dùng khi truy cập. Tra cứu thủ công gửi tới máy chủ SafePause bản URL đã rút gọn như trước và không giữ truy vấn gốc cho phần xem riêng.

## Lọc tên miền

- Chọn **Bật VPN cục bộ**, đọc mô tả rồi đồng ý trong app và trên Android. Có thể tắt từ chính trang này hoặc phần VPN của Android.
- SafePause không thay VPN đang dùng. Khi DNS riêng đặt theo tên máy chủ, bộ lọc không cho bật để tránh gián đoạn kết nối. Không tự sửa cấu hình DNS của máy.
- Chỉ định tuyến DNS UDP/IPv4 tới địa chỉ ảo `192.0.2.2/32`. Các truy vấn được phép chuyển cho bộ phân giải Android của mạng đang dùng. Không chuyển lưu lượng duyệt web sang máy chủ SafePause, không đọc TLS, không ghi lịch sử duyệt web. Bộ đếm tính cả truy vấn nền và mỗi lần thử lại.
- Khi chặn, trả lời NXDOMAIN và hiện thông báo nếu có quyền. Thông báo không kèm tên miền, cách nhau ít nhất 30 giây. Truy vấn DNS bảo mật riêng của trình duyệt, địa chỉ IP trực tiếp, dữ liệu đã lưu trong bộ nhớ đệm hoặc DNS qua TCP có thể không được lọc. Kiểm tra lại trạng thái sau khi khởi động lại hoặc hệ điều hành dừng dịch vụ.
- Khi bật bảo vệ, điện thoại tải danh sách [PhishDestroy](https://github.com/phishdestroy/destroylist) công khai qua HTTPS bằng WorkManager. Lịch yêu cầu mỗi 6 giờ, hệ điều hành có thể trì hoãn. Lưu chỉ mục băm tên miền tối đa 48 giờ để đối chiếu. Khi chưa có dữ liệu mới, quy tắc có sẵn vẫn hoạt động. Không tải danh sách về bằng cách gửi các trang đã truy cập.
- Quyết định bật từng chức năng được lưu cục bộ theo phiên bản, độc lập với đồng ý tra cứu, ghép đôi và chia sẻ gia đình. Chưa dùng cho phát hành công khai. Xem [kế hoạch Google Play](../PLAY-POLICY.md).
