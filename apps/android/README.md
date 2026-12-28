# SafePause — Android ("Lính gác")

Xem [Bảo vệ đường link](../../docs/setup/LINK-GUARD.md) để bật kiểm tra trước khi mở trình duyệt, xem link chưa xác định ở chế độ chỉ đọc và lọc DNS cục bộ. Hai lớp này độc lập và cần người dùng chủ động bật.

Spike P1-S1/P1-S2: chuỗi cảm biến tối thiểu để đo (cuộc gọi số lạ → cửa sổ rủi ro → app ngân hàng → SafePause), kết quả ở
`docs/spikes/P1-S1-cam-bien.md`, `docs/spikes/P1-S2-dung-an-toan.md` (ADR-007, ADR-008). Kiến trúc: `docs/ARCHITECTURE.md` §3; máy ảo: `docs/EMULATOR.md`; quyền & Play:
`docs/PLAY-POLICY.md`.

## Module

| Module | Loại | Nội dung |
|---|---|---|
| `:rules` | Kotlin/JVM thuần (không phụ thuộc Android) | `vn.hoicon.rules` — `RiskLevel`, `RiskEngine` (R0, R1 + biến thể critical, cửa sổ 10 phút, không dưới `floor`), `PhoneHasher` (E.164 VN + `h1` + `last3`), `BankAppCatalog` (**sinh** từ `data/bank_apps.vn.json` bằng `python scripts/gen-bank-apps.py`, kèm `<queries>` của `:app`); test hợp đồng với `risk_event.v1.json` và test chống lệch danh mục |
| `:app` | Ứng dụng `vn.hoicon.sentinel` "HỏiCon" | `sensing/`: `HcCallScreeningService` (chỉ quan sát), `RiskWindowService` (FGS `specialUse`, quét UsageStats 1 s), `CallStateMonitor` (H2), mốc `HC_TIMING`; `pause/`: `SafePauseActivity` (giữ 3 s để tiếp tục, TTS vi-VN); `MainActivity` = màn quyền cho nhà phát triển |
| `:demobank` | Ứng dụng `vn.hoicon.demobank` "Ngân hàng Mẫu" | App ngân hàng **giả** (app thật tự dừng trên máy ảo/ADB — TT 77/2025): đăng nhập → chuyển tiền (điền sẵn kịch bản hư cấu) → kiểm tra lại → Smart OTP mô phỏng → kết quả; không mạng, không quyền. Extra: `--es screen transfer` (mở thẳng form), `--ez secure true` (`FLAG_SECURE` như app thật — tắt khi quay video) |
| `:latency` | Test instrumentation tự chạy (`com.android.test`) | Đo `app_foreground → pause_shown` trên máy thật (Firebase Test Lab, `scripts/ftl-latency.sh`) hoặc máy ảo (`:latency:connectedDebugAndroidTest`); cuộc gọi mô phỏng bằng `debug/ScenarioReceiver` (chỉ bản debug, chỉ shell gửi được) |

Phiên bản: Gradle 9.8.1 (wrapper) · AGP 9.4.1 (Kotlin tích hợp sẵn) · Kotlin 2.4.20 · Compose BOM 2026.06.01 ·
minSdk 29 · compile/targetSdk 36 — xem `gradle/libs.versions.toml`.

## Giọng đọc tiếng Việt cho bản thử nghiệm · elevenlabs.io

P2-05 dùng giọng Sarah của ElevenLabs (Eleven v4, tiếng Việt) cho các lời hướng dẫn cố định.
Ứng dụng hiển thị nhãn AI và đọc thẳng cảnh báo, kết quả hoặc câu hỏi. Với câu hỏi từ máy chủ,
ứng dụng bỏ câu tự giới thiệu trước khi hiển thị, phát bản thu hoặc dùng giọng của máy.
Lời nhắc diễn tập và tên nút “Hỏi con” được giữ nguyên.
Các bản `demo` và `debug` phát MP3 ngoại tuyến từ `app/src/demo/assets/narration`. Tên tệp
là SHA-256 của lời đọc mã hóa UTF-8. Khi thiếu câu hoặc không phát được tệp, ứng dụng
dùng giọng tiếng Việt ngoại tuyến của máy cho cả thông báo. Bản `release` chỉ dùng giọng của máy.

Từ gốc repo, chạy `uv run --directory backend --frozen python -m hoicon.ops.narration` để đếm
các câu còn thiếu mà không gọi API. Sau khi duyệt lời đọc tĩnh, cài FFmpeg và cấp biến môi trường
`ELEVENLABS_API_KEY` cho tiến trình tạo âm thanh. Chạy lệnh trên với
`--generate --single --cache "$HOME/Library/Caches/hoicon-narration"` để tạo từng câu còn thiếu.
Lệnh này dùng tín dụng. Kiểm tra phát âm và ngắt câu trước khi đóng gói, xóa tệp của câu đã bỏ.
Không dùng lời thoại, dữ liệu tra cứu hoặc thông tin cá nhân của gia đình làm đầu vào.

