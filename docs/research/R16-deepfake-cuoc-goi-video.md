# R16. Deepfake trong cuộc gọi video: làm được gì, không nên hứa gì

> Ngày tra: 21/12/2026. Tra 40 nguồn, mở trực tiếp khoảng 20. Đọc toàn văn: VCF [2]. Đọc phần lớn bản HTML: Deepfake-Eval-2024 [1], GOTCHA [5], PITCH [6], ASVspoof 5 [14], SEA-Spoof [15]. Các nguồn còn lại **chỉ đọc tóm tắt, trang công bố, hoặc kết quả tìm kiếm**. Không con số nào dưới đây là của SafePause.
> Mức tin: **Cao** = tài liệu chính thức, hoặc bảng số trong bài đã đọc · **TB** = tóm tắt bài báo khoa học, báo chí, số do hãng tự công bố · **Thấp** = suy luận, hoặc phải thử trên máy.
> Không nhắc lại R7, R11, R12. Đọc cùng `specs/061-tro-ly-cuoc-goi/spec.md`.

## 0. Kết luận

1. **Chưa có bộ phát hiện nào đủ tin để nói với bác "đây là người thật" hay "đây là AI".** Thử trên deepfake lan truyền thật năm 2024, mô hình mã nguồn mở tốt nhất cho video chỉ đạt AUC 0,63; hàng thương mại tốt nhất đạt 0,79 [1]. Với video 270p nén mạnh, giống cuộc gọi lúc mạng yếu, bộ tốt nhất trong 14 bộ chỉ đạt 0,56, gần mức tung đồng xu [2]. *(Cao)*
2. **App bên ngoài gần như không có dữ liệu để soi.** Trên Android, muốn thấy hình Zalo phải xin chia sẻ màn hình **mỗi cuộc gọi**, có chip báo trên thanh trạng thái [27]. **Tiếng cuộc gọi không thu được**: Android chỉ cho thu âm thanh loại phát nhạc, trò chơi và loại không rõ [28]. Trên iPhone chỉ có phát sóng màn hình do người dùng tự bật, và không thu tiếng cuộc gọi [32]. *(Cao với Android, TB với iPhone)*
3. **Người cũng không soi được bằng mắt.** Gộp 56 nghiên cứu, người đoán đúng 55,5%, chưa khác mức đoán mò một cách có ý nghĩa thống kê [18]. Với giọng giả, người đoán đúng 73%; cho xem ví dụ trước chỉ giúp chút ít [17]. *(TB)*
4. **Cách có cơ sở nhất không cần biết video thật hay giả:** không chuyển tiền trong lúc gọi, hỏi chuyện riêng hoặc mật khẩu gia đình, rồi cúp máy và gọi lại số đã lưu bằng cuộc gọi thường. Công an TP Hà Nội (11/2026) [36] và FBI (12/2024) [34] khuyên đúng như vậy. *(Cao về khuyến nghị. Chưa thấy nghiên cứu nào đo cách này cứu được bao nhiêu người: Thấp)*
5. **Thử thách trước camera có bằng chứng, nhưng chỉ dùng được một chiều.** Trong phòng thí nghiệm, đưa tay che mặt làm hỏng 91,4% video giả, còn quay đầu chỉ làm hỏng 26,5% [5]. Hình vỡ thì thêm lý do để cúp máy. Hình không vỡ thì **không chứng minh được gì**. *(TB: dữ liệu 2022–2023, 47 người, người thật hợp tác)*
6. **Làm ngay:** thêm kịch bản "người thân gọi video xin tiền" vào `/goi`, câu nhắc mật khẩu gia đình (I2), bài diễn tập. **Làm sau 10/01:** nguyên mẫu chấm video ghi sẵn, chỉ trên tập công khai, gắn nhãn thử nghiệm. **Không làm:** tự soi cuộc gọi Zalo, Messenger.
7. **Yêu cầu "xác định được đâu là người, đâu là AI" ngược với hồ sơ đã nộp.** Hồ sơ ghi rõ "chủ động không hứa phát hiện deepfake" (mục 6). Nếu muốn đổi thì phải sửa hồ sơ và có số đo trước.

## 1. Kẻ gian làm gì ở Việt Nam

