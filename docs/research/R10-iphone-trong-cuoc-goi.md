# R10 — iPhone: khi có cuộc gọi lạ và trong lúc đang nghe, phần mềm làm được gì?

Ngày tra: 21/12/2026. Máy đích: iPhone 11 Pro Max (chạy được iOS 27 [1]). Chỉ nghiên cứu tài liệu, **chưa thử trên máy thật**.
Phần gõ lưng máy, tự động hóa mở app ngân hàng và thông báo đẩy nằm ở `R6-iphone-dung-luc.md`.

Độ tin cậy: **Cao** = đã đọc tài liệu chính thức. **TB** = nguồn kỹ thuật hoặc diễn đàn đã đọc. **Thấp** = suy luận, phải thử trên máy.

## 1. Kết luận

1. **Lúc chuông reo, SafePause không tự bật lên được và không thấy số gọi đến.** Không có cách nào quanh điều này trên iOS.
2. **Nhưng iPhone cho biết "đang có cuộc gọi hay không".** Vì vậy chuỗi của bản Android, *đang nghe máy rồi mở app ngân hàng thì dừng lại hỏi*, có khả năng làm được trên iPhone. Cách nhanh nhất không cần viết app: tự động hóa khi mở app ngân hàng, cộng thao tác **Is Call Active** của app miễn phí Actions.
3. **Trong cuộc gọi, người dùng gọi SafePause bằng một chạm**: nút nổi AssistiveTouch, gõ lưng máy, hoặc nút trong Trung tâm điều khiển.
4. **iOS 27 có Trust Insights**: Apple tự chấm nguy cơ "người dùng đang bị xúi giục" và trả mức rủi ro cho app hỏi. Đây vừa là đối thủ, vừa là tín hiệu nên dùng ở bản app gốc.
5. **Không cần máy Mac để có app gốc đầu tiên.** Đặc tả 060 mục 3 ghi "cần máy Mac": nên sửa.

## 2. Kịch bản đề xuất: kẻ gian gọi điện cho người dùng iPhone

| Lúc | Điều xảy ra | SafePause làm gì | Tự động? |
|---|---|---|---|
| Trước cuộc gọi | Cài đặt một lần, có người nhà giúp | Hướng dẫn bật nút nổi và tự động hóa cho app ngân hàng | — |
| Chuông reo | iOS hiện số | Không làm gì được. Nói thẳng điều này | Không |
| Đang nghe, thấy nghi | Chạm nút nổi | Menu ngay trên máy: "Người gọi đang bảo bác làm gì?" → *Chuyển tiền* · *Đọc mã OTP* · *Cài app, cho xem màn hình* · *Không chắc*. Mỗi mục ra một câu trả lời ngắn và một câu để đọc lại cho người gọi: "Tôi sẽ cúp máy và gọi lại số chính thức." | Một chạm |
| **Đang nghe, mở app ngân hàng** | Tự động hóa chạy, kiểm "đang có cuộc gọi?" | Nếu có: "Bác đang nghe điện thoại mà mở app ngân hàng. Người gọi có bảo bác chuyển tiền không?" → *Có, giúp tôi dừng lại* (mở `/dung`) · *Không, tôi tự làm* | **Có** |
| Vừa cúp máy | — | Gọi lại số chính thức, hỏi người thân bằng link `/x` | Một chạm |

Ba điểm thiết kế:

- **Bớt phiền.** R6 nêu cái giá là menu hỏi lại mỗi lần quay về app ngân hàng. Nếu chỉ hỏi khi đang có cuộc gọi thì hết phiền.
  Đổi lại sẽ bỏ sót trường hợp "cúp máy rồi mới chuyển". Nên cho chọn: *chỉ hỏi khi đang gọi* (mặc định) hoặc *luôn hỏi* (người nguy cơ cao).
