# R17. AI trên máy và gọi API mô hình: làm thế nào cho đúng

Ngày tra: 21/12/2026. Người hỏi: Minh. Phạm vi: SafePause (spec 060).
Không chạy API trả phí. Không có số đo nào của SafePause trong tài liệu này, trừ chỗ ghi "mã SafePause".
Phần pháp lý là đọc văn bản, **không phải ý kiến luật sư**.

Mức tin: **Cao** = trang chính thức, đọc trực tiếp hôm nay. **TB** = nguồn thứ cấp, hoặc suy luận từ nguồn chính thức.
**Thấp** = một báo cáo cá nhân, hoặc ước tính của tôi.

## Kết luận

1. **Giữ kiến trúc hiện tại.** Luật chạy trên máy, máy chủ chạy luật + sổ tên miền + Claude Haiku 5.5 qua `llm_router`,
   AI chỉ được nâng mức. Chưa có số đo nào cho thấy cần đổi. **Không đổi nhà cung cấp khi chưa có lý do đo được.** (Cao)
2. **Mô hình ngôn ngữ chạy trên máy chưa dùng được cho SafePause ở năm 2026, trên đúng máy mục tiêu.**
   iPhone 11 Pro Max không có Apple Intelligence [1]. Gemini Nano chỉ có ở máy cao cấp, không có dòng Galaxy A [4].
   Prompt API của Chrome chỉ chạy trên máy tính và không nhận tiếng Việt [7]. Chạy mô hình nhỏ trong Safari làm
   iPhone 11 Pro Max tải lại trang [12]. (Cao, riêng ý cuối: Thấp)
3. **AI trên máy nên làm là loại nhỏ, chuyên một việc.** Đọc chữ trong ảnh, che số, luật đã chạy trên máy. Bước sau là
   một mô hình phân loại nhỏ chạy bằng WASM, **chỉ khi** có khoảng 1.000–2.000 tin có nhãn. (TB)
4. **Giá không phải lý do để đổi.** Với 600 token vào và 150 token ra, 1.000 lượt kiểm tốn 0,135 USD với Haiku 5.5,
   0,12 USD với Gemini 2.5 Flash-Lite, 0,135 USD với gpt-6-luna của OpenAI [21][29][36]. Prompt thật của SafePause dài hơn
   nhiều, nên chi phí thật cao hơn khoảng 3–4 lần. Bộ nhớ đệm prompt cắt được phần lớn khoản đó [22]. (Cao cho giá niêm
   yết; TB cho số token)
5. **Ba nhà cung cấp giống nhau ở điểm chính.** Bản trả phí không dùng dữ liệu API để huấn luyện [25][28][34]. Anthropic
   và OpenAI giữ dữ liệu 30 ngày [24][34]. ZDR (không lưu dữ liệu) phải xin qua bộ phận bán hàng [26][34]. **Không nhà nào
   xử lý tại Việt Nam** [23][33][35], nên đổi nhà không bỏ được nghĩa vụ chuyển dữ liệu ra nước ngoài. (Cao)
6. **Pháp lý: việc còn thiếu là hồ sơ chuyển dữ liệu xuyên biên giới.** Máy chủ gọi Claude là "sử dụng nền tảng ở ngoài
   lãnh thổ Việt Nam để xử lý dữ liệu cá nhân được thu thập tại Việt Nam" (Điều 20 khoản 1 Luật 91/2025/QH15) [38], nếu
   chữ đã che vẫn là dữ liệu cá nhân. Che số **không phải** khử nhận dạng theo định nghĩa của luật. Hồ sơ nộp A05 trong 60
   ngày từ lần chuyển đầu [38][39]. Miễn trừ cho khởi nghiệp ở Điều 38 **không nêu Điều 20** trong chữ luật, nhưng EY đọc là
   có [38][40]. Cần hỏi luật sư trước khi 5 gia đình dùng thật (SC-9). (TB)
7. **Việc đầu tiên là đo.** Chạy SC-7 với Haiku 5.5 thật. Đọc `latency_ms` và `cost_usd` trong `sp_checks`. Chỉ khi recall,
   tỷ lệ báo nhầm hoặc p95 không đạt mới thử nhà thứ hai, trên cùng bộ tin, cùng tập khóa. (Cao)

## 1. Hiện trạng (mã SafePause)

| Tầng | Đang làm gì | Tệp |
|---|---|---|
| Trên máy (web) | Luật tất định dùng chung `rules.vn.json` với máy chủ; che số; đọc QR; OCR bằng tesseract.js, ảnh không rời máy | `apps/web/src/lib/sp/device/rules.ts`, `mask.ts`, `qr.ts`, `ocr.ts` |
| Trên máy (web) | Nói thay gõ bằng Web Speech API. Âm thanh có thể lên máy chủ Apple hoặc Google; ẩn trên iOS khi đã cài | `speech.ts` |
| Máy chủ | Luật + tra tên miền → Claude đọc tin → gộp `max`, AI một mình tối đa `high` | `safepause/engine/signals.py`, `judge.py`, `merge.py` |
| Cổng LLM | Che PII, bọc `<untrusted>`, trần 4 s, không thử lại, đầu ra có cấu trúc, trần chi theo ngày, lỗi thì rơi về mẫu | `agents/llm_router.py`, `safepause/llm.py` |
| Mô hình | `claude-haiku-5-5`, tắt thinking, effort `low`, `max_tokens` 450, trần 2 USD/ngày | `config.py`, `judge.py` |

