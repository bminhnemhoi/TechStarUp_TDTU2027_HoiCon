# R15 — Bảo vệ tự động khi bấm link: chặn ở tầng tên miền trên Android và iPhone

Ngày tra: 21/12/2026. Nghiên cứu trên tài liệu, đọc mã, và hai phép đo nhỏ trên dữ liệu thật (mục 6). **Chưa thử trên máy thật.**
Tin cậy: **Cao** = đã đọc tài liệu chính thức hoặc tự đo · **TB** = nguồn thứ ba, hoặc trang chính thức chỉ xem qua kết quả tìm kiếm · **Thấp** = suy luận, phải thử.
Giờ công là ước tính cho ba người có trợ lý AI, chưa có phép đo.

## 1. Kết luận

1. **Cách duy nhất vừa tự động, vừa không đọc tin nhắn, vừa không vi phạm luật dự án là chặn theo tên miền (DNS).**
   Bấm link trong Zalo, Messenger hay tin SMS thì máy phải hỏi DNS trước khi tải trang. Ta trả lời "không có" cho tên miền nằm trong sổ lừa đảo.
   Không cần Accessibility, Notification Listener, đọc SMS. Trình duyệt trong app Zalo, Messenger có đi qua DNS hệ thống không: **Thấp, phải thử** (mục 10).
2. **Android: thêm vào app Lính gác một VpnService chỉ lọc DNS, chạy hẳn trên máy.** Sổ tên miền tải về máy, so khớp trên máy. Không máy chủ nào thấy người dùng mở trang gì.
   Google Play cho phép nhóm "Device security apps (… firewall)", kèm tờ khai, hai video và màn công bố riêng [1] (Cao). Công sức 2–3 tuần làm và 1–2 tuần chờ duyệt (ước tính).
   Lính gác đã có quyền mở màn hình từ nền (`SYSTEM_ALERT_WINDOW`, mục BAL [4]) nên hiện được **màn chặn của ta**, không chỉ lỗi trình duyệt.
3. **iPhone: không lọc được trên máy nếu không viết app gốc** (cần máy Mac, 99 USD/năm; VPN trên App Store chỉ cho tài khoản tổ chức [15]).
   Làm được ngay, không cần Mac: **hồ sơ DNS mã hóa (.mobileconfig) cài từ Safari**, không cần máy giám sát [10] (Cao). Nhưng khi đó **máy chủ DNS thấy mọi tên miền iPhone mở**.
   - Trỏ về Cloudflare 1.1.1.2: 0 đồng, 0 vận hành. Đo 21/12: chặn **69%** tên miền lừa đảo còn sống lấy ngẫu nhiên từ sổ của ta, nhưng chỉ **22%** tên `.vn`; Quad9 chặn 8% và 3% (mục 6).
   - Trỏ về máy chủ DNS của ta: phủ đủ sổ 404.184 tên, nhưng ta giữ lịch sử duyệt web của người dùng trong bộ nhớ, và **máy chủ sập có thể làm iPhone mất mạng** (Thấp, phải thử).
   - Chặn ở DNS thì iPhone chỉ hiện "không tìm thấy máy chủ", **không có nút "vẫn tiếp tục"**. Lệch luật 4 của dự án; cần chủ dự án quyết (mục 9, ý 2).
4. **Điểm yếu lớn nhất là dữ liệu, không phải kỹ thuật.** Sổ 404.184 tên gần như toàn tên miền lừa đảo quốc tế. Đo 21/12 (Cao):
   - Phishing.Database: 393.272 tên, chỉ **538 tên `.vn`**; cập nhật hằng ngày (bản V.2026-12-20.09) [26].
   - Chống Lừa Đảo (bản sao trên GitHub): 34.370 tên, 908 tên `.vn`; **dữ liệu cập nhật lần cuối 16/05/2024** [25]. Nguồn API gốc ngừng từ 03/05/2025 [27].
   - Hai nguồn chỉ trùng 118 tên.
   Chặn tự động mà sổ không có tên miền lừa người Việt hôm nay thì không bảo vệ được người Việt. **Chỉ được hứa "chặn link nằm trong danh sách lừa đảo", không hứa "chặn link lừa đảo".**
5. **Không làm:** app kiểm link làm trình duyệt mặc định (Apple cấm chuyển hướng [13]; Zalo, Messenger mở link bằng trình duyệt riêng nên lọt), Safari content blocker (chỉ Safari [14]), Google Safe Browsing API (cấm dùng thương mại [19]), chứng chỉ gốc để hiện trang chặn HTTPS, bộ lọc URL iOS 26 trong năm nay (cần máy chủ PIR, cổng OHTTP và Apple duyệt [11]).

## 2. Các cách chặn tự động

