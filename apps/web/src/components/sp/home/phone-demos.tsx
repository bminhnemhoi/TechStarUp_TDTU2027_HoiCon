"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { PAUSE_MENU } from "@/lib/sp/shortcuts";
import { PauseMark } from "../brand";
import { Icon } from "../icons";
import { ShortcutAlert, ShortcutMenu } from "../shortcut-dialogs";
import { Button, VerdictBadge } from "../ui";

/** Điện thoại vẽ bằng DOM. Màn bên trong là chữ thật, trình đọc màn hình đọc được. */
function Phone({ label, nudge = false, dark = false, children }: { label: string; nudge?: boolean; dark?: boolean; children: ReactNode }) {
  return (
    <div className="sp-phone" data-nudge={nudge} role="group" aria-label={label}>
      <div className="sp-phone-screen" data-dark={dark}>
        {children}
      </div>
    </div>
  );
}

/** Chạy một chuỗi bước khi phần tử vào tầm nhìn lần đầu, và chạy lại khi gọi `play`. */
function usePlay(steps: readonly number[]): [number, () => void, RefObject<HTMLDivElement | null>] {
  const [step, setStep] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const play = useCallback(() => {
    timers.current.forEach(clearTimeout);
    setStep(0);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      timers.current = [setTimeout(() => setStep(steps.length), 900)]; // bỏ rung và trượt, chỉ đổi màn
      return;
    }
    let at = 0;
    timers.current = steps.map((wait, i) => setTimeout(() => setStep(i + 1), (at += wait)));
  }, [steps]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        seen.disconnect();
        play();
      },
      { threshold: 0.5 },
    );
    seen.observe(el);
    const pending = timers.current;
    return () => {
      seen.disconnect();
      pending.forEach(clearTimeout);
    };
  }, [play]);
  return [step, play, ref];
}

const TAP = [1400, 900, 500] as const; // xem tin → gõ hai lần → mở SafePause → kết quả

export function TapDemo() {
  const [step, play, ref] = usePlay(TAP);
  return (
    <div className="sp-demo">
      <div className="sp-demo-text">
        <h3 className="font-serif text-sp-h3 lg:text-[2rem] lg:leading-tight">Đang xem tin, gõ hai lần vào lưng máy.</h3>
        <p className="text-sp-on-ink-mute">iPhone chụp màn hình, đọc chữ ngay trên máy rồi mở SafePause với kết quả. Không phải chép lại.</p>
        <Button variant="line" size="sm" onClick={play} className="w-fit">
          Gõ lại
        </Button>
      </div>
      <div ref={ref} className="sp-demo-phone">
        <Phone label="Mô phỏng: gõ lưng máy khi đang xem tin nhắn" nudge={step === 1} dark={step >= 2}>
          {step < 2 ? (
            <div className="grid h-full grid-rows-[auto_1fr]">
              <p className="border-b border-sp-line px-4 pt-9 pb-2.5 text-center text-[0.8125rem] font-semibold">Cán bộ Phường</p>
              <div className="grid content-end gap-2 p-3 pb-6">
                <p className="sp-bubble">Căn cước của anh đang liên quan một vụ rửa tiền.</p>
                <p className="sp-bubble">Tuyệt đối không nói với người nhà.</p>
                <p className="sp-bubble">Trước 11 giờ anh chuyển tiền vào tài khoản tạm giữ để xác minh.</p>
              </div>
            </div>
          ) : step === 2 ? (
            <div className="grid h-full place-content-center justify-items-center gap-4">
              <PauseMark state="checking" size={84} onInk />
              <p className="text-[0.875rem]">Đang đối chiếu…</p>
            </div>
          ) : (
            <div className="sp-phone-page grid h-full content-start gap-3 bg-sp-paper px-4 pt-10 text-sp-ink">
              <PauseMark state="closed" size={34} />
              <span className="text-[0.8125rem]">
                <VerdictBadge level="critical" />
              </span>
              <p className="font-serif text-[1.1875rem] leading-[1.25] font-semibold">Công an không hẹn làm việc qua tin nhắn, cũng không có “tài khoản tạm giữ”.</p>
              <ul className="grid gap-1.5 text-[0.8125rem] leading-snug">
                <li>Đừng chuyển tiền.</li>
                <li>Tự tìm số công an phường rồi gọi hỏi lại.</li>
              </ul>
              <p className="rounded-sp bg-sp-deep px-3 py-2.5 text-center text-[0.8125rem] font-semibold text-sp-on-ink">Gửi người thân xem giúp</p>
            </div>
          )}
        </Phone>
      </div>
    </div>
  );
}

