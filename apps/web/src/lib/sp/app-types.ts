// Kiểu dữ liệu của các màn trong `/app`, `/x`, `/moi` (spec 060 mục 6). Phần dùng chung toàn web nằm ở api.ts.
import type { Level } from "./api";

export type AlertReply = {
  id: string;
  decision: "scam" | "call_me" | "ok";
  responder_label: string;
  note: string | null;
  /** false = người cầm link công khai, không chắc là người nhà. */
  from_member: boolean;
  created_at: string;
};

/** Thứ người thân thấy khi mở link `/x/<token>`. */
export type SharedAlert = {
  from_name: string;
  kind: "check" | "pause" | "help";
  summary: string;
  level: Level;
  label: string;
  category: string | null;
  status: "open" | "answered" | "expired";
  created_at: string;
  expires_at: string;
  replies: AlertReply[];
  disclaimer: string;
  /** Bài diễn tập (spec 061 mục 6): luôn hiện khung tím. */
  is_drill: boolean;
};

export type Alert = SharedAlert & { id: string; check_id: string | null; direction: "sent" | "received" };

export type DrillCard = { id: string; title: string; summary: string; channel: "call" | "chat"; category: string; max_turns: number };
export type DrillPoint = { text: string; quote: string };
/** Một bài diễn tập. `feedback` chỉ có sau khi kết thúc. */
export type DrillRun = {
  id: string;
  scenario: string;
  title: string;
  channel: "call" | "chat";
  messages: { role: "scammer" | "you"; text: string; at: string }[];
  turns_left: number;
  can_continue: boolean;
  ai: { used: boolean; reason: string | null };
  score: number | null;
  feedback: { headline: string; good: DrillPoint[]; watch: DrillPoint[]; flags: string[]; remember: string } | null;
  notice: string;
};
