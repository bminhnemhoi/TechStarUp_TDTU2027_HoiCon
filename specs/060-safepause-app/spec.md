# Spec 060 — SafePause chạy thật: web app cài được, dùng được trên iPhone và Android

Người yêu cầu: Minh, 21/12/2026. Nhánh: `feat/safepause-product` (tách từ `tien-collab-dev`).
Tên thương hiệu hiển thị: **SafePause**. Tên gói mã `hoicon` giữ nguyên.

## 1. Mục tiêu

Người lạ cầm iPhone hoặc Android, mở một đường link, **trong 60 giây** kiểm được một tin nhắn thật và hiểu phải làm gì.
Sau khi cài, SafePause có mặt đúng lúc: gõ hai lần vào lưng máy khi đang xem tin trong Zalo, hoặc lúc mở app ngân hàng.

Đạt khi:
| Mã | Tiêu chí | Đo bằng |
|---|---|---|
| SC-1 | Khách chưa đăng ký kiểm được tin chữ; kết quả luật ≤ 1 s, kết quả đầy đủ p95 ≤ 5 s | e2e + đo API |
| SC-2 | Ảnh chụp màn hình được đọc chữ **trên máy**; ảnh không rời điện thoại | kiểm request mạng trong e2e |
| SC-3 | Cài ra màn hình chính iPhone (iOS ≥ 16.4) và Android; mở lại vẫn đăng nhập; trang `/dung` mở được khi mất mạng | e2e WebKit + thử tay trên iPhone 11 Pro Max |
| SC-4 | Phím tắt iOS chạy không cần tài khoản: gõ lưng máy ra kết quả; chữ thô không lên máy chủ (nằm sau dấu `#`, trang tự che rồi mới gửi); khoảng dừng khi mở app ngân hàng không cần mạng | e2e soi request + thử tay |
| SC-5 | Cảnh báo tới người trong vòng tin cậy qua thông báo đẩy hoặc link; họ trả lời, người gửi thấy ngay | e2e hai phiên |
| SC-6 | Tra được trên dữ liệu thật (≥ 400.000 tên miền), mỗi kết luận nêu nguồn | test + câu đếm DB |
| SC-7 | Bộ **tin nhắn Việt thật** (không phải 110 kịch bản tín hiệu thiết bị) chạy với Claude thật: recall ≥ 0,90; báo nhầm ≤ 0,10; chèn lệnh không hạ được mức. Tin lừa đảo ra `unknown` tính là **bỏ sót**. Nửa bộ khóa lại làm tập kiểm, không xem khi chỉnh luật | `python -m hoicon.safepause.evaluate` |
| SC-8 | Không có số điện thoại, số tài khoản, email thô trong log, DB (trừ email tài khoản), hay lời gọi LLM | test + privacy-audit |
| SC-9 | Người thật: 5 gia đình dùng thử có văn bản đồng ý; ghi số lượt, số báo nhầm, thời gian người thân trả lời | Minh tổ chức, trước 07/01 |

## 2. Tự phản biện trước khi xây (grill)

1. **"iPhone có chặn được cuộc gọi lừa đảo như Android không?"** Không. iOS không cho app biết đang gọi với ai hay đọc app khác.
   Không hứa. Dùng ba điểm chạm Apple cho phép: Phím tắt (gõ lưng máy, bảng chia sẻ), tự động hóa "khi mở app ngân hàng",
   và web app có thông báo đẩy.
2. **"Vậy khác gì dán vào ChatGPT?"** (a) có mặt ngay tại chỗ, không phải nhớ ra; (b) đối chiếu dữ liệu thật và nêu nguồn;
   (c) một chạm hỏi người thân; (d) biết bước tiếp theo khi lỡ mất tiền; (e) che số trước khi gửi.
3. **"AI sai thì sao?"** Luật tất định là sàn, AI chỉ nâng. Không bao giờ kết luận "an toàn" trừ khi khớp sổ đăng ký chính thức.
   Câu chữ: "chưa thấy dấu hiệu", kèm việc nên làm. Có nút báo sai, vào hàng chờ admin.
