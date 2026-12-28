# R4 — Công nghệ, đội tác tử và danh mục tính năng mở rộng cho SafePause (20/11/2026)

> Người làm: agent nghiên cứu công nghệ (Claude), cho hồ sơ cấp Trường (InnoStartup Challenge 2026–2027).
> Tài liệu này **bổ sung** cho `R2-khoa-hoc-va-can-thiep.md` (đã có F1–F11) và `R3-doi-thu-thi-truong.md` (ma trận đối thủ);
> không lặp lại. Trích "R2[30]" nghĩa là nguồn số 30 trong danh mục của R2. Đây là **đề xuất nghiên cứu**, chưa phải task
> trong `docs/ROADMAP.md`; đội 3 sinh viên nên mọi mục đều ghi rõ mức sẵn sàng.

## 0. Cách đọc và giới hạn

| Nhãn | Nghĩa | Dùng trong hồ sơ? |
|---|---|---|
| **A** | Đã mở trang gốc trong phiên 20/11/2026 (đọc qua công cụ trích nội dung tự động) | Được, kèm tên nguồn |
| **B** | Lấy từ phần tóm tắt của công cụ tìm kiếm cho một trang có tên và URL; **chưa mở trang** | Mở lại URL rồi mới trích số |
| **C** | Chưa kiểm chứng trong phiên này (kiến thức nền của người viết, hoặc nguồn không khớp nhau) | Không trích; chỉ định hướng |

Nhãn khác: **[SUY LUẬN]** = nhóm tự lập luận từ các nguồn; **[ĐỀ XUẤT]** = kiến nghị.
Giới hạn: khoảng 37 lượt tìm/đọc; công cụ tìm kiếm đặt tại Mỹ nên nguồn tiếng Việt thưa. **Nhóm chưa đo bất kỳ mô hình
AI nào trên điện thoại thật**; mọi nhận định về tốc độ trên máy tầm trung là suy luận từ số liệu của nhà phát hành.
Không tìm được nguồn cho "OnGuardAI" — không đưa vào bảng.

## 1. Tóm tắt điều hành

1. **AI trên máy đã dùng được ngay cho ba việc không cần mô hình ngôn ngữ lớn:** đọc chữ trong ảnh chụp màn hình (ML Kit
   Text Recognition có tiếng Việt [13]), quét mã QR, và che dữ liệu định danh trước khi nội dung rời máy. Đây là phần nên đưa vào hồ sơ như việc làm được.
2. **Mô hình ngôn ngữ trên máy chưa thể là nền cho người dùng Việt Nam phổ thông.** Gemini Nano chỉ có trên danh sách máy
   nhất định, chỉ chạy khi ứng dụng ở tiền cảnh, có hạn mức theo ứng dụng [1]; Prompt API mới ở mức beta [2] và tài liệu chỉ
   ghi đã kiểm định tiếng Anh, tiếng Hàn [3]. Gemma 4 E2B nặng 2.583 MB và số đo công bố là trên máy cao cấp nhất [5]. ⇒ ghi là **lộ trình nghiên cứu**.
3. **Google Scam Detection chưa có Việt Nam và chưa có tiếng Việt** trong các danh sách đã thấy (9/2026) [9]. Lớp bảo vệ
   trong cuộc gọi của Android 16 (chặn bật cài app ngoài cửa hàng và Accessibility khi đang gọi với số lạ) xác nhận hướng
   Lính gác là đúng, đồng thời là áp lực thời gian [10].
4. **Đội tác tử v2 = 5 + 2 + 1:** giữ 5 tác tử trong luồng sự cố; thêm 2 tác tử hậu trường có người duyệt (Tình báo thủ
   đoạn, Kiểm định đối kháng); 1 cổng đối tác là lộ trình. "Cá nhân hóa" và "giọng nói" nên là **năng lực dùng chung**, không phải tác tử mới.
5. **Tiền lệ công khai gần nhất:** Commonwealth Bank (Úc) dùng tác tử AI đề xuất luật phát hiện gian lận, nhân viên duyệt
   cuối [18]; Truecaller cho người quản trị gia đình nhận cảnh báo và ngắt cuộc gọi từ xa [21]; Trend Micro báo đồng thời
   cho chủ nhóm và người đang bị nhắm [26]. Ô "người thân" trong ma trận R3 **không còn trống ở nước ngoài** — phải nói thật trong hồ sơ.
6. **12 tính năng đề xuất đưa vào hồ sơ** ở mục 5.6: 6 mục không có rào cản kỹ thuật (đội chỉ nên cam kết 2–3 mục trước 01/2027), 4 mục cho năm 2027, 2 mục nghiên cứu dài hạn.
7. **Việc cần làm trước mọi tác tử mới:** chạy bộ đánh giá 110 kịch bản + 17 ca chèn lệnh với mô hình ngôn ngữ thật (hiện mới ở chế độ mô phỏng — FACTS dòng 33).

## 2. AI trên thiết bị (on-device AI) — thực trạng tới 11/2026

### 2.1 Bảng thực trạng

