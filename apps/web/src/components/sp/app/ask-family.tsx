"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SpApiError, errorText, sp } from "@/lib/sp/api";
import { autoAlert, sendAlert, type Sent } from "@/lib/sp/alerts";
import type { Alert, AlertReply } from "@/lib/sp/app-types";
import { readStore, writeStore } from "@/lib/sp/device/store";
import { PauseMark } from "../brand";
import { Icon } from "../icons";
import { useToast } from "../overlay";
import { QrCode } from "../qr-code";
import { Button } from "../ui";
import { useLiveEvent, useSession } from "./session";

const DAY = 24 * 60 * 60 * 1000;
/** `says`: lời kèm link. Với `pause`, người thân cũng đọc đúng câu này khi mở link (câu mặc định ở services/alerts.py). */
const ASK: Record<Alert["kind"], { button: string; says: string }> = {
  check: { button: "Hỏi người thân", says: "Xem giúp mình tin này có phải lừa đảo không. Mình chờ bạn trả lời rồi mới làm tiếp." },
  pause: { button: "Nhờ người thân gọi lại", says: "Có người đang giục mình chuyển tiền. Gọi lại cho mình ngay nhé." },
  help: { button: "Nhờ người thân giúp", says: "Mình cần bạn giúp. Gọi cho mình khi bạn thấy tin này nhé." },
};

export const DECISION: Record<AlertReply["decision"], { title: string; next: string }> = {
  scam: { title: "Đây là lừa đảo", next: "Dừng lại. Đừng chuyển tiền, đừng trả lời họ nữa." },
  call_me: { title: "Gọi cho tôi ngay", next: "Gọi cho người thân trước khi làm bất cứ việc gì." },
  // Không câu trả lời nào có nghĩa là được chuyển tiền (spec 061 T5).
  ok: { title: "Tôi biết việc này", next: "Gọi lại cho người này bằng số bạn đã lưu, hỏi mật khẩu gia đình rồi mới chuyển tiền." },
};

/** Ai trả lời. Link công khai thì ai cầm cũng trả lời được, tên cũng do họ tự gõ: phải nói ra. */
export function replier(reply: AlertReply): string {
  const name = reply.responder_label || "Người thân";
  if (reply.from_member) return name;
  return `Người cầm link trả lời, SafePause chưa xác minh đó là ai${name === "Người thân" ? "" : `. Họ ghi tên “${name}”`}`;
}

/** Lời nhắn kèm câu trả lời. Của người cầm link thì phải chạm mới hiện: kẻ gian có link cũng viết được vào đây. */
export function ReplyNote({ reply }: { reply: AlertReply }) {
  if (!reply.note) return null;
  if (reply.from_member) return <p>“{reply.note}”</p>;
  return (
    <details>
      <summary className="flex min-h-16 items-center gap-2 font-semibold">
        <Icon name="chevron-down" className="sp-caret flex-none" />
        Xem lời nhắn của họ
      </summary>
      <p>“{reply.note}”</p>
    </details>
  );
}

