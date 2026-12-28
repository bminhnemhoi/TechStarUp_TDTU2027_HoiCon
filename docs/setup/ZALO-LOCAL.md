# Kết nối hai điện thoại qua Zalo trên Mac

Máy A dùng HỏiCon. Máy B là Zalo của người thân đã đồng ý nhận tin. Dùng một gia đình thử riêng, chỉ dùng dữ liệu hư cấu. Chọn số để gọi trên A và liên kết tài khoản Zalo trên B là hai thao tác riêng.

## Tạo bot

Mở [Zalo Bot Creator](https://zalo.me/s/botcreator) hoặc tìm Zalo Bot Manager trong Zalo, chọn **Tạo bot** và đặt tên **Bot HỏiCon**. Giữ Bot Token trong tin nhắn riêng. Chỉ dán vào ô nhập ẩn trong Terminal. Không đưa vào chat, câu lệnh, ảnh hay APK. Xem [hướng dẫn của Zalo](https://docs.zaloplatforms.com/docs/BOT/create_bot).

## Chạy trên Mac

Bot dùng [getUpdates](https://docs.zaloplatforms.com/docs/BOT/apis/getUpdates), chỉ cần Mac có Internet. Dùng một tiến trình cho mỗi bot. Nếu bot đang có webhook, script sẽ dừng. Chọn bot thử riêng để giữ nguyên cấu hình cũ.

Với **môi trường mới**, chạy từ thư mục gốc dự án. Cần Docker, uv và cơ sở dữ liệu phát triển riêng. Không trỏ bot thử vào kho có gia đình thật hoặc tin đang chờ gửi.

```bash
docker compose -f infra/compose.dev.yml up -d --wait
uv run --directory backend --frozen python -m hoicon.ops.init_env
export HOICON_ENV=dev
uv run --directory backend --frozen alembic upgrade head
```

Với **môi trường đã ghép máy A**, giữ nguyên thư mục backend, khóa, cơ sở dữ liệu và bí danh gia đình của phiên đó. Dừng API mô phỏng ở cổng 18000 trước khi đổi chế độ. Không xóa dữ liệu ứng dụng. Mã tạo cho gia đình khác sẽ không nhận cảnh báo của A.

1. Trong Terminal chạy `bash scripts/zalo-local.sh "gia-dinh-thu"`. Thay bí danh bằng tên nhóm thử đã chọn. Dán token khi được hỏi rồi nhấn Enter. Chờ API khởi động. Kiểm tra bằng `curl -fsS http://127.0.0.1:18000/readyz` trong Terminal khác, cần thấy `ok`, `up` và `live`.
2. Từ B nhắn riêng cho bot `/start <mã>`, thay cả phần trong ngoặc bằng 6 số vừa hiện. Đợi bot xác nhận. Mã chỉ dùng một lần trong 15 phút. Tạo mã mới sẽ hủy mã chưa dùng cùng gia đình.
3. Nếu A chưa ghép, mở Terminal khác tại cùng dự án và cơ sở dữ liệu, chạy `HOICON_ENV=dev uv run --directory backend --frozen python -m hoicon.ops.pairing_code --family "gia-dinh-thu"` **sau** bước 2. Nhập mã thứ hai trong HỏiCon trên A. Giữ kết nối HTTPS giữa A và API. Bản APK cục bộ trỏ đến `https://localhost:18443`, cần proxy có chứng chỉ phù hợp trên Mac và `adb -s <thiết-bị-A> reverse tcp:18443 tcp:18443`.
4. Trên A mở **Cài đặt** → **Quyền riêng tư và dữ liệu** để kiểm tra người dùng đã đồng ý báo người thân. Quay lại **Cài đặt** → **Số người thân** → **Chọn số người thân**, xác nhận ba số cuối. Về trang chính, bấm **Hỏi con** để kiểm tra số hiện trong trình gọi. Có thể quay lại mà không gọi. Kiểm tra cảnh báo trên B từ một sự việc thử trong app. Kịch bản web `/sim` không gửi tin thật.
5. Trên B trả lời **2** nếu còn nghi ngờ, **3** để xem chi tiết khi được mời, **1** chỉ khi đã gọi và xác nhận an toàn. Liên kết localhost trong tin chỉ mở được trên Mac. Trên điện thoại hãy trả lời bằng số.

Nhấn Ctrl+C để dừng API. Khi chuyển lên [VPS](VPS-DEPLOYMENT.md), dừng polling trước khi đặt webhook HTTPS. Không dùng khóa, chứng chỉ hay cơ sở dữ liệu thử cho người dùng thật.
