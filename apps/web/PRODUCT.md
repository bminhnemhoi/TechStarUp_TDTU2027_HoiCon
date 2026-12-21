# Product

<!-- impeccable:product-schema 1 -->

> Rút từ `specs/060-safepause-app/spec.md`, `docs/competition/truong/BRIEF-V2.md` và `FACTS.md` (21/12/2026), không qua phỏng vấn. Khi lệch nhau, đặc tả 060 thắng.

## Platform

web

## Users

- **Người đang bị giục chuyển tiền**: đang nhìn tin nhắn hoặc sắp mở app ngân hàng, tay run, đọc lướt, thường dùng điện thoại. Việc cần làm: biết có nên dừng không và làm gì tiếp, trong vài giây.
- **Người nhà của họ**: nhận link, xem giúp, trả lời. Không cần tài khoản.
- **Người lớn tuổi**: cùng việc trên, cần chữ lớn, ít nút, câu ngắn.
- **Trường học, ngân hàng, nơi làm việc**: người phụ trách muốn chạy thử cho nhiều người.
- **Quản trị viên SafePause**: duyệt phiếu báo, trả lời tổ chức, xem nguồn dữ liệu.

## Product Purpose

Chen một câu hỏi vào giữa lúc bị giục và lúc chuyển tiền. Dán tin, link, ảnh, số tài khoản: SafePause nói mức nguy hiểm, vì sao, nên làm gì. Thành công là người dùng dừng lại và hỏi một người thật.

## Positioning

Đối chiếu dữ liệu thật và nêu nguồn; che số trên máy trước khi gửi; một chạm hỏi người thân; chỉ dẫn từng bước khi đã lỡ chuyển. Luật tất định là mức sàn, AI chỉ được nâng mức.

## Operating Context

- Kiểm tin, nhờ người thân và `/dung` đều không cần tài khoản. `/dung` chạy khi mất mạng.
- iPhone: phím tắt "Khoảng dừng" hỏi một câu khi mở app ngân hàng; "Hỏi SafePause" gõ lưng máy khi đang xem tin. Đó là lời nhắc, không phải chặn.
- Chưa có pháp nhân: gói Gia đình chỉ nhận giữ chỗ, không thu tiền.

## Capabilities and Constraints

- Không bao giờ nói "an toàn". `unknown` là "Chưa đủ để kết luận", không màu xanh, không dấu tích. Chỉ "Khớp địa chỉ chính thức" khi trùng sổ đăng ký.
- Số tên miền là độ phủ của kho dữ liệu, không phải độ chính xác. API lỗi hoặc trả 0 thì không hiện số.
- iPhone không cho ứng dụng biết bạn đang nghe ai. Không hứa "có mặt đúng lúc" cho iPhone.
- Đồng ý cho AI đọc là lựa chọn riêng, không tích sẵn.
- Chưa quyết định: email liên hệ, đặt lại mật khẩu, nơi đặt máy chủ, link iCloud của hai phím tắt.

## Brand Commitments

Tên SafePause. Khiên tách đôi cũng là dấu tạm dừng (`public/brand/`). Giọng: người Việt nói chuyện, ngắn, cụ thể, không hù dọa, không khẩu hiệu.

## Evidence on Hand

- Số thật: `GET /v2/stats/public`.
- Vụ việc: chỉ những bài trong `assets/news/news.json` của hồ sơ dự thi, dẫn bằng chữ và link, không chép ảnh báo.
- **Chưa có**: khách hàng, đối tác, số đo hiệu quả trên người dùng thật, lời chứng thực. Không được bịa.

## Product Principles

1. Câu trả lời trước, lý do sau, rồi một việc để làm.
2. Nói thật phần chưa làm được ngay tại chỗ người dùng cần biết.
3. Phần giữ an toàn luôn miễn phí và không cần đăng nhập.
4. Không chặn vĩnh viễn: người dùng luôn là người quyết định.

## Accessibility & Inclusion

`/dung`, `/x/[token]`, màn kết quả ở `/app` và chế độ chữ lớn: chữ từ 20px, nút chính từ 24px đậm, vùng chạm từ 64px, tối đa 2 việc chính mỗi màn, tương phản từ 7:1. Nơi khác: WCAG 2.2 AA. Mọi chuyển động tắt được bằng `prefers-reduced-motion`.