4. **"Khách trả tiền ở đâu?"** Chưa có pháp nhân ⇒ chưa thu tiền thật. Trang giá cho **đăng ký giữ chỗ** (lưu DB, admin thấy).
   Chưa viết thanh toán; làm khi có tài khoản nhận tiền.
5. **"Mất mạng?"** Câu hỏi khi mở app ngân hàng là menu gốc của Phím tắt, trang `/dung` và luật kiểm tin chạy trên máy: cả ba không cần mạng (`/dung` cần Safari đã mở SafePause ít nhất một lần).
6. **"Kẻ gian dùng để dò?"** Hạn mức theo thiết bị, IP và tài khoản; không trả lời "tên miền này chưa bị phát hiện" theo lô.
7. **"Kẻ gian cầm link `/x/…` rồi tự bấm 'không sao'?"** Link công khai chỉ có `scam` và `call_me`. `ok` chỉ dành cho thành viên
   vòng tin cậy đã đăng nhập, và không bao giờ hạ mức cảnh báo.
8. **"Nói 'có mặt đúng lúc' trên iPhone có quá không?"** Có, nếu nói trống. Chỉ nói: "mở app ngân hàng là được hỏi một câu" và
   "gõ lưng máy khi đang xem tin". Số tên miền là độ phủ dữ liệu, không phải bằng chứng hiệu quả với người Việt.

## 3. Phạm vi

**Trong đợt này:** mục 4–8. **Không làm:** đọc SMS, nghe cuộc gọi, Accessibility, app iOS gốc (cần máy Mac và tài khoản
Apple Developer), thu tiền thật khi chưa có pháp nhân, tải nội dung từ URL người dùng gửi (SSRF).

## 4. Kiến trúc

```
iPhone/Android ─ web app (Next.js, PWA) ─┐
   OCR + che số + luật nhanh trên máy    │  /v2/*  (cùng nguồn, Next chuyển tiếp)
iOS Phím tắt ─ mở /app#t=… hoặc /dung ───┤
                                         ▼
FastAPI  hoicon.safepause  ── luật (signals) → tra cứu (threat_domains, threat_indicators, official_domains, RDAP)
                              → Claude Haiku 5.5 qua llm_router (chữ đã che, bọc <untrusted>) → gộp: chỉ nâng
                              → Postgres · thông báo đẩy (VAPID)
```

- Mã mới nằm trọn trong `backend/src/hoicon/safepause/` và tiền tố `/v2`. Không sửa hành vi `/v1` (app Android đang dùng).
- Đường an toàn (`/dung`, luật trên máy) không cần mạng, không LLM.
- Phím tắt iOS không gọi API. Nó mở `/app#t=<chữ>`: phần sau `#` không rời trình duyệt; trang đọc, che số trên máy, rồi xóa khỏi
  thanh địa chỉ bằng `history.replaceState` trước khi làm việc khác. Không có ngoại lệ chữ thô nào.

## 5. Dữ liệu (migration `0016`, một file)

Mọi bảng có tiền tố `sp_`. Khóa chính UUIDv7 (`new_id`), `created_at timestamptz default now()`.

