"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { autoAlert, allows, type Sent } from "@/lib/sp/alerts";
import { sp } from "@/lib/sp/api";
import type { BankPhone, Caller } from "@/lib/sp/call-playbook";
import { canSpeak, speak } from "@/lib/sp/device/speech";
import { readStore } from "@/lib/sp/device/store";
import { COACHED_LINE, HANG_UP_LINE } from "@/lib/sp/shortcuts";
import { PauseMark } from "../brand";
import { Icon } from "../icons";
import { useInstall } from "../pwa";
import { AskFamily } from "./ask-family";
import "./call-screen.css";
import { CallFamily, FamilyPassword } from "./family";
import { SessionProvider } from "./session";

// Dùng KHI ĐANG NGHE MÁY (spec 061 mục 5). Câu chữ là nguyên văn trong đặc tả, đừng tự sửa.
// Không mạng, không AI, không tự đọc to: bật loa ngoài thì đầu dây bên kia nghe thấy.
type Step = "ask" | "no-sign" | "hang-up" | "held" | "done";
type Props = {
  callers: Caller[];
  banks: BankPhone[];
  start?: Step;
  /** Trong /demo: không có nút gọi thật, không ghi gì, lời nhờ người thân gắn cờ diễn tập; `onDrillNext` đi tiếp bài tập. */
  isDrill?: boolean;
  onDrillNext?: () => void;
};

const never = () => () => {};
const watchNetwork = (notify: () => void) => {
  for (const name of ["online", "offline"]) window.addEventListener(name, notify);
  return () => {
    for (const name of ["online", "offline"]) window.removeEventListener(name, notify);
  };
};
/** Tham số lạ: bỏ qua, vào bước 1. */
const useEntry = () => {
  const search = useSyncExternalStore(never, () => location.search, () => "");
  const query = new URLSearchParams(search);
  return { fromButton: query.get("tu") === "nut-noi", bystander: query.get("cho") === "nguoi-nha" };
};

export function CallScreen({ start, isDrill = false, ...props }: Props) {
  const { fromButton, bystander } = useEntry();
  if (!isDrill && bystander) return <Sign />;
  const skipAsk = fromButton && !isDrill;
  return <Steps key={String(skipAsk)} {...props} isDrill={isDrill} hideAnswer={skipAsk} start={start ?? (skipAsk ? "hang-up" : "ask")} />;
}

