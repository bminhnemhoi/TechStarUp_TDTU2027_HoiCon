# BRIEF bản 2 — bổ sung ngày 20/11/2026 (đọc sau BRIEF.md; chỗ nào khác nhau thì bản này thắng)

Căn cứ: `research/R4-cong-nghe-va-tinh-nang.md`, `research/R5-chien-luoc-kinh-doanh.md`, và phát hiện mới về đối thủ.
Mọi ràng buộc trung thực ở BRIEF mục 4 vẫn giữ nguyên. Số liệu mới chỉ dùng khi R4/R5 xếp mức A, hoặc mức B kèm tên nguồn.

## 1. Định vị (đã sửa)

- **Một câu:** SafePause là lớp an toàn trước giao dịch: một nhịp dừng đúng lúc sắp mất tiền, và một ý kiến thứ hai từ AI
  cùng người thân tin cậy.
- **Không bán "ứng dụng chặn lừa đảo"** (đã có nhiều công cụ miễn phí). Bán *một ý kiến thứ hai đúng khoảnh khắc*.
- **Câu khác biệt được phép dùng:** "Tại Việt Nam, nhóm chưa thấy giải pháp nào dừng đúng lúc sắp chuyển tiền và gọi người
  thân vào cuộc, bằng tiếng Việt (tính đến tháng 11/2026)." **Cấm:** "chưa ai", "duy nhất", "đầu tiên", "trên thế giới chưa có".
- **Sự thật phải nói đúng về nước ngoài:** đã có sản phẩm kéo người nhà vào cuộc — Truecaller Family Protection (toàn cầu từ
  3/2026, miễn phí: người quản trị gia đình nhận cảnh báo cuộc gọi nghi lừa đảo, ngắt được cuộc gọi từ xa trên Android);
  Trend Micro ScamCheck Family Circle (5/2026); Aura Trusted Family Access (9/2026); OnGuardAI, Savi (Bắc Mỹ, 2026, AI phân
  tích nội dung cuộc gọi). Đây là bằng chứng hướng đi đúng, không phải điều phải giấu.
- **SafePause khác ở đâu (5 điểm, mỗi điểm kèm điểm yếu thật ở R3/R5):**
  1. Bám **chuỗi hành vi** (đang nghe số lạ → mở ứng dụng ngân hàng), không cần số gọi đến đã bị gắn nhãn lừa đảo.
  2. **Không nghe, không ghi âm** nội dung cuộc gọi; không đọc tin nhắn.
  3. **Bản địa:** tiếng Việt, Zalo, kho thủ đoạn Việt Nam.
  4. **Vòng khép kín năm lớp:** trước – trong – sau, gồm cả Giờ vàng và Diễn tập.
  5. **Trung lập** giữa các ngân hàng, ví, nhà mạng.

## 2. Tính năng bản 2 — bốn tầng theo mức sẵn sàng (luôn ghi rõ tầng)

