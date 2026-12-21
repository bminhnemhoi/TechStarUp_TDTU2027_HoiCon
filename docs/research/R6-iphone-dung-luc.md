# R6 — Đưa SafePause lên iPhone đúng lúc (Phím tắt, Chạm vào mặt sau, app web)

Ngày tra: 21/12/2026. Máy đích: iPhone 11 Pro Max (A13). Nghiên cứu trên tài liệu, **chưa thử trên máy thật**.

Độ tin cậy: **Cao** = đã mở nguồn của Apple/WebKit hoặc chuỗi giao diện gốc của iOS. **Vừa** = nguồn thứ ba đã mở, hoặc suy ra trực tiếp từ nguồn Cao. **Thấp** = chỉ thấy ở kết quả tìm kiếm, hoặc chưa có nguồn.

## Trả lời dứt khoát

| Câu | Kết luận | Tin cậy |
|---|---|---|
| 4a. Tự chạy khi mở app | Được, không hỏi lại. Nhãn đúng là **"Chạy ngay lập tức"**, không phải "Chạy ngay" [1][2][3] | Cao |
| 4a. Nhiều app một lần | Được: iOS 18, 26, 27 đều có chuỗi "Bất kỳ trong số … ứng dụng" trong màn hình tạo tự động hóa [3]. Tài liệu Apple chỉ viết "một ứng dụng", one sec khuyên chọn từng app [1][4] | Vừa |
| 4a. Quay lại từ App Switcher | **Có hỏi lại.** Apple: "Được mở" kích hoạt khi "mở hoặc chuyển đổi sang" ứng dụng [1] | Cao |
| 4b. Tên tác vụ | Đủ tên Việt và Anh, giống nhau ở iOS 26.7.1 và 27.0.1, xem bảng dưới [3] | Cao |
| 4b. Đọc chữ tiếng Việt | Có từ iOS 18; iOS 17 chưa có [5]. Cần iPhone XS/XR trở lên, nên iPhone 11 Pro Max dùng được | Cao / Vừa |
| 4c. Chạm vào mặt sau | Được: iPhone 8 trở lên, iOS 14 trở lên, gán được phím tắt [6] | Cao |
| 4c. Bảng chia sẻ | Nhận được hình ảnh, văn bản, URL [7] | Cao |
| 4d. Chia sẻ | Dựng trên iPhone, gửi bằng liên kết iCloud. **Không tìm thấy cách ký tệp `.shortcut` trên Windows** | Vừa |
| 4e. Thông báo đẩy | Từ iOS 16.4, chỉ khi đã thêm vào Màn hình chính và người dùng tự bấm nút xin quyền [8] | Cao |
| 4e. Dùng chung dữ liệu với Safari | **Không** chung bộ nhớ và service worker. Cookie chỉ được chép một lần lúc cài (từ 17.2) [9] | Vừa |
| 4e. Liên kết mở thẳng app đã cài | **Đừng trông cậy.** Phím tắt mở Safari, không mở app [9]; một bài khác nói đôi khi có thể [10] | Vừa |
| 4e. Chia sẻ thẳng vào app web | Không có Share Target trên iOS, lỗi WebKit 194593 còn mở ngày 04/12/2026 [11] | Cao |
| 4e. Giới hạn 7 ngày | App trên Màn hình chính có bộ đếm riêng, WebKit không dự kiến xóa dữ liệu của nó [12] | Cao |
| 4f. Vòng lặp | Thiết kế "menu hai mục" **không lặp**, miễn là không bao giờ có tác vụ mở lại app ngân hàng [4][13] | Vừa |

Hệ quả cho sản phẩm:

1. Trang `/app` phải kiểm tin được **khi chưa đăng nhập**, vì phím tắt mở Safari chứ không mở app đã cài.
2. Lời nhắc chính phải nằm **ngay trong menu** của phím tắt. Menu chạy trên máy, còn trang `/dung` cần mạng.
3. Câu chữ hướng dẫn phải ghi "Chạy ngay lập tức".

## Tên tác vụ và nút

Lấy từ chuỗi giao diện gốc của iOS, qua kho Apple Localization Terms Glossary (không chính thức, đọc từ tệp hệ điều hành) [3].

| Tiếng Anh | Tiếng Việt |
|---|---|
| Take Screenshot | Chụp ảnh màn hình |
| Extract Text from Image | Trích xuất văn bản từ hình ảnh |
| URL Encode | Mã hóa URL |
| Open URLs | Mở URL |
| Choose from Menu | Chọn từ menu |
| Stop This Shortcut | Dừng phím tắt này |
| Shortcut Input | Đầu vào phím tắt |
| If there's no input | Nếu không có đầu vào |
| Is Opened | Được mở |
| Run Immediately / Run After Confirmation | Chạy ngay lập tức / Chạy sau khi xác nhận |
| Notify When Run | Thông báo khi chạy |
| Allow Running When Locked | Cho phép chạy khi bị khóa |
| Show in Share Sheet | iOS 26: Trong Bảng chia sẻ · iOS 27: Hiển thị trong Bảng chia sẻ |
| Receive What's On Screen | Nhận nội dung trên màn hình |
| Add to Home Screen / Open as Web App | Thêm vào Màn hình chính / Mở dưới dạng ứng dụng web |

