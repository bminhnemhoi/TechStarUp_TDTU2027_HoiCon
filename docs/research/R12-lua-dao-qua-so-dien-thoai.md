# R12 — Lừa đảo qua điện thoại: số máy nói lên được gì, can thiệp giữa cuộc gọi bằng cách nào

Ngày tra: 21/12/2026. Nghiên cứu trên tài liệu, **chưa thử trên máy thật, chưa thử với người cao tuổi**.
Độ tin cậy: **Cao** = đã đọc văn bản gốc hoặc bài nghiên cứu. **TB** = báo chí dẫn cơ quan, trang của bên cung cấp. **Thấp** = chỉ thấy ở kết quả tìm kiếm, hoặc suy luận của đội.

## Chốt

1. **Số máy chỉ làm tăng nghi ngờ, không bao giờ minh oan.** Số, tên danh bạ và tên thương hiệu đều giả được [1]. Số khớp tổng đài thật cũng không được nói "đúng ngân hàng".
2. Luật mạnh nhất là **cấu trúc số + người gọi tự xưng là ai**. Vế sau chỉ có khi người dùng chạm chọn, vì ta không nghe cuộc gọi.
3. **Không tìm thấy API công khai nào để tra số lừa đảo Việt Nam.** Đợt này: luật cấu trúc + báo cáo cộng đồng có người duyệt. Song song: xin hợp tác.
4. Việc có ích nhất giữa cuộc gọi: một chạm chọn người xưng, một câu ngắn để đọc lên, **cúp máy, tự gọi lại bằng số có sẵn, kéo người thứ ba vào**, đúng lời khuyên của công an [2]. Các vụ giữ được tiền mà chúng tôi đọc đều dừng nhờ rời cuộc gọi đến gặp người thật: công an xã, ngân hàng, bệnh viện [3][4][5].
5. **Chưa có nghiên cứu nào chúng tôi tìm được đo trực tiếp việc chen vào khi nạn nhân đang nói chuyện với kẻ lừa đảo.** Thiết kế dưới đây suy từ nghiên cứu gần nhất, phải thử với người thật.

## 1. Luật tất định từ số máy

Chuẩn hóa trước: bỏ dấu cách, chấm, gạch; `+84` và `0084` thành `0`. Biểu thức đã chạy đúng 13 mẫu hư cấu. Khi chép từ tệp này, đổi `\|` thành `|`.

| Luật | Điều kiện | Mức | Câu giải thích cho người dùng | Nguồn, tin cậy |
|---|---|---|---|---|
| Nước ngoài mà xưng cơ quan trong nước | `^(\+\|00)(?!84)` + chọn "xưng công an, thuế, ngân hàng, điện lực" | high | "Số này gọi từ nước ngoài. Cơ quan trong nước không gọi như vậy. Cúp máy rồi tự gọi lại." | Cấu trúc [6] Cao; vế "không gọi như vậy" Thấp |
| Gọi nhỡ từ nước ngoài | như trên, là cuộc nhỡ, không có người quen ở đó | medium | "Đừng gọi lại. Gọi ra nước ngoài có thể mất nhiều tiền." | [7] TB |
| Bộ, cơ quan cấp bộ gọi bằng số di động | `^0[35789]\d{8}$` + chọn "xưng bộ, ngành trung ương" | high | "Các bộ gọi ra thì máy hiện tên cơ quan, không hiện số di động. Cúp máy và tự liên hệ." | Cục Viễn thông qua VietNamNet, 11/2024 [8] TB |
| Công an, thuế địa phương gọi bằng số di động | như trên + "xưng công an phường, thuế cơ sở" | medium | "Số di động không chứng minh được đây là công an. Cúp máy, rồi tự đến công an phường hỏi." | Suy luận, Thấp |
| Sai độ dài | `^0(?:[35789](?!\d{8}$)\|2(?!\d{9}$))\d*$` | medium | "Số này thừa hoặc thiếu chữ số. Xem lại đã gõ đúng chưa. Nếu máy hiện đúng như vậy thì số đã bị làm giả." | [6] Cao, [9] TB |
| Mã vùng chưa cấp, hoặc đầu 01 (chỉ dành cho thiết bị) | `^01\d{9}$` hoặc `^02(?:0[0-2]\|17\|2[34]\|3[01]\|5[03]\|6[4-8]\|7[89]\|9[58])\d{7}$` | medium | "Đầu số này không có trong danh sách dành cho người gọi." | [6] Cao cho bản 2022 |
| Trùng số đã bị báo | đạt ngưỡng ở mục 3 | medium, không hơn | "Đã có người báo số này. Số có thể bị mượn tên, nên cứ cúp máy và gọi lại bằng số có sẵn." | Thiết kế của đội |
| Trùng tổng đài thật | khớp `banks.vn.json` | **giữ nguyên** | "Số hiện lên có thể bị giả. Cúp máy, rồi tự bấm gọi lại chính số này." | [1] TB; vế gọi lại Thấp |