- **Im lặng, chữ to.** Không đọc to trong cuộc gọi: hệ thống có thể tắt tiếng, và khi bật loa ngoài kẻ gian cũng nghe thấy.
- **Thêm câu hỏi về chia sẻ màn hình.** Từ iOS 26, ngay trong cuộc gọi thường, một bên có thể xem và cả **điều khiển từ xa** màn hình bên kia [2] (Cao). `/dung` nên có bước "Dừng chia sẻ màn hình" trước bước "Cúp máy".

## 3. Trả lời từng hướng

### 3.1 Tự động hóa khi nhận tin nhắn

| Câu hỏi | Trả lời | Tin cậy |
|---|---|---|
| Có chạy ngay không? | Có. Apple liệt kê "Message" trong nhóm tự chạy không cần xác nhận [3] | Cao |
| Có nhận nội dung tin không? | Có: đầu vào phím tắt là tin nhắn, lấy chữ bằng "Get Text from Input" [4] | TB |
| Người gửi lạ, SMS và iMessage | Có lựa chọn "Any Sender"; một bài đo nói chạy với cả SMS và iMessage, kể cả khi tắt màn hình [5] | TB |
| Bắt mọi tin? | Phải điền ít nhất một ô. Mẹo là điền một dấu cách vào "Message Contains"; tin không có dấu cách sẽ lọt [5] | TB |
| Tin nằm ở mục "Người gửi không xác định" | Không tìm thấy nguồn nói tự động hóa còn chạy hay không | Thấp |
| Khi máy khóa | Phím tắt chạy được; mở trang web thì phải mở khóa | Thấp |

Về kỹ thuật, đây là đường chủ động thật cho SMS mà không cần app. Nhưng nó **đụng cam kết "không đọc SMS"**, nên chuyển sang mục 6.

iOS 27 có thêm trình kích hoạt "khi nhận thông báo từ app X", lọc được theo nội dung [6]. **Không nên dùng**: nó đọc thông báo (điều ta cấm trên Android), và không ổn định. Một lập trình viên đo 10 thông báo chỉ ghi được 7; người khác thử hơn 20 lần không chạy lần nào [7] (TB).

### 3.2 Trình kích hoạt theo cuộc gọi và tính năng có sẵn của Apple

- **Không có trình kích hoạt theo cuộc gọi.** Danh sách thay đổi của Apple cho iOS 27, 27.2 và 27.3 chỉ thêm Thông báo, Bàn phím, Ảnh chụp màn hình và các mục cho iPhone Duo [8] (Cao).
- **Sàng lọc cuộc gọi (Call Screening): không có tiếng Việt** trong danh sách ngôn ngữ của Apple [9] (Cao).
- **Tắt tiếng số lạ:** không phụ thuộc ngôn ngữ; cuộc gọi vẫn nằm trong danh sách Gần đây [10] (Cao). Dễ lỡ cuộc gọi của shipper, bệnh viện, nên chỉ để người dùng tự chọn.
- **Ghi âm cuộc gọi có sẵn:** danh sách ngôn ngữ **có tiếng Việt**; bản chép lời thì không [9] (Cao). SafePause không dùng và không khuyên dùng.
- **Trust Insights / "Impersonation Risk Detection" (iOS 27)** [11][12][13] (Cao):
  - App hỏi lúc người dùng sắp làm việc nhạy cảm; Apple trả `unknown`, `medium` hoặc `high`. Apple ghi rõ `unknown` **không có nghĩa là an toàn**, hợp với nguyên tắc của ta.
  - Tín hiệu gồm: có đang chia sẻ màn hình không, số cuộc gọi và email gần đây. Không đọc nội dung tin nhắn, ảnh, thư.
  - Cần mạng, mất vài giây, người dùng phải bật trong Cài đặt. Bản phát triển chỉ chạy với máy chủ thử, và không chủ động tạo ra được mức `high` [14] (TB).
  - Chưa thấy Apple công bố danh sách nước hoặc đời máy hỗ trợ. Một lập trình viên hỏi trên diễn đàn, chưa có trả lời [14] (TB).

### 3.3 App gốc

