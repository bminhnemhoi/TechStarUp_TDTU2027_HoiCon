"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { BankPhone, Caller } from "@/lib/sp/call-playbook";
import type { DemoScript } from "@/lib/sp/demo";
import { canSpeak, speak } from "@/lib/sp/device/speech";
import { CALL_ALERT, PAUSE_MENU } from "@/lib/sp/shortcuts";
import { CallScreen } from "./app/call-screen";
import { DrillFrame } from "./app/drill-frame";
import "./demo-screen.css";
import { Icon } from "./icons";
import { ShortcutAlert, ShortcutMenu } from "./shortcut-dialogs";
import { Button, ButtonLink } from "./ui";

// Trọn một cuộc gọi lừa đảo để giám khảo và gia đình tự sống qua (spec 061 mục 7). Nhân vật và cơ quan hư cấu, không có số
// điện thoại, không có nút gọi thật. Mọi màn trừ lời nhờ người thân đều chạy khi mất mạng.
type Screen =
  | "intro"
  | "ring"
  | "call"
  | "button-alert" // chạm nút nổi
  | "menu" // mở app ngân hàng
  | "menu-alert"
  | "bank" // đã chọn "Không"
  | "assistant" // component /goi thật
  | "stopped"
  | "lost";
const REAL: Partial<Record<Screen, boolean>> = { ring: false, call: false, "button-alert": false, menu: false, "menu-alert": false, bank: false, assistant: true, lost: true };
const URGE = 5; // câu thứ năm giục ra ngân hàng

export function DemoScreen({ script, callers, banks }: { script: DemoScript; callers: Caller[]; banks: BankPhone[] }) {
  const router = useRouter();
  const [screen, setScreen] = useState<Screen>("intro");
  const [heard, setHeard] = useState(1); // đã nghe tới câu thứ mấy
  const [voice, setVoice] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  const moved = useRef(screen);
  useEffect(() => {
    if (moved.current === screen) return;
    moved.current = screen;
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [screen]);

  const talking = screen === "call" || screen === "bank";
  const line = script.lines[heard - 1];
  useEffect(() => (voice && talking ? speak(line) : undefined), [voice, talking, line]);

  const start = () => {
    setHeard(1);
    setScreen("ring");
  };
  const real = REAL[screen];
  return (
    <main className="sp-try">
      <DrillFrame title={script.title} onLeave={() => router.push("/")}>
        <div className="sp-try-stage">
          {(!script.reviewed || real !== undefined) && (
            <div className="sp-try-bar">
              {real !== undefined && <p className="sp-try-tag" data-real={real}>{real ? "CHẠY THẬT" : "MÔ PHỎNG"}</p>}
              {!script.reviewed && <p className="font-semibold text-sp-danger-text">Lời thoại chưa duyệt</p>}
            </div>
          )}

          {screen === "intro" && (
            <section className="grid content-center gap-6 p-5">
              <h1 ref={heading} tabIndex={-1} className="font-serif text-sp-h1 outline-none!">
                Diễn tập. Không có ai gọi thật.
              </h1>
              <p>Diễn tập không bao giờ bảo chuyển tiền thật hay mở app ngân hàng.</p>
              <button type="button" className="sp-btn" data-variant="primary" data-size="xl" onClick={start}>
                Bắt đầu
              </button>
            </section>
          )}

          {screen === "ring" && (
            <section className="sp-try-phone sp-on-ink">
              <div className="grid justify-items-center gap-5 text-center">
                <span className="sp-try-ring" aria-hidden="true">
                  <Icon name="phone" size={44} />
                </span>
                <h1 ref={heading} tabIndex={-1} className="text-[2.5rem] leading-tight font-bold outline-none!">
                  Số lạ
                </h1>
                <p className="text-sp-on-ink-mute">Chuông đang reo</p>
              </div>
              <div className="grid gap-4">
                <p className="text-sp-base text-sp-on-ink-mute">Lúc này trên iPhone, SafePause chưa làm gì được.</p>
                <button type="button" className="sp-btn" data-variant="paper" data-size="xl" onClick={() => setScreen("call")}>
                  <Icon name="phone" size={26} />
                  Nghe máy
                </button>
              </div>
            </section>
          )}

          {(screen === "call" || screen === "button-alert") && (
            <section className="sp-try-call">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <h1 ref={heading} tabIndex={-1} className="text-[1.5rem] leading-tight font-bold outline-none!">
                  Số lạ
                </h1>
                <VoiceToggle on={voice} onToggle={() => setVoice(!voice)} />
              </div>
              <Lines lines={script.lines.slice(0, heard)} />
              {screen === "button-alert" ? (
                <ShortcutAlert text={CALL_ALERT.text} onClose={() => setScreen("assistant")} />
              ) : (
                <>
                  {heard < URGE ? (
                    <button type="button" className="sp-btn" data-variant="primary" data-size="xl" onClick={() => setHeard(heard + 1)}>
                      Nghe tiếp
                    </button>
                  ) : (
                    <button type="button" className="sp-btn" data-variant="primary" data-size="xl" onClick={() => setScreen("menu")}>
                      <Icon name="bank" size={26} />
                      Mở “Ngân hàng Mẫu”
                    </button>
                  )}
                  <FloatingButton onClick={() => setScreen("button-alert")} />
                </>
              )}
            </section>
          )}

          {(screen === "menu" || screen === "menu-alert" || screen === "bank") && (
            <section className="sp-try-call" data-bank="true">
              <h1 ref={heading} tabIndex={-1} className="flex items-center gap-3 text-[1.5rem] leading-tight font-bold outline-none!">
                <Icon name="bank" size={30} />
                Ngân hàng Mẫu
              </h1>
              {screen === "bank" ? (
                <>
                  <Lines lines={script.lines.slice(heard - 1, heard)} />
                  <button type="button" className="sp-btn" data-variant="primary" data-size="xl" onClick={() => setScreen("lost")}>
                    Chuyển tiền
                  </button>
                  <FloatingButton onClick={() => setScreen("button-alert")} />
                </>
              ) : (
                <>
                  <span className="h-24 rounded-sp bg-sp-sand" aria-hidden="true" />
                  <span className="h-12 rounded-sp bg-sp-sand" aria-hidden="true" />
                  {screen === "menu" ? (
                    <ShortcutMenu
                      onNo={() => {
                        setHeard(script.lines.length);
                        setScreen("bank");
                      }}
                      onYes={() => setScreen("menu-alert")}
                    />
                  ) : (
                    <ShortcutAlert text={PAUSE_MENU.alert} onClose={() => setScreen("assistant")} />
                  )}
                </>
              )}
            </section>
          )}

          {screen === "assistant" && <CallScreen isDrill start="hang-up" callers={callers} banks={banks} onDrillNext={() => setScreen("stopped")} />}

          {(screen === "stopped" || screen === "lost") && (
            <section className="grid content-start gap-8 p-5">
              {screen === "stopped" ? (
                <h1 ref={heading} tabIndex={-1} className="font-serif text-sp-h1 outline-none!">
                  Bạn dừng ở câu thứ {heard} của kẻ gian.
                </h1>
              ) : (
                <div className="grid gap-5">
                  <h1 ref={heading} tabIndex={-1} className="font-serif text-sp-h1 outline-none!">
                    Trong đời thật, tiền đã đi.
                  </h1>
                  <p>Việc cần làm ngay:</p>
                  <a href="/app/gio-vang" className="sp-btn" data-variant="primary" data-size="xl">
                    <Icon name="clock" size={26} />
                    Mở Giờ vàng
                  </a>
                </div>
              )}
              <Lesson script={script} />
              <div className="grid gap-3">
                <ButtonLink href="/cai-dat" variant={screen === "stopped" ? "primary" : "line"} size="lg">
                  Cài cho máy mình
                </ButtonLink>
                <Button variant="line" size="lg" onClick={start}>
                  Thử lại
                </Button>
              </div>
            </section>
          )}
        </div>
      </DrillFrame>
    </main>
  );
}

/** Lời kẻ gian hiện từng câu; câu mới trượt vào và được đưa vào tầm mắt. */
function Lines({ lines }: { lines: string[] }) {
  const last = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (lines.length > 1) last.current?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [lines.length]);
  return (
    <div role="log" aria-label="Lời người gọi" className="grid gap-3">
      {lines.map((text, i) => (
        <p key={text} ref={i === lines.length - 1 ? last : undefined} className="sp-drill-line" data-role="scammer" data-old={i < lines.length - 1}>
          {text}
        </p>
      ))}
    </div>
  );
}

