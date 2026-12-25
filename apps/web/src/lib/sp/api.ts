// Client `/v2` của SafePause (spec 060, mục 6). Gọi cùng nguồn, Next chuyển tiếp sang FastAPI. Phiên là cookie HttpOnly
// `sp_session` (và `sp_device` cho khách) do máy chủ đặt: mã web không đọc, không lưu token.

export type Level = "low" | "medium" | "high" | "critical" | "unknown";
export type Role = "user" | "admin";
export type Plan = "free" | "family";

export type Member = { id: string; display_name: string; relation: string | null; can_receive: boolean; /** Máy Android ghép bằng mã 6 số: chỉ gửi lời báo, không nhận. */ is_phone?: boolean };
export type Me = {
  id: string;
  email: string;
  display_name: string;
  role: Role;
  plan: Plan;
  large_text: boolean;
  save_history: boolean;
  consents: {
    ai_processing: boolean;
    history: boolean;
    push: boolean;
    alert_risk: boolean;
    alert_open: boolean;
    alert_call: boolean;
    listen_calls: boolean;
    listen_all: boolean;
  };
  circle: { id: string; name: string; members: Member[] } | null;
  unread_alerts: number;
};

// ---- Hỏi nhanh ----
export type CheckKind = "text" | "link" | "image_text" | "qr" | "phone" | "account";
export type CheckChannel = "web" | "share" | "shortcut";
export type PhoneRef = { h1: string; last3: string };
export type AccountRef = { h1: string; last3: string; bank?: string };
export type CheckRequest = {
  kind: CheckKind;
  /** Chữ ĐÃ CHE trên máy, ≤ 4000 ký tự. Luôn tạo bằng `prepare` (lib/sp/device/mask.ts). */
  text: string;
  links?: string[];
  phones?: PhoneRef[];
  accounts?: AccountRef[];
  channel?: CheckChannel;
  /** false = “chỉ dùng luật”: máy chủ không gửi gì cho trợ lý AI. */
  ai?: boolean;
};
export type Signal = { code: string; text: string; quote: string | null; by: "rule" | "data" | "ai" };
export type AdviceAction = "none" | "call_official" | "ask_circle" | "golden_hour" | "open_official";
export type Advice = { text: string; action: AdviceAction; href: string | null };
export type Source = { name: string; url: string; checked_at: string | null };
export type CheckResult = {
  id: string | null;
  stage: "rules" | "final";
  level: Level;
  label: string;
  headline: string;
  category: string | null;
  signals: Signal[];
  advice: Advice[];
  sources: Source[];
  /** `used=false, reason="quota"`: hết lượt AI, kết quả vẫn đủ phần luật và dữ liệu. */
  ai: { used: boolean; reason: string | null };
  disclaimer: string;
};

// ---- Giữ chỗ ----
export type OrderStatus = "reserved" | "awaiting_payment" | "paid" | "cancelled";
/** `payment` luôn null: chưa có pháp nhân nên chưa thu tiền. */
export type Order = { ref: string; plan: "family"; period: "month" | "year"; price_vnd: number; status: OrderStatus; payment: null; note: string; created_at: string };

// ---- Lỗi ----
export class SpApiError extends Error {
  constructor(
    /** 0 = không tới được máy chủ. */
    readonly status: number,
    /** Câu tiếng Việt hiện thẳng cho người dùng. */
    message: string,
    readonly code: string,
    /** Tên các ô sai (422). Câu cụ thể do biểu mẫu viết. */
    readonly fields: string[] = [],
  ) {
    super(message);
    this.name = "SpApiError";
  }
}

const OFFLINE = "Không kết nối được. Bạn kiểm tra mạng rồi thử lại.";
const BUSY: [string, string] = ["Máy chủ đang bận. Bạn thử lại sau ít phút.", "server_error"];
const FALLBACK: Record<number, [string, string]> = {
  401: ["Bạn cần đăng nhập để làm việc này.", "unauthorized"],
  403: ["Bạn không có quyền làm việc này.", "forbidden"],
  404: ["Không tìm thấy nội dung này.", "not_found"],
  413: ["Nội dung dài quá. Bạn cắt bớt rồi thử lại.", "too_large"],
  422: ["Có ô chưa đúng. Bạn xem lại rồi gửi.", "invalid"],
  429: ["Bạn vừa thử nhiều lần. Đợi ít phút rồi thử lại.", "rate_limited"],
};

