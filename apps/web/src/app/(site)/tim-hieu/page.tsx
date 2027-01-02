import type { Metadata } from "next";
import Image from "next/image";
import { AskBox } from "@/components/sp/ask-box";
import { CallBeats } from "@/components/sp/home/call-beats";
import { CircleDemo } from "@/components/sp/home/circle-demo";
import { DataNote } from "@/components/sp/home/data-note";
import { MaskDemo } from "@/components/sp/home/mask-demo";
import { OpenOnPhone } from "@/components/sp/home/open-on-phone";
import { BankDemo, TapDemo } from "@/components/sp/home/phone-demos";
import { Story } from "@/components/sp/home/story";
import { Icon } from "@/components/sp/icons";
import { ButtonLink } from "@/components/sp/ui";
import { DEMO_OPEN } from "@/lib/sp/demo";

export const metadata: Metadata = { title: "Cách SafePause giữ tiền cho nhà mình", alternates: { canonical: "/tim-hieu" } };

// Bốn vụ tiền được giữ lại, đối chiếu từng vụ với bộ bài báo đã lưu của nhóm (docs/competition/truong/assets/news/news.json,
// mục 30, 26, 12, 10). Chỉ dẫn chữ và link, không chép ảnh trang báo.
const STOPPED = [
  { by: "Người mẹ hỏi một câu vu vơ, thấy “con gái” trả lời lạ. Hơn 100 triệu đồng chưa chuyển.", title: "Suýt mất 100 triệu đồng, mẹ phát hiện con gái “giả” nhờ câu cửa miệng", paper: "Dân trí", date: "23/05/2026", href: "https://dantri.com.vn/cong-nghe/suyt-mat-100-trieu-dong-me-phat-hien-con-gai-gia-nho-cau-cua-mieng-20260522132626911.htm" },
  { by: "Nhân viên ngân hàng thấy khách rút hơn 1 tỉ đồng có biểu hiện lạ, báo công an xã.", title: "Người phụ nữ đi rút tiền tỉ với thái độ bất thường, nhân viên ngân hàng báo công an", paper: "Tuổi Trẻ", date: "01/10/2026", href: "https://tuoitre.vn/nguoi-phu-nu-di-rut-tien-ti-voi-thai-do-bat-thuong-nhan-vien-ngan-hang-bao-cong-an-100261001104136065.htm" },
  { by: "Nhà trường thấy nam sinh bỏ ký túc xá, báo công an. Gia đình giữ lại 1,2 tỷ đồng.", title: "Cảnh sát ngăn gia đình nam sinh chuyển 1,2 tỷ đồng cho nhóm “bắt cóc online”", paper: "VnExpress", date: "14/10/2026", href: "https://vnexpress.net/canh-sat-ngan-gia-dinh-nam-sinh-chuyen-1-2-ty-dong-cho-nhom-bat-coc-online-5132242.html" },
  { by: "Cụ ông sinh nghi, công an xã vào cuộc. Hơn 1,2 tỷ đồng tiết kiệm còn nguyên.", title: "Công an kịp thời ngăn chặn vụ lừa đảo, bảo toàn hơn 1,2 tỷ đồng cho cụ ông", paper: "Đại biểu Nhân dân", date: "06/11/2026", href: "https://daibieunhandan.vn/cong-an-kip-thoi-ngan-chan-vu-lua-dao-bao-toan-hon-1-2-ty-dong-cho-cu-ong-10442193.html" },
];

const FAQ = [
  {
    q: "SafePause có chặn được cuộc gọi lừa đảo trên iPhone không?",
    a: "Không. iPhone không cho ứng dụng biết bạn đang nghe ai hay đọc ứng dụng khác. SafePause dùng những chỗ Apple cho phép: nút nổi bạn tự chạm khi đang nghe máy, gõ lưng máy khi đang xem tin, và một câu hỏi hiện ra mỗi lần mở app ngân hàng.",
  },
  {
    q: "Khác gì dán tin vào ChatGPT?",
    a: "Bạn không phải nhớ ra để đi hỏi. SafePause còn đối chiếu đường link với kho tên miền lừa đảo và danh sách trang chính thức, ghi rõ nguồn, che số của bạn trước khi gửi, và cho bạn gửi ngay cho người nhà xem giúp.",
  },
  {
    q: "AI nói sai thì sao?",
    a: "Các luật viết sẵn là mức sàn, AI chỉ được nâng mức cảnh báo. SafePause không bao giờ nói “an toàn” cho một tin lạ; khi chưa thấy dấu hiệu gì, nó nói “chưa đủ để kết luận” và khuyên gọi lại số chính thức. Thấy sai, bạn bấm “Báo sai”, người thật sẽ xem lại.",
  },
  {
    q: "Lỡ chuyển tiền rồi thì làm gì?",
    a: "Mở mục Giờ vàng. Trong đó có số của ngân hàng, thứ tự việc cần làm ngay và đơn trình báo soạn sẵn. Cẩn thận người tự xưng “lấy lại tiền giúp”: đó thường là lừa lần hai.",
  },
  {
    q: "Dùng có mất tiền không?",
    a: "Kiểm tin, khoảng dừng và gửi người thân xem giúp đều miễn phí. Gói Gia đình dự kiến 49.000 đồng một tháng, hiện mới nhận giữ chỗ, chưa thu tiền.",
  },
];

