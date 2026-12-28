# Tuân thủ chính sách Google Play

> Cập nhật mỗi khi đổi `AndroidManifest.xml`. Hook `guard-privacy` chặn quyền bị cấm. Cơ chế chốt: **ADR-007**.

| Quyền / API | Mục đích | Khai báo Play | Trạng thái |
|---|---|---|---|
| `ACCESS_NETWORK_STATE` | Phát hiện VPN đang hoạt động và DNS riêng trước khi bật bộ lọc | Quyền thường | P2-11 |
| `BIND_VPN_SERVICE` trên service, `specialUse` | Chỉ hệ thống có quyền kết nối tới VPN. Tuyến DNS ảo duy nhất. Người dùng chọn bật, có thông báo và cách tắt | Kiểm tra [chính sách VPN](https://support.google.com/googleplay/android-developer/answer/12564964) và khai báo loại dịch vụ, mục đích, đồng ý trước khi phát hành | Chỉ thử APK cục bộ |
| `ROLE_BROWSER`, `VIEW`, `SEND` | Người dùng tự chọn HỏiCon xử lý link và chuyển tiếp cho trình duyệt có sẵn. Đích là trình duyệt đã chọn, không chuyển tiếp Intent gốc | Chưa đánh giá đủ [yêu cầu vai trò trình duyệt](https://source.android.com/docs/core/permissions/android-roles) trên mọi OEM | Chỉ thử APK cục bộ |
| Vai trò `CALL_SCREENING` | biết cuộc gọi từ **số lạ** (hệ thống chỉ gọi `onScreenCall` cho số không có trong danh bạ), gắn nhãn số bị gắn cờ | — (vai trò người dùng cấp) | **đang dùng** (P1-S1) |
| ~~`READ_PHONE_STATE`~~ | ~~trạng thái cuộc gọi~~ | — | **không dùng** — `AudioManager.mode` đủ (ADR-007) |
| `PACKAGE_USAGE_STATS` (quyền đặc biệt) | biết app tài chính lên tiền cảnh **chỉ trong cửa sổ rủi ro ≤ 10 phút** | giải trình trong Data safety + mô tả trong app | **đang dùng** |
| `SYSTEM_ALERT_WINDOW` | **chỉ** để được mở SafePause từ nền (miễn trừ BAL), gồm việc tự quay lại app sau khi người dùng vừa bật quyền trong Cài đặt — **không vẽ overlay**, không đè app ngân hàng | — | **đang dùng** |
| `FOREGROUND_SERVICE` + `FOREGROUND_SERVICE_SPECIAL_USE` | cửa sổ rủi ro ≤ 10 phút sau cuộc gọi số lạ; property `PROPERTY_SPECIAL_USE_FGS_SUBTYPE` mô tả mục đích | **khai báo FGS specialUse + video minh họa** trong Play Console | **đang dùng** |
| Miễn tối ưu pin (người dùng tự đặt "Không giới hạn") | Android 15+ không cho mở FGS từ nền nếu thiếu (đã đo trên API 36) | **không** dùng quyền `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` — mở màn danh sách cài đặt pin (`ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS`) | **đang dùng** (onboarding E3) |
| `POST_NOTIFICATIONS` | thông báo "HỏiCon đang bảo vệ" + thông báo dự phòng khi SafePause không hiện | — | **đang dùng** |
| `HIDE_OVERLAY_WINDOWS` (quyền thường) | ẩn lớp phủ của app khác khi SafePause hiện — chống app độc che màn/lừa bấm "tiếp tục" (tapjacking) | — | **đang dùng** (review bảo mật 09/10) |
| `INTERNET` | đồng bộ sự kiện / cảnh báo người giám hộ (ngoài đường găng) | Data safety | từ P2-03 (bản spike không có) |
| `<queries>` các gói tài chính | thay cho `QUERY_ALL_PACKAGES`; khớp **đúng tên gói** `data/bank_apps.vn.json` | — | **đang dùng**: 50 gói, danh sách `2026.10.14-v1`, sinh bằng `scripts/gen-bank-apps.py` (P1-S2, ADR-008) |
| `USE_FULL_SCREEN_INTENT` | **không khai báo ở bản phát hành** — Play chỉ cấp cho app gọi điện/báo thức (Android 14+), và khi máy mở khóa FSI chỉ là heads-up; chỉ có ở manifest debug để thử (ADR-008); CI chặn nếu lọt vào release | — | chỉ debug |

**Đã kiểm (P1-S1, `aapt2 dump badging` APK debug 09/10):** chỉ có 6 quyền trên + quyền nội bộ androidx
`vn.hoicon.sentinel.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` (mức signature, không phải quyền người dùng cấp).
`allowBackup="false"` + `dataExtractionRules` loại trừ toàn bộ dữ liệu (Android 12+ vẫn chuyển dữ liệu máy-sang-máy nếu
chỉ đặt `allowBackup`).

**Cấm** (không bao giờ khai báo): SMS, nhật ký cuộc gọi, danh bạ, `QUERY_ALL_PACKAGES`, `REQUEST_INSTALL_PACKAGES`,
Accessibility, Notification Listener, ghi âm cuộc gọi, `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`.

Cần chuẩn bị (P1-08): Data safety form, chính sách quyền riêng tư công khai (`/privacy`), video minh họa FGS specialUse
(quay trên máy ảo: cuộc gọi lạ → mở app ngân hàng mẫu → màn dừng an toàn), tài khoản thử cho reviewer, closed testing qua
Google Group (ADR-005).

## Data safety: heartbeat (spec 029)

Mỗi 15 phút app gửi `POST /v1/heartbeat` (`heartbeat.v1.json`). Khai báo trong Data safety form cho đúng các trường này, không hơn:

| Trường gửi | Loại dữ liệu theo Play | Mục đích | Ghi chú |
|---|---|---|---|
| `app_version`, `rules_version`, `threat_list_version` | Thông tin ứng dụng và hiệu suất → *Chẩn đoán* | Chức năng ứng dụng; phân tích (đo độ phủ bảo vệ) | không định danh người dùng |
| `permission_state` (cờ đúng/sai của 5 quyền sàng lọc) | Thông tin ứng dụng và hiệu suất → *Chẩn đoán* | Chức năng ứng dụng (biết bảo vệ có đang chạy không) | không có nội dung màn hình, danh bạ hay cuộc gọi |
| mốc giờ khung 15 phút (máy chủ ghi) | *Hoạt động ứng dụng* | Phân tích độ phủ | gắn với id thiết bị ngẫu nhiên, giữ 90 ngày |

Mã hóa khi truyền (HTTPS). Người dùng yêu cầu xóa được qua `ops data request-delete` (034). Không chia sẻ với bên thứ ba.
Heartbeat chỉ được nhận khi người dùng còn đồng ý `core_protection` (403 `consent_withdrawn` nếu đã rút).
