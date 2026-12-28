import type { Metadata } from "next";
import { AuthPage } from "@/components/sp/auth-page";

export const metadata: Metadata = { title: "Tạo tài khoản", description: "Có tài khoản SafePause thì lập được vòng tin cậy và nhận thông báo khi người nhà cần hỏi.", alternates: { canonical: "/dang-ky" } };

export default function RegisterPage() {
  return (
    <AuthPage mode="register" title="Tạo tài khoản">
      <p className="max-w-md font-serif text-sp-h3 text-balance lg:text-sp-h2">Để người nhà được báo ngay khi bạn cần hỏi.</p>
      <ul className="grid max-w-md list-disc gap-2.5 pl-5 text-sp-on-ink-mute marker:text-sp-stop-glow">
        <li>Lập vòng tin cậy với bố mẹ, con cái, bạn thân.</li>
        <li>Người trong vòng nhận thông báo trên máy, khỏi phải gửi link.</li>
        <li>Xem lại những tin đã kiểm trong 30 ngày, tắt lúc nào cũng được.</li>
      </ul>
    </AuthPage>
  );
}