- **Chiếm tài khoản Zalo** rồi gọi video ngắn cho danh bạ. Cuộc gọi mẫu dài khoảng 24 giây: đủ thấy mặt quen, chưa đủ lộ lỗi. Sau đó nhắn xin chuyển khoản gấp [36]. *(TB, báo dẫn Công an TP Hà Nội và Đà Nẵng)*
- **Hình mờ, cuộc gọi ngắn, viện cớ mạng chập chờn để cúp** [35]. Đây là dấu hiệu của thủ đoạn, không phải của công nghệ. Kẻ gian dùng máy tốt hơn thì các dấu hiệu này biến mất.
- **Bảo nạn nhân nhìn trái, nhìn phải, ngước lên** để quay lại làm định danh điện tử (eKYC) mở tài khoản [35][36]. Vì vậy câu chữ của SafePause phải dặn: bác **không** làm động tác theo lời người lạ.
- **Cuộc gọi im lặng để thu giọng** (ACB, 06/2026, xem `Bao_cao_y_tuong_khoi_nghiep_Agentic_AI_2027.md` dòng 96).
- **Công cụ đổi mặt thời gian thực có sẵn, miễn phí.** VCF dùng Deep-Live-Cam và SimSwap để tạo dữ liệu [2]. Ở Hồng Kông năm 2024, một nhân viên Arup chuyển HK$200 triệu sau cuộc họp video có giám đốc tài chính giả [37]. *(TB)*

Hệ quả: tài khoản Zalo bị chiếm vẫn hiện đúng tên, đúng ảnh người thân. **Gọi lại qua Zalo không phải là xác minh.** Phải gọi số điện thoại đã lưu, hoặc nhờ một người nhà khác.

## 2. Các công trình

