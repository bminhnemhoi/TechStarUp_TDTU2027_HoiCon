# R13 — Đưa SafePause tới người dùng: MCP, harness, plugin, tiện ích, phần mềm trên máy

Ngày tra: 21/12/2026. Nghiên cứu trên tài liệu và đọc mã, **chưa thử trên máy thật**.
Tin cậy: **Cao** = đã đọc tài liệu chính thức · **TB** = nguồn thứ ba, hoặc trang chính thức chỉ xem qua kết quả tìm kiếm · **Thấp** = suy luận, phải thử.
Giờ công là ước tính cho ba người có trợ lý AI, chưa có phép đo.

## 1. Trả lời thẳng

**Một lõi:** máy kiểm (`safepause/engine`, API `/v2`) và app web `/app`, `/dung`.
**Ba kênh trong 12 tháng, theo thứ tự:** (1) app web + Phím tắt iOS → (2) app Android "Lính gác" → (3) cổng tổ chức: báo cáo đánh giá trước, API sau.
**Kênh gây ấn tượng ở gian:** máy chủ MCP để hỏi SafePause ngay trong app Claude trên iPhone. Làm 6–10 giờ, chỉ sau khi nhóm A của spec 060 chạy chắc.

| Từ chủ dự án hỏi | Nghĩa là gì | Có gắn vào máy người dùng không |
|---|---|---|
| MCP | Ổ cắm chuẩn để trợ lý AI gọi công cụ của ta | Không. Nó nằm trên máy chủ, trợ lý gọi tới khi **người dùng hỏi** |
| Plugin, skill | Gói hướng dẫn kèm MCP, cài vào Claude | Không. Chỉ sống trong Claude |
| Harness | (a) khung chạy tác tử: ta đã có ở máy chủ (`llm_router`, engine); (b) khung chấm điểm: thứ bán được cho tổ chức | Không |
| Phần mềm trên máy | App Android, Phím tắt iOS, app iOS | **Có**. Chỉ nhóm này có mặt lúc mở app ngân hàng |

MCP và plugin **không can thiệp được khi đang nghe máy**: người đang bị thao túng không mở Claude ra hỏi. Chúng là kênh uy tín, không phải kênh bảo vệ.

## 2. So sánh

Mốc: **T0** bị gọi hoặc nhắn · **T1** đang bị dẫn dắt · **T2** mở app ngân hàng · **T3** bấm chuyển · **T4** đã mất tiền.