async function toError(res: Response): Promise<SpApiError> {
  const body = (await res.json().catch(() => null)) as { detail?: unknown; code?: unknown; fields?: unknown } | null;
  const [message, code] = FALLBACK[res.status] ?? BUSY;
  const fields = Array.isArray(body?.fields) ? body.fields.filter((name): name is string => typeof name === "string") : [];
  return new SpApiError(res.status, typeof body?.detail === "string" ? body.detail : message, typeof body?.code === "string" ? body.code : code, fields);
}

const isAbort = (error: unknown) => error instanceof DOMException && error.name === "AbortError";

async function send(path: string, init: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`/v2${path}`, { cache: "no-store", credentials: "same-origin", ...init });
  } catch (error) {
    if (isAbort(error)) throw error;
    throw new SpApiError(0, OFFLINE, "offline");
  }
  if (!res.ok) throw await toError(res);
  return res;
}

async function call<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const res = await send(path, {
    method,
    signal,
    ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }),
  });
  if (res.status === 204) return undefined as T;
  return (await res.json().catch(() => {
    throw new SpApiError(res.status, BUSY[0], "bad_response");
  })) as T;
}

/** Đường dẫn không gồm `/v2`: `sp.get<Me>("/me")`, `sp.post("/alerts", {kind: "check"})`. */
export const sp = {
  get: <T>(path: string, signal?: AbortSignal) => call<T>("GET", path, undefined, signal),
  post: <T>(path: string, body?: unknown, signal?: AbortSignal) => call<T>("POST", path, body, signal),
  put: <T>(path: string, body: unknown) => call<T>("PUT", path, body),
  patch: <T>(path: string, body: unknown) => call<T>("PATCH", path, body),
  del: <T = void>(path: string, body?: unknown) => call<T>("DELETE", path, body),
};

/** Tách khung SSE: các sự kiện trọn vẹn và phần đuôi còn dở. */
export function parseSse(buffer: string): { events: { event: string; data: string }[]; rest: string } {
  const blocks = buffer.replace(/\r\n/g, "\n").split("\n\n");
  const rest = blocks.pop() ?? "";
  const events = blocks.flatMap((block) => {
    let event = "message";
    const data: string[] = [];
    for (const line of block.split("\n")) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) data.push(line.slice(5).replace(/^ /, ""));
    }
    return data.length ? [{ event, data: data.join("\n") }] : [];
  });
  return { events, rest };
}

/** Kiểm một nội dung. `onRules` nhận kết quả luật (≤ 1 s); hàm trả về kết quả cuối. */
export async function check(body: CheckRequest, onRules?: (result: CheckResult) => void, signal?: AbortSignal): Promise<CheckResult> {
  const res = await send("/checks", {
    method: "POST",
    signal,
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json", Accept: "text/event-stream, application/json;q=0.9" },
  });
  if (!res.headers.get("Content-Type")?.includes("text/event-stream") || !res.body) return (await res.json()) as CheckResult;

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let last: CheckResult | null = null;
  for (let open = true; open; ) {
    let chunk = "\n\n"; // đứt mạng hoặc hết luồng: đóng khung còn dở rồi dùng những gì đã có
    try {
      const { value, done } = await reader.read();
      open = !done;
      if (value) chunk = decoder.decode(value, { stream: true });
    } catch (error) {
      if (isAbort(error)) throw error;
      open = false;
    }
    const parsed = parseSse(buffer + chunk);
    buffer = parsed.rest;
    for (const { event, data } of parsed.events) {
      if (event === "error") throw new SpApiError(502, (JSON.parse(data) as { detail?: string }).detail ?? BUSY[0], "stream_error");
      if (event !== "rules" && event !== "final") continue;
      last = JSON.parse(data) as CheckResult;
      if (event === "final") return last;
      onRules?.(last);
    }
  }
  if (last) return last; // đã có kết quả luật: vẫn đúng, vì AI chỉ nâng mức
  throw new SpApiError(0, OFFLINE, "offline");
}

export const isUnauthorized = (error: unknown): boolean => error instanceof SpApiError && error.status === 401;
export const errorText = (error: unknown): string =>
  error instanceof SpApiError ? error.message : "Có lỗi ngoài dự tính. Bạn tải lại trang rồi thử lại.";