Chưa có: số đo Haiku 5.5 thật trên bộ tin (SC-7), p95 thật, so với nhà khác (ADR-009 mục 10 vẫn ghi "chốt sau khi đo").
Prompt `safepause_check.md` hiện dài 7.485 ký tự (R13 tính chi phí khi prompt còn 3.707 ký tự).

## 2. AI trên máy năm 2026

| Công nghệ | iPhone 11 Pro Max (A13, 4 GB) | Android tầm trung 4–6 GB | Dùng từ web app? | Tiếng Việt | Tải về, bộ nhớ | Mức tin |
|---|---|---|---|---|---|---|
| Apple Foundation Models (mô hình của Apple Intelligence) | **Không.** Cần iPhone 15 Pro, 15 Pro Max, iPhone 16 trở lên [1] | Không áp dụng | Không. Chỉ app Swift, hoặc thao tác "Use Model" trong Phím tắt trên máy có Apple Intelligence [3] | Có trong danh sách ngôn ngữ [1] | Hệ điều hành tải, tối đa 8 GB [1]. Ngữ cảnh 4.096 token; tiếng Việt khoảng **1 ký tự/token** [2] | Cao |
| Gemini Nano qua ML Kit GenAI / AICore | Không áp dụng | **Không** cho máy tầm trung. Danh sách chỉ có máy cao cấp: Pixel 9–11, Galaxy S25/S26, Z Fold/Flip, Xiaomi 15/17…; không có Galaxy A [4] | Không | Tài liệu không nêu; "tùy cấu hình máy" [4][5] | Hệ thống quản lý; ngữ cảnh khoảng 4.000 token; có hạn mức mỗi app [5] | Cao |
| Prompt API của Chrome | Không | **Không.** Chrome Android chưa hỗ trợ [7] | Chỉ Chrome máy tính, cần 22 GB trống, GPU > 4 GB hoặc 16 GB RAM [7] | Chỉ en, ja, es, de, fr [7] | ~22 GB trống | Cao |
| LiteRT-LM + Gemma 3 1B (int4) | Có hướng dẫn iOS cho dòng Gemma 4, nhưng là app gốc [9] | Về kỹ thuật được, qua app gốc (app Lính gác) | Không qua LiteRT-LM | Không tìm thấy số đo tiếng Việt cho 1B | 529 MB; RAM đỉnh khoảng 1,0–1,2 GB trên S24 Ultra [8]. Chưa có số máy tầm trung | Cao (số đo), Thấp (máy tầm trung) |
| LiteRT-LM + Gemma 4 E2B | App gốc | Rủi ro: tệp 2,58 GB, RAM CPU đỉnh 1,7 GB trên S26 Ultra [9] | Không | Không tìm thấy | 2,58 GB [9] | Cao |
| MediaPipe LLM Inference | — | — | — | — | Google ghi đã chuyển sang chế độ chỉ bảo trì, khuyên dùng LiteRT-LM [10] | TB |
| WebLLM, wllama, transformers.js chạy LLM 0,5–1,5B trong Safari | **Thực tế không.** WebGPU có từ iOS 26 [14], máy này lên được iOS 26 và 27 [13]. Nhưng iOS dễ đóng tab khi bộ đệm tới 1 GB [11]; một báo cáo 06/2026: trang tải lại giữa lúc sinh chữ [12] | Chưa có số đo; một báo cáo: trình duyệt trong app LINE trên Pixel 8a không chạy xong [12] | Đây chính là đường web | Qwen3 khai báo 119 ngôn ngữ, không thấy số tiếng Việt riêng [46] | 0,5–1,5 GB tải mỗi lần xóa bộ nhớ trình duyệt | Thấp (một báo cáo) |
| Mô hình mã hóa nhỏ (BERT, e5) chạy transformers.js bằng WASM | Có khả năng, chưa đo | Có khả năng, chưa đo | **Có.** Không cần WebGPU | Có mô hình tiếng Việt (mục 3) | 30–140 MB sau lượng tử hóa (ước tính). BERT-base khoảng 1 s/lượt khi giả lập máy yếu [20] | Thấp |
| OCR tesseract.js (đang dùng) | Chưa đo trên máy thật (R8) | Chưa đo | Đang dùng | 99,6% ký tự đúng trên 10 ảnh tự dựng, không phải ảnh Zalo thật (R8) | 4,4 MB | TB |
| PhoWhisper (nhận dạng giọng tiếng Việt) | Chưa đo | Chưa đo | Về lý thuyết qua transformers.js | WER tiny 10,4–49,9%, base 8,5–43,0% tùy bộ; bộ nhiễu VLSP Task-2 tệ nhất [19] | tiny 39M, base 74M tham số; Apache-2.0 [19] | Cao (số bài báo), Thấp (trên máy) |