| Tầng | Tính năng |
|---|---|
| **Đã có trong bản thử nghiệm** | Lính gác (khoảng dừng an toàn, luật trên máy) · Vòng tin cậy qua Zalo (đang chạy bản giả lập) · Hỏi nhanh tra số, link, tài khoản (phía máy chủ) · Giờ vàng (phía máy chủ) · Diễn tập (chờ duyệt kịch bản) · 5 tác tử AI |
| **Làm tiếp — mục tiêu trước Chung kết 07/01/2027** (mới có thiết kế giao diện, chưa viết mã; **không ghi "đang làm"**) | Hỏi nhanh bằng **ảnh chụp màn hình: đọc chữ và che dữ liệu định danh ngay trên máy**, chỉ gửi phần đã che khi người dùng đồng ý · **Quét mã QR an toàn** trước khi thanh toán · **Lối tắt Hỏi nhanh** (ô Cài đặt nhanh, widget) · **Giờ vàng hoàn chỉnh** trên ứng dụng: kịch bản gọi ngân hàng theo số chính thức, đơn trình báo soạn sẵn · chạy bộ đánh giá với mô hình ngôn ngữ thật, đo trên máy thật, thí điểm gia đình đầu tiên |
| **Năm 2027** | Vòng tin cậy hai chiều (cha mẹ ↔ con học xa, vợ ↔ chồng, bạn cùng phòng) · chế độ tân sinh viên và gói Trường học · **Tác tử Tình báo thủ đoạn** và **Tác tử Kiểm định đối kháng** · Zalo Mini App · **Diễn tập bằng trò chuyện với AI đóng vai kẻ gian** · Hỏi nhanh bằng giọng nói · cảnh báo cài ứng dụng ngoài cửa hàng · bản iOS rút gọn |
| **Nghiên cứu dài hạn (từ 2028)** | Mô hình ngôn ngữ nhỏ chạy hẳn trên máy (giải thích ngoại tuyến) · **Cổng đối tác**: tín hiệu rủi ro ẩn danh cho ngân hàng, trường học · kiểm tra đích nhận tiền · mạng cảnh báo cộng đồng · mở rộng Đông Nam Á |

**Chủ động không làm** (nêu như một lựa chọn có nguyên tắc): nghe hoặc ghi âm cuộc gọi bằng AI; đọc SMS, dùng quyền
Accessibility; hứa "phát hiện deepfake"; bot "câu giờ" kẻ gian; tự khóa tài khoản thay ngân hàng.

**Lập trường về AI trên máy (nói đúng, không thổi phồng):** "Xử lý trên máy trước" — đọc chữ trong ảnh (ML Kit, chạy trên mọi
máy Android 10 trở lên, có hỗ trợ tiếng Việt), quét QR, tách link và số tài khoản, che dữ liệu định danh: đều chạy trên máy,
không cần mô hình ngôn ngữ. Mô hình ngôn ngữ chạy trên máy (Gemini Nano, Gemma) hiện chỉ có trên một số máy đời mới và chưa
được kiểm định tiếng Việt ⇒ xếp vào nghiên cứu dài hạn. Đường "khoảng dừng an toàn" luôn là luật tất định, không AI.
Chất lượng đọc chữ tiếng Việt trên ảnh chụp Zalo/SMS nhóm **chưa đo**.

## 3. Đội tác tử bản 2: "5 + 2 + 1"

- **5 tác tử tuyến đầu (đã có):** Chấm rủi ro · Can thiệp · Xác minh · Hồ sơ vụ việc · Huấn luyện. Con người duyệt mọi bước có hệ quả.
- **2 tác tử hậu trường (lộ trình 2027):** *Tình báo thủ đoạn* — đọc cảnh báo chính thức (Bộ Công an, Ngân hàng Nhà nước,
  ngân hàng), soạn bản nháp kịch bản và bản tin, **chỉ có công cụ đọc, người duyệt bắt buộc**; *Kiểm định đối kháng* — tự
  sinh biến thể thủ đoạn và ca chèn lệnh để thử chính hệ thống, người duyệt.
- **1 Cổng đối tác (dài hạn):** tín hiệu gộp, ẩn danh cho ngân hàng và trường học; chỉ có nghĩa khi có đối tác.
- **Việc số một trước khi thêm tác tử:** chạy bộ 110 kịch bản + 17 ca chèn lệnh với mô hình thật.
- Không biến thành tác tử: cá nhân hóa (chỉ là hồ sơ rủi ro), giọng nói (lớp giao diện), "tác tử quản lý".

## 4. Tầm nhìn và ba chặng

**Tầm nhìn:** trở thành lớp an toàn trước giao dịch của người Việt — ngân hàng, ví, trường học, doanh nghiệp cùng gọi vào một
"vòng tin cậy" — rồi mở sang Đông Nam Á, nơi thủ đoạn tương tự.