| Hướng | Thực trạng (nguồn, tin cậy) | Phần cứng | Tiếng Việt | Giấy phép | Rủi ro chính | Dùng cho SafePause? |
|---|---|---|---|---|---|---|
| **Gemini Nano qua AICore + ML Kit GenAI** | Bộ API gồm: truy cập mô hình trực tiếp (văn bản hoặc ảnh + văn bản, đầu ra có cấu trúc, khai báo công cụ), `AgentRunner`, nhận dạng tiếng nói, dịch tiếng nói, đọc văn bản, mô tả ảnh, tóm tắt, soát lỗi, viết lại, embedding [1] (A). Prompt API ở mức **beta**, không có cam kết dịch vụ [2] (A) | Danh sách máy chia theo đời Gemini Nano 2, 3, 4: Pixel 9–11, Galaxy S25/S26 và dòng Z, cùng một số máy POCO, Redmi, realme, vivo, Xiaomi, OPPO [1] (A). Phiên bản mô hình tùy RAM, hệ điều hành, trạng thái cập nhật AICore | Trang tổng quan **không nêu** tiếng Việt, chỉ ghi "hỗ trợ ngôn ngữ tùy cấu hình máy" [1] (A). Tài liệu Prompt API ghi đã kiểm định: tiếng Anh, tiếng Hàn [3] (B) | Dịch vụ của Google, không phải mã mở | Chỉ suy luận được khi ứng dụng là ứng dụng tiền cảnh trên cùng; dùng foreground service cũng bị chặn; có hạn mức theo ứng dụng và lỗi `BUSY`; cùng một câu lệnh có thể cho kết quả khác giữa các phiên bản [1] (A) | **Cơ hội, không phải nền.** Nếu máy có sẵn thì dùng thêm; không thiết kế tính năng nào phụ thuộc vào nó |
| **Gemma 3n / Gemma 4 qua LiteRT-LM** | LiteRT-LM là lớp chạy mô hình ngôn ngữ trên Android, iOS, web, máy tính, IoT; API Kotlin ổn định, Swift bản xem trước; có gọi hàm với giải mã ràng buộc; tăng tốc CPU, GPU, NPU (Android) [5] (A) | Tệp mô hình: Gemma4-E2B 2.583 MB; Gemma-3n-E2B 2.965 MB; Gemma3-1B 1.005 MB; Qwen3-0.6B 586 MB; FunctionGemma 289 MB [5] (A). Gemma 4 E2B trên Galaxy S26 Ultra (CPU): 47 token/giây, token đầu sau 1,8 giây, đỉnh bộ nhớ 1.733 MB; trên Raspberry Pi 5 (CPU): 8 token/giây, token đầu sau 7,8 giây [5] (A). Gemma 3n: Google ghi chạy được với khoảng 2 GB (E2B) và 3 GB (E4B) bộ nhớ [4] (B) | Gemma 3n: 140 ngôn ngữ văn bản, 35 ngôn ngữ đa phương thức [4] (B). **Chưa có số đo chất lượng riêng cho tiếng Việt** | Gemma 3n: điều khoản Gemma [4] (B). Gemma 4: chưa kiểm chứng (C) | Tệp tải 0,6–3 GB; nóng máy, hao pin; không có số đo trên máy tầm trung; dung lượng trống của máy người lớn tuổi | **Lộ trình nghiên cứu.** Gói tải thêm tự chọn cho máy mạnh; đo bằng bộ 110 kịch bản trước khi hứa |
| **Runtime mã mở khác** (llama.cpp, ExecuTorch, ONNX Runtime) | ExecuTorch đã có bản 1.0 [7] (B). Các bài so sánh tìm được chủ yếu là blog và trang của hãng cạnh tranh; chưa thấy số đo độc lập trên điện thoại đời 2026 [7] (C) | Tùy mô hình | Tùy mô hình | Mã mở (giấy phép từng dự án: chưa kiểm chứng) | Tự đóng gói JNI, tự bảo trì | Không cần thêm; nếu làm thì chọn một (LiteRT-LM có API Kotlin ổn định) |
| **Apple Foundation Models** | Khung lập trình gọi mô hình trên máy của Apple Intelligence; cần máy tương thích, người dùng đã bật Apple Intelligence và ngôn ngữ hệ thống được hỗ trợ [8] (B, một phần là bài diễn đàn) | iPhone, iPad, Mac hỗ trợ Apple Intelligence | Tiếng Việt được thêm ở iOS 26.1 [8] (B) | Của Apple | Chỉ máy đời mới; ngoài phạm vi MVP Android | **Ghi vào lộ trình iOS rút gọn**, không làm trước 2027 |
| **Google Scam Detection** (Phone, Messages) | Tin nhắn: Mỹ, Úc, Canada, Pháp, Đức, Ấn Độ, Nhật, Mexico, Singapore, Anh…; tiếng Anh, Ả Rập, Pháp, Đức, Nhật, Bồ Đào Nha, Tây Ban Nha; Pixel 6 trở lên. Cuộc gọi: Pixel 9 trở lên ở 12 nước; đang mở sang Galaxy S26 tại Mỹ; tắt mặc định, xử lý trên máy [9] (B) | Máy Pixel và máy cao cấp | **Không thấy** Việt Nam hay tiếng Việt trong các danh sách [9] (B) | Tính năng nền tảng | Có thể tới Việt Nam bất cứ lúc nào | Không cạnh tranh ở "nghe nội dung"; khác biệt là chuỗi hành vi + Vòng tin cậy + Giờ vàng |
| **Lớp bảo vệ trong cuộc gọi của Android 16** | Khi đang gọi với số không có trong danh bạ: chặn bật quyền cài ứng dụng ngoài cửa hàng và chặn bật Accessibility; xử lý hoàn toàn trên máy; một phần mở xuống các bản Android cũ hơn [10] (B) | Android 16 (một phần từ Android 11, Android 6 với Play Protect) | Không phụ thuộc ngôn ngữ | Tính năng nền tảng | Kẻ gian dặn nạn nhân cúp máy, cài xong rồi gọi lại [10] (B) | Bằng chứng cho F3 của R2; Lính gác phủ máy đời cũ và phủ cả bước "cúp máy rồi làm theo" |
| **Nhận dạng tiếng nói tiếng Việt trên máy** | PhoWhisper (VinAI): 5 cỡ từ tiny 39 triệu tới large 1,55 tỷ tham số; tinh chỉnh trên 844 giờ; WER bản large 4,67 (VIVOS), 8,14 (CMV-Vi); bản tiny 10,41 và 19,05 [11] (B). Mô hình Zipformer tiếng Việt cho sherpa-onnx: gói INT8 khoảng 75 MB, WER khoảng 7,7% trên GigaSpeech2-vi theo một dự án cộng đồng [12] (C) | Bản tiny/nhỏ chạy CPU điện thoại (chưa đo) | Có, nhưng tên riêng, số, từ mượn dễ sai [12] (C) | PhoWhisper: thẻ mô hình ghi BSD-3-Clause, kho mã lại dẫn Apache 2.0 — **phải đọc tệp LICENSE** [11] (B). sherpa-onnx: Apache 2.0 [12] (C) | Giọng vùng miền, tiếng ồn; ứng dụng thường không thu được âm thanh cuộc gọi (C, nền) | **Chỉ cho câu người dùng tự nói** ("Hỏi nhanh bằng giọng nói"). Không bao giờ cho cuộc gọi |
| **Đọc chữ trong ảnh (OCR)** | ML Kit Text Recognition v2 chạy trên máy; tiếng Việt (chữ Latinh) ở tầng "Supported" [13] (B). PaddleOCR: có mô hình đa ngữ, mã mở (C, nền) | Máy Android phổ thông [13] (B) | Có [13]; chất lượng trên ảnh chụp Zalo/SMS có dấu: **phải tự đo** | ML Kit: điều khoản Google; PaddleOCR: chưa kiểm chứng | Ảnh mờ, chữ nhỏ, ảnh chụp lại màn hình | **Làm ngay** — nền của "chụp màn hình → kiểm tra" |
| **Quét mã QR** | ML Kit Barcode Scanning và Google code scanner (quét không cần xin quyền camera) (C, nền — mở tài liệu trước khi viết vào hồ sơ) | Mọi máy có camera | Không phụ thuộc | Điều khoản Google | Mã QR dẫn tới link rút gọn nhiều tầng | **Làm ngay** — giải mã trên máy, chỉ gửi giá trị băm |
| **Mô hình phân loại nhỏ tiếng Việt** | Có công trình dùng PhoBERT phân loại thư/tin rác tiếng Việt; một nghiên cứu được trích đạt 99,53% trên **tin rác**, không phải lừa đảo; nguồn gốc chưa tìm được [14] (C). EmbeddingGemma 2 bản văn bản 165 MB chạy trên máy [5] (A) | CPU điện thoại (chưa đo) | Chưa tìm thấy bộ dữ liệu công khai về **hội thoại lừa đảo tiếng Việt** trong phiên này | PhoBERT: chưa kiểm chứng, phải đọc LICENSE | Thiếu dữ liệu huấn luyện; 110 kịch bản của nhóm chỉ đủ để đánh giá; mô hình quá nhạy từ khóa (R2[25]) | **2027**, sau khi có dữ liệu thí điểm có đồng ý |

### 2.2 Máy của người dùng Việt Nam phổ thông chạy được gì

- Theo Omdia (qua VnEconomy), hơn 60% điện thoại bán ra ở Đông Nam Á thuộc phân khúc dưới 200 USD; thị trường Việt Nam quý I/2026 giảm 12% chủ yếu do phân khúc này sụt [33] (B). Một bài bán lẻ ghi cấu hình phổ biến quanh 5 triệu đồng là Helio G99, RAM 8 GB [33] (C). **Chưa có nguồn nào về phân bố RAM của máy người cao tuổi đang dùng** (thường là máy cũ, máy con cháu cho lại).
- [SUY LUẬN] Ba mức khả năng:

| Mức máy | Chạy được | Không chạy được |
|---|---|---|
| Mọi máy Android 10 trở lên (mục tiêu của Lính gác) | Luật tất định; OCR; quét QR; tách link, số tài khoản; che dữ liệu định danh; đọc to bằng giọng tổng hợp sẵn có | Mô hình ngôn ngữ |
| Máy tầm trung RAM 8 GB | Thêm: nhận dạng câu nói ngắn bằng mô hình nhỏ; bộ phân loại nhỏ (chưa đo) | Mô hình ngôn ngữ cỡ Gemma E2B ở tốc độ dễ chịu (số đo gần nhất là Raspberry Pi 5: 8 token/giây, chờ 7,8 giây [5]) |
| Máy có Gemini Nano hoặc máy cao cấp | Thêm: giải thích ngoại tuyến bằng mô hình ngôn ngữ | — |

### 2.3 Kết luận: SafePause dùng AI trên máy cho việc gì

[ĐỀ XUẤT] Nguyên tắc "**máy trước, máy chủ sau, luật là sàn**":

| Tầng | Chạy ở đâu | Công nghệ | Việc | Trạng thái |
|---|---|---|---|---|
| T0 | Trên máy | Luật tất định | Khoảng dừng an toàn — **không đổi, không mô hình ngôn ngữ, không mạng, hiện trong 3 giây** | Đã có (máy ảo) |
| T1 | Trên máy | ML Kit OCR, quét QR, biểu thức chính quy, `PiiMasker` có sẵn | Hỏi nhanh: đọc ảnh chụp, giải mã QR, tách link/số tài khoản, **che dữ liệu trước khi rời máy**, soát dấu hiệu đỏ bằng luật | Làm được trước 01/2027 |
| T2 | Trên máy, tự chọn | Mô hình phân loại nhỏ; Gemini Nano nếu máy có; Gemma tải thêm | Giải thích ngoại tuyến; chỉ được **nâng** mức rủi ro | 2027 – nghiên cứu |
| T3 | Máy chủ | 5 tác tử LangGraph + MCP | Xác minh với nguồn cảnh báo, điều phối Vòng tin cậy, hồ sơ vụ việc, diễn tập | Đã có (mô phỏng) |

