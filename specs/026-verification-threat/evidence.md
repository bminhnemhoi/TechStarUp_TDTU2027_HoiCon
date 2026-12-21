# Bằng chứng nghiệm thu Spec 026: Tác tử xác minh, tra cứu E10 & danh sách đe dọa trên máy

## 21/12/2026 · P2-11

### Bảo vệ đường link

- Redmi Android 16, bản `SafePause-0.3.0-BaoVeToiDa.apk`. Đã đối chiếu APK sau cài. Một lần bấm “Đồng ý và bật” trên máy đã cấp quyền VPN mở cả hai lớp lọc. Truy vấn tên miền thử `isitblocked.org` bị chặn, bộ đếm tăng lên 1 và xuất hiện thông báo 8702. Nút “Quay lại” nằm dưới cùng. Không đổi trình duyệt hay DNS riêng của máy.

- Thử lại trên Redmi khi Chrome dùng DNS hệ thống. Bấm link thử Quad9 trong Chrome làm tổng số truy vấn chặn tăng từ 24 lên 36 và cập nhật thông báo. Example.org và CellphoneS tải bình thường, tổng vẫn 36. Link giả mạo VNeID tăng tổng lên 48, số lượt chặn riêng của Quad9 giữ nguyên ở 24. Lượt thử dùng địa chỉ kiểm thử vô hại.