| # | Công trình | Cách làm | Số chính | Hạn chế | Tin |
|---|---|---|---|---|---|
| 1 | Deepfake-Eval-2024 (Chandra và cs., 2025) [1] | 45 giờ video, 56,5 giờ tiếng, 1.975 ảnh do người dùng gửi kiểm năm 2024; 52 ngôn ngữ | Mã mở tốt nhất: video AUC 0,63 (trên tập gốc 0,96), tiếng 0,58 (gốc 1,00). Thương mại tốt nhất: video 0,79, tiếng 0,93, ảnh 0,90. Tinh chỉnh trên chính tập này: video 0,82 | Tên hãng bị ẩn. 78,7% tiếng Anh, không nhắc tiếng Việt. Không có cuộc gọi trực tiếp | Cao |
| 2 | VCF (Krasilnikov và cs., ISPRS 2025) [2] | 1.920 video thật, 7.680 video giả giống hội nghị; 1080p xuống 270p; nén H.264 | 14 bộ phát hiện học trên FF++. Tốt nhất 0,667 trên cả tập; 0,804 ở 1080p không nén, **0,560 ở 270p nén mạnh**. Hầu hết dưới 0,7 | Chỉ 160 bản ghi gốc, hai công cụ đổi mặt | Cao |
| 3 | FaceForensics++ (Rössler và cs., ICCV 2019) [3] | Bộ dữ liệu chuẩn | XceptionNet: 99,26% gốc, 95,73% nén nhẹ, 81,00% nén mạnh | Học và thử trên cùng loại giả | TB |
| 4 | Adversarial Deepfakes (Hussain và cs., WACV 2021) [4] | Thêm nhiễu đối kháng vào từng khung | Né được bộ phát hiện: trên 99% khi biết mô hình, 78–86% khi chỉ được hỏi kết quả | Số lấy từ thông cáo của trường | TB |
| 5 | GOTCHA (Mittal, Hegde, Memon, EuroS&P 2024) [5] | Bắt người gọi làm 8 thử thách: che tay, ấn biến dạng mặt, lè lưỡi, đeo kính, khẩu trang, đổi nét mặt, chiếu sáng, quay đầu | Người chấm AUC 88,6%, máy chấm 80,1%. Mức làm hỏng video giả: che tay 91,4%, ấn mặt 82,7%, quay đầu 26,5%, không thử thách 13,0%. Mỗi thử thách 10–15 giây | 47 người, người hợp tác, công cụ 2022. Kẻ gian biết trước có thể chuẩn bị. Đổi mặt thời gian thực cần GPU rời: 1,2 khung/giây trên CPU, 23,5 trên RTX 3070 | Cao |
| 6 | PITCH (Mittal và cs., AsiaCCS 2025) [6] | Thử thách cho cuộc gọi thoại: che miệng, thì thầm, nói giọng cao, nói tiếng nước ngoài | Máy chấm: AUC từ 56,0% lên 88,7% nhờ thử thách. Người cộng máy: đúng 84,5% | Chỉ tiếng Anh, chủ yếu FreeVC, không thử công cụ thương mại | Cao |
| 7 | D-CAPTCHA (Yasur và cs., 2023) [7] | Thử thách cho giọng giả thời gian thực | Bộ phát hiện đúng 91–100% khi có thử thách, 71% khi không. Phần lớn 41 người thử không phân biệt được giọng giả | Bản in trước, chưa bình duyệt | TB |
| 8 | Chiếu sáng chủ động (Gerstner, Farid, CVPRW 2022) [8] | Màn hình người gọi đổi màu; mặt thật đổi theo ngay, mặt giả trễ | Theo bài điểm báo: trễ 1–4 khung | Phải điều khiển được màn hình bên kia: Zalo không cho | TB |
| 9 | Phản chiếu giác mạc (Guo, Wang, Lyu, 2022) [9] | Hiện mẫu hình trên màn hình bên kia, soi trong giác mạc | Chưa đọc số | Như trên, cần ảnh nét | Thấp |
| 10 | FakeCatcher (Ciftci, Demir, Yin, 2020) [10] | Tín hiệu mạch máu dưới da (rPPG) | 96% trên FaceForensics, 91,07% trên tập Deep Fakes | Dữ liệu cũ | TB |
| 11 | "High-quality deepfakes have a heart!" (Seibold và cs., 2025) [11] | Đo nhịp tim trong video giả, có điện tim đối chiếu | Video giả **vẫn có nhịp tim hợp lý**, lấy từ video người điều khiển | Một nghiên cứu, cỡ nhỏ | TB |
| 12 | LipFD (Liu và cs., NeurIPS 2024) [12] | So khẩu hình với tiếng | 95,3% trên tập tác giả; 90,18% khi thử qua cuộc gọi WeChat | Chỉ loại ghép khẩu hình; tác giả tự đo | TB |
| 13 | Müller và cs. (Interspeech 2022) [13] | 37,9 giờ tiếng ngoài đời của người nổi tiếng | Mô hình học trên ASVspoof 2019: tỷ lệ lỗi tăng tới 10 lần | Một ngôn ngữ, chỉ YouTube | TB |
| 14 | ASVspoof 5 (2026) [14] | 53 đội | Hệ tốt nhất: lỗi 3,3–4,3% trên tập đề; 10,4–26,6% trên tập ASVspoof cũ; 6,85–14,71% trên tập ngoài đời. Nén bằng mạng nơ-ron và codec 8 kHz khó nhất | Tiếng Anh | Cao |
| 15 | SEA-Spoof (Wu và cs., 2025) [15] | 711 giờ, 6 tiếng Đông Nam Á có tiếng Việt | MoLEx: lỗi 1,25% trên ASVspoof 5, **43,8%** trên SEA-Spoof; giọng tiếng Việt do hàng thương mại tạo: 48,5%. Tinh chỉnh xong còn 0,01% | 0,01% là thử trên cùng nguồn đã học. Sau tinh chỉnh, lỗi trên ASVspoof 5 tăng lên 5,6% | Cao |
| 16 | VSASV (Interspeech 2024) [16] | Giọng giả tiếng Việt: 174.000 câu giả, 164.000 câu thật, 1.382 người nói | AASIST tinh chỉnh: lỗi 5,28% trên tập thử của chính nó | Cùng phân bố | TB |
| 17 | Mai và cs. (PLOS ONE 2023) [17] | 529 người nghe, tiếng Anh và tiếng Quan Thoại | Đúng 73%, hai ngôn ngữ như nhau; cho xem ví dụ chỉ giúp chút | Công cụ tạo giọng cũ | TB |
| 18 | Diel và cs. (2024) [18] | Gộp 56 bài, 86.155 người | 55,54% (KTC 95%: 48,87–62,10). Có huấn luyện hoặc AI hỗ trợ: 65,14% | Gộp nhiều loại kích thích | TB |
| 19 | Hashmi và cs. (2024) [19] | 110 người xem 40 video có tiếng | Cả 5 mô hình đều hơn người; người tự tin quá mức | Bản in trước | TB |
| 20 | iProov (02/2025) [20] | 2.000 người ở Anh và Mỹ | 0,1% đoán đúng hết; 39% người từ 65 tuổi chưa nghe tới deepfake | Khảo sát của hãng bán sinh trắc học | TB |

**Đọc bảng thế nào:**
- Con số trên 90% gần như luôn là **thử trên cùng loại dữ liệu đã học**. Gặp loại giả mới, ngôn ngữ mới hay video nén, con số tụt mạnh [1][2][13][14][15].
- Các tín hiệu "sinh học" không giữ được lâu. Mạch máu từng là dấu hiệu, nay video giả có cả nhịp tim [11].
- Cách bền nhất là **bắt kẻ gian làm việc khó**: che mặt, ấn mặt, nói kiểu lạ [5][6][7]. Ở cả ba bài, bên nhận cuộc gọi phải chủ động ra thử thách. Phần "ra thử thách" thì SafePause nhắc được mà không cần soi video.
- Dữ liệu tiếng Việt cho giọng đã có [15][16], VietPrism mới đăng (chưa đọc [40]). Chưa thấy bộ video deepfake tiếng Việt nào.