Câu có thể dùng trong hồ sơ: "Ảnh chụp và mã QR được đọc ngay trên máy; chỉ phần văn bản đã che dữ liệu định danh mới được gửi đi, và chỉ khi người dùng bấm đồng ý." (Đúng khi T1 đã xây; hiện là lộ trình.)

### 2.4 Việc vẫn nên để máy chủ

Xác minh cần dữ liệu mới (số, link, tài khoản bị cảnh báo); gửi Zalo qua bộ kiểm hạn mức; lập hồ sơ; kho kịch bản; mọi lời gọi mô hình lớn (qua `llm_router`). Lý do: cần dữ liệu cập nhật, cần trace và ngân sách, và cần bộ đánh giá chạy được trên cùng một phiên bản mô hình — điều AICore không bảo đảm [1].

## 3. Đội tác tử (multi-agent)

### 3.1 Thực hành 2025–2026

| Chủ đề | Điều nguồn nêu | Ý nghĩa với SafePause | Nguồn, tin cậy |
|---|---|---|---|
| LangGraph | Bản 1.0 (10/2025) là bản ổn định; tạm dừng chờ người duyệt là tính năng hạng nhất (`interrupt`, tiếp tục bằng `Command`); checkpointer giữ trạng thái theo phiên, Store giữ bộ nhớ qua nhiều phiên | Kiến trúc hiện có (AsyncPostgresSaver + điểm dừng chờ người) đúng với thực hành chuẩn; bộ nhớ dài hạn dùng Store, không cần thư viện mới | [16] (B) |
| MCP và A2A | A2A về Linux Foundation 6/2025, bản 1.0 tháng 3/2026, hơn 150 tổ chức ủng hộ (4/2026); Linux Foundation mô tả: A2A cho tác tử nói chuyện với tác tử **qua ranh giới tổ chức**, MCP cho tác tử nối công cụ và dữ liệu nội bộ. Axios (17/8/2026) đưa tin A2A chuyển về Agentic AI Foundation | Trong nội bộ: giữ MCP. A2A chỉ có nghĩa khi có đối tác (ngân hàng, trường) có tác tử riêng ⇒ lộ trình | [15] (B; tin chuyển quỹ: một nguồn) |
| Chống chèn lệnh | Beurer-Kellner và cộng sự (2025): sáu mẫu thiết kế giới hạn việc tác tử được làm sau khi đọc nội dung không tin cậy. Meta "Agents Rule of Two" (31/10/2025): trong một phiên, tác tử chỉ nên có tối đa hai trong ba — xử lý đầu vào không tin cậy, truy cập dữ liệu nhạy cảm, thay đổi trạng thái | Luật hiện có đã cùng hướng: bọc `<untrusted>`, công cụ có tác dụng phụ chỉ gọi từ node trong danh sách cho phép. Tác tử mới **đọc web** (Tình báo thủ đoạn) không được có công cụ gửi tin hay ghi thẳng vào kho | [17] (B) |
| Giám sát/chuyển giao (supervisor, handoff) | Mẫu phổ biến: node điều phối chuyển việc cho đồ thị con chuyên trách | Không đổi: đồ thị sự cố đã là điều phối tất định; không cần "tác tử quản lý" bằng mô hình ngôn ngữ | [16] (C: nguồn là blog) |
| Đánh giá tác tử | Mô hình ngôn ngữ phát hiện lừa đảo dễ quá nhạy với từ khóa và vỡ khi kẻ gian đổi cách nói (R2[25]); hội thoại lừa đảo do mô hình sinh ra có cấu trúc khớp với thao túng xã hội thật | Bộ đánh giá cần ca đối kháng và cặp "song sinh hợp lệ"; có thể dùng mô hình sinh biến thể, người duyệt | R2[25]; [20] (B) |

### 3.2 Tác tử trong chống lừa đảo — ví dụ công khai

| Nơi | Việc tác tử làm | Con người ở đâu | Số liệu (tự công bố) | Nguồn, tin cậy |
|---|---|---|---|---|
| Commonwealth Bank (Úc), 4/2026 | Tác tử AI dò mẫu gian lận mới trong dữ liệu thanh toán, đánh giá mức nghiêm trọng, **đề xuất luật phát hiện** và sinh mã | Nhân viên duyệt cuối | Tham gia tạo/cập nhật ba phần tư số luật gian lận thẻ; ngân hàng nói thiệt hại gian lận giảm hơn 20% trong nửa đầu năm tài chính 2026 | [18] (B) |
| Commonwealth Bank + Apate.ai | Bot hội thoại (chữ và giọng) giữ chân kẻ gian trên các số "mồi", thu tin tình báo để cảnh báo và chặn | Ngân hàng dùng tin tình báo | "Hàng trăm nghìn cuộc gọi" chuyển sang bot; con số giảm 76% do giám đốc Apate nêu, chưa có nguồn độc lập | [19] (B) |
| O2 Daisy (Anh) | Bot "bà cụ" câu giờ kẻ gian | Nhà mạng vận hành | R3[31] | (B) |
| Charm Security | AI can thiệp với khách hàng đang bị thao túng, bán cho ngân hàng | — | R3[7] | (B) |
| Nghiên cứu | ScamPilot (CHI 2026): giao diện cho người dùng xem và can thiệp vào hội thoại lừa đảo mô phỏng giữa hai tác tử; thí nghiệm N = 150, kết hợp lời khuyên với câu hỏi trắc nghiệm tăng nhận diện lừa đảo 8% mà không làm tăng đa nghi. "Experiencer, Helper, or Observer" (CHI 2026): người cao tuổi đóng ba vai với mô hình ngôn ngữ đóng kẻ gian hoặc nạn nhân. Một nghiên cứu 2025 ghi nhận người dễ tổn thương nhất thường **ít tiếp nhận** trợ giúp của AI nhất | Người tham gia nghiên cứu | Xem nguồn | [20] (B; mã arXiv của từng bài cần đối chiếu) |

Chưa tìm thấy trong phiên này: công trình hay sản phẩm có số đo về tác tử **soạn đơn trình báo / hỗ trợ nạn nhân sau sự cố**. Scamnetic có đường dây hỗ trợ nạn nhân (R3[6]). Lớp Giờ vàng vì vậy là điểm khác biệt nhưng **chưa có bằng chứng ngoài** để dựa vào.

### 3.3 Đề xuất đội tác tử v2 ("5 + 2 + 1")

| # | Tác tử | Nhiệm vụ | Công cụ (MCP) | Dữ liệu | Điểm con người duyệt | Rủi ro | Độ khó | Sẵn sàng |
|---|---|---|---|---|---|---|---|---|
| 1–5 | **Chấm rủi ro · Can thiệp · Xác minh · Hồ sơ vụ việc · Huấn luyện** (giữ nguyên) | Luồng sự cố và diễn tập | zalo, threat, scenario, docs, voice | Sự kiện đã che định danh | Người thân quyết định; người dùng duyệt hồ sơ | Bộ đánh giá mới chạy mô phỏng | — | Đã có; **việc số một: chạy đánh giá với mô hình thật** |
| 6 | **Tình báo thủ đoạn** (hậu trường, chạy theo lịch) | Đọc cảnh báo chính thức (Bộ Công an, Ngân hàng Nhà nước, ngân hàng, Hiệp hội An ninh mạng quốc gia) → soạn **bản nháp** kịch bản theo schema `scenario.v1` + ca đánh giá + bản tin "thủ đoạn đang nóng" (F7 của R2) | Chỉ đọc: tải trang trong danh sách tên miền cho phép; ghi vào **hàng chờ duyệt**, không ghi thẳng kho | Chỉ nguồn công khai; không có dữ liệu người dùng | **Bắt buộc:** một thành viên duyệt từng kịch bản trước khi vào kho và trước khi phát bản tin | Chèn lệnh từ trang web; tin giả; trùng lặp. Giảm bằng: không có công cụ tác dụng phụ (đúng "Rule of Two" [17]), trích nguồn bắt buộc | Trung bình | Nguyên mẫu nội bộ có thể trước 01/2027; vận hành đều: 2027 |
| 7 | **Kiểm định đối kháng** (hậu trường, lúc phát triển) | Sinh biến thể đổi cách nói, ca "song sinh hợp lệ", ca chèn lệnh mới cho bộ đánh giá; báo hồi quy | scenario (đọc), eval (ghi bản nháp) | Chỉ dữ liệu hư cấu | Người duyệt ca trước khi nhập bộ đánh giá | Ca sinh ra lệch thực tế; chi phí mô hình | Trung bình | 2027 (sau khi đánh giá chạy với mô hình thật) |
| +1 | **Cổng đối tác** (lộ trình) | Tổng hợp tín hiệu **ẩn danh, gộp theo ngưỡng** cho ngân hàng, trường học (F11 của R2); về sau nhận yêu cầu từ tác tử của đối tác qua A2A | Đường xử lý tất định + bản tóm tắt định kỳ | Số gộp; cần mục đích đồng ý mới và thỏa thuận xử lý dữ liệu | Người duyệt mọi báo cáo gửi ra ngoài | Tái định danh khi mẫu nhỏ; pháp lý; chưa có đối tác | Cao | Dài hạn |

