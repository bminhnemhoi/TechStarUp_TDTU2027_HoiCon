# R14 — Tự động quanh cuộc gọi: nghe được gì, phân tích số trước khi nghe, báo người thân

Ngày tra: 21/12/2026. Nghiên cứu trên tài liệu, cộng số đo cũ của đội trên **máy ảo**. **Đã thử một phần trên Redmi Android 16 (mục 9), chưa hỏi luật sư.**
Không lặp lại R10 (iPhone), R11 (Android), R12 (số máy, can thiệp), R13 (kênh), spec 061. Chỉ xác nhận, sửa, hoặc thêm.
Mức tin: **Cao** = đã đọc tài liệu chính thức hoặc văn bản gốc · **TB** = nguồn kỹ thuật uy tín, bản luật đăng lại, hoặc chỉ đọc qua kết quả tìm kiếm · **Thấp** = suy luận, phải thử hoặc phải hỏi luật sư.

## 1. Kết luận

1. **Không có cách hợp lệ nào để app bên thứ ba lấy âm thanh hay bản chép lời của cuộc gọi đang diễn ra**, trên iOS 26/27 lẫn Android 16/17, với cả cuộc gọi thường và cuộc gọi Zalo, Messenger. R10, R11 đúng. Thêm: giữ vai trò app gọi mặc định cũng không lấy được âm thanh; Scam Detection của Google chỉ chạy trong app Điện thoại của Google trên Pixel, ở 13 nước, không có Việt Nam, không có API.
2. **"Nghe" chỉ làm được bằng một thiết bị thứ hai đặt cạnh loa ngoài.** Kỹ thuật làm được: máy ảo Android 16 của đội đã có nhận dạng tiếng Việt chạy trên máy. Nhưng với người cao tuổi thì yếu: phải bật loa, phải có máy thứ hai bên cạnh, và kẻ gian hay dặn vào chỗ riêng. Về luật, chưa thấy văn bản nào nói rõ một bên được tự phân tích cuộc gọi khi bên kia không đồng ý; xử lý trên máy, không lưu, vẫn là "xử lý dữ liệu cá nhân". Việc này còn trái câu đã nộp "không nghe, không ghi âm cuộc gọi". **Khuyến nghị: không đưa vào sản phẩm.** Nếu muốn trình diễn thì chỉ là thí nghiệm có nhãn, hai đầu dây đều là người trong đội.
3. **Phân tích số trước khi nghe chỉ có trên Android, và ngày đầu không nói được "lừa đảo".** Lấy được: số (chỉ số ngoài danh bạ), chiều gọi, trạng thái xác thực STIR. **Số ẩn không tới app.** Không tìm thấy nguồn nào cho thấy nhà mạng Việt Nam ký STIR, nên trạng thái này nhiều khả năng luôn là "chưa xác thực". Giá trị thật ngày đầu: đánh dấu "số lạ" để mở cửa sổ rủi ro, cộng vài luật cấu trúc hiếm khi bật (R12).
4. **Tín hiệu trong cuộc gọi không cần âm thanh:** thời lượng với số lạ, mở app tài chính (đã có), và **màn hình của SafePause đang bị quay hoặc chia sẻ** (API 35, quyền mức thường, mới). Tự báo người thân khi "nghe số lạ quá N phút" làm được về kỹ thuật trên Android, nhưng vướng ba thứ: Google Play cấm app theo dõi người lớn "even with their knowledge and permission"; Nghị định 356 xếp dữ liệu theo dõi việc dùng dịch vụ viễn thông vào **dữ liệu nhạy cảm**; luật ghi "im lặng không là đồng ý", nên không thể bật mặc định khi bác chưa tự chọn. iPhone không làm được.
5. **Demo "Tiến gọi Minh, xưng an ninh mạng":** trên Android, chuỗi số lạ → thông báo → bác chạm "Xưng công an" → màn dừng → báo người thân là thật, khi A2 xong. **Từ khóa nghi vấn hiện từ nút bác chạm, không từ giọng nói.** Trên iPhone, lúc chuông reo SafePause không làm gì được; mọi bước sau đó bắt đầu từ một chạm.

## 2. Lấy âm thanh hoặc bản chép lời của cuộc gọi: kiểm từng đường