| Cách | Nền tảng | Phủ link mở trong Zalo, Messenger | Ai thấy tên miền người dùng mở | Người dùng thấy gì khi bị chặn | Điều kiện | Công sức | Tin cậy |
|---|---|---|---|---|---|---|---|
| **VpnService lọc DNS trên máy** | Android 10+ (Lính gác minSdk 29) | Mọi app dùng DNS hệ thống; app tự gọi DoH thì lọt | **Chỉ máy người dùng** | Màn chặn của ta + thông báo | Tờ khai VpnService, 2 video ≤ 90 s, màn công bố riêng [1]; FGS `systemExempted` cho app VPN [3]; chỉ một VPN chạy một lúc [2] | 2–3 tuần + duyệt | Cao (chính sách), Thấp (Zalo) |
| Private DNS trỏ về máy chủ DoT của ta | Android 9+ [5] | Như trên | Máy chủ ta: IP + tên miền | Lỗi trình duyệt | Người dùng tự gõ tên máy chủ trong Cài đặt; app thường không tự đặt được, chỉ app quản trị thiết bị (device owner) [6] | 2–4 ngày máy chủ | Cao |
| **Hồ sơ DNS mã hóa .mobileconfig (DoH)** | iOS 14+ | Như trên; iCloud Private Relay có thể lấn (TB [17]) | Nhà cung cấp DNS | "Safari không tìm thấy máy chủ" | Cài từ Safari, không cần giám sát [10]; hồ sơ chưa ký hiện "Chưa xác minh" | 0,5–1 ngày (máy chủ có sẵn); 3–5 ngày (máy chủ riêng) | Cao (cài), Thấp (Zalo) |
| `NEDNSSettingsManager` trong app gốc | iOS 14+ [9] | Như hồ sơ | Nhà cung cấp DNS | Như hồ sơ | Mac, 99 USD; người dùng tự bật trong Cài đặt [9] | 2–3 tuần | Cao |
| VPN cục bộ lọc DNS trên iPhone | iOS | Như Android | Chỉ máy | Lỗi + thông báo | App VPN chỉ cho **tài khoản tổ chức** [15]; "parental control, content blocking, and security apps… from approved providers" [15] | 3–5 tuần | Cao (điều khoản) |
| Bộ lọc URL (`NEURLFilterManager`) | iOS 26 [11]; iPhone 11 Pro Max lên được iOS 26 [18] | WebKit và URLSession tự động; app khác phải tự gọi [11] | Không ai: Bloom filter trên máy, tra PIR qua relay OHTTP của Apple [11] | "trình duyệt báo lỗi" [11] | Máy chủ PIR, Privacy Pass, cổng OHTTP; **phải xin Apple duyệt trước khi phát hành** [11] | 4–8 tuần | Cao (tài liệu), Thấp (công sức) |
| Safari content blocker | iOS | **Không** | Không ai | Trang không tải | Chỉ áp cho Safari [14] | 3–5 ngày | Cao |
| App làm trình duyệt mặc định rồi chuyển tiếp | iOS, Android | **Không**: app chat mở link bằng trình duyệt riêng (Thấp) | Ta | Trang của ta | iOS: phải "navigate directly… render the expected web content"; app chuyển hướng không đạt [13] | — | Cao (iOS) |
| Đọc link từ thông báo, màn hình | Android | Có | — | — | **Cấm** trong dự án (Accessibility, Notification Listener) | — | — |

Ghi chú:
- Lớp có sẵn: Android WebView bật Safe Browsing mặc định từ WebView 66 và tự hiện trang cảnh báo [8] (TB). Ta không thay lớp này; ta thêm danh sách cho người Việt.
- Trang chặn HTTPS bằng DNS cần cài chứng chỉ gốc vào máy [24] (TB). Lộ khóa chứng chỉ là giả được mọi trang. **Không làm.**

## 3. Thiết kế đề xuất cho Android