const PROMISES = [
  "Không ghi âm cuộc gọi. Trang web không nghe cuộc gọi. App Android tải riêng chỉ nghe khi bạn bật, ngay trên máy, không gửi lời nói đi.",
  "Không đọc tin nhắn trong máy. Chỉ xem tin khi bạn bấm gửi.",
  "Ảnh chụp màn hình được đọc chữ ngay trên máy, không gửi đi.",
  "Chưa có tài khoản thì không lưu chữ của tin.",
  "Xóa tài khoản là xóa hẳn dữ liệu.",
];

export default function Home() {
  return (
    <>
      <AskBox
        heading={
          <h1 className="font-serif text-sp-h1">
            <span className="block">Khoan chuyển tiền.</span>
            <span className="block">Dán tin nhắn vào đây đã.</span>
          </h1>
        }
        aside={
          <figure className="sp-home-photo">
            <Image src="/photos/hero-chu-xem-dien-thoai-pho-dem.jpg" alt="Một chú tóc bạc ngồi trên xe máy trước quán cơm tấm buổi tối, đang đọc điện thoại" fill preload sizes="(min-width: 62rem) 48vw, 100vw" className="object-cover object-[62%_36%]" />
            <figcaption>Mọi vụ lừa đảo đều có một khoảnh khắc còn kịp.</figcaption>
          </figure>
        }
      />
      <DataNote />

      <Story />
      <CallBeats demo={DEMO_OPEN} />

      <section aria-labelledby="iphone" className="pt-[var(--sp-section)]">
        <div className="sp-wrap grid gap-4 pb-7 lg:grid-cols-[1.25fr_1fr] lg:pb-12 lg:items-end lg:gap-16">
          <h2 id="iphone" className="font-serif text-sp-h2">
            Gõ lưng máy, hoặc mở app ngân hàng.
          </h2>
          <p className="text-sp-mute">
            Hai chỗ SafePause chờ sẵn trên iPhone. Cài một lần, không cần tài khoản.
          </p>
        </div>
        <div className="sp-slabs">
          <div className="sp-slab sp-on-ink bg-sp-deep text-sp-on-ink">
            <TapDemo />
          </div>
          <div className="sp-slab bg-sp-stop-fill text-white [--sp-ring:#ffe15a]">
            <BankDemo />
          </div>
        </div>
        <div className="sp-wrap flex flex-wrap items-center justify-between gap-4 pt-6">
          <p className="text-sp-sm text-sp-mute">Mô phỏng. Tin nhắn và ngân hàng là ví dụ.</p>
          <ButtonLink href="/cai-dat" variant="line" iconEnd="arrow-right">
            Xem cách cài từng bước
          </ButtonLink>
        </div>
      </section>

      <section aria-labelledby="nguoi-nha" className="pt-[var(--sp-section)]">
        <div className="sp-home-circle sp-wrap">
          <div className="sp-home-circle-photo">
            <Image src="/photos/gia-dinh-hien-nha-buoi-toi.jpg" alt="Một gia đình nhiều thế hệ ngồi trò chuyện ở hiên nhà buổi tối" fill sizes="(min-width: 62rem) 60vw, 100vw" className="object-cover object-[48%_52%]" />
          </div>
          <div className="sp-home-circle-text">
            <h2 id="nguoi-nha" className="font-serif text-sp-h2">
              Không chắc thì hỏi người nhà, một chạm là tới.
            </h2>
            <p className="mt-4 text-sp-mute">
              Bạn gửi một đường link qua Zalo. Họ xem, bấm trả lời, bạn thấy ngay. Họ không cần cài gì, không cần tài khoản.
            </p>
          </div>
          <div className="sp-home-circle-demo">
            <CircleDemo />
          </div>
        </div>
      </section>

      <section aria-labelledby="bao-chi" className="sp-wrap pt-[var(--sp-section)]">
        <h2 id="bao-chi" className="max-w-3xl font-serif text-sp-h2">
          Bốn vụ này tiền còn giữ được, vì có người dừng lại.
        </h2>
        <ul className="mt-6 border-t border-sp-ink lg:mt-10">
          {STOPPED.map((item) => (
            <li key={item.href} className="grid gap-x-12 gap-y-1 border-b border-sp-line py-4 lg:grid-cols-[1.1fr_1fr] lg:py-6">
              <p className="font-medium lg:text-sp-lead">{item.by}</p>
              <p>
                <a href={item.href} target="_blank" rel="noopener noreferrer" className="sp-link">
                  <span className="max-lg:sr-only">{item.title}. </span>
                  <span className="whitespace-nowrap">
                    {item.paper}, {item.date}
                  </span>
                </a>
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-6 max-w-3xl text-sp-mute lg:mt-8">
          Không phải ai cũng kịp: năm 2025, lừa đảo trực tuyến gây thiệt hại hơn 8.000 tỷ đồng, theo Bộ Công an (
          <a className="sp-link" href="https://vov.vn/phap-luat/thiet-hai-tu-lua-dao-truc-tuyen-len-toi-8000-ty-dong-trong-nam-2025-post1286479.vov" target="_blank" rel="noopener noreferrer">
            VOV, 24/04/2026
          </a>
          ). Chỉ 32,12% người bị lừa được khảo sát cho biết có trình báo (
          <a className="sp-link" href="https://vietnamnet.vn/chi-32-12-nan-nhan-bi-lua-dao-truc-tuyen-co-bao-co-quan-chuc-nang-2479618.html" target="_blank" rel="noopener noreferrer">
            VietNamNet, 07/01/2026
          </a>
          ).
        </p>
      </section>

      <section aria-labelledby="rieng-tu" className="pt-[var(--sp-section)]">
        <div className="sp-wrap pb-7 lg:pb-10">
          <h2 id="rieng-tu" className="max-w-3xl font-serif text-sp-h2">
            Số của bạn được che trước khi rời máy.
          </h2>
          <p className="mt-4 max-w-2xl text-sp-mute">Sửa thử tin mẫu. Phần nền tối là đúng những chữ máy chủ và AI nhận được.</p>
        </div>
        <MaskDemo />
        <div className="sp-wrap grid gap-6 pt-8 lg:grid-cols-[1fr_1.4fr] lg:pt-12">
          <p className="text-sp-lead font-medium">
            Bảo vệ một người không có nghĩa là theo dõi họ.{" "}
            <a href="/quyen-rieng-tu" className="sp-link">
              Đọc chính sách đầy đủ
            </a>
          </p>
          <ul className="grid gap-3">
            {PROMISES.map((promise) => (
              <li key={promise} className="grid grid-cols-[1.5rem_1fr] gap-3">
                <Icon name="check" className="mt-0.5 text-sp-safe" />
                {promise}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="hoi-dap" className="sp-wrap grid gap-5 pt-[var(--sp-section)] lg:grid-cols-[1fr_1.6fr] lg:gap-16">
        <h2 id="hoi-dap" className="font-serif text-sp-h2">
          Những câu hay được hỏi
        </h2>
        <div className="border-t border-sp-ink">
          {FAQ.map((item) => (
            <details key={item.q} className="sp-faq">
              <summary>
                {item.q}
                <Icon name="plus" />
              </summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section aria-labelledby="cai" className="sp-wrap py-[var(--sp-section)]">
        <div className="grid gap-10 lg:grid-cols-[1.5fr_auto] lg:items-center lg:gap-20">
          <div>
            <h2 id="cai" className="max-w-3xl font-serif text-sp-h1">
              Cài lúc này, để lúc cần khỏi phải đi tìm.
            </h2>
            <p className="mt-5 max-w-xl text-sp-lead text-sp-mute">Mất chừng hai phút. Cài cho mình, rồi cài luôn cho bố mẹ.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/cai-dat" variant="stop" className="max-sm:px-4">
                Cài lên điện thoại
              </ButtonLink>
              <ButtonLink href="/dang-ky" variant="line" className="max-sm:px-4">
                Tạo tài khoản
              </ButtonLink>
            </div>
          </div>
          <OpenOnPhone />
        </div>
      </section>
    </>
  );
}
