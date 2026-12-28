import type { Metadata } from "next";
import { AuthPage } from "@/components/sp/auth-page";

export const metadata: Metadata = { title: "Đăng nhập", robots: { index: false } };

export default function LoginPage() {
  return (
    <AuthPage mode="login" title="Đăng nhập">
      <p className="max-w-md font-serif text-sp-h3 text-balance lg:text-sp-h2">Đang bị giục chuyển tiền? Khoan đăng nhập đã.</p>
      <p className="max-w-md text-sp-on-ink-mute">Kiểm tin, hỏi người nhà và mở khoảng dừng đều làm được ngay. Đăng nhập để xem lịch sử và vòng tin cậy thì lúc khác cũng được.</p>
    </AuthPage>
  );
}
