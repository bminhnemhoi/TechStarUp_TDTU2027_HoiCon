"use client";

// Một lớp canvas particle duy nhất phủ cả màn hình (position: fixed, không nhận chuột).
// Mọi cảnh gọi fx.burst / fx.dust / fx.swirl / fx.stream thay vì tự tạo canvas riêng: một vòng requestAnimationFrame,
// chỉ chạy khi còn hạt, tự dừng khi hết. Tọa độ là pixel CSS của khung nhìn (getBoundingClientRect).

import { prefersReducedMotion } from "./gsap";

type Shape = "square" | "dot";

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number; // trọng lực
  drag: number;
  life: number; // 1 → 0
  decay: number;
  size: number;
  color: string;
  shape: Shape;
  rot: number;
  vr: number;
  // Hạt chạy theo đường cong (stream): khi có, bỏ qua vận tốc.
  path?: { x0: number; y0: number; cx: number; cy: number; x1: number; y1: number; t: number; speed: number };
  // Hạt hút về tâm (swirl).
  pull?: { x: number; y: number };
};

export const PALETTE = {
  alarm: "#FF5A1F",
  spark: "#FFC23D",
  safe: "#1E9E63",
  sky: "#D6EBFF",
  fog: "#E8ECF4",
  ink: "#14213A",
};

const MAX = 900;

class Fx {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private parts: Particle[] = [];
  private raf = 0;
  private dpr = 1;
  private last = 0;

  attach(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.resize();
    window.addEventListener("resize", this.resize);
  }

  detach() {
    window.removeEventListener("resize", this.resize);
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.parts = [];
    this.canvas = null;
    this.ctx = null;
  }

  private resize = () => {
    if (!this.canvas) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(window.innerWidth * this.dpr);
    this.canvas.height = Math.round(window.innerHeight * this.dpr);
  };

  private get budget() {
    // Máy yếu và màn nhỏ: ít hạt hơn.
    return typeof window !== "undefined" && window.innerWidth < 768 ? 0.4 : 1;
  }

  private push(p: Particle) {
    if (this.parts.length >= MAX) this.parts.shift();
    this.parts.push(p);
  }