function Steps({ callers, banks, start = "ask", isDrill, onDrillNext, hideAnswer }: Props & { hideAnswer: boolean }) {
  const [step, setStep] = useState<Step>(start);
  const [sign, setSign] = useState<boolean | null>(null); // có dấu hiệu không; null = vào từ nút nổi, chưa trả lời
  const [held, setHeld] = useState(false);
  const event = useRef<Promise<string | null>>(Promise.resolve(null));
  const heading = useRef<HTMLHeadingElement>(null);

  // Mức can thiệp (spec 062): tự báo người thân đúng một lần mỗi cuộc gọi, ngay lúc bác còn đang nghe máy.
  const [autoSent, setAutoSent] = useState<Sent | null>(null);
  const autoTried = useRef(false);
  const tryAuto = (trigger: "risk" | "open") => {
    if (isDrill || autoTried.current || !allows(trigger)) return;
    autoTried.current = true;
    const body =
      trigger === "open"
        ? { kind: "help" as const, message: "Mình vừa mở trợ lý cuộc gọi của SafePause trong lúc nghe một cuộc gọi lạ." }
        : { kind: "pause" as const, message: "Mình đang nghe một cuộc gọi lạ có nhắc tới tiền, mã số, cài ứng dụng hoặc dặn giữ kín." };
    void autoAlert(trigger, body).then(setAutoSent);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ một lần lúc mở màn
  useEffect(() => tryAuto("open"), []);

  const moved = useRef(step);
  useEffect(() => {
    if (moved.current === step) return;
    moved.current = step;
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  const answered = { goi: true, khong_cho_cup: held, ...(sign === null ? {} : { co_dau_hieu: sign }) };
  const record = (outcome: "stopped" | "called") =>
    void event.current.then((id) => id && sp.patch(`/pause/events/${id}`, { outcome, answered })).catch(() => {});

  /** Tới đây mới chạm mạng lần đầu: ghi thống kê cho người đã đăng nhập, lỗi gì cũng bỏ qua. */
  function hungUp() {
    if (!isDrill && readStore("signed-in")) {
      event.current = sp.post<{ id: string }>("/pause/events", { source: "manual" }).then(
        ({ id }) => id,
        () => null,
      );
      record("stopped");
    }
    setStep("done");
  }
  const toHangUp = () => {
    tryAuto("risk");
    setSign(true);
    setStep("hang-up");
  };

  const Main = isDrill ? "div" : "main"; // /demo đã có <main> bọc ngoài khung tím
  const title = (text: string, size: string) => (
    <h1 ref={heading} tabIndex={-1} className={`font-serif leading-[1.22] font-semibold text-balance outline-none! ${size}`}>
      {text}
    </h1>
  );

  if (step === "done")
    return (
      <Frame tone="paper">
        <Main className="sp-call-body sp-app-main sp-step grid content-start gap-8 text-sp-lead">
          <AfterCall
            title={title("Xong việc khó nhất rồi. Giờ gọi người nhà.", "text-[2rem]")}
            callers={callers}
            banks={banks}
            isDrill={isDrill}
            onDrillNext={onDrillNext}
            hideAnswer={hideAnswer}
            onCall={() => record("called")}
            sent={autoSent}
          />
        </Main>
      </Frame>
    );

  const hangingUp = step === "hang-up" || step === "held";
  return (
    <Frame tone="ink" foot={hangingUp && COACHED_LINE}>
      <Main className="sp-call-body grid content-center gap-5">
        <div key={step} className="sp-step grid gap-4">
          {step === "ask" && title("Họ có nhắc tới tiền, mã số, cài ứng dụng, hay dặn giữ kín không?", "text-[2.125rem]")}
          {step === "no-sign" && (
            <>
              {title("Chưa thấy dấu hiệu rõ. Nếu còn phân vân, cứ cúp máy rồi tự gọi lại bằng số mình có sẵn.", "text-[1.75rem]")}
              <p>Họ bảo lưu số của họ vào danh bạ? Đó cũng là dấu hiệu.</p>
            </>
          )}
          {step === "hang-up" && (
            <>
              {title("Cúp máy trước đã", "text-[2.125rem]")}
              <p className="sp-call-say">Nói: “{HANG_UP_LINE}”</p>
              <HowToHangUp />
              <p>Đang cho họ xem màn hình thì tắt chia sẻ trước.</p>
            </>
          )}
          {step === "held" && (
            <>
              {title("Cứ bấm nút đỏ. Cúp máy là việc bình thường. Không ai trách mình vì muốn hỏi lại cho chắc.", "text-[1.75rem]")}
              <HowToHangUp />
              <p>Không bấm được thì đưa máy cho người ngồi gần.</p>
            </>
          )}
          {autoSent && (
            <p role="status" className="flex items-center gap-2 font-semibold">
              <Icon name="bell" className="flex-none" /> SafePause đã báo cho người thân của bác.
            </p>
          )}
        </div>

        <div className="grid gap-3">
          {step === "ask" && (
            <>
              <Choice onClick={toHangUp}>Có, hoặc không chắc</Choice>
              <Choice quiet onClick={() => setStep("no-sign")}>
                Không
              </Choice>
            </>
          )}
          {step === "no-sign" && (
            <>
              <Choice onClick={toHangUp}>Họ vừa nhắc tới tiền</Choice>
              {isDrill ? (
                <Choice quiet onClick={onDrillNext}>
                  Đóng
                </Choice>
              ) : (
                <Link href="/app" prefetch={false} className="sp-btn" data-variant="line" data-size="xl">
                  Đóng
                </Link>
              )}
            </>
          )}
          {hangingUp && <Choice onClick={hungUp}>Tôi đã cúp máy</Choice>}
          {step === "hang-up" && (
            <Choice
              quiet
              onClick={() => {
                setHeld(true);
                setStep("held");
              }}
            >
              Họ không cho cúp
            </Choice>
          )}
        </div>
      </Main>
    </Frame>
  );
}

function Frame({ tone, foot, children }: { tone: "ink" | "paper"; foot?: ReactNode; children: ReactNode }) {
  const onInk = tone === "ink";
  return (
    <div className={`sp-call ${onInk ? "sp-on-ink" : ""}`} data-tone={tone}>
      <header className="flex items-center gap-3 leading-snug font-semibold">
        <PauseMark state="closed" size={40} onInk={onInk} className="flex-none" />
        <p>Trợ lý AI SafePause. Tôi không nghe cuộc gọi của bác.</p>
      </header>
      {children}
      {foot && (
        <footer>
          <p>{foot}</p>
        </footer>
      )}
    </div>
  );
}

const Choice = ({ quiet = false, onClick, children }: { quiet?: boolean; onClick?: () => void; children: ReactNode }) => (
  <button type="button" className="sp-btn" data-variant={quiet ? "line" : "paper"} data-size="xl" onClick={onClick}>
    {children}
  </button>
);

/** Biết máy gì thì chỉ hiện cách của máy đó; chưa biết (máy tính, lúc trang vừa mở) thì hiện cả hai. */
function HowToHangUp() {
  const { platform } = useInstall();
  return (
    <div className="grid gap-2">
      {platform !== "android" && (
        <p className="flex items-center gap-4">
          <span className="sp-call-keys" aria-hidden="true">
            <i />
            <i>
              <Icon name="phone" size={20} />
            </i>
          </span>
          <span>
            {platform !== "ios" && <strong>iPhone: </strong>}
            Chạm chỗ màu xanh ở mép trên, rồi bấm nút đỏ.
          </span>
        </p>
      )}
      {platform !== "ios" && (
        <p>
          {platform !== "android" && <strong>Android: </strong>}
          Kéo mép trên xuống, chạm Kết thúc.
        </p>
      )}
    </div>
  );
}

function AfterCall({ title, callers, banks, isDrill, onDrillNext, hideAnswer, onCall, sent }: Omit<Props, "start"> & { title: ReactNode; hideAnswer: boolean; onCall: () => void; sent: Sent | null }) {
  const offline = useSyncExternalStore(watchNetwork, () => !navigator.onLine, () => false);
  return (
    <>
      <div className="grid gap-3">
        {title}
        <p>Họ gọi lại thì đừng nghe.</p>
        <ReadAloud text="Xong việc khó nhất rồi. Giờ gọi người nhà. Họ gọi lại thì đừng nghe." />
      </div>
      <div className="grid gap-3">
        {!isDrill && <CallFamily variant="primary" onCall={onCall} />}
        {isDrill && offline ? (
          <p className="rounded-sp bg-sp-sand p-4">Cần mạng. Bỏ qua bước này vẫn xem được phần còn lại.</p>
        ) : (
          <SessionProvider>
            <AskFamily kind="pause" isDrill={isDrill} initial={sent} />
          </SessionProvider>
        )}
        {isDrill && (
          <>
            {!offline && <p>Không có máy thứ hai thì bỏ qua.</p>}
            <button type="button" className="sp-btn" data-variant="line" data-size="xl" onClick={onDrillNext}>
              Đi tiếp
            </button>
          </>
        )}
      </div>
      <section aria-labelledby="ho-xung">
        <h2 id="ho-xung" className="font-serif text-sp-h3">
          Họ xưng là ai?
        </h2>
        <div className="mt-3 border-t border-sp-line">
          {callers.map((caller) => (
            <details key={caller.id} name="ho-xung" className="border-b border-sp-line">
              <summary className="flex min-h-16 items-center justify-between gap-3 py-2 font-semibold">
                {caller.name}
                <Icon name="chevron-down" className="sp-caret flex-none" />
              </summary>
              <div className="grid gap-5 pb-5">
                <ol className="sp-call-steps">
                  {caller.steps.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ol>
                {!isDrill && <Channels caller={caller} banks={banks} />}
                {!isDrill && caller.id === "con_gap_nan" && <FamilyPassword hideAnswer={hideAnswer} />}
              </div>
            </details>
          ))}
        </div>
      </section>
      {!isDrill && (
        <Link href="/app/gio-vang" prefetch={false} className="flex min-h-16 w-fit items-center gap-2 font-semibold">
          <Icon name="clock" className="flex-none" />
          <span className="underline underline-offset-4">Lỡ chuyển rồi? Mở Giờ vàng</span>
        </Link>
      )}
    </>
  );
}

function Channels({ caller, banks }: { caller: Caller; banks: BankPhone[] }) {
  const [phone, setPhone] = useState("");
  return (
    <div>
      <p className="font-semibold">Kênh gọi lại</p>
      <ul>
        {caller.channels.map((channel) => (
          <li key={channel.label}>
            {channel.banks ? (
              <div className="grid gap-3 py-2">
                <label className="grid gap-1.5">
                  {channel.label}
                  <select className="sp-input text-sp-lead!" value={phone} onChange={(event) => setPhone(event.target.value)}>
                    <option value="">Chọn trong danh sách</option>
                    {banks.map((bank) => (
                      <option key={bank.name} value={bank.phone}>
                        {bank.name}
                      </option>
                    ))}
                  </select>
                </label>
                {phone && (
                  <a className="sp-btn" data-variant="line" data-size="xl" href={`tel:${phone.replace(/\s/g, "")}`}>
                    <Icon name="phone" size={26} />
                    <span className="text-balance">Gọi {phone}</span>
                  </a>
                )}
              </div>
            ) : channel.href ? (
              <a className="flex min-h-16 items-center gap-3 py-1" href={channel.href} {...(channel.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                <Icon name={channel.href.startsWith("tel:") ? "phone" : "globe"} className="flex-none" />
                <span className="min-w-0 underline underline-offset-4 [overflow-wrap:anywhere]">{channel.label}</span>
              </a>
            ) : (
              <p className="flex min-h-16 items-center gap-3 py-1">
                <Icon name="users" className="flex-none" />
                {channel.label}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Chỉ có sau khi đã cúp máy. */
function ReadAloud({ text }: { text: string }) {
  const can = useSyncExternalStore(never, canSpeak, () => false);
  const [reading, setReading] = useState(false);
  useEffect(() => (reading ? speak(text, () => setReading(false)) : undefined), [reading, text]);
  if (!can) return null;
  return (
    <button type="button" aria-pressed={reading} onClick={() => setReading(!reading)} className="flex min-h-16 w-fit items-center gap-2 rounded-sp pr-3 font-semibold">
      <Icon name={reading ? "pause" : "message"} size={26} />
      <span className="underline underline-offset-4">{reading ? "Thôi đọc" : "Đọc to"}</span>
    </button>
  );
}

const WHO = ["Mẹ", "Ba", "Ông", "Bà"];

/** Tấm biển cho người đứng cạnh giơ trước mặt người đang nghe máy: đọc được từ xa, không cần nói thành tiếng. */
function Sign() {
  const [who, setWho] = useState<string | null>(null);
  if (!who)
    return (
      <Frame tone="ink">
        <main className="sp-call-body grid content-center gap-6">
          <h1 className="font-serif text-[2.125rem] leading-[1.22] font-semibold text-balance">Ai đang nghe máy?</h1>
          <div className="grid grid-cols-2 gap-3">
            {WHO.map((name) => (
              <Choice key={name} onClick={() => setWho(name)}>
                {name}
              </Choice>
            ))}
          </div>
        </main>
      </Frame>
    );
  return (
    <main className="sp-call-sign">
      <h1>{who.toLocaleUpperCase("vi")} CÚP MÁY ĐÃ. CON Ở ĐÂY.</h1>
      <div className="flex flex-wrap items-center justify-between gap-x-6">
        <p>Đưa trước mặt. Đừng giật máy, đừng mắng.</p>
        <button type="button" className="min-h-16 rounded-sp font-semibold underline underline-offset-4" onClick={() => setWho(null)}>
          Chọn lại
        </button>
      </div>
    </main>
  );
}