| Bảng | Cột chính | Ghi chú |
|---|---|---|
| `sp_users` | `email citext-like (lower) unique`, `password_hash`, `display_name`, `role user\|admin`, `plan free\|family`, `status active\|blocked\|deleted`, `large_text bool`, `save_history bool default true`, `last_login_at` | email là dữ liệu cá nhân duy nhất ở dạng rõ |
| `sp_sessions` | `user_id`, `token_hash sha256 unique`, `expires_at`, `user_agent_family`, `revoked_at` | cookie chứa token ngẫu nhiên 32 byte |
| `sp_consents` | `user_id`, `purpose (ai_processing\|history\|push\|research)`, `granted`, `version`, `recorded_at` | chỉ ghi thêm (trigger như bảng `consents`) |
| `sp_circles`, `sp_circle_members` | `owner_id`, `name`; `user_id`, `relation`, `can_receive bool`, `left_at` | quan hệ hai chiều |
| `sp_invites` | `circle_id`, `code_hash`, `expires_at (7 ngày)`, `max_uses`, `used_count`, `revoked_at` | |
| `sp_checks` | `user_id null`, `channel (web\|shortcut\|share)`, `kind (text\|link\|image_text\|qr\|phone\|account)`, `excerpt_masked varchar(400) null`, `level`, `category`, `signals jsonb`, `advice jsonb`, `sources jsonb`, `rule_level`, `ai_level null`, `model`, `latency_ms`, `cost_usd`, `expires_at` | khách: không lưu `excerpt_masked`; thêm `device_hash null` (băm cookie `sp_device`) |
| `sp_alerts` | `check_id null`, `circle_id null`, `from_user null`, `from_device_hash null`, `kind (check\|pause\|help)`, `summary_masked`, `level`, `share_token_hash`, `status (open\|answered\|expired)`, `expires_at` | link người thân không cần tài khoản |
| `sp_alert_replies` | `alert_id`, `responder_user null`, `responder_label`, `decision (scam\|call_me\|ok)`, `note_masked` | `ok` chỉ khi `responder_user` là thành viên vòng tin cậy (CHECK) |
| `sp_push_subs` | `user_id`, `endpoint unique`, `p256dh`, `auth`, `platform`, `failed_count`, `disabled_at` | |
| `sp_pause_events` | `user_id`, `source (ios_automation\|manual\|share)`, `outcome (called\|stopped\|continued\|none)`, `answered jsonb`, `ended_at` | |
| `sp_incidents` | `user_id`, `happened_at`, `amount_vnd null`, `method`, `steps jsonb`, `report_masked text null`, `status` | Giờ vàng |
| `sp_drill_runs` | `user_id null`, `scenario`, `messages jsonb`, `score`, `feedback jsonb`, `ended_at` | luôn `is_drill` |
| `sp_reports` | `user_id null`, `kind (domain\|phone\|account\|wrong_verdict)`, `value_hash`, `value_hint`, `domain null`, `category`, `status (pending\|approved\|rejected)`, `reviewed_by` | duyệt domain ⇒ thêm vào `threat_domains` nguồn `cong_dong` |
| `threat_domains` | `domain pk`, `source`, `category null`, `first_seen`, `last_seen`, `active` | ≥ 400.000 dòng thật |
| `official_domains` | `domain pk`, `org`, `kind (bank\|wallet\|gov\|shop\|telecom\|delivery)`, `source_url`, `checked_at` | sổ đăng ký chính thức |
| `sp_orders`, `sp_leads` | gói, giá, `status (reserved\|awaiting_payment\|paid\|cancelled)`, `ref_code`; tổ chức, người liên hệ, nhu cầu, `status` | |
| `sp_audit` | `actor_id`, `action`, `target`, `detail jsonb` | mọi hành động admin |

Xóa tài khoản: xóa cứng mọi dòng của người dùng trừ `sp_audit` (chỉ còn id). Job/CLI dọn `sp_checks` quá `expires_at` (30 ngày).

## 6. Hợp đồng API `/v2`

Quy ước: JSON; lỗi `{"detail": "<câu tiếng Việt hiển thị được>", "code": "<snake_case>"}`; 422 không lặp lại giá trị.
Phiên: cookie `sp_session` (HttpOnly, SameSite=Lax, Secure ngoài dev, 30 ngày). Lệnh ghi bằng cookie phải cùng nguồn
(dùng lại `require_same_origin`). `level ∈ low|medium|high|critical` + `unknown`.

