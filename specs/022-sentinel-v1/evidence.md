# Bằng chứng nghiệm thu: Spec 022 — Lính gác v1 (Sentinel v1)

## 21/12/2026 · P2-05 và P2-06

Đo trên Mac bằng `scripts/emu-scenario.py --scenario fake_police`, máy ảo tắt âm thanh, APK debug và ngân hàng giả. Tính từ mốc ngân hàng vào foreground đến lúc khung E7 được gửi đi. Có kiểm tra cây giao diện.

| Máy ảo | Kết quả sau khi kiểm quyền | Thời gian từng lượt (ms) |
|---|---|---|
| API 36 | 4/4 | 2701, 1415, 1698, 1997 |
| API 34 | 3/3 | 1815, 1809, 2471 |

Trước đó khi API 34 thiếu quyền xem ứng dụng đang mở, lượt đầu không hiện E7. Lượt thứ hai cấp lại quyền giữa chừng mất 7605 ms, lượt thứ ba mất 1705 ms. Không dùng loạt này để kết luận đạt. Ba lượt đo lại bắt đầu sau khi kiểm tra `GET_USAGE_STATS` và `SYSTEM_ALERT_WINDOW`. Hai trong ba lượt API 34 không thu được mốc phát giọng đầu tiên. Các số liệu đo thời gian hiển thị trên máy ảo, chưa thể kết luận p95 trên máy thật hay chất lượng âm thanh.

### P2-05 · Đo thời gian và bảo vệ khi lần vẽ đầu bị chậm

- Hai lượt API 36 có độ trễ 29.335 và 20.244 ms gồm lần lượt 895 và 213 ms phát hiện, 28.440 và 20.031 ms từ lúc phát hiện đến khung hình đầu. Cả hai đều có mốc dự phòng. Dữ kiện cũ chưa tách được thời gian Android cấp cửa sổ, dựng UI và hiển thị.
- Bản mới đo thêm `pause_create`, `pause_resumed`, `pause_predraw`. Mốc `pause_shown` vẫn chỉ ghi khi gửi khung hình đầu. Mốc `pause_fallback` ghi lúc xử lý yêu cầu thông báo dự phòng, không thay cho bằng chứng nhìn thấy màn hình.
- Tách tác vụ gửi thông báo dự phòng khỏi luồng dựng UI. Nếu thiếu quyền hiển thị trên ứng dụng khác thì yêu cầu ngay. Nếu đã có quyền, thời gian chờ tối đa 1.500 ms và được rút ngắn theo độ trễ phát hiện để dành 1 giây cho Android. Xóa thông báo khi E7 đã lên hình. Yêu cầu phát lời nhắc chính sau lượt vẽ đầu. Chưa thể suy ra p95 trên máy thật từ các ngưỡng cấu hình này.
- `python3 -m unittest discover -s scripts/tests -p 'test_emu_scenario*.py'` đạt 13/13. Kịch bản chỉ chọn đúng máy ảo đang kết nối, không lặp cuộc gọi dò sóng khi modem chậm và không dùng riêng nhãn “Hỏi con” để xác nhận E7.

### P2-06 · Trang chính và thiết lập

- Máy thật Android 16, APK `HoiCon-0.3.0-Motion.apk`. Lần đo sau cài đè với `ACTION_MAIN` và `CATEGORY_LAUNCHER` cho `LaunchState: COLD`, `TotalTime: 646` ms. Video im lặng cho thấy khiên thu nhỏ, nền xanh mờ dần và các nút lần lượt hiện ra. Dấu tích đã hiện từ các khung hình đầu. Đã kiểm tra nút bánh răng Cài đặt, bốn mục bên trong và đường quay về E6.

- E6 dùng màn hình khởi động của Android, không đặt thời gian chờ logo. Khi mở từ biểu tượng ứng dụng, phần đầu trang, trạng thái bảo vệ và hai nút hiện lần lượt trong 370 ms ở tốc độ mặc định. Bỏ qua hiệu ứng E6 khi hệ thống tắt hoạt ảnh, cửa sổ rủi ro đang mở, thiếu quyền, cần ghép đôi lại hoặc đã bấm Hỏi con. `LaunchMotionTest` kiểm tra thứ tự, tổng thời gian và tiến độ của từng phần.