## 3. Sản phẩm thương mại: số hãng nói và số đo độc lập

| Sản phẩm | Làm gì | Hãng nói | Đo độc lập | Tin |
|---|---|---|---|---|
| Honor AI Deepfake Detection [21] | Trong cuộc gọi video, bấm "Bắt đầu phát hiện", nhận xác suất người kia đang đổi mặt. Ra mắt máy Magic7 Pro, 04/2025 | Chạy trên máy; báo chí dẫn lời hãng là vài giây. **Không công bố độ chính xác** | Không tìm thấy | TB |
| McAfee Deepfake Detector [22] | Nghe tiếng video đang phát trên PC có NPU | 96%, học từ khoảng 200.000 mẫu; chỉ tiếng Anh | Không tìm thấy | TB |
| Intel FakeCatcher [23] | Mạch máu dưới da | 96% | BBC thử khoảng 12 clip: bắt gần hết video giả, nhưng **nhiều lần gọi video thật là giả**; ảnh mờ khó đo | TB |
| Pindrop Pulse [24] | Giọng giả trong tổng đài, Zoom, Teams, Webex | 99% với giọng, báo nhầm dưới 1% (dữ liệu khách hàng của hãng) | NPR (04/2024, 84 clip): Pindrop sai 3; AI or Not sai khoảng một nửa; AI Voice Detector sai 20. NPR tự nhận đây là phép thử nhỏ | TB |
| Reality Defender [25] | API cho doanh nghiệp | 99,8–99,9% trên clip hãng tự tạo | Không thấy số độc lập cho video trực tiếp | Thấp |
| Zoom Deepfake Risk Detection [26] | So luồng hình ở máy người gửi với luồng ở máy chủ, chấm trên đám mây; gói trả phí, 12/2026 | Không công bố số; trang của Zoom ghi "nothing is perfect" | Chưa có | Cao (về cách làm) |
| Ngân hàng, nhà mạng Việt Nam | — | Không tìm thấy sản phẩm phát hiện deepfake trong cuộc gọi video cho người dùng cá nhân | — | Thấp (không tìm thấy ≠ không có) |

Hai điều rút ra:
- **Bên làm được đều là chủ nền tảng:** hãng điện thoại có quyền hệ thống (Honor), hoặc app gọi có luồng gốc (Zoom). SafePause không ở vị trí đó.
- **Ngay cả họ cũng không công bố độ chính xác** khi bán cho người dùng cá nhân. Deepfake-Eval-2024 hợp tác với 7 đơn vị (Hive, Reality Defender, Pindrop, AI or Not, Hiya, Fraunhofer, Sensity) và thử hàng thương mại nhưng giấu tên; bộ tốt nhất đạt AUC video 0,79 [1].

## 4. App bên thứ ba thấy được gì trong cuộc gọi Zalo, Messenger

| Muốn lấy | Android | iPhone | Tin |
|---|---|---|---|
| **Hình người gọi** | Chỉ qua chia sẻ màn hình. Hỏi đồng ý mỗi phiên; từ Android 14 mỗi lần đồng ý chỉ dùng được một lần. Từ Android 15 QPR1 có chip lớn trên thanh trạng thái, khóa máy là dừng. Phải khai báo loại dịch vụ `mediaProjection` trên Play Console, kèm mô tả và video [27][30] | Chỉ qua phát sóng ReplayKit, người dùng tự bật trong Trung tâm điều khiển. Phần mở rộng bị giới hạn 50 MB bộ nhớ [32] | Cao (Android), TB (iPhone, theo diễn đàn) |
| Cửa sổ được bảo vệ | Cửa sổ đặt `FLAG_SECURE` hiện đen khi chia sẻ màn hình [29]. **Zalo có đặt cho màn gọi video không: chưa biết** | — | Cao; riêng Zalo: Thấp |
| **Tiếng cuộc gọi** | Không. Chỉ thu được âm thanh loại `USAGE_MEDIA`, `USAGE_GAME`, `USAGE_UNKNOWN` [28]. App gọi qua mạng theo quy ước dùng `USAGE_VOICE_COMMUNICATION` (Zalo cụ thể phải thử). Dùng micro thì phạm luật 3 của dự án | Ghi màn hình không thu tiếng cuộc gọi FaceTime và cuộc gọi thường [32] | Cao (Android), TB (iPhone) |
| Chạy mô hình trên máy tầm trung | Honor làm được trên máy của chính họ [21]. DeFakeQ (2026) nói đã chạy trên điện thoại nhưng phần tóm tắt không có số [33]. **Không có số đo độ trễ, pin trên máy tầm trung mà nhóm tin được** | Như trên | Thấp |