### Tài khoản
| | |
|---|---|
| `POST /v2/auth/register` | `{email, password (≥ 10 ký tự), display_name, accept_terms: true, ai_processing: bool}` ⇒ 201 `Me` + cookie. Email đã có ⇒ 409 `email_taken` |
| `POST /v2/auth/login` | `{email, password}` ⇒ `Me`. Sai ⇒ 401 `bad_credentials` (cùng thời gian, cùng câu cho email không tồn tại) |
| `POST /v2/auth/logout` `{endpoint?}` · `POST /v2/auth/password` `{current, new}` | đổi mật khẩu thu hồi mọi phiên khác; `endpoint`: gỡ luôn đăng ký thông báo của máy đang thoát (cả khi phiên vừa hết hạn), không ghi rút đồng ý |
| `GET /v2/me` | `Me = {id, email, display_name, role, plan, large_text, save_history, consents: {ai_processing, history, push}, circle: {id, name, members}, unread_alerts}`; chưa đăng nhập ⇒ 401 |
| `PATCH /v2/me` | `{display_name?, large_text?, save_history?, consents?}` |
| `GET /v2/me/export` · `DELETE /v2/me` `{password}` | xuất JSON; xóa tài khoản |

### Hỏi nhanh
`POST /v2/checks` — cho cả khách. Thân:
```json
{"kind": "text|link|image_text|qr|phone|account",
 "text": "chữ ĐÃ CHE trên máy (≤ 4000)",
 "links": ["https://…"],
 "phones": [{"h1": "64 hex", "last3": "482"}],
 "accounts": [{"h1": "64 hex", "last3": "317", "bank": "VCB?"}],
 "channel": "web|share"}
```
`Accept: text/event-stream` ⇒ hai sự kiện: `event: rules` (≤ 1 s) rồi `event: final`; ngược lại trả JSON `final`.
```json
CheckResult {
 "id": "uuid|null", "stage": "rules|final",
 "level": "low|medium|high|critical|unknown", "label": "Rất giống lừa đảo",
 "headline": "một câu ≤ 90 ký tự", "category": "gia_danh_co_quan|viec_nhe|dau_tu|link_gia|app_gia|nguoi_than_gia|bien_lai_gia|trung_thuong|bat_coc_online|lay_lai_tien|khac|null",
 "signals": [{"code": "asks_deposit", "text": "Đòi đặt cọc trước khi nhận việc", "quote": "đoạn chữ đã che|null", "by": "rule|data|ai"}],
 "advice": [{"text": "Đừng chuyển tiền…", "action": "none|call_official|ask_circle|golden_hour|open_official", "href": "…|null"}],
 "sources": [{"name": "Phishing.Database", "url": "https://…", "checked_at": "…"}],
 "ai": {"used": true, "reason": null}, "disclaimer": "Đây là trợ lý AI SafePause…"}
```
Luật gộp: `level = max(rule_level, data_level, ai_level)`; AI không hạ. `low` chỉ khi khớp `official_domains` và không có dấu hiệu;
không dấu hiệu ⇒ `unknown`, nhãn "Chưa đủ để kết luận", câu chính "Khoan chuyển tiền. Gọi lại số chính thức để hỏi."
AI một mình, không có dấu hiệu luật hay dữ liệu ⇒ tối đa `high`.
Hạn mức phần AI: khách 20 lượt/giờ theo cookie `sp_device` (HttpOnly, ngẫu nhiên, 30 ngày; DB chỉ giữ băm), trần 300/giờ/IP vì cả hội
trường dùng chung Wi-Fi; free 60/ngày, family 300/ngày. **Hết hạn mức không chặn**: vẫn trả luật + dữ liệu, `ai.used=false`,
`ai.reason="quota"`. Chỉ trả 429 khi vượt 1.200 lượt/giờ/IP.
`GET /v2/checks?limit&before` · `GET /v2/checks/{id}` · `DELETE /v2/checks/{id}` · `POST /v2/checks/{id}/feedback` `{correct: bool, note?}`.