- Bản Quad9 trên Redmi Note 13 Pro (Android 16). APK cài đè khớp từng byte với bản build. 344 bài app và 81 bài rules đạt, lint demo 0 lỗi và 18 cảnh báo. Không ghi nhận crash hay ANR của SafePause trong lượt thử.
- Bấm link thử đuôi APK trong Telegram Saved Messages và mở tên miền giả lập VNeID qua Android đều bị chặn. Trang chủ CellphoneS mở bằng Chrome. Với Example.org, đã xem được văn bản và thử chờ xác nhận rồi mở Chrome.
- Khi Chrome dùng DNS hệ thống, bấm link chuyển hướng đến [tên miền kiểm tra của Quad9](https://docs.quad9.net/FAQs/) làm số truy vấn bị Quad9 lọc tăng từ 0 lên 12 và có thông báo 8702 của SafePause. Trang Example.org tải được, mức chặn giữ nguyên. Thử tên miền giả lập dạng VNeID làm tổng số truy vấn bị chặn tăng lên 24, trong đó Quad9 vẫn là 12. Đây là số truy vấn DNS, không phải số trang.
- Sau khi khôi phục DNS bảo mật Google của Chrome, VPN cục bộ và Quad9 vẫn hoạt động cho truy vấn qua DNS hệ thống. Đã ghi nhận một lần dùng DNS mạng dự phòng. Không suy rộng kết quả thử trong Chrome sang cấu hình DNS bảo mật tùy chỉnh.

- Redmi Note 13 Pro, Android 16, bản VerifiedLinks. Khi nhận VIEW trực tiếp, trang chủ HTTPS CellphoneS chuyển sang Chrome. Link có truy vấn hiện chế độ đọc và lựa chọn mở Chrome sau 3 giây. Đã thử xác nhận mở `example.org`. Đường dẫn thử đuôi APK trên cùng miền CellphoneS bị chặn, không có nút mở tiếp.
- Với DNS hệ thống Tự động và VPN hoạt động, tên miền giả lập làm bộ đếm chặn tăng từ 0 lên 1 và tạo thông báo 8702. CellphoneS, Example và IANA đều phân giải được. Khi thử Chrome trước khi cài bản cập nhật, DNS bảo mật tùy chỉnh đã bỏ qua bộ lọc. Tạm tắt DNS bảo mật giúp bộ lọc nhận truy vấn. Đã khôi phục cấu hình Chrome. Bộ đếm tính truy vấn, không phải số trang.
- Gradle đạt 342 bài app, 81 bài rules, không bỏ qua. Lint demo có 0 lỗi và 18 cảnh báo.

- [Hướng dẫn và giới hạn](../../docs/setup/LINK-GUARD.md). Trên máy ảo API 34, Android cho chọn HỏiCon làm trình xử lý mặc định. VIEW không chỉ định gói chuyển vào ứng dụng. Kiểm tra tên miền giả mạo `vneid.gov.vn.invalid`, thông báo chặn, truy vấn DNS cho `example.org`, chuyển trang chủ TDTU sang trình duyệt có sẵn. Đã xem ảnh cảnh báo ở cỡ chữ 100% và 200%. Tải thành công chỉ mục gồm 244.115 tên miền.
- Trên Redmi Android 16, phiên kiểm tra đầu nhận VIEW từ Android, chặn địa chỉ giả mạo và chuyển trang chủ TDTU sang Chrome. Phát hiện DNS riêng theo tên máy chủ làm gián đoạn phân giải tên miền khi bật bộ lọc. Đã khôi phục Chrome và kết nối, thêm kiểm tra từ chối bật VPN khi có xung đột và ngắt đường hầm trực tiếp khi yêu cầu dừng.
- 15 kiểm thử mới cho khung UDP DNS, chính sách mở link, danh sách chặn và xem văn bản. Kiểm tra quyền riêng tư trên DB thử với `privacy_report --strict-db` không phát hiện chuỗi số điện thoại thô trong các cột được quét. Gitleaks không báo bí mật trong hai thư mục linkguard.

### VietQR và tra cứu thủ công

Khi tra địa chỉ hư cấu `abc.invalid` trên SafePause, màn kết quả hiện “Chưa đủ dữ liệu” và nút “Mở trong môi trường an toàn”. Không dùng thông tin cá nhân để kiểm tra và không mở tên miền lừa đảo thật.

Kiểm tra giao diện API 34 bằng mã hư cấu từ `VietQrParserTest`, truyền vào `LookupModel.onScanned` trong bản debug tạm.
Ảnh ở cỡ chữ 100% và 200% hiển thị đúng ngân hàng, ba số cuối, số tiền và tên ghi trên mã. Ở 200%, cuộn để xem
lời nhắc và hai nút Nghe lại, Chi tiết. Hỏi con và Xong luôn hiện. Lượt này chưa kiểm tra camera hay máy thật.
Các kết quả trên Android 16 bên dưới là kết quả của bản trước.

Đợt kiểm thử bổ sung dùng danh mục [nguồn Việt Nam](../../docs/setup/VN-SOURCES.md). Kiểm thử bao gồm mã không có tên, trùng BIN, sai loại dịch vụ, sai tiền tệ, quốc gia hoặc cấu trúc dù CRC đúng, không giữ số đầy đủ và nhận diện giả mạo tên miền dịch vụ công. Chưa có dữ liệu kết luận chủ tài khoản hoặc tài khoản lừa đảo.

Qua HTTPS cục bộ trên điện thoại thật Android 16, `https://tdtu.edu.vn/` hiện đúng trang chủ chính thức, `https://abc.invalid/` chưa đủ dữ liệu, `http://abc.invalid/` đáng ngờ, `https://abc.invalid/app.apk` nguy hiểm. Số hư cấu `unknown_caller` trả về chưa có thông tin. Các ca này nhập qua ô kiểm tra, chưa kiểm tra bằng camera. Khi gõ `example`, bàn phím tiếng Việt đã thêm dấu, dịch vụ nhận tên miền Punycode và cảnh báo ký tự lạ. Không tự sửa lại tên miền trong app.

Kiểm thử tích hợp tệp đã duyệt trên cơ sở dữ liệu thử riêng xác nhận tra được chỉ báo sau khi ghi và lưu HMAC, bucket mã hóa. Khi chạy song song với build trên Mac, lượt đo p95 144,69 ms vượt ngưỡng 100 ms. Đo độc lập lại với 200 lượt truy vấn được 4,46 ms. Đây là thời gian tra cứu DB, không tính thời gian truyền giữa các máy.

Kiểm tra tại Mac ghi nhận 44.191 mục hợp lệ từ AI Number Blocklist, không có đầu +84 ở lần lấy này. Khi tra cứu thủ công, kết quả khớp cuộc gọi tự động vẫn là `unknown`. Không dùng nguồn này để tự gắn cờ cuộc gọi hay khẳng định số an toàn. Tách riêng [nguồn đã kiểm duyệt](../../docs/setup/VPS-DEPLOYMENT.md) để đưa chỉ báo vào tập đồng bộ của Android. Chưa có nguồn Việt Nam thật đã được duyệt.

- **Trạng thái (18/10/2026)**: Làn B (server, T001–T019) và Làn A (Android, T020–T027) đã xong và đã gộp vào `tien-collab-dev`;
  18/10 Làn A được đối chiếu lại với mã, hoàn thiện (màn đồng ý hiện đủ câu đã băm, sửa 2 vòng review UX) và đo trên AVD
  `hc-api36` nối backend thật (mục "Làn A Android" bên dưới). Giai đoạn Z: T028 đã chạy cả `hc-api36` và `hc-api34`; T029–T031
  chưa làm.
- **Số đo Làn B (máy dev, Postgres 15432, không phải máy thật)**:
  - `pytest` toàn bộ 1501 passed; `ruff check` và `ruff format --check` sạch; `check-spec-trace` 17 spec, 0 lỗi.
  - `hoicon-eval --suite smoke --compare baseline --shared-db-ok`: 20 ca, recall 100%, báo nhầm 0%, vi phạm 0, công khai
    AI 100%, lệch baseline +0,0 điểm %.
  - `POST /v1/lookups` p95 ≈ 14 ms (n = 50, trong tiến trình, `test_lookup_latency_p95`); 25 request đồng thời ⇒ đúng 20
    lọt; `GET /v1/threat-list` 24 lượt/ngày/thiết bị rồi 429.
  - Migration `0007` lên/xuống/lên ổn trên DB dev (kể cả khi sổ đồng ý đã có dòng `lookups`).
- **ADR-011** (bucket k-ẩn danh): ~~Đề xuất, chờ Tiến chấp nhận~~ → **Chấp nhận 18/10/2026** (Tiến; ghi vào ADR và commit 22/10/2026). ADR-006 có dòng "Sửa đổi bởi ADR-011".
- **Môi trường dự kiến**:
  - Linux CachyOS, Postgres dev trên Docker (cổng 15432), uvicorn trên localhost.
  - AVD `hc-api36` và `hc-api34` (`sdk_gphone64`).
  - Android build bằng JBR của Android Studio.
- **Nguồn số**: máy dev và máy ảo; máy ảo ≠ máy thật. Chưa có số đo trên máy thật vì Play Console/Firebase (P0-08) còn
  chặn.

## Kết quả theo tiêu chí

| Tiêu chí | Ngưỡng | Cách đo | Kết quả | Trạng thái |
|---|---|---|---|---|
| SC-001 độ trễ tra cứu | API p95 ≤ 300 ms (n ≥ 50); E10 bấm → kết quả p95 ≤ 2 s (AVD 36) | `test_api_lookups.py` (đo thời gian) + log mốc `lookup_tapped` → `lookup_result` trên AVD (T026) | API: xem trên. E10 trên AVD nối backend thật: n = 10 lần, 504–521 ms (cả 10 lần ≤ 2 s). Mất mạng (bucket trên máy): 5–17 ms (n = 5). **Lưu ý:** 10/10 lần cùng ≈ 505 ms, đều một cách đáng ngờ; chưa tìm ra nguồn của "sàn" 500 ms (không thấy `delay`/`sleep` ở app hay ở đường `/v1/lookups`), nên đây là số máy ảo, không dùng làm cam kết | ĐẠT (máy ảo) |
| SC-002 riêng tư | 0 SĐT thô / h1 / URL trong DB, jobs, `agent_steps`, log; `threat-list` chỉ có bucket; chỉ lưu `bucket_enc`; ≥ 80 số/bucket ở b = 22 | quét DB + `caplog` (T013, T015, T018) + phép tính ở plan D1 + `security-privacy-reviewer` (T030) | chưa chạy | CHƯA ĐO |
| SC-003 kết luận & nâng mức | bảng plan §4 đúng 100%; phone không `safe`; mức không giảm, ≥ `rule_floor`; eval smoke ≥ baseline, 0 vi phạm, công khai AI 100% | `test_verification_rules.py`, `test_graph_verification.py`, `test_incident_service.py`, `hoicon-eval smoke --compare baseline` | chưa chạy | CHƯA ĐO |
| SC-004 ngoại tuyến | tra bucket p99 ≤ 5 ms / 100.000 bucket; đồng bộ lần 2 ⇒ 304; khớp nhầm trong ±30% của `N/2^b` | `:rules:test` (T020), `test_threat_list.py` (T015), E2E `fake_police` API 36 + 34 (T028) | `:rules:test` 81 test xanh (p99 ≈ 0,00025 ms); đồng bộ thật trên AVD: lần đầu 200, lần sau `since=` 304, bản mới 200. `fake_police` hc-api36: 10/10 hiện SafePause (phát hiện p50/p95 354/488 ms, SafePause p50/p95 508/614 ms). Số **chỉ có trong danh sách đồng bộ từ máy chủ** (không nằm trong h1 cứng của bản debug) cho SafePause "Rất cần cẩn thận" (CRITICAL) và máy chủ ghi `R1 critical`. hc-api34 (mã cuối): `fake_police` 10/10, SafePause p50/p95 674/725 ms ⇒ ĐẠT (lần chạy đầu sau khi khởi động có 1 lần UI-tree trượt, chạy lại đạt); chưa lặp kiểm "số chỉ có trong danh sách" trên hc-api34 | ĐẠT (máy ảo) |
| SC-005 E10 | 10 ảnh (5 trạng thái × 100%/200%); ≥ 20sp, ≥ 64dp, ≥ 7:1, công khai AI được đọc to; reviewer không còn mục chặn | ảnh ở `~/hoicon-evidence/026-verification-threat/` + `ux-elder-reviewer` (T026) | 10 ảnh trạng thái (nguy hiểm, cảnh báo, chưa có thông tin, mất mạng có/không trong danh sách × 100%/200%) + đồng ý ×2 + nhập ×3 ở `w1/`, chụp trên backend thật; `ux-elder-reviewer` lượt 2: **0 High**; 2 Medium đã sửa và chụp lại; còn 5 Low (bên dưới). Ảnh "an toàn" chỉ là bản xem trước (ảnh cũ ở `shots/`). Chưa đo tương phản trên ảnh, chưa thử TalkBack/giọng đọc thật | ĐẠT (máy ảo) |
| SC-006 chống lạm dụng | 429 đúng ngưỡng (kể cả 25 request đồng thời ⇒ 20 lọt); 403 khi chưa đồng ý; 404 nhà khác; ≤ 1 tin bằng chứng/sự cố; `threat-list` ≤ 24/ngày | `test_api_lookups.py`, `test_threat_list.py`, `test_graph_verification.py` | chưa chạy | CHƯA ĐO |

## Lệnh đã chạy

| Lệnh | Kết quả |
|---|---|
| `python3 scripts/check-spec-trace.py` (sau khi tạo bộ spec) | xem báo cáo phiên 16/10/2026 |

## Review độc lập

`security-privacy-reviewer` (server, 16/10/2026): 0 Critical, 0 High, 6 Medium, 8 Low. Đã sửa (test đỏ trước):
- #1 parser URL lệch trình duyệt (`\`, userinfo, `.apk` trong truy vấn); #2 khóa job `evidence` giờ theo `verification_id`;
- #4 dựng ảnh chụp: single-flight + giải mã ngoài event loop; #8 thiết bị chỉ gắn tra cứu vào sự cố CỦA mình;
- #10 lỗi 5xx của `threat-list` không tốn lượt ngày; #11 node `verification` không gọi `raise_level` với mức `none`.

Để lại, cần Tiến quyết (đã ghi ở ADR-011 / DATA-MODEL / API):
- #3 job xóa theo hạn + xóa khi rút đồng ý `lookups` (nợ P2-20); #5/#6 k-ẩn danh chỉ là ước tính, khóa `bucket_enc` dùng
  chung `HOICON_DATA_KEY` với `chat_id` (cân nhắc khóa riêng/HKDF); #7 người giám hộ chưa có đường ghi đồng ý `lookups`
  (403, spec 023/027); #9 `HOICON_ENV` mặc định `dev`; #12–#14 (last3 do client khai, thiếu `is_drill`/vết kiểm toán
  `raise_level`, vài CHECK/chỉ mục `(family_id, at)`).