**Giới hạn của luật "bộ gọi bằng di động":** nguồn ghi thuê bao **Vietnamobile** và máy bàn không hiện được tên, và số cố định của cơ quan chưa có tên [8]. Phải hỏi nhà mạng của người dùng, hoặc hạ xuống medium khi chưa biết.

**Không được kết luận từ:**
- Đầu 024, 028, 022, 059: có cảnh báo của công an về các đầu này [10], nhưng 024 là Hà Nội, 028 là TP.HCM.
- 1900 (cước cao), 1800 (miễn cước): chỉ nhắc chi phí khi gọi lại. 069 là mạng riêng của Bộ Công an, Bộ Quốc phòng, nhưng số hiển thị vẫn giả được.
- Tên trong danh bạ, tên thương hiệu, hay việc "chưa ai báo". Cả ba không được sinh chữ xanh.
- Danh sách "nước hay lừa": mỗi đợt một khác, không cố định vào luật.

**Hai luật cấu trúc sẽ hiếm khi bật**, vì nhà mạng đã lọc: trong hơn một tháng họ chặn 1.305.750 cuộc quốc tế có cấu trúc giả, 70,24% mang mã nước không tồn tại [9] (khoảng 2020, TB). Đừng lấy chúng làm màn demo chính.

**Định danh cuộc gọi.** Bộ, ngành trung ương: có [8]. EVNHANOI: hiện tên trên ba mạng lớn, không dùng số cá nhân [11]. Ngân hàng: **không tìm thấy quy định bắt buộc**, nên không được viết "ngân hàng thật luôn hiện tên". Dự thảo nghị định thay NĐ 91/2020 đề ra hệ thống định danh quốc gia, dự kiến từ 01/01/2027 [12]; chưa thấy bản ban hành.

**Xác thực thuê bao 2026.** TT 08/2026: từ 15/6/2026, chậm nhất 2 giờ sau khi đổi máy, nhà mạng tạm dừng chiều gọi đi cho đến khi xác thực lại khuôn mặt [13] (TB). Kẻ gian bám đúng quy định thật này: "thuê bao sẽ bị khóa sau 2 giờ" [14], nên không được viết "nhà mạng không bao giờ khóa". Thuê bao chính chủ **không** có nghĩa người gọi tử tế.

## 2. Nguồn dữ liệu số bị báo cáo

| Nguồn | Có gì | Điều kiện, giá | Kết luận |
|---|---|---|---|
| 156 / 5656 | Nơi **nhận** báo cáo, miễn phí, cú pháp `LD (số) (nội dung)` [15] Cao | Mở cho mọi người | Nút soạn sẵn tin báo. Không phải nguồn tra |
| nTrust (Hiệp hội An ninh mạng quốc gia) | Hơn 1 triệu bản ghi, so số trên máy [16] TB | Không thấy API hay điều khoản đối tác | Gửi công văn xin hợp tác; tạm thời dẫn người dùng sang app |
| Chống Lừa Đảo | Tra link, số, tài khoản; có trang đối tác [17] TB | Không thấy API số điện thoại. Bộ lọc bên thứ ba lấy dữ liệu từ đây đã ngừng từ 03/05/2025 vì nguồn bị bỏ [18] | Xin hợp tác; không dựng phụ thuộc lúc này |
| Nhà mạng | Ứng dụng của nhà mạng cho báo và chặn (Thấp) | Không thấy API nhãn lừa đảo | Hướng thương mại dài hạn |
| Whoscall / Gogolook | API, SDK, nguồn cấp dữ liệu, "hơn 2,6 tỷ số và tên miền" [19] TB | Giá khi liên hệ; không thấy xác nhận độ phủ Việt Nam | Ứng viên mua đầu tiên, yêu cầu thử trên mẫu Việt Nam |
| Hiya; Truecaller Business | Hiya: khóa API cấp tay sau khi ký [20]. Truecaller: định danh cho doanh nghiệp gọi ra, không phải API tra mở (đều Thấp) | Hiya có thể tính phí theo lượt | Dự phòng; không dùng |

