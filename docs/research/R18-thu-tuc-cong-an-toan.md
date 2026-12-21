# R18 — Làm thủ tục công đúng kênh: VNeID, BHXH, thuế, điện, ngân hàng, dịch vụ công, bưu điện

Ngày tra: 21/12/2026. Chỉ đọc trang chính thức (.gov.vn, trang của chính cơ quan, trang kho ứng dụng); báo lớn chỉ dùng
cho ví dụ vụ lừa. **Chưa thử với người cao tuổi, chưa kiểm app trên máy thật.** Dữ liệu đi kèm:
`data/safepause/procedures.vn.json` (`reviewed: false`).

Độ tin cậy: **Cao** = đọc trực tiếp trên trang của chính cơ quan, cổng Chính phủ hoặc trang kho ứng dụng. **TB** = báo
(kể cả Báo Chính phủ) dẫn lời một cơ quan, hoặc trang cơ quan địa phương. **Thấp** = đoạn trích tìm kiếm, suy luận của đội.

## Kết luận

1. **Cả 7 nơi đều cảnh báo cùng một mẫu**: không gọi điện bảo cài app, không gửi link hay mã QR, không xin OTP, mật
   khẩu, căn cước, không thu tiền qua Zalo hay tài khoản cá nhân. Vì vậy màn hình chỉ cần **3 bước giống nhau**: cúp máy,
   tự mở app chính chủ có sẵn (hoặc tự đến nơi), tự gọi tổng đài in trên trang chính thức.
2. **Đủ nguồn Cao** cho kênh chính thức của VNeID, BHXH/VssID, điện lực (EVN CSKH, 1558, 4 tổng đài vùng), Bưu điện
   Việt Nam, Cổng Dịch vụ công (1800 1096 lấy từ cổng Chính phủ). **Thuế**: có app và tên miền, **không có tổng đài nào
   xác minh được là còn dùng**. **Ngân hàng**: không có kênh chung, dùng lại `banks.vn.json`.
3. Câu "cơ quan X không bao giờ…" thực ra là **lời cơ quan nói trong một cảnh báo cụ thể, có ngày**, không phải cam kết
   pháp lý. Nhiều câu từ 2023–2024. Giao diện phải ghi "Theo BHXH Việt Nam, 7/2025: …", không viết thành luật tuyệt đối.
4. **Dữ liệu này hết hạn nhanh.** Ví dụ: cuối 2024 EVN nói "không ra app CSKH mới" [22], nhưng 15/6/2026 EVN ra app
   EVN CSKH [21], và vụ lừa 1/2026 ở Hà Nội đúng là "cài ứng dụng EVN" [17]. Cần người duyệt và lịch kiểm lại.
5. **Tên nhà phát hành là thứ người dùng tự kiểm được**, nhưng khác nhau giữa hai kho (VssID: tiếng Anh trên App Store,
   tiếng Việt trên Google Play; eTax Mobile: vẫn mang tên cũ "Tổng cục Thuế"). Người cao tuổi khó so chữ, nên có nút mở
   thẳng trang app trên kho (`store_urls`).
6. Màn hình đề xuất **chạy hoàn toàn trên máy** (JSON gói sẵn như Giờ vàng), không cần mạng hay AI, **không bao giờ đổi
   mức rủi ro** của kết quả kiểm tin.

## 1. VNeID, định danh điện tử

| Kênh chính thức | Giá trị | Nguồn |
|---|---|---|
| App | **VNeID**, nhà phát hành **Trung tâm dữ liệu quốc gia về dân cư** (cả App Store và Google Play) | [2][3] Cao |
| Tên miền | vneid.gov.vn | [2] Cao |
| Tổng đài | **1900 0368** (ghi trên vneid.gov.vn; Báo Chính phủ dẫn công an TP.HCM: tổng đài "duy nhất hướng dẫn về VNeID") | [2] Cao, [4] TB |
| Nơi đến | Công an xã, phường nơi ở | [1] Cao |

**Cơ quan không làm:** công an hỗ trợ kích hoạt trực tiếp, "hoàn toàn không qua cuộc gọi hay trang mạng xã hội nào" [5];
không hướng dẫn kích hoạt qua điện thoại [4]; VNeID chỉ tải từ App Store và Google Play [1]. Bộ Công an (7/2025): không
làm theo hướng dẫn qua điện thoại của người xưng cán bộ xã, phường; muốn cập nhật thì tự đến công an xã, phường [1].

**Chiêu lừa:** xưng công an phường báo "hồ sơ định danh mức 2 bị lỗi", gọi video Zalo hướng dẫn cài VNeID giả; một người
ở TP.HCM mất gần 1,5 tỷ đồng, kẻ gian đọc đúng họ tên và số căn cước (3/2024) [6]. Lấy cớ sáp nhập, đổi địa giới để bảo
cài VNeID hoặc app dịch vụ công giả rồi lấy OTP, khuôn mặt [1]. Bảo "tích hợp sổ đỏ vào VNeID" qua link [5].