MP3 được giữ trên máy. CI đối chiếu lời thoại với danh sách tệp đã duyệt. Khi có thư mục
`narration`, pytest kiểm tra thêm từng bản thu. Sau khi duyệt lại toàn bộ bản thu, cập nhật danh sách từ gốc repo bằng
`rg --files --no-ignore apps/android/app/src/demo/assets/narration -g '*.mp3' | sed 's|.*/||' | LC_ALL=C sort > backend/tests/unit/narration-clips.txt`.

Âm thanh tạo bằng gói Free chỉ dành cho mục đích phi thương mại. Khi chia sẻ, ghi
`elevenlabs.io` trong tiêu đề. Muốn phát hành thương mại cần tạo lại âm thanh với giấy phép phù hợp
và bộ nhớ đệm mới. Xem [điều kiện của ElevenLabs](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform).

## Lệnh (Windows: Git Bash · Linux: bash — từ gốc repo)

```bash
# Windows: export GRADLE_USER_HOME=D:/.gradle ANDROID_HOME=D:/Android/Sdk  (JDK 21 khai báo trong D:/.gradle/gradle.properties)
# Linux:   export ANDROID_HOME=~/Android/Sdk JAVA_HOME=~/Android/jdk-21    (docs/EMULATOR.md §1.2)
. scripts/android-env.sh                                                       # đặt $ADB/$EMU/$ACLI theo hệ điều hành

apps/android/gradlew -p apps/android :rules:test                               # unit test luật (không cần máy ảo)
apps/android/gradlew -p apps/android :app:assembleDebug :demobank:assembleDebug  # build APK debug

bash scripts/emu-start.sh hc-api36 --headless                                  # 1 máy ảo mỗi lúc (RAM)
apps/android/gradlew -p apps/android --stop                                    # nhả RAM trước khi cài
$ADB install -r apps/android/app/build/outputs/apk/debug/app-debug.apk
$ADB install -r apps/android/demobank/build/outputs/apk/debug/demobank-debug.apk
$ADB shell cmd role add-role-holder android.app.role.CALL_SCREENING vn.hoicon.sentinel
$ADB shell appops set vn.hoicon.sentinel GET_USAGE_STATS allow
$ADB shell appops set vn.hoicon.sentinel SYSTEM_ALERT_WINDOW allow
$ADB shell pm grant vn.hoicon.sentinel android.permission.POST_NOTIFICATIONS
python scripts/emu-scenario.py --scenario fake_police --runs 10                # đo độ trễ (mốc HC_TIMING)
apps/android/gradlew -p apps/android :latency:connectedDebugAndroidTest         # cùng phép đo, không cần modem giả lập
# Mô phỏng "số lạ vừa gọi" (bản debug, máy không SIM): rồi mở demobank trong 10 phút ⇒ SafePause
$ADB shell am broadcast -f 0x20 -n vn.hoicon.sentinel/.debug.ScenarioReceiver -a vn.hoicon.debug.CALL
$ADB shell am start -n vn.hoicon.demobank/.MainActivity --es screen transfer
$ADB emu kill
```

Mốc đo: logcat tag `HC_TIMING`, dạng `HC_TIMING: <mốc> <epoch ms>` — `call_screened`, `window_opened`
(`window_opened_bg`/`fgs_denied` nếu không mở được FGS), `app_foreground` (= timestamp UsageEvent), `risk_detected`,
`pause_resumed`, `pause_shown` (frame đầu), `tts_started`, `pause_fallback`, `audio_mode_<n>`, `tel_state_<n>`,
`call_simulated` (ScenarioReceiver), `app_in_front_on_connect` (GAP: app tài chính mở sẵn trước cuộc gọi), `pause_obscured` (chạm bị app khác che, đã bỏ),
`pause_continued` (+ `HC_SPIKE: continue_via=hold|a11y`). Chỉ ghi ở bản **debug** (`BuildConfig.DEBUG`), kể cả h1 demo và
công tắc A/B `files/spike_compose_pause`. GAP: `python scripts/emu-scenario.py --scenario bank_first --runs 5`.

`local.properties` (`sdk.dir=D\:/Android/Sdk`) chỉ ở máy cục bộ, không commit. RAM ít: `gradle.properties` giữ heap 1,5 GB,
biên dịch Kotlin trong daemon Gradle và tắt daemon sau 15 phút rảnh; nếu vẫn thiếu bộ nhớ thêm
`--no-daemon --max-workers=2`, hoặc `gradlew --stop` trước khi bật máy ảo.