Điều quan trọng hơn kỹ thuật:
- **Dạy ngược phản xạ an toàn.** Kẻ gian hay dụ nạn nhân chia sẻ màn hình. Android 16 đã thí điểm cảnh báo khi người dùng mở app ngân hàng trong lúc chia sẻ màn hình với số lạ [31]. Nếu SafePause bảo bác "bấm Bắt đầu chia sẻ" giữa cuộc gọi, bác sẽ quen bấm nút mà kẻ gian cũng muốn bác bấm. *(TB)*
- **Máy chạy nhanh chưa giải quyết được gì.** Dù chạy kịp, độ chính xác trên video 270p nén vẫn khoảng 0,56–0,67 [2]. *(Cao)*
- **Pháp lý.** Mặt và giọng người gọi là dữ liệu cá nhân của một người chưa đồng ý. Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 có hiệu lực từ 01/01/2026 [38]. Xử lý để nhận dạng có thể bị xếp vào dữ liệu sinh trắc học nhạy cảm. `docs/PRIVACY-DPIA.md` mục 3 đã ghi cần luật sư xác nhận phân loại. *(Thấp)*
- Luật Trí tuệ nhân tạo 134/2025/QH15 đòi gắn nhãn nội dung giả do AI tạo (`notes/09_agentic_ai_tech_feasibility.md` dòng 393). Điều này liên quan tới demo ở mục 5.2.

## 5. SafePause nên làm gì

### 5.1. Làm ngay (dữ liệu và câu chữ, không cần AI, không cần mạng)

1. **Thêm kịch bản `nguoi_than_goi_video` vào `data/safepause/call_playbook.vn.json`**, thành ô thứ 9 trong "Họ xưng là ai?" của `/goi`. Dùng lại các mã luật có sẵn (`asks_transfer`, `urgency`, `secrecy`, `relative_new_number`), không thêm luật mới. Ước chừng vài giờ cộng test. SC-7 vẫn giữ: không bao giờ hiện "an toàn".
2. **I2 "mật khẩu gia đình"** (`docs/MASTER-PLAN.md` dòng 193): câu nhắc ở màn dừng và ở `/goi`. **App không lưu mật khẩu.** Mật khẩu ghi trên thẻ giấy, gia đình tự thống nhất.
3. **Bài diễn tập "người thân gọi video"** cho tác tử Huấn luyện: mã `deepfake_relative_*` đã có trong eval. Có cờ `is_drill`, có tóm tắt sau diễn tập theo 3 bước ở dưới.
4. **Lối vào khi đang gọi Zalo:** ô Cài đặt nhanh "Đang bị giục" (T3 của spec 061, **chưa có trong mã**) và nút nổi trên iPhone (T2) phải dẫn tới được kịch bản này. Không thêm quyền mới.

**Câu chữ đề xuất** (≤ 2 nút chính, chưa qua `ux-elder-reviewer`):

> **Trợ lý AI SafePause.** Người thân gọi video hỏi tiền?
> Mặt và giọng bây giờ làm giả được. Nhìn kỹ cũng khó nhận ra.
> 1. **Chưa chuyển tiền** khi còn đang gọi.
> 2. **Hỏi mật khẩu gia đình**, hoặc một chuyện chỉ hai người biết. Trả lời sai hay lảng đi: cúp máy.
> 3. **Cúp máy. Gọi lại số đã lưu** của người đó bằng cuộc gọi thường, không gọi qua Zalo.
>
> [ **Mở bàn phím gọi lại** ]  [ **Nhờ người nhà gọi giúp** ]

Nút thứ hai dùng lại T5 của spec 061. Bàn phím mở trống, không đọc danh bạ (luật 3).

Dòng nhắc thêm, luôn hiện:

> Người lạ bảo bác nhìn trái, nhìn phải, ngước lên? **Đừng làm.** Họ có thể quay lại mặt bác để mở tài khoản.

Màn phụ, chỉ khi chủ dự án duyệt (mục 6, câu 2):

> Nếu vẫn đang gọi: nhờ người đó **đưa bàn tay chậm qua mặt**, rồi **ấn ngón tay vào má**.
> Hình méo, nhòe, mặt chớp đổi: gần như chắc là giả. Cúp máy.
> Hình vẫn bình thường: **chưa chắc là thật**. Vẫn gọi lại số đã lưu.

Lý do chọn hai động tác này: đây là hai thử thách làm hỏng video giả nhiều nhất trong GOTCHA (91,4% và 82,7%). Quay đầu chỉ được 26,5% [5]. Câu cuối bắt buộc phải có, vì công cụ đời mới có thể qua được.