**Ba bước:** cúp máy, việc thật thì ra công an xã, phường vẫn làm được → tự mở VNeID có sẵn, chưa có thì tải trên kho, xem
nhà phát hành → gọi 1900 0368 hoặc mang căn cước ra công an xã, phường.
**Nếu đã lỡ cài** (Bộ Công an): gọi ngân hàng khóa tài khoản, tắt nguồn điện thoại, trình báo công an [1] → mở Giờ vàng.

**Chưa chắc:** vneid.gov.vn ghi email hỗ trợ là địa chỉ gmail, không đưa vào (dễ giả). Chưa thấy văn bản 2026 viết đúng
câu "không bao giờ gọi điện". Tên mục trong VNeID bản hiện tại chưa kiểm trên máy.

## 2. BHXH, BHYT, VssID

| Kênh chính thức | Giá trị | Nguồn |
|---|---|---|
| App | **VssID** (trang BHXH gọi "VssID - Bảo hiểm xã hội số"). App Store: *INFORMATION TECHNOLOGY CENTRE - VIETNAM SOCIAL SECURITY*; Google Play: *Bảo hiểm xã hội Việt Nam* | [10][11] Cao |
| Tên miền | baohiemxahoi.gov.vn | [8] Cao |
| Tổng đài | **1900 9068** | [7][8] Cao |
| Nơi đến | Cơ quan BHXH nơi ở; Cổng Dịch vụ công Quốc gia | [7] Cao |

**Cơ quan không làm:** BHXH Việt Nam không có chủ trương gọi điện, nhắn tin kết bạn Zalo, không gửi đường link hay mã QR
để xin thông tin (7/2025) [7]. BHXH tỉnh không gọi hay nhắn bảo đồng bộ dữ liệu căn cước; mọi dịch vụ BHXH đang làm đều
**miễn phí** (5/2024) [8].

**Chiêu lừa:** xưng cán bộ BHXH bảo cập nhật thẻ BHYT điện tử, kết bạn Zalo, cài app "BHXH điện tử" giả; ở Cà Mau một
gia đình mất gần 9,8 triệu đồng; Cao Bằng nhận khoảng 50 phản ánh (5/2026) [12]. Tệp "VSSID.apk" giả chứa mã độc
(BHXH cảnh báo 13/5/2026) [9]. Nhận làm hồ sơ hưởng BHXH, đòi 900.000 đồng rồi thêm 2 triệu "phí thanh tra hồ sơ" [8].

**Ba bước:** cúp máy, không kết bạn Zalo → tự mở VssID có sẵn để xem thẻ BHYT, quá trình đóng → gọi 1900 9068 hoặc ra
cơ quan BHXH; dịch vụ BHXH không mất phí.

**Chưa chắc:** câu "BHXH không đòi OTP, sinh trắc học" chỉ đọc qua báo [12], chưa thấy trên baohiemxahoi.gov.vn nên
không đưa vào mục "không làm". Yêu cầu máy (Android 4.1, iOS 9) trên trang tải VssID đã cũ.

## 3. Thuế, eTax Mobile, hoàn thuế, quyết toán

| Kênh chính thức | Giá trị | Nguồn |
|---|---|---|
| App | **eTax Mobile**, chỉ có trên Google Play và App Store. App Store: *IT Department, General Department of Taxation of Viet Nam*; Google Play: *Tổng cục Thuế* | [13] Cao (2023), [16] Cao |
| Tên miền | gdt.gov.vn, canhan.gdt.gov.vn, thuedientu.gdt.gov.vn, dichvucong.gdt.gov.vn, tracuunnt.gdt.gov.vn; email đuôi @gdt.gov.vn | [15] Cao |
| Tổng đài | **Chưa xác minh** (xem dưới) | — |
| Nơi đến | Cơ quan thuế nơi mình nộp thuế | [15] Cao |

**Cơ quan không làm:** không xin số căn cước, số tài khoản ngân hàng, mật khẩu, OTP; không bảo chuyển tiền vào tài khoản
cá nhân để giải quyết thủ tục thuế (Thuế TP Hà Nội, 8/2026) [15]. Cán bộ hỗ trợ không vào thẳng máy tính, điện thoại
của người nộp thuế; không tải app thuế từ đường link khác (2023) [13].

**Chiêu lừa:** giả công chức thuế gọi điện, gửi link "gdtgov.cfd" bảo cập nhật căn cước vào hồ sơ kinh doanh; gửi bưu
phẩm "Tài liệu Luật Thuế" bắt trả tiền [14]. Trang web giả đuôi .com, .site, .xyz, tên gần giống trang thuế [15].

