# Design system HỏiCon

> Trạng thái: **v1** (P1-05, spec [`specs/010-design-system/`](../specs/010-design-system/), 15/10/2026).
> **File này thắng mọi gợi ý của plugin thiết kế** (đầu ra `ui-ux-pro-max` chỉ để tham khảo: `design-system/hoicon/MASTER.md`,
> đối chiếu trong `specs/010-design-system/research.md` R2).

**Nguồn sự thật duy nhất: [`design-system/hoicon/tokens.json`](../design-system/hoicon/tokens.json)** (phiên bản `1.0.0`).
Generator `scripts/gen-design-tokens.py` sinh ra ba tệp — **không sửa tay**:

| Tệp sinh ra | Dùng cho |
|---|---|
| `apps/android/app/src/main/java/vn/hoicon/sentinel/ui/theme/Tokens.kt` | `object HoiConTokens` (màu, cỡ chữ, kích thước, chuyển động); `Color.kt`/`Type.kt` là bí danh |
| khối `BEGIN/END design_tokens` trong `apps/android/app/src/main/res/values/colors.xml` | màu cho layout XML của màn dừng an toàn (E7) |
| `apps/web/src/app/tokens.css` | Tailwind v4 `@theme inline` + biến chuyển động |

## Đổi một token (quy trình)

1. Sửa `design-system/hoicon/tokens.json` (cặp chữ/nền mới ⇒ thêm vào `contrast_pairs`).
2. `python3 scripts/gen-design-tokens.py` — từ chối (exit 2) nếu vi phạm luật 15 (chữ thân < 20sp, nhãn nút chính < 24sp hoặc
   không đậm, vùng chạm < 64dp, hex sai, tên khóa sai).
3. `python3 -m unittest discover -s scripts/tests` — in tỷ lệ tương phản từng cặp; chữ < 7:1 hoặc không-phải-chữ < 3:1 ⇒ đỏ.
4. Build (`:app:assembleDebug`, `pnpm --dir apps/web build`) và **chụp ảnh E7 + màn quyền ở 100% và 200%** (AVD `hc-api36`,
   `hc-api34`).
CI chạy `gen-design-tokens.py --check` (quên bước 2 ⇒ đỏ) và unittest.

## Màu thương hiệu (đã chốt)
| Token | Giá trị | Tương phản trên trắng | Dùng |
|---|---|---|---|
| `brand.navy` | `#1F3A5F` | 11,48 | chữ chính, header, nền nút chính |
| `brand.orange` | `#C4561D` | 4,47 | **không phải chữ**: biểu tượng, viền, mảng (≥ 3:1) |
| `brand.orange_text` | `#843410` | 8,47 (trên `surface.muted`: 7,82) | chữ cam |
| `brand.green` | `#1E7B53` | 5,23 | **không phải chữ**: biểu tượng, viền, mảng |
| `brand.green_text` | `#115A3B` | 8,24 (trên `surface.muted`: 7,61) | chữ xanh lá |
| `surface.base` / `surface.muted` | `#FFFFFF` / `#F4F6F9` | — | nền |
| `text.primary` / `text.on_primary` | `#1F3A5F` / `#FFFFFF` | 11,48 | chữ thân / chữ trên nền navy |
| `focus.ring` | `#005FCC` | 5,98 | vòng focus bàn phím/TalkBack |

**Luật chữ trên nền cam/xanh lá:** CLAUDE.md luật 15 viết phẳng "tương phản ≥ 7:1" (chặt hơn WCAG AAA, vốn cho chữ lớn 4,5:1)
⇒ **không có chữ trắng trên nền cam hoặc xanh lá** (4,47:1 và 5,23:1). Nút chính dùng nền navy. Chữ cam/xanh lá dùng biến thể
`*_text`. `brand.orange_text` cũ `#B04A17` (5,47:1) bị thay vì không đạt 7:1.