| Hướng | Ai dùng | Có mặt lúc | Công sức | Chi phí vận hành | Pháp nhân, duyệt | Dữ liệu gửi đi | Thu tiền | Rủi ro chính |
|---|---|---|---|---|---|---|---|---|
| **App web + Phím tắt iOS** | Mọi iPhone, Android | T1 (gõ lưng máy), T2 (menu khi mở app) | Đang làm (spec 060) | AI 11–20 đ/lượt (mục 5) | Không cần | Chữ đã che, băm số | Gói gia đình | Người dùng phải tự cài; menu đè app ngân hàng chưa thử (R6) |
| **App Android** | Cha mẹ dùng Android | **T0–T2, tự bật** | Đã chạy trên máy ảo; 2–3 tuần cho máy thật và Play | Gần 0 phần trên máy | Tài khoản cá nhân được; kiểm thử kín ≥ 12 người, 14 ngày liên tục [1] | Băm số, sự kiện | Gói gia đình, B2B2C | Google Play từ chối quyền; từng hãng máy khác nhau |
| App iOS gốc | iPhone | T0 chỉ gắn nhãn số đã nạp sẵn; **không tra được lúc có cuộc gọi** [2] | 3–5 tuần, cần máy Mac | 99 USD/năm [3] | Cá nhân được, tên thật hiện trên App Store [3] | Như app web | Gói gia đình | Thêm ít so với Phím tắt |
| Tiện ích Chrome, Edge, Cốc Cốc | Người dùng máy tính | T1, chỉ khi lừa bằng trang web | 3–5 ngày | Gần 0 | Chính sách cấm thu lịch sử duyệt trừ khi tính năng cần [4] | Tên miền; nên so ngay trên máy | Yếu | Chống Lừa Đảo đã có đủ các kho này [5] |
| Safari trên iPhone | iPhone | T1, chỉ trong Safari | 3–5 ngày. **Đóng gói được không cần Mac** qua App Store Connect [6] | 99 USD/năm | Apple duyệt | Tên miền | Yếu | Không thấy trang mở trong Zalo (Thấp, phải thử) |
| Bàn phím | Mọi máy | Lúc gõ, không phải lúc đọc tin | 2–3 tuần | Thấp | Apple, Google duyệt | Có mạng là nhận được phím gõ [7] | Không | iOS thay bằng bàn phím hệ thống ở ô mật khẩu [8]; trái tinh thần cam kết |
| Zalo Bot | Con cháu nhận tin | Sau T2, để hỏi người thân | Đã có mã, đang giả lập | 0 đ: 3 bot × 50 người × 3.000 tin/tháng [9] | Cá nhân được | Tóm tắt đã che | Không | Quá nhỏ để thương mại |
| Zalo OA, Mini App | Người dùng Zalo | T1, phải tự mở | OA 1–2 tuần; Mini App 3–4 tuần | OA có API 2,5 triệu đ/năm (TB, ghi chú 09) | **Bắt buộc xác thực doanh nghiệp** [10] | Zalo thấy nội dung chat | Gói gia đình | Mini App cấm link điều hướng ra ngoài [10]; chatbot Chống Lừa Đảo đã kiểm link, số, ảnh trong Zalo [11] |
| **MCP từ xa** | Người đã dùng Claude, ChatGPT | T1, khi chủ động hỏi | 6–10 giờ bản gian; 4–6 ngày bản công khai | Gần 0 (AI do bên kia trả) | Claude: gói trả phí, cá nhân nộp được [12]; OpenAI: xác minh cá nhân hoặc tổ chức [13] | Tên miền, mã dấu hiệu | **Không trực tiếp**: OpenAI cấm bán gói số trong plugin [14] | Trợ lý bên kia tự nói "an toàn" |
| Plugin, skill Claude | Như trên | Như trên | 0,5–1 ngày sau MCP | 0 đ | Kho mã công khai [12] | Như MCP | Không | Trùng người dùng với MCP |
| SDK cho ngân hàng | Khách ngân hàng | T2–T3, vị trí tốt nhất | 2–3 tháng | Theo hợp đồng | Pháp nhân, kiểm định bảo mật | Ngân hàng quyết | Cao nhất | App ngân hàng phải tự dừng khi có mã lạ chèn vào [15]: khó nhận mã bên thứ ba |
| **API cho tổ chức** | Ngân hàng, ví, trường | T2–T3 phía đối tác | 1–2 tuần trên `/v2` | 11–20 đ/lượt có AI | Pháp nhân, hợp đồng xử lý dữ liệu | Mã dấu hiệu, tên miền, băm | 5.000 đ/người/tháng (giả định trong FACTS) | Chưa có đối tác |
| **Harness đánh giá** | Nhóm gian lận, đội AI của ngân hàng | Trước khi ra sản phẩm | 2–3 tuần từ bộ đo hiện có | Vài USD mỗi lần chạy | Pháp nhân để ký | **Không có dữ liệu khách** | Theo báo cáo; chưa khảo sát giá | Mới có 176 tin thật (R7): chưa đủ để bán |
| Tổng đài hỏi đáp | Người không dùng smartphone | T1, **chỉ khi đã cúp máy** | 3–4 tuần | Phần mềm 150 đ/phút vượt gói, chưa gồm cước [16], chưa gồm nhận và đọc giọng | Điều kiện cấp số: **chưa xác minh được** | Giọng nói người gọi | Khó | Bị dặn "giữ máy" thì không gọi được; kẻ gian giả đầu số |