### Vòng tin cậy và cảnh báo
| | |
|---|---|
| `POST /v2/circle/invites` | ⇒ `{code, url: "/moi/<code>", expires_at}` |
| `GET /v2/invites/{code}` (công khai) | `{circle_name, owner_name}`; `POST /v2/invites/{code}/accept` `{relation}` |
| `PATCH/DELETE /v2/circle/members/{id}` | đổi quan hệ, rời hoặc gỡ |
| `POST /v2/alerts` | **cả khách** (nhận ra bằng `sp_device`). `{check_id?, kind, message?}` ⇒ `{id, share_url: "/x/<token>", delivered: {push: n}}` |
| `GET /v2/alerts` · `GET /v2/alerts/{id}` | kèm `replies`; chỉ người tạo (tài khoản hoặc thiết bị) và vòng tin cậy đọc được. Khách hỏi lại mỗi 3 giây |
| `GET /v2/shared/{token}` · `POST /v2/shared/{token}/reply` (công khai) | `{decision: "scam"\|"call_me", responder_label, note?}`; hết hạn sau 24 giờ. Thành viên đăng nhập trả lời qua `POST /v2/alerts/{id}/reply`, có thêm `ok` |
| `GET /v2/events` | SSE: `alert`, `reply` cho người đang đăng nhập; nhịp `: ping` 20 s |
| `GET /v2/push/key` · `POST /v2/push/subscribe` `{endpoint, keys, resync?}` · `DELETE /v2/push/subscribe` | VAPID. `resync`: máy tự khai lại, 409 `push_off` nếu người dùng đã tắt |

### Khoảng dừng và Phím tắt iOS
| | |
|---|---|
| `POST /v2/pause/events` `{source}` ⇒ `{id}` · `PATCH /v2/pause/events/{id}` | `{outcome, answered}`. Chỉ để thống kê cho người đã đăng nhập; mất mạng thì bỏ qua |

**Phím tắt "Hỏi SafePause"** (gõ lưng máy, bảng chia sẻ): Chụp ảnh màn hình → Trích xuất văn bản → Mã hóa URL → Mở URL
`https://<máy chủ>/app#t=<chữ>&c=shortcut`. Không tài khoản, không token, chia sẻ được bằng một link iCloud.
**Phím tắt "Khoảng dừng"** (tự động hóa khi mở app ngân hàng): Chọn từ menu "Có ai đang giục bác chuyển tiền không?" → "Không": kết thúc,
ở lại app ngân hàng; "Có hoặc không chắc": hiện ngay trong phím tắt câu "Khoan chuyển tiền. Cúp máy, rồi tự gọi lại số chính thức.",
sau đó mới Mở URL `/dung`. Menu và câu nhắc chạy trên máy; `/dung` chỉ mở được khi mất mạng nếu Safari đã từng mở SafePause.
Không lặp, miễn là phím tắt không bao giờ có tác vụ mở lại app ngân hàng. **Cái giá:** rời app ngân hàng rồi quay lại (lấy OTP) thì
bị hỏi lại, nên gọi là "lời nhắc", không gọi là "chặn", và khuyên bật cho người dễ bị nhắm tới. Nhãn đúng trong iOS: "Chạy ngay lập tức".
Lệch đã ghi nhận: menu gốc không có thao tác giữ 3 giây; thao tác đó nằm ở `/dung`. Trang nhận tối đa 2.000 ký tự từ `#t=`, dài hơn thì cắt và báo.
Chưa thử trên máy thật (R6, mục "Phải thử"): menu hiện đè lên app ngân hàng, và phần sau `#` còn nguyên.

### Giờ vàng, diễn tập, tố giác, thương mại
| | |
|---|---|
| `GET /v2/golden/banks` | danh bạ ngân hàng có nguồn và ngày kiểm (`data/safepause/banks.vn.json`; số chính bắt đầu bằng `*` thì nút gọi dùng `hotline_alt`) |
| `POST /v2/golden/incidents` · `PATCH /{id}` · `POST /{id}/report` | đơn trình báo soạn bằng mẫu, AI chỉ sắp câu chữ; ô định danh để trống cho người dùng tự điền |
| `GET /v2/drills` · `POST /v2/drills/runs` `{scenario}` · `POST /v2/drills/runs/{id}/messages` `{text}` · `POST …/finish` | AI đóng vai kẻ gian trong khung diễn tập; mọi phản hồi có `is_drill: true` |
| `POST /v2/reports` | báo tên miền/số/tài khoản |
| `GET /v2/plans` · `POST /v2/orders` `{plan, period}` · `GET /v2/orders/{ref}` | đăng ký giữ chỗ, `payment: null`. Chuỗi VietQR để sau, khi có pháp nhân |
| `POST /v2/leads` | `{org, contact_name, email, segment, message, accept}` |
| `GET /v2/stats/public` | số thật: số tên miền, số lượt kiểm, ngày cập nhật dữ liệu |

