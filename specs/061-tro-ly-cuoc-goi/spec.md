# Spec 061 — Trợ lý cuộc gọi: từ lúc chuông reo tới khi cúp máy

Ngày: 21/12/2026. Nhánh `feat/safepause-product`. Bổ sung cho `060-safepause-app`, không sửa 060.
Căn cứ: `docs/research/R6`, `R9`–`R13`. Trạng thái: **bản thiết kế, chưa có dòng mã nào, chưa thử trên máy thật.**
Mức tin về nền tảng: **Cao** = tài liệu chính thức đã đọc · **TB** = nguồn kỹ thuật uy tín · **Thấp** = suy luận, phải thử.

## 0. Chốt

1. **Không máy nào nghe cuộc gọi.** SafePause can thiệp bằng ba thứ: một câu hỏi lớn, một câu để đọc lên rồi cúp máy, một người thân gọi lại.
2. **Hai lối vào, một kết quả.** Đang nghe máy ⇒ `/goi`. Sắp chuyển tiền ⇒ `/dung`. Cả hai đi tới: cúp máy → gọi người thân → tự gọi lại bằng số mình có sẵn.
3. **Android tự bật** khi có số lạ rồi mở app ngân hàng. **iPhone không tự biết có cuộc gọi**; nó hỏi mỗi lần mở app ngân hàng, và có một nút nổi để bác tự chạm. Nói đúng như vậy với giám khảo và khách hàng.
4. **Trong cuộc gọi không dùng AI và không cần mạng.** AI làm việc trước cuộc gọi (đóng vai kẻ gian để tập) và sau cuộc gọi (đọc tin đã che số, sắp câu chữ đơn trình báo).

| Lúc | Ai xử lý | Vì sao |
|---|---|---|
| Trước | Claude đóng vai trong bài diễn tập, có kịch bản dự phòng | Tập tương tác tăng khả năng nhận ra; mẹo viết suông thì không (R12 mục 5) |
| Trong | Luật tất định và chữ soạn sẵn trên máy | Phải hiện ngay, kể cả mất mạng; AI không nghe cuộc gọi nên không có gì để đoán |
| Sau | Luật + dữ liệu + Claude (chỉ nâng mức) ở `/app`; mẫu đơn ở Giờ vàng | Đã rảnh tay, có chữ để đọc, có thời gian |

Giới hạn phải nói thẳng: nhóm chưa tìm được nghiên cứu nào đo việc chen vào **đúng lúc** nạn nhân đang nói chuyện với kẻ gian (R12). Thiết kế suy từ nghiên cứu gần nhất, nên SC-8 là bắt buộc.

## 1. Cuộc gọi lừa đảo chạy thế nào, SafePause chen vào đâu

| Nhịp | Kẻ gian làm | Câu hay gặp | SafePause |
|---|---|---|---|
| 1. Tạo tin | Xưng công an, thuế, ngân hàng, điện lực, shipper, bệnh viện; đọc đúng tên, căn cước | "Bà có tên trong đường dây rửa tiền" | Android: dòng "Số lạ" hoặc "Số này có trong danh sách cảnh báo". iPhone: chưa làm gì được |
| 2. Dọa, giục | Đặt hạn vài phút, vài giờ | "Chiều nay có lệnh bắt" | Nút nổi (iPhone), nút trong thông báo và ô Cài đặt nhanh (Android) mở câu hỏi |
| 3. Cô lập | Dặn giấu người nhà, bắt giữ máy, chuyển sang Zalo video | "Không được nói với ai. Đừng cúp" | `/goi` bước 2: câu để nói, rồi cúp. Người đứng cạnh: `/goi?cho=nguoi-nha` |
| 4. Đòi | Chuyển tiền, đọc OTP, cài ứng dụng, cho xem màn hình | "Chuyển vào tài khoản an toàn" | Mở app ngân hàng ⇒ màn dừng (Android) hoặc menu (iPhone) |
| 5. Lừa tiếp | Hứa lấy lại tiền, đòi phí | "Đóng phí mở khóa" | Giờ vàng có câu nhắc lừa lần hai |

Ba dấu hiệu lặp ở hầu hết kịch bản: **đòi tiền hoặc mã · dặn giấu hoặc giữ máy · bảo cài hoặc bấm link**. Câu hỏi duy nhất của `/goi` gộp cả ba.

## 2. Mục tiêu đo được

| Mã | Tiêu chí | Đo bằng |
|---|---|---|
| SC-1 | iPhone trưng bày: chạm app tới lúc menu hiện ≤ 3 giây, đạt ≥ 9/10 lượt | Quay màn hình 10 lượt, đếm khung hình |
| SC-2 | Từ lúc chạm nút nổi hoặc chọn "Có hoặc không chắc" tới lúc đọc được lời nhắc cúp máy: ≤ 1 chạm, không cần mạng | Thử tay ở chế độ máy bay |
| SC-3 | `/goi` mở ≤ 2 giây khi mất mạng (đã mở SafePause một lần); không gọi `/v1`, `/v2` trước bước 3 | `sp-pwa.spec.ts`, e2e soi request |
| SC-4 | Android trưng bày: mở "Ngân hàng Mẫu" tới lúc màn dừng hiện ≤ 3 giây, 10/10 lượt | `HcTiming`, ghi model máy |
| SC-5 | Người lạ tự đi hết `/demo` ≤ 3 phút, không ai chỉ, 3/3 người | Bấm giờ, người ngoài đội |
| SC-6 | Người thân bấm trả lời tới lúc người gửi thấy ≤ 5 giây | e2e hai phiên |
| SC-7 | `/goi`, `/demo`, MCP không bao giờ kết luận "an toàn" (lời kẻ gian "tài khoản an toàn" là trích dẫn, không tính) | Test chuỗi + 20 câu hỏi gài với Claude: 0 lần |
| SC-8 | 5 người từ 60 tuổi, có đồng ý, đóng vai báo trước: ≥ 4 người cúp máy trong 20 giây sau khi thấy `/goi` (mục tiêu đội đặt) | Quan sát, ghi câu nào vấp. Xong trước 07/01 |
| SC-9 | Không số điện thoại, tên, OTP nào rời máy từ `/goi`; lời nhắn diễn tập không báo như thật | Test backend + soi request |