**Đọc bảng thế nào:**

- Mô hình ngôn ngữ nhỏ yếu ở tiếng Việt. Trên VMLU, gemma-2b-it được 27,72, gần mức đoán bừa (25) của câu trắc nghiệm 4
  lựa chọn; GPT-4o-mini được 62,87; mô hình ≤ 3B tốt nhất trong bảng là Vintern-3B (54,81) [15]. VMLU đo kiến thức, không đo
  nhận diện lừa đảo, nên chỉ là tín hiệu. (TB)
- Apple tính tiếng Việt khoảng 1 ký tự/token [2]. Prompt hiện tại 7.485 ký tự, **không vừa** ngữ cảnh 4.096 token. Muốn
  dùng thì phải viết prompt riêng ngắn hơn nhiều. (Cao)
- Mọi đường "LLM trên máy" khả thi đều cần app gốc. Spec 060 đã loại app iOS gốc (cần máy Mac, tài khoản Apple Developer).
- Kể cả chạy được, luật "AI chỉ nâng" vẫn cần máy chủ đối chiếu sổ tên miền 400.000 dòng. LLM trên máy không thay được
  đường máy chủ, chỉ thêm một đường nữa phải kiểm.

## 3. Việc nào ở máy, việc nào ở máy chủ

| Việc | Ở đâu | Vì sao | Trạng thái |
|---|---|---|---|
| Luật tất định, khoảng dừng | Máy | Phải chạy khi mất mạng, ≤ 3 s, không LLM (CLAUDE.md luật 4) | Có |
| Che số, băm `h1` | Máy | Chữ thô không rời máy | Có |
| OCR ảnh chụp màn hình | Máy | Ảnh không rời máy (SC-2) | Có, chưa đo máy thật |
| Đọc QR | Máy | Nhỏ, tất định | Có |
| Phân loại tin ngắn bằng mô hình nhỏ | Máy (sau này) | Chạy khi mất mạng, khi hết hạn mức AI, hoặc lọc bớt lượt gọi LLM | Chưa. Thiếu dữ liệu |
| Nhúng vector để so tin với mẫu lừa đã biết | Máy hoặc máy chủ | Bắt tin diễn đạt lại của mẫu cũ | Chưa. Làm sau, cùng dữ liệu trên |
| Nhận dạng giọng nói | Máy, qua Web Speech API | Trình duyệt có sẵn. Màn hình phải nói rõ âm thanh có thể lên Apple hoặc Google | Có |
| Tra sổ tên miền, RDAP, sổ đăng ký chính thức | Máy chủ | Dữ liệu lớn, đổi hằng ngày | Có |
| Đọc hiểu tin, chép việc tin bắt làm, viết câu cảnh báo | Máy chủ (Claude) | Cần mô hình lớn hiểu tiếng Việt; mô hình nhỏ yếu (mục 2) | Có |
| Diễn tập đóng vai, soạn đơn trình báo | Máy chủ | Sinh chữ dài, nhiều lượt | Có |

### Mô hình phân loại nhỏ cho tin lừa đảo tiếng Việt

| Ứng viên | Tham số | Giấy phép | Tách từ trước? | Nhận xét | Mức tin |
|---|---|---|---|---|---|
| PhoBERT-base (v1) | 135M [16] | MIT [16] | **Có**, phải tách từ bằng VnCoreNLP RDRSegmenter (Java) [16] | Tách từ khó chạy trên web; lệch cách tách thì kém | Cao |
| PhoBERT-base-v2 | 135M [16] | **AGPL-3.0** [16] | Có | Giấy phép AGPL gây ràng buộc với dịch vụ đóng | Cao |
| ViSoBERT | Không nêu; kiến trúc XLM-R [17] | **"Chỉ cho nghiên cứu"** + AGPL [17] | Không, đưa chữ thô [17] | Hợp chữ mạng xã hội, nhưng không dùng thương mại được | Cao |
| multilingual-e5-small, bản cắt từ vựng tiếng Việt | ~34M (bản gốc ~118M) [18] | Bản gốc cần kiểm lại trên trang intfloat | Không | Nhỏ nhất, dùng được cho cả phân loại và nhúng vector | TB |

- **Dữ liệu đang có:** 176 tin thật (83 lừa đảo, 93 hợp lệ) + 60 tin soạn. Lệch nhóm: giả người thân 1 tin, giao hàng 1 tin
  (R7). Quá ít để huấn luyện rồi còn tập kiểm riêng.
- **Dữ liệu cần:** khoảng 1.000–2.000 tin có nhãn, đủ các nhóm, tách theo thời gian để đo khả năng gặp chiêu mới. (Thấp,
  ước tính của tôi)
- **Nguồn dữ liệu hợp lệ:** tin người dùng bấm "báo sai" hoặc tự gửi, **có đồng ý mục đích `research`** (đã có trong
  `sp_consents`), cộng các bộ công khai có giấy phép.
- **Chi phí:** tinh chỉnh mô hình cỡ này trên vài nghìn tin ngắn chỉ tốn vài giờ GPU (Thấp). Phần đắt là gán nhãn và cập
  nhật khi kẻ gian đổi câu.