| Khả năng | Được gì | Giới hạn | Tài khoản |
|---|---|---|---|
| **App Intents** | Thao tác riêng "Đang có cuộc gọi?", chạy trong Phím tắt; thay được app Actions | Xem 3.4 | Miễn phí (Thấp) |
| Widget, nút Trung tâm điều khiển | Lối tắt một chạm. Nút chạy phím tắt trong Trung tâm điều khiển **không cần app** [15] | Không tự bật | Không cần app |
| Live Activity | Thẻ "SafePause" trên màn hình khóa khi app đã mở | Không tự bật khi có cuộc gọi; cập nhật từ xa cần thông báo đẩy | Đẩy: trả phí |
| **Call Directory** | Gắn nhãn hoặc chặn số theo danh sách nạp trước | App không biết ai gọi. Chỉ được chặn số đã xác nhận là rác (App Store 2.5.12) [16] | Miễn phí (Thấp) |
| **Live Caller ID Lookup** | Hỏi máy chủ theo thời gian thực mà máy chủ không biết số nào | Phải dựng máy chủ PIR và được Apple duyệt [17]; có người chờ 85 ngày (TB) | Trả phí + xin Apple |
| **Lọc tin nhắn** | Xếp SMS từ người lạ vào mục rác | Không có iMessage, không có danh bạ; phần mở rộng không tự ra mạng [18] | Đụng cam kết, xem mục 6 |
| **Screen Time API** | Màn chắn có câu hỏi phủ lên app ngân hàng, bền hơn Phím tắt | Xem dưới | Trả phí + xin Apple để phát hành |

**Screen Time API.** Chủ máy tự cấp quyền bằng Face ID, không cần là trẻ em (iOS 16+) [19] (Cao). Màn chắn có tiêu đề, dòng phụ, hai nút, menu con tối đa ba mục (26.4) và mở được app của ta (26.5) [20] (Cao).
Quyền "Family Controls (development)" **chỉ có ở tài khoản trả phí** [21] (Cao); phát hành qua TestFlight hoặc App Store phải **xin Apple duyệt** [22] (Cao), diễn đàn báo từ vài ngày tới hơn một tháng [23] (TB).
Rủi ro: Apple mô tả đây là công cụ kiểm soát của phụ huynh. Màn chắn cũng không tự biết đang có cuộc gọi; gọi `CXCallObserver` trong phần mở rộng là ý chưa có nguồn (Thấp).

### 3.4 CallKit: app có biết đang gọi không?

- **Có.** Apple: "any app can create a new CXCallObserver object to be notified of any calls activity on the system" [24] (Cao).
- **Không có số điện thoại.** `CXCall` chỉ có mã, gọi đi hay đến, đã nối, đã kết thúc, đang giữ máy [25] (Cao).
- **Không chạy khi app bị treo.** Kỹ sư Apple: "specifically NOT expected to work while apps are suspended" và không phải công cụ theo dõi cuộc gọi [26] (TB). Vậy phải có thứ đánh thức app: chính là tự động hóa khi mở app ngân hàng.
- **Cách dùng này đã được kỹ sư Apple trả lời thẳng.** Một nhóm cần "đang gọi mà giao dịch thì cảnh báo"; họ bị từ chối vì CallKit bị cấm ở Trung Quốc, và Apple chỉ sang LiveCommunicationKit để lấy cùng thông tin [27] (TB). Với ta: không phát hành ở Trung Quốc hoặc dùng LiveCommunicationKit.
- **Cuộc gọi Zalo:** có người thử thấy cuộc gọi WhatsApp cũng được báo [28] (TB). Zalo có thể tương tự (Thấp). Nếu đúng, iPhone thấy được cuộc gọi Zalo, điều bản Android hiện chưa làm.
- **Cạm bẫy:** trạng thái có thể trễ [29] (TB). App Intent nên tạo bộ quan sát mới mỗi lần và chờ một nhịp ngắn.

**Is Call Active** của Actions: miễn phí, chỉ iOS, cần iOS 26 trở lên [30] (Cao về việc có tồn tại; độ chính xác chưa thử). Đây là app của bên thứ ba, hợp để chứng minh ý tưởng; bản thương mại phải dùng App Intent của mình.