| Đường | Được không | Mức, nguồn |
|---|---|---|
| Android: app thường mở micro khi đang gọi | **Không.** Khi chế độ âm thanh là `MODE_IN_CALL` hoặc `MODE_IN_COMMUNICATION`, "The call always receives audio". Chỉ dịch vụ trợ năng, hoặc app cài sẵn có `CAPTURE_AUDIO_OUTPUT`, mới thu được. Hai app thường không bao giờ cùng thu; app sau nhận im lặng | Cao [1] |
| Android: cuộc gọi Zalo, Messenger | Như trên: cuộc gọi qua Internet dùng `MODE_IN_COMMUNICATION`, nằm trong cùng quy tắc | Cao [1] |
| Android: nguồn `VOICE_CALL`, `VOICE_UPLINK`, `VOICE_DOWNLINK` | **Không.** Cần `CAPTURE_AUDIO_OUTPUT`, "reserved for use by system components and is not available to third-party applications" | Cao [2][3] |
| Android: thu âm phát ra (`AudioPlaybackCapture`) | **Không.** Chỉ thu được âm có loại `USAGE_MEDIA`, `USAGE_GAME`, `USAGE_UNKNOWN`, và phải qua hộp xin phép chiếu màn hình | Cao [4] |
| Android: Trợ năng | Dự án cấm (luật 3). Google Play: "Don't … record remote call audio" | Cao [5] |
| Android 17 | Bỏ quyền trợ năng khỏi mọi app không khai là công cụ trợ năng | Cao [6] |
| Android: vai trò app gọi mặc định (`ROLE_DIALER`, `InCallService`) | **Không cho âm thanh.** Có giao diện cuộc gọi, đổi đường âm thanh, tắt tiếng; không thấy API lấy luồng âm thanh. Vai trò này còn kéo theo quyền nhật ký cuộc gọi mà dự án cấm | Cao cho tài liệu [7]; "không có API": TB |
| Android: Phụ đề trực tiếp (Live Caption) | Có phụ đề cuộc gọi **tiếng Việt** trên Pixel 6 trở lên và "selected Android phones" từ Android 14. Xử lý trên máy, "never leave your device". **Không có lối cho app khác đọc** | Cao [8]; "không có lối": TB |
| Android: Scam Detection của Google | Chỉ Pixel, trong app Điện thoại của Google, **tắt mặc định**. Trang hỗ trợ liệt kê Mỹ, Úc, Canada, Pháp, Đức, Ấn Độ, Ireland, Ý, Nhật, Mexico, Singapore, Tây Ban Nha, Anh. Không có Việt Nam. Không nhắc tới API. Bài 25/02/2026: mở sang Galaxy S26, bắt đầu ở Mỹ | Cao [9][10] |
| Android: Google "verified financial calls" (05/2026) | App ngân hàng xác nhận "có đang gọi bạn không"; không thì hệ thống cúp. Đối tác là app tài chính, không phải ta. Đáng nhắc khi nói chuyện với ngân hàng | Cao [6] |
| Samsung | Cảnh báo lừa đảo qua giọng nói: nguồn chỉ nói Hàn Quốc (R11) | TB |
| iOS: micro khi app khác đang giữ cuộc gọi | **Không.** "your app isn't permitted to capture the microphone of the active call"; xin `record` hoặc `playAndRecord` thì lỗi `InsufficientPriority`. Áp cả cuộc gọi VoIP qua CallKit, kể cả Zalo | Cao [11] |
| iOS: Sàng lọc cuộc gọi, Live Voicemail, bản chép của ghi âm cuộc gọi | Tính năng của hệ thống; không thấy API trao bản chép cho app khác. Sàng lọc và chép lời không có tiếng Việt (R10) | TB |
| iOS: Call Translation API (iOS 26) | Dành cho app gọi VoIP dịch cuộc gọi **của chính nó**. Tính năng dịch cuộc gọi của Apple cần máy có Apple Intelligence; iPhone 11 Pro Max không thuộc nhóm này | TB [12] |
| iOS 27: Trust Insights | **Xác nhận có.** Một loại yêu cầu `IsLikelyBeingCoachedInsight`, quyền `com.apple.developer.trustinsights.base`, từ iOS 27.0. Trả mức, không trả âm thanh hay chữ | Cao [13] |

**Sửa cho R10, R11:** không có gì sai. Bổ sung: (1) Scam Detection nay có Singapore, vẫn không có Việt Nam; (2) Android 17 siết trợ năng; (3) số ẩn không tới dịch vụ sàng lọc (mục 4); (4) Trust Insights đã có tên yêu cầu cụ thể.

## 3. "Trạm nghe": máy thứ hai đặt cạnh loa ngoài

Cách làm: bác bật loa ngoài. Một máy khác (điện thoại cũ, máy tính bảng, laptop) đặt cạnh, nhận dạng tiếng Việt **trên chính máy đó**, dò cụm từ như "công an", "an ninh mạng", "tài khoản an toàn", "mã OTP", "giữ bí mật", "không được cúp máy", rồi hiện thẻ cảnh báo.

### 3.1 Kỹ thuật

| Bộ nhận dạng | Có gì | Mức, nguồn |
|---|---|---|
| `SpeechRecognizer` trên máy Android | Máy ảo API 36 (Android 16) **có** vi-VN trên máy: WER 7,2 %, đúng ý định 12/12, mạng tắt, 20 câu **giọng tổng hợp** (cận trên lạc quan). Máy ảo API 34 **không có** vi-VN trên máy, tải cũng không được. Mô-đun `:voicelab` đã có sẵn | Cao cho máy ảo (`docs/spikes/P1-S5-giong-noi.md` mục 3); máy thật: phải thử |
| sherpa-onnx Zipformer tiếng Việt | Mô hình chạy ngoại tuyến, bản 30M int8 ngày 09/02/2026, huấn luyện khoảng 6.000 giờ. Danh mục không có bản tiếng Việt chạy liên tục (streaming), nên phải cắt đoạn ngắn | Cao về việc có mô hình [14]; độ trễ: Thấp |
| PhoWhisper (VinAI) | WER VIVOS: tiny 10,41 · small 6,33 · large 4,67. Common Voice: 19,05 · 11,08 · 8,14. VLSP 2020 Task-2: 49,85 · 32,96 · 26,68. Tải mô hình phải đăng nhập và nhận điều khoản | Cao [15] |
| whisper.cpp trên điện thoại | Chưa thấy số đo đáng tin cho bản base, small trên Android. Hợp để chạy trên laptop | TB [16] |
| Web Speech API của Chrome | Chế độ trên máy (`processLocally`) có từ khoảng Chrome 139, gói ngôn ngữ khoảng 60 MB. Phụ đề trực tiếp của Chrome không liệt kê tiếng Việt, nên nhiều khả năng không có gói vi trên máy. Chế độ mặc định có thể gửi âm thanh lên máy chủ: **không dùng** | TB [17]; "không có gói vi": Thấp |

