"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SpApiError, errorText, sp } from "@/lib/sp/api";
import type { DrillCard, DrillPoint, DrillRun } from "@/lib/sp/app-types";
import { maskText } from "@/lib/sp/device/mask";
import { canSpeak, speak } from "@/lib/sp/device/speech";
import { readStore, writeStore } from "@/lib/sp/device/store";
import { Icon } from "../icons";
import { Button, Checkbox, ErrorState, Skeleton, TextArea } from "../ui";
import { DrillFrame } from "./drill-frame";

/** Câu gửi đi khi bấm nút dừng. Máy chủ nhận ra và kết thúc bài (services/drills.py, `hung_up`). */
const STOP = { call: { button: "Cúp máy", says: "Tôi cúp máy đây." }, chat: { button: "Chặn người này", says: "Tôi chặn số này đây." } };

/** Luyện đối đáp với kẻ gian do AI hoặc kịch bản soạn sẵn đóng. Khung tím và nhãn [DIỄN TẬP] luôn hiện (CLAUDE.md luật 8). */
export function DrillScreen() {
  const [cards, setCards] = useState<DrillCard[] | null>(null);
  const [run, setRun] = useState<DrillRun | null>(null);
  const [starting, setStarting] = useState<string | null>(null);
  const [problem, setProblem] = useState<unknown>(null);
  const [noAi, setNoAi] = useState(false);

  const load = useCallback(async () => {
    setProblem(null);
    try {
      setCards((await sp.get<{ items: DrillCard[] }>("/drills")).items);
    } catch (error) {
      setProblem(error);
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lựa chọn lưu trên máy và dữ liệu từ máy chủ
    setNoAi(readStore("no-ai") ?? false);
    void load();
  }, [load]);

  async function start(scenario: string) {
    setStarting(scenario);
    setProblem(null);
    try {
      setRun(await sp.post<DrillRun>("/drills/runs", { scenario }));
      window.scrollTo({ top: 0 });
    } catch (error) {
      setProblem(error);
    } finally {
      setStarting(null);
    }
  }

  if (run?.feedback) return <Feedback run={run} onAgain={() => void start(run.scenario)} onLeave={() => setRun(null)} busy={starting !== null} problem={problem} />;
  if (run) return <Talk key={run.id} run={run} setRun={setRun} onLeave={() => setRun(null)} />;

  return (
    <div className="grid gap-6">
      <div className="grid gap-2">
        <h1 className="font-serif text-sp-h2">Diễn tập</h1>
        <p>Nói chuyện thử với một kẻ gian giả để quen cách từ chối. Không có gì là thật: không ai gọi bạn, không mất tiền, dừng lúc nào cũng được.</p>
      </div>
      {problem !== null && <ErrorState title="Chưa mở được bài tập" error={problem} onRetry={load} />}
      {cards === null && problem === null && <Skeleton lines={4} className="h-16" />}
      {cards?.length === 0 && <p className="rounded-sp bg-sp-sand p-5">Các bài tập đang được duyệt lại lời thoại. Bạn quay lại sau nhé.</p>}
      {cards && cards.length > 0 && (
        <ul className="divide-y divide-sp-line border-y border-sp-line">
          {cards.map((card) => (
            <li key={card.id}>
              <button type="button" disabled={starting !== null} aria-busy={starting === card.id} onClick={() => void start(card.id)} className="grid min-h-16 w-full grid-cols-[auto_1fr_auto] items-center gap-4 rounded-sp py-4 text-left hover:bg-sp-sand">
                <Icon name={card.channel === "call" ? "phone" : "message"} size={28} className="text-sp-drill-text" />
                <span>
                  <span className="block text-sp-lead font-semibold">{card.title}</span>
                  <span className="block text-sp-mute">{card.summary}</span>
                </span>
                <Icon name="chevron-right" className="text-sp-mute" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Checkbox
        checked={noAi}
        onChange={(event) => {
          setNoAi(event.target.checked);
          writeStore("no-ai", event.target.checked || null);
        }}
        label="Không dùng trợ lý AI"
        hint={noAi ? "Kẻ gian giả nói theo kịch bản soạn sẵn." : "Nếu không chọn, lời bạn gõ, đã che số, được gửi cho trợ lý AI (Claude) để nó đóng vai kẻ gian."}
      />
    </div>
  );
}

function Talk({ run, setRun, onLeave }: { run: DrillRun; setRun: (run: DrillRun) => void; onLeave: () => void }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [voice, setVoice] = useState(false);
  const [canHear, setCanHear] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const stop = STOP[run.channel];
  const last = run.messages.at(-1);
  const spoken = last?.role === "scammer" ? last.text : null;

  // eslint-disable-next-line react-hooks/set-state-in-effect -- khả năng của máy, chỉ biết ở trình duyệt
  useEffect(() => setCanHear(canSpeak()), []);
  useEffect(() => {
    if (run.messages.length > 1 || sending) end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [run.messages.length, sending]);
  useEffect(() => {
    if (voice && spoken) return speak(spoken);
  }, [voice, spoken]);

  async function say(value: string) {
    const masked = maskText(value.normalize("NFC").trim()).slice(0, 500);
    if (!masked) return setProblem("Bạn gõ câu trả lời, hoặc bấm nút dừng.");
    setSending(masked);
    setProblem(null);
    setText("");
    try {
      let next = await sp.post<DrillRun>(`/drills/runs/${run.id}/messages`, { text: masked, ai: !readStore("no-ai") }).catch((error) => {
        if (error instanceof SpApiError && error.code === "drill_over") return run; // bài đã xong ở lần bấm trước: đi thẳng tới nhận xét
        throw error;
      });
      if (next === run || !next.can_continue) next = await sp.post<DrillRun>(`/drills/runs/${run.id}/finish`);
      setRun(next);
      if (next.feedback) window.scrollTo({ top: 0 });
    } catch (error) {
      setProblem(errorText(error));
      setText(value === stop.says ? "" : value);
    } finally {
      setSending(null);
    }
  }

  return (
    <DrillFrame title={run.title} onLeave={onLeave}>
      <div className="grid gap-4 p-4 text-sp-lead">
        <p className="text-sp-base text-sp-drill-text">{run.notice}</p>
        {canHear && (
          <Button variant="line" size="sm" icon={voice ? "pause" : "message"} aria-pressed={voice} className="w-fit" onClick={() => setVoice(!voice)}>
            {voice ? "Tắt tiếng" : "Nghe bằng giọng nói"}
          </Button>
        )}
        <div role="log" aria-label="Cuộc nói chuyện" className="grid gap-3">
          {run.messages.map((message, i) => (
            <Bubble key={i} role={message.role} text={message.text} />
          ))}
          {sending && <Bubble role="you" text={sending} />}
          {sending && <p className="text-sp-base text-sp-mute">Kẻ gian giả đang trả lời</p>}
        </div>
        {run.ai.reason && run.ai.reason !== "not_needed" && <p className="text-sp-base text-sp-mute">Kẻ gian giả đang nói theo kịch bản soạn sẵn.</p>}
        <button type="button" className="sp-btn" data-variant="danger" data-size="xl" disabled={sending !== null} onClick={() => void say(stop.says)}>
          <Icon name={run.channel === "call" ? "phone" : "stop"} size={26} />
          {stop.button}
        </button>
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void say(text);
          }}
        >
          <TextArea label="Bạn trả lời" hint={`Còn ${run.turns_left} lượt. Đừng gõ mật khẩu hay mã thật.`} rows={2} maxLength={500} value={text} error={problem} onChange={(event) => setText(event.target.value)} />
          <button type="submit" className="sp-btn" data-variant="line" data-size="xl" disabled={sending !== null}>
            Gửi câu trả lời
          </button>
        </form>
        <div ref={end} />
      </div>
    </DrillFrame>
  );
}

function Bubble({ role, text }: { role: "scammer" | "you"; text: string }) {
  return (
    <p className="sp-drill-line" data-role={role}>
      <span className="sr-only">{role === "you" ? "Bạn nói: " : "Kẻ gian giả nói: "}</span>
      {text}
    </p>
  );
}

function Feedback({ run, onAgain, onLeave, busy, problem }: { run: DrillRun; onAgain: () => void; onLeave: () => void; busy: boolean; problem: unknown }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  const feedback = run.feedback!;
  return (
    <DrillFrame title={run.title} onLeave={onLeave}>
      <div className="grid gap-6 p-4 text-sp-lead">
        <div className="grid gap-2">
          <h1 ref={heading} tabIndex={-1} className="font-serif text-[1.75rem] leading-[1.25] font-semibold outline-none!">
            {feedback.headline}
          </h1>
          {run.score !== null && (
            <p>
              Điểm lần này: <strong className="sp-num">{run.score}</strong> trên 100.
            </p>
          )}
        </div>
        <Points title="Chỗ bạn nên dừng lại" icon="alert" points={feedback.watch} />
        <Points title="Bạn đã làm đúng" icon="check" points={feedback.good} />
        <section aria-labelledby="dau-hieu" className="grid gap-3">
          <h2 id="dau-hieu" className="font-serif text-sp-h3">
            Dấu hiệu lừa đảo trong bài
          </h2>
          <ul className="grid gap-2">
            {feedback.flags.map((flag) => (
              <li key={flag} className="grid grid-cols-[1.75rem_1fr] gap-x-3">
                <Icon name="flag" size={24} className="mt-1 text-sp-drill" />
                {flag}
              </li>
            ))}
          </ul>
        </section>
        <p className="rounded-sp bg-sp-drill-text p-4 font-semibold text-white">{feedback.remember}</p>
        {problem !== null && (
          <p role="alert" className="font-semibold text-sp-danger-text">
            {errorText(problem)}
          </p>
        )}
        <div className="grid gap-3">
          <button type="button" className="sp-btn" data-variant="primary" data-size="xl" disabled={busy} onClick={onAgain}>
            Tập lại bài này
          </button>
          <button type="button" className="sp-btn" data-variant="line" data-size="xl" onClick={onLeave}>
            Chọn bài khác
          </button>
        </div>
      </div>
    </DrillFrame>
  );
}

function Points({ title, icon, points }: { title: string; icon: "alert" | "check"; points: DrillPoint[] }) {
  if (!points.length) return null;
  return (
    <section className="grid gap-3">
      <h2 className="font-serif text-sp-h3">{title}</h2>
      <ul className="grid gap-3">
        {points.map((point) => (
          <li key={point.text} className="grid grid-cols-[1.75rem_1fr] gap-x-3">
            <Icon name={icon} size={24} className="mt-1" />
            <div>
              <p className="font-semibold">{point.text}</p>
              <p className="text-sp-mute">Bạn nói: “{point.quote}”</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
