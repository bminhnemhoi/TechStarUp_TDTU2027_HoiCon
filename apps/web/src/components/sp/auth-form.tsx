"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { SpApiError, errorText, sp, type Me } from "@/lib/sp/api";
import { Icon } from "./icons";
import { Button, Checkbox, Field, PasswordField } from "./ui";

const EMAIL = /^[^@\s]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/; // cùng mẫu với backend/src/hoicon/safepause/schemas.py
const MIN_PASSWORD = 10;

/** Nơi quay lại sau khi đăng nhập (`?tiep=/gia`). Chỉ nhận địa chỉ cùng nguồn, kẻo link đăng nhập bị lợi dụng để dẫn sang trang lạ. */
function nextPage(): string {
  try {
    const url = new URL(new URLSearchParams(location.search).get("tiep") ?? "/app", location.origin);
    if (url.origin === location.origin) return url.href;
  } catch {
    // địa chỉ hỏng: về ứng dụng
  }
  return "/app";
}
const never = () => () => {};

type Errors = Partial<Record<"display_name" | "email" | "password" | "accept_terms" | "form", string>>;
const FIELD_ERROR: Errors = {
  display_name: "Tên này chưa dùng được. Bạn thử tên ngắn hơn.",
  email: "Email này chưa đúng.",
  password: `Mật khẩu cần ít nhất ${MIN_PASSWORD} ký tự.`,
  accept_terms: "Bạn cần đồng ý điều khoản để tạo tài khoản.",
};

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const joining = mode === "register";
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const search = useSyncExternalStore(never, () => location.search, () => ""); // giữ ?tiep= khi đổi giữa hai trang

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email")).trim();
    const password = String(data.get("password"));
    const display_name = String(data.get("display_name") ?? "").trim();

    const found: Errors = {};
    if (joining && !display_name) found.display_name = "Bạn điền tên để người nhà nhận ra.";
    if (!EMAIL.test(email)) found.email = email ? "Email này chưa đúng. Ví dụ: ten@gmail.com." : "Bạn điền email.";
    if (joining ? password.length < MIN_PASSWORD : !password) found.password = joining ? FIELD_ERROR.password : "Bạn điền mật khẩu.";
    if (joining && !data.get("accept_terms")) found.accept_terms = FIELD_ERROR.accept_terms;
    if (show(found, form)) return;

    setBusy(true);
    try {
      await sp.post<Me>(joining ? "/auth/register" : "/auth/login", {
        email,
        password,
        ...(joining && { display_name, accept_terms: true, ai_processing: data.get("ai_processing") === "on" }),
      });
      location.assign(nextPage()); // tải lại cả trang để mọi phần nhận phiên mới
    } catch (error) {
      setBusy(false);
      const problem: Errors = {};
      if (error instanceof SpApiError && error.code === "email_taken") problem.email = "Email này đã có tài khoản. Bạn đăng nhập, hoặc dùng email khác.";
      else if (error instanceof SpApiError && error.fields.length) for (const name of error.fields) problem[(name in FIELD_ERROR ? name : "form") as keyof Errors] = FIELD_ERROR[name as keyof Errors] ?? error.message;
      else problem.form = errorText(error);
      show(problem, form);
    }
  }

  /** Hiện lỗi và đưa con trỏ tới ô sai đầu tiên. Trả true nếu có lỗi. */
  function show(found: Errors, form: HTMLFormElement): boolean {
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) form.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
    return first !== undefined;
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-5" method="post">
      {errors.form && (
        <p role="alert" className="flex gap-2.5 rounded-sp bg-sp-danger-tint p-4 font-medium text-sp-danger-text">
          <Icon name="alert" className="mt-0.5 flex-none" />
          {errors.form}
        </p>
      )}
      {joining && <Field label="Tên hiển thị" hint="Người nhà thấy tên này khi bạn nhờ xem giúp." name="display_name" autoComplete="name" maxLength={40} error={errors.display_name} />}
      <Field label="Email" name="email" type="email" inputMode="email" autoComplete={joining ? "email" : "username"} autoCapitalize="none" spellCheck={false} maxLength={254} error={errors.email} />
      <PasswordField label="Mật khẩu" hint={joining ? `Ít nhất ${MIN_PASSWORD} ký tự. Một câu ngắn dễ nhớ là tốt nhất.` : undefined} name="password" autoComplete={joining ? "new-password" : "current-password"} maxLength={200} error={errors.password} />
      {joining && (
        <div className="grid gap-4 border-t border-sp-line pt-5">
          <Checkbox
            name="accept_terms"
            error={errors.accept_terms}
            label={
              <>
                Tôi đủ 18 tuổi và đồng ý với{" "}
                <a className="sp-link" href="/quyen-rieng-tu" target="_blank">
                  điều khoản và chính sách riêng tư
                </a>
              </>
            }
          />
          <Checkbox name="ai_processing" label="Cho trợ lý AI đọc tin đã che số" hint="Không bắt buộc. Không chọn thì tin chỉ được so với luật và dữ liệu lừa đảo. Đổi lúc nào cũng được trong Cài đặt." />
        </div>
      )}
      <Button type="submit" size="lg" busy={busy} busyText={joining ? "Đang tạo tài khoản" : "Đang đăng nhập"} className="w-full">
        {joining ? "Tạo tài khoản" : "Đăng nhập"}
      </Button>
      <p className="text-sp-mute">
        {joining ? "Đã có tài khoản? " : "Chưa có tài khoản? "}
        <a className="sp-link text-sp-ink" href={(joining ? "/dang-nhap" : "/dang-ky") + search}>
          {joining ? "Đăng nhập" : "Tạo tài khoản"}
        </a>
      </p>
      {!joining && <p className="text-sp-sm text-sp-mute">Quên mật khẩu thì hiện chưa tự đặt lại được. Bạn vẫn kiểm tin như thường khi chưa đăng nhập.</p>}
    </form>
  );
}