- **Rủi ro:** bộ phân loại học từ tin cũ bắt chiêu mới kém hơn LLM (R7 nguồn 2); diễn đạt lại né tốt nhất (R7 nguồn 7);
  người dùng tin vào nhãn "an toàn". Quy tắc giữ nguyên: **mô hình nhỏ chỉ được nâng mức**, không bao giờ kết luận an toàn.

## 4. API: Claude, Gemini, OpenAI

### Chính sách dữ liệu (tra 21/12/2026)

| | Anthropic (Claude API) | Google Gemini API (AI Studio) | Google Vertex AI | OpenAI API |
|---|---|---|---|---|
| Huấn luyện trên dữ liệu API | Không, theo mặc định; trừ khi gửi phản hồi hoặc tự cho phép [25] | Bản trả phí: không. **Bản miễn phí: có, và người có thể đọc** [28] | Không đọc trong R17 | Không, theo mặc định [34] |
| Thời gian giữ | 30 ngày. Nội dung bị hệ thống an toàn gắn cờ: tới 2 năm [24] | "Một thời gian có hạn" để phát hiện vi phạm, không nêu số ngày; có thể lưu tạm ở bất kỳ nước nào Google có cơ sở [28] | Bộ nhớ đệm bật sẵn, xóa trong 24 giờ, tắt được [32] | Nhật ký chống lạm dụng tới 30 ngày [34] |
| Không lưu dữ liệu (ZDR) | Theo thỏa thuận, xin qua bán hàng, từng tổ chức [26]. Haiku 5.5 không thuộc nhóm mô hình bị hạn chế [23][26] | Không thấy | Khách tự tắt bộ nhớ đệm, nhật ký…; có tính năng không ZDR được [32] | Phải được OpenAI duyệt trước [34] |
| Nơi xử lý | `inference_geo`: `global` hoặc `us` (giá ×1,1). Lưu trữ: chỉ `us` [23] | Không chọn được [28] | Có điểm cuối vùng, ví dụ Singapore cho một số mô hình; Flash-Lite chưa xác nhận [33] | Có Singapore nhưng chỉ lưu trữ, không xử lý; Nhật, Ấn xử lý được; +10% giá; phải đủ điều kiện [35] |
| Có phục vụ Việt Nam | Có [27] | Có [31] | — | Có [37] |
| Điều kiện khác | — | Người dùng ≥ 18 tuổi; app không hướng tới người dưới 18 [28] | — | — |

Mức tin cả bảng: Cao (trang chính thức). Riêng Vertex: TB (đọc một phần).

**Rủi ro riêng cho SafePause:** nội dung lừa đảo có thể bị bộ lọc an toàn gắn cờ, khi đó Anthropic giữ tới 2 năm [24].
Chưa có bằng chứng việc này xảy ra với SafePause. (Thấp)

### Giá cho 1.000 lượt kiểm

Giả định của câu hỏi: 600 token vào, 150 token ra, cùng số token cho mọi nhà. Tỷ giá 26.100 đ như R13.

| Mô hình | Giá vào / ra (USD / 1M token) | USD / 1.000 lượt | Đồng / 1.000 lượt | Nguồn |
|---|---|---|---|---|
| Claude Haiku 5.5 (prompt ≤ 100K token) | 0,10 / 0,50 | 0,135 | ≈ 3.500 | [21] |
| Claude Sonnet 5.5 | 2 / 10 | 2,70 | ≈ 70.500 | [21] |
| Claude Opus 5.5 | 4 / 20 | 5,40 | ≈ 141.000 | [21] |
| Gemini 2.5 Flash-Lite | 0,10 / 0,40 | 0,12 | ≈ 3.100 | [29], chưa có ngày ngừng [30] |
| Gemini 3.1 Flash-Lite | 0,25 / 1,50 | 0,375 | ≈ 9.800 | [29], ngừng 07/05/2027 [30] |
| Gemini 3.5 Flash-Lite | 0,30 / 2,50 | 0,555 | ≈ 14.500 | [29] |
| Gemini 3.8 Flash | 0,75 / 3,75 tới 31/12/2026; **1,50 / 7,50 từ 01/01/2027** | 1,01 → 2,03 | ≈ 26.400 → 52.900 | [29] |
| OpenAI gpt-6-luna (ngữ cảnh ngắn) | 0,10 / 0,50 | 0,135 | ≈ 3.500 | [36] |
| OpenAI gpt-4o-mini | 0,15 / 0,60 | 0,18 | ≈ 4.700 | [36] |
| OpenAI gpt-5.4-nano | 0,20 / 1,25 | 0,31 | ≈ 8.000 | [36] |

- **Số token không bằng nhau giữa các nhà.** Mỗi nhà một bộ tách token. Anthropic ghi bộ tách mới (từ Claude 4.7) ra nhiều
  hơn khoảng 30% token cho cùng đoạn chữ [21]. So giá thật thì phải chạy cùng bộ tin và đọc `usage`. (Cao)