Một `VpnService` trong Lính gác, chỉ định tuyến **một địa chỉ DNS giả** vào giao diện ảo. Gói tin khác đi thẳng, không qua app.
1. Đọc gói DNS từ giao diện ảo. Lấy tên miền, tra lần lượt `a.b.c.com`, `b.c.com`, `c.com`; bỏ hậu tố công cộng, nền tảng dùng chung, sổ trang chính thức. Dùng lại đúng quy tắc của `safepause/engine/urls.py` (`blockable`, `candidates`, `SHARED_HOSTS`, `USER_SUBDOMAINS`).
2. Khớp sổ ⇒ trả `NXDOMAIN` ngay; ghi một sự kiện **chỉ trên máy** (tên miền đã bị liệt kê, giờ); mở màn chặn (mục 5).
3. Không khớp ⇒ chuyển tiếp lên DNS mã hóa (DoT/DoH) qua socket được `protect()`. Lý do: Play yêu cầu "encrypt the data from the device to the VPN tunnel endpoint" [1]; mã hóa luôn đoạn ra ngoài để khỏi tranh cãi (Thấp: cách Play hiểu với VPN cục bộ).
4. **Không ghi, không log, không gửi** tên miền không bị chặn, kể cả logcat. Test hợp đồng kiểm điều này.
5. Sổ trên máy: 8 byte đầu của SHA-256 mỗi tên miền, sắp xếp, tìm nhị phân. 427.524 tên ⇒ khoảng 3,4 MB, không cần giải nén.
   Bộ lọc Bloom 1% chỉ 500 KB nhưng báo nhầm 1% số tên miền lạ: **không được dùng một mình để chặn** (Cao, tự tính).
   Cập nhật bằng phần chênh lệch mỗi ngày, theo cùng mẫu `/v1/threat-list` + `ThreatSyncer` đã có (spec 026, ADR-011).
6. Bị tắt ngầm thì không ai biết: thêm cờ `vpn_active` vào heartbeat `permission_state` (đã có trường).
7. Tự phát hiện bị lách: Private DNS đặt tên máy chủ thì DNS đi DoT thẳng ra ngoài, không qua địa chỉ giả. Android cho biết qua `LinkProperties.isPrivateDnsActive()` [5]; hiện lời nhắc cho con cháu.

Chi phí pin: chỉ có số tự báo của người dùng app tương tự, 1–2% ở chế độ chỉ DNS [7] (Thấp). Phải đo.
Rủi ro: chiếm chỗ VPN duy nhất [2], người đang dùng VPN khác phải chọn; Chrome đặt "DNS bảo mật" tùy chỉnh có thể lách (Thấp); HyperOS, ColorOS có thể giết dịch vụ.

Việc phải làm theo luật dự án: thêm mục đích đồng ý mới (`link_shield`, skill `consent-copy`, luật 7); sửa `PLAY-POLICY.md`, `PRIVACY-DPIA.md`; màn công bố riêng đúng sáu yêu cầu của Play [1]; ADR mới vì đây là quyền nhạy cảm mới.

## 4. Quyền riêng tư

DNS chính là lịch sử duyệt web. So bốn cách:

| Cách | Máy chủ biết gì | Kích thước trên máy | Chi phí | Nhận xét |
|---|---|---|---|---|
| **Lọc trên máy, sổ tải về** | Không biết gì, chỉ biết máy tải bản sổ nào | ~3,4 MB | Băng thông tải sổ | Tốt nhất cho Android. Sổ là dữ liệu công khai, không cần giấu |
| Tra theo tiền tố băm (kiểu Safe Browsing v5) | Tiền tố 4 byte khi máy có ứng viên [20] | Tiền tố 1,7 MB (đo) | Một máy chủ tra cứu | Đáng làm khi sổ cần giữ kín (ví dụ báo cáo cộng đồng chưa công bố). Sổ của ta công khai nên chưa cần |
| Máy chủ DNS của ta, không ghi log | Mọi tên miền + IP, trong bộ nhớ | 0 | VPS, giám sát, hai máy để dự phòng | Chỉ có cách này cho iPhone nếu muốn dùng sổ của ta |
| DNS bên thứ ba (Cloudflare, Quad9) | Bên thứ ba thấy; Cloudflare xóa log trong 25 giờ, cắt bớt IP [22] | 0 | 0 | Cloudflare không nói rõ cam kết log áp cho bản Families [22] (Cao: không thấy câu đó) |

**Google Safe Browsing và Web Risk**
- Safe Browsing API: "you may not use the Safe Browsing API for commercial purposes" nếu không có thỏa thuận riêng; cảnh báo phải ghi nguồn Google và nói rõ không bảo đảm chính xác [19] (Cao). SafePause có gói trả phí ⇒ **không dùng**.
- Web Risk (thương mại): `uris.search` miễn phí 100.000 lượt/tháng rồi 0,50 USD/1.000 lượt, nhưng gửi URL thô; tải danh sách băm (`computeDiff`) miễn phí; xác nhận bằng `hashes.search` **50 USD/1.000 lượt** [21] (Cao). Dùng được làm lớp hai trên Android khi có pháp nhân: chỉ gọi khi máy có tiền tố trùng.