Không thêm thành tác tử (lý do: mỗi tác tử thêm một bề mặt chèn lệnh và một bộ đánh giá phải duy trì):

| Ý tưởng | Xử lý | Vì sao |
|---|---|---|
| Tác tử Cá nhân hóa | Thành **hồ sơ rủi ro** (bảng dữ liệu + Store), do Huấn luyện và Can thiệp đọc | Chọn bài theo nhóm tuổi/thói quen là luật + tra bảng, không cần suy luận tự do; hồ sơ là dữ liệu nhạy cảm, cần mục đích đồng ý riêng |
| Tác tử Đồng hành giọng nói | Thành **lớp giao diện**: nhận dạng tiếng nói → tác tử Xác minh sẵn có → đọc to | Cùng một bộ não, khác cửa vào; tránh hai bộ lời thoại lệch nhau |
| Tác tử câu giờ kẻ gian | **Không làm** | Cần số "mồi" và hạ tầng nhà mạng như Apate/O2 [19]; ngoài vai trò một ứng dụng dân sự |
| Tác tử "quản lý" điều phối bằng mô hình ngôn ngữ | **Không làm** | Đồ thị tất định đã điều phối; thêm lớp suy luận làm tăng độ trễ và khó kiểm thử |

### 3.4 Nguyên tắc giữ nguyên khi mở rộng

Luật trên máy là sàn, AI chỉ nâng; mọi lời gọi qua `llm_router`; nội dung của kẻ gian và nội dung web bọc `<untrusted>`; công cụ có tác dụng phụ chỉ từ node trong danh sách cho phép; mọi tin mở đầu bằng câu công khai AI; diễn tập gắn cờ `is_drill`.

## 4. Sản phẩm và dự án liên quan — tính năng đặc sắc và bài học

Chỉ ghi điều nguồn nêu. Các dòng "R3[n]" kế thừa từ ma trận R3.

| Sản phẩm | Tính năng đặc sắc (theo nguồn) | Bài học cho SafePause | Nguồn, tin cậy |
|---|---|---|---|
| **Google Scam Detection** | Phát hiện lừa đảo trong cuộc gọi và tin nhắn bằng mô hình trên máy; tắt mặc định với cuộc gọi | Nền tảng sẽ chiếm phần "nghe nội dung" trên máy cao cấp; chưa có Việt Nam, tiếng Việt | [9] (B) |
| **Android 16 – bảo vệ trong cuộc gọi**; cảnh báo khi mở app tài chính lúc đang chia sẻ màn hình | Chặn bật cài app ngoài cửa hàng và Accessibility khi đang gọi với số lạ; cảnh báo 30 giây ở app ngân hàng có tham gia | Cùng triết lý "ma sát đúng lúc"; Lính gác phủ máy cũ, app ngân hàng chưa tham gia, và bước sau khi cúp máy | [10], R3[12] (B) |
| **Apple iOS 26 – Call Screening** | Hỏi lý do gọi của số lạ trước khi đổ chuông; phải tự bật | "Người gác cổng cuộc gọi" là việc của hệ điều hành, không phải của ứng dụng bên thứ ba | [35] (B) |
| **Truecaller Family Protection** | Người quản trị gia đình (tối đa 5 thành viên) nhận cảnh báo khi người thân có cuộc gọi nghi lừa đảo và **ngắt cuộc gọi từ xa** (chỉ Android); toàn cầu từ 3/2026 | Đối thủ lớn đã có "người thân can thiệp". Khác biệt của SafePause: người thân **cùng quyết định có ngữ cảnh**, không điều khiển máy; cảnh báo chứ không khóa | [21] (B) |
| **Whoscall** | Auto Web Checker cảnh báo khi mở link rủi ro; Content Checker cho tải ảnh chụp màn hình để AI đánh giá; ID Security kiểm tra rò rỉ dữ liệu | "Chụp màn hình → kiểm tra" đã thành chuẩn ngành; phải có, không phải điểm khác biệt | [22] (B) |
| **ScamShield** (Singapore) | Một bộ gồm ứng dụng (Check, Report, Block), đường dây 1799 trực 24/7, bot WhatsApp và kênh cảnh báo WhatsApp/Telegram; ghi rõ báo trong app **không phải** trình báo công an | Một thương hiệu, nhiều cửa vào, có người thật nghe máy; nói rõ ranh giới giữa "báo cho app" và "trình báo" | [23] (B) |
| **Bitdefender Scamio** | Chatbot miễn phí trên web, WhatsApp, Messenger, Discord; nhận văn bản, link, mã QR, ảnh chụp; trả kết luận kèm việc nên làm | Gặp người dùng **ở kênh nhắn tin họ đang dùng** ⇒ Zalo Mini App/Zalo OA | [24] (B) |
| **Norton Genie** | Kiểm tra tin nhắn; phát hiện deepfake mới ở giai đoạn thử, chỉ video YouTube tiếng Anh | Hãng lớn cũng chưa làm được deepfake rộng ⇒ không hứa | [25] (B) |
| **McAfee Scam Detector** | Tin nhắn, email, video; "dùng AI trên máy khi có thể"; gộp vào mọi gói; Mỹ, Anh, Úc | "Xử lý trên máy khi có thể" là thông điệp bán hàng được; số chính xác do hãng tự nêu | [25] (B) |
| **Trend Micro ScamCheck – Family Circle** (5/2026) | Khi có lừa đảo mức trung bình/cao nhắm vào một thành viên, **cả chủ nhóm và người đó cùng được báo**; Scam Radar nối tín hiệu qua tin nhắn, cuộc gọi, web | Thêm một đối thủ có "vòng gia đình"; SafePause phải nói rõ phần riêng: tiếng Việt, Zalo, quyết định trong 30 giây, Giờ vàng | [26] (B) |
| **Aura** | Gói gia đình tất cả trong một | R3[10] | (B) |
| **Savi Security** (7/2026) | Người dùng **thêm Savi vào cuộc gọi đang diễn ra** để AI nghe và cảnh báo; sàng lọc hộp thư thoại; gọi vốn 7 triệu USD | Nghe cuộc gọi là hướng có vốn ở Mỹ nhưng âm thanh rời máy — trái nguyên tắc của SafePause; không theo | [27] (B) |
| **Charm Security**, **Scamnetic** | AI can thiệp cho ngân hàng; đường dây hỗ trợ nạn nhân | R3[6][7] | (B) |
| **Ask Silver / Starling** | Kiểm tra ảnh chụp bằng AI trong app ngân hàng | Ngân hàng có thể mua hoặc tự xây — rủi ro kênh B2B2C (R3[32]) | (B) |
| **Revolut, Monzo** | Revolut: dải thông báo trong app cho biết cuộc gọi đang diễn ra **có phải từ Revolut hay không**. Monzo "call status": hơn 18.000 lần khách báo có kẻ giả danh kể từ 2023 | Xác minh "ai đang gọi" qua kênh thứ hai trong app; SafePause làm bản dân sự: "gọi lại đúng số chính thức" | [28] (B) |
| **159** (Stop Scams UK) | Một số ngắn nối thẳng tới số thật của ngân hàng (từ 2021) | Danh bạ số chính thức đã kiểm chứng + một chạm gọi lại | [28] (B) |
| **Singapore – kill switch, Money Lock** | Từ 10/2022 mọi ngân hàng bán lẻ phải có nút tự khóa khẩn cấp; phạm vi khóa mỗi ngân hàng một khác; Money Lock khóa một phần tiền | SafePause **hướng dẫn** bật lớp bảo vệ của ngân hàng (F5 của R2), không tự khóa; phải ghi đúng nút đó khóa gì | [29], R2[16] (B) |
| **Commonwealth Bank + Apate.ai** | Tác tử đề xuất luật, người duyệt; bot câu giờ | Mẫu cho tác tử Tình báo thủ đoạn | [18][19] (B) |
| **MoMo, SIMO** | Cảnh báo tại giao dịch | R3[25][26], R2[13] | (A/B) |
| **nTrust** | Kiểm tra số điện thoại, số tài khoản, link, **mã QR**; quét mã độc; gửi báo cáo | Tra cứu QR đã có người làm miễn phí ⇒ QR của SafePause phải gắn với khoảng dừng và Vòng tin cậy, không chỉ là tra cứu | [31] (B) |
| **Chống Lừa Đảo** | Tiện ích trình duyệt, chatbot, API | Không xây tiện ích trình duyệt riêng; tìm đường dùng dữ liệu (R3) | R3 (A/C) |