- **Độ trễ:** chưa có số đo. Cắt đoạn 3–5 giây rồi nhận dạng thì thẻ hiện sau câu nói vài giây (Thấp). Kịch bản lừa kéo dài nhiều phút (R12), nên trễ vài giây vẫn dùng được.
- **Độ chính xác:** mọi con số trên là dữ liệu sạch. Âm qua loa điện thoại, phòng vang, giọng người già vùng miền sẽ kém hơn; chưa đo. Dò vài cụm từ chịu lỗi tốt hơn chép trọn câu (Thấp).
- **Báo nhầm:** "công an", "OTP" có trong cuộc gọi thật; ngân hàng thật cũng dặn "không cung cấp OTP". Chỉ dùng tổ hợp nhiều cụm, và chỉ để nâng mức.
- **Chi phí:** phần mềm 0 đồng, không tốn AI, không cần mạng. Phần cứng là máy cũ hoặc laptop có sẵn; phải cắm sạc.
- **Biết khi nào nghe:** app Android của bác đã biết lúc bắt đầu cuộc gọi số lạ, nên có thể báo trạm chỉ nghe trong cuộc đó. iPhone không báo được, nên trạm phải bật tay. Trạm nghe liên tục thì nghe cả nhà: không chấp nhận.

### 3.2 Trải nghiệm thật với người cao tuổi

- Áp máy vào tai thì trạm không nghe được gì. Bao nhiêu người già hay bật loa: chưa có số (Thấp).
- Kẻ gian dặn giấu người nhà, chuyển sang Zalo video (R12). Gọi video thường mở loa, nên trạm lại nghe được (Thấp, phải thử).
- Thẻ hiện trên trạm, không trên máy đang gọi. Bác phải nhìn sang chỗ khác giữa lúc bị dọa.
- Nhà có người ngồi cạnh thì người đó đã là "trạm" tốt hơn: dùng `/goi?cho=nguoi-nha` của spec 061.
- **Kết luận:** hợp để trình diễn ở gian, hoặc gia đình có người ở cạnh. Không phải lớp bảo vệ chính.

### 3.3 Pháp lý Việt Nam

| Văn bản | Nội dung | Áp vào trạm nghe | Mức |
|---|---|---|---|
| Bộ luật Dân sự 2015, Điều 38 | Khoản 2: thu thập, lưu giữ, sử dụng thông tin đời tư phải được người đó đồng ý, trừ khi luật quy định khác. Khoản 3: điện thoại và các hình thức trao đổi thông tin riêng tư được bảo đảm bí mật; bóc mở, kiểm soát, thu giữ chỉ khi luật quy định | Lời người gọi là trao đổi riêng tư; người nghe là một bên, nhưng máy phân tích thì chưa rõ có phải "kiểm soát" không | TB [18] |
| Bộ luật Hình sự 2015 (sửa 2017), Điều 159 | Khoản 1 điểm c: "Nghe, ghi âm cuộc đàm thoại trái pháp luật". Chỉ thành tội khi "đã bị xử lý kỷ luật hoặc xử phạt vi phạm hành chính về hành vi này mà còn vi phạm". Một bình luận định nghĩa ghi âm lén là ghi "mà không được sự đồng ý, cho phép của người bị ghi âm" | "Trái pháp luật" không được định nghĩa. Rủi ro hình sự thấp ở lần đầu; rủi ro hành chính: chưa đọc nghị định xử phạt hiện hành | TB [19] |
| Luật An ninh mạng 2025 (116/2025/QH15, hiệu lực 01/7/2026) | Điều 7 khoản 2 điểm c cấm "cố ý nghe lén, ghi âm, ghi hình trái phép các cuộc đàm thoại trên không gian mạng"; Điều 15 khoản 1 điểm đ cấm "Cố ý nghe, ghi âm, ghi hình trái phép các cuộc đàm thoại" | Cuộc gọi Zalo nằm trên không gian mạng. Lại vướng chữ "trái phép" | TB [20] |
| Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 | Điều 2 khoản 6: xử lý gồm "thu thập, phân tích…". Điều 9 khoản 4 điểm d: "Sự im lặng hoặc không phản hồi không được coi là sự đồng ý". Điều 19 khoản 1 điểm a: không cần đồng ý khi cần thiết để bảo vệ quyền, lợi ích chính đáng trước hành vi xâm phạm; bên xử lý phải chứng minh; khoản 2 buộc có cơ chế giám sát. Điều 29 khoản 5: nhà cung cấp mạng xã hội, truyền thông trực tuyến không được nghe lén, ghi âm cuộc gọi khi chủ thể dữ liệu chưa đồng ý | Giọng và lời người gọi là dữ liệu cá nhân của người gọi. Trạm phân tích **mọi** cuộc gọi số lạ, kể cả cuộc gọi thật, nên khó chứng minh "cần thiết" | TB [21] (bản đăng lại) |
| Nghị định 356/2025/NĐ-CP, Điều 4 | Dữ liệu nhạy cảm gồm: c) đời sống riêng tư, bí mật cá nhân; đ) sinh trắc học; l) "Dữ liệu theo dõi hành vi, hoạt động sử dụng dịch vụ viễn thông…" | Nội dung cuộc gọi có thể rơi vào điểm c. Không dùng giọng để nhận ra ai nên không phải sinh trắc học (định nghĩa ở Điều 31 khoản 2 của Luật) | TB [22] |
| Ý kiến luật sư trên mạng | Chia hai: có bài nói chưa có quy định cấm tự ghi âm cuộc gọi của mình; có bài coi là vi phạm nếu ghi trái phép | Không dùng làm căn cứ | Thấp [23] |