**Luật 91/2025/QH15** (đã phân tích ở R12 mục 2):
- Log DNS gắn với IP hoặc tài khoản là dữ liệu cá nhân (TB, suy từ định nghĩa; cần luật sư). Lọc trên máy thì ta **không xử lý** dữ liệu này.
- Ưu đãi chưa áp một số điều cho doanh nghiệp khởi nghiệp không áp khi xử lý dữ liệu nhạy cảm hoặc từ 100.000 người (Nghị định 356/2025, qua `notes/09`, TB). Máy chủ DNS cho nhiều người là đúng loại hoạt động dễ chạm ngưỡng.
- Hướng người dùng sang DNS ở nước ngoài có phải là ta chuyển dữ liệu ra nước ngoài không: **chưa rõ** (Thấp). Người dùng tự chọn nhà cung cấp thì nhẹ hơn ta vận hành.

## 5. Màn chặn cho người lớn tuổi

**Android (màn của Lính gác, theo luật 15: chữ ≥ 20sp, vùng chạm ≥ 64dp, ≤ 2 hành động chính, tự đọc to):**

> **Khoan đã. Trang này có trong danh sách lừa đảo.**
> Bác vừa bấm một đường link. SafePause đã tạm chặn trang này để bác không mất tiền hay mật khẩu.
> Nguồn: Phishing.Database, cập nhật 20/12/2026.
> [ **Quay lại** ]  [ Hỏi con cháu ]
> Bác chắc chắn trang này an toàn? *Giữ 3 giây để mở* · *Báo chặn nhầm*

- Không bao giờ nói "trang này an toàn" với tên miền không có trong sổ. Không có lỗi DNS nào hiện chữ "an toàn".
- "Giữ 3 giây để mở": cho tên miền đó đi qua 60 phút trên máy này, ghi lại trên máy (luật 4). Người dùng bấm lại link. Trình duyệt có lưu lỗi cũ không: phải thử.
- "Báo chặn nhầm": gửi tên miền (dữ liệu công khai) vào `sp_reports` loại `wrong_verdict`, không kèm định danh. Không tự gỡ khỏi sổ; người duyệt quyết.
- "Hỏi con cháu": dùng lại luồng `/x/<token>` của spec 060; chỉ gửi khi đã có đồng ý báo người thân.
- Không có LLM, không có mạng trên đường chặn (luật 4, 5). Màn hiện từ nền nhờ quyền "Hiển thị trên ứng dụng khác" Lính gác đã xin; `VpnService` không nằm trong danh sách ngoại lệ BAL [4] (Cao), thiếu quyền đó thì chỉ còn thông báo.

**iPhone với hồ sơ DNS:** chỉ có lỗi của Safari hoặc trình duyệt trong Zalo. Phải dặn trước, in thẻ trong hộp: "Bấm link mà máy báo **không tìm thấy máy chủ**: dừng lại, đừng thử mạng khác. Mở SafePause hỏi." Kẻ gian có thể bảo "tắt wifi thử lại": chặn bằng DNS mã hóa vẫn giữ trên 4G (Thấp, phải thử).

**Báo nhầm và độ tươi**
- Đã có trong mã: bỏ hậu tố công cộng, danh sách nền tảng dùng chung (`SHARED_HOSTS`), khớp dài hơn thắng, bằng nhau thì sổ chính thức thắng (`urls.py`). Nạp lại thì tên miền biến mất được đánh dấu `active = false` (`threat_domains.py`).
- Phishing.Database tươi theo ngày [26]. Phần Chống Lừa Đảo cũ 31 tháng: nhiều tên đã chết hoặc **đã đổi chủ**. Chặn một tên miền đã đổi chủ là chặn nhầm người vô tội.
  Đề xuất: chỉ chặn tự động tên miền thấy trong nguồn ≤ 90 ngày; tên cũ hơn chỉ cảnh báo khi người dùng tự kiểm (Thấp: ngưỡng 90 ngày là đề xuất, chưa đo).
- Tuổi tên miền (RDAP) **không dùng trên đường DNS**: mỗi lần tra lộ tên miền cho máy chủ RDAP, và chậm (`RDAP_TIMEOUT_S = 1.5`). Giữ cho kiểm tay như hiện nay.

## 6. Hai phép đo ngày 21/12/2026

**Đo 1: độ tươi và độ phủ Việt Nam của hai nguồn** (Cao, tải về ngày 21/12, đếm bằng Python):

| Nguồn | Dòng | Tên máy | Tên `.vn` | Dữ liệu mới nhất | Giấy phép |
|---|---|---|---|---|---|
| Phishing.Database `phishing-domains-ACTIVE.txt` | 393.366 | 393.272 | 538 | 20/12/2026 | Mã MIT; dữ liệu không ghi giấy phép riêng, chỉ ghi "free and open-source" [26] |
| ChongLuaDao-Phishing-Blocklist `urls.txt` | 34.467 | 34.370 | 908 | **16/05/2024** | BSD-3-Clause cho kho; dữ liệu do Chống Lừa Đảo biên soạn, kho tự ghi "(Defunct)" [25] |

