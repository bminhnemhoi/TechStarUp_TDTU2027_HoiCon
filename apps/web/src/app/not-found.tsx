import type { Metadata } from "next";
import { SpRoot } from "@/components/sp/root";
import { SiteFooter } from "@/components/sp/site-footer";
import { SiteHeader } from "@/components/sp/site-header";
import { ButtonLink } from "@/components/sp/ui";

export const metadata: Metadata = { title: "Không có trang này" };

export default function NotFound() {
  return (
    <SpRoot>
      <SiteHeader />
      <main className="sp-slabs pb-[var(--sp-section)]">
        <div className="sp-slab sp-on-ink grid content-center gap-5 bg-sp-deep px-5 py-12 text-sp-on-ink lg:min-h-[30rem] lg:px-[clamp(2rem,4.6vw,4.75rem)]">
          <h1 className="font-serif text-sp-h1">Không có trang này</h1>
          <p className="max-w-md text-sp-lead text-sp-on-ink-mute">Link có thể thiếu chữ, hoặc trang đã đổi chỗ.</p>
          <ButtonLink href="/" variant="paper" size="lg" className="w-fit">
            Về trang chủ
          </ButtonLink>
        </div>
        <div className="sp-slab grid content-center gap-4 bg-sp-sand px-5 py-12 lg:px-[clamp(2rem,4.6vw,4.75rem)]">
          <h2 className="max-w-md font-serif text-sp-h2">Ai đó gửi bạn link này?</h2>
          <p className="max-w-md">Nếu tin nhắn kèm link còn giục bạn chuyển tiền hay đọc mã OTP, dán cả tin vào để kiểm trước.</p>
          <ButtonLink href="/app" variant="stop" size="lg" className="w-fit">
            Kiểm tin đó
          </ButtonLink>
        </div>
      </main>
      <SiteFooter />
    </SpRoot>
  );
}