### 3.5 Không có máy Mac

| | Apple ID miễn phí + Sideloadly | Apple Developer 99 USD/năm |
|---|---|---|
| Dựng | Máy macOS của GitHub, miễn phí không giới hạn cho repo công khai, có nhãn `macos-26`, `xcode-27` [31] (Cao). Dựng IPA chưa ký rồi để Sideloadly ký trên Windows [32] (TB) | Cùng máy dựng, ký bằng chứng chỉ của đội |
| Hạn | **7 ngày**; tối đa 3 app/máy, 3 máy, 10 App ID/7 ngày [33] (Cao) | Bản TestFlight dùng 90 ngày [34] (Cao) |
| Có | App Groups, chạy nền, Keychain [21] (Cao); App Intents, widget, Call Directory (Thấp, phải thử) | Thêm thông báo đẩy, Associated Domains, Time Sensitive, Family Controls (development) |
| Không có | Thông báo đẩy, Associated Domains, Time Sensitive, Family Controls, App Attest [21] (Cao) | Việc cần Apple duyệt riêng: phát hành Family Controls, Live Caller ID |
| Người thử | Từng máy cắm cáp, bật Chế độ nhà phát triển | 100 người nội bộ; 10.000 người ngoài sau khi bản đầu được duyệt [35] (Cao) |
| Thời gian | Trong ngày, nếu dựng trôi chảy | Đăng ký: diễn đàn nêu kỳ vọng 48 giờ, nhiều người chờ trên một tuần [36] (TB). Duyệt app: 50% dưới 24 giờ, 90% dưới 48 giờ [37] (Cao) |
| Rủi ro | Nhập Apple ID vào phần mềm bên thứ ba (dùng **Apple ID phụ**); app hết hạn giữa kỳ thi; cần iTunes bản web trên Windows, trong khi ổ C của máy dev gần đầy | Đăng ký cá nhân thì **tên thật của chủ tài khoản** hiện là người bán; đăng ký tổ chức cần pháp nhân và số D-U-N-S [38] (Cao) |

Nếu dùng đường miễn phí cho Chung kết 07/01: ký lại ngày 05/01 hoặc 06/01.

### 3.6 Web app trong lúc đang gọi

- **Mở được.** Apple hướng dẫn: về Màn hình chính, mở app khác, chạm dấu xanh để quay lại cuộc gọi [39] (Cao).
- **Rung: không.** Safari trên iOS không hỗ trợ `navigator.vibrate` [40] (Cao).
- **Đọc to: đừng trông cậy.** Một lập trình viên app gốc báo giọng đọc bị giảm rồi tắt khi có cuộc gọi [41] (TB). Web chưa có nguồn (Thấp).
- **Micro: không lấy được.** iOS không cho app thu micro của cuộc gọi đang diễn ra [42] (Cao). Điều này khớp cam kết không nghe, và là câu trả lời tốt khi giám khảo hỏi về nghe lén.
- **Khi bật loa ngoài:** màn hình rảnh tay, nên đây là lúc dùng menu hoặc `/dung` thuận nhất. Web không cúp máy hộ được; chỉ dẫn "Chạm dấu xanh, rồi bấm nút đỏ".
- **Mạng di động khi đang gọi** tùy nhà mạng (Thấp). Vì vậy lời nhắc chính phải nằm trong menu của Phím tắt.

**Nút nổi AssistiveTouch.** Là nút tròn luôn nổi trên màn hình, gán được phím tắt [43] (TB) và có thao tác riêng cho chạm một lần, hai lần, giữ lâu [44] (Cao). Đây là thứ gần nhất với "widget luôn có mặt" trên iPhone mà không cần app. Cài tại *Cài đặt → Trợ năng → Cảm ứng → AssistiveTouch*. Nó chỉ là nút bấm: SafePause không đọc màn hình và không dùng quyền Trợ năng nào.

## 4. Bảng chốt