Hợp hai nguồn: 427.524 tên; nén gzip 3,8 MB. Sổ trong DB còn 404.184 tên sau khi lọc nền tảng dùng chung và sổ chính thức.
Bản `vn-badsite-filter` dùng cùng nguồn Chống Lừa Đảo ghi dữ liệu là CC0 và đã ngừng ngày 03/05/2025 vì nguồn gốc ngừng [27].
**Mã chưa ghi giấy phép dữ liệu ở đâu** (`THREAT_SOURCES` chỉ có tên và địa chỉ). Nên ghi vào `/v2/admin/data-sources`.

**Đo 2: Cloudflare 1.1.1.2 và Quad9 chặn được bao nhiêu tên trong sổ của ta** (Cao cho mẫu này; mẫu ngẫu nhiên, hạt giống 20261221):
Cách đo: tên còn phân giải được qua 1.1.1.1 mới tính. Cloudflare tính là chặn khi 1.1.1.2 trả `0.0.0.0` hoặc lỗi. Quad9 tính là chặn khi 9.9.9.9 trả `NXDOMAIN` mà 9.9.9.10 (không lọc) vẫn trả địa chỉ.

| Mẫu | Lấy | Còn phân giải | Cloudflare 1.1.1.2 chặn | Quad9 chặn | Ít nhất một bên chặn |
|---|---|---|---|---|---|
| Phishing.Database, ngẫu nhiên | 400 | 207 (52%) | **142/207 = 69%** [62–75] | 16/207 = 8% [5–12] | 143/207 = 69% |
| Phishing.Database, chỉ `.vn` | 300 | 89 (30%) | **20/89 = 22%** [15–32] | 3/89 = 3% [1–9] | 20/89 = 22% |
| Chống Lừa Đảo, ngẫu nhiên | 300 | 45 (15%) | 4/45 = 9% [4–21] | 1/45 = 2% [0–12] | 5/45 = 11% |

Ngoặc vuông: khoảng tin cậy Wilson 95%. Lỗi mạng: 1 lượt trên cả ba mẫu.

Ý nghĩa:
- Với tên miền lừa đảo quốc tế, Cloudflare 1.1.1.2 đã chặn khoảng 7/10. Hồ sơ DNS Cloudflare cho iPhone có giá trị thật, gần như miễn phí.
- Với tên `.vn`, Cloudflare chỉ chặn khoảng 1/5, Quad9 gần như không. **Đây là khoảng trống SafePause có thể lấp**, với điều kiện có dữ liệu Việt tươi.
- 85% tên trong phần Chống Lừa Đảo không còn phân giải. Phần còn sống có thể đã đổi chủ. **Không nên chặn tự động theo phần dữ liệu này.**
- Giới hạn của phép đo: đuôi `.vn` chỉ là phép xấp xỉ cho "nhắm người Việt"; nhiều trang lừa người Việt dùng `.com`, `.top`. "Còn phân giải" không có nghĩa trang còn lừa đảo. Đo một lần từ một máy ở Việt Nam. Mã đo nằm ngoài kho, chạy lại được trong 5 phút.

## 7. Sản phẩm sẵn có

| Bên | Làm gì | Riêng tư | Ta khác gì | Hợp tác |
|---|---|---|---|---|
| Chống Lừa Đảo (chongluadao.vn) | Doanh nghiệp xã hội, phi lợi nhuận; app PWA, tiện ích trình duyệt, chatbot trên Zalo; trang tải còn hướng dẫn hồ sơ DNS của dns0.eu cho iPhone [28] (TB) | — | Ta có lớp người thân và khoảng dừng khi mở app ngân hàng | **Ưu tiên số 1**: xin nguồn dữ liệu còn sống. dns0.eu đã đóng cửa 10/2025 [29] (TB) nên hướng dẫn iPhone của họ đang hỏng (Thấp, chưa mở thử) |
| nTrust (Hiệp hội An ninh mạng quốc gia) | Tự nhập số, link, tài khoản, mã QR để kiểm; báo chí nói gửi mã băm [30] (TB) | Băm | Cùng kiểu "tự dán" như `/app` của ta | Hỏi nguồn dữ liệu; chưa thấy API công khai |
| Cục An toàn thông tin, NCSC | Đã ngăn chặn 3.170 website lừa đảo tính tới 06/2024 [31] (TB); danh sách công khai ở alert.khonggianmang.vn [32] (TB; trang không mở được từ máy này ngày 21/12) | Chặn ở DNS nhà mạng: cơ chế chưa đọc văn bản gốc (Thấp) | **Người dùng chuyển sang DNS mã hóa (của ta hay Cloudflare) có thể mất lớp chặn của nhà mạng** (Thấp). Sổ của ta phải nạp danh sách này | Xin nguồn; Tín nhiệm mạng cho sổ trang chính thức |
| Cloudflare 1.1.1.1 for Families | 1.1.1.2 chặn mã độc; 1.1.1.3 thêm nội dung người lớn; DoH `security.cloudflare-dns.com` [22] | Log xóa trong 25 giờ (resolver công cộng) [22] | Không có dữ liệu Việt riêng | Chưa tìm thấy kênh nhận danh sách (Thấp) |
| Quad9 | Miễn phí, phi lợi nhuận; đối tác tình báo đe dọa góp danh sách, nhận lại thống kê đã bỏ IP [23] (TB) | Không biết người dùng là ai [23] (TB) | Như trên | **Kênh thật**: góp sổ Việt đã duyệt thì mọi người dùng Quad9 được bảo vệ |
| NextDNS | Miễn phí 300.000 truy vấn/tháng, quá thì hết lọc; Pro 1,99 USD/tháng [16] (TB) | Log bật theo cấu hình, chọn nơi lưu [16] (TB) | Người dùng phải tự cấu hình | Không cần |
| Google (Chrome, Android WebView, Safari) | Safe Browsing có sẵn [8] | — | Không riêng cho Việt Nam | Lớp sẵn có, không trùng |
| Zalo | Báo Lao Động có tiêu đề "Zalo siết chặn link độc" [33] | — | — | **Thấp**: chưa đọc được nội dung. Phải thử bằng link mẫu |