## Giao diện app SafePause "Khiên ấm" (22/12/2026)
Bản làm lại toàn bộ giao diện app Android theo bản mẫu `docs/design/safepause-app` (PR #32; nhánh `feat/ui-safepause-redesign`).
Màn mới (`ui/sp/*`) dùng `object Sp` và `SpType` trong `apps/android/app/src/main/java/vn/hoicon/sentinel/ui/sp/SpTheme.kt`,
**chưa** sinh từ `tokens.json` (việc còn nợ: đưa các giá trị dưới đây vào `tokens.json` rồi chạy generator). Chỉ giao diện sáng.

| Token (`Sp.`) | Giá trị | Dùng |
|---|---|---|
| `Bg` / `Bg2` / `Card` / `Paper` | `#FFF6F0` / `#FFEDE3` / `#FFE9DD` / `#FFFDFB` | nền màn, nền phụ, thẻ, ô nhập |
| `Ink` / `Ink2` | `#1A1626` / `#5A3E36` | chữ chính / chữ thân |
| `Teal` (+ `TealTop`, `TealEdge`) | `#0A4F46` | nút chính (chữ trắng), câu công khai AI |
| `TealTint` | `#E3F1EE` | nền ô thông tin |
| `Butter` | `#FFE15A` | mảng vui (đã xong, đang bảo vệ), **chỉ chữ `Ink` trên nền này** |
| `Coral` | `#FF6E4F` | **không phải chữ**: chấm, vạch, hình (2,59:1 trên `Bg`) |
| `Low*` / `Mid*` / `High*` | chữ `#13603F` · `#7A4A00` · `#8C2F10` trên nền `#F0F9F4` · `#FFF8E6` · `#FFF7F2` | mức rủi ro, luôn kèm biểu tượng + chữ |
| `Focus` | `#005FCC` | vòng focus |

Tương phản đo được (WCAG, 22/12/2026): `Ink`/`Bg` 16,59 · `Ink2`/`Bg` 9,05 · `Ink2`/`Card` 8,25 · `Teal`/`Bg` 8,87 ·
trắng/`Teal` 9,46 · `Ink`/`Butter` 13,63 · `Teal`/`TealTint` 8,15 · `Low` 7,06 · `Mid` 7,06 · `High` 7,84 — mọi cặp chữ ≥ 7:1.

**Chữ:** tiêu đề, số, nhãn đậm dùng **Nunito** (OFL 1.1, đóng gói trong `res/font`, chạy offline); chữ thân và nút dùng
**Be Vietnam Pro**. Hai cỡ:
- **Màn thường (gọn, Tiến chốt 24/12/2026, khác luật 15, chờ Minh xác nhận):** H1 28sp, H2 22sp, Title 18sp, Label và thân 16sp,
  nút chính 18sp đậm, cao tối thiểu 52dp (nút phụ 48dp). Lý do: app dùng cho cả sinh viên và người trung niên, mỗi màn nên vừa một
  trang, không phải vuốt (đo ở 360 × 640 dp). Chữ vẫn theo cỡ chữ hệ thống, dùng được ở 200%.
- **Màn lúc có cuộc gọi đáng ngờ (`SpUrgent`: màn dừng, trợ lý cuộc gọi, hãy cúp máy, đã báo, người thân trả lời):** giữ luật 15,
  thân 20sp, nút chính 24sp đậm, cao 64dp. Riêng dòng công khai AI 17sp để nằm trên một dòng.
**Giọng chữ:** câu trung tính, không xưng hô; câu công khai AI "Đây là trợ lý AI SafePause." đứng đầu các màn cần.
**Âm thanh:** không màn nào tự đọc, kể cả màn dừng an toàn, cảnh báo link và khi mở từ thông báo; chỉ đọc khi bấm nút "Nghe"
(Tiến chốt 24/12/2026; khác luật 15 và FR-007 của spec 022, chờ Minh xác nhận). TalkBack không đổi.

**Thẻ nhắc (ADR-013, chờ Minh xác nhận):** trường hợp `high` hiện thẻ trên app ngân hàng: tiêu đề 27sp, lý do 20sp, nút 18sp/52dp.
Trường hợp `critical` và "Nghi lừa đảo" giữ toàn màn hình với cỡ `SpUrgent`.

## Màu rủi ro và diễn tập — luôn kèm biểu tượng + chữ
Màu không bao giờ là cách duy nhất báo mức rủi ro (người mù màu, màn nắng): mỗi mức đi với **biểu tượng + từ**. Câu chữ thật
nằm ở `strings.xml`/web, không nằm trong tokens.json; cột cuối chỉ là gợi ý cho spec màn hình.

| Token | `fg` (chữ/biểu tượng) | `bg` (nền nhạt) | `accent` (viền/mảng) | fg/trắng | fg/bg | Biểu tượng gợi ý (Material Symbols) |
|---|---|---|---|---|---|---|
| `risk.low` | `#13603F` | `#F0F9F4` | `#1E7B53` | 7,57 | 7,06 | `verified_user` + "An toàn" |
| `risk.medium` | `#7A4A00` | `#FFF8E6` | `#A66300` | 7,48 | 7,06 | `info` + "Cần để ý" |
| `risk.high` | `#8C2F10` | `#FFF7F2` | `#C4561D` | 8,30 | 7,84 | `warning` + "Nguy cơ cao" |
| `risk.critical` | `#991B1B` | `#FEF2F2` | `#DC2626` | 8,31 | 7,60 | `dangerous` + "Rất nguy hiểm" |
| `drill` | `#4C2A85` | `#F5F0FC` | `#7C4DBA` | 10,62 | 9,48 | `school` + "[DIỄN TẬP]" |

`accent` chỉ dùng cho viền/mảng (≥ 3:1 trên trắng), không dùng cho chữ. **Màu diễn tập (tím, hue 262°) cách xa mọi mức rủi ro
(≥ 30°; test kiểm)** để diễn tập không bao giờ trông như sự cố thật (CLAUDE.md luật 8); diễn tập vẫn phải mang nhãn "[DIỄN TẬP]".

Mọi tỷ lệ trên do `scripts/tests/test_design_tokens.py` đo bằng công thức độ sáng tương đối WCAG 2.x (26 cặp khai báo).

## Font, cỡ chữ, kích thước
- **Font: Be Vietnam Pro** 400/600/700 (SIL OFL 1.1; giấy phép ở `design-system/hoicon/fonts/OFL.txt`).
  Android: **đóng gói trong APK** (`res/font/`) — không dùng downloadable fonts vì màn dừng an toàn phải hiện đủ chữ khi offline
  (CLAUDE.md luật 4). Màn E7 dùng layout View nên font được đặt ở theme (`Theme.HoiCon` → `@font/be_vietnam_pro`); Compose dùng cùng ba
  tệp qua `Type.kt`. Web: `next/font/google` (đã có ở `layout.tsx`).
- Cỡ chữ (sp; web quy đổi 1sp = 1/16 rem, web không có luật sp): `display` 36/44 · `headline` 28/36 · `title` 24/32 ·
  `body_large` 22/32 · `body` 20/28 · `button` 24/30 đậm 700. Chữ luôn dùng `sp` để theo cỡ chữ hệ thống (dùng được ở 200%).
- Kích thước: vùng chạm tối thiểu **64dp**; khoảng cách 4/8/12/16/24/32dp; bo góc nút 16dp, thẻ 20dp.
- Chuyển động dùng 150/250 ms và về 0 ms khi hệ thống giảm chuyển động (web dùng `prefers-reduced-motion`).
  Android thu hình nút đến 97,5% trong 150 ms, giữ nguyên vùng chạm. Trang mới trượt tối đa 24 dp trong 250 ms
  giữa các bước Compose. Cảnh báo, kết quả tra cứu và các thao tác nhấn giữ không chờ hiệu ứng.
- **Chế độ tối: không làm ở v1** (app người cao tuổi chỉ nền sáng). Ngoài phạm vi: component library dùng chung, trang xem token,
  token cho `:demobank` (app ngân hàng giả cố ý không mang thương hiệu HỏiCon).

## Chuẩn cho người cao tuổi (bắt buộc)
(Màn thường của app SafePause dùng cỡ gọn hơn, xem "Khiên ấm" ở trên.) Chữ ≥ 20sp · nút chính ≥ 24sp đậm · vùng chạm ≥ 64dp · ≤ 2 hành động chính/màn · tương phản ≥ 7:1 · dùng được ở cỡ chữ
200% · màn quan trọng có nút "Nghe" · nhãn TalkBack tiếng Việt · không đếm ngược gây hoảng.

**Nút bấm là chính, giọng nói chỉ bổ trợ.** Mọi hành động trả lời (có / không / không biết, gọi cho con, tiếp tục) phải làm
được bằng nút bấm; giọng nói (đọc to, và nếu sau này có: trả lời bằng giọng) chỉ là lớp thêm, không bao giờ là cách duy nhất —
bảo vệ người nói giọng địa phương, khó phát âm, nơi ồn, máy không có bộ nhận dạng vi-VN. Số đo và quy tắc quyết định:
`docs/spikes/P1-S5-giong-noi.md` (spec 004; trên ảnh máy ảo `google_apis_playstore`: nhận dạng vi-VN trên máy có ở API 36, không có ở API 34 — chưa đo máy thật).

## Màn hình app (E1–E12)
E1 Chào mừng (công khai AI) · E2 Ghép đôi · E3 Xin quyền (mỗi quyền một màn) · E4 Liên hệ tin cậy · E5 Thử giọng ·
E6 "Đang bảo vệ" · **E7 Dừng an toàn** · E8 Câu hỏi nhanh · E9 Chờ con · E10 Kết quả tra cứu · E11 Diễn tập ·
E12 Cài đặt & quyền riêng tư. Chi tiết luồng: kế hoạch đã duyệt §5; mỗi màn làm bằng skill `ui-screen`.

**E6 "Đang bảo vệ" và E7 chốt (spec 022, Compose):** E6 = nhãn khiên xanh + "Đang bảo vệ bác" (hoặc khung hổ phách khi thiếu quyền), thẻ gia đình,
thẻ "đang canh chừng cuộc gọi lạ" khi cửa sổ rủi ro mở, nút chính "Hỏi con" + "Xem các quyền" (≤ 2 hành động). E7 = hai nút chính
"Hỏi con" và "Hủy giao dịch" (bản R5: "Về màn hình chính"; chỉ đưa về màn hình chính, không đụng app khác), nút phụ "Vẫn tiếp tục"
giữ 3 giây (không bao giờ khóa); khối "Hỏi người gọi mật khẩu gia đình" (ý tưởng I2, app không lưu mật khẩu) và "nghỉ một phút cho bình
tĩnh" (thanh đầy dần, không hiện số giây, chỉ khuyên). Thanh nút ghim cao tối đa 55% màn hình và tự cuộn. Số liệu: ảnh 100%/200% ở
`~/hoicon-evidence/022-sentinel-v1/shots/`.

## Zalo (Z1–Z8) & Web
Xem kế hoạch §5; mẫu tin Zalo đặt ở `backend/src/hoicon/integrations/zalo/templates/` (mở đầu "Đây là trợ lý AI HỏiCon").

### Web người giám hộ (spec 027)
Người dùng là con cháu **trưởng thành** (không phải app người cao tuổi), nên chuẩn thấp hơn app nhưng vẫn đo được:
chữ ≥ 16 px (thực tế dùng token `body` = 20 px), vùng chạm ≥ 44 px, nút chính ≥ 64 px (`min-h-16`), tương phản chữ thân
≥ 7:1 (axe `color-contrast-enhanced`), dùng được ở cỡ chữ 200% mà không tràn ngang. Chỉ dùng Tailwind + `tokens.css`
(chưa dùng shadcn/ui: dành cho spec 033).
- **Trang**: `/login` (hướng dẫn nhắn số 4 cho bot), `/login/[token]` (đổi token một lần lấy phiên, URL bỏ token ngay), `/incidents`
  (hai nhóm "Đang cần chú ý" / "Đã xong", "Tải thêm"), `/incidents/[id]` (hành động → trace "Trợ lý AI đang làm gì" → lịch sử).
- **Khung**: `GuardianShell` (tên gia đình + "Đăng xuất"), cột đơn tối đa `max-w-3xl`; mọi khối nội dung do máy sinh mở đầu bằng
  "Đây là trợ lý AI HỏiCon." (luật 6).
- **Mức rủi ro**: luôn là thẻ/huy hiệu có **biểu tượng + chữ** ("▲ Mức rủi ro: Cao"): `○` chưa thấy, `●` thấp, `◆` trung bình,
  `▲` cao, `⬣` rất cao; màu từ token `risk.*`. **Diễn tập**: nhãn `[DIỄN TẬP]` + màu `drill.*` (không mượn màu rủi ro).
- **Hành động** (chỉ khi `detected/assessing/awaiting_guardian`): "Gọi điện cho {bí danh}" là `tel:` KHÔNG kèm số; "Đã gọi được,
  {bí danh} an toàn", "Nghi lừa đảo", "HỏiCon báo nhầm" — mỗi nút có bước xác nhận thứ hai ("Đúng, gửi xác nhận" / "Quay lại");
  409 ⇒ "Sự cố đã được xử lý ở nơi khác" rồi tải lại.
- **Trace**: bảng dịch bước cố định ở `apps/web/src/lib/steps.ts` (khóa lạ ⇒ "Bước khác của trợ lý AI", không bao giờ in JSON thô);
  trạng thái luồng: "Đang theo dõi trực tiếp" / "Đang kết nối lại…" / "Đã xong".
- **Kiểm tra**: `pnpm --dir apps/web e2e a11y` chụp 4 màn hình × 360/768/1280 px (+ chữ 200%) vào
  `~/hoicon-evidence/027-guardian-web/` và chạy axe-core (0 vi phạm serious/critical).

### Web mô phỏng và đánh giá (spec 033)
Cùng chuẩn với web người giám hộ (027); thêm:
- **Nhãn cố định** đầu mọi trang: "MÔ PHỎNG — dữ liệu hư cấu, không có cuộc gọi hay tin Zalo thật" (`SimBanner`, token `sim.*`, không
  mượn màu rủi ro hay `drill.*`). Kịch bản `draft` có nhãn "kịch bản nháp".
- **`/sim`**: ba cột "Điện thoại của bác (mô phỏng)" · "Trợ lý AI" · "Zalo của con (mô phỏng)"; < 768 px thành ba thẻ có tab (phím mũi
  tên chuyển tab). Nút trả lời E8 ≥ 64 px; nút quyết định có bước xác nhận như 027. Ô chọn kịch bản hiện `title_vi`, id chỉ ở chú thích.
- **`/trace/[runId]`**: sơ đồ `@xyflow/react` bố cục tĩnh từ `graph_topology`; trạng thái nút = màu + biểu tượng + chữ (đã chạy / đang
  chờ / lỗi / rơi về mẫu); **bản chữ bắt buộc** bên dưới (danh sách bước có thứ tự); trên màn hẹp sơ đồ cuộn ngang trong khung, trang
  không tràn ngang; `prefers-reduced-motion` tắt hiệu ứng. Sự cố mô phỏng (`is_sim`) có băng MÔ PHỎNG.
- **`/eval`** (P3): mỗi bộ kiểm một bảng chỉ số tiếng Việt; khi `gate.verdict ≠ recorded` hiện dòng "Số rào tất định — CHƯA PHẢI SỐ M3".
- **Trạng thái**: 404 ⇒ "Trang này chưa mở"; rỗng; lỗi; đang tải — đủ cả bốn ở cả ba trang.
- **Kiểm tra**: `pnpm --dir apps/web e2e sim trace eval a11y` (axe 0 serious/critical, ảnh 390/768/1440 vào `~/hoicon-evidence/033-sim-trace/`).
