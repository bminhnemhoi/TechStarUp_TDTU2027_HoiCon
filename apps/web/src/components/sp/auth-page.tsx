import type { ReactNode } from "react";
import { AuthForm } from "./auth-form";
import { ButtonLink } from "./ui";

/** Hai mảng của dấu tạm dừng: biểu mẫu bên trái, điều cần biết bên phải (điện thoại: nằm dưới). */
export function AuthPage({ mode, title, children }: { mode: "login" | "register"; title: string; children: ReactNode }) {
  return (
    <div className="sp-slabs pb-4">
      <div className="sp-slab grid justify-items-center bg-sp-sand px-5 py-10 lg:py-16">
        <div className="w-full max-w-md">
          <h1 className="mb-8 font-serif text-sp-h2">{title}</h1>
          <AuthForm mode={mode} />
        </div>
      </div>
      <div className="sp-slab sp-on-ink grid content-center gap-6 bg-sp-deep px-5 py-10 text-sp-on-ink lg:px-[clamp(2rem,5vw,5.5rem)] lg:py-16">
        {children}
        <ButtonLink href="/app" variant="line" className="w-fit">
          Kiểm tin ngay, không cần tài khoản
        </ButtonLink>
      </div>
    </div>
  );
}