## 8. Làm ngay / Làm sau / Không làm

| | Việc | Công sức | Lý do |
|---|---|---|---|
| **Làm ngay** (22/12–07/01) | Ghi giấy phép và ngày dữ liệu mới nhất của từng nguồn vào `/v2/admin/data-sources`; hiện "Chống Lừa Đảo, dữ liệu tới 05/2024" thay vì ngày nạp | 2–3 giờ | Nêu nguồn đúng sự thật (SC-6) |
| | Lịch nạp Phishing.Database hằng ngày | 2–4 giờ | Nguồn duy nhất còn tươi |
| | Gửi thư cho Chống Lừa Đảo xin nguồn dữ liệu; tìm cách lấy danh sách NCSC | 1 giờ + chờ | Không có dữ liệu Việt thì chặn tự động vô nghĩa với người Việt |
| | Trang `/cai-dat` thêm hồ sơ DNS .mobileconfig trỏ Cloudflare 1.1.1.2 cho iPhone, ghi rõ "chặn danh sách của Cloudflare, chưa phải của SafePause" | 0,5–1 ngày | Không cần Mac, không giữ dữ liệu ai |
| | Thử trên iPhone 11 Pro Max: mục 10, ý 1–4 | 2–3 giờ | Quyết định có nói "chặn trong Zalo" hay không |
| | Spike VpnService lọc DNS trên máy ảo API 34, 36 | 3–5 ngày | Kiểm cách làm trước khi xin Play |
| **Làm sau** (01–06/2027) | VpnService vào bản phát hành Lính gác + tờ khai Play + 2 video | 2–3 tuần + duyệt | Cần spike, đồng ý mới, ADR |
| | Máy chủ DoH của ta cho iPhone, không log, hai máy | 1–2 tuần + vận hành | Chỉ khi có chính sách không log, giám sát, và người thật đồng ý |
| | Đăng ký đối tác dữ liệu với Quad9 khi có sổ Việt đã duyệt | 1–2 ngày | Phủ người không cài SafePause |
| | Web Risk làm lớp hai trên Android | 3–5 ngày | Cần pháp nhân, tài khoản trả phí |
| | Bộ lọc URL iOS 26 | 4–8 tuần | Cần Mac, máy chủ PIR, Apple duyệt OHTTP; xét lại H2/2027 |
| **Không làm** | App trình duyệt mặc định để chuyển tiếp | — | Apple cấm [13]; lọt trình duyệt trong app chat |
| | Safari content blocker | — | Chỉ Safari [14] |
| | Safe Browsing API | — | Cấm thương mại [19] |
| | Cài chứng chỉ gốc để hiện trang chặn HTTPS | — | Rủi ro giả mạo mọi trang [24] |
| | Chặn chỉ bằng Bloom filter | — | 1% báo nhầm |
| | Tra RDAP trên đường DNS; ghi log truy vấn DNS | — | Lộ dữ liệu, chậm |
| | Đọc link qua Accessibility, thông báo, SMS | — | Cấm (luật 3) |

## 9. Cần chủ dự án quyết

