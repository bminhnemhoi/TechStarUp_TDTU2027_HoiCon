"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { SpApiError, errorText, sp } from "@/lib/sp/api";
import type { SharedAlert } from "@/lib/sp/app-types";
import { maskText } from "@/lib/sp/device/mask";
import { Icon } from "../icons";
import { Button, ErrorState, Field, Skeleton, TextArea, VerdictBadge } from "../ui";
import { DECISION, replier } from "./ask-family";
import { DrillFrame } from "./drill-frame";

const ASK: Record<SharedAlert["kind"], string> = {
  check: "nhờ bạn xem giúp một tin",
  pause: "đang bị giục chuyển tiền và nhờ bạn gọi lại ngay",
  help: "đang cần bạn giúp",
};
const clock = (iso: string) => new Date(iso).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "numeric" });

export function SharedAlertScreen({ token }: { token: string }) {
  const path = `/shared/${encodeURIComponent(token)}`;
  const [alert, setAlert] = useState<SharedAlert | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"scam" | "call_me" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [sent, setSent] = useState<"scam" | "call_me" | null>(null);

  const load = useCallback(() => {
    setFailure(null);
    sp.get<SharedAlert>(path).then(setAlert, setFailure);
  }, [path]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- tải dữ liệu từ máy chủ
  useEffect(load, [load]);

  async function reply(decision: "scam" | "call_me") {
    setBusy(decision);
    setProblem(null);
    try {
      await sp.post(`${path}/reply`, { decision, responder_label: name.trim() || "Người thân", ...(note.trim() ? { note: maskText(note.trim()) } : {}) });
      setSent(decision);
      window.scrollTo({ top: 0 });
    } catch (error) {
      setProblem(errorText(error));
    } finally {
      setBusy(null);
    }
  }

  const missing = failure instanceof SpApiError && [404, 410, 422].includes(failure.status);
  if (missing || alert?.status === "expired")
    return (
      <Ended title={missing ? "Link này không còn dùng được" : "Link đã hết hạn"}>
        Link chỉ dùng được trong 24 giờ. Nếu người gửi vẫn đang chờ, bạn hãy gọi điện cho họ ngay.
      </Ended>
    );
  if (failure) return <ErrorState error={failure} onRetry={load} />;
  if (!alert) return <Skeleton lines={7} />;

  if (sent)
    return (
      <Frame drill={alert.is_drill} status>
        <Icon name="check" size={52} />
        <h1 className="font-serif text-sp-h1">Đã báo cho {alert.from_name}</h1>
        <p>
          {sent === "scam" ? "Họ đang thấy câu trả lời của bạn: đây là lừa đảo, đừng chuyển tiền." : "Họ đang thấy lời nhắn gọi cho bạn ngay."}
          {sent === "call_me" && !alert.is_drill && " Giữ điện thoại bên mình."}
        </p>
        {alert.is_drill ? (
          <p>Phần của bạn trong bài diễn tập đã xong. Bạn không cần gọi cho ai.</p>
        ) : (
          <>
            <p>
              {alert.kind === "pause" ? "Họ đang bị giục chuyển tiền: bạn gọi cho họ ngay bây giờ, đừng chờ." : "Nếu có thể, bạn gọi thêm cho họ một cuộc."} Nếu họ đã lỡ
              chuyển tiền, cùng họ làm các việc trong Giờ vàng.
            </p>
            <a className="sp-btn" data-variant="primary" data-size="xl" href="/app/gio-vang">
              <Icon name="clock" size={26} />
              Mở Giờ vàng
            </a>
          </>
        )}
        <Button variant="quiet" className="w-fit" onClick={() => setSent(null)}>
          Đổi câu trả lời
        </Button>
      </Frame>
    );

  return (
    <Frame drill={alert.is_drill}>
      <div>
        <h1 className="font-serif text-sp-h2">{alert.is_drill ? "Đây là bài diễn tập" : `${alert.from_name} ${ASK[alert.kind]}`}</h1>
        {alert.is_drill ? (
          <p className="mt-1">{alert.from_name} đang tập cách dừng lại khi bị giục chuyển tiền. Bạn đóng vai người thân và trả lời như khi có chuyện thật.</p>
        ) : (
          <p className="mt-1 text-sp-mute">Gửi lúc {clock(alert.created_at)}. Họ đang chờ bạn trả lời.</p>
        )}
      </div>

      <section aria-label="Nội dung được nhờ xem" className="grid gap-4">
        {/* Lời nhờ gọi lại không có tin nào được kiểm: nhãn "Chưa đủ để kết luận" màu xám sẽ làm nhẹ chuyện đang bị giục. */}
        {alert.kind !== "pause" && (
          <div>
            <VerdictBadge level={alert.level} label={alert.label} size="lg" />
          </div>
        )}
        <p className="sp-quote">{alert.summary}</p>
        <p className="text-sp-base text-sp-mute">{alert.disclaimer} Số điện thoại và số tài khoản đã được che.</p>
      </section>

      {alert.replies.length > 0 && (
        <ul className="grid gap-2" aria-label="Đã có người trả lời">
          {alert.replies.map((reply) => (
            <li key={reply.id} className="rounded-sp bg-sp-sand px-4 py-3">
              <span className="font-semibold">{replier(reply)}</span>: {DECISION[reply.decision].title}
            </li>
          ))}
        </ul>
      )}

      <div className="grid gap-4">
        <Field label="Tên bạn, để họ biết ai trả lời" value={name} maxLength={40} autoComplete="name" onChange={(event) => setName(event.target.value)} />
        <details className="rounded-sp bg-sp-sand px-4 py-3">
          <summary className="flex min-h-16 items-center gap-2 font-semibold">
            <Icon name="chevron-down" className="sp-caret flex-none" />
            Nhắn thêm một câu
          </summary>
          <div className="mt-3">
            <TextArea label="Lời nhắn" rows={2} maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} />
          </div>
        </details>
        <button type="button" className="sp-btn" data-variant="danger" data-size="xl" disabled={busy !== null} aria-busy={busy === "scam"} onClick={() => reply("scam")}>
          <Icon name="stop" size={28} />
          {busy === "scam" ? "Đang gửi" : DECISION.scam.title}
        </button>
        <button type="button" className="sp-btn" data-variant="primary" data-size="xl" disabled={busy !== null} aria-busy={busy === "call_me"} onClick={() => reply("call_me")}>
          <Icon name="phone" size={28} />
          {busy === "call_me" ? "Đang gửi" : DECISION.call_me.title}
        </button>
        {problem && (
          <p role="alert" className="flex gap-2 rounded-sp bg-sp-danger-tint px-4 py-3 font-semibold text-sp-danger-text">
            <Icon name="alert" className="mt-1 flex-none" />
            {problem}
          </p>
        )}
        <p className="text-sp-base text-sp-mute">
          Không chắc thì chọn “{DECISION.call_me.title}” và nói chuyện trực tiếp. SafePause không bao giờ hỏi mật khẩu hay mã OTP của bạn.
        </p>
      </div>
    </Frame>
  );
}

function Frame({ drill, status, children }: { drill: boolean; status?: boolean; children: ReactNode }) {
  const body = (
    <div className={drill ? "grid gap-6 p-4" : "grid gap-6"} role={status ? "status" : undefined}>
      {children}
    </div>
  );
  return drill ? <DrillFrame title="Không có chuyện thật">{body}</DrillFrame> : body;
}

export function Ended({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid gap-5">
      <Icon name="clock" size={52} />
      <h1 className="font-serif text-sp-h2">{title}</h1>
      <p>{children}</p>
      <a className="sp-btn w-fit" data-variant="line" data-size="lg" href="/app">
        Kiểm một tin khác
      </a>
    </div>
  );
}