**Ba bước:** cúp máy, không bấm link, không cài app → tự mở eTax Mobile có sẵn xem thông báo → mang giấy tờ ra cơ quan
thuế nơi mình nộp thuế.

**Chưa chắc:** số 024.37689679 (máy lẻ 2180) và 024.73055999 chỉ có trong bài Tổng cục Thuế năm 2023 [13]; ngành thuế
đã đổi tổ chức (bài 2026 dùng tên "Thuế TP Hà Nội"), chưa xác minh số còn dùng, **không đưa vào**. Nhà phát hành trên kho
vẫn tên cũ; nếu đổi phải sửa dữ liệu.

## 4. Điện lực, tiền điện, báo cắt điện

| Kênh chính thức | Giá trị | Nguồn |
|---|---|---|
| App chung | **EVN CSKH** (từ 15/6/2026). App Store: *VIETNAM ELECTRICITY*; Google Play: *EVN - VIETNAM ELECTRICITY* | [17][21][23] Cao |
| App vùng | EVNNPC CSKH, EVNHANOI, EVNCPC CSKH, CSKH EVNSPC, EVNHCMC (EVN dặn kiểm tên app và đơn vị phát hành) | [17] Cao; nhà phát hành chưa kiểm |
| Tổng đài chung | **1558** (từ 15/8/2026, 24/7, chỉ nghe gọi, 660 đồng/phút; có chọn điện thoại viên để **xác minh cuộc gọi tự xưng nhân viên điện lực**) | [20][21] Cao |
| Tổng đài vùng | Miền Bắc 1900 6769 [19]; miền Nam 1900 1006 (và 1900 9000) [18]; miền Trung 1900 1909 [24]; TP.HCM 1900 54 54 54 [24]. Các số vùng vẫn chạy song song 1558 [21] | Cao |
| Tên miền | evn.com.vn và trang 5 tổng công ty (đã có trong `official_domains.vn.json`) | Cao |

**Cơ quan không làm:** ngành điện không cho nhân viên dùng link hay app không rõ nguồn gốc để thu tiền, không thu qua tài
khoản cá nhân; tiền điện trả vào tài khoản ghi trong hợp đồng hoặc ngân hàng, ví đã liên kết [19]. EVNSPC không thu tiền
điện qua Zalo, SMS; app CSKH EVNSPC không bắt xác thực khuôn mặt, vân tay [18].

**Chiêu lừa:** báo nợ tiền điện, bảo cài ứng dụng "EVN"; một ông sinh năm 1955 ở Hà Nội mất 50 triệu, rồi hơn 800 triệu
tiết kiệm cũng bị rút (1/2026) [17]. Cài app CSKH giả rồi xác thực khuôn mặt, một người ở TP.HCM mất hơn 2,25 tỷ (8/2025)
[18]. "App điện lực mới", "hoàn tiền điện", gọi video hướng dẫn, dọa cắt điện [22].

**Ba bước:** cúp máy → tự gọi 1558, chọn gặp điện thoại viên, hỏi lại chuyện vừa nghe → xem hóa đơn trên EVN CSKH có sẵn
hoặc nhờ con cháu xem cùng. **Nếu đã lỡ cài** (EVN): ngừng giao dịch ngân hàng trên máy đó, gọi ngân hàng, giữ bằng
chứng, đặt lại mật khẩu trên máy khác [17] → Giờ vàng.

**Chưa chắc:** 1900 1288 (Điện lực Hà Nội) chỉ thấy trên trang EVN năm 2016 [36], evnhanoi.vn không đọc được tự động:
không đưa vào, người Hà Nội dùng 1558. Nhà phát hành của từng app vùng chưa kiểm.

## 5. Ngân hàng: cập nhật sinh trắc học, khuôn mặt, căn cước

| Kênh chính thức | Giá trị | Nguồn |
|---|---|---|
| App | App chính thức của ngân hàng mình (`banks:*`) | [27] Cao cho Techcombank |
| Tổng đài | Số in sau thẻ, hoặc chọn trong danh bạ Giờ vàng (`banks.vn.json`) | — |
| Nơi đến | Quầy giao dịch, mang căn cước | [27] |
| Tên miền | sbv.gov.vn (Ngân hàng Nhà nước chỉ đưa tin chính thức ở đây) | [26] Cao |

**Cơ quan không làm:** ngân hàng không liên hệ trực tiếp khách hàng để hướng dẫn thu thập sinh trắc học (công an, 7/2024)
[25]. NHNN không gửi email thẳng cho khách hàng đề nghị cập nhật sinh trắc học (8/2024) [26]. Techcombank: chỉ cập nhật
trên app chính thức hoặc tại quầy, không bảo cài app hỗ trợ [27]. Vụ Thanh toán NHNN (9/2025): không đưa mật khẩu, OTP,
số thẻ, CVV, sinh trắc học cho bất kỳ ai [28].

