// `/v2` giả theo đúng hợp đồng (backend/src/hoicon/safepause/schemas.py) để thử giao diện tất định. Bản chạy với API
// thật nằm ở sp-live.spec.ts. Chỉ dùng trong test.
import { mkdirSync } from "node:fs";
import path from "node:path";
import type { Page, Request } from "@playwright/test";
import type { CheckResult } from "../src/lib/sp/api";

export const SHOTS = process.env.SP_SHOTS ?? "D:/tmp/sp-shots";
mkdirSync(SHOTS, { recursive: true });
export const shot = (page: Page, project: string, name: string, fullPage = true) =>
  page.screenshot({ path: path.join(SHOTS, `${name}-${project}.png`), fullPage, animations: "disabled", caret: "initial", style: "nextjs-portal{display:none}" });

/** Ghi lại mọi request kèm thân, để soi xem chữ thô có lọt ra không. */
export function watch(page: Page) {
  const seen: { url: string; method: string; body: string; headers: string }[] = [];
  page.context().on("request", (request: Request) => {
    seen.push({ url: request.url(), method: request.method(), body: request.postDataBuffer()?.toString("utf8") ?? "", headers: JSON.stringify(request.headers()) });
  });
  return seen;
}

const DISCLAIMER = "Đây là trợ lý AI SafePause, có thể sai. Khi chưa chắc, hãy gọi số chính thức.";
export const RESULT: CheckResult = {
  id: "11111111-1111-4111-8111-111111111111",
  stage: "final",
  level: "critical",
  label: "Rất giống lừa đảo",
  headline: "Tin này giả danh công an để ép bạn chuyển tiền.",
  category: "gia_danh_co_quan",
  signals: [
    { code: "impersonates_authority", text: "Tự xưng là công an", quote: "Công an", by: "rule" },
    { code: "asks_transfer", text: "Đòi chuyển tiền vào tài khoản tạm giữ", quote: "chuyển tiền", by: "ai" },
  ],
  advice: [
    { text: "Đừng chuyển tiền, đừng bấm link trong tin.", action: "none", href: null },
    { text: "Cúp máy rồi gọi công an phường nơi bạn ở để hỏi.", action: "call_official", href: "tel:113" },
  ],
  sources: [{ name: "Phishing.Database", url: "https://github.com/Phishing-Database/Phishing.Database", checked_at: "2026-12-20T00:00:00Z" }],
  ai: { used: true, reason: null },
  disclaimer: DISCLAIMER,
};
export const UNKNOWN: CheckResult = {
  ...RESULT,
  level: "unknown",
  label: "Chưa đủ để kết luận",
  headline: "Khoan chuyển tiền. Gọi lại số chính thức để hỏi.",
  category: null,
  signals: [],
  advice: [{ text: "Hỏi lại người gửi bằng số bạn đã lưu từ trước.", action: "none", href: null }],
  sources: [],
};

export type Mock = { result: CheckResult; rulesFirst?: boolean; delay?: number; replies: unknown[]; alertStatus?: string; /** Lời nhờ diễn tập. */ drill?: boolean; me?: unknown; down?: boolean; extra?: Record<string, unknown> };

export async function mockApi(page: Page, mock: Mock) {
  await page.context().route("**/v2/**", async (route) => {
    const url = new URL(route.request().url());
    const key = `${route.request().method()} ${url.pathname.replace("/v2", "")}`;
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (mock.down) return route.abort();
    if (key in (mock.extra ?? {})) return json(mock.extra![key]);
    const shared = {
      from_name: "Mẹ Lan", kind: "check", summary: RESULT.headline, level: mock.result.level, label: mock.result.label, category: null,
      status: mock.alertStatus ?? (mock.replies.length ? "answered" : "open"), created_at: new Date().toISOString(), expires_at: new Date(Date.now() + 864e5).toISOString(),
      replies: mock.replies, disclaimer: DISCLAIMER, is_drill: mock.drill ?? false,
      ...(mock.drill ? { kind: "pause", level: "unknown", label: "Chưa đủ để kết luận", summary: "[DIỄN TẬP] Không có chuyện thật.\n\nCó người đang giục mình chuyển tiền. Gọi lại cho mình ngay nhé." } : {}),
    };
    const alert = { ...shared, id: "a1", check_id: mock.result.id, direction: "sent" };
    if (key === "GET /me") return mock.me ? json(mock.me) : json({ detail: "Bạn cần đăng nhập.", code: "unauthorized" }, 401);
    if (key === "POST /checks") {
      if (mock.delay) await new Promise((done) => setTimeout(done, mock.delay));
      const rules = { ...mock.result, stage: "rules", ai: { used: false, reason: "pending" } };
      return route.fulfill({ contentType: "text/event-stream", body: `event: rules\ndata: ${JSON.stringify(rules)}\n\nevent: final\ndata: ${JSON.stringify(mock.result)}\n\n` });
    }
    if (key === "POST /alerts") return json({ id: "a1", share_url: "/x/ma-thu-nghiem", delivered: { push: mock.me ? 2 : 0 }, expires_at: shared.expires_at }, 201);
    if (key === "GET /alerts/a1") return json(alert);
    if (key === "GET /alerts") return json({ items: [alert] });
    if (key === "GET /shared/ma-thu-nghiem") return json(shared);
    if (key === "POST /shared/ma-thu-nghiem/reply") {
      mock.replies.push({ id: `r${mock.replies.length}`, from_member: false, note: null, created_at: new Date().toISOString(), ...(route.request().postDataJSON() as object) });
      return json({ ok: true }, 201);
    }
    if (key.startsWith("POST /checks/")) return json({ ok: true });
    return json({ detail: "Không tìm thấy nội dung này.", code: "not_found" }, 404);
  });
}