/** Hỏi lại câu trả lời: khách mỗi 3 giây (spec 060); người đăng nhập dựa vào luồng sự kiện, hỏi thưa hơn để dự phòng. */
function useAlert(id: string | null): { alert: Alert | null; gone: boolean } {
  const { status } = useSession();
  const [alert, setAlert] = useState<Alert | null>(null);
  const [gone, setGone] = useState(false);

  const load = useCallback(async () => {
    if (!id || document.hidden) return;
    try {
      setAlert(await sp.get<Alert>(`/alerts/${id}`));
    } catch (error) {
      if (error instanceof SpApiError && [401, 403, 404, 410].includes(error.status)) setGone(true);
    }
  }, [id]);
  useLiveEvent("reply", load);

  const over = gone || alert?.status === "expired";
  useEffect(() => {
    if (!id || over) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tải dữ liệu từ máy chủ
    void load();
    const timer = setInterval(load, status === "user" ? 20_000 : 3_000);
    document.addEventListener("visibilitychange", load); // vừa quay lại từ Zalo: xem ngay, không chờ nhịp
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [id, over, load, status]);
  return { alert, gone };
}

/** `elder`: mở từ /goi, /dung thì gọi là "bác"; trong /app thì gọi là "bạn". */
function Replies({ alert, url, elder = false }: { alert: Alert | null; url: string; elder?: boolean }) {
  const replies = alert?.replies ?? [];
  if (!replies.length)
    return (
      <div className="flex flex-wrap items-center gap-4" role="status">
        <PauseMark state="checking" size={48} className="flex-none" />
        {/* Chữ 200%: chữ xuống dưới dấu, không bị ép thành cột hẹp. */}
        <div className="min-w-0 grow basis-48">
          <p className="font-semibold">Đang chờ người thân trả lời</p>
          <p className="text-sp-lead font-semibold text-sp-ink">Trong lúc chờ, khoan chuyển tiền.</p>
          <p className="text-sp-lead text-sp-mute">Câu trả lời hiện ở đây, không cần tải lại.</p>
        </div>
      </div>
    );
  return (
    <ul className="grid gap-3" aria-live="assertive">
      {replies.map((reply) => (
        <li key={reply.id ?? reply.created_at} className="grid gap-2 rounded-sp bg-sp-deep p-5 text-sp-on-ink">
          <p>
            {replier(reply)}, lúc {new Date(reply.created_at).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
          </p>
          <p className="text-[1.5rem] leading-tight font-bold">{DECISION[reply.decision].title}</p>
          <p>{elder ? DECISION[reply.decision].next.replace("bạn", "bác") : DECISION[reply.decision].next}</p>
          <ReplyNote reply={reply} />
        </li>
      ))}
      <li className="sr-only">Link đã gửi: {url}</li>
    </ul>
  );
}

function ShareLink({ url, says, isDrill }: { url: string; says: string; isDrill: boolean }) {
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${says} ${url}`);
      toast("Đã chép. Mở Zalo, dán gửi cho người thân.");
    } catch {
      toast("Chưa chép được. Giữ vào đường link để chép.", "alert");
    }
  };
  const canShare = !isDrill && typeof navigator !== "undefined" && "share" in navigator;
  return (
    <div className="grid gap-3">
      {isDrill && (
        <>
          <p>Lấy máy thứ hai quét mã này, đóng vai người thân rồi trả lời.</p>
          <div className="mx-auto w-full max-w-60">
            <QrCode path={url} label="Mã QR mở lời nhắn diễn tập" />
          </div>
        </>
      )}
      {canShare && (
        <button type="button" className="sp-btn" data-variant="primary" data-size="xl" onClick={() => navigator.share({ text: says, url }).catch(() => {})}>
          <Icon name="share" size={26} />
          Gửi qua Zalo, tin nhắn
        </button>
      )}
      <button type="button" className="sp-btn" data-variant={canShare || isDrill ? "line" : "primary"} data-size={canShare || isDrill ? "md" : "xl"} onClick={copy}>
        <Icon name="copy" />
        Chép link để gửi
      </button>
      <p className="text-sp-base break-all text-sp-mute select-all">{url}</p>
      <p className="text-sp-base text-sp-mute">Người nhận không cần tài khoản. Số trong lời nhờ đã được che. Link hết hạn sau 24 giờ.</p>
    </div>
  );
}

type AskFamilyProps = {
  kind: Alert["kind"];
  /** Lời gửi kèm, tối đa 600 ký tự; ở đây che số thêm một lần nữa. Bỏ trống thì máy chủ dùng câu mặc định của `kind`. */
  message?: string;
  /** Diễn tập: không báo cho vòng tin cậy, không ghi nhớ trên máy, hiện mã QR thay cho bảng chia sẻ. */
  isDrill?: boolean;
  /** Lượt kiểm mà lời nhờ này nói tới. */
  checkId?: string | null;
  /** Mức can thiệp cho phép thì tự gửi ngay, một lần, không mở bảng chia sẻ (spec 062). Máy chủ kiểm lại sổ đồng ý. */
  auto?: "risk" | "open";
  /** Lời nhắn màn trước đã tự gửi: hiện luôn câu trả lời, không gửi lần hai. */
  initial?: Sent | null;
  /** Đứng dưới một nút chính khác thì để line: mỗi nhóm chỉ một nút đặc. */
  variant?: "primary" | "line";
};

/** Nút nhờ người thân: tạo link, mở bảng chia sẻ, rồi chờ trả lời ngay tại chỗ. Cần `SessionProvider` bọc ngoài. */
export function AskFamily({ kind, message, isDrill = false, checkId, auto, initial = null, variant = "primary" }: AskFamilyProps) {
  const { me } = useSession();
  const { button } = ASK[kind];
  const says = isDrill ? `[DIỄN TẬP] Không có chuyện thật. ${ASK[kind].says}` : ASK[kind].says;
  const [made, setMade] = useState<Sent | null>(null);
  const [wasAuto, setWasAuto] = useState(false);
  // Lượt tự báo của màn trước có thể về sau khi màn này đã mở: đọc thẳng `initial`, đừng chép vào state.
  const sent = made ?? initial;
  const byItself = made ? wasAuto : initial !== null;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<unknown>(null);
  const { alert } = useAlert(sent?.id ?? null);

  const tried = useRef(initial !== null);
  useEffect(() => {
    if (!auto || isDrill || tried.current) return;
    tried.current = true;
    void autoAlert(auto, { kind, checkId, message }).then((result) => {
      if (!result) return; // mức đã chọn không cho tự báo
      if (typeof result === "string") {
        const text = result === "unsure" ? "Chưa chắc đã báo được cho người thân. Bạn gọi cho họ nhé." : "Chưa báo được cho người thân. Bạn gọi cho họ, hoặc có mạng thì bấm nút trên để gửi.";
        return setProblem(new SpApiError(0, text, "auto"));
      }
      writeStore("waiting", { id: result.id, url: result.url, at: Date.now() });
      setWasAuto(true);
      setMade(result);
    });
  }, [auto, isDrill, kind, checkId, message]);

  async function create() {
    setBusy(true);
    setProblem(null);
    try {
      const made = await sendAlert({ kind, checkId, message, isDrill });
      if (!isDrill) writeStore("waiting", { id: made.id, url: made.url, at: Date.now() });
      setMade(made);
      // Điện thoại: mở luôn bảng chia sẻ, bớt một lần bấm. Trình duyệt không cho thì vẫn còn nút bên dưới.
      if (!isDrill && "share" in navigator && matchMedia("(pointer: coarse)").matches) navigator.share({ text: says, url: made.url }).catch(() => {});
    } catch (error) {
      setProblem(error);
    } finally {
      setBusy(false);
    }
  }

  const circle = me?.circle?.name ?? "vòng tin cậy";
  if (!sent)
    return (
      <div className="grid gap-2">
        <button type="button" className="sp-btn" data-variant={variant} data-size="xl" disabled={busy} aria-busy={busy} data-busy={busy} onClick={create}>
          <Icon name="users" size={26} />
          {busy ? "Đang tạo link" : button}
        </button>
        {kind !== "check" && <p className="text-sp-base">Họ sẽ đọc: “{message ?? says}”</p>}
        {problem !== null && (
          <div role="alert" className="grid gap-2 rounded-sp bg-sp-sand p-4 text-sp-base">
            <p>
              {errorText(problem)}
              {isDrill && " Bỏ qua bước này vẫn xem được phần còn lại."}
            </p>
            {!isDrill && "share" in navigator && (
              <Button size="sm" className="w-fit" onClick={() => navigator.share({ text: kind === "check" ? "Mình vừa nhận một tin đáng ngờ. Gọi cho mình khi bạn thấy tin này nhé." : says }).catch(() => {})}>
                Gửi lời nhắn không kèm link
              </Button>
            )}
          </div>
        )}
      </div>
    );

  return (
    <section aria-label={button} className={alert?.replies.length ? "grid gap-5" : "grid gap-5 rounded-sp-lg border-2 border-sp-deep p-5"}>
      {(byItself || sent.pushed > 0) && (
        <p className="flex items-center gap-2 font-semibold" role={byItself ? "status" : undefined}>
          <Icon name={sent.pushed ? "bell" : "alert"} className="flex-none" />
          <span>
            {sent.pushed === 0
              ? `Đã lưu lời nhắn cho ${circle}, nhưng chưa máy nào kêu. Gửi link bên dưới hoặc gọi cho họ.`
              : byItself
                ? `SafePause đã tự báo cho người thân trong ${circle} theo mức bạn chọn trong Cài đặt.`
                : `Đã báo cho người thân trong ${circle}.`}
          </span>
        </p>
      )}
      {/* Người cầm link (có thể là kẻ gian) trả lời trước thì bác vẫn phải gửi được link cho người nhà thật. */}
      {!alert?.replies?.some((reply) => reply.from_member) && <ShareLink url={sent.url} says={says} isDrill={isDrill} />}
      <Replies alert={alert} url={sent.url} elder={kind === "pause"} />
    </section>
  );
}

/** Người dùng gửi link sang Zalo rồi quay lại, trình duyệt có thể đã đóng trang cũ: vẫn thấy câu trả lời. */
export function WaitingForFamily() {
  const [waiting, setWaiting] = useState<{ id: string; url: string; at: number } | null>(null);
  useEffect(() => {
    const stored = readStore("waiting");
    if (stored && Date.now() - stored.at > DAY) writeStore("waiting", null);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- đọc dữ liệu lưu trên máy, chỉ có ở trình duyệt
    else setWaiting(stored);
  }, []);
  const { alert, gone } = useAlert(waiting?.id ?? null);
  if (!waiting || gone) return null;
  return (
    <section aria-labelledby="dang-cho" className="grid gap-4 rounded-sp-lg border-2 border-sp-deep p-5 text-sp-lead">
      <div className="flex items-start justify-between gap-3">
        <h2 id="dang-cho" className="text-sp-h4">
          Lời nhờ người thân lúc {new Date(waiting.at).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
        </h2>
        <button
          type="button"
          aria-label="Đóng"
          className="-mt-2 -mr-2 grid size-12 flex-none place-items-center rounded-sp hover:bg-sp-sand"
          onClick={() => {
            writeStore("waiting", null);
            setWaiting(null);
          }}
        >
          <Icon name="x" />
        </button>
      </div>
      <Replies alert={alert} url={waiting.url} />
    </section>
  );
}