## 5. Danh mục tính năng mở rộng đề xuất

Cột "Sẵn sàng": **N** = không có rào cản kỹ thuật hay chính sách, làm được trước 01/2027 *nếu được chọn* (đội chỉ nên cam kết 2–3 mục vì đóng băng mã 06/01) · **27** = trong 2027 · **DH** = nghiên cứu dài hạn.
Mọi mục đều giữ ràng buộc: không quyền SMS, nhật ký cuộc gọi, danh bạ, Accessibility, Notification Listener; không ghi âm cuộc gọi; không tự thao tác app khác.

### 5.1 Nhóm A — AI trên thiết bị

| Mã | Tính năng | Giải quyết | Tham khảo | Khả thi và chính sách | Quyền riêng tư | Sẵn sàng | Độ khó |
|---|---|---|---|---|---|---|---|
| A1 | **Xem trước trên máy.** Nội dung chia sẻ vào Hỏi nhanh được tách link/số tài khoản, che định danh và soát dấu hiệu đỏ bằng luật ngay trên máy; người dùng thấy bản đã che rồi mới bấm gửi | Ngại gửi tin nhắn riêng tư lên máy chủ; mất mạng | McAfee "trên máy khi có thể" [25]; F1 của R2 | Tái dùng `PiiMasker`; không cần quyền mới | Tốt hơn hiện tại: máy chủ chỉ nhận bản đã che | N | Trung bình |
| A2 | **Chụp màn hình → chia sẻ → kiểm tra.** Nhận ảnh qua nút Chia sẻ hoặc trình chọn ảnh của hệ thống, đọc chữ bằng ML Kit trên máy, rồi đi tiếp như A1 | Tin nhắn Zalo/Messenger, biên lai, tin tuyển dụng dạng ảnh | Whoscall Content Checker [22]; Scamio [24]; ScamShield [23]; ML Kit [13] | Không cần quyền đọc bộ nhớ nếu dùng trình chọn ảnh/share target (C, nền) | Ảnh không rời máy; chỉ văn bản đã che | N | Thấp–trung bình |
| A3 | **Quét QR an toàn.** Quét trong app, giải mã trên máy: nếu là mã chuyển khoản thì hiện ngân hàng và số tài khoản (đã che) kèm lời nhắc đối chiếu tên; nếu là link thì kiểm tra trước khi mở | Dán đè mã QR ở quầy; QR dẫn tới trang/app giả (nhóm 5 trong 25 kịch bản của Bộ Công an — FACTS dòng 7) | nTrust [31]; cảnh báo của Hiệp hội Ngân hàng và vụ dán khoảng 20 mã ở Lào Cai [34] | Google code scanner (C, nền); **không xác nhận được tên chủ tài khoản** nếu thiếu đối tác ngân hàng (xem F8 của R2) | Chỉ gửi giá trị băm của số tài khoản | N | Thấp–trung bình |
| A4 | **Hỏi nhanh bằng giọng nói.** Người dùng bấm giữ và tự kể ("có người gọi bảo tôi…"); nhận dạng trên máy; trả lời bằng giọng đọc | Người cao tuổi gõ chậm; chuẩn tiếp cận của app | PhoWhisper [11]; sherpa-onnx [12]; API giọng nói của ML Kit GenAI [1] | Quyền micro khi người dùng bấm; **không** liên quan cuộc gọi | Âm thanh không rời máy nếu nhận dạng trên máy | 27 | Trung bình |
| A5 | **Bộ phân loại nhỏ tiếng Việt trên máy** cho nội dung người dùng chia sẻ; chỉ nâng mức, không bao giờ kết luận "an toàn" | Thủ đoạn mới chưa có trong luật | [14]; R2[25] (cảnh báo quá nhạy từ khóa) | Cần dữ liệu có đồng ý; cần bộ đánh giá riêng | Suy luận trên máy | 27 | Trung bình–cao |
| A6 | **Giải thích ngoại tuyến bằng mô hình ngôn ngữ trên máy** (Gemini Nano nếu có; Gemma tải thêm cho máy mạnh) | Nội dung nhạy cảm không muốn gửi đi; vùng sóng yếu | [1][2][5] | AICore: tiền cảnh, hạn mức, tiếng Việt chưa được nêu; Gemma: tệp 2,6 GB | Tốt nhất về riêng tư | DH | Cao |

### 5.2 Nhóm B — Đội tác tử và AI hỗ trợ

| Mã | Tính năng | Giải quyết | Tham khảo | Khả thi và chính sách | Quyền riêng tư | Sẵn sàng | Độ khó |
|---|---|---|---|---|---|---|---|
| B1 | **Tác tử Tình báo thủ đoạn** (mục 3.3): từ cảnh báo chính thức → bản nháp kịch bản, ca đánh giá, bản tin; người duyệt | Kho kịch bản cũ nhanh; đội nhỏ không kịp cập nhật tay | Commonwealth Bank [18]; "Rule of Two" [17] | Chỉ đọc nguồn công khai; tôn trọng điều khoản trang nguồn | Không có dữ liệu người dùng | 27 (nguyên mẫu sớm hơn) | Trung bình |
| B2 | **Giờ vàng hoàn chỉnh.** Từ dòng thời gian sự cố → bản nháp đơn trình báo, kịch bản gọi tổng đài ngân hàng, danh sách chứng cứ cần giữ; người dùng sửa và tự nộp | Chỉ 32,12% nạn nhân trình báo (FACTS dòng 5); lừa "lấy lại tiền" | F9 của R2; ScamShield nói rõ ranh giới báo cáo [23] | Lõi đã có phía máy chủ; SafePause không nộp thay | Hồ sơ là dữ liệu nhạy cảm: thời hạn xóa, đồng ý riêng | N | Thấp–trung bình |
| B3 | **Diễn tập hội thoại.** Người dùng nhắn/nói với AI đóng vai kẻ gian theo kịch bản đã duyệt, có nhãn diễn tập suốt buổi và giải thích sau đó | Bài đọc thụ động ít tác dụng (R2[23]) | ScamPilot: +8% nhận diện, N = 150; nghiên cứu ba vai cho người cao tuổi [20] | Kịch bản đóng khung, tên cơ quan hư cấu, cờ `is_drill`; chỉ người từ 18 tuổi | Không lưu lời thoại thô quá thời hạn | 27 | Trung bình–cao |
| B4 | **Hồ sơ rủi ro cá nhân hóa.** Bài diễn tập, bản tin và lời nhắc theo nhóm tuổi, nghề, thói quen do người dùng tự khai | Người trẻ và người cao tuổi có hồ sơ rủi ro khác nhau (R2 mục 1.4) | LangGraph Store [16] | Mục đích đồng ý mới; không suy diễn ngầm từ hành vi | Tự khai, xem và xóa được | 27 | Trung bình |
| B5 | **Tác tử Kiểm định đối kháng** (mục 3.3) | Mô hình quá nhạy từ khóa; hồi quy khi đổi prompt | R2[25]; [20] | Công cụ nội bộ | Dữ liệu hư cấu | 27 | Trung bình |
| B6 | **Cổng đối tác** (mục 3.3): tín hiệu gộp ẩn danh cho ngân hàng, trường học | Ngân hàng không thấy bối cảnh trước giao dịch | F11 của R2; A2A [15] | Cần pháp nhân, hợp đồng, đối tác | Rủi ro tái định danh; đồng ý riêng | DH | Cao |

### 5.3 Nhóm C — Vòng tin cậy và cộng đồng

