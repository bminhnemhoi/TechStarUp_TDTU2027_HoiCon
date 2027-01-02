import type { Metadata } from "next";
import { Icon } from "@/components/sp/icons";
import { FamilyPlan } from "@/components/sp/plan-picker";
import { ButtonLink } from "@/components/sp/ui";

export const metadata: Metadata = {
  title: "Giá",
  description: "Kiểm tin, khoảng dừng và hỏi người nhà miễn phí. Gói Gia đình dự kiến 49.000 đồng một tháng, đang nhận giữ chỗ, chưa thu tiền.",
  alternates: { canonical: "/gia" },
};

const FREE = ["Kiểm tin nhắn, đường link, ảnh chụp, số điện thoại, số tài khoản", "Khoảng dừng khi mở app ngân hàng", "Nhờ người nhà xem giúp, bằng link hoặc thông báo", "Giờ vàng: từng việc cần làm khi lỡ chuyển tiền", "60 lượt trợ lý AI đọc tin mỗi ngày"];

const ASK = [
  { q: "Sao chưa thu tiền?", a: "SafePause chưa lập công ty nên chưa có tư cách thu tiền. Giữ chỗ chỉ để lại email và gói bạn muốn, không hỏi thẻ, không hỏi tài khoản ngân hàng. Ai nhắn bạn chuyển tiền cho gói này là giả mạo." },
  { q: "Phần miễn phí có bị cắt bớt sau này không?", a: "Kiểm tin, khoảng dừng, hỏi người nhà và Giờ vàng là phần giữ an toàn nên sẽ luôn miễn phí. Gói Gia đình trả cho phần tốn chi phí AI." },
  { q: "Hết lượt AI thì sao?", a: "SafePause vẫn kiểm bằng luật và kho dữ liệu, không chặn bạn. Kết quả ghi rõ là lượt đó không có AI." },
];

export default function PricingPage() {
  return (
    <>
      <div className="sp-wrap pt-8 pb-8 lg:pt-14 lg:pb-12">
        <h1 className="max-w-4xl font-serif text-sp-h1">Phần giữ an toàn không thu tiền</h1>
        <p className="mt-4 max-w-2xl text-sp-lead text-sp-mute">Gói Gia đình thêm lượt AI và chỗ cho cả nhà. Hiện mới nhận giữ chỗ, chưa thu đồng nào.</p>
      </div>
      <div className="sp-slabs">
        <section aria-labelledby="mien-phi" className="sp-slab sp-on-ink bg-sp-deep p-[clamp(1.5rem,4.5vw,4.5rem)] text-sp-on-ink">
          <h2 id="mien-phi" className="text-sp-h4">
            Cho mọi người
          </h2>
          <p className="mt-3">
            <span className="sp-num font-serif text-[clamp(2.75rem,1.9rem+3.6vw,5rem)] leading-none font-semibold">0 đ</span>
            <span className="mt-2 block text-sp-on-ink-mute">không cần tài khoản</span>
          </p>
          <ul className="mt-7 grid gap-2.5">
            {FREE.map((item) => (
              <li key={item} className="grid grid-cols-[1.5rem_1fr] gap-2.5">
                <Icon name="check" className="mt-0.5 text-sp-stop-glow" />
                {item}
              </li>
            ))}
          </ul>
          <ButtonLink href="/app" variant="paper" size="lg" className="mt-8">
            Dùng ngay
          </ButtonLink>
        </section>
        <section aria-label="Gói Gia đình" className="sp-slab bg-sp-sand p-[clamp(1.5rem,4.5vw,4.5rem)]">
          <FamilyPlan />
        </section>
      </div>
      <div className="sp-wrap grid gap-5 py-[var(--sp-section)] lg:grid-cols-[1fr_1.6fr] lg:gap-16">
        <div>
          <h2 className="font-serif text-sp-h2">Hỏi về tiền</h2>
          <p className="mt-3 text-sp-mute">
            Trường học, ngân hàng hay công ty muốn dùng cho nhiều người thì{" "}
            <a className="sp-link text-sp-ink" href="/to-chuc">
              xem trang dành cho tổ chức
            </a>
            .
          </p>
        </div>
        <dl className="grid gap-6">
          {ASK.map((item) => (
            <div key={item.q}>
              <dt className="text-sp-lead font-semibold">{item.q}</dt>
              <dd className="mt-1.5 max-w-2xl text-sp-mute">{item.a}</dd>
            </div>
          ))}
        </dl>
      </div>
    </>
  );
}