Không chép dữ liệu từ trang tra cứu của bên khác khi chưa có thỏa thuận. **Luật 91/2025/QH15** (hiệu lực 01/01/2026; đọc toàn văn bản đăng lại [21]):
- Điều 16: chỉ **công khai** dữ liệu cá nhân trong các trường hợp liệt kê (đồng ý, theo luật, phòng chống tội phạm ở điểm b khoản 1 Điều 19, hợp đồng). Vì vậy **không mở danh sách số bị báo, không có trang "xem số lừa đảo"**.
- Điều 19 khoản 1a cho xử lý không cần đồng ý khi cần thiết để bảo vệ quyền lợi chính đáng trước hành vi xâm phạm, nhưng **bên xử lý phải tự chứng minh** và có quy trình giám sát, tiếp nhận phản ánh (khoản 2). Đây là căn cứ có thể dùng cho kho báo cáo; **cần luật sư xác nhận**.
- Điều 8: phạt tới 3 tỷ đồng với tổ chức; chuyển xuyên biên giới sai quy định tới 5% doanh thu năm trước. Gửi số sang Whoscall, Hiya là chuyển ra nước ngoài.
- Điều 38: doanh nghiệp khởi nghiệp được chọn chưa áp dụng Điều 21, 22 và khoản 2 Điều 33 trong 5 năm, trừ khi xử lý dữ liệu của số lượng lớn người. Nghị định 356/2025 chi tiết: **chưa đọc**.

## 3. Cơ chế báo cáo cộng đồng (bảng `sp_reports`)

Con số ngưỡng là **đề xuất của đội**, chưa có dữ liệu để hiệu chỉnh.

1. Máy gửi `h1` và 3 số cuối. Máy chủ chỉ lưu `HMAC(pepper, h1)` + 3 số cuối. **Băm không phải ẩn danh:** chỉ có khoảng 500 triệu số di động khả dĩ, dò hết `h1` là việc dễ. Vì vậy `pepper` phải nằm ngoài CSDL, `h1` không được ghi log, và dữ liệu này vẫn phải coi là dữ liệu cá nhân.
2. **Ngưỡng hiện:** ít nhất 3 người báo khác nhau, khác nhà, trong 90 ngày, **và** một người của SafePause duyệt. Chưa đủ thì không hiện gì.
3. **Câu hiện:** "Đã có người báo số này", không nói "số lừa đảo". Chỉ trả lời khi người dùng đang cầm đúng số đó. Riêng nhãn này không đẩy quá medium, không chặn cuộc gọi.
4. **Hết hạn** sau 90 ngày không có báo cáo mới, vì số có thể bị giả mạo hoặc đã đổi chủ.
5. **Chống báo oan:** mỗi tài khoản một phiếu cho mỗi số; phải chọn kịch bản; tài khoản mới dưới 7 ngày chưa tính; nhiều phiếu dồn trong một giờ thì giữ lại để người duyệt; từ chối báo số có trong `banks.vn.json`.
6. **Khiếu nại:** một biểu mẫu, gỡ tạm ngay khi nhận, trả lời trong 48 giờ. Giới hạn số lượt tra để không ai dò ngược kho.

## 4. Dòng thời gian cuộc gọi

Nguồn hầu như **không ghi giây phút**. Cột thời gian là chúng tôi dựng lại từ các vụ, dùng để thiết kế, không trích như số đo.

