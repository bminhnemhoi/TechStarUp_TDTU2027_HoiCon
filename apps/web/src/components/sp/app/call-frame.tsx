"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { PauseMark } from "../brand";
import "./call-screen.css";

// Khung dùng chung của các màn mở lúc ĐANG NGHE MÁY: /goi, /goi-video và màn 5 của /demo.

/** Đổi bước thì cuộn lên đầu và đưa trình đọc màn hình tới tiêu đề mới. Lần vẽ đầu thì để yên. */
export function useStepHeading(step: string) {
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(step);
  useEffect(() => {
    if (moved.current === step) return;
    moved.current = step;
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [step]);
  return heading;
}

export function Frame({
  tone,
  intro = "Trợ lý AI SafePause. Tôi không nghe cuộc gọi của bác.",
  foot,
  children,
}: {
  /** live = đang nghe máy, after = đã cúp máy. */
  tone: "live" | "after";
  intro?: string;
  foot?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="sp-call" data-tone={tone}>
      <header className="flex items-center gap-3 leading-snug font-semibold text-sp-deep">
        <PauseMark state="closed" size={40} className="flex-none" />
        <p>{intro}</p>
      </header>
      {children}
      {foot && (
        <footer>
          <p>{foot}</p>
        </footer>
      )}
    </div>
  );
}

export const Choice = ({ quiet = false, onClick, children }: { quiet?: boolean; onClick?: () => void; children: ReactNode }) => (
  <button type="button" className="sp-btn" data-variant={quiet ? "line" : "primary"} data-size="xl" onClick={onClick}>
    {children}
  </button>
);
