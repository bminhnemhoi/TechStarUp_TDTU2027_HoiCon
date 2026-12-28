"use client";

// Móc khóa treo dưới thanh menu, học Charmling (charmling.app, Awwwards Nominee): mỗi móc treo trên một sợi dây đàn hồi
// có vật lý con lắc thật, kéo được bằng chuột/ngón tay, thả ra là đung đưa rồi tự về. Chỉ là đồ trang trí (aria-hidden).
// Một vòng requestAnimationFrame duy nhất, chỉ chạy khi hero còn trên màn hình; giảm chuyển động thì treo đứng yên.

import { useEffect, useRef } from "react";
import { Mark } from "./brand";
import { prefersReducedMotion } from "./gsap";

type Charm = { id: string; len: number; node: React.ReactNode };

const CHARMS: Charm[] = [
  {
    id: "khoan",
    len: 46,
    node: (
      <svg viewBox="0 0 64 64" className="ch-art">
        <path
          d="M21 4h22l17 17v22L43 60H21L4 43V21z"
          className="ch-octa"
        />
        <text x="32" y="37" textAnchor="middle" className="ch-octa-t">
          KHOAN
        </text>
      </svg>
    ),
  },
  {
    id: "khien",
    len: 96,
    node: (
      <span className="ch-disc">
        <Mark size={40} />
      </span>
    ),
  },
  {
    id: "nha",
    len: 66,
    node: (
      <svg viewBox="0 0 64 58" className="ch-art">
        <path
          d="M32 56S4 38 4 19A14 14 0 0 1 32 12a14 14 0 0 1 28 7c0 19-28 37-28 37z"
          className="ch-heart"
        />
        <text x="32" y="34" textAnchor="middle" className="ch-heart-t">
          Nhà
        </text>
      </svg>
    ),
  },
];

type Body = {
  ax: number;
  ay: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  drag: boolean;
};

const G = 0.55; // trọng lực (px/khung²)
const K = 0.07; // độ cứng dây
const DAMP = 0.982;