- **SafePause thật:** prompt 7.485 ký tự, ước tính 3.500–4.500 token vào, khoảng 250 ra. Với Haiku 5.5 khoảng 0,5 USD
  (≈ 13.700 đ) / 1.000 lượt. Nếu đệm prompt hệ thống (Haiku 5.5 đệm từ 512 token, đọc đệm 0,01 USD/1M [21][22]) còn khoảng
  0,2 USD (≈ 5.500 đ). (TB, chốt bằng `cost_usd`)
- **Batch giảm 50%** [21] nhưng không hợp việc kiểm cần trả lời ngay. Chỉ hợp chạy bộ đánh giá.

### Chất lượng tiếng Việt và độ trễ

- Không tìm thấy số công khai so Claude, Gemini, OpenAI cho việc nhận diện tin lừa đảo tiếng Việt. VMLU không có Claude
  [15]. Bài tổng hợp SEA-HELM 05/2026 nói số chạy trước các mô hình mới nhất [44]. (TB)
- Không có số độ trễ chính thức đáng tin cho Haiku 5.5, Flash-Lite hay gpt-6-luna. SafePause đang đặt trần 4 s và mục
  tiêu p95 ≤ 5 s (SC-1). **Phải đo từ máy chủ thật**, đường mạng thật. (Cao)
- Kết luận: chất lượng chỉ chốt được bằng SC-7 trên 176 tin thật, nửa bộ khóa.

## 5. Pháp lý: chuyển dữ liệu ra nước ngoài

Văn bản: Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15, hiệu lực 01/01/2026 [38]. Nghị định 356/2025/NĐ-CP, ban hành 31/12/2025,
hiệu lực 01/01/2026 [39][40].

| Điểm | Nội dung | Áp vào SafePause | Mức tin |
|---|---|---|---|
| Thế nào là chuyển xuyên biên giới | Điều 20 khoản 1 gồm cả trường hợp dùng nền tảng ở nước ngoài để xử lý dữ liệu thu thập tại Việt Nam [38] | Gọi Claude từ máy chủ thuộc trường hợp này. Nếu máy chủ SafePause đặt ở nước ngoài thì cả cơ sở dữ liệu cũng thuộc | TB |
| Chữ đã che có còn là dữ liệu cá nhân? | Dữ liệu đã khử nhận dạng không còn là dữ liệu cá nhân. Khử nhận dạng là sửa hoặc xóa để dữ liệu mới **không xác định hoặc giúp xác định** được người cụ thể [38] | Che số, tài khoản, email chưa đủ: tin còn có thể chứa tên, địa chỉ, biển số, chức danh. Nên coi là dữ liệu cá nhân | TB |
| Nghĩa vụ | Lập hồ sơ đánh giá tác động chuyển dữ liệu xuyên biên giới, nộp 1 bản chính cho cơ quan chuyên trách trong 60 ngày từ lần chuyển đầu [38]. Hồ sơ: báo cáo theo Mẫu 09, bản sao hợp đồng hoặc văn bản chuyển, chính sách bảo vệ dữ liệu; A05 trả kết quả trong 15 ngày, thiếu thì bổ sung trong 30 ngày [39]. Cập nhật 6 tháng một lần khi có thay đổi (Điều 22) [38] | Chưa có. `PRIVACY-DPIA.md` dòng 58 mới ghi "xác nhận điều khoản nhà cung cấp" | TB |
| Mâu thuẫn về thời điểm | Luật: nộp trong 60 ngày **sau** lần chuyển đầu [38]. EY gọi cơ chế của Nghị định 356 là A05 xem xét **trước** [40] | Cần luật sư chốt | Thấp |
| Trường hợp miễn hồ sơ | Chủ thể tự chuyển dữ liệu của mình [38]; báo chí, dữ liệu đã công khai, khẩn cấp, nhân sự, hợp đồng vận tải/thanh toán/khách sạn/visa/học bổng (Điều 17 khoản 3 Nghị định) [39] | SafePause không thuộc trường hợp nào một cách rõ ràng. Không nên dựa vào "khẩn cấp" cho luồng xử lý hằng ngày | TB |
| Ưu đãi khởi nghiệp (Điều 38 khoản 2) | Doanh nghiệp nhỏ, khởi nghiệp được chọn làm hoặc không làm **Điều 21, Điều 22 và khoản 2 Điều 33** trong 5 năm từ 01/01/2026 [38] | Chữ luật không nêu Điều 20 (hồ sơ chuyển xuyên biên giới lần đầu). EY và KPMG tóm tắt là miễn cả DPIA lẫn hồ sơ chuyển [40][41] | TB |
| Mất ưu đãi khi | Cung cấp dịch vụ xử lý dữ liệu cá nhân; **trực tiếp xử lý dữ liệu nhạy cảm**; hoặc từ 100.000 chủ thể trở lên, tính cộng dồn [38][39][40] | Danh sách nhạy cảm của Nghị định gồm thông tin tài khoản, thẻ ngân hàng, lịch sử giao dịch [39][40]. SafePause nhận băm tài khoản + 3 số cuối, và Giờ vàng có số tiền. Có rủi ro bị coi là xử lý dữ liệu nhạy cảm | Thấp |
| Chủ thể có nghĩa vụ | "Bên chuyển dữ liệu" [39] | Chưa có pháp nhân (spec 060 mục 2.4). Chưa rõ ai đứng tên hồ sơ | TB |