**Chiêu lừa:** gọi hoặc nhắn Zalo "hỗ trợ cài sinh trắc học", xin ảnh căn cước, gọi video lấy khuôn mặt, giọng nói, gửi
link cài app lạ [25]. Email giả NHNN đuôi "sbvgov.site" kèm link cập nhật [26].

**Ba bước:** cúp máy → tự mở app ngân hàng có sẵn xem có thông báo không, hoặc ra quầy → còn lo thì gọi số in sau thẻ;
không đọc OTP cho ai, kể cả người xưng nhân viên ngân hàng.

**Chưa chắc:** chưa đọc văn bản gốc Quyết định 2345/QĐ-NHNN và các thông tư về sinh trắc; mốc "từ 2025 phải đối chiếu
sinh trắc học mới giao dịch điện tử được" chỉ thấy trong đoạn trích tìm kiếm của sbv.gov.vn (Thấp). Cảnh báo chính thức
đều từ 2024. Câu [25] là của công an, không phải NHNN; ngân hàng vẫn có thể gọi nhắc việc khác, nên bước đúng luôn là
**tự gọi lại**, không đoán cuộc gọi thật hay giả.

## 6. Cổng Dịch vụ công, phạt nguội, nộp phạt

| Kênh chính thức | Giá trị | Nguồn |
|---|---|---|
| Tên miền | dichvucong.gov.vn; tra phạt nguội: csgt.bocongan.gov.vn | [30] Cao, [31] TB |
| Tổng đài | **1800 1096** (Tổng đài hỗ trợ Cổng Dịch vụ công Quốc gia) | [29] Cao |
| App | VNeID có tra cứu vi phạm giao thông; Bộ Công an nêu thêm VNeTraffic | [30] Cao; VNeTraffic chưa kiểm kho |

**Cơ quan không làm:** Cục CSGT không báo vi phạm qua điện thoại hay tin nhắn, mọi tin như vậy là lừa đảo (8/2025) [31].
Công an không bảo nộp phạt, đưa số tài khoản, mật khẩu, OTP qua link trong tin nhắn lạ (9/2026) [30].

**Chiêu lừa:** tin "phạt nguội" kèm link nhái Cổng Dịch vụ công, hứa giảm 50% nếu nộp sớm, dọa tăng phạt sau 48 giờ [30].
Trạm phát sóng giả đặt trên ô tô ở TP.HCM phát hàng loạt tin như vậy (8/2025) [32].

**Ba bước:** không bấm link, chụp màn hình giữ lại → tự mở VNeID hoặc tự gõ dichvucong.gov.vn để tra → gọi 1800 1096, hoặc
nhờ con cháu xem cùng trước khi nộp tiền.

**Chưa chắc:** dichvucong.gov.vn chặn truy cập tự động (hiện captcha), số 1800 1096 lấy từ cổng Chính phủ 7/2026, chưa
đọc trên chính cổng. Chưa rõ cổng có app riêng không: **không đưa app nào tên "Dịch vụ công" vào**, vì kẻ gian dùng đúng
tên này [1].

## 7. Bưu điện, giao hàng

| Kênh chính thức | Giá trị | Nguồn |
|---|---|---|
| Tổng đài | **1900 54 54 81** (Bưu điện Việt Nam) | [33] Cao |
| App | **My Vietnam Post Plus**; App Store: *Vietnam Post*; Google Play: *VIETNAM POST* | [33][35] Cao |
| Tên miền | vnpost.vn, ems.com.vn | [33][34] Cao |

**Cơ quan không làm:** Bưu điện Việt Nam không bảo khách chuyển khoản hay thanh toán trực tuyến khi gọi báo giao hàng
(4/2025) [33]. Không bảo chuyển khoản trước tiền thu hộ, nhận hàng rồi mới trả; không bảo chuyển vào tài khoản cá nhân
nhân viên (2022) [34].

**Chiêu lừa:** xưng EMS quốc tế báo bưu gửi có hàng cấm bị hải quan, công an giữ, đòi tiền và số căn cước [34] (đây là
cửa vào của kịch bản "chuyển máy công an"). Giả người giao hàng đọc đúng thông tin đơn, bảo chuyển khoản trước [33].

**Ba bước:** không chuyển khoản trước cho người xưng bưu tá → không đặt gì thì từ chối, có đặt thì tự xem đơn ở chỗ đã đặt
→ nghe "bưu phẩm vi phạm, chuyển máy công an" thì cúp máy, gọi 1900 54 54 81 hoặc ra công an xã, phường.

