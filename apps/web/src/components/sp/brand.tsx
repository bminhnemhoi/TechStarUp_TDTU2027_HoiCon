const LEFT = "M9 14A6 6 0 0 1 15 8H24.5A3.5 3.5 0 0 1 28 11.5V54.5A3 3 0 0 1 23.6 57.1C15 52.6 9 43.2 9 31Z";
const RIGHT = "M55 14A6 6 0 0 0 49 8H39.5A3.5 3.5 0 0 0 36 11.5V54.5A3 3 0 0 0 40.4 57.1C49 52.6 55 43.2 55 31Z";

const halves = (onInk: boolean) => (onInk ? (["#FBF8F3", "#F2A65A"] as const) : (["#1F3A5F", "#C4561D"] as const));

/** Biểu tượng + chữ (file thương hiệu, chữ đã thành nét vẽ). `markOnly` chỉ lấy khiên. */
export function Logo({ onInk = false, markOnly = false, height = 30, className }: { onInk?: boolean; markOnly?: boolean; height?: number; className?: string }) {
  if (markOnly) {
    const [l, r] = halves(onInk);
    return (
      <svg role="img" aria-label="SafePause" viewBox="0 0 64 64" width={height} height={height} className={className}>
        <path d={LEFT} fill={l} />
        <path d={RIGHT} fill={r} />
      </svg>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- SVG 12 KB có sẵn, không cần bộ tối ưu ảnh
    <img src={onInk ? "/brand/lockup-on-ink.svg" : "/brand/lockup.svg"} alt="SafePause" height={height} width={Math.round((height * 316) / 64)} className={className} />
  );
}

export type PauseState = "idle" | "checking" | "closed";

/**
 * Khiên hai nửa, hình của sản phẩm: `checking` ⇒ hai nửa mở ra, chữ của tin chạy qua khe; `closed` ⇒ khép lại vì đã có
 * kết luận; `idle` ⇒ đúng logo. Chỉ là hình: phần chữ báo trạng thái do nơi dùng viết (kèm `aria-live`).
 */
export function PauseMark({ state = "idle", size = 64, onInk = false, className }: { state?: PauseState; size?: number; onInk?: boolean; className?: string }) {
  const [l, r] = halves(onInk);
  return (
    <svg aria-hidden="true" viewBox="0 0 64 64" width={size} height={size} data-state={state} className={`sp-mark ${className ?? ""}`}>
      <path className="sp-mark-half sp-mark-l" d={LEFT} fill={l} />
      <path className="sp-mark-half sp-mark-r" d={RIGHT} fill={r} />
      <g className="sp-mark-feed" stroke={onInk ? "#FBF8F3" : "#14273F"} strokeWidth="2.2" strokeLinecap="round" fill="none">
        <path d="M27.5 10V56" />
        <path d="M32 6V58" />
        <path d="M36.5 12V54" />
      </g>
    </svg>
  );
}