**Câu trả lời khi giám khảo hỏi "Các bạn có phát hiện deepfake không?"**

> Không. SafePause không tự phân biệt mặt thật hay mặt giả trong cuộc gọi Zalo, và nhóm chủ động không hứa điều đó. Thử trên deepfake lan truyền thật năm 2024, bộ phát hiện mã nguồn mở tốt nhất chỉ đạt AUC 0,63 với video, hàng thương mại tốt nhất 0,79. Với video 270p nén mạnh như cuộc gọi mạng yếu, bộ tốt nhất chỉ đạt 0,56, gần như đoán mò. App bên ngoài cũng không nghe được tiếng cuộc gọi Zalo. Vì vậy SafePause nhắc một quy trình không cần biết video thật hay giả: chưa chuyển tiền khi đang gọi, hỏi mật khẩu gia đình, cúp máy và gọi lại số đã lưu. Công an Hà Nội và FBI khuyên đúng như vậy.

Nếu hỏi tiếp:
- *"Honor làm được, sao các bạn không?"* → "Honor là hãng điện thoại, có quyền hệ thống, và cũng chưa công bố độ chính xác. App như nhóm em phải xin chia sẻ màn hình mỗi cuộc gọi. Đó lại đúng là thao tác kẻ gian hay dụ người già làm."
- *"Vậy bắt quay mặt có tác dụng không?"* → "Có bằng chứng trong phòng thí nghiệm. Đưa tay che mặt làm hỏng 91% video giả của công cụ năm 2022. Nhóm chỉ dùng nó để thêm lý do cúp máy, không bao giờ dùng để kết luận là thật."

### 5.2. Làm sau (nguyên mẫu nghiên cứu, sau mốc 10/01/2027)

| Mã | Việc | Điều kiện | Tiêu chí dừng |
|---|---|---|---|
| D1 | Chấm video ghi sẵn **trên laptop**, chỉ dùng tập công khai: VCF (công khai trên GitHub [2], giấy phép phải kiểm), Deepfake-Eval-2024 (CC BY-SA 4.0, phải xin quyền bằng email tổ chức đến 05/2027 [39]), cùng video thành viên đội tự quay có đồng ý (`is_demo`). Báo AUC theo từng độ phân giải 270p, 360p, 540p, kèm khoảng tin cậy | Không nhận video của người dùng thật. Mọi chỗ hiện kết quả ghi "thử nghiệm" | AUC dưới 0,8 ở 270p–360p thì **không đưa vào sản phẩm** (ngưỡng đội tự đặt) |
| D2 | Thử phát hiện giọng giả tiếng Việt trên VSASV, SEA-Spoof | Báo riêng thử trên cùng nguồn và thử chéo nguồn, không gộp | Chỉ có số trên cùng nguồn thì không trích dẫn ra ngoài |
| D3 | Demo ở gian: thành viên đội tự đổi mặt mình bằng Deep-Live-Cam, khách thử "đưa tay qua mặt" | Cần GPU rời (GOTCHA: CPU 1,2 khung/giây [5]). Gắn nhãn AI theo Luật Trí tuệ nhân tạo. Chỉ dùng mặt của người đã đồng ý. Ban tổ chức duyệt trước | Không có GPU hoặc không được duyệt thì bỏ, dùng video quay sẵn |
| D4 | 5 người từ 60 tuổi, có đồng ý, đóng vai báo trước, đi hết màn 5.1 | Làm chung buổi đo SC-8 | Dưới 4/5 người làm đúng bước 3 thì viết lại câu chữ |

### 5.3. Không làm

- **Tự soi cuộc gọi Zalo, Messenger** bằng chia sẻ màn hình hay micro. Lý do: mục 0, câu 1 và 2; mục 4; luật 3 của dự án.
- **Huy hiệu "người thật", "an toàn", hay điểm phần trăm thật/giả** cho người dùng. Báo nhầm người thân thật là kẻ gian làm mất niềm tin. Báo "thật" khi là giả thì còn tệ hơn không báo.
- **Coi mạch máu, chớp mắt, hay "soi kỹ mặt" là bằng chứng** [11][18].
- **Lưu mặt, giọng của người gọi hay của người thân** để so khớp. Đây là dữ liệu sinh trắc học; nếu rò rỉ thì chính kẻ gian dùng được.
- **Gửi video cuộc gọi lên LLM hay API đám mây** để hỏi thật hay giả.
- **Nói "phát hiện deepfake"** ở bất cứ đâu (`KICH-BAN-GIAN.md` mục 8).

## 6. Cần chủ dự án quyết

