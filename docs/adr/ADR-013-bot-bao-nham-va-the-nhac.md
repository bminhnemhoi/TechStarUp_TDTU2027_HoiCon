# ADR-013: Bớt báo nhầm (luật 0.3.0), thẻ nhắc thay toàn màn hình, đánh dấu số trên máy

- Trạng thái: **Tiến chốt 24/12/2026, chờ Minh xác nhận.** Chỉ gộp vào nhánh chính khi Minh đồng ý.
- Liên quan: ADR-001 (luật tất định), ADR-006 (băm số), ADR-007 (cảm biến), ADR-008 (dừng an toàn)

## Bối cảnh
Luật 0.2.0 bật màn dừng toàn màn hình sau **mọi** cuộc gọi lạ trong 10 phút, kể cả gọi nhỡ hoặc shipper gọi 10 giây.
Báo nhầm nhiều thì người dùng gỡ app. Mỗi cuộc gọi còn sinh hai thông báo và nhắc chuyện tiền ngay lúc đổ chuông.

## Quyết định
| Tình huống | App làm gì |
|---|---|
| Số lạ gọi | Một thông báo, bung ra không kêu, nằm lại tới khi cúp |
| Gọi nhỡ (im 10 giây sau khi đổ chuông) | Đóng cửa sổ rủi ro, không nhắc |
| Nghe dưới 30 giây và đã cúp, rồi mở ngân hàng | Thông báo nhẹ, rung một cái (`medium`) |
| Đang nghe, hoặc đã nghe từ 30 giây, rồi mở ngân hàng | Thẻ nhắc trên app ngân hàng (`high`) |
| Số bị cảnh báo hoặc bị đánh dấu "Lừa đảo"; nghe hơn 5 phút; mở app điều khiển từ xa | Toàn màn hình (`critical`) |
| Số đánh dấu "Số quen" | Lúc gọi: thông báo ghi "Số bác đã đánh dấu quen", không bung ra. Mở ngân hàng: thông báo nhẹ; riêng app điều khiển từ xa vẫn toàn màn hình |

1. **Thời gian nghe** do `TalkClock` cộng từ trạng thái cuộc gọi (không thêm quyền). Không chắc thì để `null`, và luật đọc
   theo hướng **chặt hơn** như bản 0.2.0. App bị hệ thống tắt giữa cuộc gọi cũng rơi vào nhánh này.
2. **Thẻ nhắc là activity riêng có nền trong suốt**, không phải cửa sổ nổi vẽ đè. Vẫn giữ 3 giây mới tiếp tục, vẫn chặn
   cửa sổ nổi của app khác và chạm xuyên lớp như ADR-008.
3. **Đánh dấu số** chỉ làm được trong lịch sử, sau khi cúp máy, để kẻ gian không dụ bấm "Số quen". Máy lưu `h1` trong kho
   mã hóa, không gửi đi, xóa cùng dữ liệu app. "Lừa đảo" có hiệu lực ngay; "Số quen" từ cuộc gọi sau. Danh sách cảnh báo
   luôn thắng "Số quen".
4. **"Nhắn người thân"** mở app nhắn tin với chữ soạn sẵn; người dùng tự bấm gửi. Không xin quyền SMS.

## Đánh đổi
- Kẻ gian gọi dưới 30 giây rồi cúp chỉ gặp thông báo nhẹ. Gọi lại thì thời gian nghe được cộng dồn.
- Người gọi giả số đã đánh dấu quen chỉ gặp thông báo nhẹ, trừ khi bắt mở app điều khiển từ xa.
- Cuộc gọi Zalo, Messenger vẫn không tự nhận ra; người dùng bấm ô "Đang bị giục" ở thanh kéo xuống.

## Kiểm chứng
`FalseAlarmRulesTest`, `TalkClockTest`, `CallerMarksTest`, `PauseCardTest`; 8/8 tình huống trên MuMu (Android 15, cuộc gọi
**giả lập**). Cuộc gọi thật chưa đo: chờ máy Android thật.
