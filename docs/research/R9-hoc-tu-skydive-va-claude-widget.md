# R9 — Học từ OpenAI Skydive và widget Claude trên iPhone

Ngày tra: 21/12/2026. Nghiên cứu trên tài liệu, **chưa thử trên máy thật**. Cơ chế iPhone (Phím tắt, Chạm vào mặt sau, app web) nằm ở `R6-iphone-dung-luc.md`, ở đây chỉ dẫn lại.

Độ tin cậy: **Cao** = tài liệu chính thức đã đọc. **TB** = nguồn kỹ thuật uy tín. **Thấp** = suy luận, phải thử.

## Trả lời dứt khoát

| Câu hỏi | Trả lời | Tin cậy |
|---|---|---|
| Chủ dự án tạo được widget Claude gắn với SafePause không? | **Được**, cho riêng mình. Cần gói Claude Pro, Max hoặc Ultra và iOS 26.4 trở lên [1][2] | Cao |
| iPhone 11 Pro Max chạy không? | **Chạy được.** Máy có trong danh sách iOS 27 của Apple [3]. Cỡ "rất lớn" đòi iOS 27, các cỡ khác chỉ cần 26.4 [1] | Cao |
| Gắn bằng connector MCP từ xa được không? | Được: mỗi widget dùng một connector, kể cả connector tự thêm [1][4]. **Máy chủ phải sửa trước**, xem mục 3 | Cao; riêng widget với máy chủ của ta: Thấp |
| Phát widget đó cho khách dùng không? | **Không.** Widget Claude không chia sẻ được; link chỉ mở cho chủ của nó [1] | Cao |
| Dùng widget đó để báo động lúc đang bị lừa không? | **Không.** iOS quyết định lúc nạp dữ liệu, thường 15–60 phút một lần [1]; widget không đổ chuông, không gửi thông báo [5] | Cao |
| Vậy "widget SafePause" cho khách iPhone là gì? | **Tiện ích có sẵn của app Phím tắt**, cỡ nhỏ, hiện đúng một phím tắt, chạm là chạy [6]. Miễn phí, không cần Claude, không cần app gốc | Cao |

## 1. OpenAI Skydive

Ra mắt 14/12/2026 trên máy Mac, 18/12 có thêm Windows [7]. Nó nằm trong app ChatGPT máy tính; tài liệu không nêu bản cho điện thoại.

| Mục | Dữ kiện | Nguồn |
|---|---|---|
| Kích hoạt | Phím **Control + Space**, biểu tượng trong app hoặc Dock. Gõ hoặc nói; đổi qua lại giữa chừng | [7][8] |
| Vị trí | Ô nhỏ ở giữa mép trên màn hình, kéo được sang hai góc; vẽ chữ và mũi tên đè lên app khác | [7][8] |
| Biết gì | Luồng **video trực tiếp của cả màn hình**, thay cho chụp từng ảnh; giọng nói vào thẳng mô hình | [7] |
| Quyền | Quay màn hình (để thấy) xin **riêng** với Trợ năng (để bấm, gõ). Micrô tùy chọn, không có vẫn gõ được | [8] |
| Tốc độ | OpenAI tự đo: phản hồi nhanh hơn 17 lần (26 lần ở mức nhanh nhất) so với bản cũ. Thường làm bước đầu khi người dùng còn đang nói. **Không công bố số mili giây** | [7] |
| Dừng, sửa | Nút Stop, Esc hai lần trong một giây, nói câu mới để đổi hướng | [7][8] |
| Việc có hậu quả | Dừng vài giây, xin duyệt trước khi gửi tin hoặc xóa hẳn tệp | [7] |
| Dữ liệu | Không lưu hình, video, tiếng; không huấn luyện. **Ngoại lệ:** nếu bộ kiểm an toàn gắn cờ, có thể giữ bản chép lời, tóm tắt chữ của màn hình và nhật ký thao tác | [7][8] |
| Máy và gói | macOS 26; Windows 10 bản 2004 trở lên. Pro (trừ EEA, Anh, Thụy Sĩ), Business Premium; Plus dùng thử 1 giờ/tuần tới 02/01/2027 | [8][9][10] |