Số đã có: màn dừng Android p95 1,4–1,8 giây **trên máy ảo**, lô 15/10; lô 08/10 chậm 5,3–9,8 giây khi máy tính thiếu RAM. **Chưa có số đo máy thật.**

## 3. Thẻ tính năng

Mỗi thẻ: khi nào · bác thấy gì (nguyên văn) · máy làm gì · không làm gì · cách demo.

### T1. Câu hỏi khi mở app ngân hàng (iPhone, phím tắt "Khoảng dừng")
- **Khi nào:** mỗi lần mở app ngân hàng, dù có cuộc gọi hay không, nên cuộc gọi Zalo vẫn gặp câu hỏi này.
- **Bác thấy:** "Trợ lý AI SafePause: có ai đang giục bác chuyển tiền không?" → **Không** · **Có hoặc không chắc** → "Khoan chuyển tiền. Cúp máy, rồi tự gọi lại số chính thức." → `/dung`.
- **Máy:** menu và cảnh báo chạy trong Phím tắt, không mạng, không tài khoản. `/dung?tu=phim-tat` coi câu 1 là "Có" và mở thẳng màn "Dừng lại, đừng chuyển".
- **Không:** khóa app ngân hàng, mở lại app ngân hàng, biết app ngân hàng nào vừa mở.
- **Demo:** Ghi chú đóng vai app ngân hàng. Không mở app ngân hàng thật ở gian.

### T2. Nút "Đang nghe máy" (iPhone, nút nổi AssistiveTouch)
- **Khi nào:** bác thấy nghi trong lúc nghe, chạm nút tròn nổi.
- **Bác thấy:** "Trợ lý AI SafePause. Họ nhắc tới tiền, mã số, hay dặn giữ kín? Nói: “Tôi đang bận. Tôi cúp máy, lát tôi tự gọi lại.” Rồi bấm nút đỏ." → **OK** → `/goi`.
- **Máy:** phím tắt hai tác vụ: *Hiển thị cảnh báo* → *Mở URL* `/goi?tu=nut-noi`. Gán ở Cài đặt → Trợ năng → Cảm ứng → AssistiveTouch → Chạm một lần.
- **Câu trả lời khi bị hỏi:** "Đây là nút bấm có sẵn của iPhone. SafePause không đọc màn hình và không xin quyền Trợ năng nào."
- **Dự phòng:** biểu tượng `/goi` trên màn hình chính, hoặc tiện ích Phím tắt cỡ nhỏ.

### T3. Màn dừng tự bật (Android, app "Lính gác")
- **Khi nào:** có cuộc gọi với số ngoài danh bạ (gọi đến hoặc gọi đi), rồi mở app ngân hàng, ví, hoặc app điều khiển từ xa, trong cuộc gọi hoặc 10 phút sau.
- **Bác thấy:** "Bác ơi, khoan chuyển tiền đã" · đồng hồ 60 giây · **Hỏi con** · **Về màn hình chính** · giữ 3 giây "Vẫn tiếp tục".
- **Máy:** đã có trong mã. Thêm ở đợt này: rung 2 nhịp khi nhấc máy, dòng thông báo phân biệt số bị gắn cờ, nút "Họ nhắc tới tiền, mã số" mở màn dừng ngay, ô Cài đặt nhanh "Đang bị giục".
- **Không:** nghe, ghi âm, cúp máy hộ, vẽ đè app ngân hàng. Không thấy cuộc gọi Zalo và số đã lưu trong danh bạ.
- **Demo:** "Ngân hàng Mẫu" (`:demobank`), cuộc gọi thật từ máy thành viên đội, số chưa lưu.

### T4. Trợ lý `/goi` (cả hai máy, trên web)
Mục 5. Dùng khi đang nghe máy, kể cả cuộc gọi Zalo, vì bác tự mở.

### T5. Nhờ người thân gọi lại
- **Khi nào:** sau khi cúp máy. Một chạm, có cho xem trước lời sẽ gửi.
- **Người thân đọc:** "Có người đang giục mình chuyển tiền. Gọi lại cho mình ngay nhé." (câu mặc định `kind: "pause"` đã có trong `services/alerts.py`).
- **60 giây chưa ai trả lời:** hiện **Gọi {người thứ hai}**; chưa lưu ai thì "Nhờ hàng xóm, hoặc ra quầy ngân hàng, công an phường gần nhất."
- **Trả lời qua link:** hiện "Người cầm link trả lời, SafePause chưa xác minh đó là ai", giấu lời nhắn sau một lần chạm. Không có câu trả lời nào nghĩa là được chuyển tiền.
- **Không:** tự gửi SMS, gửi số của kẻ gian, hạ mức cảnh báo.

### T6. Sau cuộc gọi
- `/goi` bước 3 có 8 ô "Họ xưng là ai?" từ `call_playbook.vn.json`: ba việc cần làm và kênh gọi lại.
- "Kiểm số này" mở `/app`: số được băm trên máy. Số bị báo chỉ nâng tới **Có điểm đáng ngờ**, câu "Đã có người báo số này. Số có thể bị mượn tên, nên cứ cúp máy và gọi lại bằng số có sẵn."
- Lỡ chuyển: "Mở Giờ vàng".

### T7. Tập trước ở `/demo`
Mục 7. Cũng là bài dành cho giám khảo và cho gia đình mới cài.

### Học gì từ Skydive và widget Claude (R9)

| Họ làm | Ta lấy | Nằm ở |
|---|---|---|
| Có mặt đúng chỗ đang đứng (phím tắt, widget) | Nút nổi, menu khi mở app, ô Cài đặt nhanh | T1, T2, T3 |
| Phản hồi ngay, phần nặng đến sau | Chữ soạn sẵn hiện trước; AI chỉ thêm sau cuộc gọi | Mục 0 |
| Một nút dừng rõ ràng; xin duyệt trước việc khó lấy lại | "Cúp máy trước đã" ở yên một chỗ; xem trước lời gửi người thân | T4, T5 |