1. **Giữ lập trường "không hứa phát hiện deepfake"?** Hồ sơ đã nộp ghi như vậy: `docs/competition/truong/BRIEF-V2.md` dòng 34, `FACTS.md` dòng 164, `KICH-BAN-GIAN.md` dòng 156 và mục 8. Đề xuất: giữ, và gọi tính năng là **"Xác minh cuộc gọi video"**. Muốn đổi thì phải có số đo D1 trước, rồi chạy `pitch-sync`.
2. **Có đưa màn phụ "đưa tay qua mặt" vào app không**, hay chỉ giữ 3 bước. Thêm một màn thì thêm một chỗ để bác rối. Bằng chứng ở mức TB.
3. **Có làm D1–D3 không, ai làm, khi nào.** Ai xin quyền Deepfake-Eval-2024 (cần email trường và đường dẫn tới việc đang làm).
4. **Demo D3 ở gian** có làm không, nếu có thì xin ban tổ chức duyệt từ bây giờ.
5. **Duyệt nguyên văn câu trả lời giám khảo** ở mục 5.1, rồi chép vào `KICH-BAN-GIAN.md`.

## 7. Phải thử trên máy thật (chưa ai đo)

1. Cuộc gọi video Zalo trên Android: ô "Đang bị giục" có mở được `/goi` không. Màn gọi có thu nhỏ thành cửa sổ nổi khi mở trình duyệt không.
2. Như trên, với nút nổi trên iPhone.
3. Chụp màn hình lúc đang gọi video Zalo có bị đen không (chỉ để trả lời mục 4, không để làm tính năng).
4. Zalo đặt chế độ âm thanh gì khi gọi (spec 061, việc phải thử số 9).
5. Thời gian một người từ 60 tuổi đi hết 3 bước ở mục 5.1.

## Nguồn

