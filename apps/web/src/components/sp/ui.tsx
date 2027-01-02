"use client";

import Link from "next/link";
import { useId, useState, type ComponentProps, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { errorText, type Level } from "@/lib/sp/api";
import { Icon, type IconName } from "./icons";

// ---- Nút ----
type ButtonStyle = {
  /** stop = việc chính của cả màn (kiểm, dừng), tối đa một nút mỗi màn. primary = nút chính thường. */
  variant?: "stop" | "primary" | "line" | "quiet" | "paper" | "danger";
  size?: "sm" | "md" | "lg";
  icon?: IconName;
  iconEnd?: IconName;
};

function ButtonInner({ icon, iconEnd, busy, busyText, size, children }: Pick<ButtonStyle, "icon" | "iconEnd" | "size"> & { busy?: boolean; busyText?: string; children: ReactNode }) {
  const px = size === "sm" ? 18 : size === "lg" ? 26 : 21;
  return (
    <>
      {busy ? (
        <span className="sp-busy" aria-hidden="true">
          <i />
          <i />
        </span>
      ) : (
        icon && <Icon name={icon} size={px} />
      )}
      <span>{busy ? (busyText ?? children) : children}</span>
      {!busy && iconEnd && <Icon name={iconEnd} size={px} />}
    </>
  );
}

export function Button({ variant = "primary", size = "md", icon, iconEnd, busy = false, busyText, className = "", children, type = "button", disabled, ...rest }: ButtonStyle & { busy?: boolean; busyText?: string } & ComponentProps<"button">) {
  return (
    <button {...rest} type={type} disabled={disabled || busy} aria-busy={busy || undefined} data-busy={busy || undefined} data-variant={variant} data-size={size} className={`sp-btn ${className}`}>
      <ButtonInner icon={icon} iconEnd={iconEnd} busy={busy} busyText={busyText} size={size}>
        {children}
      </ButtonInner>
    </button>
  );
}

/** Cùng hình với Button nhưng là liên kết. Link ra ngoài (`http…`, `tel:`) dùng thẻ <a> thường. */
export function ButtonLink({ href, variant = "primary", size = "md", icon, iconEnd, className = "", children, ...rest }: ButtonStyle & { href: string; children: ReactNode } & Omit<ComponentProps<"a">, "href">) {
  const props = { ...rest, "data-variant": variant, "data-size": size, className: `sp-btn ${className}` };
  const inner = (
    <ButtonInner icon={icon} iconEnd={iconEnd} size={size}>
      {children}
    </ButtonInner>
  );
  return /^[a-z]+:/i.test(href) ? (
    <a href={href} {...props}>
      {inner}
    </a>
  ) : (
    <Link href={href} {...props}>
      {inner}
    </Link>
  );
}

/** Lối phụ trên màn cho người lớn tuổi, cao ≥ 64 px. Thẻ <a> thường: mở được từ bản lưu của service worker khi mất mạng. */
export const LineLink = ({ href, icon, children }: { href: string; icon: IconName; children: ReactNode }) => (
  <a href={href} className="flex min-h-16 w-fit items-center gap-2 py-1 font-semibold">
    <Icon name={icon} className="flex-none" />
    <span className="underline underline-offset-4">{children}</span>
  </a>
);

// ---- Ô nhập ----
type FieldBase = { label: ReactNode; hint?: ReactNode; error?: string | null };

function useFieldIds(hint: ReactNode, error: string | null | undefined) {
  const id = useId();
  const described = [error ? `${id}-e` : "", hint ? `${id}-h` : ""].filter(Boolean).join(" ") || undefined;
  return { id, described };
}

function FieldShell({ id, label, hint, error, children }: FieldBase & { id: string; children: ReactNode }) {
  return (
    <div className="sp-field">
      <label className="sp-label" htmlFor={id}>
        {label}
      </label>
      {hint && (
        <p className="sp-hint" id={`${id}-h`}>
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p className="sp-error" id={`${id}-e`} role="alert">
          <Icon name="alert" size={18} />
          {error}
        </p>
      )}
    </div>
  );
}

export function Field({ label, hint, error, className = "", ...rest }: FieldBase & ComponentProps<"input">) {
  const { id, described } = useFieldIds(hint, error);
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <input {...rest} id={id} aria-invalid={error ? true : undefined} aria-describedby={described} className={`sp-input ${className}`} />
    </FieldShell>
  );
}