- Lỗ hổng còn lại của #2: lần tra `dangerous` ĐẦU TIÊN rơi vào lúc đồ thị chưa tới `await_guardian` vẫn có thể không
  sinh tin `evidence` nếu không có lần tra nguy hiểm sau đó.

`ux-elder-reviewer` cho E10 đã chạy 2 lượt ở Làn A (xem mục "Làn A Android"); lượt đọc lại của reviewer cho các sửa của làn B vẫn chưa có.

## Làn A Android (T020–T027, đối chiếu và hoàn thiện 18/10/2026)

Đối chiếu từng task với mã thật rồi chạy lệnh Verify của task đó; chỉ tick khi xanh. Cổng cuối: `:rules:test` 81 + `:app:testDebugUnitTest` 248
test, 0 lỗi; `:app:lintDebug`, `:app:assembleDebug` xanh; `gitleaks dir --config .gitleaks.toml apps/android specs` sạch.

| Task | Mã | Verify đã chạy |
|---|---|---|
| T020 | `rules/.../ThreatBucketIndex.kt` + `ThreatBucketIndexTest` | `:rules:test` xanh (81) |
| T021 | Room v2, `Migration(1,2)`, `schemas/…/2.json`, `SentinelMigrationTest` (androidTest) | unit xanh + `:app:connectedDebugAndroidTest` trên hc-api36: 1/1 (outbox còn nguyên sau 1→2) |
| T022 | `ThreatSyncer`, `ThreatSyncWorker`, `LocalLists.isFlagged` dùng chỉ mục | unit xanh; đồng bộ thật trên AVD 200 → 304 → 200 |
| T023 | `LookupApiClient`, `UrlSanitizer` | unit xanh (`LookupApiClientTest`…) |
| T024 | mục đích `lookups`: chuỗi, hash ghim, màn đồng ý đúng lúc | unit xanh; **sửa 18/10:** `lookups_consent_summary` ("…có thể báo cho con bác biết") được băm vào sổ nhưng KHÔNG hiện trên màn (reviewer đánh High); nay hiện, kèm `LookupDisclosureTest` (mọi chuỗi `lookups_consent_*` của `ConsentTexts` phải có trên màn; đã thử đột biến: bỏ dòng ⇒ test đỏ) |
| T025 | `LookupScreen`/`LookupResultScreen`/`LookupActivity` + nút ở E6 | `:app:testDebugUnitTest :app:lintDebug :app:assembleDebug` xanh |
| T026 | ảnh E10 100%/200% + reviewer | ≥ 10 ảnh ở `w1/`; reviewer lượt 2 không còn High |
| T027 | `VietQrParser`, Google Code Scanner 16.1.0, "Dán đường link" | unit xanh; `grep -c "android.permission.CAMERA"` manifest = 0 |

