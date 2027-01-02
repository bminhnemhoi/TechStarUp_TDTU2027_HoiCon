"use client";

import { useEffect, useRef, useState } from "react";
import { allows, autoAlert, type Sent } from "@/lib/sp/alerts";
import { sp } from "@/lib/sp/api";
import { canSpeak, speak } from "@/lib/sp/device/speech";
import { readStore } from "@/lib/sp/device/store";
import { COACHED_LINE, HANG_UP_LINE } from "@/lib/sp/shortcuts";
import { PauseMark } from "../brand";
import { Icon } from "../icons";
import { CallFamily, FamilyPassword } from "./family";

// Đường dừng an toàn: không cần mạng, không cần AI, không cần tài khoản. Mọi chữ nằm sẵn trong trang.
const QUESTIONS = [
  { id: "pushed", text: "Có ai đang giục bác chuyển tiền không?", yes: "Có", no: "Không", risky: true, why: "Giục gấp là để bác không kịp nghĩ và không kịp hỏi ai." },
  { id: "secret", text: "Họ có dặn bác giữ kín, hoặc bảo đừng tắt máy không?", yes: "Có", no: "Không", risky: true, why: "Cơ quan thật không bao giờ bảo bác giấu người nhà." },
  { id: "verified", text: "Bác đã gọi lại người đó bằng số bác tự lưu từ trước chưa?", yes: "Đã gọi", no: "Chưa gọi", risky: false, why: "Bác chưa tự gọi lại, nên chưa biết chắc đó là ai." },
] as const;

type Answers = Partial<Record<(typeof QUESTIONS)[number]["id"], boolean>>;
type Outcome = "called" | "stopped" | "continued";
const HOLD_MS = 3000;
/** Chạm hai lần liền tay không được trả lời luôn câu kế (nút Có/Không đứng yên chỗ cũ qua cả ba câu). */
const ANSWER_LOCK_MS = 400;