export function Charms({ anchorEl }: { anchorEl: React.RefObject<HTMLElement | null> }) {
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = wrap.current;
    const anchor = anchorEl.current;
    if (!root || !anchor) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>("[data-charm]"));
    const cords = Array.from(root.querySelectorAll<SVGPathElement>("[data-cord]"));
    const reduce = prefersReducedMotion();
    const bodies: Body[] = CHARMS.map((c) => ({
      ax: 0,
      ay: 0,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      len: c.len,
      drag: false,
    }));

    // Điểm treo: dưới đáy thanh menu, rải đều trong khoảng trống bên phải chữ "Khoan" (dòng 1 tiêu đề),
    // dây tự ngắn lại cho móc không chạm dòng 2.
    const hero = root.parentElement;
    const word = hero?.querySelector<HTMLElement>("[data-charm-gap]");
    const copy = hero?.querySelector<HTMLElement>(".hl-copy");
    const place = (reset: boolean) => {
      const box = root.getBoundingClientRect();
      const a = anchor.getBoundingClientRect();
      // Đo đúng phần chữ (thẻ span là khối rộng hết cột).
      let w: DOMRect | undefined;
      if (word) {
        const r = document.createRange();
        r.selectNodeContents(word);
        w = r.getBoundingClientRect();
      }
      const c = copy?.getBoundingClientRect();
      const from = w ? w.right - box.left + 56 : a.left - box.left + a.width * 0.27;
      const to = c ? Math.min(c.right - box.left - 30, from + 250) : from + 220;
      const ay = a.bottom - box.top - 2;
      // Đáy dòng 1 lấy từ khung dòng (.ln), vì chữ bên trong đang được GSAP đẩy xuống lúc vào trang.
      const lineBottom = word?.parentElement?.getBoundingClientRect().bottom;
      const room = lineBottom ? lineBottom - box.top - ay - 96 : 96;
      // Màn hẹp: chỉ còn móc khiên (CSS ẩn hai móc kia), treo sát mép phải cột chữ, dây ngắn.
      const narrow = window.matchMedia("(max-width: 960px)").matches;
      bodies.forEach((b, i) => {
        const ax = narrow && c ? c.right - box.left - 46 : from + ((to - from) * i) / (bodies.length - 1);
        b.len = narrow ? 26 : Math.max(18, Math.min(CHARMS[i].len, (room * CHARMS[i].len) / 96));
        if (reset) {
          b.x = ax + (i - 1) * 14; // lệch nhẹ để vừa vào trang đã đung đưa
          b.y = ay + b.len * 0.6;
          b.vx = (i % 2 ? -1 : 1) * 4;
          b.vy = 0;
        } else {
          b.x += ax - b.ax;
          b.y += ay - b.ay;
        }
        b.ax = ax;
        b.ay = ay;
      });
    };
    place(true);
    if (reduce) bodies.forEach((b) => ((b.x = b.ax), (b.y = b.ay + b.len)));

    const draw = () => {
      bodies.forEach((b, i) => {
        const dx = b.x - b.ax;
        const dy = b.y - b.ay;
        const d = Math.hypot(dx, dy) || 1;
        const ang = (Math.atan2(dx, dy) * 180) / Math.PI;
        items[i].style.transform = `translate3d(${b.x}px, ${b.y}px, 0) rotate(${-ang}deg)`;
        // Dây chùng thì võng xuống một chút.
        const sag = Math.max(0, b.len - d) * 0.8;
        const mx = (b.ax + b.x) / 2;
        const my = (b.ay + b.y) / 2 + sag;
        cords[i].setAttribute("d", `M${b.ax} ${b.ay}Q${mx} ${my} ${b.x} ${b.y}`);
      });
    };

    let raf = 0;
    let visible = true;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(2, (now - last) / 16.67);
      last = now;
      for (const b of bodies) {
        if (b.drag) continue;
        const dx = b.x - b.ax;
        const dy = b.y - b.ay;
        const d = Math.hypot(dx, dy) || 1;
        const stretch = d - b.len;
        // Dây chỉ kéo, không đẩy (như dây thun thật).
        const f = stretch > 0 ? K * stretch : 0;
        b.vx += (-(dx / d) * f) * dt;
        b.vy += (-(dy / d) * f + G) * dt;
        const damp = Math.pow(DAMP, dt);
        b.vx *= damp;
        b.vy *= damp;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }
      draw();
      raf = visible ? requestAnimationFrame(step) : 0;
    };
    const start = () => {
      if (reduce || raf) return;
      last = performance.now();
      raf = requestAnimationFrame(step);
    };
    draw();
    start();

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) start();
    });
    io.observe(root);
    const onResize = () => {
      place(false);
      draw();
    };
    window.addEventListener("resize", onResize);

    // Kéo thả: giữ vào móc, kéo đi đâu cũng được, thả ra là văng theo vận tốc tay.
    const offs: Array<() => void> = [];
    items.forEach((el, i) => {
      const b = bodies[i];
      let px = 0;
      let py = 0;
      const down = (e: PointerEvent) => {
        if (reduce) return;
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        b.drag = true;
        px = e.clientX;
        py = e.clientY;
        el.classList.add("is-grab");
      };
      const move = (e: PointerEvent) => {
        if (!b.drag) return;
        const ddx = e.clientX - px;
        const ddy = e.clientY - py;
        px = e.clientX;
        py = e.clientY;
        b.x += ddx;
        b.y += ddy;
        b.vx = ddx;
        b.vy = ddy;
        draw();
      };
      const up = () => {
        if (!b.drag) return;
        b.drag = false;
        el.classList.remove("is-grab");
        start();
      };
      // Rê chuột ngang qua cũng làm móc đung đưa nhẹ.
      const nudge = (e: PointerEvent) => {
        if (b.drag || reduce) return;
        b.vx += Math.max(-6, Math.min(6, e.movementX * 0.35));
        start();
      };
      el.addEventListener("pointerdown", down);
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
      el.addEventListener("pointerenter", nudge);
      offs.push(() => {
        el.removeEventListener("pointerdown", down);
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointercancel", up);
        el.removeEventListener("pointerenter", nudge);
      });
    });

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("resize", onResize);
      offs.forEach((f) => f());
    };
  }, [anchorEl]);

  return (
    <div ref={wrap} className="hl-charms" aria-hidden="true">
      <svg className="hl-cords">
        {CHARMS.map((c) => (
          <path key={c.id} data-cord data-id={c.id} />
        ))}
      </svg>
      {CHARMS.map((c) => (
        <div key={c.id} className="hl-charm" data-charm data-id={c.id}>
          <span className="ch-ring" />
          {c.node}
        </div>
      ))}
    </div>
  );
}