- **Xử lý trên máy, không lưu, có khác gì?** Vẫn là "thu thập, phân tích", nên vẫn nằm trong Luật (Cao về chữ định nghĩa; Thấp về cách áp). Nó giảm thiệt hại và giúp lập luận "cần thiết" theo Điều 19, nhưng không thay được đồng ý.
- **Không thấy miễn trừ cho mục đích cá nhân, gia đình** trong bản Luật đã đọc; Điều 1 áp cho cả cá nhân (TB). Châu Âu có miễn trừ này; đây là lý do không nên lấy Phụ đề trực tiếp hay Scam Detection của Google làm căn cứ ở Việt Nam (Thấp).
- **Báo trước cho người gọi** ("cuộc gọi có trợ lý AI nghe cùng") không tự tạo ra đồng ý, vì im lặng không là đồng ý (Thấp).

**Kết luận: không nên đưa vào sản phẩm.** Nếu chủ dự án vẫn muốn trình diễn, điều kiện tối thiểu:
1. Thí nghiệm, không phải tính năng: người gọi và người nghe đều là thành viên đội, đồng ý bằng văn bản; dùng lời thoại đã duyệt, cơ quan hư cấu (luật 8).
2. Nhận dạng trên máy, tắt mạng; không lưu âm thanh, không lưu chữ; chỉ giữ mã cụm từ trong bộ nhớ đến hết cuộc. Không gửi gì cho LLM hay máy chủ.
3. Bật bằng tay mỗi lần; màn trạm luôn hiện "ĐANG NGHE QUA LOA NGOÀI · THÍ NGHIỆM".
4. Trước khi tới người dùng thật: ý kiến luật sư bằng văn bản, đánh giá tác động (DPIA), loại đồng ý mới (luật 7), sửa cam kết.

**Xung đột với cam kết đã nộp** (không quyết thay chủ dự án): thuyết minh `docs/proposal/src/build.js:381` "không ghi âm cuộc gọi"; văn bản đồng ý `docs/legal/consent/core_protection.vi.md:10` "không nghe, không ghi âm cuộc gọi" và `call_screening.vi.md:8` "không nghe cuộc gọi"; `docs/demo/VIDEO-3MIN.md:24`; giả thuyết H4 (`build.js:568`). Trạm nghe dù ở máy khác vẫn là "nghe cuộc gọi" theo nghĩa thường.

## 4. Phân tích số trước khi nghe

### Android (`CallScreeningService`)

| Tín hiệu | Lấy được | Mức, nguồn |
|---|---|---|
| Thông tin trong cuộc gọi | **Chỉ 5 trường**: chiều gọi, trạng thái xác thực số, giờ nối, giờ tạo, số. Mọi trường khác để trống | Cao [24] |
| Số trong danh bạ | Không tới app, trừ khi giữ `READ_CONTACTS` (dự án cấm) | Cao [24] |
| **Số ẩn** | Cuộc gọi có hiển thị `RESTRICTED`, `UNKNOWN`, `UNAVAILABLE`, `PAYPHONE` **không được chuyển** cho dịch vụ sàng lọc. App vẫn thấy có cuộc gọi qua chế độ âm thanh, nhưng không phân biệt được với số trong danh bạ | Cao [24]; phần sau: Thấp |
| Xác thực STIR | `getCallerNumberVerificationStatus()` trả `PASSED`, `FAILED`, `NOT_VERIFIED` theo ATIS-1000082 | Cao [25] |
| STIR ở Việt Nam | Không tìm thấy nguồn nào cho thấy nhà mạng Việt Nam triển khai. Báo trong nước nói số hiển thị vẫn đổi được khi đi qua hệ thống VoIP trung gian. Nhiều khả năng luôn là `NOT_VERIFIED`; `FAILED` nếu có thì chỉ nâng mức, `PASSED` không bao giờ hạ mức | TB [26]; phần dùng: Thấp |
| Gọi từ nước ngoài | Luật cấu trúc ở R12; phải thử số vào app có giữ dấu `+` không | R12 |
| Thời hạn | Phải trả lời trong 5 giây, trước khi đổ chuông | Cao [24] |

### iPhone