### Quản trị (`role=admin`; người khác nhận 404)
`GET /v2/admin/overview` · `GET /v2/admin/users?q&page` · `PATCH /v2/admin/users/{id}` `{status?, plan?, role?}` ·
`GET /v2/admin/checks` (không có chữ người dùng trừ khi họ gửi phản hồi sai) · `GET/PATCH /v2/admin/reports/{id}` ·
`GET/PATCH /v2/admin/orders/{id}` · `GET/PATCH /v2/admin/leads/{id}` · `GET /v2/admin/data-sources` · `GET /v2/admin/audit`.
Admin đầu tiên: `python -m hoicon.ops.make_admin <email>`.

## 7. Giao diện

Tuyến công khai: `/` · `/gia` · `/to-chuc` · `/cai-dat` · `/quyen-rieng-tu` · `/dang-nhap` · `/dang-ky` · `/moi/[code]` · `/x/[token]`.
Ứng dụng: `/app` (Hỏi nhanh là màn đầu) · `/app/vong-tin-cay` · `/app/gio-vang` · `/app/dien-tap` · `/app/lich-su` · `/app/cai-dat`.
Dừng: `/dung`. Quản trị: `/admin/*`.
Nhận diện giữ nguyên bộ đã nộp (khiên tách đôi, mực `#14273F`, giấy `#FBF8F3`, cam `#C4561D`, Source Serif 4 + Be Vietnam Pro).
Chuyển động mang nghĩa: hai nửa khiên mở ra khi đang kiểm, khép lại khi có kết luận; tôn trọng `prefers-reduced-motion`.
Chuẩn người lớn tuổi (CLAUDE.md luật 15) áp dụng cho `/dung`, `/x/[token]`, **màn kết quả ở `/app`** (tối đa 2 nút chính) và chế độ chữ lớn.

## 8. An toàn và riêng tư

- Chữ gửi LLM luôn qua `mask_text`, bọc `<untrusted>`, không vào system prompt. Không có đồng ý `ai_processing` ⇒ chỉ chạy luật.
  Khách: hiện câu thông báo ngay cạnh nút trước khi gửi, có lựa chọn "chỉ dùng luật".
- Không log thân yêu cầu. Không tải URL người dùng gửi. Token, mã mời, mã link chỉ lưu băm.
- Mật khẩu: scrypt (`hashlib`), muối 16 byte, so sánh hằng thời gian; khóa 15 phút sau 8 lần sai/email+IP.
- Trần chi tiêu LLM theo ngày dùng lại `llm_router`.

## 9. Thứ tự làm

**Nhóm A, cần chạy chắc trước 22/12 (gian trưng bày), đều dùng được khi chưa có tài khoản:** máy kiểm + dữ liệu thật · `/app` hỏi nhanh ·
hỏi người thân bằng link `/x` · `/dung` khi mất mạng · trang chủ · `/cai-dat` với hai phím tắt · HTTPS để iPhone cài được.
**Nhóm B:** tài khoản, lịch sử, vòng tin cậy, thông báo đẩy, SSE · Giờ vàng · giá, tổ chức, giữ chỗ · quản trị.
**Nhóm C, trước 07/01:** diễn tập với AI · đo tập khóa · rà soát bảo mật và trải nghiệm vòng hai · 5 gia đình dùng thử.

Phản biện 21/12 đề nghị bỏ quản trị và đơn giữ chỗ khỏi đợt này. Không nhận: Minh yêu cầu rõ hai phần đó; chúng nằm ở nhóm B.
