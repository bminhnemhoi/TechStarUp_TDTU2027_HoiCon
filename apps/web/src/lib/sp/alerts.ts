import { SpApiError, sp, type Me } from "./api";
import { maskText } from "./device/mask";
import { readStore } from "./device/store";

/** Mức can thiệp (spec 062): 0 tôi tự quyết · 1 tự báo khi có dấu hiệu lừa · 2 báo cả khi vừa bấm nút dừng. */
export type AlertLevel = 0 | 1 | 2;
export type AlertKind = "check" | "pause" | "help";
/** `pushed`: số máy của người thân đã nhận thông báo. 0 là đã lưu lời nhắn nhưng chưa máy nào kêu. */
export type Sent = { id: string; url: string; pushed: number };
export type AutoBody = { kind: AlertKind; checkId?: string | null; message?: string };
/** null: mức đã chọn không cho tự báo. "not-sent": chắc chắn chưa tới nơi, gửi lại được. "unsure": có thể đã tới, đừng gửi lần hai. */
export type AutoResult = Sent | "not-sent" | "unsure" | null;

export const levelOf = (consents: Me["consents"]): AlertLevel => (consents.alert_open ? 2 : consents.alert_risk ? 1 : 0);

/** Đọc bản sao trên máy, không gọi mạng: /dung phải chạy cả khi mất mạng. Máy chủ vẫn kiểm lại sổ đồng ý. */
export function allows(trigger: "risk" | "open"): boolean {
  if (!readStore("signed-in")) return false;
  return (readStore("alert-level") ?? 0) >= (trigger === "open" ? 2 : 1);
}

export async function sendAlert(body: { kind: AlertKind; checkId?: string | null; message?: string; isDrill?: boolean; auto?: "risk" | "open" }): Promise<Sent> {
  const made = await sp.post<{ id: string; share_url: string; delivered: { push: number } }>("/alerts", {
    kind: body.kind,
    ...(body.checkId ? { check_id: body.checkId } : {}),
    ...(body.message ? { message: maskText(body.message) } : {}),
    ...(body.isDrill ? { is_drill: true } : {}),
    ...(body.auto ? { auto: body.auto } : {}),
  });
  return { id: made.id, url: new URL(made.share_url, location.origin).href, pushed: made.delivered.push };
}

/** Máy tự báo theo mức đã chọn. Không bao giờ ném lỗi, nhưng luôn nói ra là đã tới hay chưa: im lặng thì bác tưởng người nhà đã biết. */
export async function autoAlert(trigger: "risk" | "open", body: AutoBody): Promise<AutoResult> {
  if (!allows(trigger)) return null;
  const offline = !navigator.onLine;
  try {
    return await sendAlert({ ...body, auto: trigger });
  } catch (error) {
    const status = error instanceof SpApiError ? error.status : 0;
    return (offline && status === 0) || (status >= 400 && status < 500) ? "not-sent" : "unsure";
  }
}