| Làm được hôm nay: web + Phím tắt | Cần app gốc, cài bằng Apple ID miễn phí | Cần tài khoản trả phí | Không thể trên iOS |
|---|---|---|---|
| Hỏi khi mở app ngân hàng **trong lúc đang gọi** (kèm app Actions) | App Intent "Đang có cuộc gọi?" của riêng ta | TestFlight cho gia đình dùng thử | Tự bật khi chuông reo hoặc khi nghe máy |
| Nút nổi, Trung tâm điều khiển, gõ lưng máy mở menu không cần mạng | Widget, nút điều khiển mang tên SafePause | Thông báo đẩy của app gốc | Biết số đang gọi từ app thường |
| Dán, chụp, chia sẻ tin để kiểm | Call Directory: nhãn cho số đã xác nhận | Màn chắn Screen Time *(+ Apple duyệt khi phát hành)* | Nghe hoặc thu cuộc gọi |
| Hỏi người thân bằng link | | Live Caller ID Lookup *(+ Apple duyệt)* | Vẽ đè lên app khác, cúp máy hộ |
| | | Trust Insights *(chưa rõ ở tài khoản miễn phí và ở Việt Nam)* | Sàng lọc cuộc gọi bằng tiếng Việt |

## 5. Thứ tự đề xuất

1. **Hôm nay, khoảng một buổi trên máy thật:** cập nhật iOS, cài Actions, dựng hai phím tắt ở mục 2, chạy danh sách thử bên dưới. Đạt thì đưa ra gian 22–25/12. Không đạt thì dùng bản "luôn hỏi" của R6.
2. **Trước 07/01:** quyết định về tài khoản trả phí. Song song, dựng app gốc tối thiểu gồm **đúng một App Intent**, cài bằng đường miễn phí. Chỉ làm khi bước 1 chứng minh Actions đọc đúng trạng thái cuộc gọi.
3. **Sau Chung kết:** TestFlight cho các gia đình; nộp đơn xin Family Controls; thử Trust Insights (chỉ dùng để nâng mức).
4. **Khi có pháp nhân và nguồn số chính thống:** Call Directory, rồi mới tới Live Caller ID Lookup.

**Phải thử trên máy thật, theo thứ tự rủi ro**

1. Đang gọi thường, mở app ngân hàng: Is Call Active trả đúng không; menu có hiện đè lên app không. Lặp 10 lần, ghi số lần đúng.
2. Như trên với cuộc gọi Zalo, Messenger, FaceTime; khi loa ngoài; khi vừa cúp máy.
3. Nếu thao tác Actions lỗi thì tự động hóa dừng im lặng hay vẫn hỏi. Cần ngả về phía **vẫn hỏi**.
4. Nút nổi có bấm được trên màn hình cuộc gọi không, và khi máy khóa.
5. `/dung` trong lúc gọi: tải được không với Wi-Fi và với 4G; nút đọc to có ra tiếng không.
6. Máy của chủ dự án có mục *Impersonation Risk Detection* và nút ghi âm cuộc gọi không.

## 6. Cần chủ dự án quyết

1. **Kiểm SMS tự động bằng Phím tắt (3.1) hoặc bộ lọc tin nhắn (3.3).** Mạnh hơn hẳn, nhưng trái cam kết "không đọc SMS". Nếu muốn, nên sửa câu cam kết thành "không đọc SMS trừ khi người dùng tự bật, và chỉ xử lý trên máy". Khuyến nghị: **chưa làm trước Chung kết**.
2. **Dữ liệu số lừa đảo.** Call Directory và Live Caller ID cần số ở dạng đọc được, trong khi máy chủ của ta chỉ lưu dạng băm. Chỉ khả thi với danh sách công khai từ cơ quan chức năng, và phải sửa nguyên tắc lưu trữ cho riêng loại đó.
3. **Mua tài khoản Apple 99 USD ngay không, đứng tên ai.** Muốn kịp 07/01 thì nên đăng ký trong tuần này, và vẫn có thể trễ.
4. **Dùng Apple ID phụ cho Sideloadly.** Không dùng Apple ID chính.
5. **Câu chữ về AssistiveTouch.** Cam kết "không dùng Accessibility" nói về quyền đọc màn hình trên Android; nút nổi này nằm trong mục Trợ năng của iPhone, nên phải giải thích trước khi bị hỏi.

