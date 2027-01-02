import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Quyền riêng tư và điều khoản",
  description: "SafePause nhận gì, giữ bao lâu, gửi cho ai và bạn xóa bằng cách nào. Viết để đọc được.",
  alternates: { canonical: "/quyen-rieng-tu" },
};

// Mỗi dòng phải khớp với backend/src/hoicon/safepause/models.py, services/cleanup.py, spec 060 mục 5, 8 và app Android
// (apps/android/callguard: Store.kt, GuardService.kt; spec 062 mục 9). Đổi hành vi thì sửa trang này cùng lúc.
const DATA: { what: string; why: string; keep: string }[] = [
  { what: "Chữ của tin bạn gửi kiểm, đã che số và email", why: "So với luật, dữ liệu lừa đảo, và cho trợ lý AI đọc nếu bạn cho phép", keep: "30 ngày. Chưa có tài khoản: chỉ giữ mức kết quả và loại dấu hiệu, không giữ chữ. Có tài khoản và bật lịch sử: thêm một trích đoạn tối đa 400 ký tự" },
  { what: "Mã băm và 3 số cuối của số điện thoại, số tài khoản trong tin", why: "Tra xem số đó đã bị báo lừa đảo chưa", keep: "Chỉ lưu khi bạn chủ động báo xấu số đó" },
  { what: "Tên miền của đường link", why: "Tra trong kho lừa đảo, danh sách trang chính thức và ngày đăng ký tên miền", keep: "Ngày đăng ký tên miền được nhớ 7 ngày, không gắn với bạn" },
  { what: "Email, tên hiển thị, mật khẩu đã băm", why: "Đăng nhập", keep: "Tới khi bạn xóa tài khoản" },
  { what: "Vòng tin cậy, câu trả lời của người nhà", why: "Gửi và nhận lời nhờ xem giúp", keep: "Tới khi bạn rời vòng hoặc xóa tài khoản. Link nhờ xem giúp hết hạn sau 24 giờ" },
  { what: "Địa chỉ nhận thông báo của trình duyệt", why: "Báo cho bạn khi người nhà nhờ xem giúp, khi họ trả lời, hoặc khi máy của ba mẹ ngừng bảo vệ", keep: "Tới khi bạn tắt thông báo hoặc đăng xuất" },
  { what: "Mức báo người thân bạn chọn, và lời nhắn SafePause tự gửi theo mức đó", why: "Chỉ khi bạn chọn tự báo: gửi cho vòng tin cậy lời nhắn đã che số lúc có dấu hiệu lừa, lúc bạn bấm nút dừng, hoặc (app Android) lúc bạn nghe máy một số lạ", keep: "Lựa chọn: ghi vào sổ đồng ý tới khi xóa tài khoản. Lời nhắn: link hết hạn sau 24 giờ, bản ghi xóa sau 30 ngày kể từ lúc hết hạn" },
  { what: "App Android: âm thanh qua micro trong lúc gọi, khi bạn bật nghe cùng. Micro thu cả giọng bạn, người gọi và tiếng xung quanh", why: "Nhận ra các cụm hay gặp trong lừa đảo, như «chuyển tiền», ngay trên điện thoại", keep: "Không lưu. Âm thanh chỉ nằm trong bộ nhớ tạm của điện thoại lúc đang nghe rồi bị ghi đè. Không ghi âm, không lưu bản chép, không gửi đi" },
  { what: "App Android: lời nhắn gửi người thân, gồm các cụm dấu hiệu nghe được và 3 số cuối của số gọi tới. Ở mức báo cả khi nghe máy số lạ: thêm một câu báo bạn đang nghe số lạ, kèm 3 số cuối", why: "Báo vòng tin cậy theo mức bạn chọn, hoặc khi bạn bấm Báo người thân. Chỉ có cụm trong danh sách dấu hiệu, không có câu nói hay âm thanh", keep: "Link hết hạn sau 24 giờ, bản ghi xóa sau 30 ngày kể từ lúc hết hạn" },
  { what: "App Android: lựa chọn cho app nghe cuộc gọi số lạ, nghe cả cuộc gọi người trong danh bạ, Zalo, Messenger, và báo người thân khi bạn nghe máy số lạ", why: "Ghi lại bạn đã đồng ý điều gì, theo phiên bản nào của trang này", keep: "Ghi vào sổ đồng ý tới khi xóa tài khoản, mỗi lần bật hay tắt thêm một dòng. Chưa đăng nhập trong app thì lựa chọn nghe chỉ lưu trên điện thoại" },
  { what: "App Android: phiên đăng nhập", why: "Để app gửi lời nhắn tới người thân bằng tài khoản của bạn", keep: "Máy chủ chỉ giữ bản băm của mã phiên. App ghép bằng mã: tự gia hạn khi app còn kết nối, hết hạn sau 30 ngày không kết nối. App đăng nhập bằng email: hết hạn 30 ngày sau khi đăng nhập, rồi phải đăng nhập lại. Đăng xuất là hết hiệu lực ngay. Mất máy: đăng nhập bằng email thì đổi mật khẩu ở Cài đặt trên web; ghép bằng mã thì gỡ máy khỏi vòng tin cậy và nhắn chúng tôi để thu hồi. Trên điện thoại, mã phiên nằm trong vùng lưu trữ mã hóa của app tới khi bạn đăng xuất" },
  { what: "App Android đã ghép bằng mã: lần cuối máy báo về, và quyền nào đang tắt", why: "Báo vòng tin cậy khi máy ngừng bảo vệ", keep: "Trạng thái mới nhất: tới khi xóa dữ liệu của máy đó. Lịch sử có đang bảo vệ hay không, mỗi 15 phút một dòng: 90 ngày" },
  { what: "App Android: số bạn đánh dấu lừa đảo", why: "Báo đỏ khi số đó gọi lại", keep: "Chỉ ở dạng băm, chỉ trên điện thoại, đã mã hóa, không gửi lên máy chủ. Gỡ app hoặc xóa dữ liệu app là mất" },
  { what: "Việc cần làm và đơn trình báo trong Giờ vàng", why: "Giúp bạn đi từng bước sau khi lỡ chuyển tiền", keep: "Tối đa 12 tháng, hoặc tới khi bạn xóa tài khoản" },
  { what: "Lần bạn mở Khoảng dừng khi đã đăng nhập: lúc nào, ba câu trả lời, và bạn dừng hay đi tiếp", why: "Đếm số lần dừng lại để biết SafePause có ích không", keep: "12 tháng" },
  { what: "Bài diễn tập: câu bạn trả lời, đã che số, và nhận xét", why: "Chỉ ra chỗ nên dừng lại sau bài tập", keep: "90 ngày. Chưa có tài khoản: 1 ngày" },
  { what: "Email công việc, tên người liên hệ khi tổ chức để lại lời nhắn", why: "Trả lời bạn", keep: "Tối đa 12 tháng, hoặc tới khi bạn yêu cầu xóa" },
];