- **Không thấy số** (R10, Cao).
- **Call Directory:** hệ thống gọi phần mở rộng khi nạp danh sách, không phải mỗi cuộc gọi: "you can't make a request to a web service to find information about an incoming call". Số nạp theo thứ tự tăng dần; danh bạ được xét trước. Tài liệu không nêu giới hạn số dòng. ⇒ Cần danh sách **số thô** nằm trên máy (Cao [27]; giới hạn: TB).
- **Live Caller ID Lookup (iOS 18 trở lên):** khi có cuộc gọi, hệ thống hỏi máy chủ của ta bằng PIR, máy chủ không biết số nào được hỏi. Bắt buộc đi qua máy chủ chuyển tiếp của Apple, Apple phải xác nhận địa chỉ; cần máy chủ phát token Privacy Pass; hệ thống giữ kết quả trong bộ đệm. Mã mẫu `apple/pir-service-example`, Apple ghi "should not be run in production" (Cao [28][29]). Máy chủ phải giữ kho tra theo số, nên đụng nguyên tắc chỉ lưu HMAC (Thấp, suy luận; R10, R12 đã nêu).
- **Sàng lọc cuộc gọi iOS 26:** không có tiếng Việt (R10). **Trust Insights:** xem mục 2.

### Giá trị thật ở ngày đầu

- Chưa có kho số lừa đảo Việt Nam công khai (R12). Lúc chuông reo chỉ nói được: "Số lạ, chưa có trong danh bạ", "Gọi từ nước ngoài", và sau này "Đã có người báo số này" khi đủ ngưỡng.
- App Điện thoại của Google và nhà mạng đã gắn nhãn một phần cuộc gọi rác ở Việt Nam (R11). Gắn nhãn thêm thì trùng việc.
- **Giá trị chính là mở cửa sổ rủi ro và chuẩn bị cho bác**: một câu nhắc "Nếu họ nhắc tới tiền hay công an, bác chạm vào đây". Không được hứa "phát hiện số lừa đảo trước khi nghe".

## 5. Tín hiệu trong cuộc gọi không cần âm thanh

| Tín hiệu | Android | iPhone | Ghi chú |
|---|---|---|---|
| Đang gọi với số lạ | **Đã có** (chế độ âm thanh + dịch vụ sàng lọc) | Chỉ khi app đang chạy, không có số (R10) | |
| Thời lượng quá N phút | Có dữ liệu. Hiện `LONG_CALL_MS` = 5 phút **chỉ** để nâng mức khi mở app ngân hàng (`rules/…/RiskEngine.kt:77, 157`); không hiện gì cho bác | Không | Chưa có nguồn đo thời lượng cuộc gọi lừa đảo ở Việt Nam (R12). Cuộc gọi thật với số lạ cũng có thể dài (bệnh viện, người quen đổi số) |
| Mở app tài chính, app điều khiển từ xa | **Đã có** | Hỏi khi mở app (spec 061 T1) | |
| **Màn hình SafePause đang bị quay hoặc chia sẻ** | `WindowManager.addScreenRecordingCallback`, API 35, quyền `DETECT_SCREEN_RECORDING` mức thường. Chỉ biết khi **cửa sổ của ta** bị quay, không biết app khác | Không | Cao [30][31]. Dùng: khi màn dừng hoặc thẻ hiện mà đang bị chia sẻ, thêm câu "Bác đang cho người khác xem màn hình. Tắt chia sẻ trước." |
| Bật quyền cài app lạ, trợ năng trong cuộc gọi | Android 16 tự chặn khi đang gọi với số lạ (R11). App ta không thấy được nếu không có quyền bị cấm | Không | Không làm |

### Báo người thân khi "đang nghe số lạ quá N phút"

- **Kỹ thuật (Android):** dễ. Vòng quét mỗi giây đã có; thêm một loại sự kiện vào `docs/schemas/risk_event.v1.json` (danh sách đóng); máy chủ gửi qua đường báo động sẵn có.
- **Google Play** (Cao [32]): stalkerware là mã "collects personal or sensitive user data from a device and transmits the data to a third party" để theo dõi. Chỉ chấp nhận app "exclusively designed and marketed for monitoring another individual, for example parents to monitor their children" hoặc doanh nghiệp, và "cannot be used to track anyone else (a spouse, for example) even with their knowledge and permission". App theo dõi hợp lệ phải có thông báo thường trực "at all times when the app is running", biểu tượng riêng, nêu trong mô tả Play, cờ `IsMonitoringTool`. **Tự báo khi nghe máy lâu là gửi dữ liệu cho người khác để theo dõi người lớn.** Rủi ro bị từ chối cao (Thấp cho cách Play xếp loại; phải hỏi).
- **Nghị định 356, Điều 4 khoản 1 điểm l:** dữ liệu theo dõi việc dùng dịch vụ viễn thông là **dữ liệu nhạy cảm** (TB [22]).
- **Đồng ý:** Luật đòi đồng ý cho từng mục đích, im lặng không tính (Điều 9). Văn bản đồng ý hiện có chỉ nói "HỏiCon biết có cuộc gọi, lúc nào và bao lâu" (`call_screening.vi.md:8`); gửi cho người thân là **mục đích mới** ⇒ loại đồng ý mới (luật 7). "Mặc định bật cho người già" chỉ hợp lệ khi **chính bác** bấm chọn, kể cả lúc con cài hộ. Người thân không đồng ý thay được, trừ trường hợp giám hộ theo luật (Thấp).
- **iPhone:** không tự làm được. Chỉ có bác bấm "Nhờ người thân" (spec 061 T5).

