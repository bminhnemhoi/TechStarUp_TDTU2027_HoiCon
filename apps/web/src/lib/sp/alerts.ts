import { sp, type Me } from "./api";
import { maskText } from "./device/mask";
import { readStore } from "./device/store";

/** Mức can thiệp (spec 062): 0 tôi tự quyết · 1 tự báo khi có dấu hiệu lừa · 2 báo cả khi vừa bấm nút dừng. */
export type AlertLevel = 0 | 1 | 2;
export type AlertKind = "check" | "pause" | "help";
export type Sent = { id: string; url: string; pushed: number };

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

/** Máy tự báo theo mức đã chọn. Không bao giờ ném lỗi: mất mạng, chưa đồng ý hay quá lượt thì thôi, nút tự bấm vẫn còn. */
export async function autoAlert(trigger: "risk" | "open", body: { kind: AlertKind; checkId?: string | null; message?: string }): Promise<Sent | null> {
  if (!allows(trigger)) return null;
  try {
    return await sendAlert({ ...body, auto: trigger });
  } catch {
    return null;
  }
}