**Chưa chắc:** EMS 1900 54 54 33 chỉ có trong bài 2022 [34], không đưa vào. My Vietnam Post Plus chủ yếu cho người gửi.
GHN, GHTK, Viettel Post, J&T, SPX: đợt này chưa đọc cảnh báo và tổng đài của họ.

## 8. Đề xuất màn hình `/app/thu-tuc`

**Tên:** đề xuất "Làm thủ tục đúng kênh" thay vì "Làm thủ tục an toàn", để chữ "an toàn" không bị hiểu là SafePause bảo
đảm một cuộc gọi hay một tin là an toàn.

**Luồng (2 màn):**
1. **Chọn**: "Có người bảo bác làm gì?" Bảy hàng lớn, mỗi hàng biểu tượng + chữ: VNeID, căn cước · BHXH, thẻ BHYT · Thuế ·
   Tiền điện · Ngân hàng: khuôn mặt · Phạt nguội, dịch vụ công · Bưu điện, giao hàng. Mỗi hàng là một liên kết tĩnh
   `/app/thu-tuc/[id]` (7 trang dựng sẵn bằng `generateStaticParams`).
2. **Chi tiết một mục**, theo thứ tự đọc:
   - **3 việc làm ngay** (`safe_steps`), có nút đọc to (dùng lại `lib/sp/device/speech.ts`).
   - **Hai nút chính** (đúng luật ≤ 2 hành động chính): "Hỏi người thân" (dùng lại `AskFamily`) và "Gọi [tổng đài]"
     (`tel:` từ mục `hotline` đầu tiên; ngân hàng thì mở bộ chọn ngân hàng như Giờ vàng).
   - **"Theo [cơ quan], họ không…"** (`never`), mỗi câu có tên nguồn + tháng/năm, chạm để mở nguồn.
   - **Kênh chính thức**: tên app + "nhà phát hành: …" + nút "Mở trang app trên kho" (`store_urls`), tên miền chỉ hiển thị
     dạng chữ (không tự mở), nơi đến.
   - "Kẻ gian hay nói…" (`scams`) và "Ngày kiểm: 21/12/2026" gập lại trong "Xem thêm", để không dọa người già bằng số tiền mất.
   - Dòng phụ: "Đã lỡ cài ứng dụng hay chuyển tiền? → Giờ vàng".
- **Dữ liệu:** import JSON lúc build trong server component, chỉ truyền mục đang xem xuống máy (như `lib/sp/call-playbook.ts`).
  Mở được khi mất mạng. Không gọi API, không LLM, không lưu gì về người dùng.
- **Không hiện mục nào khi `reviewed` còn false** ngoài môi trường dev (hoặc hiện nhãn "Bản nháp").

**Nối với kết quả kiểm tin:**
- Trong `Answer` (`components/sp/app/answer.tsx`): chuẩn hóa văn bản đã nhập bằng đúng bước chuẩn hóa của
  `lib/sp/device/rules.ts` (hiện là hàm nội bộ, cần export), khớp `aliases` có biên từ, hiện tối đa 2 thẻ:
  "Tin này nhắc tới VNeID. Xem cách làm thủ tục VNeID đúng kênh →". Hiện ở **mọi mức**, kể cả "Chưa rõ", vì nội dung là
  hướng dẫn trung tính. **Không đổi mức, không thêm dấu hiệu, không nói tin thật hay giả.**
- Màn cuộc gọi: nối `kich_ban` của `call_playbook.vn.json` sang mục tương ứng: `thue→thue`, `dien_luc→dien_luc`,
  `ngan_hang→ngan_hang`, `shipper→buu_chinh`; `cong_an` chỉ nối `vneid` khi người dùng chọn chủ đề VNeID.
- Không cần sửa backend ở bước đầu. Một test nhỏ: vài câu hư cấu có dấu ("Cô cần cập nhật định danh mức 2…") phải ra
  đúng `vneid`; một câu không liên quan không ra mục nào.

## 9. Cần chủ dự án quyết

1. Tên màn: "Làm thủ tục đúng kênh" (đề xuất) hay giữ "an toàn".
2. Có cho **mở thẳng trang app trên kho** (`store_urls`) không. Đề xuất có: người già khó so tên nhà phát hành; lý do
   "tìm trên kho có thể ra app nhái" là suy luận của đội (Thấp), chưa có nguồn.
3. Điện lực: chỉ hiện **1558** (một số, dễ nhớ, 660 đồng/phút) hay hiện cả 4 số vùng.
4. Ai đánh dấu `reviewed: true`, và lịch kiểm lại (đề xuất 3 tháng một lần + mỗi khi có cảnh báo mới). Mục 4 cho thấy
   dữ liệu này cũ đi rất nhanh.