- Máy thật Android 16, bản 0.3.0. Cài đè, kiểm chữ ký và SHA-256, giữ ghép đôi, vai trò sàng lọc và quyền thông báo. Đã xem màn hình chọn số, kiểm tra quay lại. Chưa chọn liên hệ cá nhân, gọi hoặc nhận cuộc gọi thật.
- Máy ảo API 36, bản debug. Đã thấy đúng hai thông báo tương ứng với số lạ và số cảnh báo hư cấu. Dịch vụ điện thoại của máy ảo có nhiều lần quá hạn khi khởi động. Khi mở ngân hàng thử, hai lần đo phát hiện rủi ro mất 895 và 213 ms, khung hình cảnh báo đầu tiên mất 29.335 và 20.244 ms tính từ lúc mở ngân hàng. Cả hai lần đều **trượt ngưỡng 3 giây**. Có mốc `pause_shown` và Activity hiện ở trên cùng, công cụ đọc cây giao diện chưa xác nhận được E7. Không dùng các số liệu này làm kết quả máy thật.
- Kịch bản chuyển sang mở trực tiếp Activity của ngân hàng giả vì Monkey trả 251 trên máy ảo không có phím vật lý. Đã bổ sung chọn đúng serial cho lệnh đọc giao diện sau hai lượt đo. 8 kiểm thử kịch bản đạt. Đã dừng máy ảo theo yêu cầu chuyển sang máy thật, chưa đo API 34 hoặc chạy lại với tùy chọn serial.

E6 dùng bộ chọn số của Android và chỉ lưu số đã xác nhận trong kho mã hóa của thiết bị. Người dùng có thể đổi hoặc bỏ số. Hỏi con mở `ACTION_DIAL` và chờ người dùng xác nhận. Kiểm thử `TokenStorageTest` bao phủ đổi ghép, xóa, số không hợp lệ và quy tắc chỉ tin cậy cuộc gọi đi không bị gắn cờ. Khi hệ thống chuyển cuộc gọi đến cho ứng dụng, hiện nhãn số lạ hoặc có thể thuộc danh sách cảnh báo. Không hạ rủi ro dựa trên số hiển thị.

**Spec**: `specs/022-sentinel-v1/spec.md` · **Mã ROADMAP**: P2-05 + P2-06 · **Làn A (Android)** · **Nhánh**: `feat/022-sentinel-v1` · **Ngày**: 16/10/2026

---

## P2-05 · FR-007 · Giọng đọc thử nghiệm ngày 20/12/2026

Đã kiểm tra đủ 126 đoạn tiếng Việt của Sarah (elevenlabs.io) theo lời hướng dẫn, cảnh báo,
tra cứu, câu hỏi và bài luyện tập. FFmpeg giải mã được toàn bộ tệp. Ba số đếm dài 0,65–0,68 giây.
Đã thay 28 đoạn và loại 27 đoạn cũ khỏi bộ âm thanh. Lời đọc đi thẳng vào nội dung.
Màn hình và thông báo vẫn có nhãn AI. Câu hỏi từ API được bỏ lời giới thiệu khi đọc và khi hiển thị.
`RecordedSpeechTest` kiểm tra thứ tự, câu lặp và chuyển cả thông báo sang TTS khi thiếu tệp.
`test_narration.py` đối chiếu lời đọc với bộ tệp trong dự án. 388 kiểm thử Android và 34 kiểm thử Python liên quan đều đạt.
Đã so khớp 126 tệp trong APK với bản thu và kiểm tra trên điện thoại thật. Khi tra cứu tdtu.edu.vn,
nhật ký Android ghi nhận hai đoạn phát tự động và hai đoạn khi bấm “Nghe lại”. Tra cứu example.com
hiện “Chưa đủ dữ liệu” và phát hai đoạn. Kiểm tra này không đánh giá chất lượng loa.
Bản release không chứa các đoạn thu thử.
Xem [hướng dẫn tạo lại âm thanh](../../apps/android/README.md).

## Tiêu chí thành công (SC) ↔ số đo

