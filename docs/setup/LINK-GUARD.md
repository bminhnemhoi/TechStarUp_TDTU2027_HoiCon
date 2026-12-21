# Bảo vệ đường link trên Android

Mở **Cài đặt → Bảo vệ đường link**. Có hai tùy chọn độc lập, đều tắt khi mới cài. Cả hai kiểm tra tại chỗ và không cần máy chủ SafePause để quyết định mở hay chặn.

## Trước khi mở link

1. Đặt sẵn trình duyệt thường dùng, ví dụ Chrome. Chọn **Bật kiểm tra link** và đọc phần giải thích.
2. Đồng ý, sau đó chọn SafePause trong hộp thoại hệ thống. SafePause ghi nhớ trình duyệt trước đó để mở trang.
3. Để dừng, chọn **Đổi trình duyệt mặc định** và chọn lại Chrome hoặc trình duyệt cũ. Khi không đặt SafePause mặc định, vẫn có thể chia sẻ một URL dạng văn bản sang SafePause.

| Kết quả | Xử lý |
|---|---|
| Khớp chính xác trang chủ HTTPS đã kiểm tra | Chuyển cho trình duyệt từng được chọn khi nhận link trực tiếp. Khi chia sẻ, cần bấm mở |
| Chưa xác định | Ưu tiên quay lại hoặc **Mở trong môi trường an toàn** để xem chữ. Nếu chọn **Vẫn muốn dùng Chrome**, chờ 3 giây rồi bấm **Mở bằng Chrome**. Tên nút thay đổi theo trình duyệt đã chọn |
| Đáng ngờ | Khuyên quay lại. Nếu chọn xem lựa chọn khác, chờ 3 giây rồi xác nhận trước khi mở |
| Trong danh sách chặn, chứa tên miền cơ quan giả mạo rõ ràng, tệp cài đặt hoặc URL không hợp lệ | Không chuyển sang trình duyệt |

SafePause đối chiếu trang chủ HTTPS với danh sách trên máy và [danh mục tên miền đã kiểm tra](../../data/safepause/official_domains.vn.json). Ví dụ, `https://cellphones.com.vn/` mở thẳng khi bấm link. Trang sản phẩm, truy vấn, phần sau dấu # và tên miền con ngoài danh sách không được tự động tin cậy. Danh sách chặn và kiểm tra tệp cài đặt luôn được ưu tiên.

SafePause nhận các link mà Android giao cho ứng dụng mặc định. Trang tự mở trong WebView, liên kết có ứng dụng riêng, điều hướng bên trong trình duyệt và một số chuyển hướng có thể không đi qua SafePause. Xem [cách Android xử lý link](https://developer.android.com/training/app-links/create-deeplinks).

### Giới hạn xem riêng

Chỉ hiển thị văn bản, tối đa 12.000 ký tự. Không dùng WebView, không tương tác với trang, không thực thi JavaScript, không tải ảnh, không gửi cookie trình duyệt, không theo chuyển hướng. Từ chối tệp đính kèm, URL nội bộ, địa chỉ mạng riêng, cổng lạ và nội dung trên 512 KiB. Không tự mở bằng Chrome nếu xem thất bại.

Máy chủ đích vẫn nhận yêu cầu HTTPS cùng địa chỉ IP khi bấm xem. Bản xem chữ không đảm bảo thông tin trên trang là đúng. Một đường dẫn xác nhận dùng một lần có thể bị dùng khi truy cập. Tra cứu thủ công gửi tới máy chủ SafePause bản URL đã rút gọn như trước và không giữ truy vấn gốc cho phần xem riêng.

## Chặn trang nguy hiểm

- Đọc phần thông báo dữ liệu rồi chọn **Đồng ý và bật**. Nếu Android hỏi quyền tạo VPN, xác nhận để bắt đầu. Một lần bật áp dụng cả bộ lọc trên máy và tra cứu trực tuyến. Chọn **Tắt bộ lọc** để dừng cả hai. Quyền kiểm tra trước khi mở link vẫn độc lập.
- SafePause không thay VPN đang dùng. Khi DNS riêng đặt theo tên máy chủ, bộ lọc không cho bật để tránh gián đoạn kết nối. Không tự sửa cấu hình DNS của máy.
- Chỉ định tuyến DNS UDP/IPv4 tới địa chỉ ảo `192.0.2.2/32`. Không chuyển lưu lượng duyệt web sang máy chủ SafePause, không đọc TLS, không ghi lịch sử duyệt web. Bộ đếm tính cả truy vấn nền và mỗi lần thử lại.
- Sau bước lọc tại máy, SafePause gửi câu hỏi DNS công khai (A, AAAA, SVCB, HTTPS) qua HTTPS tới [Quad9](https://docs.quad9.net/services/). Quad9 thấy tên miền và IP kết nối. Các truy vấn khác và truy vấn gặp lỗi kết nối Quad9 dùng DNS hệ thống, có thể không mã hóa. Trang cài đặt hiển thị trạng thái giới hạn khi truy vấn trực tuyến gặp lỗi. Khi nhận lại phản hồi hợp lệ, ứng dụng tự chuyển về trạng thái bình thường. Số lượt chặn bao gồm các truy vấn nền và lần thử lại, không phải số trang đã truy cập.
- Chỉ tính cảnh báo Quad9 khi câu trả lời khớp câu hỏi và có mã lỗi DNS mở rộng 15 hoặc 17 trong phản hồi chặn. Tên miền không tồn tại thông thường không kích hoạt cảnh báo. Có thể thử với tên miền kiểm tra `isitblocked.org` trong [tài liệu Quad9](https://docs.quad9.net/FAQs/).
- Khi chặn, trả lời NXDOMAIN và hiện thông báo nếu có quyền. Thông báo không kèm tên miền, cách nhau ít nhất 30 giây. Truy vấn DNS bảo mật riêng của trình duyệt, địa chỉ IP trực tiếp, dữ liệu đã lưu trong bộ nhớ đệm hoặc DNS qua TCP có thể không được lọc. Kiểm tra lại trạng thái sau khi khởi động lại hoặc hệ điều hành dừng dịch vụ.
- Khi bật bảo vệ, điện thoại tải danh sách [PhishDestroy](https://github.com/phishdestroy/destroylist) công khai qua HTTPS bằng WorkManager. Lịch yêu cầu mỗi 6 giờ, hệ điều hành có thể trì hoãn. Lưu chỉ mục băm tên miền tối đa 48 giờ để đối chiếu. Khi chưa có dữ liệu mới, quy tắc có sẵn vẫn hoạt động. Không tải danh sách về bằng cách gửi các trang đã truy cập.
- Quyết định bật từng chức năng được lưu cục bộ theo phiên bản, độc lập với đồng ý tra cứu, ghép đôi và chia sẻ gia đình. Chưa dùng cho phát hành công khai. Xem [kế hoạch Google Play](../PLAY-POLICY.md).