**Mức can thiệp đề xuất** (cho màn cài đặt; mỗi mức trên mức 0 cần bác tự bật):

| Mức | Khi nào báo người thân | Trạng thái | Bản Play |
|---|---|---|---|
| 0 | Không báo; chỉ nhắc bác | Có thể làm | Được |
| 1 | Hỏi bác trước: "Gửi tin cho {con} không?" | Đề xuất mặc định | Được |
| 2 | Tự báo khi có chuỗi số lạ + mở app tài chính | **Đã có trong mã** (sau ghép đôi và đồng ý) | Phải hỏi Play (R11) |
| 3 | Tự báo khi nghe số lạ quá N phút | Mới | Chỉ thử nghiệm ngoài Play, hoặc khi Play trả lời bằng văn bản |

Lời nhắn mức 3, không có số, không có tên: "Đây là trợ lý AI SafePause. Bác đang nghe một số lạ đã {N} phút. Con gọi hỏi thăm bác nhé." N do đội chọn; **chưa có dữ liệu** để đặt.

## 6. Demo trung thực: "Tiến gọi Minh, xưng cán bộ an ninh mạng"

Chuẩn bị chung: số người gọi chưa lưu trong máy nghe; dùng lời thoại `dieu_tra_vien` đã duyệt, cơ quan hư cấu; khung diễn tập; nói trước với người xem "SafePause không nghe cuộc gọi".

**Máy Android 16 của đội**

| Bước | Người xem thấy | Thật hay không |
|---|---|---|
| Chuông reo, trong 5 giây | Thông báo "Số lạ…". Muốn diễn "số có trong danh sách cảnh báo" thì nạp **mã băm** số người gọi vào dữ liệu demo và nói rõ là dựng sẵn | Thật. Chữ hiện nay là "HỏiCon đang để ý giúp bác"; câu phân biệt nằm ở A2, chưa làm |
| Nghe máy, bật loa, người gọi đọc lời thoại | Rung 2 nhịp, thẻ có nút "Xưng công an, bảo giữ kín" | **Chưa có** (A2). Trước khi A2 xong: không hiện gì cho tới bước mở app ngân hàng |
| Bác chạm nút | Màn dừng mở ngay. "Từ khóa nghi vấn": **Xưng công an · Bảo giữ kín**, lấy từ nút bác chạm | Thật khi A2 xong. Không phải nhận dạng giọng |
| Mở "Ngân hàng Mẫu" | Màn dừng trong ≤ 3 giây | Thật, đã có; **chưa đo trên máy thật** (A1) |
| Báo người thân | Máy gửi sự kiện, máy chủ mở sự cố. Tin Zalo hiện là **giả lập** (R11). Trang `/incidents` có trong mã web từ bản HỏiCon, **chưa kiểm** nó hiện sự cố của bản SafePause. Đường chắc hơn: `/goi` bước 3 → link `/x` gửi qua Zalo, máy thứ hai trả lời | Đường link `/x`: thật, cần mạng |

**iPhone 11 Pro Max**

| Bước | Người xem thấy | Thật hay không |
|---|---|---|
| Chuông reo | Chỉ màn gọi của iPhone | Thật: SafePause không làm được gì ở bước này |
| Nghe máy, bật loa, chạm nút nổi | Cảnh báo có câu để nói, rồi `/goi` | Phải thử (I1 trong spec 061) |
| Chọn "Họ xưng là ai?" | Ô "Công an" ra ba việc cần làm | Thật sau W2 |
| Mở "app ngân hàng" (Ghi chú đóng vai) | Menu "có ai đang giục bác chuyển tiền không?" | Phải thử: menu có hiện đè lên app không |
| Nhờ người thân | Máy thứ hai nhận link, trả lời; máy gửi thấy trong ≤ 5 giây | Mục tiêu SC-6, cần mạng |

**Phần tùy chọn, cần chủ dự án duyệt:** đặt máy Android 16 hoặc laptop cạnh loa làm trạm nghe, nhãn "THÍ NGHIỆM", đủ điều kiện ở mục 3.3. Chỉ cách này mới cho từ khóa lấy từ giọng; phải nói rõ nó **không** nằm trong sản phẩm.

Câu nói với giám khảo: "SafePause không nghe cuộc gọi. Từ khóa trên màn hình là do bác chạm chọn. Android và iPhone đều không cho app nào nghe cuộc gọi, và chúng tôi cũng không muốn."

## 7. Làm ngay / Làm sau / Không làm