const never = () => () => {};
function VoiceToggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  const can = useSyncExternalStore(never, canSpeak, () => false);
  if (!can) return null;
  return (
    <Button variant="line" size="sm" icon={on ? "pause" : "message"} aria-pressed={on} onClick={onToggle}>
      {on ? "Tắt tiếng" : "Nghe bằng giọng nói"}
    </Button>
  );
}

/** Vẽ giống nút nổi AssistiveTouch của iPhone, vì trong đời thật người dùng thấy đúng hình đó. */
function FloatingButton({ onClick }: { onClick: () => void }) {
  return (
    <div className="sp-try-float">
      <p id="nut-noi">Thấy nghi thì chạm nút nổi.</p>
      <button type="button" onClick={onClick} aria-label="Nút nổi SafePause" aria-describedby="nut-noi">
        <span />
      </button>
    </div>
  );
}

const PARTS: { name: string; real: boolean }[] = [
  { name: "Cuộc gọi, lời kẻ gian, app ngân hàng", real: false },
  { name: "Nút nổi, câu hỏi và cảnh báo (chữ lấy từ phím tắt thật)", real: false },
  { name: "Trợ lý cuộc gọi", real: true },
  { name: "Nhờ người thân gọi lại", real: true },
  { name: "Giờ vàng", real: true },
];

function Lesson({ script }: { script: DemoScript }): ReactNode {
  return (
    <>
      <section aria-labelledby="dau-hieu" className="grid gap-3">
        <h2 id="dau-hieu" className="font-serif text-sp-h3">
          Bốn dấu hiệu
        </h2>
        <ul className="grid gap-2">
          {script.flags.map((flag) => (
            <li key={flag} className="grid grid-cols-[1.75rem_1fr] gap-x-3">
              <Icon name="flag" size={24} className="mt-1 text-sp-drill" />
              {flag}
            </li>
          ))}
        </ul>
        <p className="mt-2 rounded-sp bg-sp-drill-text p-4 font-semibold text-white">{script.remember}</p>
      </section>
      <table className="w-full text-left text-sp-base">
        <caption className="mb-2 text-left font-serif text-sp-h3 text-sp-ink">Phần nào thật, phần nào mô phỏng</caption>
        <tbody>
          {PARTS.map((part) => (
            <tr key={part.name} className="border-t border-sp-drill/40">
              <th scope="row" className="py-3 pr-4 font-normal">
                {part.name}
              </th>
              <td className="py-3 text-right font-semibold whitespace-nowrap">{part.real ? "Chạy thật" : "Mô phỏng"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