## Các điểm phải biết

**Phần sau dấu `#`.** Theo chuẩn URL, phần này do trình duyệt xử lý và không gửi lên máy chủ, nên hợp với quyền riêng tư. Tôi **không tìm được nguồn** xác nhận tác vụ "Mở URL" giữ nguyên nó: phải thử. Safari vẫn có thể lưu cả địa chỉ vào lịch sử, nên trang cần đọc xong rồi gọi `history.replaceState` để xóa ngay.

**Độ dài URL.** Đo bằng mã: 2.000 ký tự tiếng Việt có dấu thành **5.653** ký tự sau mã hóa (6.335 nếu dấu ở dạng tách rời, 2.868 nếu không dấu). Không có con số giới hạn chính thức của Apple; nguồn thứ cấp nêu 80.000 ký tự (Thấp). Trên Safari máy Mac (macOS 11), thanh địa chỉ từng cắt phần hiển thị ở 4.096 ký tự nhưng vẫn tải đủ địa chỉ [14]; chưa có nguồn cho iPhone. Đề xuất: trang nhận tối đa 2.000 ký tự, dài hơn thì cắt và báo rõ cho người dùng.

**Máy đang khóa.** iOS có sẵn thông báo "Vui lòng mở khóa thiết bị của bạn để chạy phím tắt này" [3]. Với "Khoảng dừng" điều này gần như không xảy ra, vì phải mở khóa mới mở được app ngân hàng (Vừa).

**Menu hiện trên app ngân hàng.** Không có nguồn nào mô tả đúng trường hợp này. Người dùng AppleVis từng báo phím tắt cần nhập liệu bị lỗi khi chạy ngoài app Phím tắt ở iOS 17/18 (Thấp). **Đây là rủi ro lớn nhất, phải thử đầu tiên.**

**Độ trễ.** one sec cho biết tự động hóa từng chậm sau iOS 16, cải thiện ở 18.3 và nhanh trở lại từ iOS 26 [15]. Không có số đo, nên không được hứa số giây.

**iOS 27 đổi cách làm.** Tự động hóa nằm trong phím tắt và chia sẻ được cùng phím tắt, nhưng **bị tắt sẵn** trên máy người nhận [16]. Người nhận có thể phải chọn lại app rồi bật lên; có một lỗi đã biết khi bấm "Thêm phím tắt" [17]. Để chạy không hỏi trên iOS 27, Apple hướng dẫn bật "Cho phép chạy khi bị khóa" [2].

**Tin báo chưa xác minh.** Một chủ đề trên diễn đàn Apple nói bước "Mở URL" trong tự động hóa biến mất sau iOS 26.3. Trang không mở được (Thấp), hãy kiểm khi thử.

## Công thức 1 — "Hỏi SafePause"

Dựng một lần trên iPhone, rồi chia sẻ bằng liên kết iCloud.

1. Mở **Phím tắt**, chạm dấu **+**, đặt tên **Hỏi SafePause**.
2. Thêm tác vụ **Chụp ảnh màn hình**.
3. Thêm **Trích xuất văn bản từ hình ảnh**. Đầu vào là ảnh chụp ở bước 2.
4. Thêm **Mã hóa URL**. Đầu vào là văn bản ở bước 3. Chỉ mã hóa phần chữ, không mã hóa cả địa chỉ.
5. Thêm **Mở URL**, gõ `https://<máy chủ>/app#t=`, chèn biến **kết quả của Mã hóa URL**, rồi gõ tiếp `&c=shortcut`.
6. Chạm **Xong**. Chạy thử một lần trong app Phím tắt và cho phép các quyền iPhone hỏi.

Gán vào mặt sau máy: **Cài đặt → Trợ năng → Cảm ứng → Chạm vào mặt sau → Chạm hai lần** (hoặc Chạm ba lần) **→ Hỏi SafePause**. Nên chọn ba lần nếu người dùng hay chạm nhầm.

**Bản cho Bảng chia sẻ** — làm thành phím tắt riêng, tên **Gửi SafePause**:

1. Tạo phím tắt mới, chạm biểu tượng thông tin (i), bật **Trong Bảng chia sẻ** (iOS 27: **Hiển thị trong Bảng chia sẻ**).
2. Ở tác vụ nhận đầu vào vừa hiện ra, chỉ giữ **Hình ảnh**, **Văn bản**, **URL**.
3. Thêm tác vụ điều kiện **Nếu**: nếu **Đầu vào phím tắt** là hình ảnh thì **Trích xuất văn bản từ hình ảnh**; nếu không thì dùng thẳng **Đầu vào phím tắt**.
4. Thêm **Mã hóa URL** rồi **Mở URL** như bước 4 và 5 ở trên.