1. **Thêm VpnService vào Lính gác?** Nó thấy mọi tên miền trên máy (chỉ trên máy). Đúng chữ luật 3, nhưng là quyền nhạy cảm mới, cần ADR, đồng ý mới, tờ khai Play. Đề xuất: làm spike, quyết sau khi có số đo pin và Zalo.
2. **Chặn không có nút "vẫn tiếp tục" trên iPhone** (hồ sơ DNS) có chấp nhận không? Lối thoát duy nhất là tắt DNS trong Cài đặt. Đề xuất: chấp nhận cho danh sách của Cloudflare; với sổ của ta chỉ chặn tên miền tươi ≤ 90 ngày.
3. **Có vận hành máy chủ DNS thấy lịch sử duyệt web của người dùng không.** Đề xuất: chưa, cho tới khi có chính sách không log, hai máy chủ và luật sư xem.
4. **Câu hứa ngoài gian:** "SafePause chặn link nằm trong danh sách lừa đảo", không nói "chặn link lừa đảo".
5. **Ai liên hệ Chống Lừa Đảo, Quad9**, và có công bố sổ đã duyệt dưới giấy phép mở không.
6. **Tài khoản Apple Developer cá nhân hay tổ chức:** app VPN và một số loại app bảo mật chỉ cho tổ chức [15].

## 10. Phải thử trên máy thật

1. iPhone 11 Pro Max cài hồ sơ DoH Cloudflare 1.1.1.2. Gửi qua Zalo một tên miền đo được là bị chặn. Bấm trong Zalo, trong Messenger, trong Safari. Chụp màn lỗi.
2. Bật iCloud Private Relay: hồ sơ DNS còn thắng không [17].
3. Máy chủ DoH không trả lời: iPhone mất mạng hay quay về DNS thường.
4. Tắt Wi-Fi, dùng 4G: còn chặn không.
5. Android (máy ảo rồi máy thật Samsung, Xiaomi): VpnService chỉ DNS; link trong Zalo, Messenger, Chrome; Chrome "DNS bảo mật" tùy chỉnh; Private DNS chế độ tên máy chủ.
6. Pin 24 giờ có và không có VpnService; HyperOS có giết dịch vụ không.
7. Màn chặn mở từ nền khi đang ở Zalo, API 34 và 36.
8. Sau "giữ 3 giây để mở", bấm lại link có vào ngay không, hay trình duyệt giữ lỗi cũ.

**Trình diễn trung thực ở gian** (chỉ sau khi ý 1 đạt):
- Dùng **tên miền hư cấu của đội** đưa vào danh sách chặn riêng cho máy trình diễn, cờ `is_demo`, gỡ sau 25/12 (luật 8). Không dùng trang lừa đảo đang sống.
  Muốn chặn tên hư cấu thì phải là máy chủ DoH của ta, chỉ phục vụ máy trình diễn. Không có máy chủ đó thì dùng một tên đã đo là Cloudflare chặn, chỉ cho xem lỗi, không mở trang.
- Kịch bản 60 giây: Tiến gửi link qua Zalo → chủ dự án bấm trên iPhone → trình duyệt trong Zalo báo không tìm thấy máy chủ → giải thích: "Máy hỏi tên trang trước khi mở; trang có trong danh sách thì không mở được."
- Nói luôn giới hạn: gửi một link hư cấu **chưa có** trong danh sách → mở được → "Link mới tinh thì danh sách chưa bắt. Vì vậy còn khoảng dừng khi mở app ngân hàng, và nút hỏi con cháu."
- Android: chưa có VpnService ngày 22–25/12. Chỉ nói "đang làm", không trình diễn.

## Nguồn