**Sửa theo review UX (lượt 1 → 2):** màn nhập không tự mở bàn phím (tiêu đề, hướng dẫn, "Quay lại" thấy ngay ở 200%); nút Dán/Quét vào
phần cuộn; bàn phím số; ô nhập ≥ 64dp, nhãn gắn vào ô cho TalkBack; chỉ câu "Đây là trợ lý AI HỏiCon." in đậm và đứng đầu,
phần "Kết quả chỉ để tham khảo…" xuống sau câu hành động; câu hành động rút gọn, ghi "(OTP)"; bỏ câu phủ định lồng nhau
("chưa có trong danh sách không có nghĩa là an toàn") bằng câu khẳng định; nhãn nút canh giữa.
**Còn lại (Low, để theo dõi):** tiêu đề chồng đồng hồ khi cuộn với bàn phím mở; "kiểm tra lại khi có mạng" không có nút riêng;
câu phản hồi sau "Hỏi con" chưa chụp; lý do máy chủ có thể còn chữ "OTP" trần (làn B); ảnh "an toàn" cần chụp lại trước khi bật;
màn nhập không đọc to.

**Chưa kiểm:** quét QR thật (máy ảo không quét được; chỉ có test JVM); TalkBack/giọng đọc; hc-api29; máy thật;
phần cuộn của màn đồng ý (thẻ 2–3); màn lỗi/hết lượt.

