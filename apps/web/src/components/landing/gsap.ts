"use client";

// Đăng ký plugin GSAP một lần cho cả landing. GSAP 3.13+ miễn phí toàn bộ, kể cả MorphSVG và SplitText
// (Standard "no charge" license: https://gsap.com/standard-license).
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MorphSVGPlugin } from "gsap/MorphSVGPlugin";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { Draggable } from "gsap/Draggable";
import { InertiaPlugin } from "gsap/InertiaPlugin";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, MorphSVGPlugin, MotionPathPlugin, Draggable, InertiaPlugin, SplitText, useGSAP);
}

/** Người dùng có bật giảm chuyển động không. Gọi trong trình duyệt. */
export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Khựng hình kiểu game (hit-stop): dừng cả dòng thời gian GSAP trong vài chục ms rồi chạy tiếp.
 * Tạo cảm giác "đánh trúng" trước khi vật vỡ ra.
 */
export function hitStop(ms = 90): Promise<void> {
  return new Promise((resolve) => {
    if (prefersReducedMotion()) return resolve();
    gsap.globalTimeline.timeScale(0.0001);
    window.setTimeout(() => {
      gsap.globalTimeline.timeScale(1);
      resolve();
    }, ms);
  });
}

/** Rung một phần tử, mạnh dần rồi tắt, như bị đập trúng. */
export function shake(target: gsap.TweenTarget, power = 8, duration = 0.35) {
  if (prefersReducedMotion()) return;
  const steps = 6;
  const tl = gsap.timeline();
  for (let i = 0; i < steps; i++) {
    const k = 1 - i / steps;
    tl.to(target, {
      x: (Math.random() - 0.5) * 2 * power * k,
      y: (Math.random() - 0.5) * 2 * power * k,
      rotation: (Math.random() - 0.5) * 1.6 * k,
      duration: duration / steps,
      ease: "none",
    });
  }
  tl.to(target, { x: 0, y: 0, rotation: 0, duration: 0.12, ease: "power2.out" });
  return tl;
}

export { gsap, ScrollTrigger, Draggable, SplitText, useGSAP };