## 3. MCP: chuẩn, điện thoại và mã đang có

**Chuẩn hiện hành 2026-07-28:** bỏ phiên và bước bắt tay, mỗi yêu cầu đứng riêng; máy chủ phải có `server/discover` [17]. Xác thực là **tùy chọn**; nếu có thì theo OAuth 2.1 [18] (Cao).
SDK `mcp` 2.3.0 trong `uv.lock` nhận cả năm bản từ 2024-11-05 tới 2026-07-28 (đọc `mcp_types/version.py`), nên không phải nâng cấp.

| | Claude | ChatGPT |
|---|---|---|
| Tự thêm máy chủ | Mọi gói; gói Free một connector [19] | Trang trợ giúp: chỉ Business, Enterprise, Edu, trên web [20]. Diễn đàn OpenAI nói rộng hơn từ 10/2026 (TB, mâu thuẫn) |
| Trên điện thoại | **Được**: thêm trên web rồi đăng nhập lại ở iOS, Android; thêm thẳng trên máy còn beta [21] | Máy chủ tự thêm: **"No - web only"** [20] |
| Khóa cố định trong header | Được ở mọi gói [22] | Bản nộp công khai không nhận khóa cố định [13] |
| Danh bạ | Quét tự động, mặc định vào nhãn Community [12] | Có vòng duyệt; cần đúng 5 ca dương, 3 ca âm và video [13] |

Malwarebytes đã có mặt trong ChatGPT từ 02/2026, kiểm tin, link, số điện thoại [23]. Hướng này có thật nhưng **không phải của riêng ta**. Cái ta có thêm: sổ tên miền chính thức Việt Nam, dấu hiệu tiếng Việt, hỏi người thân.

**Đang có** (`backend/src/hoicon/mcp_servers/threat.py`, `auth.py`; gắn ở `api/main.py` dòng 104): một công cụ `lookup_phone(h1)`; Bearer chỉ lưu băm; 30 lượt/phút, 1.000 lượt/ngày mỗi client; thân ≤ 64 KB; log không có h1.

**Thiếu để mở ra ngoài:**
1. `infra/caddy/Caddyfile` trả 404 cho mọi `/mcp/*`. Giữ nguyên cho `/mcp/threat`, chỉ mở `/mcp/safepause`.
2. SDK mặc định chỉ nhận Host `localhost` ⇒ tên miền thật bị từ chối. Phải truyền `transport_security` với đúng tên miền.
3. `lookup_phone` **không được mở**: trợ lý chat không tính SHA-256 đáng tin, và h1 không muối nên dò được cả dải số.
4. Chưa có công cụ kiểm link, kiểm tin, dù engine đã có sẵn.
5. Thiếu `title` và `readOnlyHint`: danh bạ Claude bắt buộc [12].
6. Hạn mức theo IP vô dụng: mọi lượt từ Claude tới từ máy chủ của Anthropic. Cần trần chung; với ChatGPT dùng thêm `openai/subject` (mã ẩn danh, đúng mục đích này [24]).
7. Chưa có trang tài liệu, chính sách riêng tư, liên hệ hỗ trợ cho danh bạ.

## 4. Kênh gây ấn tượng: "Hỏi SafePause trong Claude"

**Nguyên tắc:** trợ lý bên kia đã đọc được tin. Ta **không nhận chữ thô**, chỉ nhận mã dấu hiệu và tên miền. Nhờ vậy giữ cam kết riêng tư, không tốn AI của ta, và kẻ gian không có chỗ chèn lệnh vào mô hình của ta.