| Chặng | Thời gian | Khách hàng và kênh | Doanh thu | Điều kiện đi tiếp |
|---|---|---|---|---|
| **1. Bàn đạp** | 11/2026 – giữa 2027 | Sinh viên TDTU là **kênh phân phối**: mỗi sinh viên cài cho cha mẹ, ông bà và được bảo vệ ngược lại (một lượt cài tạo một vòng 2–4 người). TP.HCM | Miễn phí; chương trình cộng đồng có tài trợ là doanh thu đầu tiên | Ba số đo: tỷ lệ cấp quyền, tỷ lệ người thân phản hồi, tỷ lệ báo nhầm |
| **2. Mở kênh** | 2027 – 2028 | Gói Trường học, doanh nghiệp (bán bằng số đo của TDTU); gói gia đình trả phí; đối tác B2B2C đầu tiên | Doanh thu lặp lại | Có pháp nhân, một đối tác trả phí, giữ chân người dùng |
| **3. Nền tảng** | từ 2029 | Ngân hàng, ví, nhà mạng, bảo hiểm (B2B2C); API tín hiệu rủi ro; nước Đông Nam Á đầu tiên | B2B2C là động cơ lợi nhuận | Số liệu hiệu quả được bên thứ ba kiểm chứng |

## 5. Sáu hướng kinh doanh — thứ tự ưu tiên (R5)

1. **Cá nhân miễn phí + thí điểm tại TDTU** — bàn đạp; hai việc làm được khi chưa có pháp nhân.
2. **Chương trình cộng đồng có tài trợ** — doanh thu đầu tiên, chu kỳ bán ngắn, cửa phụ vào ngân hàng.
3. **Gói trả phí cho trường, doanh nghiệp** — doanh thu lặp lại đầu tiên (giá theo đầu người: giả định, chưa khảo sát).
4. **B2B2C qua ngân hàng, ví, nhà mạng** — đáng tiền nhất, khó tới nhất; cần pháp nhân và số liệu.
5. **Bán kèm bảo hiểm lừa đảo** — tăng giá trị gói gia đình, từ 2028.
6. **API tín hiệu rủi ro** — quyền chọn sau 2029; bán sớm sẽ đụng lời hứa riêng tư.

**Logic:** cá nhân miễn phí để tạo mạng lưới; gia đình trả cho sự yên tâm; tổ chức trả cho quy mô.
**Tiền lệ có nguồn (mức A trong R5):** ngân hàng BPI (Philippines) tặng khách 12 tháng Whoscall Premium Basic (08/2026), RCBC
gia hạn (11/2026); F-Secure: khoảng 82% doanh thu 2025 đến qua khoảng 200 đối tác; Aura: hơn 300 triệu USD doanh thu định kỳ
năm 2025, bán qua kênh phúc lợi doanh nghiệp và trường học; KnowBe4 định giá đào tạo theo đầu người.
**Hào bảo vệ:** mạng vòng tin cậy đã đồng ý, vị thế trung lập, kho kịch bản tiếng Việt — không phải thuật toán.
**Điểm yếu nói thẳng:** ba sinh viên, chưa có người dùng thật; Google và ngân hàng có thể tự làm phần khoảng dừng; gói năm
490.000 đồng cao hơn Truecaller Family (455.000 đồng).

## 6. Business Model Canvas bản 2 (câu chữ dùng thẳng được)