| Mã | Tính năng | Giải quyết | Tham khảo | Khả thi và chính sách | Quyền riêng tư | Sẵn sàng | Độ khó |
|---|---|---|---|---|---|---|---|
| C1 | **Zalo Mini App.** Hỏi nhanh (dán, quét QR) và trang quyết định của người thân chạy ngay trong Zalo | Người thân không muốn cài thêm app; iOS | Scamio trên kênh nhắn tin [24]; Mini App có API quét QR và chia sẻ [30] | Phụ thuộc quy trình duyệt và hạn mức của Zalo; API chọn ảnh chưa đối chiếu được (C) | Dữ liệu đi qua nền tảng Zalo: phải nêu trong văn bản đồng ý | 27 | Trung bình |
| C2 | **Leo thang nhiều tầng.** Người thân thứ nhất không trả lời trong 30 giây → báo người thứ hai → (về sau) cuộc gọi tự động đọc lời nhắn | Người thân bận; Zalo bị tắt thông báo | Trend Micro báo đồng thời [26]; Truecaller [21] | Tầng nhắn tin: làm được. Cuộc gọi tự động: cần nhà cung cấp thoại, chi phí, quy định về cuộc gọi tự động **chưa kiểm chứng** | Người nhận phải đồng ý trước | Tầng nhắn tin N; cuộc gọi 27 | Trung bình |
| C3 | **Tín hiệu "đang bị ép".** Một thao tác kín đáo (ví dụ giữ lâu vào logo) khiến màn hình vẫn bình thường nhưng Vòng tin cậy nhận cảnh báo ưu tiên | Nạn nhân bị dặn "không được nói với ai", bị giám sát qua cuộc gọi video ("bắt cóc online" — FACTS dòng 10–11) | Không tìm thấy sản phẩm chống lừa đảo có tính năng này; **chưa có bằng chứng đo được** | Kỹ thuật dễ; khó ở thiết kế để không tạo cảm giác an toàn giả và không bị bấm nhầm | Cần đồng ý riêng | 27 (sau khi thử với người dùng) | Trung bình |
| C4 | **Điểm an toàn số của gia đình.** Danh sách việc đã làm: đặt mật khẩu gia đình, bật hạn mức và thời gian chờ ở ngân hàng, bật xác thực hai lớp, diễn tập trong tháng | Biến lời khuyên thành việc làm được; lý do để cả nhà mở app khi không có sự cố | F2, F5, F10 của R2 | Tính bằng luật, không AI; người dùng tự đánh dấu | Không đọc trạng thái app khác | N | Thấp |
| C5 | **Bản tin thủ đoạn theo khu vực.** Trước mắt lấy từ cảnh báo chính thức (do B1 soạn, người duyệt); khi đủ người dùng mới thêm số gộp ẩn danh | Biết trước thủ đoạn là yếu tố bảo vệ (R2[4]) | F7 của R2 | Số gộp cần ngưỡng tối thiểu; chưa có người dùng thì chưa có "bản đồ" | Chỉ số gộp | Bản tin 27; bản đồ DH | Trung bình |

### 5.4 Nhóm D — Tiện ích khác (không AI)

| Mã | Tính năng | Giải quyết | Tham khảo | Khả thi và chính sách | Quyền riêng tư | Sẵn sàng | Độ khó |
|---|---|---|---|---|---|---|---|
| D1 | **Lối tắt Hỏi nhanh.** Ô trong bảng Cài đặt nhanh, widget màn hình chính, lối tắt giữ biểu tượng app; mở thẳng màn dán/quét | Lúc bị hối thúc không ai nhớ đi tìm app | — | API có sẵn của Android (C, nền). Widget màn hình khóa tùy phiên bản và hãng: chưa kiểm chứng | Không | N | Thấp |
| D2 | **Gọi lại đúng số chính thức.** Danh bạ tổng đài ngân hàng, cơ quan đã kiểm chứng, đóng gói sẵn trong app; màn dừng có nút "tự gọi lại số chính thức" | Giả danh ngân hàng, công an, điện lực | 159 [28]; Revolut, Monzo [28] | Dùng trình gọi của máy; danh bạ phải có người duyệt và ngày cập nhật | Không | N | Thấp |
| D3 | **iOS rút gọn.** Hỏi nhanh qua nút Chia sẻ + Vòng tin cậy + Giờ vàng; không có Lính gác | Người thân dùng iPhone | iOS 26 đã có sàng lọc cuộc gọi [35]; Foundation Models có tiếng Việt [8] | Cần tài khoản nhà phát triển Apple; iOS không cho bên thứ ba theo dõi chuỗi "cuộc gọi → mở app" như Android (C, nền) | Như Android | 27 | Trung bình–cao |

### 5.5 Đánh giá thẳng các ý tưởng được nêu

| Ý tưởng | Kết luận | Lý do ngắn |
|---|---|---|
| Hỏi nhanh bằng AI trên máy | **Tách đôi:** A1 làm ngay (OCR, che, luật); A6 nghiên cứu | Mô hình ngôn ngữ trên máy chưa phủ máy phổ thông và tiếng Việt [1][3][5] |
| Chụp màn hình → OCR → phân tích | **Giữ (A2)** | Chuẩn ngành [22][23][24]; ML Kit có tiếng Việt [13] |
| Quét QR an toàn | **Giữ (A3)**, nói rõ không xác nhận được tên chủ tài khoản | nTrust đã có tra cứu [31] |
| Widget/phím tắt ở màn hình khóa | **Sửa (D1):** ô Cài đặt nhanh + widget màn hình chính | Widget màn hình khóa chưa kiểm chứng |
| Zalo Mini App | **Giữ (C1)** cho 2027 | Phụ thuộc duyệt của Zalo |
| Tiện ích trình duyệt | **Loại** | Đã có Chống Lừa Đảo (R3), Whoscall [22]; người dùng mục tiêu ở điện thoại |
| "Người gác cổng cuộc gọi" (AI nghe máy hộ) | **Loại** | Việc của hệ điều hành [35]; ứng dụng thường không có đường hợp lệ để nghe cuộc gọi; trái nguyên tắc |
| Trợ lý giọng nói cho người cao tuổi | **Giữ, thu hẹp (A4)** | Chỉ câu người dùng tự nói |
| Cuộc gọi tự động báo người thân | **Hoãn (C2 tầng hai)** | Chi phí và pháp lý chưa kiểm chứng |
| Chế độ "đang bị ép" | **Giữ có điều kiện (C3)** | Chưa có bằng chứng; phải thử với người dùng |
| Bản đồ thủ đoạn theo khu vực | **Hoãn (C5)** | Chưa có dữ liệu; làm bản tin trước |
| Điểm an toàn số của gia đình | **Giữ (C4)** | Rẻ, tất định |
| Mô phỏng lừa đảo bằng AI hội thoại | **Giữ (B3)** cho 2027 | Có bằng chứng CHI 2026 [20]; rủi ro an toàn cần kịch bản đóng khung |
| Trợ lý soạn đơn trình báo, hướng dẫn phong tỏa | **Giữ (B2)** | Lõi đã có |
| Cổng dữ liệu cho ngân hàng/trường | **Lộ trình (B6)** | Chưa có đối tác, pháp nhân |
| Đồng hồ, loa thông minh | **Loại khỏi hồ sơ** | Không tìm được bằng chứng nhóm mục tiêu dùng; thêm nền tảng cho đội 3 người |
| Cảnh báo cài app ngoài cửa hàng | **Đã nằm trong F3 của R2**; bổ sung bằng chứng Android 16 [10] | Phủ máy đời cũ |
| Kiểm tra tài khoản nhận tiền | **Đã là F8 của R2**; A3 là cửa vào | Phụ thuộc dữ liệu đối tác |

### 5.6 Mười hai tính năng đề xuất đưa vào hồ sơ (xếp theo mức sẵn sàng)

| Thứ tự | Mã | Tính năng | Mức sẵn sàng | Ghi chú khi viết vào hồ sơ |
|---|---|---|---|---|
| 1 | A2 | Chụp màn hình → kiểm tra (đọc chữ trên máy) | Làm được trước 01/2027 | Ưu tiên cam kết |
| 2 | A1 | Xem trước và che dữ liệu ngay trên máy | Làm được trước 01/2027 | Gộp một lát với A2 |
| 3 | A3 | Quét QR an toàn | Làm được trước 01/2027 | Ghi rõ giới hạn về tên chủ tài khoản |
| 4 | D1 | Lối tắt Hỏi nhanh | Làm được trước 01/2027 | Rẻ nhất |
| 5 | D2 | Gọi lại đúng số chính thức | Làm được trước 01/2027 | Cần người duyệt danh bạ |
| 6 | B2 | Giờ vàng hoàn chỉnh (đơn trình báo) | Làm được trước 01/2027 | Lõi đã có phía máy chủ |
| 7 | B1 | Tác tử Tình báo thủ đoạn | 2027 | Có người duyệt; dẫn tiền lệ Commonwealth Bank |
| 8 | C1 | Zalo Mini App | 2027 | Phụ thuộc Zalo |
| 9 | B3 | Diễn tập hội thoại với AI | 2027 | Dẫn ScamPilot; nói rõ bằng chứng còn ít |
| 10 | A4 | Hỏi nhanh bằng giọng nói | 2027 | Không liên quan cuộc gọi |
| 11 | A6 | Mô hình ngôn ngữ trên máy | Nghiên cứu dài hạn | Ghi "sẽ đo trước khi cam kết" |
| 12 | B6 | Cổng đối tác | Nghiên cứu dài hạn | Chưa có đối tác |

