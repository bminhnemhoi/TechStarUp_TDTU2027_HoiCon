"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { errorText, sp, type Advice, type CheckResult, type Signal } from "@/lib/sp/api";
import { canSpeak, speak } from "@/lib/sp/device/speech";
import type { AskState } from "@/lib/sp/use-ask";
import { PauseMark } from "../brand";
import { Icon } from "../icons";
import { Button, TextArea } from "../ui";
import { AskFamily } from "./ask-family";
import { LEVEL_ICON } from "./levels";
import { useSession } from "./session";

/** Đoạn chữ trùng với `quote` của dấu hiệu, kể cả khi trích đoạn đã gộp khoảng trắng hoặc cắt bằng "…". */
function highlight(text: string, signals: Signal[]): { text: string; marked: boolean }[] {
  const ranges: [number, number][] = [];
  for (const { quote } of signals) {
    const words = quote?.replace(/…$/, "").trim().split(/\s+/).filter(Boolean) ?? [];
    if (!words.length) continue;
    const match = new RegExp(words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+"), "iu").exec(text);
    if (match) ranges.push([match.index, match.index + match[0].length]);
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const parts: { text: string; marked: boolean }[] = [];
  let at = 0;
  for (const [start, end] of ranges) {
    if (end <= at) continue;
    if (start > at) parts.push({ text: text.slice(at, start), marked: false });
    parts.push({ text: text.slice(Math.max(start, at), end), marked: true });
    at = end;
  }
  if (at < text.length) parts.push({ text: text.slice(at), marked: false });
  return parts;
}

const BASIS = "Kết quả dựa trên luật và dữ liệu, vẫn dùng được.";
/** Vì sao không có phần trợ lý AI. Là lời giải thích, không phải lỗi. */
const NO_AI: Record<string, string> = {
  not_needed: "Trợ lý AI SafePause đã đối chiếu xong.",
  quota: `Trợ lý AI SafePause đã hết lượt trong giờ này. ${BASIS}`,
  consent: `Bạn đã tắt Trợ lý AI SafePause trong Cài đặt. ${BASIS}`,
  rules_only: `Bạn chọn không dùng Trợ lý AI SafePause. ${BASIS}`,
};

export function Answer({ state, notice, onAgain, onEdit, onRetry }: { state: Exclude<AskState, { phase: "idle" }>; notice?: string | null; onAgain: () => void; onEdit: () => void; onRetry: () => void }) {
  const { prepared, result, phase } = state;
  const { me } = useSession();
  const panel = useRef<HTMLDivElement>(null);
  const shown = result !== null;
  const done = phase === "done";
  const localReason = done ? state.localReason : null;

  // Có kết luận đầu tiên thì đưa trình đọc màn hình tới đúng chỗ. Các lần nâng mức sau tự đọc nhờ aria-live.
  useEffect(() => {
    if (shown) panel.current?.focus({ preventScroll: true });
  }, [shown]);

  const status = !done
    ? shown
      ? "Trợ lý AI SafePause đang đối chiếu. Mức này chỉ có thể nặng hơn."
      : "Trợ lý AI SafePause đang đối chiếu."
    : localReason
      ? localReason
      : result?.ai.used
        ? "Trợ lý AI SafePause đã đối chiếu xong."
        : (NO_AI[result?.ai.reason ?? ""] ?? `Trợ lý AI SafePause chưa trả lời được lúc này. ${BASIS}`);

  const official = result?.advice.find((advice) => advice.href && (advice.action === "call_official" || advice.action === "open_official"));

  return (
    <div className="grid gap-5 text-sp-lead">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="quiet" size="lg" icon="arrow-left" className="-ml-3 min-h-[64px] px-3 text-[min(1.25rem,6vw)]" onClick={onAgain}>
          Kiểm tin khác
        </Button>
        {result && <ReadAloud result={result} />}
      </div>

      <div ref={panel} tabIndex={-1} className="sp-answer" data-level={result?.level ?? "pending"} aria-live="polite">
        {result ? (
          <>
            <p className="flex items-center gap-3 text-[min(1.5rem,7vw)] leading-tight font-bold">
              <Icon name={LEVEL_ICON[result.level]} size={38} className="flex-none" />
              {result.label}
            </p>
            <h1 className="font-serif text-[min(1.75rem,7.5vw)] leading-[1.25] font-semibold">{result.headline}</h1>
          </>
        ) : (
          <div className="grid justify-items-center gap-3 text-center">
            <PauseMark state="checking" size={84} onInk />
            <h1 className="text-[1.5rem] font-semibold">Khoan làm theo tin này</h1>
          </div>
        )}
      </div>

      <div className="flex min-h-14 items-center gap-3" role="status">
        <PauseMark state={done ? "closed" : "checking"} size={38} className="flex-none" />
        <p>{status}</p>
      </div>

      {notice && <p className="rounded-sp bg-sp-sand px-4 py-3 font-medium">{notice}</p>}

      {result && (
        <>
          <div className="grid gap-3">
            <AskFamily
              kind="check"
              checkId={result.id}
              // Mức can thiệp ≥ 1: rủi ro cao trở lên thì tự báo, chỉ khi đã có kết quả cuối (đã lưu, có id).
              auto={done && result.id && (result.level === "high" || result.level === "critical") ? "risk" : undefined}
              // Máy chủ chỉ giữ chữ của tin khi người gửi lưu lịch sử. Còn lại phải gửi kèm, nếu không người thân chẳng có gì để xem.
              message={result.id && me?.save_history ? undefined : `Nội dung nhận được: “${prepared.text.length > 520 ? `${prepared.text.slice(0, 520)}…` : prepared.text}”`}
            />
            {official && (
              <a className="sp-btn" data-variant="line" data-size="xl" href={official.href!} {...(/^https?:/.test(official.href!) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                <Icon name={official.action === "call_official" ? "phone" : "globe"} size={26} />
                {official.action === "call_official" ? "Gọi số chính thức" : "Mở trang chính thức"}
              </a>
            )}
          </div>

          {localReason && done && (
            <Button variant="line" onClick={onRetry} className="w-fit">
              Kiểm lại với máy chủ
            </Button>
          )}

          <AdviceList advice={result.advice} />
          <Reasons text={prepared.text} result={result} onEdit={onEdit} />
          <Sources result={result} />
          <Feedback key={result.id} result={result} />
        </>
      )}
    </div>
  );
}

function ReadAloud({ result }: { result: CheckResult }) {
  const [speaking, setSpeaking] = useState(false);
  const stop = useRef<() => void>(() => {});
  useEffect(() => () => stop.current(), []);
  if (!canSpeak()) return null;
  return (
    <Button
      variant="line"
      size="lg"
      className="min-h-[64px] px-5 text-[min(1.25rem,6vw)]"
      icon={speaking ? "pause" : "message"}
      aria-pressed={speaking}
      onClick={() => {
        if (speaking) return stop.current();
        setSpeaking(true);
        stop.current = speak([result.label, result.headline, ...result.advice.map((advice) => advice.text)].join(". "), () => setSpeaking(false));
      }}
    >
      {speaking ? "Dừng đọc" : "Đọc to"}
    </Button>
  );
}

function AdviceList({ advice }: { advice: Advice[] }) {
  if (!advice.length) return null;
  return (
    <section aria-labelledby="viec-nen-lam">
      <h2 id="viec-nen-lam" className="font-serif text-sp-h3">
        Việc nên làm
      </h2>
      <ul className="mt-3 grid gap-3">
        {advice.map((item) => (
          <li key={item.text} className="grid grid-cols-[1.75rem_1fr] gap-x-3">
            <Icon name="arrow-right" size={26} className="mt-1 text-sp-stop" />
            <div>
              <p>{item.text}</p>
              {item.action === "golden_hour" && (
                <a className="sp-link inline-flex min-h-16 items-center font-semibold" href={item.href ?? "/app/gio-vang"}>
                  Mở Giờ vàng
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

const BY: Record<Signal["by"], string> = { rule: "theo luật", data: "theo dữ liệu", ai: "trợ lý AI thấy" };

function Reasons({ text, result, onEdit }: { text: string; result: CheckResult; onEdit: () => void }) {
  const parts = useMemo(() => highlight(text, result.signals), [text, result.signals]);
  return (
    <section aria-labelledby="vi-sao">
      <h2 id="vi-sao" className="font-serif text-sp-h3">
        {result.signals.length ? "Vì sao SafePause nói vậy" : "Nội dung đã kiểm"}
      </h2>
      <p className="sp-quote mt-3">
        {parts.map((part, i) => (part.marked ? <mark key={i}>{part.text}</mark> : <span key={i}>{part.text}</span>))}
      </p>
      {result.signals.length > 0 && (
        <ul className="mt-4 grid gap-3">
          {result.signals.map((signal) => (
            <li key={signal.code + signal.text} className="grid grid-cols-[1.75rem_1fr] gap-x-3">
              <Icon name="flag" size={24} className="mt-1 text-sp-stop" />
              <p>
                <span className="font-semibold">{signal.text}</span> <span className="text-sp-mute">({BY[signal.by] ?? signal.by})</span>
              </p>
            </li>
          ))}
        </ul>
      )}
      <Button variant="quiet" size="lg" icon="edit" className="-ml-3 mt-2 px-3" onClick={onEdit}>
        Sửa chữ rồi kiểm lại
      </Button>
    </section>
  );
}

function Sources({ result }: { result: CheckResult }) {
  if (!result.sources.length && !result.disclaimer) return null;
  return (
    <section aria-label="Nguồn đối chiếu" className="border-t border-sp-line pt-4">
      {result.sources.length > 0 && (
        <>
          <h2 className="font-semibold">Đã đối chiếu với</h2>
          <ul className="mt-1 grid gap-1">
            {result.sources.map((source) => (
              <li key={source.name + source.url}>
                <a className="sp-link inline-flex min-h-16 items-center" href={source.url} target="_blank" rel="noopener noreferrer">
                  {source.name}
                </a>
                {source.checked_at && `, cập nhật ${new Date(source.checked_at).toLocaleDateString("vi-VN")}`}
              </li>
            ))}
          </ul>
        </>
      )}
      {result.disclaimer && <p className="mt-3 text-sp-mute">{result.disclaimer}</p>}
    </section>
  );
}

function Feedback({ result }: { result: CheckResult }) {
  const [step, setStep] = useState<"ask" | "write" | "sent">("ask");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (!result.id) return null; // chưa lên máy chủ thì chưa có gì để báo sai
  if (step === "sent")
    return (
      <p role="status" className="flex items-center gap-2 font-semibold">
        <Icon name="check" /> Đã ghi nhận. Cảm ơn bạn, người phụ trách sẽ xem lại.
      </p>
    );
  if (step === "ask")
    return (
      <Button variant="quiet" size="lg" icon="flag" className="-ml-3 w-fit px-3" onClick={() => setStep("write")}>
        Kết quả này sai
      </Button>
    );
  return (
    <form
      className="grid gap-3"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setProblem(null);
        try {
          const { maskText } = await import("@/lib/sp/device/mask");
          await sp.post(`/checks/${result.id}/feedback`, { correct: false, ...(note.trim() ? { note: maskText(note.trim()) } : {}) });
          setStep("sent");
        } catch (error) {
          setProblem(errorText(error));
        } finally {
          setBusy(false);
        }
      }}
    >
      <TextArea label="Sai ở chỗ nào? (không bắt buộc)" rows={3} maxLength={400} value={note} onChange={(event) => setNote(event.target.value)} error={problem} placeholder="Ví dụ: đây là tin thật của ngân hàng tôi đang dùng" />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" busy={busy} busyText="Đang gửi">
          Gửi báo sai
        </Button>
        <Button variant="quiet" onClick={() => setStep("ask")}>
          Thôi
        </Button>
      </div>
    </form>
  );
}