export function PauseScreen() {
  const [answers, setAnswers] = useState<Answers>({});
  const [step, setStep] = useState(0);
  const [continued, setContinued] = useState(false);
  const [reading, setReading] = useState(false);
  const [speech, setSpeech] = useState(false);
  const [fromShortcut, setFromShortcut] = useState(false);
  const [locked, setLocked] = useState(false);
  const [autoSent, setAutoSent] = useState<Sent | null>(null);
  const autoTried = useRef(false);
  const event = useRef<Promise<string | null>>(Promise.resolve(null));
  const heading = useRef<HTMLHeadingElement>(null);

  // Ghi thống kê cho người đã đăng nhập. Mất mạng hay lỗi gì cũng bỏ qua: trang này không được chờ máy chủ.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- khả năng của máy, chỉ biết ở trình duyệt
    setSpeech(canSpeak());
    const shortcut = new URLSearchParams(location.search).get("tu") === "phim-tat";
    if (shortcut) {
      // Menu của phím tắt đã hỏi câu 1 và bác chọn "Có hoặc không chắc": vào thẳng màn dừng (spec 061 T1).
      setFromShortcut(true);
      setAnswers({ pushed: true });
      setStep(QUESTIONS.length);
    }
    if (!readStore("signed-in")) return;
    // Mức 2: báo người thân ngay khi mở. Bắn đi rồi thôi, màn dừng không bao giờ chờ mạng (luật 4).
    if (allows("open")) {
      autoTried.current = true; // đánh dấu ngay: vào từ phím tắt thì câu trả lời có dấu hiệu tới liền sau, không gửi hai lần
      void autoAlert("open", { kind: "help", message: "Mình vừa mở Khoảng dừng của SafePause trước khi chuyển tiền." }).then((made) => made && setAutoSent(made));
    }
    event.current = sp.post<{ id: string }>("/pause/events", { source: shortcut ? "ios_automation" : "manual" }).then(
      ({ id }) => id,
      () => null,
    );
  }, []);

  const record = (outcome: Outcome) =>
    void event.current.then((id) => id && sp.patch(`/pause/events/${id}`, { outcome, answered: answers }).catch(() => {}));

  const asking = step < QUESTIONS.length;
  const question = QUESTIONS[step];
  const reasons = QUESTIONS.filter(({ id, risky }) => answers[id] === risky).map(({ why }) => why);
  const risky = reasons.length > 0;

  // Mức 1: trả lời ra dấu hiệu lừa thì tự báo, một lần. Mức 2 đã báo lúc mở thì thôi.
  useEffect(() => {
    if (asking || !risky || autoTried.current) return;
    autoTried.current = true;
    void autoAlert("risk", { kind: "pause" }).then((made) => made && setAutoSent(made));
  }, [asking, risky]);
  const title = continued ? "Trước khi bấm chuyển" : asking ? question.text : risky ? "Dừng lại, đừng chuyển" : "Kiểm thêm một lần nữa";
  const say = risky && !asking && !continued ? `Đang nghe máy thì nói: “${HANG_UP_LINE}” Rồi cúp máy.` : "";
  const body = continued
    ? "Đọc to tên người nhận và số tiền trong app ngân hàng. Tên lạ, hoặc không đúng người bác định gửi, thì thoát ra."
    : asking
      ? ""
      : risky
        ? `${reasons.join(" ")} Nếu đang cho họ xem màn hình thì tắt chia sẻ trước đã.`
        : "Chưa thấy dấu hiệu bị giục. Ai đang chờ trên máy, hay bảo bác làm gấp, thì dừng lại và gọi người nhà trước.";

  // Sang câu mới: đưa trình đọc màn hình tới tiêu đề, và đọc to nếu người dùng đã bật.
  const moved = useRef(false);
  useEffect(() => {
    if (moved.current) heading.current?.focus({ preventScroll: true });
    moved.current = true;
    if (!reading) return;
    return speak([title, say, body].filter(Boolean).join(". "));
  }, [title, say, body, reading]);

  return (
    <div className="sp-pause">
      <header className="flex flex-wrap items-center justify-between gap-x-3">
        <p className="flex grow basis-48 items-center gap-3 text-[1.375rem] leading-tight font-bold text-sp-deep">
          <PauseMark state="closed" size={44} className="sp-breath flex-none" />
          Khoan chuyển tiền đã
        </p>
        {/* Vào từ phím tắt là đang nghe máy: đọc to thì đầu dây bên kia nghe thấy (giống /goi). */}
        {speech && !fromShortcut && (
          <button type="button" aria-pressed={reading} onClick={() => setReading(!reading)} className="flex min-h-16 flex-none items-center gap-2 rounded-sp px-2 font-semibold">
            <Icon name={reading ? "pause" : "message"} size={26} />
            {reading ? "Thôi đọc" : "Đọc to"}
          </button>
        )}
      </header>

      <main className="grid content-center gap-6">
        <div key={title} className="sp-step grid gap-5">
          {asking && (
            <p className="sp-num text-sp-mute">
              Câu {step + 1} trong {QUESTIONS.length}
            </p>
          )}
          <h1 ref={heading} tabIndex={-1} className="font-serif text-[min(2.125rem,10.5vw)] leading-[1.22] font-semibold text-balance outline-none!">
            {title}
          </h1>
          {say && <p className="text-[1.5rem] leading-snug font-bold">{say}</p>}
          {body && <p>{body}</p>}
          {autoSent && (
            <p role="status" className="flex items-center gap-2 font-semibold">
              <Icon name="bell" className="flex-none" /> SafePause đã báo cho người thân của bác.
            </p>
          )}
        </div>

        {continued ? null : asking ? (
          <div className="grid gap-3">
            {[true, false].map((answer) => (
              <button
                key={String(answer)}
                type="button"
                className="sp-btn"
                data-variant="line"
                data-size="xl"
                disabled={locked}
                data-busy={locked} // giữ nguyên độ đậm, không nháy mờ mỗi lần sang câu
                onClick={() => {
                  setAnswers({ ...answers, [question.id]: answer });
                  setStep(step + 1);
                  setLocked(true);
                  setTimeout(() => setLocked(false), ANSWER_LOCK_MS);
                }}
              >
                {answer ? question.yes : question.no}
              </button>
            ))}
            <p className="mt-2 font-semibold">{COACHED_LINE}</p>
          </div>
        ) : (
          <div className="grid gap-3">
            <CallFamily variant="primary" onCall={() => record("called")} />
            <a href="/app" className="sp-btn" data-variant="line" data-size="xl" onClick={() => record("stopped")}>
              <Icon name="search" size={26} />
              Kiểm tin nhắn
            </a>
            <details className="mt-1">
              <summary className="flex min-h-16 items-center gap-2 font-semibold">
                <Icon name="chevron-down" className="sp-caret flex-none" />
                Người đó tự xưng là người nhà?
              </summary>
              {/* Luôn ẩn đáp án ở đây: người đang giục bác có thể đang xem màn hình. Đặt, đổi câu hỏi ở trang Người thân. */}
              <div className="grid gap-3 pb-3">
                <p>Giọng nói và khuôn mặt có thể bị làm giả.</p>
                <FamilyPassword hideAnswer />
              </div>
            </details>
            <a className="flex min-h-16 items-center gap-2 font-semibold" href="/app/gio-vang">
              <Icon name="clock" className="flex-none" />
              <span className="underline underline-offset-4">Đã lỡ chuyển rồi? Mở Giờ vàng</span>
            </a>
          </div>
        )}
      </main>

      <footer>
        {continued ? (
          <button
            type="button"
            className="sp-btn"
            data-variant="line"
            data-size="xl"
            onClick={() => {
              setContinued(false);
              setAnswers({});
              setStep(0);
            }}
          >
            Xem lại từ đầu
          </button>
        ) : (
          <HoldToContinue
            onDone={() => {
              setContinued(true);
              record("continued");
            }}
          />
        )}
      </footer>
    </div>
  );
}

/** Không bao giờ chặn vĩnh viễn: giữ đủ 3 giây là đi tiếp. Bàn phím và trình đọc màn hình: bấm hai lần. */
function HoldToContinue({ onDone }: { onDone: () => void }) {
  const [holding, setHolding] = useState(false);
  const [armed, setArmed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const byPointer = useRef(false);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Chỉ một đồng hồ: ngón thứ hai chạm vào không đặt thêm, thả BẤT KỲ ngón nào cũng hủy (chạm hai ngón không lách được 3 giây).
  const release = () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    setHolding(false);
  };
  return (
    <div className="grid gap-1.5 text-center">
      <button
        type="button"
        className="sp-hold"
        data-holding={holding}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          byPointer.current = true;
          if (timer.current !== undefined) return;
          setHolding(true);
          timer.current = setTimeout(() => {
            timer.current = undefined;
            onDone();
          }, HOLD_MS);
        }}
        onPointerUp={release}
        onPointerLeave={release}
        onPointerCancel={release}
        onContextMenu={(event) => event.preventDefault()}
        onClick={() => {
          // Chạm thường đã đi qua pointerdown; chỉ bàn phím và trình đọc màn hình mới tới đây một mình.
          if (byPointer.current) return void (byPointer.current = false);
          if (armed) return onDone();
          setArmed(true);
        }}
      >
        {armed ? "Bấm lần nữa để tiếp tục" : holding ? "Thả tay để dừng lại" : "Giữ 3 giây nếu bác vẫn muốn chuyển"}
      </button>
    </div>
  );
}
