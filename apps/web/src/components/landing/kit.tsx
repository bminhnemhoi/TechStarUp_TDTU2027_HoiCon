"use client";

// Bộ đồ nghề dùng chung cho các cảnh: ảnh dán băng keo, cú "đập" (stamp) có bụi giấy, màu hạt theo biến CSS.
// Cả trang chỉ dùng ba kiểu chuyển động: hiện vào (EASE, 0,9 s), đập (back.out) và kéo thả.

import { fx } from "./fx";
import { gsap, prefersReducedMotion } from "./gsap";

export const EASE = "cubic-bezier(0.2, 0.7, 0.2, 1)";

/** Màu hạt đọc từ biến CSS của trang, để luôn khớp bộ màu. */
export function inkColors(): string[] {
  const el = document.querySelector(".hl");
  if (!el) return ["#ffffff"];
  const cs = getComputedStyle(el);
  return ["--hi", "--pri", "--coral"].map((v) => cs.getPropertyValue(v).trim()).concat("#ffffff");
}

/** Cú đập: vật phóng to, nghiêng, rơi xuống đúng chỗ rồi bung bụi giấy ở chân. */
export function stamp(el: Element | null, opts: { rot?: number; delay?: number; dust?: boolean } = {}) {
  if (!el) return gsap.timeline();
  const { rot = 0, delay = 0, dust = true } = opts;
  if (prefersReducedMotion()) {
    gsap.set(el, { autoAlpha: 1, rotation: rot, scale: 1 });
    return gsap.timeline();
  }
  return gsap.timeline({ delay }).fromTo(
    el,
    { autoAlpha: 0, scale: 1.7, rotation: rot - 14 },
    {
      autoAlpha: 1,
      scale: 1,
      rotation: rot,
      duration: 0.42,
      ease: "back.out(2.6)",
      onComplete() {
        if (!dust) return;
        const r = el.getBoundingClientRect();
        fx.dust(r.left + r.width / 2, r.bottom - 4, Math.min(r.width * 0.6, 150), "rgba(29,22,34,0.16)");
      },
    },
  );
}

/** Ảnh thật đóng khung trắng bo tròn, dán băng keo, chú thích viết tay. */
export function Snap({
  src,
  alt,
  caption,
  tape = "hi",
  className = "",
  w = 960,
  h = 640,
}: {
  src: string;
  alt: string;
  caption?: string;
  tape?: "hi" | "pri" | "coral";
  className?: string;
  w?: number;
  h?: number;
}) {
  return (
    <figure className={`sp-snap ${className}`}>
      <span className={`hl-tape sp-tape--${tape}`} aria-hidden="true" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} width={w} height={h} loading="lazy" decoding="async" />
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}

/** Khiên SafePause nhỏ, dùng trong sticker "SafePause làm gì". */
export function Shield({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2 4 5v6c0 5 3.4 9.3 8 11 4.6-1.7 8-6 8-11V5l-8-3Z" />
      <path d="m8.5 12 2.4 2.4 4.6-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="tick" />
    </svg>
  );
}