**Giới hạn đã thừa nhận.** Phải chờ app và trang web tải xong [7]. Chạm chuột thì Skydive tạm dừng, nhưng "một số thao tác có thể tiếp tục" và nó **có thể giành lại con trỏ** khi ta ngừng di chuột [8]; bài giới thiệu lại viết di chuột là giành quyền "bất cứ lúc nào" [7]. Nghe nền cũng tính vào hạn mức [9]; hết hạn mức thì phiên kết thúc [8]. Đội tấn công thử gồm 18 người, khoảng 400 giờ, tìm ra 31 lỗi; thử lại 24 lỗi sau khi vá, 6 lỗi vẫn tái hiện [11].

**Kiến trúc đã công bố:** hai tầng kiểm soát chạy đồng bộ. Bộ dò nhanh chặn trước, nghi ngờ thì chuyển cho mô hình suy luận, kịp can thiệp trước khi thao tác xảy ra [11]. **Suy đoán của tôi (Thấp):** app máy tính quay màn hình bằng API hệ thống, đẩy luồng lên máy chủ OpenAI, nhận lệnh bấm rồi thực hiện qua quyền Trợ năng. Trên iPhone không làm theo cách này được: đặc tả 060 đã ghi iOS không cho app đọc app khác.

## 2. Widget tùy biến của Claude

Ra mắt 14/12/2026, bản beta [2]. Có cả Android 12 trở lên, nhưng trên Android chỉ đặt được ở màn hình chính [12].

| Mục | Dữ kiện | Nguồn |
|---|---|---|
| Kích hoạt | Nhờ Claude trong chat ("làm cho tôi widget…"), rồi Màn hình chính → Sửa → Thêm tiện ích → Claude | [1] |
| Vị trí | Màn hình chính. Cỡ nhỏ hiện được trong StandBy, CarPlay. Cỡ cho màn hình khóa và Trung tâm điều khiển có trong hướng dẫn dựng widget của Anthropic | [1][5] |
| Biết gì | Một connector, hoặc trang web được duyệt, vị trí, hoặc hỏi chính Claude. Không thấy màn hình, không biết app khác đang mở gì | [1][5] |
| Quyền | Widget chờ tới khi bấm **Cho phép**; thẻ xin quyền ghi rõ nếu nút bấm sửa được dữ liệu. Thu hồi theo từng widget | [1] |
| Tốc độ | Nạp nền 15–60 phút. Chạm nút thì chạy ngay, mỗi lượt tối đa 20 giây, mỗi lời gọi connector 15 giây | [1][5] |
| Dừng, sửa | Nhờ Claude sửa trong chat; tắt quyền là widget ngừng. Với công cụ có thể xóa dữ liệu, phải chạm lần hai | [1][5] |
| Dữ liệu | Số nhập tay chỉ nằm trên máy, không đồng bộ, không sao lưu. Câu đã gửi Claude theo quy định lưu giữ của Anthropic. Connector đi **từ đám mây Anthropic**, không từ điện thoại | [1][4] |
| Giới hạn | 30 lần hỏi Claude/ngày/máy; không mở app Claude khoảng 7 ngày thì ngừng cập nhật; phần lớn app tài chính, sức khỏe bị loại | [1] |

**Kiến trúc** (Cao về phía Anthropic [5], MacStories xác nhận [13]): Claude viết một tệp JavaScript, app chạy trong JavaScriptCore rồi vẽ bằng SwiftUI qua WidgetKit. Widget là ảnh chụp trạng thái: không cuộn, không gõ chữ, không hoạt ảnh liên tục.

## 3. Cách dựng widget SafePause trên iPhone của chủ dự án

**Cách A, nên làm cho gian trưng bày: widget chỉ có nút mở link.** Không connector, không hỏi Claude, không gửi dữ liệu. Điều kiện: có địa chỉ HTTPS của SafePause.

1. Cài đặt → Cài đặt chung → Cập nhật phần mềm: lên iOS 26.4 trở lên. Cập nhật app Claude, kiểm tra gói.
2. Mở chat mới trong app Claude trên iPhone, dán (thay `<máy chủ>`):

> Làm widget iPhone tên SafePause, cỡ vừa và màn hình khóa. Nền #FBF8F3, chữ #14273F, nhấn #C4561D. Dòng lớn nhất: "Khoan chuyển tiền đã". Dòng dưới đổi mỗi ngày, lần lượt: "Ai xưng công an qua điện thoại: cúp máy, tự gọi lại số chính thức", "Việc nhẹ mà đòi đặt cọc: dừng lại, hỏi người nhà", "Người thân nhắn xin tiền: gọi lại số cũ để hỏi". Hai nút mở link: "Dừng lại" mở https://<máy chủ>/dung, "Kiểm tin nhắn" mở https://<máy chủ>/app. Không dùng connector, không hỏi Claude, không dùng vị trí, không hiện chữ "an toàn".