[ĐỀ XUẤT] Trong hồ sơ, chỉ nói "sẽ xây trước 01/2027" cho tối đa ba mục (gợi ý: A2 + A1 chung một lát, A3, D1); ba mục còn lại ghi "sẵn sàng về kỹ thuật, xếp sau thí điểm".

## 6. Những gì không nên làm

| Không làm | Vì sao | Căn cứ |
|---|---|---|
| Nghe, ghi âm, phiên âm cuộc gọi — kể cả bằng AI trên máy | Trái nguyên tắc lõi; phía hệ điều hành mới làm được ở cấp hệ thống; cách của Savi là đưa bên thứ ba vào cuộc gọi | [9][27]; BRIEF mục 3 |
| Đọc SMS, thông báo, nhật ký cuộc gọi | Chính sách Google Play chỉ cho ứng dụng là trình xử lý mặc định (SMS, Điện thoại, Trợ lý) xin nhóm quyền này | [32] (B) |
| Dùng Accessibility để đọc màn hình hay bấm thay người dùng | Chính sách Google Play cấm dùng API này để ứng dụng tự khởi xướng, lập kế hoạch và thực hiện hành động | [32] (B) |
| AI nghe máy hộ ("người gác cổng cuộc gọi") | iOS 26 và Pixel đã có sẵn; ứng dụng bên thứ ba phải thành trình gọi mặc định; lệch khỏi lõi | [35] (B); (C, nền) |
| Hứa "phát hiện deepfake" | Con người và máy đều kém (R2 mục 3.3); Norton mới thử trên video YouTube tiếng Anh; số của McAfee là tự công bố | [25]; R2[31][32] |
| Bot câu giờ kẻ gian | Cần số "mồi", hạ tầng nhà mạng, đối tác ngân hàng | [19]; R3[31] |
| Tự khóa tài khoản, chặn giao dịch thay người dùng | Chỉ ngân hàng làm được; ở Singapore chính phạm vi nút khóa cũng gây tranh cãi; nguyên tắc "cảnh báo chứ không khóa" | [29] |
| Đưa mô hình ngôn ngữ vào đường khoảng dừng an toàn | Mô hình trên máy có độ trễ, hạn mức, lỗi `BUSY`, chỉ chạy ở tiền cảnh; luật dự án cấm | [1][5]; CLAUDE.md luật 4 |
| Lấy Gemini Nano làm nền cho Hỏi nhanh | Không phủ máy phổ thông; tiếng Việt chưa được nêu; kết quả đổi theo phiên bản | [1][3] |
| Cho AI kết luận "an toàn" | Mô hình quá nhạy từ khóa, dễ bị vượt qua | R2[25] |
| Xây tiện ích trình duyệt, cơ sở dữ liệu số tài khoản lừa đảo riêng | Đã có nTrust, Chống Lừa Đảo, SIMO với dữ liệu lớn hơn nhiều; nên dùng lại hoặc hợp tác | [31]; R3 |
| Thêm tác tử cho "đủ đội hình" | Mỗi tác tử thêm bề mặt chèn lệnh và bộ đánh giá; bộ đánh giá hiện còn chưa chạy với mô hình thật | [17]; FACTS dòng 33 |
| Đồng hồ, loa thông minh; giọng AI nhân bản người thân để báo động | Không có bằng chứng nhu cầu; giọng nhân bản chính là thủ đoạn của kẻ gian | R2[33] |

## 7. Việc cần người kiểm lại trước khi đưa vào hồ sơ

1. Mọi mục **B** định trích số: mở URL. Ưu tiên [9] (danh sách nước của Google), [21] (Truecaller), [26] (Trend Micro), [18] (Commonwealth Bank), [20] (số +8% và N = 150 của ScamPilot).
2. Mục **C** không trích: giấy phép PhoBERT, PhoWhisper, Gemma 4; sherpa-onnx tiếng Việt; Google code scanner; widget màn hình khóa; cấu hình RAM phổ biến; ngày đăng cảnh báo của Hiệp hội Ngân hàng về QR [34]; số tài khoản quét VietQR của NAPAS (thấy trong tóm tắt, chưa xác định trang gốc).
3. Sửa câu định vị nếu cần: sau Truecaller Family Protection và Trend Micro Family Circle, câu "chưa giải pháp nào đưa người tin cậy vào" chỉ còn đúng **tại Việt Nam, bằng tiếng Việt** (FACTS mục G đã viết đúng phạm vi này).
4. Trước khi viết "xử lý trên máy" vào hồ sơ: ghi rõ đây là lộ trình (T1 chưa xây).
5. Ý tưởng ngoài phạm vi (tín hiệu "đang bị ép", cuộc gọi tự động, cổng đối tác) — ghi vào mục "Ghi chú" của ROADMAP nếu trưởng nhóm muốn giữ; không tự làm.

## 8. Danh mục tham khảo

Ngày truy cập: 20/11/2026. Mức tin cậy theo mục 0.