| Công cụ | Tham số | Kết quả |
|---|---|---|
| `check_link` — "Kiểm tên miền" | `hostnames`: 1–3 tên miền, không nhận đường dẫn hay tham số | Mỗi tên: `listed` · `lookalike` · `official_domain` · `unknown`, kèm nguồn và ngày |
| `assess_scam_signals` — "Chấm dấu hiệu" | `signals`: 1–12 mã trong danh sách đóng, lấy từ `rules.vn.json` (`asks_otp`, `safe_account`, `asks_deposit`, `isolate`, `keep_line`…); `hostnames` tùy chọn; `claimed_org` ≤ 60 ký tự, tùy chọn | `level`: `unknown` · `medium` · `high` · `critical`; lý do; tối đa 3 việc nên làm |
| `get_official_contact` — "Tìm kênh chính thức" | `org` ≤ 60 ký tự | Tên miền, hotline từ 54 ngân hàng, ví và 118 tên miền chính thức, kèm nguồn và ngày kiểm; không thấy thì nói không thấy |

Mọi kết quả có `disclaimer` ("Đây là trợ lý AI SafePause…") và `check_number_url` trỏ về `/app`: **số điện thoại kiểm ở đó, băm ngay trên máy**.
Cả ba: `readOnlyHint: true`, `destructiveHint: false`, `openWorldHint: false`.

**Giới hạn và chống lạm dụng**
- Không có giá trị "an toàn". `official_domain` luôn kèm câu "đúng trang chính thức không có nghĩa là yêu cầu trong tin là thật".
- `unknown` một câu duy nhất, không nói "chưa bị phát hiện"; tối đa 3 tên miền mỗi lượt: khó dùng để dò.
- Không tải URL, không gọi RDAP theo yêu cầu từ MCP, không gọi LLM, không gửi Zalo hay thông báo (luật 5).
- Không lặp lại chữ người gọi gửi, trừ tên miền đã chuẩn hóa. Log chỉ có tên công cụ và mức.
- Gian trưng bày: một khóa Bearer riêng (`McpGuard` có sẵn), xóa sau 25/12. Bản công khai: không đăng nhập, trần chung mỗi phút và mỗi ngày, công tắc tắt.
- Mô tả công cụ chỉ nói nó làm gì. Danh bạ Claude từ chối mô tả dặn Claude cách cư xử [12], nên **không ép được** Claude thôi nói "an toàn". Phải đo.

**Việc làm (6–10 giờ):** file máy chủ và ba công cụ gọi engine 3–4 giờ · Host, Caddy, khóa 1 giờ · test hợp đồng, test không lộ chữ thô 1–2 giờ · thêm connector, thử trên iPhone, 20 câu hỏi gài 1–3 giờ. Gian mở ngày mai: chưa xong tối 22/12 thì trình diễn từ 23/12.

**Kịch bản 60 giây, trên iPhone của chủ dự án:** đọc cho Claude "Có người xưng công an, bảo em chuyển tiền vào tài khoản an toàn và đừng nói với ai" → Claude gọi `assess_scam_signals` → hiện mức rất cao, ba việc nên làm → "Cho em kênh chính thức của Vietcombank" → `get_official_contact` hiện nguồn → chốt: "Lõi này đang chạy trong app web; hôm nay Claude gọi nó, ngày mai app ngân hàng gọi nó."
Dự phòng khi mạng kém: video quay sẵn và bản Claude trên laptop. Không để kênh này thay phần demo chính.

**Bước hai (sau 07/01):** giao diện trong khung chat (MCP App). Claude hiện được trên iOS, Android [25]. Ô nhập số nằm trong khung, băm ngay tại đó rồi mới gửi h1 (Thấp, phải thử).

## 5. Tính kinh tế

Giá Claude Haiku 5.5: 0,10 USD/1M token vào, 0,50 USD/1M token ra, khi prompt ≤ 100.000 token [26]. Tỷ giá 26.100 đ (Vietcombank bán ra 09/10/2026).

`chi phí lượt = (token vào × 0,10 + token ra × 0,50) / 1.000.000 × tỷ giá`

| | Token vào | Token ra | USD | Đồng |
|---|---|---|---|---|
| Lượt thường | 2.900 | 250 | 0,000415 | **≈ 11** |
| Lượt trần (tin 4.000 ký tự, ra 450) | 5.500 | 450 | 0,000775 | **≈ 20** |
| Lượt qua MCP, hoặc chỉ dùng luật | 0 | 0 | 0 | 0 |