3. Mở app Claude một lần, rồi thêm tiện ích theo mục 2.

Link mở bằng Safari, không mở app web đã cài [14] (TB). Khi trình bày phải nói: "đây là widget cá nhân dựng bằng Claude để minh họa", không gọi là tính năng của SafePause.

**Cách B, sau Chung kết: widget cho người thân, qua connector MCP.** Hiện số cảnh báo đang chờ trả lời và giờ nhận. Việc phải có trước:

| Việc | Vì sao |
|---|---|
| Máy chủ công khai, HTTPS, cổng 443 | Claude gọi từ đám mây Anthropic; cổng khác bị từ chối [4] |
| Công cụ mới, chỉ đọc, ví dụ `open_alerts` | Công cụ hiện có `lookup_phone(h1)` đòi mã băm nên widget không dùng được |
| Gắn `title` và `readOnlyHint: true` | Thiếu nhãn này, iPhone chỉ cho chạy công cụ sau mỗi lần chạm [5]. Mã hiện tại (`backend/src/hoicon/mcp_servers/threat.py`, dòng 86) **chưa có** |
| Đăng nhập | Bản thử: khóa Bearer, `McpGuard` đã hỗ trợ. Bản thương mại: OAuth, vì khóa chung không phân biệt được từng người [4][15] |

Thêm connector trên web claude.ai: Connectors → Add → Add custom connector → dán URL `/mcp/…` [4]. Tài liệu chưa mô tả bước thêm ngay trong app iPhone. Đặt tên ngắn, đơn giản; nếu iPhone báo "Can't reach" thì đổi tên rồi thử lại [1].

**Cho khách thật trên iPhone:** tiện ích Phím tắt cỡ nhỏ chạy **"Khoảng dừng"**. Đừng gắn "Hỏi SafePause" vào tiện ích: nó sẽ chụp chính màn hình chính. "Hỏi SafePause" thuộc về Chạm vào mặt sau và bảng chia sẻ.

## 4. Tám nguyên tắc áp cho SafePause

| # | Nguyên tắc (học từ đâu) | iPhone | Android | Web |
|---|---|---|---|---|
| 1 | **Đến chỗ người dùng đang đứng**, không bắt nhớ mở app (Control + Space; widget) | Chạm vào mặt sau khi đang xem tin; tự động hóa khi mở app ngân hàng; tiện ích Phím tắt | Giữ lớp phủ hiện có; thêm **một** ô Cài đặt nhanh "Khoan chuyển tiền", mời thêm bằng `requestAddTileService` từ Android 13 [16]. Mã hiện chưa có | Biểu tượng cài sẵn; nhận chia sẻ trên Android (mã đã có) |
| 2 | **Lời đầu tiên trong 1 giây, phần nặng đến sau và chỉ thêm vào** (Skydive làm khi người dùng còn nói; 1 giây là ngưỡng giữ mạch nghĩ [17]) | Menu gốc của Phím tắt hiện trước, không chờ mạng | Giữ mốc ≤ 3 giây, không mạng | Sự kiện `rules` hiện "Khoan chuyển tiền"; `final` chỉ thêm dòng hoặc nâng mức, không đổi câu đầu |
| 3 | **Một cách dừng, một nghĩa** (Skydive hở ở đây: chạm chuột chưa chắc dừng) | `/dung`: chạm là ngừng đọc to ngay | Nút "Dừng đọc" luôn cùng chỗ; sau khi dừng không việc nào chạy tiếp | Như iPhone |
| 4 | **Chặn một nhịp ngay trước việc không lấy lại được, cho xem trước thứ sẽ gửi** (Skydive xin duyệt trước khi gửi) | Câu hỏi khi mở app ngân hàng | Khoảng dừng khi mở app ngân hàng; giữ 3 giây để tiếp tục | Trước khi báo người thân: hiện nguyên văn tin và tên người nhận, một nút gửi |
| 5 | **Hai tầng kiểm soát, công bố chỗ hở** (bộ dò nhanh rồi mới tới mô hình; OpenAI công bố 6/24 lỗi còn tái hiện) | Luật chạy trên máy, AI chỉ nâng | Luật tất định trong `:rules` | Trang "Đo được gì": số bỏ sót, số báo nhầm của tập khóa SC-7, kể cả khi xấu |
| 6 | **Xin từng quyền đúng lúc, thiếu vẫn chạy** (thấy tách khỏi làm; micrô tùy chọn) | Xin thông báo đẩy sau khi bấm "Báo tôi khi con trả lời" | Mỗi quyền một màn: để làm gì, không cho thì mất gì | Chưa đăng nhập vẫn kiểm được tin |
| 7 | **Nói dữ liệu đi đâu ngay tại nút, gồm cả ngoại lệ** (OpenAI nói "không lưu" ở tiêu đề, ngoại lệ nằm ở câu sau) | "Ảnh ở lại máy. Chữ đã che số được gửi đi để chấm." | Như iPhone | Thêm lựa chọn "chỉ dùng luật" ngay cạnh |
| 8 | **Chỉ vào chỗ đáng ngờ, không chỉ nói kết luận** (Skydive khoanh nút cần bấm) | Ảnh chọn trong `/app`: khoanh cụm từ ngay trên ảnh. Qua Phím tắt chỉ có chữ: tô nền cụm từ trong đoạn chữ | Như iPhone; ảnh chia sẻ vào cũng khoanh được | Dùng `signals[].quote` đã có trong hợp đồng, ghép với tọa độ chữ của bộ đọc ảnh, vẽ trên máy |

