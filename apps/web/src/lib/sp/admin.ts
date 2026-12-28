// Kiểu dữ liệu `/v2/admin` (backend/src/hoicon/safepause/routers/admin.py) và chữ tiếng Việt của các mã.
import type { Level, OrderStatus, Plan, Role, Signal } from "./api";

export type Paged<T> = { items: T[]; total: number; page: number; page_size: number };

export type Overview = {
  users: number;
  users_week: number;
  checks_day: number;
  checks_week: number;
  checks_week_by_level: Partial<Record<Level, number>>;
  checks_week_with_ai: number;
  latency_ms: { p50: number; p95: number };
  alerts_week: number;
  alerts_week_answered: number;
  golden_week: number;
  reports_pending: number;
  orders_reserved: number;
  leads_new: number;
  llm: { day: string | null; cost_usd: number; calls: number };
};
export type AdminUser = { id: string; email: string; display_name: string; role: Role; plan: Plan; status: "active" | "blocked"; created_at: string; last_login_at: string | null };
export type ReportStatus = "pending" | "approved" | "rejected";
export type AdminReport = {
  id: string;
  kind: "domain" | "phone" | "account" | "wrong_verdict";
  domain: string | null;
  value_hint: string | null;
  category: string | null;
  status: ReportStatus;
  note: string | null;
  created_at: string;
  reviewed_at: string | null;
  check: { id: string; level: Level; headline: string; signals: Signal[]; excerpt: string | null } | null;
};
export type AdminOrder = { id: string; ref_code: string; plan: Plan; period: "month" | "year"; price_vnd: number; status: OrderStatus; created_at: string; email: string | null; display_name: string | null };
export type LeadStatus = "new" | "contacted" | "closed";
export type AdminLead = { id: string; org: string; contact_name: string; email: string; segment: string; status: LeadStatus; message: string; created_at: string };
export type DataSources = {
  threat_sources: { source: string; name: string; url: string | null; active: number; inactive: number; updated_at: string | null }[];
  official: { count: number; checked_at: string | null };
};
export type AuditRow = { id: string; actor_id: string | null; action: string; target: string; detail: Record<string, unknown>; created_at: string };

const WORDS: Record<string, string> = {
  // trạng thái
  reserved: "đang giữ chỗ",
  awaiting_payment: "chờ trả tiền",
  paid: "đã trả tiền",
  cancelled: "đã hủy",
  new: "mới",
  contacted: "đã liên hệ",
  closed: "đã xong",
  pending: "chờ duyệt",
  approved: "đã duyệt",
  rejected: "đã bỏ qua",
  active: "đang dùng",
  blocked: "đã khóa",
  // quyền, gói
  user: "người dùng",
  admin: "quản trị",
  free: "miễn phí",
  family: "Gia đình",
  // tên cột
  role: "quyền",
  plan: "gói",
  status: "trạng thái",
  // thao tác
  "user.update": "Sửa tài khoản",
  "report.review": "Duyệt phiếu",
  "order.update": "Đổi đơn giữ chỗ",
  "lead.update": "Đổi lời nhắn tổ chức",
  "admin.grant": "Cấp quyền quản trị",
  "account.delete": "Người dùng tự xóa tài khoản",
  // thủ đoạn
  gia_danh_co_quan: "giả danh cơ quan",
  viec_nhe: "việc nhẹ lương cao",
  dau_tu: "đầu tư",
  link_gia: "link giả",
  app_gia: "ứng dụng giả",
  nguoi_than_gia: "giả người thân",
  bien_lai_gia: "biên lai giả",
  trung_thuong: "trúng thưởng",
  bat_coc_online: "bắt cóc online",
  lay_lai_tien: "lấy lại tiền",
  khac: "khác",
};
/** Mã lạ thì hiện nguyên mã: người quản trị cần thấy, không được giấu. */
export const word = (code: string): string => WORDS[code] ?? code;

const NUMBER = new Intl.NumberFormat("vi-VN");
const DATE = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
export const num = (value: number): string => NUMBER.format(value);
export const when = (iso: string): string => DATE.format(new Date(iso));

/** `{from, to}` của sổ thao tác thành một câu ngắn. */
export function auditChange(detail: Record<string, unknown>): string {
  const { from, to } = detail;
  if (typeof from === "string" && typeof to === "string") return `${word(from)} → ${word(to)}`;
  if (from && to && typeof from === "object" && typeof to === "object")
    return Object.entries(to as Record<string, unknown>)
      .map(([key, value]) => `${word(key)}: ${word(String((from as Record<string, unknown>)[key]))} → ${word(String(value))}`)
      .join("; ");
  if (detail.by === "cli") return "bằng lệnh trên máy chủ";
  return Object.keys(detail).length ? JSON.stringify(detail) : "";
}
