"use client";

// Landing SafePause: hero + 8 cảnh, một lớp hạt chung, cuộn mượt bằng Lenis (nối vào ticker của GSAP để
// ScrollTrigger và Lenis cùng một nhịp khung hình). Ai bật giảm chuyển động thì giữ cuộn gốc của trình duyệt.

import Lenis from "lenis";
import { useEffect } from "react";
import { gsap, prefersReducedMotion, ScrollTrigger } from "./gsap";
import { FxLayer, Hero } from "./hero";
import { Alone, Anyone, Steps } from "./scenes-a";
import { Check, Family } from "./scenes-b";
import { Dark, Footer, Passphrase, Toolbox } from "./scenes-c";
import "lenis/dist/lenis.css";
import "./scenes.css";

function useSmoothScroll() {
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const lenis = new Lenis({ lerp: 0.15, anchors: { offset: -16 } });
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
    };
  }, []);
}

export function Landing() {
  useSmoothScroll();
  return (
    <div className="hl" id="top">
      <FxLayer />
      <Hero />
      <main>
        <Anyone />
        <Alone />
        <Steps />
        <Check />
        <Family />
        <Toolbox />
        <Dark />
        <Passphrase />
      </main>
      <Footer />
    </div>
  );
}