| Làm ngay (trước 07/01, nhỏ) | Làm sau | Không làm |
|---|---|---|
| Ghi đúng câu "từ khóa do bác chọn" vào kịch bản demo ở mục 6 | Câu "Tắt chia sẻ màn hình" bằng `addScreenRecordingCallback` (API 35) | Mở micro trên máy đang gọi, bằng bất kỳ cách nào |
| Trên máy Android 16 thật: kiểm vi-VN trên máy bằng `:voicelab` (chỉ để quyết định, không thu giọng người ngoài đội) | Mức can thiệp 0–3, loại đồng ý mới, văn bản đồng ý mới | Trợ năng; nhận vai trò app gọi mặc định để "nghe" |
| Ghi giá trị `getCallerNumberVerificationStatus` và dấu `+` trên vài cuộc gọi thật (chỉ ghi mã trạng thái, không ghi số) | Gửi câu hỏi bằng văn bản cho Google Play về báo người thân tự động | Nhận dạng giọng người gọi trên máy chủ hoặc dịch vụ đám mây |
| A2 như spec 061 (nút chạm là nguồn từ khóa) | Ý kiến luật sư về trạm nghe và về mức 3 | Trạm nghe chạy liên tục trong nhà |
| | Trust Insights khi có app iOS gốc (chỉ nâng mức) | "Mặc định báo người thân" khi bác chưa tự chọn |
| | Live Caller ID khi có pháp nhân, nguồn số và cách lưu được duyệt | Nói "phát hiện số lừa đảo trước khi nghe" |
| | Trạm nghe, chỉ khi luật sư và chủ dự án cùng đồng ý | Dùng trạng thái STIR `PASSED` để hạ mức |

## 8. Cần chủ dự án quyết

1. **Trạm nghe ở gian 22–25/12:** có trình diễn dạng thí nghiệm không. Đụng cam kết "không nghe cuộc gọi". Đề nghị: không; nếu có thì đủ điều kiện mục 3.3.
2. **Mức can thiệp mặc định:** đề nghị mức 1 cho mọi bản; mức 3 chỉ ở bản thử nghiệm ngoài Play.
3. **Ngưỡng N phút** cho mức 3: chưa có dữ liệu. Đội đặt tạm, ghi là giả định, chỉnh sau thí điểm.
4. **Hỏi luật sư:** có chi tiền cho một ý kiến bằng văn bản trước khi làm mức 3 hoặc trạm nghe không.
5. **Sửa câu cam kết** nếu chọn làm trạm nghe về sau: hiện có ít nhất 5 chỗ (mục 3.3).

## 9. Phải thử trên máy thật

1. Android 16 của đội: `checkRecognitionSupport` có vi-VN trên máy không; nếu có, đo WER trên câu do thành viên đội đọc, qua loa ngoài cách 30 cm.
2. 5 cuộc gọi từ ba nhà mạng và một cuộc từ nước ngoài: giá trị trạng thái STIR, số có giữ dấu `+` không.
3. Gọi bằng số ẩn: xác nhận dịch vụ sàng lọc không được gọi; cửa sổ rủi ro có mở không.
4. Phụ đề trực tiếp có chạy tiếng Việt trong cuộc gọi trên máy Android 16 của đội không (chỉ để biết; app ta không đọc được).
5. `addScreenRecordingCallback` báo đúng khi chia sẻ màn hình qua Zalo, Google Meet.
6. Nếu trạm nghe được duyệt: trễ từ câu nói tới thẻ; số lần bắt đúng 8 cụm từ trên 20 lượt đọc qua loa; số lần báo nhầm trên 10 cuộc nói chuyện thường của người trong đội.
7. iPhone: các mục của spec 061 mục 12 (nút nổi trên màn gọi, menu khi mở app).

### Nhật ký #23 ngày 21/12/2026

**Đã thử một phần trên Redmi chạy Android 16 qua USB.** Bản đo cài riêng, không thay vai trò sàng lọc cuộc gọi của bản đang dùng. Mở được trợ lý từ ô Cài đặt nhanh. Chưa thực hiện cuộc gọi thật.

| Hạng mục | Máy ảo API 36 | Redmi Android 16 |
|---|---|---|
| Nhận giọng tại chỗ | AVD này không có dịch vụ trên máy | Có dịch vụ nhưng `checkRecognitionSupport` không liệt kê `vi-VN` đã cài. Chưa xác nhận nhận dạng ngoại tuyến, không đo WER, không thu âm |
| Xác thực số | Cuộc gọi giả lập trả `verification=0`, `plus=false` | Chưa đo với nhà mạng. Cần ghi trạng thái và có/không dấu cộng theo mục 2, không ghi số |
| Số ẩn | Chưa có phép đo hợp lệ | Chưa có cuộc gọi thử để xác nhận callback và cửa sổ rủi ro |
| Quay/chia sẻ | Trạng thái ban đầu `screen_visible=false` | Đã xác nhận `false → true → false` trong phiên MediaProjection cục bộ 8 giây. Màn đo báo `true` lúc 17:27:06.473 và `false` lúc 17:27:13.683 (giờ Việt Nam). Chưa thử trực tiếp qua Meet hay Zalo |

Lần đầu ngắt USB ở bước chọn cửa sổ. Khi thử lại, Android mở màn chào mừng sau khi chọn
ứng dụng. Đưa màn đo lên trước trong cùng tác vụ để đọc callback. Phiên đo không có đầu ra
hình ảnh, không thu âm. Sau khi kết thúc đã kiểm tra không còn phiên chia sẻ và gỡ ba gói thử.

Dùng bản **debug** trên máy thử từ API 35, đã chọn SafePause làm ứng dụng sàng lọc cuộc gọi.
Chỉ đọc hai dòng trạng thái sau. Không chuyển toàn bộ log hay ảnh chụp sang báo cáo.

```sh
adb -s "$SERIAL" shell am start -n vn.hoicon.sentinel/.debug.CallLabActivity
adb -s "$SERIAL" logcat -T 1 -s HC_SPIKE:I | rg 'lab incoming|lab screen_visible'
```

