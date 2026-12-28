# R11. Android trong cuộc gọi: hiện có gì, thêm được gì, demo và phân phối ra sao

> Ngày 21/12/2026. Đọc mã ở nhánh `feat/safepause-product` (commit `e763fe6`), không chạy build, test hay máy ảo.
> Mức tin: **Cao** = đã đọc tài liệu chính thức hoặc mã nguồn; **TB** = nguồn kỹ thuật, báo chí, hoặc chỉ đọc qua kết quả tìm kiếm; **Thấp** = suy luận, phải thử trên máy.
> Gốc mã: `apps/android/app/src/main/java/vn/hoicon/sentinel/`.

## 0. Kết luận

1. **Từ lúc chuông reo đến lúc mở app ngân hàng, người dùng gần như không thấy gì.** Chỉ có một dòng thông báo im lặng. Đây là khoảng trống lớn nhất của sản phẩm.
2. **Lấp được mà không cần nghe cuộc gọi**: một thẻ nhỏ hỏi một câu bằng nút chạm. Bác chạm "Chuyển tiền, đọc mã" là màn dừng mở ngay, không chờ app ngân hàng.
3. **Không dựa vào giọng nói khi còn trong cuộc gọi.** Theo mã AOSP, tiếng đọc bị chuyển vào loa thoại. Dùng chữ lớn và rung.
4. **Đội đã có điện thoại Android 16 thật và bản demo chạy trên đó** (PR #17, 20/12). Bản sửa lỗi sập khi quét QR nằm ở PR này và **chưa có** trong nhánh sản phẩm.
5. **Rủi ro lớn nhất khi lên Google Play là chính sách cấm app theo dõi người lớn**, không phải quyền vẽ lớp phủ.

## 1. Dòng thời gian thật theo mã

| Mốc | Hệ thống biết gì | Người dùng thấy gì | Gọi máy chủ |
|---|---|---|---|
| **Chuông reo** | Số ngoài danh bạ, băm ngay, giữ 3 số cuối (`sensing/HcCallScreeningService.kt:24-30`). Luôn cho cuộc gọi qua (`:27`). Có so danh sách cảnh báo trên máy (`:45`) | Một dòng im lặng "HỏiCon đang để ý giúp bác" (`sensing/Notifications.kt:42-51, 67-92`). **Số bị gắn cờ cũng không hiện khác** | `risk_window_opened`, thêm `flagged_number_call` nếu trúng; gửi sau khoảng 3 giây, chỉ khi đã ghép đôi và đồng ý |
| **Nhấc máy** | Chế độ âm thanh đổi (`sensing/CallStateMonitor.kt:54-64`), quét mỗi giây (`sensing/RiskWindowService.kt:53-58`) | **Không thấy gì.** Riêng khi app ngân hàng đã mở sẵn thì dừng ngay (`:147-153`) | Không |
| **Đang nói** | Thời lượng. Quá 5 phút chỉ để nâng mức khi mở app ngân hàng (`rules/…/RiskEngine.kt:77, 157`) | **Không thấy gì**, kể cả phút thứ 5, 10, 30 | Không |
| **Mở app ngân hàng, ví, chứng khoán (50 app) hoặc app điều khiển từ xa** | App nào vừa lên trước (`RiskWindowService.kt:125-154`); mức cao hoặc rất cao (`RiskEngine.kt:149-159`) | Màn dừng E7 toàn màn hình (`:197-199`). Nếu 1,5 giây chưa hiện thì thông báo nổi kèm giọng đọc (`:200-216`) | Không cần mạng, không dùng AI |
| **Dừng** | Bác chọn gì | Lý do, đồng hồ 60 giây, "Hỏi con", "Về màn hình chính", giữ 3 giây mới tiếp tục. "Hỏi con" **chỉ mở bàn phím quay số trống** (`pause/SafePauseActivity.kt:315-320`, `pause/Dialer.kt:12-24`) | `safe_pause_shown`, `ask_child_pressed`, … |
| **Báo người thân** | Máy chủ mở sự cố khi nhận `banking_app_foreground` và 3 loại khác (`backend/…/incident_service.py:65`) | Bác **không được cho biết** đã báo hay chưa; câu hỏi E8 có thể chen lên E7 | `POST /v1/events`, rồi `AlertService` (`api/routers/events.py:276`). **Tin Zalo hiện là giả lập** |

Bốn lỗ hổng khác:
- Cuộc gọi Zalo, Messenger không được tính (`CallStateMonitor.kt:17-18, 57` cố ý bỏ).
- Bấm "Vẫn tiếp tục" thì cả cửa sổ rủi ro không nhắc lại (`RiskWindowService.kt:138-141`).
- Số trong danh bạ không bao giờ tới được app, nên kẻ gian dùng số của người quen sẽ lọt.
- Chưa ghép đôi, chưa đồng ý thì không báo ai; mất mạng thì xếp hàng gửi sau.

Số đo hiện có: từ mở app ngân hàng tới màn dừng, p95 khoảng 1,4–1,8 giây **trên máy ảo** (`docs/spikes/device-matrix.md`, các lô 15/10). Các lô 08/10 khi máy tính thiếu RAM chậm hơn và không đạt 3 giây. **Chưa có số đo máy thật.**

## 2. Android cho làm gì trong lúc đang gọi

| Cách | Được không | Dùng? | Mức tin, nguồn |
|---|---|---|---|
| Hiện chữ qua dịch vụ sàng lọc cuộc gọi | Không. Dịch vụ chỉ trả lời cho qua, chặn, tắt tiếng; có 5 giây, trước khi đổ chuông | Không | Cao [1][2] |
| **Lớp phủ nhỏ** | Được. Từ Android 11, app giữ vai trò sàng lọc khi xin quyền này thì **được cấp tự động**; mất vai trò thì mất quyền | **Cách chính** (cần quyết định, mục 6) | Cao [3][4]; màn gọi từng hãng: Thấp |
| Thông báo nổi có nút | Được, không cần quyền mới | **Dự phòng** khi thiếu lớp phủ | Cao |
| Thông báo toàn màn hình | Play chỉ cấp sẵn cho app gọi điện, báo thức; máy đang mở khóa chỉ hiện dạng nổi | Không | Cao [5][6] |
| Bong bóng | Chỉ cho hội thoại, người dùng phải tự bật | Không | Cao [7] |
| Thông báo trực tiếp (Android 16) | Phải do người dùng khởi xướng; cấm dùng cho việc người khác gây ra và cho cảnh báo | Chỉ **sau khi** bác chạm "Canh giúp cuộc này" | Cao [8] |
| Ô Cài đặt nhanh | Được. Đây là lối vào duy nhất không phải mở app cho cuộc gọi Zalo | **Có**: ô "Đang bị giục" mở thẳng màn dừng | Cao [9] |
| Rung theo nhịp | Được; app ở nền phải khai loại rung cần chú ý | **Có**, 2 nhịp ngắn | Cao [10] |
| Đọc to | Khi đang gọi, AOSP chuyển âm thanh media sang đường thoại: tiếng ra **loa thoại**. Bật loa ngoài thì kẻ gian có thể nghe thấy | Không bật mặc định | Cao cho AOSP [11]; từng hãng: Thấp |

Hệ quả cho mã hiện tại: `pause/Speaker.kt:91-102` không khai loại âm thanh nên đi đường media. Câu "màn dừng tự đọc to" vì thế **không chắc đúng khi bác còn đang nghe máy**. Android 17 còn siết âm thanh phát từ nền và có trường hợp im lặng mà không báo lỗi [12]; phải thử lại giọng đọc dự phòng trước khi nâng lên API 37.

**Google và Samsung đã có gì**
- Google dừng 30 giây khi mở app tài chính **trong lúc chia sẻ màn hình với số lạ**: Anh, Brazil, Ấn Độ, Mỹ. Bài công bố không nêu Việt Nam (Cao [13]).
- Google nghe cuộc gọi bằng AI trên máy, mặc định tắt. Danh sách nước tìm được không có Việt Nam (TB [14]).
- Android 16 chặn bật quyền cài app lạ và quyền trợ năng trong lúc gọi với số lạ (Cao [15]).
- Samsung cảnh báo lừa đảo qua giọng nói: nguồn tìm được chỉ nói Hàn Quốc (TB [16]).
- Báo Việt Nam 07/2025 đưa tin ứng dụng Điện thoại của Google có cảnh báo cuộc gọi lừa đảo cho người dùng trong nước, không nói cơ chế (TB [17]). **Không được nói "Google chưa có gì ở Việt Nam".**
- Điểm khác của SafePause: không cần chia sẻ màn hình mới kích hoạt, có danh mục 49 app tài chính Việt Nam (cộng 1 app mẫu), có người thân trong vòng xử lý, không nghe cuộc gọi.

**Khác biệt hãng** (TB, đều phải thử)
- Xiaomi: bật thêm "Hiển thị cửa sổ bật lên khi chạy nền", "Tự khởi chạy", pin "Không hạn chế" [18].
- Oppo: bật tự khởi chạy và chạy nền. Samsung: thêm app vào danh sách không bao giờ ngủ [19].
- vivo: chưa tìm đủ tài liệu. Chưa có nguồn nào xác nhận vai trò sàng lọc chạy ổn với ứng dụng gọi điện của Xiaomi, Oppo, vivo.

## 3. Thiết kế "thanh trợ lý trong cuộc gọi"

Nguyên tắc: không nghe; một câu hỏi; chỉ chạm; chạy không cần mạng; chỉ nâng mức rủi ro; không bao giờ nói "an toàn".

| Lúc | Hiện gì | Bác làm gì |
|---|---|---|
| **Chuông reo** | Một dòng: "Số lạ, chưa có trong danh bạ" hoặc "Số này nằm trong danh sách cảnh báo (nguồn, ngày)". Không hỏi | Không phải làm gì |
| **Nhấc máy, khi màn hình sáng** | Rung 2 nhịp. Thẻ: **"Trợ lý AI SafePause không nghe cuộc gọi. Người gọi có bảo bác làm việc nào không?"** Nút lớn: **Chuyển tiền, đọc mã** · **Cài ứng dụng** · **Xưng công an, bảo giữ kín** · **Không có** | Chạm một nút |
| **Chạm một trong ba nút đầu** | Mở E7 ngay, câu đầu: **"Bác bấm nút đỏ cúp máy trước đã. Cúp máy không mất gì."** Sau đó "Gọi người thân" | Cúp máy, gọi người thân |
| **Chạm "Không có"** | "Vâng. Nếu họ nhắc tới tiền, bác chạm vào đây." Thu thành chấm nhỏ | |
| **Phút thứ 5** | Nhắc lại đúng một lần (dùng ngưỡng `LONG_CALL_MS` sẵn có) | |
| **Cúp máy** | "Vừa rồi họ có bảo chuyển tiền không?" trong cửa sổ 10 phút đã có | |

- **Giới hạn vật lý**: khi máy áp tai, màn hình tắt. Bác chỉ thấy thẻ khi hạ máy xuống hoặc bật loa ngoài. Rung là tín hiệu duy nhất lúc đó. Phải nói thẳng điều này với giám khảo.
- **Đóng**: nút X, vuốt, tự thu sau khoảng 20 giây, hoặc hết cuộc gọi. Đóng hai cuộc liên tiếp thì hỏi có muốn tắt hẳn không.
- **Vị trí**: nửa trên màn hình, không che nút nghe và cúp. **Gỡ ngay** khi app ngân hàng lên trước hoặc E7 hiện, để giữ cam kết không đè app ngân hàng.
- **Không tự cúp máy** thay bác.
- **Dùng lại mã**: `RiskWindowService` (vòng quét sẵn có) vẽ và gỡ thẻ; chạm mục nguy cơ thì gọi `showPause`. Việc mới: thẻ, một loại lý do cho E7, ô Cài đặt nhanh.
- **Sửa kèm, rẻ và đáng giá**: E7 hiện dòng "Đã báo cho người thân" hoặc "Chưa báo được, bác gọi trực tiếp nhé" đúng theo phản hồi máy chủ; "Hỏi con" điền sẵn số do bác chọn bằng bộ chọn danh bạ, số chỉ nằm trên máy.

**Đo bằng gì**: tỷ lệ cuộc gọi lạ có thẻ hiện; tỷ lệ có chạm; trung vị từ nhấc máy tới chạm đầu tiên; tỷ lệ đóng trong 3 giây (dấu hiệu gây phiền); tỷ lệ bác bấm nguy cơ rồi báo nhầm; số lần E7 mở nhờ thẻ **trước** khi mở app ngân hàng. `docs/schemas/risk_event.v1.json` là danh sách đóng 11 loại, nên phải thêm loại sự kiện và rà mục đích đồng ý trước khi gửi.

## 4. Demo trên điện thoại thật

**Tệp đang có.** APK ở `D:\tech_staruptdtu2627\…\outputs\apk\debug` dựng ngày 14/10/2026. Có 39 commit Android sau `main`, nên bản cũ thiếu ghép đôi, tra cứu, câu hỏi xác minh, diễn tập và màn dừng mới. Chỉ `demobank-debug.apk` còn dùng được.

**Lấy APK mới, từ nhanh tới chậm**
1. **Hỏi đồng đội mở PR #17** (tài khoản `khanhle1406`): bản demo của người này đã dựng xong và đang chạy trên điện thoại Android 16. Có thể có ngay hôm nay.
2. **CI**: gộp PR #17 vào nhánh sản phẩm, sửa workflow như dưới, mở PR nháp. Các lượt CI gần đây đều xong trong khoảng 5 phút; thêm bản demo sẽ lâu hơn một chút. Nhánh của PR #17 tách từ đúng commit `e763fe6`. Tải bằng `gh run download <run-id>` hoặc trang Actions (phải đăng nhập GitHub).

```yaml
on:
  workflow_dispatch:          # chỉ bấm tay được khi tệp này đã nằm trên main
  # giữ nguyên push và pull_request hiện có

      # đặt sau bước "release manifest has no debug-only hooks…"
      - name: demo APK
        run: >-
          ./gradlew --no-daemon -Dorg.gradle.jvmargs="-Xmx3072m -Dfile.encoding=UTF-8"
          :app:assembleDemo -PhoiconApiBaseUrl=https://<máy-chủ-demo>
      - name: upload APK
        uses: actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2
        with:
          name: safepause-apk-${{ github.run_number }}
          path: |
            apps/android/app/build/outputs/apk/debug/app-debug.apk
            apps/android/app/build/outputs/apk/demo/app-demo.apk
            apps/android/demobank/build/outputs/apk/debug/demobank-debug.apk
          if-no-files-found: error
          retention-days: 14
```

Đường dẫn `path` tính từ gốc repo. Repo đang công khai nên ai đăng nhập GitHub cũng tải được: không nhúng khóa bí mật. Mỗi máy CI ký bằng một khóa debug khác nhau: cài bản mới phải gỡ bản cũ, và cấp lại quyền. Vì vậy **chốt một APK duy nhất rồi không thay nữa**.

**Chuẩn bị (tối hôm trước)**
- Máy A: Android 13 trở lên, có SIM, cài SafePause bản demo và `demobank`. Chỉ cài **một** bản SafePause, vì hai bản sẽ giành vai trò sàng lọc.
- Máy B: điện thoại của thành viên đội. **Số máy B không lưu trong danh bạ máy A.** Đó là toàn bộ bí quyết để thành "số lạ".
- Bật đủ năm quyền, pin "Không hạn chế", tải giọng tiếng Việt ngoại tuyến. Nếu nút quyền bị mờ: Thông tin ứng dụng, ba chấm, "Cho phép cài đặt bị hạn chế".
- Quay sẵn một video của chính lượt chạy đó làm dự phòng.

**Các bước (khoảng 60 giây)**: B gọi A → A nghe máy, bật loa ngoài → chỉ dòng "đang để ý giúp bác" → mở "Ngân hàng Mẫu" → màn dừng hiện → cho giám khảo tự bấm giữ 3 giây hoặc "Về màn hình chính" → bật chế độ máy bay, mở lại trong 10 phút sau cúp máy để chứng minh không cần mạng. Nếu lượt đầu đã chọn "Vẫn tiếp tục" thì phải gọi lại cuộc mới.

**Gọi bằng số nào**: chỉ số của thành viên đội, có đồng ý. Không giả số gọi đến, không gọi người lạ, không dùng số của công an hay ngân hàng thật. Muốn diễn "số trong danh sách cảnh báo": đưa **mã băm** số của đội vào dữ liệu demo, không ghi số vào tệp, xóa sau buổi trưng bày.

**Dễ hỏng**: ứng dụng khác giữ vai trò sàng lọc (ví dụ Truecaller); số B đã lưu hoặc đồng bộ từ tài khoản Google; pin bị tối ưu; Xiaomi chặn cửa sổ bật lên; hội trường mất sóng; E8 chen lên E7 nếu đã ghép đôi; tên trong app vẫn là "HỏiCon". Bản debug có lệnh giả cuộc gọi qua cáp (`debug/ScenarioReceiver.kt`) để dự phòng mất sóng; bản demo không có. Dùng lệnh này thì phải nói rõ là mô phỏng.

## 5. Phân phối thương mại

**Google Play**
- **Chính sách theo dõi**: app gửi dữ liệu cá nhân cho người khác để theo dõi chỉ được chấp nhận khi dành riêng cho cha mẹ với con hoặc doanh nghiệp, và không được dùng để theo dõi người lớn khác "even with their knowledge and permission" (Cao [20]). Tính năng **tự động** báo con cái khi bác mở app ngân hàng có thể bị xếp vào đây. Hướng an toàn: app của chính người dùng, bác bấm "Nhờ người thân" mới gửi, tắt được, không quảng cáo "theo dõi bố mẹ". Phải hỏi Play trước khi nộp.
- Dịch vụ chạy nền loại đặc biệt phải có mô tả và video (Cao [6]). Quyền đặc biệt phải dẫn người dùng tới trang cài đặt hệ thống (Cao [21]). App mới phải nhắm API 36: **đã đạt** (Cao [22]).
- Tài khoản cá nhân mới phải thử kín 12 người trong 14 ngày liên tục (Cao [23]). Không kịp trước 07/01: nói "chuẩn bị lên Play", không nói "đã có trên Play".

**APK trực tiếp**
- Google bắt buộc xác minh nhà phát triển với mọi nguồn cài. Đã áp dụng 30/09/2026 ở Brazil, Indonesia, Singapore, Thái Lan; **từ tháng 01/2027 mở dần ra mọi nước trong vài tháng**. Google không công bố ngày riêng cho Việt Nam (Cao [24][25]).
- Cài bằng cáp (ADB) không bị ảnh hưởng. Tài khoản phân phối giới hạn: miễn phí, tối đa 50 thiết bị. Tài khoản đầy đủ: 25 USD (Cao [25]).
- App cài từ tệp APK có thể bị chặn quyền lớp phủ và quyền xem app đang dùng cho tới khi mở "cài đặt bị hạn chế" (Cao cho mã AOSP [26]; trên máy thật: Thấp). Với người cao tuổi đây là rào cản lớn, nên APK chỉ hợp cho thí điểm có người hỗ trợ.

**Đường đề xuất**: 22–25/12 cài tay lên máy của đội → tháng 01/2027 mở tài khoản và gửi câu hỏi chính sách → thử kín với nhóm gia đình → Play chính thức. APK trực tiếp không phải kênh thương mại.

## 6. Cần chủ dự án quyết

1. **Lớp phủ nhỏ trong cuộc gọi.** ADR-007 (dòng 20, 61) và `docs/PLAY-POLICY.md` (dòng 10) ghi "không vẽ overlay". Đề xuất sửa thành "không bao giờ đè app ngân hàng; chỉ có thẻ nhỏ khi đang gọi". Không đồng ý thì dùng thông báo nổi, yếu hơn nhưng không phải sửa gì.
2. **Tự động báo người thân hay chờ bác bấm** ở bản Play. Đề xuất: bản Play chờ bác bấm, trừ khi Play trả lời bằng văn bản là được.
3. **Gộp PR #17** trước khi dựng APK trưng bày (sửa lỗi sập khi quét QR ở bản rút gọn).
4. **APK trực tiếp**: ADR-005, ADR-008 cấm, nhưng đội đã chốt thử bằng APK (25/10). Cần sửa văn bản cho khớp.

Không đề xuất nghe cuộc gọi.

## 7. Phải thử trên máy thật (chưa ai đo)

1. Cuộc gọi số lạ, mở demobank, màn dừng hiện sau bao lâu; ít nhất 10 lượt, ghi model máy. PR #17 **không** nói đã thử chuỗi này.
2. Khi đang nghe máy: giọng đọc ra loa nào, có lọt sang đầu bên kia không.
3. Thẻ nhỏ có nằm trên màn gọi của Samsung, Xiaomi, Oppo, vivo không; cảm biến áp tai có tắt nó không.
4. Cấp vai trò sàng lọc xong, quyền lớp phủ có tự bật không khi cài từ APK.
5. Khóa máy 30 phút rồi gọi: dịch vụ còn chạy không.

## Nguồn

[1] https://developer.android.com/develop/connectivity/telecom/dialer-app/screen-calls ·
[2] https://developer.android.com/reference/android/telecom/CallScreeningService ·
[3] https://developer.android.com/about/versions/11/privacy/permissions ·
[4] https://android.googlesource.com/platform/packages/modules/Permission/+/refs/heads/main/PermissionController/res/xml/roles.xml ·
[5] https://source.android.com/docs/core/permissions/fsi-limits ·
[6] https://support.google.com/googleplay/android-developer/answer/13392821 ·
[7] https://developer.android.com/develop/ui/views/notifications/bubbles ·
[8] https://developer.android.com/develop/ui/views/notifications/live-update ·
[9] https://developer.android.com/develop/ui/views/quicksettings-tiles ·
[10] https://developer.android.com/develop/ui/views/haptics/haptics-apis ·
[11] https://android.googlesource.com/platform/frameworks/av/+/refs/heads/main/services/audiopolicy/enginedefault/src/Engine.cpp ·
[12] https://developer.android.com/about/versions/17/changes/bg-audio ·
[13] https://blog.google/security/android-expands-pilot-in-call-scam-protection-financial-apps/ ·
[14] https://blog.google/security/staying-one-step-ahead-strengthening-androids-lead-in-scam-protection/ ·
[15] https://security.googleblog.com/2025/05/whats-new-in-android-security-privacy-2025.html ·
[16] https://www.androidauthority.com/samsung-voice-phishing-detection-one-ui-8-3584801/ ·
[17] https://tiepthigiadinh.vn/bo-cong-an-bat-tay-google-giup-nguoi-dung-android-nhan-dien-lua-dao-d26609.html ·
[18] https://support.kaspersky.com/help/Kaspersky/Android_knownissues/en-US/195536.htm , https://dontkillmyapp.com/xiaomi ·
[19] https://adguard.com/kb/adguard-for-android/solving-problems/background-work/ ·
[20] https://support.google.com/googleplay/android-developer/answer/9888380 ·
[21] https://support.google.com/googleplay/android-developer/answer/16558241 ·
[22] https://support.google.com/googleplay/android-developer/answer/11926878 ·
[23] https://support.google.com/googleplay/android-developer/answer/14151465 ·
[24] https://developer.android.com/blog/posts/android-developer-verification-2027 ·
[25] https://developer.android.com/developer-verification/guides/faq ·
[26] https://android.googlesource.com/platform/packages/modules/Permission/+/refs/heads/main/service/java/com/android/ecm/EnhancedConfirmationService.java ·
PR #17: https://github.com/bminhnemhoi/TechStarUp_TDTU2027_HoiCon/pull/17