| Kịch bản | Câu mở (30 giây đầu) | Câu cô lập (vài phút) | Câu đòi | Lúc còn kịp |
|---|---|---|---|---|
| Công an giả [3][4] | "Bà có tên trong đường dây rửa tiền" | Chuyển sang Zalo video, "không được nói với ai" | "Chuyển hết tiền để chứng minh không liên quan" | Đến tận cửa ngân hàng. Một người rẽ vào công an xã **sáng hôm sau**, giữ được hơn 2 tỷ |
| Thuế [22] | "Cần cập nhật mã số thuế" | "Làm ngay kẻo bị phạt" | Link, ứng dụng, OTP, ảnh căn cước | Trước khi cài hoặc đọc mã |
| Điện lực [23] | "Nhà mình nợ tiền điện" | "Kết bạn Zalo để xử lý" | QR, ứng dụng lạ | Trước khi cài. Cài rồi thì dùng máy khác gọi ngân hàng |
| Ngân hàng nâng cấp [24] | "Hỗ trợ cập nhật khuôn mặt" | Gọi video kèm từng bước | Căn cước, khuôn mặt, link, OTP | Trước khi đọc OTP |
| Shipper [25] | "Có đơn, chuyển giúp 10.000 đồng" | "Chuyển nhầm, mỗi tháng trừ vài triệu" | Link hoặc "tổng đài" hủy đăng ký | **Sau lần chuyển nhỏ, trước khi bấm link.** Vụ Hà Nội mất 1,5 tỷ ở bước sau |
| Con gặp nạn [5] | "Cháu chấn thương sọ não" | "Đang mổ, phải nhanh" | 50 triệu, rồi thêm 50 triệu | Cả sau lần đầu: người cha đến bệnh viện, lần hai dừng |
| Bắt cóc online [26] | Đọc đúng thông tin cá nhân | Rời nhà, thuê phòng, cắt liên lạc | Bắt gia đình trả tiền chuộc | Khi họ vừa bảo ở một mình. Một vụ tìm thấy sau khoảng 1 giờ kể từ lúc báo |
| Lấy lại tiền [27] | "Chúng tôi truy được tiền của bác" | Xưng công an mạng, luật sư | Phí xác minh, phí mở khóa | Trước khoản phí đầu tiên |

Ba câu lặp lại ở hầu hết kịch bản, cũng là ba câu hỏi đáng tiền nhất: **đòi tiền hoặc mã? dặn giấu người nhà hay giữ máy? bảo cài hoặc bấm link?**

## 5. Cách can thiệp có căn cứ

| Có tác dụng | Bằng chứng đã đọc |
|---|---|
| Bắt chọn "Hủy" hoặc "Để sau" đúng lúc rủi ro | Khoảng 10.000 người Anh, app ngân hàng giả lập: nhóm "rủi ro + nút hành động" ít mắc lừa hơn 81%, và không nhờn. Cảnh báo tâm lý suông chỉ giảm 18% rồi nhờn [28] Cao. Không phải đang nghe máy. Theo `FACTS.md`, tài liệu dự thi chỉ nói định tính |
| Trì hoãn đến khi bình tĩnh | Cảm xúc mạnh (vui hoặc giận) làm tăng ý định mua theo quảng cáo sai; tác giả khuyên hoãn quyết định tiền bạc [29] Cao (tóm tắt). Google dùng khoảng dừng 30 giây cho cùng mục đích, số hiệu quả là Google tự nói [30] TB |
| Người thứ ba chen vào | 51% người có bên thứ ba can thiệp tránh được mất tiền; khảo sát tự khai, không nhóm chứng [31] Cao. |
| Tập trước bằng tình huống | Tập tương tác tăng nhận diện 7 điểm; tin nhắn thông tin và mẹo viết **không có tác dụng**; hiệu quả giảm dần [32] Cao |

**Phản tác dụng:** đoạn cảnh báo dài; cùng một câu lặp lại; hiện với mọi giao dịch (nút chặn cũng làm giao dịch thật giảm 14 điểm [28]). Chất vấn hoặc mắng người dùng: suy luận, chưa có nguồn.

**Chưa kết luận được:** lời cảnh báo đọc trước cuộc gọi. Thử với 72 người, chỉ 2 người làm theo kẻ gian, nhưng nhóm không được cảnh báo cũng không ai làm theo [33], nên không tách được công của lời cảnh báo.

### Luồng đề xuất trong cuộc gọi

1. Màn đầu có sẵn câu đọc nhanh: **"Tôi đang bận. Tôi cúp máy, lát tôi tự gọi lại."** Người đang hoảng không cần trả lời gì cũng dùng được.
2. Dưới đó là 8 ô "Họ xưng là ai?". Một chạm ra câu hỏi đầu tiên. Một chữ "Có" là đủ dừng, không hỏi tiếp.
3. Ba việc: cúp máy, gọi lại qua kênh có sẵn, báo người thân. Cả màn chạy từ `data/safepause/call_playbook.vn.json`, không mạng, không AI.
4. "Không" hoặc "Không rõ" cho ra "chưa thấy dấu hiệu rõ", không bao giờ ra chữ xanh.