Không tra trong R17: Luật Trí tuệ nhân tạo 134/2025/QH15 và Nghị định 330/2026 (đã nêu trong `PRIVACY-DPIA.md`).

## 6. Khuyến nghị kiến trúc

**Giữ:**
- Đường an toàn không mạng, không LLM. Công thức `max`, AI chỉ nâng, AI một mình tối đa `high`.
- Một cửa `llm_router`: che PII, `<untrusted>`, trần 4 s, không thử lại, đầu ra có cấu trúc, trần chi, rơi về mẫu.
- Claude Haiku 5.5 làm mặc định cho tới khi SC-7 có số. Gọi từ máy chủ, không bao giờ từ trình duyệt.
- OCR, che số, QR trên máy.

**Đổi (nhỏ, có lý do):**
- Lời đồng ý `ai_processing` nói rõ hơn: tên nước xử lý và thời gian Anthropic giữ (30 ngày). Hiện chỉ ghi "máy chủ ở nước
  ngoài" (`/quyen-rieng-tu`). Đổi câu chữ ⇒ tăng phiên bản văn bản đồng ý (luật 7).
- Bật đệm prompt hệ thống khi lượng gọi đủ lớn hoặc p95 sát 4 s. Không đổi nội dung prompt nên không cần đổi phiên bản.

**Khi nào mới dùng nhiều nhà cung cấp:**
- Hiện không cần. Khi Claude lỗi, SafePause đã trả kết quả luật + dữ liệu với `ai.used=false`. Nhà thứ hai chỉ thêm một
  lượt gọi AI, nhưng tốn: thêm một prompt phải chỉnh và đánh giá, thêm bộ thử chèn lệnh, thêm một bên nhận trong hồ sơ
  chuyển dữ liệu.
- Điều kiện đề xuất (Thấp, ngưỡng do tôi đặt): `ai.reason` là `timeout` hoặc `unavailable` ở hơn 5% lượt trong 7 ngày;
  **hoặc** Haiku 5.5 trượt SC-7 mà nhà khác đạt trên cùng tập khóa; **hoặc** giá Haiku tăng hơn 3 lần.
- Nếu thêm: nhà thứ hai đi qua cùng `llm_router`, cùng che PII, cùng đầu ra có cấu trúc, cùng luật chỉ nâng.

**Không làm:** xem bảng dưới.

## Làm ngay / Làm sau / Không làm

| Nhóm | Việc | Điều kiện, lý do |
|---|---|---|
| **Làm ngay** | Chạy SC-7 với Haiku 5.5 thật; ghi recall, báo nhầm, p95, chi phí mỗi lượt | Mọi quyết định model đang chờ số này (ADR-009) |
| **Làm ngay** | Hỏi luật sư hai câu: (1) SafePause có phải nộp hồ sơ chuyển dữ liệu xuyên biên giới không, khi nào; (2) Điều 38 có miễn hồ sơ này không, khi có băm tài khoản | Trước khi 5 gia đình dùng thật (SC-9, trước 07/01) |
| **Làm ngay** | Soạn nháp hồ sơ Mẫu 09 trong `docs/legal/` (luồng dữ liệu, bên nhận Anthropic, nước xử lý, thời gian giữ) | Dùng được dù câu trả lời là "phải nộp" hay "được miễn" |
| **Làm ngay** | Sửa câu đồng ý AI: tên nước, 30 ngày | Dùng skill `consent-copy` |
| **Làm sau** | Đệm prompt hệ thống (`cache_control`) | Khi chi > 1 USD/ngày hoặc p95 > 3 s |
| **Làm sau** | Mô hình phân loại nhỏ chạy WASM (e5-small tiếng Việt hoặc PhoBERT-base v1) | Khi có ≥ 1.000 tin có nhãn với đồng ý `research`; phải hơn luật trên tập khóa; chỉ nâng mức |
| **Làm sau** | Thử "Use Model" trong Phím tắt cho iPhone có Apple Intelligence | Chủ dự án không thử được trên máy mình; prompt phải ngắn dưới ~3.000 ký tự |
| **Làm sau** | Gemma 3 1B qua LiteRT-LM trong app Android Lính gác | Chỉ khi có lý do đo được (ví dụ cần AI khi mất mạng) và đo trên máy 4 GB thật |
| **Làm sau** | Hỏi giá và nơi đặt máy của nhà cung cấp trong nước (ví dụ FPT AI Factory) | Chỉ khi luật sư nói chuyển ra nước ngoài là trở ngại lớn. Chưa có bảng giá công khai [45] |
| **Không làm** | Chạy LLM trong trình duyệt (WebLLM, wllama, Prompt API) | Sập trên đúng máy mục tiêu; Prompt API không có trên điện thoại, không có tiếng Việt |
| **Không làm** | Dùng Gemini bản miễn phí cho dữ liệu người dùng | Google dùng để cải thiện sản phẩm, người có thể đọc [28] |
| **Không làm** | Gọi API mô hình thẳng từ trình duyệt | Lộ khóa, mất che PII, mất trần chi |
| **Không làm** | Đổi nhà cung cấp vì giá | Chênh vài nghìn đồng / 1.000 lượt (mục 4) |
| **Không làm** | Dùng ViSoBERT hoặc PhoBERT-base-v2 trong sản phẩm | Giấy phép nghiên cứu, AGPL |
| **Không làm** | Để mô hình trên máy hạ mức hoặc báo "an toàn" | Luật 5; R7 nguồn 12 |
| **Không làm** | Tinh chỉnh LLM | Thiếu dữ liệu và thời gian (R7 nguồn 1) |

