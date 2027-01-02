import officials from "../../../../../../data/safepause/official_domains.vn.json";
import type { Advice, CheckResult, Level } from "@/lib/sp/api";
import type { Prepared } from "./mask";
import { scan } from "./rules";

const HEADLINE: Record<Level, string> = {
  critical: "Dừng lại. Đừng chuyển tiền, đừng bấm link, đừng đọc mã.",
  high: "Khoan làm theo. Nội dung này rất giống cách lừa đảo.",
  medium: "Hỏi lại cho chắc trước khi làm theo.",
  unknown: "Khoan chuyển tiền. Gọi lại số chính thức để hỏi.",
  low: "Khoan chuyển tiền. Gọi lại số chính thức để hỏi.", // luật trên máy không bao giờ ra mức này
};
const LABEL: Record<Level, string> = {
  critical: "Rất nguy hiểm",
  high: "Rất giống lừa đảo",
  medium: "Có điểm đáng ngờ",
  unknown: "Chưa đủ để kết luận",
  low: "Chưa đủ để kết luận",
};

const CALL_BACK: Advice = { text: "Tự tìm số chính thức trên thẻ hoặc trang chủ rồi gọi lại. Đừng gọi số có trong tin.", action: "none", href: null };
const NO_CODE: Advice = { text: "Không đọc mã OTP, mật khẩu cho bất kỳ ai, kể cả người xưng là ngân hàng.", action: "none", href: null };
const HANG_UP: Advice = { text: "Nếu họ đang gọi, cứ cúp máy. Việc thật thì vẫn còn đó khi bạn gọi lại.", action: "none", href: null };
const ASK: Advice = { text: "Hỏi một người thân trước khi làm tiếp.", action: "ask_circle", href: null };

const OFFICIAL = officials.domains.map((item) => item.domain);

/** Cùng nghĩa với `LinkReport.trusted` của máy chủ: trang trong sổ chính thức, tên miền con của nó, hoặc `.gov.vn`. */
function official(link: string): boolean {
  const host = new URL(link).hostname; // `extractLinks` chỉ trả về liên kết đã phân tích được
  return host.endsWith(".gov.vn") || OFFICIAL.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

/**
 * Kết luận chỉ bằng luật trên máy, cùng dạng với kết quả của máy chủ.
 * Đang chờ máy chủ: coi mọi link là link quen, để mức không bao giờ tụt trước mắt người dùng khi kết quả thật về.
 * `offline` (không có máy chủ nào trả lời nữa): link ngoài sổ chính thức là link lạ.
 */
export function localResult(prepared: Prepared, offline = false): CheckResult {
  const { links } = prepared;
  const { level, category, signals } = scan(prepared.text, links.length > 0 && (!offline || links.every(official)));
  const serious = level === "critical" || level === "high";
  return {
    id: null,
    stage: "rules",
    level,
    label: LABEL[level],
    headline: HEADLINE[level],
    category,
    signals: level === "unknown" ? [] : signals.map(({ code, text, quote }) => ({ code, text, quote, by: "rule" as const })),
    advice: serious ? [ASK, HANG_UP, NO_CODE, CALL_BACK] : [ASK, CALL_BACK, NO_CODE],
    sources: [],
    ai: { used: false, reason: "local" },
    disclaimer: "",
  };
}