| | Android (chi tiết: R11) | iPhone (chi tiết: R10) |
|---|---|---|
| Biết số đang gọi | Có, nhưng chỉ số **ngoài danh bạ**. Kẻ gian giả đúng số người quen thì lọt | **Không.** Người dùng chạm chọn người xưng, hoặc tự dán số |
| Mở lúc đang nghe | Thẻ nhỏ một câu hỏi; màn dừng khi mở app ngân hàng | Nút nổi, chạm mặt sau, hoặc phím tắt tự chạy khi mở app ngân hàng |
| Cuộc gọi Zalo | Không được tính là cuộc gọi; phải chạm mở bằng tay | Chưa rõ, phải thử |
| Nội dung | Cùng một tệp kịch bản | Cùng một tệp; câu nhắc chính nằm ngay trong menu phím tắt |

Vì nhiều kịch bản **sớm chuyển sang Zalo** [3][4][23], luật theo số máy chỉ che được đoạn mở. Lối mở bằng một chạm quan trọng hơn mọi luật theo số.

**Đang nghe máy thì không tự đọc to**, chỉ chữ lớn và rung; đọc to sau khi đã cúp. R10 và R11 cùng kết luận này từ phía kỹ thuật.

## 6. Không làm được

- Biết người gọi nói gì, hoặc biết chắc ai ở đầu dây. Trên iPhone còn không biết số nào đang gọi.
- Phát hiện số bị giả khi số đó đúng cấu trúc. Chỉ nhà mạng làm được.
- Chứng minh hiệu quả "cứu được bao nhiêu người" bằng nghiên cứu hiện có.

## 7. Phải thử trên máy thật

Phần mở nhanh trong cuộc gọi và tiếng đọc: theo danh sách của R10, R11. Riêng phần này cần thêm:

1. iPhone 11 Pro Max: bấm nút gọi lại khi cuộc cũ chưa cúp thì máy giữ cuộc hay bắt cúp. Nếu giữ, nút phải ghi "Cúp máy trước".
2. Android: số mà app nhận được có giữ `+` và mã nước không. Luật "nước ngoài" phụ thuộc điểm này.
3. 5 người trên 60 tuổi, đóng vai có báo trước: có chọn đúng ô, đọc được câu nói lại và cúp máy trong 20 giây không (mục tiêu đội đặt). Câu nào vấp thì sửa.

## 8. Cần chủ dự án quyết

- **Mua dữ liệu Whoscall hoặc Hiya:** tăng độ phủ, đổi lại phải gửi số ra nước ngoài và làm hồ sơ theo Điều 20.
- **Gắn nhãn số trên iPhone bằng app gốc:** cần danh sách số thô nạp sẵn trên máy (R13). Kho của ta chỉ có bản băm, nên muốn làm phải đổi cam kết quyền riêng tư. Đề nghị không làm.
- **Thêm kịch bản thứ 9 "Xưng nhà mạng, dọa khóa SIM"** [14]. Hiện nằm trong dấu hiệu của kịch bản công an.

## Còn hở

- Bảng đầu số lấy từ văn bản hợp nhất 2022. TT 21/2025 và TT 34/2026 đã thay quy định về quy hoạch kho số; **chưa xác nhận** bảng mã vùng có đổi không. Phải đối chiếu trước khi bật luật "mã vùng chưa cấp".
- `call_playbook.vn.json`: đã kiểm cấu trúc và mọi tham chiếu; liên kết nguồn đều mở được ngày 21/12/2026. Câu chữ chưa thử với người thật.

## Nguồn