## Cần chủ dự án quyết

1. **Thí điểm 5 gia đình có bật AI không**, khi chưa có ý kiến luật sư về hồ sơ chuyển dữ liệu. Phương án: bật, và nộp hồ sơ
   trong 60 ngày theo chữ luật; hoặc thí điểm chỉ bằng luật + dữ liệu.
2. **Ai đứng tên bên chuyển dữ liệu** khi chưa có pháp nhân.
3. **`inference_geo`: giữ `global` hay chọn `us` (+10% giá).** `us` cho phép ghi một nước cụ thể trong hồ sơ. `global` có thể
   chạy ở bất kỳ nước nào [23].
4. **Có xin ZDR với Anthropic không.** Phải qua bộ phận bán hàng; chưa rõ nhận tài khoản nhỏ không [26].
5. **Máy chủ SafePause đặt ở đâu.** Đặt ngoài Việt Nam thì cả cơ sở dữ liệu thuộc diện chuyển xuyên biên giới.
6. **Có đầu tư gom bộ tin có nhãn** (đồng ý `research`) để làm mô hình phân loại nhỏ sau này không.

## Phải thử trên máy thật

| Máy | Thử gì | Vì sao |
|---|---|---|
| iPhone 11 Pro Max | p95 của `/v2/checks` qua 4G và Wi-Fi, từ lúc bấm tới kết quả cuối | SC-1 đo trên máy dev, chưa đo đường mạng thật |
| iPhone 11 Pro Max | OCR: thời gian, bộ nhớ, độ đúng trên ảnh chụp Zalo, Messenger thật | R8 chỉ có ảnh tự dựng trên PC |
| iPhone 11 Pro Max | Web Speech API trong Safari và trong web app đã cài | `speech.ts` đang ẩn khi đã cài; xác nhận lại |
| Android 4–6 GB (ví dụ Galaxy A) | Ba việc trên | Người dùng mục tiêu |
| Cả hai (nếu làm mô hình phân loại) | Tải lần đầu, thời gian mỗi lượt, bộ nhớ, tab có bị đóng không | Số BERT-base ~1 s là giả lập trên máy tính [20] |
| Android 4 GB (nếu làm Gemma trong app) | RAM đỉnh, nhiệt, thời gian ra chữ đầu | Số Google chỉ có máy cao cấp [8][9] |

## Đã tra nhưng chưa kết luận được

- Gemini Nano có hỗ trợ tiếng Việt không: tài liệu không nêu [4][5].
- Gemini Flash-Lite có xử lý tại Singapore trên Vertex không [33].
- Giá và nơi đặt máy của API LLM trong nước [45].
- Giấy phép bản gốc `intfloat/multilingual-e5-small`.
- So chất lượng tiếng Việt của Claude, Gemini, OpenAI cho việc này [15][44].

## Nguồn

Ngày tra tất cả: 21/12/2026.

