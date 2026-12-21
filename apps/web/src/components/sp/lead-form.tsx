"use client";

import { useState, type FormEvent } from "react";
import { SpApiError, errorText, sp } from "@/lib/sp/api";
import { Icon } from "./icons";
import { Button, Checkbox, Field, Select, TextArea } from "./ui";

// Giá trị khớp cột sp_leads.segment ở backend.
export const SEGMENTS = [
  { value: "school", label: "Trường học" },
  { value: "bank", label: "Ngân hàng, ví điện tử" },
  { value: "insurance", label: "Bảo hiểm" },
  { value: "company", label: "Doanh nghiệp" },
  { value: "gov", label: "Cơ quan, đoàn thể" },
  { value: "other", label: "Khác" },
];

const REQUIRED = { org: "Bạn điền tên tổ chức.", contact_name: "Bạn điền tên người liên hệ.", email: "Bạn điền email để chúng tôi trả lời.", message: "Bạn viết vài dòng để chúng tôi biết cần gì.", accept: "Bạn cần đồng ý để chúng tôi dùng email này trả lời." };
type Errors = Partial<Record<keyof typeof REQUIRED | "form", string>>;

export function LeadForm() {
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const value = (name: string) => String(data.get(name) ?? "").trim();
    const found: Errors = {};
    for (const name of Object.keys(REQUIRED) as (keyof typeof REQUIRED)[]) if (!value(name)) found[name] = REQUIRED[name];
    if (value("email") && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value("email"))) found.email = "Email này chưa đúng.";
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) return form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();

    setBusy(true);
    try {
      await sp.post("/leads", { org: value("org"), contact_name: value("contact_name"), email: value("email"), segment: value("segment"), message: value("message"), accept: true });
      setSent(true);
    } catch (error) {
      const fields = error instanceof SpApiError ? error.fields.filter((name): name is keyof typeof REQUIRED => name in REQUIRED) : [];
      setErrors(fields.length ? Object.fromEntries(fields.map((name) => [name, "Ô này chưa đúng, bạn xem lại."])) : { form: errorText(error) });
    } finally {
      setBusy(false);
    }
  }

  if (sent)
    return (
      <div role="status" className="rounded-sp-lg bg-sp-sheet p-6">
        <p className="flex items-center gap-2.5 text-sp-lead font-semibold">
          <Icon name="check" className="text-sp-safe" />
          Đã nhận được lời nhắn.
        </p>
        <p className="mt-2 text-sp-mute">Chúng tôi đọc và trả lời qua email bạn để lại.</p>
      </div>
    );

  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      {errors.form && (
        <p role="alert" className="flex gap-2.5 rounded-sp bg-sp-danger-tint p-4 font-medium text-sp-danger-text">
          <Icon name="alert" className="mt-0.5 flex-none" />
          {errors.form}
        </p>
      )}
      <Field label="Tên tổ chức" name="org" autoComplete="organization" maxLength={120} error={errors.org} />
      <Select label="Loại tổ chức" name="segment" options={SEGMENTS} defaultValue="school" />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Người liên hệ" name="contact_name" autoComplete="name" maxLength={80} error={errors.contact_name} />
        <Field label="Email" name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={254} error={errors.email} />
      </div>
      <TextArea label="Bạn cần gì" name="message" rows={4} maxLength={1000} placeholder="Ví dụ: muốn chạy thử trong tuần sinh hoạt đầu khóa, khoảng 300 sinh viên" error={errors.message} />
      <Checkbox
        name="accept"
        error={errors.accept}
        label={
          <>
            Tôi đồng ý cho SafePause dùng thông tin này để trả lời, theo{" "}
            <a className="sp-link" href="/quyen-rieng-tu" target="_blank">
              chính sách riêng tư
            </a>
          </>
        }
      />
      <Button type="submit" size="lg" busy={busy} busyText="Đang gửi" className="w-fit">
        Gửi lời nhắn
      </Button>
    </form>
  );
}