const BANK = [1300, 450] as const; // màn hình chính → chạm app → câu hỏi

export function BankDemo() {
  const [step, play, ref] = usePlay(BANK);
  const [choice, setChoice] = useState<"no" | "yes" | "pause" | null>(null);
  const replay = () => {
    setChoice(null);
    play();
  };
  return (
    <div className="sp-demo">
      <div className="sp-demo-text">
        <h3 className="font-serif text-sp-h3 lg:text-[2rem] lg:leading-tight">Mở app ngân hàng là được hỏi một câu.</h3>
        <p>Trả lời “Không” thì chuyển tiền như thường. “Có hoặc không chắc” thì máy nhắc ngay, rồi mở khoảng dừng.</p>
        <Button variant="line" size="sm" onClick={replay} className="w-fit">
          Mở lại app ngân hàng
        </Button>
      </div>
      <div ref={ref} className="sp-demo-phone">
        <Phone label="Mô phỏng: câu hỏi khi mở app ngân hàng" dark={choice === "pause"}>
          {choice === "pause" ? (
            <div className="sp-phone-page grid h-full content-between justify-items-center px-4 pt-14 pb-6 text-center">
              <PauseMark size={72} onInk />
              <div className="grid gap-2">
                <p className="font-serif text-[1.5rem] leading-[1.2] font-semibold">Khoan đã bác ơi.</p>
                <p className="text-[0.875rem] leading-snug">Công an, ngân hàng không bao giờ giục chuyển tiền qua điện thoại.</p>
              </div>
              <p className="w-full rounded-sp bg-sp-stop-fill px-3 py-3 text-[0.875rem] font-bold text-white">Gọi cho người nhà</p>
            </div>
          ) : choice === "no" ? (
            <div className="sp-phone-page grid h-full content-start gap-3 bg-white px-4 pt-10">
              <p className="text-[0.8125rem] font-semibold">Ngân hàng của bạn</p>
              <span className="h-20 rounded-sp bg-sp-sand" />
              <span className="h-10 rounded-sp bg-sp-sand" />
              <span className="h-10 rounded-sp bg-sp-sand" />
              <p className="text-[0.8125rem] text-sp-mute">App ngân hàng chạy bình thường.</p>
            </div>
          ) : (
            <div className="grid h-full content-between p-5 pt-11 sm:pt-14">
              <ul className="grid grid-cols-3 gap-x-4 gap-y-5 text-center text-[0.6875rem]" aria-hidden="true">
                {(["message", "image", "phone", "clock", "bank", "settings"] as const).map((icon, i) => (
                  <li key={icon} className={`grid justify-items-center gap-1 ${i < 3 ? "max-sm:hidden" : ""}`}>
                    <span className="sp-phone-app" data-on={icon === "bank"} data-tap={icon === "bank" && step >= 1}>
                      <Icon name={icon} size={24} />
                    </span>
                    {{ message: "Tin nhắn", image: "Ảnh", phone: "Gọi", clock: "Đồng hồ", bank: "Ngân hàng", settings: "Cài đặt" }[icon]}
                  </li>
                ))}
              </ul>
              {choice === "yes" && <ShortcutAlert text={PAUSE_MENU.alert} onClose={() => setChoice("pause")} />}
              {step >= 2 && !choice && <ShortcutMenu onNo={() => setChoice("no")} onYes={() => setChoice("yes")} />}
            </div>
          )}
        </Phone>
        <p className="sp-demo-hint" role="status">
          {step >= 2 && !choice ? "Bấm thử một câu trả lời." : " "}
        </p>
      </div>
    </div>
  );
}