[1] Chandra và cs., Deepfake-Eval-2024, arXiv 2503.02857 (bản 4, 05/2025): https://arxiv.org/abs/2503.02857 ·
[2] Krasilnikov, Nikitin, Konushin, VCF, ISPRS Archives XLVIII-2/W9-2025: https://doi.org/10.5194/isprs-archives-XLVIII-2-W9-2025-169-2025 ; dữ liệu: https://github.com/mirmashel/vcf_dataset ·
[3] Rössler và cs., FaceForensics++, ICCV 2019: https://arxiv.org/abs/1901.08971 ·
[4] Hussain và cs., Adversarial Deepfakes, WACV 2021: https://openaccess.thecvf.com/content/WACV2021/html/Hussain_Adversarial_Deepfakes_Evaluating_Vulnerability_of_Deepfake_Detectors_to_Adversarial_Examples_WACV_2021_paper.html ; thông cáo: https://today.ucsd.edu/story/defeating_deepfake_detectors ·
[5] Mittal, Hegde, Memon, GOTCHA, IEEE EuroS&P 2024: https://arxiv.org/abs/2210.06186 ·
[6] Mittal và cs., PITCH, ACM AsiaCCS 2025: https://arxiv.org/abs/2402.18085 ·
[7] Yasur và cs., D-CAPTCHA, 2023: https://arxiv.org/abs/2301.03064 ·
[8] Gerstner, Farid, CVPR Workshops 2022: https://openaccess.thecvf.com/content/CVPR2022W/WMF/html/Gerstner_Detecting_Real-Time_Deep-Fake_Videos_Using_Active_Illumination_CVPRW_2022_paper.html ; bài điểm: https://www.unite.ai/detecting-deepfake-video-calls-through-monitor-illumination/ ·
[9] Guo, Wang, Lyu, 2022: https://arxiv.org/abs/2210.14153 ·
[10] Ciftci, Demir, Yin, FakeCatcher: https://arxiv.org/abs/1901.02212 ·
[11] Seibold và cs., Frontiers in Imaging 2025: https://www.frontiersin.org/journals/imaging/articles/10.3389/fimag.2025.1504551/full ·
[12] Liu và cs., Lips Are Lying, NeurIPS 2024: https://arxiv.org/abs/2401.15668 ·
[13] Müller và cs., Interspeech 2022: https://arxiv.org/abs/2203.16263 ·
[14] ASVspoof 5, kết quả thử thách, 01/2026: https://arxiv.org/abs/2601.03944 ·
[15] Wu và cs., SEA-Spoof, 09/2025: https://arxiv.org/abs/2509.19865 ·
[16] VSASV, Interspeech 2024: https://www.isca-archive.org/interspeech_2024/hoang24b_interspeech.html ; dữ liệu: https://huggingface.co/datasets/hustep-lab/VSASV-Dataset ·
[17] Mai và cs., PLOS ONE 2023: https://doi.org/10.1371/journal.pone.0285333 ·
[18] Diel và cs., Computers in Human Behavior Reports 2024: https://doi.org/10.1016/j.chbr.2024.100538 ·
[19] Hashmi và cs., 2024: https://arxiv.org/abs/2405.04097 ·
[20] iProov, 02/2025, qua Biometric Update: https://www.biometricupdate.com/202502/only-0-1-of-people-can-tell-a-deepfake-says-iproov ·
[21] Honor: https://www.honor.com/sg/phones/honor-400-series/tips/033/ ; https://www.androidauthority.com/honor-ai-defocus-and-deepfake-detection-3454630/ ; https://www.absolutegeeks.com/tech-news/honor-launches-on-device-deepfake-detection-in-middle-east-with-magic7-pro/ ·
[22] McAfee: https://www.mcafee.com/en-us/newsroom/press-releases/2024/mcafee-launches-worlds-first-automatic-and-ai-powered-deepfake-detector-on-select-new-lenovo-ai-pcs.html ·
[23] Intel: https://www.intel.com/content/www/us/en/newsroom/news/intel-introduces-real-time-deepfake-detector.html ; phép thử của BBC: https://www.advanced-television.com/2023/07/24/bbc-tests-intel-deepfake-detector ·
[24] Pindrop: https://www.pindrop.com/pulse ; NPR, 05/04/2024: https://www.npr.org/2024/04/05/1241446778/deepfake-audio-detection ·
[25] Reality Defender: https://www.realitydefender.com/insights/defcon-34-recap ·
[26] Zoom: https://library.zoom.com/technical-library/vi/ai/phat-hien-nguy-co-deepfake ·
[27] Android, Media projection: https://developer.android.com/media/grow/media-projection ·
[28] Android, Capture video and audio playback: https://developer.android.com/media/platform/av-capture ·
[29] Android, `FLAG_SECURE`: https://developer.android.com/reference/android/view/WindowManager.LayoutParams#FLAG_SECURE ·
[30] Google Play, khai báo dịch vụ nền trước: https://support.google.com/googleplay/android-developer/answer/13392821 ·
[31] Google, bảo vệ trong cuộc gọi: https://blog.google/security/android-expands-pilot-in-call-scam-protection-financial-apps/ ; https://security.googleblog.com/2025/05/whats-new-in-android-security-privacy-2025.html ·
[32] Apple, hướng dẫn bảo mật về ReplayKit: https://support.apple.com/guide/security/seca5fc039dd/web ; giới hạn 50 MB (diễn đàn): https://developer.apple.com/forums/thread/651367 ; không thu tiếng cuộc gọi (diễn đàn): https://discussions.apple.com/thread/253282061 ·
[33] Li và cs., DeFakeQ, 04/2026: https://arxiv.org/abs/2604.08847 ·
[34] FBI, I-120324-PSA, 03/12/2024: https://www.ic3.gov/PSA/2024/PSA241203 ·
[35] VOV, đăng lại trên cổng Hà Tĩnh, 22/08/2024: https://hatinh.gov.vn/vi/bai-viet/canh-bao-chiem-doat-tai-khoan-ngan-hang-bang-deepfake-ai ·
[36] CafeF dẫn Thanh Niên Việt, 09/12/2026 (cảnh báo của Công an TP Hà Nội, Đà Nẵng): https://cafef.vn/nguoi-hay-goi-video-zalo-chu-y-thong-bao-moi-nhat-tu-cong-an-188261208213850606.chn ·
[37] Vụ Arup: https://www.cfodive.com/news/scammers-siphon-25m-engineering-firm-arup-via-ai-deepfake-cfo/716501/ ·
[38] Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15: https://thuvienphapluat.vn/van-ban/Bo-may-hanh-chinh/Luat-Bao-ve-du-lieu-ca-nhan-2025-so-91-2025-QH15-625628.aspx ·
[39] Thẻ dữ liệu Deepfake-Eval-2024: https://huggingface.co/datasets/nuriachandra/Deepfake-Eval-2024 ·
[40] VietPrism, chưa đọc: https://arxiv.org/abs/2609.30005

Nội bộ: `R11-android-trong-cuoc-goi.md`, `specs/061-tro-ly-cuoc-goi/spec.md`, `data/safepause/call_playbook.vn.json`, `docs/MASTER-PLAN.md` (I2), `docs/PRIVACY-DPIA.md`, `notes/09_agentic_ai_tech_feasibility.md`, `docs/competition/truong/` (BRIEF-V2, FACTS, KICH-BAN-GIAN; hiện nằm ở bản làm việc chính, chưa đưa vào git).
