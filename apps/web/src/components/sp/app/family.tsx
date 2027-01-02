"use client";

import { useEffect, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { toE164 } from "@/lib/sp/device/mask";
import { readStore, writeStore, type Stored } from "@/lib/sp/device/store";
import { Icon } from "../icons";
import { useInstall } from "../pwa";

// Số người thân và mật khẩu gia đình: chỉ nằm trên máy này (localStorage), không gửi đi đâu.
// Ô nhập lấy màu theo chữ xung quanh nên đặt được trên nền sáng lẫn mảng ngọc đậm.

function useStored<K extends "family" | "password">(key: K): [Stored[K] | null, (value: Stored[K] | null) => boolean] {
  const [value, setValue] = useState<Stored[K] | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- đọc dữ liệu lưu trên máy, chỉ có ở trình duyệt
    setValue(readStore(key));
  }, [key]);
  return [
    value,
    (next) => {
      setValue(next);
      return writeStore(key, next);
    },
  ];
}

function PlainField({ label, ...input }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="grid gap-1 font-semibold">
      {label}
      <input autoComplete="off" required {...input} className="min-h-16 w-full rounded-sp border-2 border-current/60 bg-transparent px-4 text-[1.375rem] font-normal" />
    </label>
  );
}

/** Safari và app đã cài là hai kho riêng (R6 mục 4e): nói trước để người dùng không tưởng mất dữ liệu. */
function WhereKept({ what }: { what: string }) {
  const { platform, installed } = useInstall();
  return (
    <p className="text-sp-base opacity-85">
      {platform === "ios" && !installed
        ? `${what} chỉ lưu trong Safari trên máy này. App SafePause ở màn hình chính có bộ nhớ riêng, cần nhập thêm một lần ở đó.`
        : `${what} chỉ lưu trên máy này, không gửi đi đâu.`}
    </p>
  );
}

const text = (form: HTMLFormElement, name: string, max: number) => String(new FormData(form).get(name) ?? "").trim().slice(0, max);

/** Nút gọi người thân. Chưa có số thì nhập ngay tại chỗ rồi gọi luôn. */
export function CallFamily({ variant = "paper", you = "bác", onCall }: { variant?: "paper" | "primary"; /** /dung, /goi nói với "bác"; trong /app nói với "bạn". */ you?: "bác" | "bạn"; onCall?: () => void }) {
  const [family, save] = useStored("family");
  const [editing, setEditing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (editing)
    return (
      <form
        className="grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const phone = text(event.currentTarget, "phone", 20);
          const dial = toE164(phone);
          if (!dial) return setProblem("Số này chưa đúng. Nhập đủ các chữ số, bắt đầu bằng số 0.");
          const kept = save({ name: text(event.currentTarget, "name", 40), phone });
          setProblem(kept ? null : "Trình duyệt đang chặn lưu (chế độ riêng tư). Vẫn gọi được, nhưng lần sau phải nhập lại.");
          setEditing(false);
          onCall?.();
          location.href = `tel:${dial}`;
        }}
      >
        <PlainField label="Tên người thân" name="name" maxLength={40} defaultValue={family?.name} />
        {/* Kẻ gian hay đọc số của chúng để bác "lưu làm số người nhà". */}
        <p id="so-tu-truoc" className="text-sp-lead font-semibold">
          Chỉ nhập số {you} đã biết từ trước. Không nhập số do người đang gọi đọc cho.
        </p>
        <PlainField label="Số điện thoại" name="phone" type="tel" inputMode="tel" maxLength={20} defaultValue={family?.phone} aria-invalid={problem !== null} aria-describedby="so-tu-truoc so-loi" />
        <p id="so-loi" role="alert" className="font-semibold empty:hidden">
          {problem}
        </p>
        <button type="submit" className="sp-btn" data-variant={variant} data-size="xl">
          <Icon name="phone" size={28} />
          Lưu và gọi
        </button>
        <WhereKept what="Số điện thoại" />
      </form>
    );

  if (!family)
    return (
      <button type="button" className="sp-btn" data-variant={variant} data-size="xl" onClick={() => setEditing(true)}>
        <Icon name="phone" size={28} />
        Gọi người thân
      </button>
    );

  return (
    <div>
      <a href={`tel:${toE164(family.phone) ?? family.phone}`} className="sp-btn" data-variant={variant} data-size="xl" onClick={onCall}>
        <Icon name="phone" size={28} />
        Gọi {family.name || "người thân"}
      </a>
      {problem && <p className="mt-2">{problem}</p>}
      <button type="button" className="min-h-16 rounded-sp font-semibold underline underline-offset-4" onClick={() => setEditing(true)}>
        Đổi người gọi
      </button>
    </div>
  );
}

/** Câu hỏi chỉ người nhà trả lời đúng, để thử người gọi tự xưng là con cháu (giọng và mặt có thể bị làm giả). */
export function FamilyPassword({ children, hideAnswer = false }: { children?: ReactNode; /** Đang nghe máy, hoặc vào từ phím tắt: kẻ gian có thể đang xem màn hình (spec 061 mục 10). */ hideAnswer?: boolean }) {
  const [password, save] = useStored("password");
  const [editing, setEditing] = useState(false);
  const [shown, setShown] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // Ô sửa cũng điền sẵn đáp án, nên lúc này không cho đặt hay đổi câu hỏi.
  if (hideAnswer)
    return (
      <div className="grid gap-3">
        <p>{password ? "Hỏi người đó đúng câu này." : "Hỏi người đó một chuyện chỉ nhà mình biết."} Trả lời sai, hoặc lảng đi, thì cúp máy.</p>
        {password && <p className="text-[1.5rem] leading-snug font-bold">{password.question}</p>}
      </div>
    );

  if (password && !editing)
    return (
      <div className="grid gap-3">
        <p>Hỏi người đó đúng câu này. Trả lời sai, hoặc lảng đi, thì cúp máy.</p>
        <p className="text-[1.5rem] leading-snug font-bold">{password.question}</p>
        {shown && (
          <p>
            Đáp án: <span className="font-bold">{password.answer}</span>
          </p>
        )}
        {problem && <p role="alert">{problem}</p>}
        <div className="flex flex-wrap gap-x-6">
          <button type="button" className="min-h-16 rounded-sp font-semibold underline underline-offset-4" aria-expanded={shown} onClick={() => setShown(!shown)}>
            {shown ? "Giấu đáp án" : "Xem đáp án"}
          </button>
          <button type="button" className="min-h-16 rounded-sp font-semibold underline underline-offset-4" onClick={() => setEditing(true)}>
            Đổi câu hỏi
          </button>
        </div>
      </div>
    );

  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const kept = save({ question: text(event.currentTarget, "question", 120), answer: text(event.currentTarget, "answer", 80) });
        setProblem(kept ? null : "Trình duyệt đang chặn lưu (chế độ riêng tư), nên câu này sẽ mất khi đóng trang.");
        setShown(false);
        setEditing(false);
      }}
    >
      {children}
      <PlainField label="Câu hỏi chỉ người nhà biết" name="question" maxLength={120} defaultValue={password?.question} placeholder="Nhà mình hay gọi con mèo là gì?" />
      <PlainField label="Đáp án" name="answer" maxLength={80} defaultValue={password?.answer} />
      <button type="submit" className="sp-btn" data-variant="line" data-size="lg">
        Lưu câu hỏi
      </button>
      <WhereKept what="Câu hỏi và đáp án" />
    </form>
  );
}
