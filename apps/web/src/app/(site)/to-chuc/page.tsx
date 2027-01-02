import type { Metadata } from "next";
import Image from "next/image";
import { LeadForm } from "@/components/sp/lead-form";
import { ButtonLink } from "@/components/sp/ui";

export const metadata: Metadata = {
  title: "Trường học, doanh nghiệp",
  description: "SafePause cho trường học, ngân hàng và nơi làm việc: khoảng dừng trước khi chuyển tiền, chỗ kiểm tin dùng chung, buổi diễn tập. Đang tìm nơi chạy thử đầu tiên.",
  alternates: { canonical: "/to-chuc" },
};

const FOR = [
  {
    who: "Trường học",
    why: (
      <>
        Công an TP.HCM ghi nhận 77 vụ “bắt cóc online” trong năm 2025 (
        <a className="sp-link" href="https://thanhnien.vn/trung-binh-2-ngay-xay-ra-mot-vu-bat-coc-online-nha-truong-lam-ngay-dieu-nay-1852601302002521.htm" target="_blank" rel="noopener noreferrer">
          Thanh Niên, 01/02/2026
        </a>
        ). Kẻ gian ép sinh viên im lặng và ở một mình.
      </>
    ),
    what: "Một mã QR dán ở ký túc xá và lớp học, quét là kiểm được tin. Một buổi diễn tập trong tuần sinh hoạt đầu khóa. Bản hướng dẫn cho phụ huynh, vì người bị đòi tiền thường là bố mẹ.",
  },
  {
    who: "Ngân hàng, ví điện tử",
    why: "Khách đứng trước màn hình chuyển tiền, kẻ gian còn trên điện thoại. Đó là lúc một câu hỏi đúng có ích nhất.",
    what: "Câu hỏi ngắn ngay trước lệnh chuyển, chỗ để khách hỏi người nhà, và bản tóm tắt đã che số cho tổng đài. SafePause không đụng tới số dư hay lệnh chuyển của khách.",
  },
  {
    who: "Nơi làm việc",
    why: "Kế toán nhận tin “sếp” giục chuyển gấp. Nhân viên mới nhận việc nhẹ lương cao.",
    what: "Một địa chỉ chung để cả công ty dán tin đáng ngờ vào kiểm, và buổi diễn tập theo đúng tình huống hay gặp ở phòng của bạn.",
  },
];

export default function OrganisationsPage() {
  return (
    <>
      <div className="sp-slabs">
        <div className="sp-slab sp-on-ink grid content-center gap-6 bg-sp-deep px-5 py-10 text-sp-on-ink lg:min-h-[34rem] lg:px-[clamp(2rem,4.6vw,4.75rem)]">
          <h1 className="font-serif text-sp-h1">Dạy cách dừng lại, trước khi có người mất tiền</h1>
          <p className="max-w-xl text-sp-lead text-sp-on-ink-mute">Cho trường học, ngân hàng và nơi làm việc. Chúng tôi đang tìm nơi chạy thử đầu tiên, và sẽ đo kết quả cùng bạn.</p>
          <ButtonLink href="#lien-he" variant="stop" size="lg" className="w-fit">
            Để lại lời nhắn
          </ButtonLink>
        </div>
        <div className="sp-slab relative min-h-72">
          <Image src="/photos/sinh-vien-khuon-vien-truong-hoa-bang-lang.jpg" alt="Sinh viên giơ máy ảnh chụp hoa bằng lăng trong sân trường" fill preload sizes="(min-width: 62rem) 50vw, 100vw" className="object-cover" />
        </div>
      </div>

      <div className="sp-wrap pt-[var(--sp-section)]">
        {FOR.map((item) => (
          <section key={item.who} className="grid gap-x-12 gap-y-3 border-t border-sp-ink py-7 lg:grid-cols-[1fr_1.25fr_1.25fr] lg:py-10">
            <h2 className="font-serif text-sp-h3">{item.who}</h2>
            <p>{item.why}</p>
            <p className="text-sp-mute">{item.what}</p>
          </section>
        ))}
      </div>

      <section aria-labelledby="that" className="sp-wrap border-sp-ink">
        <div className="sp-text border-t border-sp-ink py-7 lg:py-10">
          <h2 id="that" className="font-serif text-sp-h3">
            Chúng tôi đang ở đâu
          </h2>
          <p>SafePause là dự án của ba sinh viên Trường Đại học Tôn Đức Thắng. Chúng tôi chưa có khách hàng tổ chức nào, chưa có số đo hiệu quả trên người dùng thật, và chưa lập công ty. Vì vậy đợt chạy thử không thu tiền.</p>
          <p>Trước khi chạy, hai bên thống nhất trước sẽ đo gì, ai xem được dữ liệu nào, và khi nào dừng. Dữ liệu chia sẻ với tổ chức là số gộp, không có tin nhắn hay tên của ai.</p>
        </div>
      </section>

      <section id="lien-he" aria-labelledby="lien-he-h" className="sp-wrap pb-[var(--sp-section)] scroll-mt-4">
        <div className="grid gap-8 rounded-[1.5rem] bg-sp-sand p-5 sm:p-10 lg:grid-cols-[1fr_1.5fr] lg:gap-16 lg:p-16">
          <div>
            <h2 id="lien-he-h" className="font-serif text-sp-h2">
              Để lại lời nhắn
            </h2>
            <p className="mt-3 text-sp-mute">Kể ngắn gọn nơi bạn làm và điều bạn lo nhất. Cần hỏi hoặc xóa dữ liệu cá nhân cũng gửi ở đây, chọn loại “Khác”.</p>
          </div>
          <LeadForm />
        </div>
      </section>
    </>
  );
}