Nguyên tắc 8 **chưa có trong mã**, nên thêm cho buổi trưng bày: giám khảo đưa một ảnh chụp, thấy đúng cụm "đặt cọc trước" được khoanh, hiểu ngay không cần giải thích. Việc nhỏ: `apps/web/src/lib/sp/device/ocr.ts` đã gọi tesseract.js với `blocks: true` nên có sẵn khung tọa độ từng dòng (`bbox`), nhưng hiện chỉ trả về chữ và độ tin cậy.

## 5. Không bắt chước, vì khách của ta lớn tuổi và đang hoảng

1. **Nghe nền và điều khiển bằng giọng nói.** Cần micrô đúng lúc đang có cuộc gọi, đụng cam kết không nghe cuộc gọi. SafePause chỉ **nói ra**, không nghe vào.
2. **Làm thay.** Skydive bấm hộ. SafePause không bấm, không chuyển, không gửi thay ai.
3. **Làm trước khi người dùng nói xong.** Hợp với người thành thạo; với người hoảng, mọi thay đổi phải do họ chạm.
4. **Ô nhỏ, phím tắt, chạm hai lần trong một giây để dừng.** Nút dừng phải to, ở yên một chỗ, chạm một lần. Chạm vào mặt sau chỉ là đường tắt, luôn phải có nút thay thế.
5. **Vẽ đè lên app ngân hàng để chỉ chỗ bấm.** Trông giống thủ đoạn lớp phủ của kẻ gian. Chỉ vẽ trên ảnh, trong màn của mình.
6. **Dừng giữa chừng để hỏi hạn mức.** Skydive tạm dừng khi dùng 50% và kết thúc khi hết. Đặc tả 060 đã đúng: hết hạn mức vẫn trả luật và dữ liệu.
7. **Widget hiện kết luận cũ.** Dữ liệu trễ 15–60 phút mà ghi "không có gì" là nguy hiểm. Widget chỉ chứa hành động và giờ cập nhật, không chứa kết luận.
8. **Bắt người dùng tự mô tả rồi tự dựng công cụ.** Con cháu cài một lần, người lớn tuổi chỉ chạm.

## 6. Việc đề nghị chuyển cho đội đang xây 060

1. **Lỗ hổng "không cần mạng" trên iPhone.** Phím tắt mở `/dung` bằng Safari, bộ nhớ tách khỏi app đã cài [14]. Safari có thể xóa service worker của trang sau 7 ngày dùng mà không ghé lại [18] (TB: bài của WebKit năm 2020). Vậy ở nhánh "Có hoặc không chắc", thêm tác vụ **Show Alert** [19] ("Khoan chuyển tiền. Cúp máy. Tự gọi số in sau thẻ.") **trước** khi mở `/dung`: lời khuyên luôn hiện dù mất mạng.
2. Khoanh cụm đáng ngờ trên ảnh (nguyên tắc 8).
3. Khi mở MCP cho bên ngoài: `title` và nhãn chỉ đọc cho mọi công cụ. Đây cũng là điều kiện vào danh mục connector của Anthropic; danh mục không nhận connector chuyển tiền [20].