export function PasswordField({ label, hint, error, ...rest }: FieldBase & Omit<ComponentProps<"input">, "type">) {
  const { id, described } = useFieldIds(hint, error);
  const [shown, setShown] = useState(false);
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <div className="relative">
        <input {...rest} id={id} type={shown ? "text" : "password"} autoCapitalize="none" spellCheck={false} aria-invalid={error ? true : undefined} aria-describedby={described} className="sp-input pr-14" />
        <button type="button" onClick={() => setShown(!shown)} aria-pressed={shown} aria-label="Hiện mật khẩu" className="absolute inset-y-0 right-0 grid w-13 place-items-center rounded-sp text-sp-mute hover:text-sp-ink">
          <Icon name={shown ? "eye-off" : "eye"} />
        </button>
      </div>
    </FieldShell>
  );
}

export function TextArea({ label, hint, error, className = "", ...rest }: FieldBase & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { id, described } = useFieldIds(hint, error);
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <textarea {...rest} id={id} aria-invalid={error ? true : undefined} aria-describedby={described} className={`sp-input ${className}`} />
    </FieldShell>
  );
}

export function Select({ label, hint, error, options, className = "", ...rest }: FieldBase & { options: { value: string; label: string }[] } & SelectHTMLAttributes<HTMLSelectElement>) {
  const { id, described } = useFieldIds(hint, error);
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <select {...rest} id={id} aria-invalid={error ? true : undefined} aria-describedby={described} className={`sp-input ${className}`}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export function Checkbox({ label, hint, error, ...rest }: FieldBase & Omit<ComponentProps<"input">, "type">) {
  const { id, described } = useFieldIds(hint, error);
  return (
    <div className="sp-check">
      <input {...rest} id={id} type="checkbox" aria-invalid={error ? true : undefined} aria-describedby={described} />
      <label htmlFor={id}>{label}</label>
      {hint && (
        <p className="sp-hint" id={`${id}-h`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="sp-error" id={`${id}-e`} role="alert">
          <Icon name="alert" size={18} />
          {error}
        </p>
      )}
    </div>
  );
}

/** Chọn một trong vài kiểu (2–4 mục ngắn). Là nhóm radio thật: phím mũi tên và trình đọc màn hình dùng được ngay. */
export function Segmented<T extends string>({ legend, options, value, onChange }: { legend: string; options: { value: T; label: ReactNode }[]; value: T; onChange: (value: T) => void }) {
  const name = useId();
  return (
    <fieldset className="sp-seg">
      <legend className="sr-only">{legend}</legend>
      {options.map((option) => (
        <label key={option.value}>
          <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}

// ---- Nhãn mức: màu luôn đi kèm biểu tượng và chữ ----
// `unknown` KHÔNG phải "an toàn": không màu xanh, không dấu tích (spec 060, mục 6).
const VERDICT: Record<Level, { icon: IconName; label: string }> = {
  critical: { icon: "stop", label: "Rất giống lừa đảo" },
  high: { icon: "alert", label: "Nhiều dấu hiệu lừa đảo" },
  medium: { icon: "alert", label: "Có điểm đáng ngờ" },
  low: { icon: "shield", label: "Khớp địa chỉ chính thức" },
  unknown: { icon: "help", label: "Chưa đủ để kết luận" },
};

export function VerdictBadge({ level, label, size = "md" }: { level: Level; /** Nhãn máy chủ trả về; thiếu thì dùng nhãn chuẩn. */ label?: string; size?: "md" | "lg" }) {
  const verdict = VERDICT[level] ?? VERDICT.unknown;
  return (
    <span className="sp-verdict" data-level={level} data-size={size}>
      <Icon name={verdict.icon} size={size === "lg" ? 28 : 20} />
      {label || verdict.label}
    </span>
  );
}

// ---- Chờ, trống, lỗi ----
/** Khung chờ giữ chỗ. `lines` vẽ nhiều dòng; kích thước khác thì truyền className. */
export function Skeleton({ lines = 1, className = "h-5" }: { lines?: number; className?: string }) {
  return (
    <span className="grid gap-2.5" aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} className={`sp-skel ${className}`} style={lines > 1 && i === lines - 1 ? { width: "62%" } : undefined} />
      ))}
    </span>
  );
}

/** Màn trống: nói người dùng làm gì tiếp, không chỉ báo "không có gì". */
export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="grid max-w-xl justify-items-start gap-3 py-8">
      <h2 className="font-serif text-sp-h3">{title}</h2>
      {children && <div className="text-sp-mute">{children}</div>}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, title = "Chưa tải được", onRetry }: { error?: unknown; title?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="grid justify-items-start gap-3 rounded-sp border-[1.5px] border-sp-danger-text bg-sp-danger-tint p-5 text-sp-danger-text">
      <p className="flex items-center gap-2 font-bold">
        <Icon name="alert" />
        {title}
      </p>
      <p className="text-sp-ink">{errorText(error)}</p>
      {onRetry && (
        <Button size="sm" onClick={onRetry}>
          Thử lại
        </Button>
      )}
    </div>
  );
}