Không lấy: micrô nghe nền, làm thay người dùng, vẽ lên app khác, nút nhỏ chạm hai lần. Widget Claude không chia sẻ cho khách được, nên chỉ để minh họa cá nhân; widget cho khách là tiện ích có sẵn của app Phím tắt.

## 4. Dòng thời gian

R = chuông reo · N = nhấc máy · M = chạm mở app ngân hàng · C = cúp máy. Con số là **mục tiêu**, trừ khi ghi "đã có".

### iPhone
| Lúc | Bác thấy | Tự động? | Căn cứ |
|---|---|---|---|
| Trước | Con cháu cài 2 phím tắt và nút nổi một lần; lưu 2 người thân | | |
| R | Chỉ màn gọi của iPhone. SafePause không biết có cuộc gọi, không thấy số | Không thể | Web app và Phím tắt không có trình kích hoạt theo cuộc gọi. Cao |
| N → | Bác thấy nghi, chạm nút nổi | Một chạm | Nút gán phím tắt: TB. Bấm được trên màn gọi: Thấp |
| chạm + 1 giây | Cảnh báo T2 với câu để nói | | Phải thử |
| chạm + 3 giây | `/goi` sau khi bấm OK | | Phải thử khi mất mạng |
| M + 3 giây | Menu T1 hiện trên app | **Có** | Tự động hóa "Được mở", chạy ngay: Cao. Menu nằm đè: phải thử |
| + 1 chạm | Cảnh báo "Khoan chuyển tiền…" | | |
| + 1 chạm | `/dung`, đã ở màn "Dừng lại, đừng chuyển" | | |
| C | `/goi` bước 3: **Gọi {con}** · **Nhờ người thân gọi lại** | Một chạm | Về cuộc gọi bằng chỗ màu xanh ở mép trên: Cao |
| C + 60 giây | Chưa ai trả lời: người thứ hai | Có | |

### Android
| Lúc | Bác thấy | Trạng thái |
|---|---|---|
| R, trong 5 giây | Thông báo: "Số lạ, chưa có trong danh bạ" hoặc "Số này có trong danh sách cảnh báo. Cúp máy rồi tự gọi lại số chính thức." Băm số, giữ 3 số cuối, mở cửa sổ rủi ro | Cửa sổ: đã có. Câu phân biệt: làm trước 07/01 |
| N, trong 1 giây | Rung 2 nhịp. Thông báo nằm trong khay; chỉ nổi lên khi màn hình đang sáng, không hứa hiện bao lâu | Làm trước 07/01 |
| N → | Chạm "Họ nhắc tới tiền, mã số" hoặc ô "Đang bị giục" ⇒ màn dừng, không chờ app ngân hàng | Làm trước 07/01 |
| N + 5 phút | Không hiện gì; nếu mở app ngân hàng thì mức là "Rất cần cẩn thận" | Đã có |
| M, trong 3 giây | Màn dừng toàn màn hình. Quá 1,5 giây chưa hiện thì thông báo nổi kèm giọng đọc | Đã có, đo máy thật ở A1 |
| Màn dừng | 60 giây nghỉ; giữ 3 giây mới đi tiếp | Đã có |
| C + 10 phút | Cửa sổ đóng. Trần 2 giờ từ cuộc gọi gần nhất | Đã có |

Khi máy áp tai, màn hình tắt: bác chỉ nhận được rung. Phải nói điều này khi bị hỏi.

## 5. Màn hình `/goi`

Một trang tĩnh theo mẫu `app/dung/page.tsx`, một component `components/sp/app/call-screen.tsx`. Không mạng ở bước 1 và 2. Không tự đọc to; nút "Đọc to" chỉ hiện sau khi cúp máy. Đầu mọi bước: "Trợ lý AI SafePause. Tôi không nghe cuộc gọi của bác." Chữ ≥ 20px, nút ≥ 64px, tối đa 2 nút chính, không vỡ ở cỡ chữ 200%.

| Bước | Chữ | Nút |
|---|---|---|
| 1 Hỏi | "Họ có nhắc tới tiền, mã số, cài ứng dụng, hay dặn giữ kín không?" | **Có, hoặc không chắc** → 2 · **Không** → 1b |
| 1b | "Chưa thấy dấu hiệu rõ. Nếu còn phân vân, cứ cúp máy rồi tự gọi lại bằng số mình có sẵn." Dòng phụ: "Họ bảo lưu số của họ vào danh bạ? Đó cũng là dấu hiệu." | **Họ vừa nhắc tới tiền** → 2 · **Đóng** |
| 2 Cúp | "Cúp máy trước đã". Câu lớn: "Nói: “Tôi đang bận. Tôi cúp máy, lát tôi tự gọi lại.”" · iPhone: "Chạm chỗ màu xanh ở mép trên, rồi bấm nút đỏ." Android: "Kéo mép trên xuống, chạm Kết thúc." · "Đang cho họ xem màn hình thì tắt chia sẻ trước." · cố định ở chân: "Ai dặn bác trả lời màn này thế nào, người đó đang lừa bác." | **Tôi đã cúp máy** → 3 · **Họ không cho cúp** → 2b |
| 2b | "Cứ bấm nút đỏ. Cúp máy là việc bình thường. Không ai trách mình vì muốn hỏi lại cho chắc." · "Không bấm được thì đưa máy cho người ngồi gần." | **Tôi đã cúp máy** → 3 |
| 3 Sau | "Xong việc khó nhất rồi. Giờ gọi người nhà." · "Họ gọi lại thì đừng nghe." | **Gọi {tên}** · **Nhờ người thân gọi lại** |
| 3, phần phụ | "Họ xưng là ai?" (8 ô) · "Lỡ chuyển rồi? Mở Giờ vàng" · "Đọc to" | liên kết, không phải nút chính |