5. Có thêm chủ đề không: nhà mạng khóa SIM, "Chính phủ tặng quà" (vneid.gov.vn có cảnh báo 8/2025 [2]), bảo hiểm nhân
   thọ, trợ cấp. Đề xuất: chưa, làm 7 mục cho xong và thử với người thật trước.
6. Thẻ gợi ý trên kết quả kiểm tin: đồng ý làm hoàn toàn ở trình duyệt (không qua máy chủ, không vào sổ đồng ý mới) không.

## Còn hở

- Chưa thử với người cao tuổi; câu chữ chưa qua `ux-elder-reviewer`.
- Chưa mở từng app trên máy thật để xem tên, biểu tượng, nhà phát hành hiện ra thế nào.
- Thuế: chưa có tổng đài; dichvucong.gov.vn chưa đọc trực tiếp; Điện lực Hà Nội chưa có số; các hãng giao hàng khác chưa làm.
- Chưa có bộ eval nào đo việc gợi ý mục có làm người dùng làm đúng hơn hay không.

## Nguồn

Ngày đọc tất cả: 21/12/2026.

1. Bộ Công an, 05/07/2025: Cảnh báo thủ đoạn lừa đảo cài ứng dụng VNeID giả mạo. https://bocongan.gov.vn/bai-viet/canh-bao-thu-doan-lua-dao-cai-ung-dung-vneid-gia-mao-d22-t45880 — Cao
2. Trang định danh điện tử VNeID (tổng đài, link kho, danh sách cảnh báo). https://vneid.gov.vn/ — Cao
3. Kho ứng dụng VNeID: https://apps.apple.com/vn/app/vneid/id1582750372 · https://play.google.com/store/apps/details?id=com.vnid — Cao
4. Báo Chính phủ, 06/10/2023 (dẫn Công an TP.HCM): Cảnh báo cuộc gọi giả danh công an "hướng dẫn kích hoạt tài khoản VNeID". https://baochinhphu.vn/canh-bao-cuoc-goi-gia-danh-cong-an-huong-dan-kich-hoat-tai-khoan-vneid-10223100617184122.htm — TB
5. Cổng TTĐT tỉnh Hà Tĩnh, 08/12/2023: Cảnh giác thủ đoạn tích hợp sổ đỏ vào VNeID. https://hatinh.gov.vn/vi/bai-viet/nguoi-dan-can-canh-giac-voi-thu-doan-lua-dao-tich-hop-so-do-vao-ung-dung-vneid — TB
6. Tiền Phong, 12/03/2024: Bị lừa kích hoạt VNeID, mất gần 1,5 tỷ. https://tienphong.vn/bi-lua-kich-hoat-ung-dung-vneid-nguoi-phu-nu-mat-gan-15-ty-dong-post1619426.tpo — TB (ví dụ vụ lừa)
7. BHXH Việt Nam, 04/07/2025: Cảnh báo chiêu trò "cập nhật thông tin BHXH". https://baohiemxahoi.gov.vn/tintuc/Pages/hoat-dong-dang-doan-the.aspx?CateID=0&ItemID=25082 — Cao
8. BHXH Việt Nam, 15/05/2024: Cảnh giác với các thủ đoạn lừa đảo về BHXH, BHYT. https://baohiemxahoi.gov.vn/tintuc/Pages/hoat-dong-he-thong-bao-hiem-xa-hoi.aspx?CateID=52&ItemID=22957&OtItem=date — Cao
9. BHXH Việt Nam, 13/05/2026: Cảnh báo ứng dụng VssID giả mạo chứa mã độc. https://baohiemxahoi.gov.vn/tintuc/Pages/chuyen-doi-so.aspx?ItemID=26544&CateID=176 — Cao
10. BHXH Việt Nam: Tải ứng dụng VssID. https://baohiemxahoi.gov.vn/gioithieu/Pages/tai-ung-dung-vssid.aspx — Cao
11. Kho ứng dụng VssID: https://apps.apple.com/vn/app/vssid/id1521647264 · https://play.google.com/store/apps/details?id=com.bhxhapp — Cao
12. Tiền Phong, 19/05/2026: Giả mạo cán bộ BHXH lừa đảo. https://tienphong.vn/gia-mao-can-bo-bao-hiem-xa-hoi-lua-dao-chiem-doat-tai-san-post1844448.tpo — TB (ví dụ vụ lừa)
13. Tổng cục Thuế, 11/04/2023: Thông báo về việc giả mạo ứng dụng ngành Thuế. https://gdt.gov.vn/wps/portal/!ut/p/z1/tVNdb4IwFP0rvvBIeoFC8dGpUXRsuglIX0j5GLCNiqPx49-vbNmSPSguxr7c3uTcc25PThFFa0Q525U5E-WGs3fZh9SKhsv50J_7ALa3GIHjusT3nBHAiqDgGzAZTDG5lwA8AXDw3ePDdLjUwDEQvWQeTpwBdM37iCKacFGLAoV5KnrJhouMCwUaFsn-q_Js3_xeIsEOCuigGwqIgvG8hxXAhDFsmYmaZHFflZ2t2poZq6kVE6b14yzTSatUJ2WKwovQQZd19PzDg1bvD8NiLB11l8SyiKbbjvkDOGN-l0golyQnl5xhFOzKbI88vvmoZBye_-nBtFPBulLhLP1kDrel16-kn3XFW_6_8nW7pQMZ8jbYB4HWN055XXleZRtH9e3J3q9eiryK3LFhtqX5BJE2gcM!/dz/d5/L2dBISEvZ0FBIS9nQSEh/ — Cao, cũ
14. Tổng cục Thuế, 17/07/2023: Tiếp tục cảnh báo việc giả danh cơ quan thuế. https://www.gdt.gov.vn/wps/portal/!ut/p/z1/tVNNb4JAEP0reuBIdoCVxSN-RPGrmhaQvZAtLEpbV6wbtP31XdqkBxvFxriX2UnevDczeYMoWiIqWJmvmMy3gr2pPKJ23F2Mu8E4AHD8eQ-86ZQEvtcDeCIoPAHM-4YCLIhtE8N0vBaiV9UP3CEmEwXAAwAPdx5mw-5CMVkn9X_of-rhzHOhrj5AFNFEyEKuUbRKZSPZCsmF1GDPYpV_R8EP-99PLNlRAxNMSwO5ZmLVIBo4WdImZovrPDVtHfOU689OluqWxYwkS3GbG7xSKpI8RdFV6LBu9fTy4GGlV7PbOo5I9UDO9jDCKCxzfkC-2L5vlFse_znisFbBvlHhIv1gDPelN2-kH9VdjzrP_GW3o67ycOXbo0TLO5u42Pi-v3GsD_01m_YtHI3Kz85Mr8LEdZvNL8eYgiA!/dz/d5/L2dBISEvZ0FBIS9nQSEh/ — Cao, cũ
15. Cổng TTĐT Chính phủ, 19/08/2026 (khuyến cáo của Thuế TP Hà Nội): Dấu hiệu website và thông tin giả mạo cơ quan Thuế. https://xaydungchinhsach.chinhphu.vn/khuyen-cao-nguoi-nop-thue-luu-y-cac-dau-hieu-nhan-biet-website-va-thong-tin-gia-mao-co-quan-thue-de-lua-dao-119260819153610739.htm — Cao
16. Kho ứng dụng eTax Mobile: https://apps.apple.com/vn/app/etax-mobile/id1589750682 · https://play.google.com/store/apps/details?id=com.etax.icanhan — Cao
17. EVN, 04/09/2026: Nhận thông báo nợ tiền điện, xác minh thế nào? https://www.evn.com.vn/d/vi-VN/news/Nhan-thong-bao-no-tien-dien-xac-minh-the-nao-60-134-509453 — Cao
18. EVN, 27/09/2025: EVNSPC cảnh báo giả danh nhân viên điện lực lừa cài ứng dụng. https://evn.com.vn/d/vi-VN/news/EVNSPC-canh-bao-thu-doan-gia-danh-nhan-vien-dien-luc-lua-nguoi-dan-cai-ung-dung-de-chiem-doat-tien-ti-60-134-504904 — Cao
19. EVNNPC, 13/08/2024: Cảnh báo cuộc gọi mạo danh nhân viên điện lực thu tiền qua link, app giả. https://npc.com.vn/npc-va-khach-hang/canh-bao-cuoc-goi-mao-danh-nhan-vien-dien-luc-yeu-cau-cho-khach-hang-thanh-toan-tien-dien-qua-link-app-gia-mao-40483.html — Cao
20. EVN, 02/09/2026: Tổng đài EVN 1558 hỗ trợ khách hàng những dịch vụ gì? https://www.evn.com.vn/d/vi-VN/news/Tong-dai-EVN-1558-ho-tro-khach-hang-nhung-dich-vu-gi-60-3557-509462 — Cao
21. EVN, 15/08/2026: Chính thức đưa vào hoạt động tổng đài EVN 1558. https://www.evn.com.vn/d/vi-VN/news/Chinh-thuc-dua-vao-hoat-dong-so-dien-thoai-tong-dai-cham-soc-khach-hang-EVN-1558-tu-ngay-1582026-60-142-509261 — Cao
22. EVN, 31/12/2024: Cảnh giác chiêu "cài đặt ứng dụng điện lực mới". https://evn.com.vn/d/vi-VN/news/Khuyen-cao-nguoi-dan-canh-giac-truoc-chieu-tro-lua-dao-cai-dat-ung-dung-dien-luc-moi-60-134-500858 — Cao, **một phần đã hết đúng**
23. Kho ứng dụng EVN CSKH: https://apps.apple.com/vn/app/evn-cskh/id6754793134 · https://play.google.com/store/apps/details?id=com.evn.cskh.vn — Cao
24. Trang chủ EVNHCMC (1900 54 54 54) https://www.evnhcmc.vn/ và EVNCPC (1900 1909) https://www.cpc.vn/ — Cao
25. Cổng TTĐT Chính phủ, 04/07/2024 (dẫn cơ quan công an): Cảnh báo thủ đoạn "hỗ trợ" cài đặt sinh trắc học. https://xaydungchinhsach.chinhphu.vn/canh-bao-thu-doan-ho-tro-cai-dat-sinh-trac-hoc-de-lua-dao-chiem-doat-tai-san-119240704093912225.htm — TB
26. Cổng TTĐT Chính phủ, 24/08/2024: Mạo danh NHNN gửi link cập nhật sinh trắc học. https://xaydungchinhsach.chinhphu.vn/canh-bao-mao-danh-ngan-hang-nha-nuoc-gui-duong-link-cap-nhat-thong-tin-sinh-trac-hoc-de-lua-dao-119240824101239391.htm — Cao
27. Techcombank, 24/07/2024: Cảnh báo lợi dụng cập nhật sinh trắc học để lừa đảo. https://techcombank.com/thong-tin/thong-bao/canh-bao-loi-dung-cap-nhat-sinh-trac-hoc-de-lua-dao — Cao (cho Techcombank)
28. Thị trường Tài chính Tiền tệ, 10/09/2025 (dẫn Vụ Thanh toán NHNN): NHNN khuyến cáo cảnh giác lừa đảo trong lĩnh vực ngân hàng. https://thitruongtaichinhtiente.vn/ngan-hang-nha-nuoc-khuyen-cao-nguoi-dan-canh-giac-truoc-cac-hinh-thuc-lua-dao-trong-linh-vuc-ngan-hang-70273.html — TB
29. Cổng TTĐT Chính phủ, 20/07/2026: Hướng dẫn thanh toán lệ phí xét tuyển (ghi tổng đài Cổng Dịch vụ công 18001096). https://xaydungchinhsach.chinhphu.vn/huong-dan-thanh-toan-truc-tuyen-le-phi-xet-tuyen-dai-hoc-2026-119260716115111114.htm — Cao
30. Bộ Công an, 09/09/2026: Cảnh báo tin nhắn "phạt nguội" kèm link giả mạo. https://bocongan.gov.vn/bai-viet/canh-bao-thu-doan-gia-danh-co-quan-cong-an-gui-tin-nhan-phat-nguoi-kem-duong-link-gia-mao-de-lua-dao-chiem-doat-tai-san-1788945012 — Cao
31. Báo Chính phủ, 06/08/2025: CSGT không thông báo vi phạm qua điện thoại. https://baochinhphu.vn/csgt-khong-thong-bao-vi-pham-trat-tu-atgt-qua-dien-thoai-cong-bo-them-duong-day-nong-102250806184505248.htm — TB
32. Bộ Khoa học và Công nghệ, 10/08/2025: Bắt đối tượng dùng trạm BTS giả phát tin nhắn nộp phạt qua Cổng Dịch vụ công giả. https://mst.gov.vn/phat-hien-bat-giu-doi-tuong-nguoi-nuoc-ngoai-dung-tram-bts-gia-phat-tan-tin-nhan-lua-dao-nop-phat-vi-pham-giao-thong-qua-cong-dich-vu-cong-quoc-gia-gia-mao-197250810164549409.htm — Cao
33. Bưu điện Việt Nam, 25/04/2025: Giao hàng giả mạo, lừa đảo thật. https://vnpost.vn/vi/hoat-dong-nganh/giao-hang-gia-mao-lua-dao-that-canh-bao-tu-nhung-don-hang-chua-giao — Cao
34. Bưu điện Việt Nam, 14/07/2022: Cảnh báo mạo danh bưu tá, nhân viên EMS. https://vnpost.vn/vi/hoat-dong-nganh/canh-bao-hanh-vi-mao-danh-buu-tanhan-vien-ems-de-lua-dao-khach-hang — Cao, cũ
35. Kho ứng dụng My Vietnam Post Plus: https://apps.apple.com/vn/app/my-vietnam-post-plus/id1629841662 · https://play.google.com/store/apps/details?id=vn.vnpost.myvnp — Cao
36. EVN, 28/04/2016: Trung tâm chăm sóc khách hàng điện lực (danh sách tổng đài vùng). https://www.evn.com.vn/d/vi-VN/news/Trung-tam-cham-soc-khach-hang-dien-luc-60-144-17960 — Cao nhưng cũ, chỉ dùng để đối chiếu