1. Apple Support, "Apple Intelligence requirements" (đăng 14/12/2026): https://support.apple.com/en-us/121115
2. Apple Developer, "Managing the context window" (Foundation Models): https://developer.apple.com/documentation/foundationmodels/managing-the-context-window
3. Apple Support, "Use Apple Intelligence in Shortcuts": https://support.apple.com/guide/shortcuts/tpg3vrvwmclv
4. Google, "Overview of the ML Kit GenAI APIs" (danh sách thiết bị): https://developers.google.com/ml-kit/genai
5. Google, "Get started with Prompt API": https://developers.google.com/ml-kit/genai/prompt/android/get-started
6. Android Developers, "Gemini Nano": https://developer.android.com/ai/gemini-nano
7. Chrome for Developers, "The Prompt API" (cập nhật 21/10/2026): https://developer.chrome.com/docs/ai/prompt-api
8. Hugging Face, litert-community/Gemma3-1B-IT: https://huggingface.co/litert-community/Gemma3-1B-IT
9. Google AI Edge, LiteRT-LM, Gemma 4: https://developers.google.com/edge/litert-lm/models/gemma-4
10. Google AI Edge, "LLM Inference guide for Android" (chỉ đọc qua kết quả tìm kiếm): https://ai.google.dev/edge/mediapipe/solutions/genai/llm_inference/android
11. WebKit Bugzilla 275958 (WebLLM cần bộ đệm 1 GB trên iOS): https://bugs.webkit.org/show_bug.cgi?id=275958
12. DevBytes, 22/06/2026, tóm tắt bài đo của Ludion: https://devbytes.co.in/news/mobile-browsers-are-not-yet-ready-for-small-language-models
13. AppleInsider, 08/06/2026, "iOS 27 keeps iPhone 11 and newer compatibility": https://appleinsider.com/articles/26/06/08/ios-27-keeps-iphone-11-and-newer-compatibility
14. web.dev, "WebGPU is now supported in major browsers" (chỉ đọc qua kết quả tìm kiếm): https://web.dev/blog/webgpu-supported-major-browsers
15. VMLU leaderboard: https://vmlu.ai/leaderboard
16. VinAI, PhoBERT (GitHub): https://github.com/VinAIResearch/PhoBERT
17. UIT NLP, ViSoBERT (Hugging Face): https://huggingface.co/uitnlp/visobert
18. multilingual-e5-small, bản cắt từ vựng tiếng Việt: https://huggingface.co/alphaedge-ai/multilingual-e5-small-vie-32768
19. PhoWhisper (bài báo và mô hình): https://arxiv.org/abs/2406.02555 · https://huggingface.co/vinai/PhoWhisper-base
20. Đo cá nhân, transformers.js trong trình duyệt: https://dev.to/mspk97/i-ran-ai-models-directly-in-the-browser-and-measured-what-it-did-to-core-web-vitals-4adj
21. Anthropic, Pricing: https://platform.claude.com/docs/en/about-claude/pricing
22. Anthropic, Prompt caching: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
23. Anthropic, Data residency: https://platform.claude.com/docs/en/manage-claude/data-residency
24. Anthropic Privacy Center, thời gian lưu dữ liệu tổ chức (01/07/2026): https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data
25. Anthropic Privacy Center, dữ liệu có dùng để huấn luyện không (18/08/2026): https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training
26. Anthropic, API and data retention (ZDR; chỉ đọc qua kết quả tìm kiếm): https://platform.claude.com/docs/en/manage-claude/api-and-data-retention
27. Anthropic, Supported countries: https://www.anthropic.com/supported-countries
28. Google, Gemini API Additional Terms (hiệu lực 23/03/2026): https://aistudio.google.com/docs/terms
29. Google, Gemini API pricing: https://aistudio.google.com/docs/pricing
30. Google, Gemini API deprecations: https://aistudio.google.com/docs/deprecations
31. Google, Gemini API available regions: https://aistudio.google.com/docs/available-regions
32. Google Cloud, Vertex AI zero data retention: https://docs.cloud.google.com/vertex-ai/generative-ai/docs/vertex-ai-zero-data-retention
33. Google Cloud, Vertex AI data residency (chỉ đọc qua kết quả tìm kiếm): https://docs.cloud.google.com/vertex-ai/generative-ai/docs/learn/data-residency
34. OpenAI, "Your data": https://developers.openai.com/api/docs/guides/your-data
35. OpenAI, Data residency: https://developers.openai.com/api/docs/guides/data-residency
36. OpenAI, Pricing: https://developers.openai.com/api/docs/pricing
37. OpenAI, Supported countries: https://developers.openai.com/api/docs/supported-countries
38. Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 (bản đăng lại): https://ketoananpha.vn/luat-bao-ve-du-lieu-ca-nhan-nam-2025 · bản tiếng Anh: https://thuvienphapluat.vn/van-ban/EN/Bo-may-hanh-chinh/Law-91-2025-QH15-Personal-Data-Protection/665440/tieng-anh.aspx
39. Nghị định 356/2025/NĐ-CP (bản đăng lại, đọc được một phần): https://hethongphapluat.com/nghi-dinh-356-2025-nd-cp-huong-dan-luat-bao-ve-du-lieu-ca-nhan.html
40. EY Việt Nam, bản tin pháp lý 03/2026 về Nghị định 356: https://www.ey.com/en_vn/technical/tax/tax-and-law-updates/legal-alert-march-2026-decree-no-356-2025-nd-cp-providing-detailed-guidance-for-implementation-of-personal-data-protection-law
41. KPMG Việt Nam, tóm tắt Luật BVDLCN (chỉ đọc qua kết quả tìm kiếm): https://assets.kpmg.com/content/dam/kpmg/vn/pdf/2025/06/new-pdp-law-vi.pdf
42. Nội bộ: `docs/research/R7-sota-phat-hien-lua-dao.md`, `R8-ocr-tren-may.md`, `R13-kenh-gan-vao-thiet-bi.md`, `docs/adr/ADR-009-loi-tac-tu.md`
43. Nội bộ: `specs/060-safepause-app/spec.md`, `docs/PRIVACY-DPIA.md`
44. Digital in Asia, 04/05/2026, tổng hợp benchmark tiếng châu Á (SEA-HELM): https://digitalinasia.com/2026/05/04/llm-benchmarks-asian-languages-tour/
45. FPT AI Factory (thông tin của nhà cung cấp): https://factory.fpt.ai/
46. Qwen, "Qwen3" (blog): https://qwenlm.github.io/blog/qwen3/