1. Google Play, VpnService: https://support.google.com/googleplay/android-developer/answer/12564964 (Cao)
2. Android `VpnService`: https://developer.android.com/reference/android/net/VpnService (Cao)
3. Android, loại dịch vụ tiền cảnh: https://developer.android.com/develop/background-work/services/fgs/service-types (Cao)
4. Android, mở activity từ nền: https://developer.android.com/guide/components/activities/background-starts (Cao)
5. Android Developers Blog, DNS over TLS trong Android P: https://android-developers.googleblog.com/2018/04/dns-over-tls-support-in-android-p.html (Cao)
6. `setGlobalPrivateDnsModeSpecifiedHost` chỉ cho device owner: mã AOSP https://gitlab.e.foundation/e/os/android_frameworks_base/-/commit/5cb1e8e636fb35dc0e878029267d109d2398652a · https://developer.android.com/reference/android/app/admin/DevicePolicyManager (TB)
7. Pin: https://reddit.rtrace.io/r/rethinkdns/comments/13kcdfy/battery_drainissues · https://forum.fairphone.com/t/how-does-personaldnsfilter-affect-battery-life/79395 · Private DNS với VPN: https://discuss.grapheneos.org/d/7036-private-dns/10 (Thấp)
8. Safe Browsing trong Android WebView: https://chromium.googlesource.com/chromium/src/+/77.0.3865.75/android_webview/browser/safe_browsing/ · https://developer.android.com/guide/webapps/managing-webview (TB)
9. `NEDNSSettingsManager`: https://developer.apple.com/documentation/networkextension/nednssettingsmanager (Cao)
10. Apple Platform Deployment, lọc nội dung và DNS mã hóa: https://support.apple.com/guide/deployment/filter-content-dep1129ff8d2/web (Cao)
11. Bộ lọc URL iOS 26: https://developer.apple.com/documentation/networkextension/filtering-traffic-by-url · WWDC25 phiên 234: https://developer.apple.com/videos/play/wwdc2025/234/ (Cao). Tài liệu triển khai ghi "cấu hình qua MDM cần máy giám sát"; WWDC nói dùng được trên máy không quản lý
12. Eric Lawrence về bộ lọc URL: https://textslashplain.com/2025/06/10/apple-url-filter-api/ (TB)
13. Apple, trình duyệt mặc định: https://developer.apple.com/documentation/xcode/preparing-your-app-to-be-the-default-browser (Cao)
14. Safari content blocker: https://developer.apple.com/documentation/safariservices/creating-a-content-blocker (Cao)
15. App Review Guidelines 5.4, 5.5: https://developer.apple.com/app-store/review/guidelines/ (Cao)
16. NextDNS: https://apple.nextdns.io/ · https://help.nextdns.io/t/p8hmvaw/what-happens-after-300k-queries · giá: https://www.techradar.com/reviews/nextdns (TB)
17. iCloud Private Relay và DNS: https://developer.apple.com/forums/thread/710291 (TB) · https://discuss.privacyguides.net/t/ios-dns-profile-private-dns-icloud-private-relay-domains-not-blocked/32894 (Thấp)
18. iOS 26 hỗ trợ iPhone 11 trở lên: https://www.macrumors.com/2025/06/09/ios-26-supports-iphone-11-and-newer/ (TB)
19. Điều khoản Safe Browsing: https://developers.google.com/safe-browsing/terms (Cao)
20. Safe Browsing API v5: https://developers.google.com/safe-browsing/reference (Cao)
21. Giá Web Risk: https://cloud.google.com/web-risk/pricing (Cao)
22. Cloudflare resolver, quyền riêng tư: https://developers.cloudflare.com/1.1.1.1/privacy/public-dns-resolver/ (Cao) · cài đặt Families: https://developers.cloudflare.com/1.1.1.1/setup/ (TB)
23. Quad9: https://quad9.net/news/blog/how-quad9-handles-your-data-2025/ · https://quad9.net/about/partners/ (TB)
24. NextDNS, trang chặn HTTPS cần chứng chỉ gốc: https://help.nextdns.io/t/g9hmv0a/how-to-install-and-trust-nextdns-root-ca (TB)
25. https://github.com/elliotwutingfeng/ChongLuaDao-Phishing-Blocklist — ngày commit "update blocklist" cuối đọc qua GitHub API ngày 21/12 (Cao)
26. https://github.com/Phishing-Database/Phishing.Database (Cao)
27. https://git.nixnet.services/curben/vn-badsite-filter (Cao)
28. https://chongluadao.vn/en/download (TB) · https://flashstart.com/case-study/antiphishing-chongluadao/ (TB)
29. dns0.eu đóng cửa: https://www.techzine.eu/news/privacy-compliance/135590/dns0-eu-shuts-down-due-to-lack-of-funds (TB)
30. nTrust: https://nhandan.vn/ocop/hiep-hoi-an-ninh-mang-quoc-gia-ra-mat-phan-mem-phong-chong-lua-dao-ntrust-post821748.html (TB)
31. 3.170 website lừa đảo bị ngăn chặn tới 06/2024: https://lsvn.vn/ba-o-ve-gan-11-trieu-nguoi-dan-khoi-website-lu-a-da-o-vi-pha-m-pha-p-lua-t-1722180839.html (TB)
32. NCSC, danh sách website lừa đảo: https://khonggianmang.vn/uploads/2025_CBT_04_ac4a04655d.pdf (TB)
33. https://news.laodong.vn/xa-hoi/zalo-siet-chan-link-doc-canh-bao-nguoi-dung-1620393.ldo (Thấp: chỉ đọc được tiêu đề)

Nội bộ: `R12-lua-dao-qua-so-dien-thoai.md` (Luật 91), `R13-kenh-gan-vao-thiet-bi.md`, `notes/09_agentic_ai_tech_feasibility.md` (Nghị định 356),
`backend/src/hoicon/safepause/engine/urls.py`, `backend/src/hoicon/ops/threat_domains.py`, `docs/PLAY-POLICY.md`, ADR-011.