const SECTIONS: { id: string; title: string; body: ReactNode }[] = [
  {
    id: "du-lieu",
    title: "SafePause nhận gì và giữ bao lâu",
    body: (
      <table className="sp-table">
        <thead>
          <tr>
            <th scope="col">Dữ liệu</th>
            <th scope="col">Để làm gì</th>
            <th scope="col">Giữ bao lâu</th>
          </tr>
        </thead>
        <tbody>
          {DATA.map((row) => (
            <tr key={row.what}>
              <th scope="row">{row.what}</th>
              <td data-label="Để làm gì">{row.why}</td>
              <td data-label="Giữ bao lâu">{row.keep}</td>
            </tr>
          ))}
        </tbody>
      </table>
    ),
  },
  {
    id: "khong-lam",
    title: "Những thứ SafePause không làm",
    body: (
      <ul>
        <li>Không ghi âm cuộc gọi. Trang web không nghe cuộc gọi.</li>
        <li>
          App SafePause cho Android (tải ở trang Cài lên điện thoại) chỉ nghe khi bạn đồng ý và bật. Mặc định chỉ nghe cuộc gọi từ số lạ; nghe cả cuộc gọi người trong danh bạ, Zalo, Messenger là tùy chọn riêng. App nghe ngay trên điện thoại, hiện thẻ báo đang nghe, tắt được bất cứ lúc nào. Micro thu cả giọng bạn, người gọi và tiếng xung quanh, nhưng app không lưu, không gửi âm thanh hay lời nói đi đâu, chỉ so với danh sách cụm hay gặp trong lừa đảo.
        </li>
        <li>Rời điện thoại chỉ có lời nhắn tới người thân, khi bạn chọn báo: các cụm dấu hiệu nghe được và 3 số cuối của số gọi tới.</li>
        <li>Không đọc tin nhắn, danh bạ hay ứng dụng khác trong máy. SafePause chỉ thấy phần bạn dán, chụp hoặc chia sẻ vào.</li>
        <li>Không tự mở đường link bạn gửi kiểm.</li>
        <li>Không hỏi mật khẩu ngân hàng, mã OTP hay số căn cước.</li>
        <li>Không bán dữ liệu, không đặt quảng cáo, không gắn công cụ theo dõi của bên khác.</li>
      </ul>
    ),
  },
  {
    id: "tren-may",
    title: "Phần nằm lại trên máy bạn",
    body: (
      <>
        <p>Ảnh chụp màn hình và mã QR được đọc ngay trên máy. Ảnh không được gửi đi, chỉ phần chữ đã che số mới rời máy khi bạn bấm kiểm.</p>
        <p>Số người nhà dùng ở nút gọi trong khoảng dừng, câu hỏi mật của gia đình và lựa chọn không dùng AI chỉ lưu trong trình duyệt của bạn. Xóa dữ liệu trình duyệt là mất.</p>
        <p>Nếu bạn bấm nút nói thay vì gõ, việc chuyển giọng thành chữ do trình duyệt làm và có thể đi qua máy chủ của Apple hoặc Google.</p>
      </>
    ),
  },
  {
    id: "ai",
    title: "Trợ lý AI đọc gì",
    body: (
      <>
        <p>Phần AI dùng Claude của công ty Anthropic, có máy chủ ở nước ngoài. Claude chỉ nhận chữ đã che số, tên miền và các dấu hiệu mà luật đã tìm thấy. Tên, email và tài khoản của bạn không được gửi kèm.</p>
        <p>
          Bạn chọn <strong>Không dùng trợ lý AI</strong> ngay dưới ô kiểm, hoặc tắt trong phần Cài đặt. Khi đó tin chỉ được so với luật và dữ liệu, kết quả vẫn có.
        </p>
        <p>AI chỉ được nâng mức cảnh báo, không được hạ. AI có thể sai. Hãy tự kiểm lại qua số điện thoại hoặc trang chính thức trước khi chuyển tiền.</p>
      </>
    ),
  },
  {
    id: "ai-thay",
    title: "Ai khác nhìn thấy",
    body: (
      <ul>
        <li>Người nhà bạn chọn gửi: thấy tóm tắt đã che số và tên hiển thị của bạn. Ai cầm đường link cũng mở được trong 24 giờ, nên chỉ gửi cho người bạn tin.</li>
        <li>Apple, Google hoặc Mozilla: chuyển thông báo tới trình duyệt của bạn nếu bạn bật thông báo.</li>
        <li>Nơi quản lý tên miền: nhận tên miền cần tra ngày đăng ký, không biết ai hỏi.</li>
        <li>Người phụ trách SafePause: đọc phần bạn gửi khi báo kết quả sai, đã che số. Mọi thao tác quản trị đều có nhật ký.</li>
      </ul>
    ),
  },
  {
    id: "quyen",
    title: "Quyền của bạn",
    body: (
      <>
        <p>Trong phần Cài đặt của ứng dụng, bạn làm được ngay, không phải xin ai:</p>
        <ul>
          <li>Tải toàn bộ dữ liệu của mình về máy.</li>
          <li>Tắt lịch sử, tắt AI, tắt thông báo, tắt tự báo người thân. Mỗi lần đồng ý hay rút lại đều được ghi vào sổ.</li>
          <li>Trong app Android: tắt nghe cùng, hoặc chỉ cho nghe khi số lạ gọi.</li>
          <li>Xóa từng lượt kiểm, hoặc xóa tài khoản. Xóa tài khoản là xóa hẳn mọi dữ liệu ở trên khỏi hệ thống đang chạy, trừ nhật ký quản trị chỉ còn mã số không có tên. Bản sao lưu đã mã hóa còn giữ dữ liệu cũ thêm khoảng 4 tuần rồi mới bị xóa.</li>
        </ul>
        <p>
          Không có tài khoản mà cần hỏi về dữ liệu, bạn nhắn qua{" "}
          <a className="sp-link" href="/to-chuc#lien-he">
            biểu mẫu liên hệ
          </a>
          .
        </p>
      </>
    ),
  },
  {
    id: "cookie",
    title: "Cookie",
    body: (
      <p>
        Có hai cookie, đều để trang chạy được: một cái giữ đăng nhập, một cái là mã ngẫu nhiên để máy chưa đăng nhập xem lại câu trả lời của người nhà. Cả hai hết hạn sau 30 ngày. Không có cookie quảng cáo.
      </p>
    ),
  },
  {
    id: "dieu-khoan",
    title: "Điều khoản sử dụng",
    body: (
      <>
        <p>SafePause do một nhóm sinh viên Trường Đại học Tôn Đức Thắng xây dựng và đang ở giai đoạn thử nghiệm. Dùng SafePause nghĩa là bạn đồng ý với những điều sau:</p>
        <ul>
          <li>Kết quả là lời khuyên để dừng lại và kiểm thêm. SafePause không phải công an, ngân hàng hay luật sư, và không bảo đảm phát hiện mọi vụ lừa đảo.</li>
          <li>Bạn tự quyết định việc chuyển tiền. SafePause không giữ tiền và không chặn giao dịch.</li>
          <li>Đã lỡ chuyển tiền thì gọi ngân hàng và trình báo công an ngay, đừng chờ kết quả kiểm tin.</li>
          <li>Không dùng SafePause để thử cách lách cảnh báo, gửi nội dung của người khác khi họ không cho phép, hay báo xấu người vô can.</li>
          <li>Tài khoản dành cho người từ 18 tuổi.</li>
          <li>Gói trả phí mới nhận giữ chỗ, chưa thu tiền. Khi bắt đầu thu, chúng tôi sẽ hỏi lại bạn trước.</li>
        </ul>
      </>
    ),
  },
  {
    id: "thay-doi",
    title: "Khi trang này thay đổi",
    body: <p>Đổi cách dùng dữ liệu thì chúng tôi sửa trang này, đổi số phiên bản, và hỏi lại sự đồng ý của người đã có tài khoản nếu việc đó cần đồng ý.</p>,
  },
];

export default function PrivacyPage() {
  return (
    <div className="sp-wrap pt-8 pb-[var(--sp-section)] lg:pt-14">
      <h1 className="max-w-4xl font-serif text-sp-h1">Bảo vệ bạn, không theo dõi bạn</h1>
      <p className="mt-5 max-w-2xl text-sp-lead">SafePause chỉ xem tin khi bạn bấm gửi. Số điện thoại, số tài khoản và email được che ngay trên máy, trước khi bất cứ thứ gì rời đi.</p>
      <p className="mt-3 text-sp-sm text-sp-mute">Phiên bản 2027-01-02, ngày 02/01/2027</p>
      <div className="mt-10 grid gap-10 border-t border-sp-line pt-8 lg:mt-14 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16 lg:pt-12">
        <nav aria-label="Trong trang này" className="lg:sticky lg:top-6 lg:self-start">
          <ul className="grid">
            {SECTIONS.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`} className="inline-flex min-h-11 items-center py-1 leading-snug font-medium decoration-sp-stop underline-offset-4 hover:underline">
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="grid gap-12">
          {SECTIONS.map((section) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-h`} className="sp-text">
              <h2 id={`${section.id}-h`} className="font-serif text-sp-h3">
                {section.title}
              </h2>
              {section.body}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
