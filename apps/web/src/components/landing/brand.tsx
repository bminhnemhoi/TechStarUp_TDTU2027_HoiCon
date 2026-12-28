// Dấu SafePause: hai mảng và cái khe ở giữa (dấu tạm dừng). Vẽ lại inline để đổi màu theo nền của từng cảnh.

export const MARK_LEFT =
  "M9 14A6 6 0 0 1 15 8H24.5A3.5 3.5 0 0 1 28 11.5V54.5A3 3 0 0 1 23.6 57.1C15 52.6 9 43.2 9 31Z";
export const MARK_RIGHT =
  "M55 14A6 6 0 0 0 49 8H39.5A3.5 3.5 0 0 0 36 11.5V54.5A3 3 0 0 0 40.4 57.1C49 52.6 55 43.2 55 31Z";

export function Mark({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path d={MARK_LEFT} className="lp-mark__l" />
      <path d={MARK_RIGHT} className="lp-mark__r" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="lp-logo">
      <Mark />
      <span>SafePause</span>
    </span>
  );
}
