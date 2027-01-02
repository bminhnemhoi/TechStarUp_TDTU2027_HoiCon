import Link from "next/link";
import { Logo } from "./brand";

const LINKS = [
  { href: "/app", label: "Mở ứng dụng" },
  { href: "/cai-dat", label: "Cài lên điện thoại" },
  { href: "/gia", label: "Giá" },
  { href: "/to-chuc", label: "Trường học, doanh nghiệp" },
  { href: "/quyen-rieng-tu", label: "Quyền riêng tư và điều khoản" },
];

// Ảnh theo Pexels License / Unsplash License: không bắt buộc ghi công, vẫn ghi. Chỉ liệt kê ảnh đang dùng trên trang công khai.
const PHOTOS = [
  { by: "Nguyễn Hoàng Văn", href: "https://www.pexels.com/photo/elderly-man-using-smartphone-in-urban-setting-28443481/" },
  { by: "Dmax Tran", href: "https://www.pexels.com/photo/a-family-spending-time-together-at-home-8154146/" },
  { by: "CIE PTIT", href: "https://unsplash.com/photos/a-couple-of-people-that-are-standing-under-a-tree-WUAUxIuSK2M" },
];

export function SiteFooter() {
  return (
    <footer className="sp-on-ink mt-auto bg-sp-deep pb-[env(safe-area-inset-bottom)] text-sp-on-ink">
      <div className="sp-wrap grid gap-5 py-9 lg:gap-10 lg:py-14 lg:grid-cols-[1.2fr_1fr]">
        <div className="grid content-start gap-4">
          <Logo onInk height={34} />
          <p className="max-w-md text-sp-on-ink-mute">
            SafePause là trợ lý AI, không phải công an hay ngân hàng. Kết quả giúp bạn dừng lại hỏi thêm, quyết định vẫn là của bạn.
          </p>
          <p className="max-w-md font-semibold">SafePause không bao giờ gọi điện cho bác. Ai xưng là SafePause gọi tới là giả.</p>
          <p className="max-w-md text-sp-on-ink-mute">Do ba sinh viên Khoa Công nghệ thông tin, Trường Đại học Tôn Đức Thắng xây dựng: Ngô Bình Minh, Ngô Lâm Tiến, Lê Xuân Khánh.</p>
        </div>
        <nav aria-label="Cuối trang">
          <ul className="grid grid-cols-2 gap-x-4">
            {LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="inline-flex min-h-12 items-center font-medium decoration-sp-stop-glow underline-offset-8 hover:underline">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="border-t border-sp-ink-line pt-6 text-sp-sm text-sp-on-ink-mute lg:col-span-2">
          Ảnh:{" "}
          {PHOTOS.map((photo, i) => (
            <span key={photo.href}>
              {i > 0 && ", "}
              <a href={photo.href} target="_blank" rel="noopener noreferrer" className="underline decoration-sp-ink-line underline-offset-4 hover:decoration-sp-stop-glow">
                {photo.by}
              </a>
            </span>
          ))}
          . Ảnh minh họa, người trong ảnh không liên quan tới các vụ việc trên trang.
        </p>
      </div>
    </footer>
  );
}