## Review bảo mật lượt 2 — T029/T030 (18/10/2026, nhánh `feat/w1-server`)

- **T029** `bash scripts/gen-api-client.sh && pnpm --dir apps/web typecheck`: client sinh lại sạch (sau khi thêm mã 503 của
  `threat-list` vào OpenAPI), typecheck xanh. `docs/API.md`, `DATA-MODEL.md`, `AGENTS.md`, `DESIGN-SYSTEM.md` đã có nội dung 026 từ trước;
  `API.md` được cập nhật cho 3 thay đổi dưới đây. Chưa sửa `DATA-MODEL.md` §6 (còn dòng cũ "chưa có job retention" — ngoài quyền của lượt này).
- **T030** `security-privacy-reviewer` đọc mã server 026 (chỉ đọc, không chạy test): **0 Critical, 0 High, 3 Medium, 14 Low**.
  8 mục đối chiếu đều ĐẠT: PII (không số thô/h1/URL trong DB/log/job/trace), `bucket_enc` (nonce ngẫu nhiên mỗi lần, AAD gắn `value_hmac`),
  đồng ý `lookups` đọc DB mỗi lần, IDOR, nâng mức chỉ qua `raise_level`, MCP `threat` (Caddy chặn `/mcp*`).
- **Đã sửa 3 Medium (test viết cùng lúc):**
  - **#1 dò danh sách đe dọa qua `/v1/lookups`**: thêm trần cuộn 30 ngày — thiết bị 600, người giám hộ 600, cả gia đình 3.000 (dòng
    `actor = system` không tính). Ngưỡng là con số tôi chọn (≈ 10 lần cách dùng thật), **Tiến cần xác nhận**. Chưa giới hạn theo IP:
    Caddy chuẩn không có `rate_limit`. Phản hồi vẫn có `confidence` và tên nguồn (đổi cần đổi hợp đồng `docs/schemas`, ngoài quyền).
  - **#2 giải mã `bucket_enc` hỏng**: hỏng toàn bộ, hoặc ≥ 3 dòng và > 5% ⇒ `threat-list` trả 503, không đệm, không tốn lượt ngày
    (trước đó phát ảnh chụp RỖNG hợp lệ, máy sẽ thay danh sách tốt bằng nó). Vài dòng lẻ vẫn chỉ bị bỏ qua.
  - **#3 rút đồng ý `lookups`**: trong cùng giao dịch ghi sổ đồng ý, các lượt tra cứu của thiết bị người đó mất `subject_hmac` (64 số 0),
    `last3`, `sources`, `list_version`; GIỮ dòng để làm sổ đếm hạn mức (xóa hẳn thì rút rồi cấp lại thành cách đặt lại hạn mức).
