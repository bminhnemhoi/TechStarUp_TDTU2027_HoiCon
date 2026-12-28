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

/** Kết luận tức thì chỉ bằng luật trên máy, cùng dạng với kết quả của máy chủ. */
export function localResult(prepared: Prepared): CheckResult {
  // Trên máy không có sổ trang chính thức. Coi mọi link là chưa rõ theo hướng thấp nhất, để kết quả máy chủ chỉ có thể
  // bằng hoặc cao hơn: mức không bao giờ tụt trước mắt người dùng.
  const { level, category, signals } = scan(prepared.text, prepared.links.length > 0);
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
