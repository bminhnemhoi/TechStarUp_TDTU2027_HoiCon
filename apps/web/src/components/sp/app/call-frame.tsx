"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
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
  close = false,
  children,
}: {
  /** live = đang nghe máy, after = đã cúp máy. */
  tone: "live" | "after";
  intro?: string;
  foot?: ReactNode;
  /** Lối về /app: bản cài trên iPhone không có nút lùi. */
  close?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="sp-call" data-tone={tone}>
      <header className="flex items-center gap-3 leading-snug font-semibold text-sp-deep">
        <PauseMark state="closed" size={40} className="flex-none" />
        {/* Chữ 200%: chặn theo bề rộng màn để nút trả lời vẫn nằm trong màn đầu (#20 mục 3). */}
        <p className="min-w-0 grow text-[min(1.25rem,6.5vw)]">{intro}</p>
        {close && (
          <Link href="/app" prefetch={false} className="-mr-2 flex min-h-[64px] flex-none items-center px-2 text-[min(1.25rem,6.5vw)] underline underline-offset-4">
            Đóng
          </Link>
        )}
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