1. Tên người thân và tên ngân hàng (vụ Quảng Ngãi) đều bị giả, 08/06/2026: https://hatinh.gov.vn/vi/bai-viet/cong-an-canh-bao-dien-thoai-hien-dung-ten-nguoi-than-van-co-the-la-cuoc-goi-lua-dao
2. Công an Đồng Tháp, 07/2026: https://cafef.vn/canh-bao-khan-tat-ca-nguoi-dan-khi-nhan-duoc-cuoc-goi-nay-can-lap-tuc-dap-may-188260708095533431.chn
3. https://cafef.vn/nguoi-hay-goi-video-zalo-chu-y-thong-bao-moi-nhat-tu-cong-an-188261208213850606.chn
4. https://cafef.vn/thong-bao-moi-nhat-toi-tat-ca-nguoi-dan-ve-goi-dien-qua-zalo-188261003140935962.chn
5. https://baolaocai.vn/nhieu-phu-huynh-bi-lua-chuyen-tien-vi-con-can-mo-gap-post365253.html
6. Văn bản hợp nhất 04/VBHN-BTTTT, 31/03/2022: https://caselaw.vn/van-ban-phap-luat/401953-van-ban-hop-nhat-so-04-vbhn-btttt-ngay-31-03-2022-cua-bo-truong-bo-thong-tin-va-truyen-thong-hop-nhat-thong-tu-ve-quy-hoach-kho-so-vien-thong
7. VNPT qua Tuổi Trẻ, 2020: https://tuoitre.vn/nhan-cuoc-goi-tu-nuoc-ngoai-luc-nua-dem-ve-sang-coi-chung-mat-tien-20200204160309755.htm
8. 732 số cơ quan nhà nước có định danh, 11/11/2024: https://vietnamnet.vn/732-so-dien-thoai-di-dong-cua-cac-co-quan-nha-nuoc-da-duoc-dinh-danh-2341048.html
9. https://doanhnhan.baophapluat.vn/nha-mang-phai-dung-bien-phap-ky-thuat-de-chan-cuoc-goi-lua-dao-32589.html
10. 15/12/2026: https://cafef.vn/cong-an-thong-bao-ve-cuoc-goi-tu-dau-so-022xxx-024xxx-059xxx-18826121507114147.chn
11. https://tuoitre.vn/canh-bao-cuoc-goi-gia-mao-nhan-vien-dien-luc-doa-cat-dien-20250718115809762.htm
12. Dự thảo nghị định thay NĐ 91: https://bocongan.gov.vn/media/bca-media/library-20260909084715-f7e1171f-eb0c-4ae2-97ed-7017b136dc65-1-nghi-inh-thay-the-n-91.doc
13. https://nhandan.vn/tu-156-thue-bao-di-dong-phai-xac-thuc-lai-sinh-trac-hoc-khi-doi-thiet-bi-post969186.html
14. Công an Đà Nẵng, 14/11/2026: https://cafef.vn/gia-danh-nha-mang-yeu-cau-xac-thuc-thong-tin-thue-bao-de-lua-dao-188261114082649692.chn
15. https://mst.gov.vn/bo-tttt-trien-khai-tong-dai-156-tiep-nhan-phan-anh-tin-nhan-rac-cuoc-goi-rac-cuoc-goi-co-dau-hieu-lua-dao-197155742.htm
16. https://nhandan.vn/ocop/hiep-hoi-an-ninh-mang-quoc-gia-ra-mat-phan-mem-phong-chong-lua-dao-ntrust-post821748.html
17. https://chongluadao.vn/
18. https://git.nixnet.services/curben/vn-badsite-filter
19. https://www.whoscall.com/partners/asi
20. https://developer.hiya.com/docs/guides/voice-protection/how-to-use-hiya-protect
21. https://luatminhkhue.vn/van-ban/luat-bao-ve-du-lieu-ca-nhan-2025.aspx
22. https://cafef.vn/co-quan-thue-co-thong-bao-quan-trong-den-nguoi-dan-188260821055236969.chn
23. https://plo.vn/ky-nguyen-so/canh-giac-chieu-tro-gia-mao-dien-luc-dien-chua-cat-tien-da-bay-post848285.html
24. https://techcombank.com/thong-tin/thong-bao/canh-bao-loi-dung-cap-nhat-sinh-trac-hoc-de-lua-dao
25. https://baolaocai.vn/tu-cuoc-goi-shipper-noi-chuyen-10000-dong-nguoi-phu-nu-o-ha-noi-mat-luon-15-ty-post649652.html
26. https://nhandan.vn/ngan-chan-toi-pham-bat-coc-online-post952500.html ; https://lsvn.vn/canh-bao-thu-doan-lua-dao-bat-coc-online-nham-vao-nguoi-tre-a181921.html
27. https://cafef.vn/canh-giac-voi-lua-dao-lan-hai-sau-khi-mat-tien-188260831155826124.chn
28. Akesson, Gathergood, Quispe-Torreblanca 2023: https://www.nottingham.ac.uk/cedex/documents/papers/cedex-discussion-paper-2023-08.pdf
29. Kircanski và cộng sự 2018: https://pmc.ncbi.nlm.nih.gov/articles/PMC6005691/
30. Google, bảo vệ trong cuộc gọi (chưa công bố cho Việt Nam): https://blog.google/security/android-expands-pilot-in-call-scam-protection-financial-apps/
31. FINRA Foundation, BBB, Stanford 2019, Exposed to Scams: https://finrafoundation.org/exposed-to-scams
32. Robb, Wendel 2023: https://pmc.ncbi.nlm.nih.gov/articles/PMC9786522/
33. Sharevski và cộng sự 2024: https://arxiv.org/pdf/2412.04014