1. **Phân khúc khách hàng:** gia đình có người cao tuổi (người trả: con 25–45 tuổi) · sinh viên 18–22 và phụ huynh · trường đại học, doanh nghiệp · ngân hàng, ví, bảo hiểm, nhà mạng · nhà tài trợ, quỹ.
2. **Giải pháp giá trị:** một nhịp dừng đúng lúc sắp mất tiền, ngay trên máy, không cần mạng · một ý kiến thứ hai trong khoảng 30 giây (AI + người thân) · một nơi để hỏi cho mọi cửa ngõ · không ghi âm, không đọc tin nhắn, cảnh báo chứ không khóa · với đối tác: lớp an toàn trước giao dịch.
3. **Kênh:** sinh viên cài cho cả nhà, đại sứ từng lớp · Zalo · Trường, Đoàn – Hội (mùa tân sinh viên, Tết) · ứng dụng đối tác đồng thương hiệu (lộ trình) · Google Play sau thí điểm.
4. **Quan hệ khách hàng:** mỗi người mời 1–4 người thân · diễn tập liều nhỏ, lặp lại, có đo · AI tự động, người duyệt bước quan trọng · Giờ vàng sau sự cố · đồng ý từng mục đích, rút lại được.
5. **Dòng doanh thu:** cá nhân 0 đồng · Vòng tin cậy 49.000 đồng/tháng hoặc 490.000 đồng/năm · đối tác 5.000 đồng/người dùng hoạt động/tháng + phí triển khai · trường, doanh nghiệp theo đầu người (chưa khảo sát giá) · tài trợ chương trình cộng đồng; về sau bảo hiểm, API.
6. **Tài nguyên chính:** ba kỹ sư TDTU · bản thử nghiệm năm lớp · kho 110 kịch bản tiếng Việt · kiến trúc riêng tư từ thiết kế · mạng lưới sinh viên và gia đình TDTU.
7. **Hoạt động chính:** vận hành và đo (độ trễ, báo nhầm) · thí điểm, khảo sát, công bố số đo · cập nhật kịch bản thủ đoạn · chiến dịch mật khẩu gia đình, Tết, tân sinh viên · bán cho tổ chức sau thí điểm.
8. **Đối tác chính (đều là mục tiêu, chưa có thỏa thuận):** TDTU · Zalo và nhà cung cấp mô hình AI · nguồn cảnh báo (nTrust, Chống Lừa Đảo, công an) · ngân hàng, ví, bảo hiểm · chương trình tài trợ, vườn ươm.
9. **Cấu trúc chi phí:** nhân sự (lớn nhất) · máy chủ, AI, giọng nói, tin Zalo (khoảng 6.900 đồng/gia đình trả phí/tháng, ước tính) · marketing cộng đồng · pháp lý, bảo mật.

## 7. Số liệu thị trường mới dùng được (mức A trong R5 — ghi đúng nguồn như R5)

- Toàn cầu: khoảng 442 tỷ USD thiệt hại do lừa đảo, khảo sát 42 nước (GASA/Feedzai, 10/2025).
- Đông Nam Á: 23,6 tỷ USD ở 6 nước (VnExpress International, 17/09/2025; không có số riêng Việt Nam).
- Việt Nam: gần 90% người trưởng thành có tài khoản ngân hàng (VnEconomy, 02/03/2026); hơn 8.000 tỷ đồng thiệt hại năm 2025.
- Tài chính: giữ kịch bản cơ sở trong FACTS. Thêm hai ý trung thực từ R5 (ghi "ước tính của nhóm"): năm 2029 hòa vốn ở khoảng
  7,4 tỷ đồng doanh thu; nếu không có đối tác nào, năm 2029 vẫn lỗ.
- Khảo sát sơ cấp: **chưa có kết quả**. Chỉ nói "đã có kế hoạch" (350 phản hồi + 8–10 phỏng vấn sâu, R5 mục 9).

## 8. Tư liệu hình ảnh dùng chung

- Ảnh thật có giấy phép: `web-demo/assets/photos/` (xem `photos.json`, ghi công từng ảnh).
- **Ảnh chụp phần đầu bài báo thật** (tên báo, tiêu đề, ngày): `assets/news/` + `news.json` — dùng như trích dẫn, luôn kèm tên báo và ngày; không cắt ghép chữ.
- Ảnh giao diện sản phẩm: `web-demo/screens/` (nguyên mẫu ứng dụng + web, có nhãn trạng thái từng màn) và `web-demo/demo.html` (mô phỏng). Trang giới thiệu: `web-demo/index.html`.
- Quy tắc số liệu trên slide, video, landing: ít số, viết bằng lời thường; chú thích trung thực ngắn ("đo trên máy ảo", "chế độ mô phỏng").