1. Google. *Overview of the ML Kit GenAI APIs.* https://developers.google.com/ml-kit/genai — **A**
2. Google. *GenAI Prompt API (Android).* https://developers.google.com/ml-kit/genai/prompt/android — **A**
3. Google. *Get started with Prompt API* (ngôn ngữ đã kiểm định). https://developers.google.com/ml-kit/genai/prompt/android/get-started · Android Developers Blog (10/2025). *ML Kit GenAI Prompt API alpha release.* https://android-developers.googleblog.com/2025/10/ml-kit-genai-prompt-api-alpha-release.html — **B**
4. Google Developers Blog (2025). *Introducing Gemma 3n: The developer guide.* https://developers.googleblog.com/en/introducing-gemma-3n-developer-guide/ · *Gemma 3n model overview.* https://ai.google.dev/gemma/docs/gemma-3n — **B**
5. Google AI Edge. *LiteRT-LM overview* (bảng mô hình và số đo). https://developers.google.com/edge/litert-lm/overview — **A**
6. Google Developers Blog. *MediaTek NPU and LiteRT.* https://developers.googleblog.com/mediatek-npu-and-litert-powering-the-next-generation-of-on-device-ai/ — **B** (không trích số trong tài liệu này)
7. PyTorch. *Introducing ExecuTorch 1.0.* https://pytorch.org/blog/introducing-executorch-1-0/ · *Understanding Large Language Models in Your Pockets: Performance Study on COTS Mobile Devices.* arXiv:2410.03613. https://arxiv.org/abs/2410.03613 — **B/C**
8. Apple Developer Forums. *Foundation Models unavailable … due to device language restriction.* https://developer.apple.com/forums/thread/805378 · MacRumors (22/09/2025). *iOS 26.1 adds new Apple Intelligence languages.* https://www.macrumors.com/2025/09/22/ios-26-1-apple-intelligence-languages/ · Apple Machine Learning Research. *Apple foundation models 2025 updates.* https://machinelearning.apple.com/research/apple-foundation-models-2025-updates — **B**
9. Google. *Staying One Step Ahead: Strengthening Android's Lead in Scam Protection.* https://blog.google/security/strengthening-android-lead-in-scam-protection/ · *New AI-Powered Scam Detection Features.* https://blog.google/security/new-ai-powered-scam-detection-features/ · Android Authority (9/2026). https://www.androidauthority.com/pixel-scam-detection-september-pixel-drop-3711361/ — **B** (danh sách nước lệch nhau giữa các nguồn)
10. Google Security Blog (5/2025). *What's new in Android security and privacy in 2025.* https://security.googleblog.com/2025/05/whats-new-in-android-security-privacy-2025.html · Android Authority. https://www.androidauthority.com/new-anti-scam-features-android-show-3556831 — **B**
11. Le và cộng sự (2024). *PhoWhisper: Automatic Speech Recognition for Vietnamese.* arXiv:2406.02555. https://arxiv.org/abs/2406.02555 · https://github.com/VinAIResearch/PhoWhisper · https://huggingface.co/vinai/PhoWhisper-base — **B** (tên tác giả đầu cần đối chiếu)
12. Dự án cộng đồng phostt (đóng gói mô hình Zipformer tiếng Việt của sherpa-onnx). https://docs.rs/crate/phostt/latest — **C**
13. Google. *ML Kit Text Recognition v2 — supported languages.* https://developers.google.com/ml-kit/vision/text-recognition/v2/languages — **B**
14. Bài trên Journal of Computer Science and Cybernetics về phát hiện thư rác tiếng Việt (có trích nghiên cứu PhoBERT cho tin rác). https://vjs.ac.vn/jcc/article/download/22392/2543256498/2543290161 · *Content-based Approach for Vietnamese Spam SMS Filtering.* arXiv:1705.04003 · ACL Anthology 2026.nlpaics-1.7. https://aclanthology.org/2026.nlpaics-1.7.pdf — **C**
15. Linux Foundation (4/2026). *A2A Protocol surpasses 150 organizations…* https://www.linuxfoundation.org/press/a2a-protocol-surpasses-150-organizations-lands-in-major-cloud-platforms-and-sees-enterprise-production-use-in-first-year · Axios (17/08/2026). https://axios.com/2026/08/17/a2a-agentic-ai-foundation-open-ai-standards — **B**
16. LangChain Changelog (10/2025). *LangGraph 1.0.* https://changelog.langchain.com/announcements/ann_lxOZRCoFw2Qn9 — **B** (chi tiết API lấy qua nguồn thứ cấp; đối chiếu tài liệu chính thức khi viết mã)
17. Beurer-Kellner và cộng sự (2025). *Design Patterns for Securing LLM Agents against Prompt Injections.* arXiv:2506.08837. https://arxiv.org/abs/2506.08837 · Meta AI (31/10/2025). *Practical AI Agent Security* ("Agents Rule of Two"). https://ai.meta.com/blog/practical-ai-agent-security/ · Simon Willison. https://simonwillison.net/2025/Nov/2/new-prompt-injection-papers/ — **B**
18. Commonwealth Bank (4/2026). *CommBank develops AI agent that spots new fraud and helps build defences.* https://www.commbank.com.au/articles/newsroom/2026/04/ai-agent-spots-fraud-in-real-time.html — **B**
19. Commonwealth Bank (6/2025). Về hợp tác với Apate.ai. https://www.commbank.com.au/articles/newsroom/2025/06/apate-ai.html · Macquarie University. https://lighthouse.mq.edu.au/media-releases/macquarie-university,-apate.ai-and-commbank-to-pilot-ai-powered-anti-scam-technology — **B** (số 76% do TechCrunch dẫn lời giám đốc Apate, chưa có nguồn độc lập)
20. *ScamPilot* (CHI 2026). arXiv:2601.22426. https://arxiv.org/abs/2601.22426 · *Experiencer, Helper, or Observer* (CHI 2026), có thể là arXiv:2601.12324 · Khung ASR và ScamGPT-J (2025). arXiv:2507.17543 · *The Anatomy of Conversational Scams.* arXiv:2601.03134. https://arxiv.org/abs/2601.03134 — **B** (ghép mã arXiv với tên bài theo thứ tự kết quả tìm kiếm; phải mở để đối chiếu)
21. TechCrunch (09/12/2025; 12/03/2026). Truecaller Family Protection. https://techcrunch.com/2026/03/12/truecallers-now-lets-you-hang-up-on-scammers-on-behalf-of-your-family/ — **B**
22. Whoscall. *Auto Web Checker.* https://whoscall.com/en/blog/articles/1316-whoscall-new-feature-auto-web-checker-scam-websites-real-time-alerts · Manila Bulletin (19/09/2025). https://mb.com.ph/2025/09/19/revamped-anti-scam-app-seen-to-address-evolving-scam-threat — **B**
23. ScamShield. *What is ScamShield.* https://www.scamshield.gov.sg/about-scamshield/what-is-scamshield/ · Singapore Police Force (27/09/2024). *Launch of ScamShield Suite.* https://www.police.gov.sg/Media-Hub/News/2024/20240927_launch_of_scamshield_suite_at_national_crime_prevention_council_gala_dinner_2024 — **B**
24. Bitdefender (14/12/2023). *Bitdefender launches Scamio.* https://www.bitdefender.com/news/bitdefender-launches-scamio-a-powerful-scam-detection-service-driven-by-artificial-intelligence.html — **B**
25. Norton. *AI Scam Protection.* https://us.norton.com/feature/ai-scam-protection · McAfee. *Introducing McAfee's Scam Detector.* https://www.mcafee.com/blogs/mcafee-news/introducing-mcafees-scam-detector-now-included-in-all-core-plans/ — **B**
26. Trend Micro (27/05/2026). *TrendLife launches Family Circle.* https://newsroom.trendmicro.com/2026-05-27-TrendLife-TM-Launches-Family-Circle-Extending-Real-Time-Scam-Protection-Across-Families — **B**
27. TechCrunch (07/07/2026). *Savi's app aims to protect consumers from realistic AI scams.* https://techcrunch.com/2026/07/07/savis-app-aims-to-protect-consumers-from-realistic-ai-scams-like-kidnappers-demanding-ransom/ — **B**
28. Revolut. *Revolut amps up fight against impersonation scams with new call identification feature.* https://www.revolut.com/news/revolut_amps_up_fight_against_impersonation_scams_with_new_call_identification_feature/ · Which?. *Monzo customers can now check if they're on the phone to a scammer.* https://www.which.co.uk/news/article/monzo-customers-can-now-check-if-theyre-on-the-phone-to-a-scammer-aOEOE2M1DotL · Which?. *New Nationwide call checker tool* (có phần về 159). https://www.which.co.uk/news/article/new-nationwide-call-checker-tool-how-is-your-bank-fighting-fraud-aMLGG7M1ASS7 — **B**
29. Monetary Authority of Singapore (02/06/2022). *Additional measures to strengthen the security of digital banking.* https://www.mas.gov.sg/news/media-releases/2022/additional-measures-to-strengthen-the-security-of-digital-banking — **B**
30. Zalo Mini App. *openShareSheet.* https://mini.zalo.me/documents/api/openShareSheet · *scanQRCode.* https://stc-zmp.zadn.vn/zmp-docs/v1.32.8/api/scanQRCode — **B**
31. Báo Nhân Dân. *Hiệp hội An ninh mạng quốc gia ra mắt Phần mềm phòng chống lừa đảo nTrust.* https://nhandan.vn/ocop/hiep-hoi-an-ninh-mang-quoc-gia-ra-mat-phan-mem-phong-chong-lua-dao-ntrust-post821748.html · VietTimes. https://viettimes.vn/ntrust-app-phat-hien-lua-dao-free-cua-hiep-hoi-an-ninh-mang-quoc-gia-co-gi-dac-biet-post176894.html — **B**
32. Google Play. *Permissions and APIs that Access Sensitive Information.* https://support.google.com/googleplay/android-developer/answer/9888170 · *Use of SMS or Call Log permission groups.* https://support.google.com/googleplay/android-developer/answer/10208820 · *Policy preview.* https://support.google.com/googleplay/android-developer/answer/13986130 — **B**
33. VnEconomy (2026). *Thị trường điện thoại thông minh Việt Nam giảm mạnh hơn mức giảm của Đông Nam Á.* https://vneconomy.vn/thi-truong-dien-thoai-thong-minh-viet-nam-giam-manh-hon-muc-giam-cua-dong-nam-a · FPT Shop. *Có 5 triệu nên mua điện thoại gì?* https://fptshop.com.vn/tin-tuc/danh-gia/co-5-trieu-nen-mua-dien-thoai-vao-thoi-diem-nay-52795 — **B / C**
34. Hiệp hội Ngân hàng Việt Nam. *Cảnh báo giả mạo ngân hàng, lừa quét mã QR.* https://vnba.org.vn/vi/canh-bao-gia-mao-ngan-hang-lua-quet-ma-qr--lay-sach-tien-trong-tai-khoan-11716.htm · Báo Lào Cai. *Dán đè mã QR để chiếm đoạt tiền.* https://baolaocai.vn/dan-de-ma-qr-de-chiem-doat-tien-post898551.html · The Saigon Times. https://thesaigontimes.vn/thanh-toan-qr-code-pho-cap-tien-ich-mo-rong-rui-ro-leo-thang/ — **B / C** (ngày đăng chưa xác định)
35. PIRG. *Call screening in iPhone iOS 26.* https://pirg.org/articles/call-screening-in-iphone-ios26-nice-effort-to-combat-robocalls-but/ · TechRadar. https://www.techradar.com/phones/iphone/call-screening-in-ios-26-has-finally-ended-my-spam-call-nightmare-heres-how-to-set-it-up — **B**

Nguồn kế thừa: R2[1]–[40] trong `R2-khoa-hoc-va-can-thiep.md`; R3[1]–[41] trong `R3-doi-thu-thi-truong.md`; số dòng FACTS trong `FACTS.md`.