  private start() {
    if (this.raf || !this.ctx) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  /** Bung hạt từ một điểm: tia lửa khi vỡ, pháo khối khi xong việc. */
  burst(
    x: number,
    y: number,
    opts: { count?: number; colors?: string[]; speed?: number; gravity?: number; size?: number; up?: number; spread?: number; angle?: number } = {},
  ) {
    if (prefersReducedMotion() || !this.ctx) return;
    const {
      count = 60,
      colors = [PALETTE.alarm, PALETTE.spark],
      speed = 9,
      gravity = 0.32,
      size = 5,
      up = 3,
      spread = Math.PI * 2,
      angle = -Math.PI / 2,
    } = opts;
    const n = Math.round(count * this.budget);
    for (let i = 0; i < n; i++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const s = speed * (0.35 + Math.random() * 0.9);
      this.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - up * Math.random(),
        g: gravity,
        drag: 0.985,
        life: 1,
        decay: 0.012 + Math.random() * 0.014,
        size: size * (0.5 + Math.random()),
        color: colors[(Math.random() * colors.length) | 0],
        shape: Math.random() < 0.7 ? "square" : "dot",
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.4,
      });
    }
    this.start();
  }

  /** Bụi bốc ở chân vật vừa đập xuống, tỏa ngang. */
  dust(x: number, y: number, width = 80, color = "rgba(232,236,244,0.85)") {
    if (prefersReducedMotion() || !this.ctx) return;
    const n = Math.round(Math.max(10, width / 6) * this.budget);
    for (let i = 0; i < n; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      this.push({
        x: x + (Math.random() - 0.5) * width,
        y,
        vx: side * (1 + Math.random() * 3.2),
        vy: -(0.4 + Math.random() * 1.8),
        g: 0.02,
        drag: 0.94,
        life: 1,
        decay: 0.03 + Math.random() * 0.03,
        size: 3 + Math.random() * 5,
        color,
        shape: "square",
        rot: 0,
        vr: (Math.random() - 0.5) * 0.2,
      });
    }
    this.start();
  }

  /** Hạt từ vòng ngoài bị hút vào tâm. Gọi liên tục khi đang giữ nút. */
  swirl(x: number, y: number, radius: number, count = 3, colors = [PALETTE.spark, PALETTE.alarm]) {
    if (prefersReducedMotion() || !this.ctx) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = radius * (1 + Math.random() * 0.5);
      this.push({
        x: x + Math.cos(a) * r,
        y: y + Math.sin(a) * r,
        vx: Math.cos(a + Math.PI / 2) * 2.2,
        vy: Math.sin(a + Math.PI / 2) * 2.2,
        g: 0,
        drag: 0.9,
        life: 1,
        decay: 0.03,
        size: 3 + Math.random() * 3,
        color: colors[(Math.random() * colors.length) | 0],
        shape: "square",
        rot: 0,
        vr: 0.2,
        pull: { x, y },
      });
    }
    this.start();
  }

  /** Dòng pixel bay theo đường cong từ A sang B (tin nhắn bay sang máy người thân). */
  stream(from: { x: number; y: number }, to: { x: number; y: number }, count = 120, colors = [PALETTE.spark, PALETTE.alarm, PALETTE.fog]) {
    if (prefersReducedMotion() || !this.ctx) return;
    const n = Math.round(count * Math.max(0.6, this.budget));
    const cx = (from.x + to.x) / 2;
    const cy = Math.min(from.y, to.y) - Math.abs(to.x - from.x) * 0.45 - 60;
    for (let i = 0; i < n; i++) {
      const jitter = 26;
      this.push({
        x: from.x,
        y: from.y,
        vx: 0,
        vy: 0,
        g: 0,
        drag: 1,
        life: 1,
        decay: 0,
        size: 3 + Math.random() * 5,
        color: colors[(Math.random() * colors.length) | 0],
        shape: "square",
        rot: 0,
        vr: (Math.random() - 0.5) * 0.3,
        path: {
          x0: from.x + (Math.random() - 0.5) * jitter * 2,
          y0: from.y + (Math.random() - 0.5) * jitter * 2,
          cx: cx + (Math.random() - 0.5) * 140,
          cy: cy + (Math.random() - 0.5) * 90,
          x1: to.x + (Math.random() - 0.5) * jitter,
          y1: to.y + (Math.random() - 0.5) * jitter,
          t: -(i / n) * 0.9, // xếp hàng: hạt sau xuất phát muộn hơn
          speed: 0.016 + Math.random() * 0.006,
        },
      });
    }
    this.start();
  }

  private tick = (now: number) => {
    const ctx = this.ctx;
    const canvas = this.canvas;
    if (!ctx || !canvas) return;
    // Chuẩn hóa theo 60 khung/giây để máy 120 Hz không chạy nhanh gấp đôi.
    const k = Math.min(2.5, (now - this.last) / 16.67);
    this.last = now;
    const d = this.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(d, 0, 0, d, 0, 0);

    const alive: Particle[] = [];
    for (const p of this.parts) {
      if (p.path) {
        const q = p.path;
        q.t += q.speed * k;
        if (q.t < 0) {
          alive.push(p);
          continue;
        }
        if (q.t >= 1) {
          p.life = 0;
          continue;
        }
        const t = 1 - Math.pow(1 - q.t, 2); // nhanh dần rồi chậm lại khi tới nơi
        const u = 1 - t;
        p.x = u * u * q.x0 + 2 * u * t * q.cx + t * t * q.x1;
        p.y = u * u * q.y0 + 2 * u * t * q.cy + t * t * q.y1;
        p.life = q.t < 0.85 ? 1 : (1 - q.t) / 0.15;
      } else {
        if (p.pull) {
          const dx = p.pull.x - p.x;
          const dy = p.pull.y - p.y;
          p.vx += dx * 0.018 * k;
          p.vy += dy * 0.018 * k;
          if (dx * dx + dy * dy < 64) p.life = 0;
        }
        p.vy += p.g * k;
        p.vx *= Math.pow(p.drag, k);
        p.vy *= Math.pow(p.drag, k);
        p.x += p.vx * k;
        p.y += p.vy * k;
        p.life -= p.decay * k;
      }
      p.rot += p.vr * k;
      if (p.life <= 0) continue;
      alive.push(p);

      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.fillStyle = p.color;
      const s = p.size * (0.4 + 0.6 * p.life);
      if (p.shape === "dot") {
        ctx.beginPath();
        ctx.arc(p.x, p.y, s / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-s / 2, -s / 2, s, s);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    this.parts = alive;
    this.raf = alive.length ? requestAnimationFrame(this.tick) : 0;
    if (!alive.length) ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
}

export const fx = new Fx();

/** Tâm của một phần tử theo tọa độ khung nhìn. */
export function centerOf(el: Element | null): { x: number; y: number } {
  if (!el) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}