Token vào là **ước tính** từ prompt 3.707 ký tự và `MAX_TOKENS = 450`; chốt lại bằng `cost_usd` trong `sp_checks`.

`chi phí gia đình/tháng = số người × lượt mỗi người × chi phí lượt`. Bốn người × 15 lượt = 60 lượt ⇒ **650–1.200 đ/tháng**, tức 1,4–2,7% của 45.000 đ thu bình quân. AI không phải khoản chi lớn.

**Lỗ hổng cần sửa:** hạn mức gói gia đình trong spec 060 là 300 lượt/ngày. Dùng hết là 9.000 lượt/tháng ⇒ **97.000–182.000 đ, vượt giá gói 49.000 đ**. Gói miễn phí 60 lượt/ngày có thể tốn 19.500–36.400 đ/người/tháng.
Đề xuất: 1.000 lượt AI/gia đình/tháng (11.000–20.000 đ) và 10 lượt AI/ngày cho gói miễn phí; hết thì chạy luật, không chặn. Trần toàn hệ thống 2 USD/ngày hiện tại đủ 2.580–4.800 lượt.

## 6. Thứ tự 12 tháng

| Khi nào | Việc | Điều kiện đi tiếp (đề xuất) |
|---|---|---|
| 22/12–07/01 | Kênh 1 chạy chắc trên iPhone; MCP ở gian | 5 gia đình dùng thật |
| 01–03/2027 | Kênh 2: máy thật, kiểm thử kín 14 ngày, Play | 30 gia đình; đo được báo nhầm |
| 04–06/2027 | Lập pháp nhân; báo cáo đánh giá thử miễn phí cho một trường hoặc ví; bộ tin ≥ 1.000 mẫu | Một đơn vị ký thử |
| 07–12/2027 | Kênh 3: API cho đơn vị đầu tiên | Hết 30/06 chưa ai ký ⇒ **đổi kênh 3 sang Zalo OA** |

**Vì sao loại, hoặc hoãn:** app iOS gốc: Phím tắt phủ phần lớn giá trị, làm khi đã có số liệu · tiện ích trình duyệt: sai thiết bị, sai lúc, đã có bản phi lợi nhuận · Safari: để dành làm bước đầu vào App Store khi không có Mac · bàn phím: thấy phím gõ, mất niềm tin · Zalo OA, Mini App: thiếu pháp nhân; Zalo Bot vẫn giữ làm **đường báo người thân** trong lõi · SDK: quy định và mua sắm của ngân hàng quá dài, API thay được · tổng đài: không gọi được đúng lúc bị giữ máy, chưa rõ điều kiện cấp số · MCP, plugin: giữ chạy vì gần như miễn phí, nhưng không tính vào kế hoạch doanh thu.

## 7. Cần chủ dự án quyết

1. **MCP có nhận chữ thô hoặc số thô không?** Mặc định: không. Nhận thì tiện hơn, nhưng chữ và số thô đi qua máy chủ, trái SC-4 và câu "số được băm trước khi rời máy".
2. **Tổng đài AI nghe giọng người gọi đến.** Người dùng tự gọi nên khác nghe lén, nhưng là xử lý giọng nói và dễ bị hiểu là trái cam kết. Mặc định: không làm trong 12 tháng.
3. **Lập pháp nhân khi nào.** Đây là điều chặn cùng lúc thu tiền, Zalo OA, Mini App và hợp đồng đối tác.
4. **Hạ hạn mức** như mục 5.
5. **Nộp danh bạ Claude bằng tài khoản nào:** tài khoản nộp là chủ của mục đó.

## 8. Phải thử trên máy thật

