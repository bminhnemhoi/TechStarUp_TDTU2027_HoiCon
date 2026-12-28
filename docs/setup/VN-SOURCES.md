# Tra cứu tại Việt Nam · P2-11

## Phạm vi đã kiểm tra ngày 21/12/2026

- [Cảnh báo giả mạo VNeID](https://ttbc-hcm.gov.vn/xuat-hien-website-gia-mao-he-thong-dinh-danh-dien-tu-vneid-1022713.html) nêu hai tên miền vneid.gov.vn và dichvucong.gov.vn. Đối chiếu thêm trang [phòng chống cuộc gọi rác](https://nospam.vncert.vn/). Máy chủ kiểm tra trang chủ HTTPS chính xác. Tên miền gần giống chỉ là dấu hiệu nghi ngờ. Cảnh báo từ danh sách động luôn được ưu tiên. Không suy rộng độ tin cậy cho đường dẫn, tên miền con hoặc người gửi.
- [Danh mục VietQR](https://api.vietqr.io/v2/banks) cung cấp 78 mục với 77 mã BIN khác nhau. Ứng dụng chỉ đóng gói hai trường `bin` và `shortName` trong `res/values/vietqr_banks.xml`. Nếu không có đúng một kết quả thì hiện “Chưa rõ ngân hàng”. Đây là ảnh chụp danh mục ngày kiểm tra, cần cập nhật cùng APK. Không gửi thông tin người nhận tới dịch vụ tra cứu.
- QR chuyển khoản qua số tài khoản được kiểm tra cấu trúc, CRC, mã NAPAS, loại chuyển khoản, quốc gia và tiền tệ. App hiển thị tên đơn vị theo BIN, ba số cuối, số tiền và tên nếu có. Tên chỉ là nội dung người tạo mã nhập. CRC không chứng minh chủ tài khoản hay giao dịch đáng tin. QR chuyển qua số thẻ và mã không hỗ trợ không được gửi đến máy chủ.

## Số điện thoại

Danh sách cộng đồng về cuộc gọi tự động chỉ bổ sung thông tin khi tra cứu, không tự nâng mức cảnh báo. Không có dữ liệu trùng khớp cũng không xác nhận số an toàn. Xem [cảnh báo giả mạo số hiển thị](https://congan.angiang.gov.vn/canh-bao-thu-doan-gia-mao-so-dien-thoai-hien-thi-de-lua-dao-chiem-doat-tai-san).

Nguồn đã kiểm duyệt sử dụng tệp riêng `phones.json` theo [lược đồ](../schemas/threat_seed.v1.json) và [cấu hình triển khai](VPS-DEPLOYMENT.md). Mỗi dòng có nguồn gốc, giá trị băm, độ tin cậy và hạn tối đa 30 ngày. Thay tệp bằng thao tác đổi tên nguyên tử, máy chủ kiểm tra lại mỗi 5 phút. Không đưa tệp dữ liệu vào Git. Việc bỏ dòng khỏi tệp không xóa bản ghi cũ trước hạn, cần dùng thao tác `unflag` trong `hoicon.ops.threat_list` khi đính chính.

Chưa có nguồn đã kiểm duyệt đủ phủ số Việt Nam hoặc tài khoản ngân hàng. Hai danh sách [ChongLuaDao Phishing Blocklist](https://github.com/elliotwutingfeng/ChongLuaDao-Phishing-Blocklist) và [VN Badsite Filter](https://github.com/curbengh/vn-badsite-filter) đã ngừng cập nhật nên không bật làm nguồn trực tiếp.
