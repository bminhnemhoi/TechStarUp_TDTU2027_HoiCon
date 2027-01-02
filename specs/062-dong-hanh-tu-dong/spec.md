# Spec 062 — Đồng hành tự động: mức can thiệp, cuộc gọi, link, cuộc gọi video, thủ tục công

Ngày: 21/12/2026. Nhánh `feat/safepause-product`. Bổ sung cho `060` và `061`, không sửa hai spec đó.
Căn cứ: `docs/research/R14`–`R18` (viết ngày 21/12, mỗi khẳng định có nguồn và mức tin). Trạng thái từng phần ghi ở đầu mục.

Câu hỏi của chủ dự án: làm sao để SafePause **tự** đi cùng người dùng (không bắt họ tự dán link, tự dán số), nghe được
cuộc gọi lừa đảo, báo người thân có đồng ý, chống deepfake, hướng dẫn thủ tục công, và chọn AI trên máy hay API.

## 0. Chốt

1. **Không app nào được nghe cuộc gọi**, trên iOS 26/27 lẫn Android 16/17, với cả cuộc gọi thường và Zalo/Messenger
   (R14 mục 1, Cao). Vì vậy "từ khóa nghi vấn" trong cuộc gọi đến từ **nút bác chạm** ("Họ xưng công an", "Họ đòi mã
   số"…), không từ giọng nói. Nói thẳng như vậy với giám khảo.
2. **Tự động là có, nhưng ở chỗ nền tảng cho phép:** Android tự bật khi có số lạ rồi mở app ngân hàng (đã có).
   iPhone hỏi mỗi lần mở app ngân hàng bằng Phím tắt (đã có). Link thì chặn theo tên miền (DNS), không đọc tin nhắn
   (R15). Từ hôm nay có thêm **tự báo người thân theo mức bác chọn** (mục 3, đã làm).
3. **Báo người thân chỉ khi chính người dùng đã chọn**, ghi vào sổ đồng ý chỉ-ghi-thêm. Mặc định **không** tự báo: luật
   bảo vệ dữ liệu cá nhân coi im lặng không phải là đồng ý (R14 mục 4).
4. **Không hứa "phát hiện deepfake".** Tính năng tên là **"Xác minh cuộc gọi video"**: một quy trình không cần biết video
   thật hay giả (R16).
5. **Giữ Claude Haiku 5.5 qua `llm_router`**, AI chỉ được nâng mức. AI chạy trên máy chưa dùng được trên đúng máy mục tiêu
   (R17). Việc gấp là **đo** (SC-7) và **hồ sơ chuyển dữ liệu ra nước ngoài** (mục 4).

## 1. Dạng sản phẩm: cái nào làm gì, cho ai

| Dạng | Có chưa | Làm được gì thật | Cho ai | Quyết định |
|---|---|---|---|---|
| Web app cài lên màn hình chính (PWA) | **Có**, chạy trên iPhone 11 Pro Max | Kiểm tin, Khoảng dừng `/dung`, Trợ lý cuộc gọi `/goi`, người thân, Giờ vàng, diễn tập | Mọi máy | Kênh chính, giữ |
| Phím tắt iPhone (Gõ lưng máy, Tự động hóa khi mở app ngân hàng) | **Có** | Mở `/dung` trước khi chuyển tiền, không cần mạng | iPhone | Giữ: đây là cách tự động iPhone cho phép khi chưa có app gốc |
| App Android "Lính gác" (`apps/android`) | **Có** (HỏiCon) | Sàng lọc số gọi đến, chuỗi số lạ + app ngân hàng ⇒ lớp phủ dừng | Android | Đổi tên SafePause, thêm mục 3 (issue Khánh) |
| Ô Cài đặt nhanh / widget Android | Đã có hai ô, chưa có widget | “Trợ lý cuộc gọi” mở câu hỏi, “Đang bị giục” mở màn dừng | Android | [Bản gộp 0.4.1](evidence.md) |
| Widget iPhone, Call Directory, Live Caller ID | Chưa | Cần app iOS gốc; Live Caller ID cần máy chủ tra theo số (R14 mục 3) | iPhone | Làm sau 07/01; đường dựng không cần Mac đã có (GitHub runner + Sideloadly) |
| Lọc DNS | Chưa | Chặn tên miền **có trong danh sách** khi bấm link ở bất kỳ app nào | Android (VpnService), iPhone (hồ sơ DNS) | Mục 6, cần Minh quyết |
| MCP `/mcp/safepause` | Thiết kế (061 B3) | Trợ lý AI khác (Claude, ChatGPT) tra tin, link qua SafePause | Người dùng trợ lý AI, đối tác | Làm sau; không phải kênh cho người lớn tuổi |
| Tiện ích trình duyệt (extension) | Không | Chỉ có trên máy tính; Chrome Android không chạy extension | Con cháu dùng máy tính | Không làm lúc này |
| "Trợ lý AI trong máy" (mô hình ngôn ngữ chạy trên điện thoại) | Không | iPhone 11 không có Apple Intelligence; Gemini Nano không có trên dòng Galaxy A; Prompt API của Chrome không nhận tiếng Việt (R17, Cao) | — | Không làm. Trên máy chỉ chạy luật, che số, OCR (đã có) |

## 2. Luồng "Tiến gọi Minh, xưng cán bộ an ninh mạng" — nói đúng cái gì thật

| Bước | Android 16 (Lính gác) | iPhone 11 Pro Max (web app) | Thật hôm nay? |
|---|---|---|---|
| Chuông reo | Dịch vụ sàng lọc thấy số. Ngày đầu chỉ nói được "số lạ" hoặc "gọi từ nước ngoài", **không** nói được "lừa đảo": Việt Nam chưa có nguồn số lừa đảo công khai (R12), không thấy nhà mạng dùng STIR (R14). **Số ẩn không tới được dịch vụ sàng lọc** (R14) | iOS không cho app biết số đang gọi | Android: có. iPhone: không làm được |
| Đang nghe | Bác chạm ô Cài đặt nhanh / nút nổi ⇒ `/goi` | Bác gõ lưng máy ⇒ `/goi` | Đã có `/goi` và ô “Trợ lý cuộc gọi” trên Android |
| "Tôi là cán bộ an ninh mạng" | Bác chạm "Có" ở câu "Họ có nhắc tới tiền, mã số, cài ứng dụng, hay dặn giữ kín không?". Màn đỏ: câu để nói rồi cúp máy | Như Android | Có |
| Báo người thân | Mức ≥ 1: SafePause **tự gửi** ngay lúc bác chạm "Có" (mục 3). Người thân nhận thông báo đẩy và thấy ở trang Người thân | Như Android | **Có từ hôm nay** |
| Sắp chuyển tiền | Số lạ + mở app ngân hàng ⇒ lớp phủ dừng (Android) | Mở app ngân hàng ⇒ Phím tắt hỏi một câu ⇒ `/dung` | Có |
| "Trang quản trị" | Người thân là người xem: trang Người thân (`/app/vong-tin-cay`), trả lời "Lừa đảo / Gọi cho tôi / Tôi biết việc này". Nhân viên SafePause chỉ thấy số gộp ở `/admin`, không thấy nội dung | | Có |

Ở gian: chạy đúng bảng trên, nói rõ ô "iPhone không biết số đang gọi". Từ 21/12 có thêm app Android tải từ web tự nghe
cuộc gọi ngay trên máy (mục 9): Tiến gọi vào máy Android cài app, bật loa ngoài, xưng "cảnh sát an ninh mạng".

## 3. Mức can thiệp và đồng ý — **đã làm 21/12**

| Mức | Tên trên màn Cài đặt | Khi nào tự báo | Sổ đồng ý |
|---|---|---|---|
| 0 (mặc định) | Tôi tự quyết | Không bao giờ; nút "Hỏi người thân" vẫn ở đó | — |
| 1 | Tự báo người thân khi có dấu hiệu lừa | Kết quả kiểm tin mức cao/rất cao; trả lời "Có" ở `/goi`; trả lời ra dấu hiệu ở `/dung` | `alert_risk = true` |
| 2 | Báo ngay khi tôi bấm nút dừng | Như mức 1, và lúc vừa mở `/goi` hay `/dung` | `alert_risk`, `alert_open = true` |

Cách chạy:
- Máy chủ là nơi quyết: `POST /v2/alerts` với `auto: "risk" | "open"` bị từ chối (403 `no_consent`) nếu sổ đồng ý không
  đang bật đúng mục đích. Khách và diễn tập không tự báo được (422).
- Mỗi màn tự gửi **đúng một lần**, không mở bảng chia sẻ, không chặn màn dừng (luật 4: `/dung` đọc bản sao mức trên máy,
  bắn yêu cầu rồi thôi, mất mạng thì im lặng).
- Lời nhắn mở đầu bằng "SafePause tự gửi lời nhắn này theo mức báo người thân mà người gửi đã chọn." Thông báo đẩy mở đầu
  "Đây là trợ lý AI SafePause" (luật 6) và không mang chữ của tin.
- Người thân chỉ thấy lời nhắn đã che số; link hết hạn sau 24 giờ, bản ghi xóa 30 ngày sau đó.
- Mã: migration `0018`, `routers/alerts.py`, `services/{consents,alerts,notify}.py`, `lib/sp/alerts.ts`,
  `ask-family.tsx`, `call-screen.tsx`, `pause-screen.tsx`, `settings-screen.tsx`, trang `/quyen-rieng-tu`.
- Test: `test_sp_family.py::test_auto_alert_needs_the_matching_consent`, `::test_alert_consents_go_down_and_up`;
  e2e `sp-family.spec.ts` "Mức can thiệp…" trên iPhone 11 Pro Max và Pixel 7 (giả lập trình duyệt, chưa thử máy thật).

App Android dùng cùng hai mục đích (R14 mục 4): mức 1 web ≈ chuỗi số lạ + app ngân hàng (đã có trong mã, sau ghép đôi và
đồng ý). Mức "nghe số lạ quá N phút" **chỉ thử nghiệm ngoài Google Play**: Play cấm app theo dõi người lớn kể cả khi họ
đồng ý, Nghị định 356 xếp loại dữ liệu này là nhạy cảm, và chưa có dữ liệu để chọn N (R14).

## 4. Quyền riêng tư: dữ liệu nằm ở đâu

| Dữ liệu | Nằm ở | Ra khỏi máy? |
|---|---|---|
| Chữ tin trước khi che, ảnh chụp màn hình, OCR | Máy người dùng | Không |
| Số người thân để gọi gấp, mật khẩu gia đình, mức can thiệp (bản sao) | Máy người dùng (`localStorage`) | Không |
| Chữ tin đã che số | Máy chủ 30 ngày; Claude đọc nếu người dùng cho phép | Có, sang Anthropic (Mỹ) |
| Số điện thoại, số tài khoản | Chỉ băm `h1` + 3 số cuối, lưu khi người dùng tự báo xấu | Bản băm |
| Lời nhắn cho người thân | Máy chủ, đã che số; thông báo đẩy mã hóa cho đúng máy nhận (RFC 8291) | Qua Apple/Google/Mozilla dạng mã hóa |
| Sổ đồng ý | Máy chủ, chỉ ghi thêm (trigger chặn sửa, xóa) | Không |

Việc pháp lý phải làm (R17 mục 5, TB, chưa có ý kiến luật sư):
- Gọi Claude là **chuyển dữ liệu ra nước ngoài** (Điều 20 Luật 91/2025/QH15). Che số chưa chắc là khử nhận dạng. Hồ sơ
  đánh giá tác động theo **Mẫu 09** nộp A05 trong **60 ngày** từ lần chuyển đầu. `PRIVACY-DPIA.md` chưa có mục này.
- Điều 38 (ưu đãi khởi nghiệp) có thể không miễn Điều 20; cần luật sư chốt.
- Mã hóa đầu-cuối cho lời nhắn người thân: làm sau. Lời nhắn hiện đã che số và hết hạn; E2E thật cần khóa trên máy từng
  người thân, chưa đáng công trước thí điểm.

## 5. AI trên máy và API (R17)

- **Giữ:** luật trên máy → máy chủ: luật + sổ tên miền + Claude Haiku 5.5 qua `llm_router` (che số, `<untrusted>`, 4 s,
  trần chi ngày). Giá cho 1.000 lượt (600 token vào, 150 ra): Haiku 5.5 0,135 USD; Gemini 2.5 Flash-Lite 0,12 USD; giá
  không phải lý do để đổi. Cả ba nhà lớn đều không huấn luyện trên dữ liệu API trả phí; không nhà nào xử lý tại Việt Nam.
- **Đổi nhà cung cấp chỉ khi có số đo** từ SC-7 (p95, chi phí, độ đúng trên bộ eval 176 dòng).
- **Làm sau:** mô hình phân loại nhỏ chạy trên máy khi có ≥ 1.000 tin có nhãn. Chú ý giấy phép: ViSoBERT chỉ cho nghiên
  cứu, PhoBERT-base-v2 là AGPL.

## 6. Bảo vệ link tự động (R15) — **chờ Minh quyết**

- Không đọc tin nhắn thì chỉ còn cách chặn theo tên miền (DNS). Trình duyệt trong Zalo có đi qua DNS của máy không thì
  **chưa biết**, phải thử trên máy thật.
- **iPhone, làm được ngay:** hồ sơ DNS mã hóa (`.mobileconfig`) cài từ Safari. Trỏ về Cloudflare 1.1.1.2: 0 đồng, 0 vận
  hành; đo 21/12 trên sổ của ta: chặn 69% tên miền lừa đảo còn sống lấy ngẫu nhiên, nhưng chỉ 22% tên `.vn`. Cái giá:
  bên chạy DNS thấy mọi tên miền iPhone mở, và trang bị chặn chỉ hiện "không tìm thấy máy chủ", không có nút tiếp tục.
- **Android:** VpnService chỉ lọc DNS, chạy trên máy (không máy chủ nào thấy truy vấn). Play cho phép nhóm "Device
  security apps (firewall)" nhưng phải nộp tờ khai, video và màn công bố riêng. Ước 2–3 tuần + thời gian duyệt.
- **Dữ liệu yếu hơn kỹ thuật:** phần Chống Lừa Đảo trong sổ 404.184 tên miền dừng cập nhật từ 05/2024, 85% không còn
  phân giải; Phishing.Database chỉ có 538 tên `.vn`; giấy phép dữ liệu chưa ghi trong mã. Câu được phép nói: "chặn link
  **nằm trong danh sách**".
- Không làm: trình duyệt mặc định để chuyển tiếp, Safari content blocker, Google Safe Browsing (cấm thương mại), cài
  chứng chỉ gốc.

## 7. Xác minh cuộc gọi video (R16) — **làm ngay phần chữ**

- Thử trên deepfake lan truyền thật năm 2024: bộ phát hiện video mã nguồn mở tốt nhất AUC 0,63, thương mại 0,79; video
  270p nén mạnh như cuộc gọi mạng yếu: 0,56. Người đoán đúng 55,5% (gộp 56 nghiên cứu). App bên ngoài không lấy được tiếng
  cuộc gọi Zalo, muốn thấy hình phải xin chia sẻ màn hình mỗi cuộc gọi — đúng thao tác kẻ gian hay dụ người già làm.
- Quy trình (Công an TP Hà Nội 12/2026, FBI khuyên đúng như vậy): **chưa chuyển tiền khi còn đang gọi → hỏi mật khẩu gia
  đình (đã có `FamilyPassword`) → cúp máy, gọi lại số đã lưu bằng cuộc gọi thường.** Thử thách "đưa tay qua mặt" chỉ dùng
  một chiều: hình vỡ thì thêm lý do cúp máy, hình không vỡ thì **không** chứng minh là thật.
- Việc: thêm kịch bản `nguoi_than_goi_video` vào `call_playbook.vn.json` và `/goi`, thêm bài diễn tập. Nguyên mẫu chấm
  video ghi sẵn: sau 10/01, chỉ trên tập công khai, gắn nhãn thử nghiệm.
- Câu trả lời giám khảo: R16 mục 5.1, Minh duyệt rồi chép vào `KICH-BAN-GIAN.md`.

## 8. Làm thủ tục đúng kênh (R18) — **dữ liệu nháp đã có, chưa có màn**

- `data/safepause/procedures.vn.json` (`reviewed: false`): VNeID, BHXH/VssID, điện lực, bưu điện, dịch vụ công và phạt
  nguội có kênh chính thức kèm nguồn. Thuế và ngân hàng chỉ có một phần; mục chưa xác minh **không** đưa vào dữ liệu.
- Màn `/app/thu-tuc` "Làm thủ tục đúng kênh": chọn "Có người bảo tôi làm VNeID / BHXH / …" ⇒ kênh chính thức, việc cơ
  quan không làm (ghi nguồn và tháng/năm của lời cảnh báo), 3 bước, nút hỏi người thân. Chạy trên máy, không AI, không
  đổi mức rủi ro. Kết quả kiểm tin nhắc tới VNeID/BHXH thì hiện thẻ gợi ý mở mục đó (khớp `aliases` trong trình duyệt).
- Dữ liệu cũ đi rất nhanh (EVN ra app mới 15/6/2026) ⇒ lịch kiểm lại mỗi tháng, người duyệt ký tên trong tệp.

## 9. Nghe cuộc gọi ngay trên chính điện thoại — app Android tải từ web — **Minh quyết làm 21/12, đã có bản 0.1**

Minh yêu cầu: một máy, không máy thứ hai, phần mềm tải từ trang web dự án (không qua CH Play/App Store).

**Vì sao làm được trên Android mà không cần quyền hệ thống.** `AudioPolicyService::updateUidStates_l` (AOSP nhánh main)
tắt tiếng micro của mọi app khi đang có cuộc gọi, **trừ** dịch vụ trợ năng đang chạy (`isA11yOnTop`) thu bằng nguồn
`VOICE_RECOGNITION`/`HOTWORD`. Hệ thống gắn dịch vụ trợ năng với `BIND_INCLUDE_CAPABILITIES`
(`AccessibilityServiceConnection`), nên app có quyền micro "đang dùng" kể cả khi chạy nền. Google Play cấm dùng trợ năng
cho việc này ⇒ phát hành bằng APK trên trang `/cai-dat#app-android`. **Chưa thử trên máy thật** (chỉ đọc mã nguồn AOSP +
máy ảo); hãng điện thoại có thể sửa AudioPolicy.

**Đã làm (module `apps/android/callguard`, gói `vn.safepause.guard`, tách hẳn khỏi bản Play `:app`):**

| Bước | Cách làm |
|---|---|
| Chuông reo, số lạ | `CallScreeningService` (vai trò sàng lọc, chỉ được gọi cho số **không** trong danh bạ). Thẻ nổi: số lạ, số nước ngoài, nhà mạng báo số giả, số bác đã đánh dấu. Chỉ giữ h1 + 3 số cuối |
| Nghe máy | Dịch vụ trợ năng thấy `AudioManager.mode = IN_CALL` ⇒ nghe (chỉ khi đã đồng ý; mặc định chỉ số lạ; tùy chọn nghe cả danh bạ, Zalo) |
| Nhận dạng | sherpa-onnx (Apache-2.0) chạy trên máy: cứ 3 giây chép 6 giây gần nhất (cửa sổ chồng nửa nhau) bằng Zipformer tiếng Việt `zipformer-vi-int8-2025-04-20` (Apache-2.0, ~77 MB, đọc thẳng từ assets). Không dùng bộ cắt câu VAD: chỗ ồn nó gộp câu tới 13 giây, cảnh báo chậm. Âm thanh chỉ ở bộ đệm RAM; không ghi tệp, không lưu bản chép, không gửi đi |
| Từ khóa | `Spotter.kt`, luật tất định, 6 nhóm (xưng cơ quan, dọa bắt, đòi tiền, đòi mã, giữ bí mật, cài app). Đỏ = cụm đặc trưng (ví dụ "cảnh sát an ninh", "tài khoản an toàn") hoặc ≥ 2 nhóm, gộp qua các câu của cuộc gọi |
| Cảnh báo | Thẻ `TYPE_ACCESSIBILITY_OVERLAY` hiện đúng cụm vừa nghe + rung + nút "Bật loa ngoài"; không che nút cúp máy |
| Báo người thân | Mức 1: đỏ ⇒ `POST /v2/alerts {kind: pause, auto: risk}` (mức `high`); mức 2: thêm `{kind: help, auto: call}` khi nghe máy số lạ (đồng ý riêng `alert_call`, câu đẩy không nói "lừa đảo"); mức 0: nút tự bấm. Máy chủ kiểm sổ đồng ý. Thẻ chỉ nói "đã gửi" khi máy chủ nhận và vòng tin cậy có người; lỗi/phiên hết hạn thì nói rõ + nút "Thử báo lại" |
| Đăng nhập | `POST /v2/auth/app-token` ⇒ token phiên, gửi `Authorization: Bearer` (không cookie nên không cần kiểm cùng nguồn). Token đã thu hồi hay hết hạn ⇒ 401 `unauthorized` ở mọi đường `/v2`, kể cả đường cho khách: app không được tưởng đã báo người thân |
| Sau cuộc gọi | "Đánh dấu lừa đảo" ⇒ lưu h1 trên máy; lần sau số đó gọi, thẻ chuông chuyển đỏ |
| Đồng ý | Sổ chỉ-ghi-thêm trên máy + mục `listen_calls`, `listen_all` (đồng ý riêng, câu chữ riêng), `alert_call` trong `sp_consents` (migration 0019, văn bản `2026-12-21c`). Đổi câu chữ ⇒ tăng `LISTEN_TEXT_VERSION`, app hỏi lại |
| An toàn bản phát hành | Khóa cứng máy chủ (chỉ bản debug sửa được), chỉ HTTPS, mô hình nằm trong APK, không sao lưu/chuyển máy, thẻ cao ≤ ½ màn hình (chữ cuộn, nút luôn hiện), thẻ đầu mỗi cuộc gọi có "Đây là trợ lý AI SafePause", thôi nghe sau 3 giờ |

**Đo được (21/12/2026, `scripts/asr-keyword-bench.py`):** 6 câu lừa đảo + 6 câu đời thường đọc bằng giọng máy gTTS, làm
méo bằng ffmpeg thành 4 kênh: sạch; điện thoại (300–3400 Hz, 8 kHz); loa ngoài vừa (thêm vang + ồn ~25 dB); loa ngoài ồn
(vang nặng + ồn ~10 dB). sherpa-onnx: **5 đỏ / 1 vàng / 0 sót ở cả 4 kênh, 0/6 câu đời thường báo nhầm** (câu vàng chỉ có
một nhóm dấu hiệu "cài app", đúng luật). Vosk small-vn-0.4 trước đó: 4/3/2/0 câu đỏ theo 4 kênh — lý do đổi bộ nhận dạng.
Ghép 6 câu lừa đảo thành một cuộc gọi liền (loa ngoài ồn): cụm "cảnh sát an ninh" hiện ở cửa sổ đầu (giây thứ 3); ghép 6 câu thường: 0 cụm. Trên máy ảo API 34 (x86_64) chép một câu mất 0,1–0,3 s. Google `SpeechRecognizer` ngay trên máy không có tiếng
Việt (lỗi 12), bản trực tuyến thì âm thanh rời máy nên không dùng. **Chưa đo với giọng người thật qua loa ngoài** — số trên
không được dùng làm số liệu độ chính xác.

**Giới hạn nói thẳng:** micro nghe rõ người gọi khi bật loa ngoài; iPhone không làm được (iOS cắt micro mọi app khi
có cuộc gọi, Apple không cho cài app từ web ở Việt Nam); Android 13+ chặn bật trợ năng cho app cài từ tệp cho tới khi
bác bấm "Cho phép chế độ cài đặt bị hạn chế"; APK ký bằng khóa debug tới khi có khóa phát hành (script đòi `--booth`
mới chịu ký debug); "Buộc dừng" app trong Cài đặt làm Android tắt luôn dịch vụ trợ năng ⇒ phải bật lại.

**Kiểm trên máy ảo API 34 (21/12, `emulator-5580`):** đổ chuông số lạ hư cấu ⇒ thẻ số lạ; nghe máy ⇒ `dumpsys audio`
ghi `src:VOICE_RECOGNITION not silenced pack:vn.safepause.guard` trong `MODE_IN_CALL`; đưa câu "cảnh sát an ninh mạng…"
vào bộ phát hiện (bản debug, vì máy ảo không có giọng người) ⇒ thẻ đỏ + lời nhắn tới vòng tin cậy (mức `high`); cúp máy ⇒
micro dừng, thẻ sau cuộc gọi. Số lạ gọi nhỡ rồi bác gọi đi ⇒ không nghe. Gian trưng bày: `public-safepause.sh` tự dựng
lại APK trỏ đúng link đường hầm trước khi dựng web.

**Pháp lý (giữ từ R14):** nghe trên máy, không lưu vẫn là xử lý dữ liệu cá nhân của người gọi theo Luật 91/2025. Cần
hỏi ý kiến luật sư trước thí điểm; hồ sơ thi đã nộp ghi "không nghe cuộc gọi" ⇒ phải sửa lời cam kết thành "chỉ nghe
khi bác bật, ngay trên máy, không ghi âm, không lưu, không gửi giọng nói" (skill `pitch-sync`).

### Bản gộp trên máy phát triển 0.4.1

Mục tiêu cài là một SafePause dùng mã gói `vn.hoicon.sentinel.demo`, nâng cấp tại chỗ bản 0.3.0 hoặc 0.4.0
nếu cùng khóa ký. Không đưa `:callguard` thành ứng dụng thứ hai trong APK. `:callguard-core` chia sẻ
Sherpa-ONNX, bộ dò cụm từ và thẻ cảnh báo với bản của Minh. Bản `:app:release` không phụ thuộc thư viện này.

1. Chạy `bash scripts/build-safepause-apk.sh --model-only` từ gốc repo để chuẩn bị mô hình và thư viện Android. Nếu chỉ biên dịch hoặc chạy unit test, dùng `--aar-only`.
2. Chạy `apps/android/gradlew -p apps/android :callguard-core:testDebugUnitTest :app:testDebugUnitTest :app:assembleDemo :app:lintDemo`
   với `-PhoiconApiBaseUrl` trỏ tới máy chủ HTTPS tin cậy đã cập nhật dữ liệu lên 0019. Dùng đúng khóa
   của bản đã cài. APK nằm trong `apps/android/app/build/outputs/apk/demo/`. Khi dùng HTTPS riêng qua USB,
   cấu hình chứng chỉ cục bộ nằm ngoài repo và chỉ áp dụng cho máy chủ thử.
3. Vào **Cài đặt → Bảo vệ cuộc gọi**. Lần lượt chọn SafePause làm ứng dụng sàng lọc, cho phép micro,
   bật dịch vụ **SafePause · Bảo vệ cuộc gọi**. Bấm **Thử ngay** để kiểm tra tại máy.
4. Chọn một trong ba mức ở **Báo người thân khi có cuộc gọi**. Với mức **Khi có dấu hiệu lừa đảo**,
   dùng hai tài khoản thử đã ghép. Kiểm tra không có tin lúc đổ chuông, nghe máy hoặc cảnh báo vàng.
   Khi cảnh báo đỏ, tài khoản nhận có tối đa một lời nhắn tự động trong cùng cuộc gọi, kể cả khi mở
   ứng dụng ngân hàng. Chế độ tự quyết chỉ cho gửi chủ động.
5. Thử cuộc nhỡ, gọi đi và dừng nghe giữa cuộc. Kiểm tra micro đã đóng và màn hình dừng an toàn
   vẫn hoạt động khi không có mạng. Trợ lý bấm tay vẫn dùng được cho cuộc gọi khác.
   Chi tiết về phạm vi xử lý dữ liệu nằm ở mục 9 của `docs/PRIVACY-DPIA.md`.

### Chuyển tiếp cảnh báo cho gia đình · PR #32

Bản phát triển sau APK 0.4.1 cần máy chủ đã chạy `alembic upgrade head` tới 0021.
Giữ ba mức tự báo. Mỗi lần báo tạo một lời nhắn. Máy chủ chốt tối đa ba thành viên đang nhận tin theo
[thứ tự ưu tiên](../../docs/API.md) rồi thời điểm tham gia. Người đầu được báo ngay, người thứ hai sau ít nhất
120 giây chưa xem, người thứ ba sau ít nhất 120 giây tiếp theo. Khi chạy lại máy chủ, xử lý từng lượt tới hạn.
Gỡ người nhận, rút đồng ý hoặc hết hạn phải được tôn trọng cả khi cảnh báo đã tạo.
Người tới lượt chưa bật thông báo ở máy nào và không đang mở trang thì chuyển lượt ngay (P2-26).

Màn dừng chỉ nói "đã báo" khi ít nhất một máy của người thân đã nhận. Đã lưu mà chưa máy nào kêu, hoặc chưa gửi được,
thì nói đúng như vậy và nhắc tự gọi. Lượt chắc chắn chưa tới máy chủ (mất mạng, bị từ chối) được gửi lại ở dấu hiệu
kế tiếp; lượt không chắc thì không gửi lần hai.

Web chỉ gửi xác nhận khi phần tóm tắt đã hiện trong cửa sổ đang hoạt động liên tục một giây. Thành viên
đã nhận mở xem hoặc trả lời thì dừng chuyển tiếp. Khách qua đường dẫn không thể làm dừng luồng này.
Mốc 120 giây dùng cho chuyển tiếp tự động. Nút tự gọi người thân luôn sẵn dùng.

## 10. Phân việc tới 07/01/2027

| Ai | Việc | Issue |
|---|---|---|
| Claude (đã làm 21/12) | Mục 3: mức can thiệp web + backend + test; R14–R18; spec này; dữ liệu nháp thủ tục | PR #19 |
| Khánh | Android: mức can thiệp dùng `alert_risk`/`alert_open`; ô Cài đặt nhanh mở `/goi`; đo trên Android 16 thật (vi-VN trên máy, STIR, số ẩn, báo khi đang chia sẻ màn hình API 35) | [Đã triển khai Android, chờ máy thật](evidence.md) |
| Tiến | Web: màn "Làm thủ tục đúng kênh"; kịch bản cuộc gọi video trong `/goi`; xem lại mức can thiệp trên điện thoại thật; tiếp #20 | mới + #20 |
| Minh | Các quyết định ở mục 11; duyệt `procedures.vn.json` và câu trả lời giám khảo | — |

Ai cũng cập nhật cuối ngày ở issue theo dõi: đã làm / đang làm / vướng.

## 11. Cần Minh quyết

1. Mức can thiệp mặc định: giữ **0** (đề xuất, theo luật đồng ý) hay gợi ý mức 1 ngay ở bước lập vòng tin cậy.
2. ~~Có trình diễn "trạm nghe" ở gian không~~ — Minh quyết 21/12: làm app Android nghe trên chính máy (mục 9). Còn quyết: lời cam kết mới trong hồ sơ, khóa ký phát hành APK.
3. Bảo vệ link: có đưa hồ sơ DNS Cloudflare cho iPhone không (chặn không có nút tiếp tục, lệch luật 4); có làm
   VpnService cho Android không; ai liên hệ Chống Lừa Đảo / Quad9 để có dữ liệu `.vn` còn cập nhật.
4. Có thuê/xin ý kiến luật sư về Điều 20 và Điều 38 Luật 91/2025 trước thí điểm 5 gia đình không; ai đứng tên bên chuyển
   dữ liệu khi chưa có pháp nhân; có xin Anthropic không lưu dữ liệu (ZDR) không.
5. Đổi tên tính năng thành "Xác minh cuộc gọi video" và giữ lập trường "không hứa phát hiện deepfake".