1. Connector thêm trên web có hiện và gọi được trong app Claude trên iPhone 11 Pro Max không; có hỏi xin phép mỗi lượt không.
2. 20 câu gài: Claude có tự nói "an toàn" khi kết quả là `unknown` không. **Nói dù một lần thì sửa câu trong kết quả trước khi trình diễn.**
3. Claude chọn đúng mã dấu hiệu cho tin Việt không; so với `rules.vn.json` trên bộ 176 tin.
4. Wi-Fi hội trường; đường hầm HTTPS có giữ kết nối từ máy chủ Anthropic không.
5. Menu Phím tắt đè lên app ngân hàng (R6): quyết định kênh 1 mạnh tới đâu.

## Nguồn

Mức Cao trừ khi ghi khác.
1. https://support.google.com/googleplay/android-developer/answer/14151465
2. https://developer.apple.com/documentation/callkit/identifying-and-blocking-calls
3. https://developer.apple.com/programs/enroll/ · https://developer.apple.com/help/account/membership/program-enrollment/ (TB)
4. https://developer.chrome.com/docs/webstore/program-policies/limited-use
5. https://chongluadao.vn/en/download (TB)
6. https://developer.apple.com/documentation/safariservices/packaging-and-distributing-safari-web-extensions-with-app-store-connect — có người dùng Windows báo không thấy công cụ: https://developer.apple.com/forums/thread/845253 (TB)
7. https://developer.apple.com/documentation/uikit/configuring-open-access-for-a-custom-keyboard
8. https://developer.apple.com/library/archive/documentation/General/Conceptual/ExtensibilityPG/CustomKeyboard.html (TB)
9. https://bot.zaloplatforms.com/
10. https://docs.zaloplatforms.com/docs/MA/intro/censorship-overview — Mini App. OA xác thực cần đăng ký kinh doanh: https://helpcenter.esms.vn/thong-tin-dich-vu/tra-cuu-thong-tin-ho-so/zalo/zalo-oa/quy-trinh-tao-zalo-oa (TB). Giá OA: https://zalo.solutions/oa/pricing (TB, lấy từ `notes/09`)
11. https://chongluadao.vn/blog/en/2026/01/huong-dan-su-dung-chatbot-ai-cua-chong-lua-dao-tren-zalo/ (TB)
12. https://claude.com/docs/directory/publish · https://claude.com/docs/connectors/building/submission · https://claude.com/docs/connectors/building/review-criteria
13. https://developers.openai.com/apps-sdk/deploy/submission
14. https://developers.openai.com/apps-sdk/app-submission-guidelines
15. Thông tư 50/2024, sửa bởi Thông tư 77/2025/TT-NHNN, hiệu lực 01/03/2026: https://luatvietnam.vn/tin-van-ban-moi/tu-01-3-2026-mobile-banking-tu-dong-dung-hoat-dong-khi-phat-hien-3-dau-hieu-bat-thuong-186-106475-article.html (TB). "Khó nhận mã bên thứ ba" là suy luận của nhóm
16. https://stringee.com/vi/pricing-call
17. https://modelcontextprotocol.io/specification/2026-07-28/changelog
18. https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization
19. https://claude.com/docs/connectors/custom/add-unlisted
20. https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-connectors · thảo luận mâu thuẫn: https://community.openai.com/t/mcp-server-tools-now-in-chatgpt-developer-mode/1357233 (TB)
21. https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities
22. https://claude.com/docs/connectors/building/authentication
23. https://www.malwarebytes.com/blog/product/2026/02/scam-checking-just-got-easier-malwarebytes-is-now-in-chatgpt
24. https://developers.openai.com/apps-sdk/reference
25. https://support.claude.com/en/articles/13454812-use-interactive-connectors-in-claude
26. https://platform.claude.com/docs/en/about-claude/pricing — tỷ giá: https://baomoi.com/gbp-t45464250.epi (TB)

Nội bộ: `R6-iphone-dung-luc.md`, `R7-sota-phat-hien-lua-dao.md`, `notes/09_agentic_ai_tech_feasibility.md`, `docs/adr/ADR-010-kenh-zalo.md`.