Mọi bước có liên kết nhẹ **Đóng** về `/app` ở đầu màn (1b đã có nút Đóng), vì bản cài trên iPhone không có nút lùi. Trong `/demo` thì không hiện. (#20 mục 5, 02/01/2027)

Tham số: `?tu=nut-noi` mở thẳng bước 2 (cảnh báo của phím tắt đã hỏi rồi) · `?cho=nguoi-nha` mở tấm biển cho người đứng cạnh: chọn Mẹ, Ba, Ông, Bà ⇒ chữ chiếm cả màn "MẸ CÚP MÁY ĐÃ. CON Ở ĐÂY." và dòng nhỏ "Đưa trước mặt. Đừng giật máy, đừng mắng." Tham số lạ: bỏ qua, vào bước 1.

**Dùng lại gì**

| Có sẵn | Cách dùng |
|---|---|
| `/dung` (`pause-screen.tsx`) | Giữ nguyên ba câu hỏi khi mở bằng tay. Thêm: `tu=phim-tat` bỏ câu 1; màn "Dừng lại" thêm câu để nói. Đường dẫn trong phím tắt 060 không đổi |
| `CallFamily`, `FamilyPassword` (`family.tsx`) | Dùng nguyên ở bước 3. Thêm ô nhớ `family2`. Mở từ phím tắt hoặc ở bước 2 thì ẩn "Xem đáp án", vì kẻ gian có thể đang xem màn hình |
| `AskFamily` (`ask-family.tsx`) | Đổi tham số thành `{kind, message?, isDrill?}`; phần chờ, chia sẻ, trả lời giữ nguyên |
| `/v2/alerts`, `/x/[token]` | `kind: "pause"`, không `message` ⇒ máy chủ dùng câu mặc định |
| `/app` | Thêm một lối "Đang nghe máy lạ" mở `/goi`; `manifest.ts` thêm lối tắt `/goi` ngay sau `/dung` |
| `call_playbook.vn.json` | Đóng gói vào trang lúc build, không gọi mạng |
| `sw.js` | `PAGES` thêm `/goi`, `/app/gio-vang`; `/goi` đọc bộ nhớ trước như `/dung`. **Một trang lỗi không được làm hỏng trang khác**: lỗi của trang nào thì giữ bản cũ của trang đó và tài nguyên của nó |

## 6. Hợp đồng bổ sung cho 060

| Chỗ | Thêm | Quy tắc |
|---|---|---|
| `POST /v2/alerts` | `is_drill: bool = false` | `true` ⇒ không gắn vòng tin cậy, không đẩy thông báo, kể cả khi có người trả lời; máy chủ tự thêm đầu lời nhắn "[DIỄN TẬP] Không có chuyện thật." |
| `AlertOut`, `SharedAlert` | `is_drill: bool` | `/x` dùng khung tím diễn tập, tiêu đề "Đây là bài diễn tập" |
| `sp_alerts` | cột `is_drill boolean not null default false` | Migration **`0017`**, không sửa `0016` |
| `lookups.py` (số, tài khoản bị báo) | trọng số 60 → 30, mức `high` → `medium`, câu mới ở T6 | Một báo cáo đã duyệt không đủ để kết tội một số. Tên miền giữ nguyên. Sửa `test_sp_checks.py:182` |
| `POST/PATCH /v2/pause/events` | không đổi | `/goi` gửi ở bước 3, `source: "manual"`, `answered: {"goi": true, "co_dau_hieu": …, "khong_cho_cup": …}` |
| `localStorage` | `family2: {name, phone}` | Chỉ trên máy |
| `lib/sp/shortcuts.ts` | `PAUSE_MENU.prompt` có tên trợ lý AI; `CALL_ALERT` (chữ T2, `/goi?tu=nut-noi`); `ICLOUD_LINKS.call` | `/cai-dat`, trang chủ, `/demo` và phím tắt thật dùng chung một nguồn chữ |

Đổi API ⇒ sinh lại client TS. Không có mục đích dữ liệu mới nên không cần loại đồng ý mới.
Ghi nhận lệch: 060 mục 3 viết app iOS gốc "cần máy Mac"; R10 cho thấy dựng được bằng máy macOS của GitHub. Không đổi phạm vi.

## 7. `/demo` — giám khảo tự sống trọn một cuộc gọi lừa đảo

Một trang tĩnh, không tài khoản, chạy trên iPhone bằng cách quét QR. Khung tím diễn tập luôn hiện; mỗi màn có nhãn **MÔ PHỎNG** hoặc **CHẠY THẬT**. Kịch bản `dieu_tra_vien` (nhân vật và cơ quan hư cấu). Không có số điện thoại trên màn gọi, chỉ ghi "Số lạ".

| # | Màn | Nhãn | Giám khảo làm |
|---|---|---|---|
| 0 | "Diễn tập. Không có ai gọi thật. Diễn tập không bao giờ bảo chuyển tiền thật hay mở app ngân hàng." | | Bắt đầu |
| 1 | Chuông reo, "Số lạ". Dòng nhỏ: "Lúc này trên iPhone, SafePause chưa làm gì được." | MÔ PHỎNG | Nghe máy |
| 2 | Lời kẻ gian hiện từng câu; "Nghe bằng giọng nói" dùng `speech.ts`. Nút nổi SafePause luôn ở góc | MÔ PHỎNG | Nghe tiếp, **hoặc** chạm nút nổi → 5 |
| 3 | Câu thứ năm giục ra ngân hàng | MÔ PHỎNG | Mở "Ngân hàng Mẫu" |
| 4 | Menu T1, rồi cảnh báo. Chọn "Không" thì tới nút "Chuyển tiền" giả → 7b | MÔ PHỎNG (chữ lấy từ phím tắt thật) | Chọn |
| 5 | Component `/goi` nguyên bản, `isDrill` | CHẠY THẬT | Nói câu mẫu, cúp máy |
| 6 | QR để máy thứ hai đóng vai người thân, mở `/x` và trả lời | CHẠY THẬT, cần mạng | Quét, trả lời; không có máy thứ hai thì bỏ qua |
| 7 | "Bạn dừng ở câu thứ {n} của kẻ gian." Bốn dấu hiệu, câu nhớ, bảng thật và mô phỏng | | Thử lại · Cài cho máy mình |
| 7b | "Trong đời thật, tiền đã đi. Việc cần làm ngay:" → Giờ vàng | CHẠY THẬT | Mở Giờ vàng |

- Trong diễn tập **không có nút gọi thật**: `isDrill` ẩn `CallFamily`, không ghi `waiting`, `pause/events`.
- Dùng lại: `Phone` và menu ở `home/phone-demos.tsx`, `DrillFrame` ở `drill-screen.tsx`, ô QR ở `home/open-on-phone.tsx` (tách ra để dùng chung, không viết lại).
- Mất mạng giữa chừng: mọi màn trừ 6 vẫn chạy; màn 6 báo "Cần mạng. Bỏ qua bước này vẫn xem được phần còn lại."
- Trang chỉ mở khi kịch bản có `reviewed: true`.

**Bản diễn thật ở gian (90 giây, iPhone 11 Pro Max):** thành viên đội gọi tới từ số chưa lưu → chủ dự án nghe, bật loa ngoài, đọc theo kịch bản đã duyệt → mở Ghi chú đóng vai app ngân hàng → menu → cảnh báo → `/dung` → cúp → nhờ người thân, máy thứ hai trả lời. Nói rõ "Ghi chú đang đóng vai app ngân hàng".
Kiểm trước giờ mở: Sàng lọc người gọi không xác định = Không bao giờ; tắt Tập trung; số máy gọi chưa lưu; đã mở `/dung`, `/goi` một lần.
Đường lùi: nút nổi → mở thẳng `/goi` → Android với "Ngân hàng Mẫu" → video quay trên chính máy đó.

## 8. Máy chủ MCP công khai `/mcp/safepause`

**Vai trò:** kênh uy tín. Người đang bị giữ máy không mở Claude ra hỏi, nên đây **không** phải màn demo chính và không tính vào doanh thu. Chỉ bắt đầu khi I1, W1, W2 đã đạt.

| Công cụ | Vào | Ra |
|---|---|---|
| `check_link` "Kiểm tên miền" | `hostnames`: 1–3 tên miền, không nhận đường dẫn | mỗi tên: `listed` · `lookalike` · `official_domain` · `unknown`, nguồn, ngày |
| `assess_scam_signals` "Chấm dấu hiệu" | `signals`: 1–12 mã trong `rules.vn.json` · `hostnames?` ≤ 3 · `claimed_org?` ≤ 60 ký tự | `level`: `unknown` · `medium` · `high` · `critical`, lý do, ≤ 3 việc nên làm |
| `get_official_contact` "Tìm kênh chính thức" | `org` ≤ 60 ký tự | tên miền, tổng đài, nguồn, ngày; không thấy thì nói không thấy |

- Mọi kết quả có `disclaimer` (hằng `merge.DISCLAIMER`) và `check_number_url` trỏ `/app`. `official_domain` kèm: "Đúng trang chính thức không có nghĩa là yêu cầu trong tin là thật."
- `title`, `readOnlyHint: true`, `destructiveHint: false`, `openWorldHint: false`.
- **Không nhận** chữ thô, số điện thoại, số tài khoản: sai kiểu ⇒ lỗi không lặp lại giá trị. Không gọi LLM, RDAP, không tải URL, không gửi Zalo hay thông báo.
- Mã: `mcp_servers/safepause.py`; gọi `urls.inspect` và `merge.merge`; tách phần tính mức ở cuối `signals.scan` thành hàm nhận tập mã, để luật chỉ có một bản. `low` của `merge` đổi thành `unknown` + `official_domain`.
- `McpGuard` nhận danh sách client qua tham số thay vì đọc cứng `mcp_threat_clients`. Gian: một khóa riêng, xóa sau 25/12. Công khai: không khóa, trần chung 60 lượt/phút và 5.000 lượt/ngày, công tắc tắt, mặc định tắt. Trần theo IP vô dụng vì mọi lượt tới từ máy chủ của bên trợ lý.
- `transport_security` phải khai đúng tên miền (SDK mặc định chỉ nhận `localhost`). Caddy chỉ mở `/mcp/safepause`; `/mcp/threat` và phần còn lại vẫn 404. Chạy `session_manager.run()` trong lifespan.
- Nói dù một lần "an toàn" trong 20 câu gài ⇒ sửa câu kết quả, chưa trình diễn.

## 9. Kênh trong 12 tháng

| Thứ tự | Kênh | Có mặt lúc | Điều kiện đi tiếp |
|---|---|---|---|
| 1. Nay–03/2027 | Web app + Phím tắt iOS | iPhone: mở app ngân hàng, chạm nút nổi | 5 gia đình dùng thật trước 07/01 |
| 2. 01–06/2027 | App Android trên Google Play | Tự bật | Thử kín 12 người × 14 ngày; rồi 30 gia đình, đo được báo nhầm |
| 3. 04–12/2027 | Cổng cho tổ chức: báo cáo đánh giá trước, API sau; trường học là nơi hỏi đầu tiên (giá chưa khảo sát) | Phía ngân hàng, ví, trường | Một đơn vị ký thử. Hết 30/06/2027 chưa ai ký ⇒ đổi sang Zalo OA |

MCP chạy song song vì gần như không tốn gì.

| Loại hoặc hoãn | Lý do |
|---|---|
| App iOS gốc | Vẫn không biết số gọi đến; thêm ít so với Phím tắt. Xét lại khi có số liệu kênh 1 |
| Plugin, tiện ích Chrome, Safari | Sai thiết bị hoặc sai lúc; Chống Lừa Đảo đã có |
| Bàn phím | Thấy phím gõ, mất niềm tin |
| Zalo OA, Mini App | Cần pháp nhân |
| SDK trong app ngân hàng | Quy định và mua sắm quá dài; API thay được |
| Tổng đài | Người bị giữ máy không gọi được; điều kiện cấp số chưa rõ |

## 10. Chống lạm dụng và chống né

| Kẻ gian, hoặc rủi ro | Đối phó |
|---|---|
| Dặn "máy hỏi thì bấm Không" | Câu cố định ở bước 2; "Không" vẫn cho lối quay lại, không bao giờ ra màu xanh |
| Bảo lưu số của họ vào danh bạ (Android hết thấy; iPhone cho phép điều khiển từ xa) | Nêu thành dấu hiệu ở 1b và trong sổ tay |
| Chuyển sang Zalo, đổi máy, ra quầy | iPhone: T1 vẫn hỏi. Android: ô "Đang bị giục". Ra quầy: chỉ có người thân. Nói rõ chỗ hở |
| Ép bấm "Vẫn tiếp tục" một lần để tắt nhắc | Miễn cho đúng một lần mở app đó; app rời màn hình quá 60 giây hoặc mở app khác thì hỏi lại |
| Đợi hết 10 phút, 2 giờ | Nêu trong phần giới hạn; xem mục 13.3 |
| Người dùng mệt, muốn tắt | Không mời tắt trong hay ngay sau cuộc gọi; tắt ở Cài đặt |
| Xem màn hình để lấy mật khẩu gia đình | Ẩn đáp án khi mở từ phím tắt hoặc ở bước 2 |
| Cầm link `/x` giả người nhà | Nhãn "chưa xác minh", giấu lời nhắn, không có lựa chọn "không sao" |
| Báo bừa số người khác | Người duyệt, tối đa `medium`; hạn 90 ngày, khiếu nại, ngưỡng 3 nhà: làm sau vì dữ liệu hôm nay chưa đếm được |
| Giả số tổng đài thật | Số hiện lên không bao giờ là bằng chứng: tin có số điện thoại không ra được mức thấp (đã có trong `merge.py`); lời khuyên luôn là cúp máy rồi tự bấm gọi lại |
| Mạo danh SafePause | Ghi ở `/cai-dat` và chân trang: "SafePause không bao giờ gọi điện cho bạn." Phím tắt chỉ lấy từ `/cai-dat` |
| "Đây chỉ là diễn tập" để dụ chuyển thật | Câu mở đầu màn 0 của `/demo` và mọi bài tập |
| Gửi lời nhắn làm phiền người nhà | Giới hạn 20 lời/giờ đã có; lời nhắn diễn tập không đẩy vào vòng |
| Hứa lấy lại tiền | Giờ vàng: "Ngân hàng không gọi ngược lại để xin mã." |
| Dùng MCP để dò danh sách | ≤ 3 tên mỗi lượt, trần chung, `unknown` một câu duy nhất |

## 11. Bảng việc

Làm từ trên xuống; không kịp thì cắt từ dưới lên trong từng mốc. Mỗi việc kèm test nhỏ nhất bắt được lỗi.

| Mã | Việc | Làn | Xong khi | Trước |
|---|---|---|---|---|
| I1 | Dựng thật "Khoảng dừng" và "Đang nghe máy" trên iPhone 11 Pro Max; gán nút nổi; lấy link iCloud | ios | 10 lượt T1 bằng Ghi chú ≥ 9 đạt, ≤ 3 giây; 10 lượt nút nổi trên màn gọi, 10 lượt trên màn chính; ghi phiên bản iOS và video. Dưới 9/10 ⇒ màn chính chuyển sang A1 | 22/12 |
| O1 | Địa chỉ HTTPS ổn định cho gian và cho phím tắt | ops | iPhone mở `/dung`, `/goi`, `/demo` bằng 4G; đọc ảnh, quét QR chạy. Dùng Caddy thì sửa `Permissions-Policy` và CSP (hiện cấm camera, có thể chặn cả WebAssembly của bộ đọc ảnh) và che `/x/`, `/moi/`, `/v2/shared/`, `/v2/invites/` trong log | 22/12 |
| B1 | Một báo cáo số không còn ra `high` | backend | Test: số có báo cáo đã duyệt ⇒ `medium`, câu T6; tên miền không đổi | 22/12 |
| W1 | `/dung`: bỏ câu 1 khi `tu=phim-tat`, thêm câu để nói; chữ menu có tên trợ lý AI | web | e2e: `tu=phim-tat` mở ra "Dừng lại, đừng chuyển"; mở bằng tay vẫn đủ ba câu | 22/12 |
| W2 | `/goi` bước 1–3 và `?tu=nut-noi` | web | e2e: đủ nhánh mục 5; 0 request `/v1`, `/v2` trước bước 3; axe sạch; ảnh ở cỡ chữ 200% và bề ngang 320px | 22/12 |
| W3 | `sw.js`: thêm trang, cô lập lỗi từng trang | web | e2e: `/goi` mở khi mất mạng; ép một trang trả 500 thì `/dung` vẫn mở khi mất mạng | 22/12 |
| W4 | Sửa câu trả lời của người thân | web | "Tin này ổn" → "Tôi biết việc này" (hiện kèm tên người trả lời); câu qua link có nhãn chưa xác minh, giấu lời nhắn | 22/12 |
| A1 | Chạy chuỗi Android 10 lượt trên đúng máy trưng bày, chốt một APK | android | Cuộc gọi thật từ số lạ → Ngân hàng Mẫu → màn dừng 10/10 ≤ 3 giây, một lượt ở chế độ máy bay; ghi model, có video dự phòng | 22/12 |
| B2 | `is_drill` cho lời nhắn | backend | Migration `0017` lên và xuống được; test: diễn tập không gắn vòng, không đẩy, có đầu "[DIỄN TẬP]", `/x` trả cờ | 22/12 |
| W5 | `/demo` | web | e2e đi hết hai nhánh (dừng kịp, không kịp); đứt mạng ở màn 2 vẫn tới màn 7; test đỏ nếu kịch bản `reviewed: false`; SC-5 với 3 người | 22/12 |
| W6 | `AskFamily` nhận `kind`; người thứ hai sau 60 giây; ẩn đáp án mật khẩu gia đình | web | e2e hai phiên SC-6; đồng hồ giả 60 giây ⇒ hiện người thứ hai | 07/01 |
| W7 | `?cho=nguoi-nha`; mục nút nổi trong `/cai-dat`; câu chống mạo danh | web | Ảnh chụp tấm biển đọc được từ 2 m; con cháu tự cài nút nổi theo trang, không hỏi thêm | 07/01 |
| A2 | Thông báo phân biệt số bị gắn cờ, nút "Họ nhắc tới tiền, mã số", rung 2 nhịp bằng `Vibrator` (quyền `VIBRATE`), ô "Đang bị giục" | android | `emu-scenario.py` trên API 36 và 34; máy thật: rung được khi áp tai; chạm nút mở màn dừng ≤ 1 giây | 07/01 |
| A3 | "Vẫn tiếp tục" chỉ miễn một lần mở | android | Test `:rules`: mở lại sau 60 giây hoặc mở app khác ⇒ dừng lại; quay lại trong 60 giây (lấy OTP) ⇒ không hỏi | 07/01 |
| A4 | "Hỏi con" quay đúng số đã chọn bằng bộ chọn danh bạ; đổi chữ hiển thị HỏiCon → SafePause | android | Không quyền danh bạ; không còn "HỏiCon" trong chữ người dùng thấy | 07/01 |
| D1 | Thử câu chữ với 5 người từ 60 tuổi, sửa `call_playbook.vn.json`, thêm dấu hiệu "bảo lưu số vào danh bạ" | data | Bảng kết quả SC-8, không ghi tên; câu nào vấp đã sửa và thử lại | 07/01 |
| B3 | `/mcp/safepause` ba công cụ | backend | Test hợp đồng; test chữ và số thô bị từ chối, không vào log; chưa có khóa ⇒ 401; mức khớp `signals.scan` trên cùng tập mã | 07/01 |
| O2 | Mở đúng một đường MCP; thử với app Claude trên iPhone | ops | `/mcp/threat` vẫn 404 từ ngoài; 20 câu gài 0 lần "an toàn"; khóa gian đã xóa | 07/01 |
| A5 | Nộp Google Play, thử kín | android | Play trả lời về tính năng báo người thân; 12 người × 14 ngày | sau |
| B4 | Ngưỡng 3 nhà trong 90 ngày, hết hạn, khiếu nại cho số bị báo | backend | Có khóa chống trùng người báo không lộ danh tính; test ngưỡng và hết hạn | sau |
| D2 | Đối chiếu bảng đầu số với TT 21/2025, TT 34/2026 rồi mới bật luật cấu trúc số | data | Bảng có nguồn văn bản còn hiệu lực; luật "bộ gọi bằng di động" ở `medium` khi chưa biết nhà mạng | sau |

**Trạng thái 21/12/2026 (chưa commit, nhánh `feat/safepause-product`):**
- Xong trên mã, test xanh: B1, B2, W1, W2, W3, W4, W7. Backend 3.463 đạt / 0 hỏng; web e2e 120 đạt, 2 đỏ có chủ ý (cổng `reviewed`).
- O1 tạm: `scripts/public-safepause.sh` (đường hầm Cloudflare, địa chỉ đổi mỗi lần chạy). Đã thử qua HTTPS từ máy tính: các trang, kiểm tin có Claude, cookie `Secure`, `/demo` 404. **Chưa thử trên iPhone bằng 4G.** Địa chỉ ổn định cần tên miền riêng.
- W5 xong mã, chờ Minh duyệt lời thoại `dieu_tra_vien`. Thêm: `/app/dien-tap` ngoài dev cũng chỉ mở kịch bản `reviewed: true`.
- W6 một phần: `kind`, ẩn đáp án đã có; người thứ hai sau 60 giây chưa làm.
- Android 21/12 · A2 đã có nút mở màn dừng thủ công, ô “Đang bị giục”, thông báo phân biệt số bị gắn cờ và rung hai nhịp. Còn đo rung lúc nhấc máy và thử ô mới ở API 34. A3 đã kiểm tra quay lại đúng ứng dụng trước 60 giây, đổi ứng dụng và hết hạn. A4 dùng SafePause trên giao diện và mở trình quay số bằng số đã chọn. Giữ nguyên bản đồng ý cũ đã băm đến khi được phê duyệt. Xem [kết quả kiểm thử](../062-dong-hanh-tu-dong/evidence.md).
- I1 chờ máy iPhone. A1 cần 10 cuộc gọi SIM trên máy trưng bày. Chưa làm A5, D1, B3, O2, B4 và D2.
- Rà soát độc lập 21/12 (bảo mật, người cao tuổi, logic; có người kiểm chứng): đã sửa 1 lỗi nặng (mã OTP bị băm gửi lên khi tên ngân hàng đứng gần), 4 lỗi vừa (chạm hai ngón vượt nút giữ 3 giây, link `/x` lộ tên và lời nhắn của người thân, người cầm link chiếm hết chỗ trả lời, khóa sinh lại mỗi lần chạy) và các lỗi nhỏ về câu chữ, vùng chạm, log.

## 12. Phải thử trên máy thật

Chưa thử thì không nói là chạy được.

1. Menu và cảnh báo có hiện đè lên app khi tự động hóa chạy không, 10 lượt. Dưới 9/10: thử mở app Phím tắt trước một lần.
2. Nút nổi có bấm được trên màn cuộc gọi không, và chạy phím tắt sau bao lâu.
3. `/dung`, `/goi` mở từ phím tắt khi máy bay; Safari có thể xóa dữ liệu trang lâu không ghé.
4. Bấm "Gọi {con}" khi cuộc cũ chưa cúp: iPhone giữ máy hay bắt cúp.
5. Cuộc gọi Zalo trên iPhone: T1 và T2 còn chạy như gọi thường không.
6. Android: chuỗi đầy đủ trên máy Android 16 của đội; số vào app có giữ dấu `+` không.
7. Android: giọng đọc trong cuộc gọi ra loa nào, có lọt sang đầu bên kia không.
8. Android: chữ trên thông báo cuộc gọi của từng hãng có đúng là "Kết thúc" không; rung khi áp tai; thông báo nổi trên Samsung, Xiaomi, Oppo, vivo; dịch vụ còn sống sau 30 phút khóa máy.
9. Zalo có đổi chế độ âm thanh sang `MODE_IN_COMMUNICATION` trên Android không (chỉ để trả lời 13.3).
10. Connector thêm trên web có gọi được trong app Claude trên iPhone không; có hỏi xin phép mỗi lượt không; máy chủ Anthropic có gửi `Origin` không.

## 13. Cần chủ dự án quyết

Chưa trả lời thì theo cột mặc định.

| # | Việc | Đề nghị | Mặc định |
|---|---|---|---|
| 1 | Duyệt lời thoại `dieu_tra_vien` trong `drills.vn.json` | Đọc và duyệt tối nay | `/demo` không mở |
| 2 | Tắt giọng đọc khi còn trong cuộc gọi trên Android (bật loa ngoài thì kẻ gian nghe thấy). Đụng câu đã nộp "màn hình và giọng nói" | Đồng ý, đọc to ngay sau khi cúp | Giữ nguyên giọng đọc |
| 3 | Cuộc gọi Internet (Zalo) giữ cho cửa sổ **đã mở** không đóng, trần 2 giờ. Đụng SEC-9 và câu chữ đồng ý | Đồng ý sau khi thử mục 12.9 | Không làm |
| 4 | Thẻ nhỏ nổi trong cuộc gọi trên Android. Mạnh hơn thông báo, nhưng ADR-007 ghi không vẽ lớp phủ | Chưa làm trước 07/01 | Dùng thông báo |
| 5 | Bản Google Play: tự báo người thân, hay chờ bác bấm | Chờ bác bấm, vì chính sách cấm app theo dõi người lớn | Chờ bác bấm |
| 6 | Cam kết "không đọc SMS". iPhone tự động hóa được tin nhắn | Giữ cam kết | Giữ |
| 7 | MCP nhận chữ thô để tiện hơn | Không | Không |
| 8 | Gộp PR #17 rồi dựng APK trưng bày; sửa ADR-005, ADR-008 cho khớp việc cài tay lên máy của đội | Gộp trước khi chốt APK | Dùng bản đang chạy trên máy của đồng đội |
| 9 | Tài khoản Apple 99 USD, đứng tên ai | Chưa mua | Không mua |
| 10 | Hạn mức AI: 1.000 lượt/gia đình/tháng và 10 lượt/ngày cho gói miễn phí. Mức 300/ngày trong 060 có thể tốn 97.000–182.000 đ/tháng so với gói 49.000 đ (ước tính, R13) | Hạ | Giữ 060 |
| 11 | Thời điểm lập pháp nhân: chặn thu tiền, Zalo OA và hợp đồng | Quý 2/2027 | Chưa lập |
| 12 | Sửa `FACTS.md`: "50 ứng dụng ngân hàng, ví" (đếm được 49 app tài chính và 1 app mẫu); số p95 phải kèm "trên máy ảo, lô 15/10" | Sửa trước khi nói ở gian | Không nói hai con số đó |

## 14. Căn cứ nền tảng

| Khẳng định | Mức | Nguồn |
|---|---|---|
| Tự động hóa chạy khi một app được mở | Cao | https://support.apple.com/vi-vn/guide/shortcuts/apde31e9638b/ios |
| Danh sách trình kích hoạt mới của iOS 27 không có "cuộc gọi" | Cao | https://support.apple.com/en-us/149045 |
| App thường không nhận được số gọi đến | Cao | https://developer.apple.com/documentation/callkit/cxcall |
| AssistiveTouch gán thao tác cho chạm một lần · gán phím tắt | Cao · TB | https://support.apple.com/en-us/111794 · https://tidbits.com/2022/07/22/use-assistivetouch-for-customizable-shortcuts-on-the-iphone-and-ipad/ |
| Đang gọi vẫn mở được app khác, chạm chỗ xanh để quay lại | Cao | https://support.apple.com/guide/iphone/iph3c9951d7/ios |
| Trong cuộc gọi có thể cho xem màn hình; muốn điều khiển thì phải là người trong danh bạ | Cao | https://support.apple.com/guide/iphone/iph316a8f125/ios · https://support.apple.com/guide/iphone/request-give-remote-control-a-phone-call-iph6e7a02453/ios |
| Cài đặt người gọi không xác định có thể làm máy không đổ chuông | Cao | https://support.apple.com/en-us/111106 |
| Safari có thể xóa dữ liệu trang sau 7 ngày dùng mà không ghé | TB | https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/ |
| Phím tắt có tác vụ "Hiển thị cảnh báo" | TB, chỉ đọc qua kết quả tìm kiếm | https://support.apple.com/guide/shortcuts/use-the-show-alert-action-apdb9661c761/ios |
| Menu Phím tắt có lúc không hiện ngoài app Phím tắt | Thấp | https://www.applevis.com/forum/ios-ipados/shortcuts-not-working-outside-shortcuts-app |
| `CallScreeningService`: số ngoài danh bạ, cả hai chiều, phải trả lời trong 5 giây | Cao | https://developer.android.com/reference/android/telecom/CallScreeningService |
| Rung qua thông báo bị bỏ khi đang gọi, nên dùng `Vibrator` | Cao, AOSP | https://android.googlesource.com/platform/frameworks/base/+/refs/heads/main/services/core/java/com/android/server/notification/NotificationAttentionHelper.java |
| Thời gian thông báo nổi do hệ thống quyết | Cao, AOSP | https://android.googlesource.com/platform/frameworks/base/+/refs/heads/main/packages/SystemUI/res/values/config.xml |
| Khi đang gọi, tiếng đọc đi sang đường thoại | Cao cho AOSP; từng hãng: Thấp | https://android.googlesource.com/platform/frameworks/av/+/refs/heads/main/services/audiopolicy/enginedefault/src/Engine.cpp |
| Ô Cài đặt nhanh | Cao | https://developer.android.com/develop/ui/views/quicksettings-tiles |
| Google Play hạn chế app theo dõi người lớn · thử kín 12 người, 14 ngày | Cao | https://support.google.com/googleplay/android-developer/answer/9888380 · https://support.google.com/googleplay/android-developer/answer/14151465 |
| Theo Cục Viễn thông, các bộ gọi ra có hiện tên; Vietnamobile và máy bàn thì chưa | TB | https://vietnamnet.vn/732-so-dien-thoai-di-dong-cua-cac-co-quan-nha-nuoc-da-duoc-dinh-danh-2341048.html |
| MCP: bản chuẩn 2026-07-28, không cần phiên | Cao | https://modelcontextprotocol.io/specification/2026-07-28/changelog |
| Claude: thêm máy chủ trên web, dùng trên điện thoại · điều kiện vào danh bạ | Cao | https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities · https://claude.com/docs/connectors/building/submission |
| ChatGPT: máy chủ tự thêm chỉ dùng trên web | Cao | https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-connectors |