| SC | Ngưỡng | Đo được | Đạt? | Bằng chứng |
|---|---|---|---|---|
| SC-001 | SafePause p95 $\le 3$ s offline; 100% hiển thị khi tắt backend | SafePause hiển thị 6/6 lần khi backend tắt, p95 $\approx 1,87$ s (máy ảo hc-api36). Khi có backend: 418–1037 ms | ✓ | `~/hoicon-evidence/022-sentinel-v1/evidence-lane-a.md` |
| SC-002 | Outbox lưu trong Room + Tink; tự động gửi lại khi có mạng, 0 mất sự kiện | 11/11 sự kiện lên máy chủ giả; khi máy chủ sập (503) sự kiện nằm PENDING trong Room `sentinel.db`, máy chủ lên lại gửi đủ 100% (0 mất); payload lưu mã hóa Tink | ✓ | `OutboxSenderTest.kt`, `OutboxRepositoryTest.kt` (21 tests) |
| SC-003 | Màn E6 và E7 đạt WCAG AAA $\ge 7:1$, font Be Vietnam Pro, 0 hex lạ, nút $\ge 64$dp | 100% màu dùng từ `Tokens.kt`, font Be Vietnam Pro, thanh nút ghim tối đa 55% màn hình và tự cuộn, nút "Hỏi con" và "Hủy" $\ge 64$dp | ✓ | 6 ảnh chụp `~/hoicon-evidence/022-sentinel-v1/shots/` |
| SC-004 | Tích hợp I1 (Luật R5 app điều khiển từ xa) và I2 (nhắc mật khẩu gia đình tại E7) | Luật R5 phát hiện AnyDesk/TeamViewer kích hoạt SafePause mức critical; E7 hiển thị thẻ nhắc "Hỏi người gọi mật khẩu gia đình", app không lưu mật khẩu | ✓ | `RemoteControlRuleTest.kt` (11 tests), `SafePauseScreen.kt` |
| SC-005 | 0 số điện thoại thô trong Room DB hay logcat | `PiiMasker` che 100% số điện thoại (chỉ giữ 3 số cuối), `risk_window_state` không có cột người gọi, logcat qua `HcLog` không rò rỉ PII | ✓ | `PiiMaskerTest.kt` (7 tests) |
| SC-006 | Cổng chất lượng: Gradle test, lint 0 lỗi, manifest sạch | `:rules:test` 73 test, `:app:testDebugUnitTest` 98 test pass 100%; Lint 0 lỗi; release manifest 0 quyền cấm | ✓ | `gradlew :rules:test :app:testDebugUnitTest :app:lintDebug` BUILD SUCCESSFUL |

---

## FR ↔ kiểm chứng

| FR | Nội dung | Kết quả |
|---|---|---|
| FR-001 | Room DB `sentinel.db` + Tink AEAD (`OutboxEventEntity`, `RiskWindowState`, `ThreatHashEntity`) | ✓ `SentinelDatabase.kt`, `TinkCryptoHelperTest.kt` |
| FR-002 | `OutboxRepository` và `OutboxWorker` (WorkManager) gửi lại an toàn khi có mạng | ✓ `OutboxWorker.kt`, `OutboxRepository.kt` |
| FR-003 | `RiskWindowManager`: cửa sổ rủi ro 600s sau cuộc gọi lạ | ✓ `RiskWindowManagerTest.kt` (13 tests) |
| FR-004 | Luật R1 (app ngân hàng) & Luật R5 (app điều khiển từ xa - I1) | ✓ `RiskEngine.kt`, `RemoteControlCatalog.kt`, `RemoteControlRuleTest.kt` |
| FR-005 | Màn E6 `ProtectionStatusScreen.kt` Compose: Đang bảo vệ, nút "Hỏi con" | ✓ `e6-protecting.png`, `e6-window-open.png` |
| FR-006 | Màn E7 `SafePauseScreen.kt` Compose: đếm ngược, nhắc mật khẩu gia đình (I2), Hủy giao dịch | ✓ `e7-safepause.png`, `e7-r5-remote.png` |
| FR-007 | TTS tiếng Việt offline phát cảnh báo giọng nói, nút "Nghe lại" $\ge 64$dp | ✓ `SafePauseActivity.kt`, `SafePauseScreen.kt` |
| FR-008 | `HeartbeatWorker`: định kỳ gửi trạng thái quyền và phiên bản | ✓ `HeartbeatWorker.kt` |
| FR-009 | `PiiMasker`: che số điện thoại (3 số cuối), băm h1 theo ADR-006 | ✓ `PiiMasker.kt`, `PiiMaskerTest.kt` |
| FR-010 | Cập nhật tài liệu kỹ thuật | ✓ `docs/ARCHITECTURE.md`, `docs/DESIGN-SYSTEM.md`, `docs/ROADMAP.md` |

---

## Review độc lập đã hoàn tất

1. **UX Người cao tuổi (`ux-elder-reviewer`)**:
   - 4 High, 8 Medium, 6 Low: Đã sửa toàn bộ các mục chính (nhãn nút hủy có chú thích "Về màn hình chính", thanh nút ghim tối đa 55% màn hình và tự cuộn ở 200% font, câu R5 viết dễ hiểu, thẻ mật khẩu gia đình, bỏ số giây cứng nhắc).
2. **Bảo mật & Quyền riêng tư (`security-privacy-reviewer`)**:
   - 0 Critical, 2 High: High 1 (token hết hạn $\rightarrow$ E6 hiện "Kết nối lại") đã sửa; High 2 (câu chữ E3 cần cập nhật trước khi thí điểm) chuyển giao cho Tiến/Minh duyệt; các Medium (bỏ h1 khỏi `risk_window_state`, trần cửa sổ 2 giờ, Tink fallback khi thiếu Keystore) đã sửa xong.