- **Kết quả test:** `test_api_lookups.py` + `test_threat_list.py` 104 passed (mới: 4 trần 30 ngày, 4 làm sạch khi rút đồng ý,
  11 ngưỡng giải mã + 3 qua endpoint). Hạn mức giờ/ngày hiện có vẫn xanh.
- **14 Low để lại** (ghi lại để Tiến quyết, không sửa trong lượt này): k-ẩn danh chỉ đúng với dải di động (#4); `bucket_bits` 23–24 làm k
  tụt dưới 80 mà không cảnh báo (#5); `bucket_enc` dùng chung khóa với `chat_id` (#6); người giám hộ dùng chung trần gia đình 200/ngày (#7);
  yêu cầu bị từ chối không tính hạn mức (#8); hạn mức `threat-list` đếm trong bộ nhớ (#9); máy chủ chưa kiểm (phiên bản, sha256) văn bản đồng ý (#10);
  `verifications` thiếu `is_drill` và chỉ mục `(family_id, at)` (#11); `.gitignore` chưa chặn tệp seed thật có h1 (#12); tài liệu cũ (#13);
  `unflag` chưa xóa đệm 5 phút (#14); heuristic URL `thue`/`%252E` (#15); đường người giám hộ chết vì chưa có đường ghi đồng ý (#16);
  số `0912345678` trong test (#17).
- **ADR-011:** reviewer đánh giá, **không chấp nhận hộ** (chờ Tiến). Điều kiện đề nghị nếu chấp nhận: ghi rõ k chỉ cho dải di động, guardrail
  `bucket_bits`, tách khóa/HKDF, trần 30 ngày (đã làm), cập nhật DPIA (đã làm ở spec 011).
- Chưa có reviewer đọc lại các bản sửa trên. T031 (bộ kiểm đủ, gồm Android + máy ảo) vẫn thuộc người tích hợp.

## Còn mở (không đánh ☑)

- Số đo trên máy thật cho E10 và cho `onScreenCall` với bucket.
- Duyệt mở rộng danh mục ngoài 14 địa chỉ trang chủ đã đối chiếu. Chưa áp dụng kết luận xanh cho tổng đài.
- Tra cứu số tài khoản (`kind=account`): chưa có nguồn dữ liệu.
- Trạng thái `verifying`/`rescore` chưa được dùng; phải sửa `decided_state` trước.

## Wave 3 (22/10/2026) — T032: bỏ chuỗi giống số điện thoại khỏi mã sản phẩm

`LookupChecker.kt:37` và `PiiMasker.kt:14`: hai chú thích có ví dụ dạng số điện thoại ⇒ mô tả bằng lời, không đổi hành vi. Verify: lệnh `grep -rnE` của task không còn kết quả (trước khi sửa: 2 dòng);
`gradlew :rules:test :app:testDebugUnitTest :app:lintDebug :app:assembleDebug` xanh. Tick T032.

## Lượt 8 — T031 phần backend/web (làn B, 24/10/2026) — phần [A] chờ làn A

- **Phần B đạt**: pytest 2932 passed / 22 skipped; ruff check + format sạch; eval smoke so baseline không lệch (20 ca, recall 100%, báo nhầm 0%, vi phạm 0); gitleaks `backend/src`, `backend/tests`, `docs/schemas` (1 dương tính giả đã biết: sha256 chuỗi rỗng trong fixture "invalid"), `docs/adr`, `specs/026-verification-threat` sạch; `check-spec-trace` 0 lỗi.
- **Chưa làm (làn A)**: `$GRADLE :rules:test :app:testDebugUnitTest :app:lintDebug :app:assembleDebug`; gitleaks `apps/android/app/src`, `apps/android/rules/src`. **T031 CHƯA TICK.**

## Lượt 9 — T031 phần [A] (làn A, 24/10/2026)

- gradlew :rules:test :app:testDebugUnitTest :app:lintDebug :app:assembleDebug (nhánh feat/w9-android, 685ce92) xanh; gitleaks apps/android/app/src + apps/android/rules/src sạch; `docs/schemas` vẫn 1 dương tính giả đã biết (sha256 chuỗi rỗng trong fixture `device_me.v1.invalid.json`, `--redact`); `check-spec-trace` 25 spec 0 lỗi. Cùng phần B ở lượt 8 ⇒ **T031 ĐẠT, tick.** (ROADMAP do Opus.)

## P2-11 · T033 · 20/12/2026

- Máy chủ demo trên Mac nạp và đọc lại từ đĩa 41.398 khóa URL PhishTank (bản `0d09acb4ccdb7e5a`)
  và 244.012 tên miền PhishDestroy Primary (bản `d1b08d8ab0924906`). Đây là số mục toàn cầu tại lần tải thử.
  Không mở trang nào trong danh sách. Sau khi khởi động lại, `/readyz` trả 200, DB hoạt động, Zalo giả lập.
- 10 kiểm thử nguồn đạt. 202 kiểm thử quy tắc xác minh, API tra cứu, đồ thị xác minh và hợp đồng đạt trên
  PostgreSQL thử nghiệm riêng. Dữ liệu hư cấu bao gồm link nhập tay và QR, kiểm tra nguồn và phiên bản,
  nâng mức sự cố, lỗi tải, dữ liệu cũ, bản lưu hỏng và tắt đồng bộ. Hook `guard-privacy` đạt trên 4 tệp mã sản phẩm.
- Đo riêng `verify_url` khi hai danh sách nằm trong RAM, 100 lượt làm nóng và 10.000 URL hư cấu khác nhau
  không khớp danh sách. p95 trên Mac là 0,0413 ms. Phép đo không bao gồm mạng, DB hay hiển thị trên Android.
- Toàn bộ backend có 3.019 bài đạt và 1 bài lỗi ở lần chạy đầu. Bài kiểm tra khôi phục cần ít nhất
  ba khối trong bản sao lưu, nhưng DB thử chỉ tạo được hai. Thêm tạm 3 MiB dữ liệu ngẫu nhiên vào DB thử,
  chạy lại nguyên tệp `tests/integration/test_backup_restore.py` được 39/39 đạt, đã xóa mẫu tạm.
  Không sửa mã sao lưu hoặc bài kiểm thử đó. Ruff kiểm tra và định dạng đều đạt.

## P2-11 · T034 · Đối chiếu trang chủ và kiểm tra trên Android ngày 20/12/2026

Điện thoại Android 16 đã cài đè APK mới. Đối chiếu ảnh màn hình với kết quả trên máy chủ cho bốn lượt nhập
tay. Cả bốn lượt đều có `is_demo=false`. Hai địa chỉ đầu dùng tên miền dành cho ví dụ và được phân loại
bằng quy tắc, không phải bằng cách gắn nhãn trước cho các địa chỉ đó.

| Đầu vào | Kết luận | Bằng chứng |
|---|---|---|
| `https://files.example/update.apk` | Đỏ, nguy hiểm | Đường dẫn kết thúc bằng đuôi tệp cài đặt |
| `https://vietcombank-xacthuc.example/` | Cam, đáng ngờ | Tên miền lạ có tên ngân hàng |
| `https://tdtu.edu.vn/` | Xanh, đúng trang chủ | Nguồn Trường Đại học Tôn Đức Thắng |
| `https://example.com/` | Xám, chưa đủ dữ liệu | Không có tín hiệu kết luận |

- Đã chạy 210 kiểm thử Python và 385 kiểm thử Android. Lint không báo lỗi, mỗi cấu hình còn 17 cảnh báo.
- Đã kiểm tra QR bằng bộ giải mã độc lập, kiểm thử bộ phân loại Android và API với `via=qr`.
  Chưa đưa bốn mã vào camera vật lý của điện thoại.
- Danh mục được đối chiếu từ trang chủ HTTPS của từng đơn vị. Khi cập nhật, mở riêng từng địa chỉ,
  kiểm tra lại chủ thể và đích chuyển hướng, cập nhật `REGISTRY_VERSION` rồi chạy kiểm thử. Không suy rộng ra tên miền con.
- Trang chủ khớp chỉ xác nhận địa chỉ. Cảnh báo danh sách, tệp cài đặt và thông tin đăng nhập được ưu tiên.
  Địa chỉ có tham số hoặc mảnh không được chuyển thành trang chủ hợp lệ sau khi lược bỏ dữ liệu.

### Nguồn danh mục

- [Cổng Thông tin điện tử Chính phủ · chinhphu.vn](https://chinhphu.vn/)
- [Bộ Công an · bocongan.gov.vn](https://bocongan.gov.vn/)
- [Trường Đại học Tôn Đức Thắng · tdtu.edu.vn](https://tdtu.edu.vn/)
- [Trường Đại học Tôn Đức Thắng · www.tdtu.edu.vn](https://www.tdtu.edu.vn/)
- [Vietcombank · www.vietcombank.com.vn](https://www.vietcombank.com.vn/)
- [Vietcombank · vietcombank.com.vn](https://vietcombank.com.vn/)
- [Agribank · www.agribank.com.vn](https://www.agribank.com.vn/)
- [BIDV · bidv.com.vn](https://bidv.com.vn/)
- [BIDV · www.bidv.com.vn](https://www.bidv.com.vn/)
- [VietinBank · www.vietinbank.vn](https://www.vietinbank.vn/)
- [MB Bank · www.mbbank.com.vn](https://www.mbbank.com.vn/)
- [Techcombank · techcombank.com](https://techcombank.com/)
- [Google · google.com](https://google.com/)
- [Google · www.google.com](https://www.google.com/)