## 7. Nguồn

1. https://www.macrumors.com/2026/09/14/ios-27-compatible-iphones/ (qua tìm kiếm); Cẩm nang iPhone của Apple liệt kê iPhone 11 Pro Max trong các máy dùng iOS 27
2. https://support.apple.com/guide/iphone/iph316a8f125/ios
3. https://support.apple.com/guide/shortcuts/apdfbdbd7123/ios
4. https://www.tomsguide.com/ai/i-can-text-claude-like-a-personal-assistant-now-this-iphone-shortcut-made-it-possible
5. https://tinyapps.org/blog/ios-autoreply-text.html
6. https://www.macstories.net/stories/ios-and-ipados-27-review/13/
7. https://developer.apple.com/forums/thread/852334
8. https://support.apple.com/en-us/149045
9. https://www.apple.com/ios/feature-availability/ (mục Phone: Call Screening, Call Recording, Call Transcription)
10. https://support.apple.com/en-us/111106
11. https://support.apple.com/en-us/127906
12. https://www.apple.com/legal/privacy/data/en/trust-insights/
13. https://developer.apple.com/documentation/trustinsights · https://developer.apple.com/videos/play/wwdc2026/379/
14. https://developer.apple.com/forums/thread/855749
15. https://support.apple.com/guide/shortcuts/apd06a9201d4/ios
16. https://developer.apple.com/app-store/review/guidelines/
17. https://developer.apple.com/documentation/identitylookup/getting-up-to-date-calling-and-blocking-information-for-your-app · thời gian chờ: https://developer.apple.com/forums/thread/826858 (qua tìm kiếm)
18. https://developer.apple.com/documentation/identitylookup/sms-and-mms-message-filtering
19. https://developer.apple.com/documentation/familycontrols
20. https://developer.apple.com/documentation/managedsettingsui/shieldconfiguration · https://developer.apple.com/documentation/managedsettings/shieldactionresponse
21. https://developer.apple.com/help/account/reference/supported-capabilities-ios
22. https://developer.apple.com/documentation/familycontrols/requesting-the-family-controls-entitlement
23. https://developer.apple.com/forums/thread/809190 (qua tìm kiếm)
24. https://developer.apple.com/documentation/callkit/cxcallobserver
25. https://developer.apple.com/documentation/callkit/cxcall
26. https://developer.apple.com/forums/thread/849682
27. https://developer.apple.com/forums/thread/785105
28. https://developer.apple.com/forums/thread/674625
29. https://developer.apple.com/forums/thread/837939
30. https://sindresorhus.com/actions · https://apps.apple.com/us/app/actions/id1586435171
31. https://docs.github.com/en/actions/reference/runners/github-hosted-runners
32. https://dev.to/oivoodoo/build-unsigned-ios-ipa-to-install-via-sideloadly-236f (qua tìm kiếm) · https://sideloadly.io/faq
33. https://developer.apple.com/support/compare-memberships/
34. https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview
35. https://developer.apple.com/testflight/
36. https://developer.apple.com/forums/thread/822540 · https://developer.apple.com/forums/thread/827293 (qua tìm kiếm)
37. https://developer.apple.com/distribute/app-review/
38. https://developer.apple.com/support/enrollment/
39. https://support.apple.com/guide/iphone/iph3c9951d7/ios
40. https://github.com/mdn/browser-compat-data/blob/main/api/Navigator.json
41. https://developer.apple.com/forums/thread/733282
42. https://developer.apple.com/documentation/avfaudio/avaudiosession/setactive(_:options:)
43. https://tidbits.com/2022/07/22/use-assistivetouch-for-customizable-shortcuts-on-the-iphone-and-ipad/
44. https://support.apple.com/en-us/111794