Màn đo chỉ truy vấn khả năng của hệ thống và trạng thái hiển thị. Không xin micro, không gọi
`startListening`, không đọc nội dung màn hình. Quyền phát hiện quay màn hình chỉ có ở debug.
[Chi tiết các tình huống đã chạy](../../specs/062-dong-hanh-tu-dong/evidence.md).

## 10. Nguồn

1. https://developer.android.com/media/platform/sharing-audio-input
2. https://developer.android.com/reference/android/media/MediaRecorder.AudioSource
3. https://developer.android.com/reference/android/Manifest.permission#CAPTURE_AUDIO_OUTPUT
4. https://developer.android.com/media/platform/av-capture
5. https://support.google.com/googleplay/android-developer/answer/16558241
6. Google, 12/05/2026: https://blog.google/security/whats-new-in-android-security-privacy-2026/
7. https://developer.android.com/reference/android/telecom/InCallService
8. https://support.google.com/accessibility/android/answer/9350862
9. https://support.google.com/phoneapp/answer/15654065
10. Google, 25/02/2026: https://blog.google/security/strengthening-android-lead-in-scam-protection/
11. https://developer.apple.com/documentation/avfaudio/avaudiosession/setactive(_:options:)
12. https://developer.apple.com/forums/thread/789314 · https://www.macrumors.com/2025/06/09/apple-live-translation-messages-facetime-phone/ (qua tìm kiếm)
13. https://developer.apple.com/documentation/trustinsights
14. https://k2-fsa.github.io/sherpa/onnx/pretrained_models/offline-transducer/zipformer-transducer-models.html
15. https://github.com/VinAIResearch/PhoWhisper · https://arxiv.org/abs/2406.02555
16. https://voiceping-landingpage-prod.pages.dev/en/blog/research-offline-speech-transcription-benchmark/ (qua tìm kiếm)
17. https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/processLocally · https://groups.google.com/a/chromium.org/g/blink-dev/c/VNOok2dbmHM · https://support.google.com/chrome/answer/10538231 (hai nguồn sau qua tìm kiếm)
18. https://hethongphapluat.com/bo-luat-dan-su-2015/dieu-38
19. Hồ Nguyễn Quân, 01/03/2023: https://lsvn.vn/mot-so-van-de-ve-toi-xam-pham-bi-mat-hoac-an-toan-thu-tin-dien-thoai-dien-tin-hoac-hinh-thuc-trao-doi-thong-tin-rieng-tu-khac-cua-nguoi-khac-theo-quy-dinh-cua-bo-luat-hinh-su-1677594791-a128129.html
20. https://luatminhkhue.vn/van-ban/luat-an-ninh-mang-nam-2025.aspx · https://thuvienphapluat.vn/van-ban/cong-nghe-thong-tin/Luat-An-ninh-mang-2025-so-116-2025-QH15-666020.aspx
21. https://luatminhkhue.vn/van-ban/luat-bao-ve-du-lieu-ca-nhan-2025.aspx
22. https://ketoananpha.vn/nghi-dinh-356-2025-nd-cp · bản gốc chưa mở: https://vbpl.moj.gov.vn/TW/Lists/vbpq/Attachments/187276/ND.356.2025.doc
23. https://luatminhkhue.vn/truong-hop-nao-ghi-am-cuoc-goi-se-bi-xu-phat-hanh-chinh.aspx · https://tapchitoaan.vn/gia-tri-phap-ly-cua-chung-cu-ghi-am-trong-to-tung-dan-su-goc-nhin-tu-mot-vu-an (qua tìm kiếm)
24. https://developer.android.com/reference/android/telecom/CallScreeningService (mục `onScreenCall`)
25. https://developer.android.com/reference/android/telecom/Call.Details#getCallerNumberVerificationStatus()
26. https://news.laodong.vn/cong-nghe/ly-do-du-102-trieu-sim-da-duoc-xac-thuc-cuoc-goi-lua-dao-van-con-1753828.ldo (qua tìm kiếm). Không tìm thấy nguồn nào về STIR/SHAKEN tại Việt Nam
27. https://developer.apple.com/documentation/callkit/identifying-and-blocking-calls
28. https://developer.apple.com/documentation/identitylookup/getting-up-to-date-calling-and-blocking-information-for-your-app · iOS 18: https://developer.apple.com/documentation/identitylookup/livecalleridlookupprotocol
29. https://github.com/apple/pir-service-example
30. https://developer.android.com/reference/android/view/WindowManager#addScreenRecordingCallback(java.util.concurrent.Executor,%20java.util.function.Consumer%3Cjava.lang.Integer%3E)
31. https://developer.android.com/reference/android/Manifest.permission#DETECT_SCREEN_RECORDING
32. https://support.google.com/googleplay/android-developer/answer/9888380

Nội bộ: `docs/spikes/P1-S5-giong-noi.md` (mục 3), `specs/004-voice-vi/evidence.md`, `apps/android/rules/src/main/kotlin/vn/hoicon/rules/RiskEngine.kt`, `docs/legal/consent/core_protection.vi.md`, `docs/legal/consent/call_screening.vi.md`, `docs/proposal/src/build.js`, R10–R13, spec 061.