## 7. Phải thử trên iPhone 11 Pro Max

1. Phiên bản iOS và gói Claude hiện tại; mục Widgets có hiện trong danh sách thêm tiện ích không.
2. Widget cách A: chạm nút mở `/dung` và `/app` ra sao, mất bao lâu, khi bật chế độ máy bay thì thế nào.
3. Tiện ích Phím tắt chạy "Khoảng dừng": menu hiện tại chỗ hay phải mở app Phím tắt.
4. Show Alert trong tự động hóa có hiện đè lên app ngân hàng không.
5. Cách B: Claude có chấp nhận máy chủ trả 405 cho GET không (`McpGuard` chỉ nhận POST).

## 8. Cần chủ dự án quyết

- **Trợ lý nói chuyện hai chiều** trong lúc hoảng (kiểu Skydive). Mạnh hơn cho người khó gõ, nhưng phải mở micrô, đụng cam kết "không nghe cuộc gọi". Nếu muốn: chỉ dùng khi không có cuộc gọi, có đồng ý riêng.
- **Widget cho người thân qua Claude (cách B).** Tóm tắt cảnh báo của gia đình sẽ đi qua tài khoản Claude của người thân: mục đích dữ liệu mới, cần thêm loại đồng ý. Trước đó chỉ dùng dữ liệu `is_demo`.
- **Widget SafePause thật trên iPhone** cần app iOS gốc: máy Mac và tài khoản Apple Developer, ngoài phạm vi 060.

## Nguồn

Đã mở, trừ khi ghi khác.

1. Claude, widget iOS — https://support.claude.com/en/articles/18999074-make-your-own-home-screen-widgets-with-claude-for-ios
2. Claude, nhật ký thay đổi — https://claude.com/changelog/home-screen-widgets-from-claude · https://claude.com/resources/articles/make-widgets
3. Apple, máy chạy iOS 27 — https://support.apple.com/guide/iphone/iphone-models-compatible-with-ios-27-iphe3fa5df43/ios
4. Claude, connector tự thêm — https://claude.com/docs/connectors/custom/remote-mcp · https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp
5. Anthropic, skill `iphone-widget-builder` (tệp cài trên máy này, không có URL): `SKILL.md`, `texts/connector.md`, `texts/lock-screen.md`
6. Apple, chạy phím tắt từ tiện ích — https://support.apple.com/guide/shortcuts/run-shortcuts-from-the-home-screen-widget-apd029b36d05/ios
7. OpenAI, Meet Skydive — https://openai.com/index/meet-skydive/
8. OpenAI, trợ giúp — https://help.openai.com/en/articles/20001745-using-skydive-on-your-mac
9. OpenAI, tài liệu — https://learn.chatgpt.com/docs/features/skydive
10. OpenAI, dùng thử dịp lễ — https://help.openai.com/en/articles/20001753-skydive-holiday-promo
11. OpenAI, phụ lục an toàn Skydive — https://deploymentsafety.openai.com/gpt-6-1-terra/skydive
12. Claude, widget Android — https://support.claude.com/en/articles/18999073-make-your-own-home-screen-widgets-with-claude-for-android
13. MacStories — https://www.macstories.net/ios/a-closer-look-at-claudes-personal-widgets-for-ios/
14. firt.dev — https://firt.dev/notes/pwa-ios/
15. Claude, đăng nhập cho connector — https://claude.com/docs/connectors/building/authentication
16. Android, Quick Settings — https://developer.android.com/develop/ui/views/quicksettings-tiles
17. Nielsen Norman Group (đọc qua kết quả tìm kiếm) — https://www.nngroup.com/articles/response-times-3-important-limits/
18. WebKit — https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/
19. Apple, Show Alert (đọc qua kết quả tìm kiếm) — https://support.apple.com/guide/shortcuts/use-the-show-alert-action-apdb9661c761/ios
20. Claude, tiêu chí duyệt connector — https://claude.com/docs/connectors/building/review-criteria

Đọc thêm về Skydive: VentureBeat, https://venturebeat.com/orchestration/openai-unveils-skydive-a-persistent-audio-visual-agent-that-controls-your-entire-computer-by-voice-in-near-realtime. Không tìm thấy phép đo độ trễ độc lập nào; bài thử của Every sau tường phí, TechRadar không đọc được.