Cách kiểm kiểu dữ liệu trong tác vụ **Nếu** chưa thử. Nếu không chạy, hãy tách thành hai phím tắt, một cho ảnh và một cho chữ.

## Công thức 2 — "Khoảng dừng"

**iOS 26:**

1. **Phím tắt → Tự động hóa →** dấu **+** **→ Tạo mục tự động hóa cá nhân** (nếu có) **→ Ứng dụng**.
2. Chạm **Chọn**, đánh dấu các app ngân hàng và ví. Giữ **Được mở**, bỏ chọn mục khi đóng app.
3. Chọn **Chạy ngay lập tức**. Chạm **Tiếp**.
4. Tạo tự động hóa trống, thêm tác vụ **Chọn từ menu**.
5. Lời nhắc: *"Có ai đang gọi hoặc nhắn bảo bác chuyển tiền không?"*
6. Hai mục:
   - **Có, giúp tôi dừng lại** → thêm **Mở URL** `https://<máy chủ>/dung`.
   - **Không, tôi tự làm** → để trống. Phím tắt kết thúc, app ngân hàng vẫn ở trước mặt.
7. Chạm **Xong**.

**iOS 27:** tạo phím tắt có bước 4–6, mở trình sửa, chạm **Tự động hóa**, chọn điều kiện **Ứng dụng → Được mở**, chọn app. Vào **Sửa → Thông tin → Quyền riêng tư**, bật **Cho phép chạy khi bị khóa** để không bị hỏi lại.

**Không được thêm** tác vụ "Mở ứng dụng" trỏ về app ngân hàng: nó kích hoạt lại điều kiện và lặp vô tận [4].

**Cái giá phải chấp nhận:** mỗi lần chuyển đi rồi quay lại app ngân hàng (ví dụ sang Tin nhắn lấy OTP), menu hỏi lại. Nên chỉ bật cho người có nguy cơ cao, và gọi đó là "lời nhắc", không gọi là "chặn".

## Phải thử trên máy thật trước khi công bố

1. Menu có hiện đè lên app ngân hàng không, hay chỉ là biểu ngữ phải chạm vào.
2. Chọn nhiều app trong một tự động hóa có chạy với từng app không.
3. Địa chỉ Safari nhận được có còn nguyên phần sau `#` không, với tin ngắn và tin 2.000 ký tự.
4. Chất lượng đọc chữ tiếng Việt trên ảnh chụp Zalo và Tin nhắn.
5. Quay lại từ App Switcher: có hỏi lại không, và có khó chịu không.
6. Các hộp xin quyền ở lần chạy đầu, và bước "Mở URL" còn giữ sau khi lưu không.
7. App ngân hàng nào chặn chụp màn hình (ảnh đen).

## Nguồn

Đã mở, trừ khi ghi khác.

1. Apple, điều kiện kích hoạt — https://support.apple.com/vi-vn/guide/shortcuts/apde31e9638b/ios
2. Apple, tự chạy và iOS 27 — https://support.apple.com/vi-vn/guide/shortcuts/apd602971e63/ios · https://support.apple.com/guide/shortcuts/add-automations-apdfbdbd7123/ios
3. Chuỗi giao diện iOS 27.0.1 (24A446), 26.7.1 (23H30), 18.7.10 — https://applelocalization.com/ios (framework WorkflowUI, WorkflowKit, ActionKit)
4. one sec — https://feedback.one-sec.app/help/articles/3470183 (cảnh báo vòng lặp chỉ thấy qua tìm kiếm)
5. Apple, tính năng theo ngôn ngữ — https://www.apple.com/ios/feature-availability/ (so bản lưu 11/2023 và 11/2024); yêu cầu máy: https://support.apple.com/120004 (qua tìm kiếm)
6. Apple — https://support.apple.com/vi-vn/111772 · https://support.apple.com/vi-vn/guide/iphone/iphaa57e7885/ios
7. Apple — https://support.apple.com/vi-vn/guide/shortcuts/apd7644168e1/ios · https://support.apple.com/vi-vn/guide/shortcuts/apd163eb9f95/ios
8. WebKit — https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
9. firt.dev, cập nhật 13/10/2026 — https://firt.dev/notes/pwa-ios/
10. Habr, 01/2026 — https://habr.com/en/articles/989862
11. WebKit — https://bugs.webkit.org/show_bug.cgi?id=194593
12. WebKit — https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/
13. Diễn đàn Apple, luồng 850613 — https://developer.apple.com/forums/thread/850613
14. WebKit — https://bugs.webkit.org/show_bug.cgi?id=231652
15. one sec — https://feedback.one-sec.app/help/articles/7569907-shortcut-automations-are-slow-ios
16. MacStories — https://www.macstories.net/stories/ios-and-ipados-27-review/13/
17. one sec — https://tutorials.one-sec.app/en/articles/10309122
