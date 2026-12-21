"use client";

// Cảnh 5 Kiểm tin · 6 Một chạm là cả nhà biết.
// Ba tin mẫu dựng sẵn (không gọi backend), nên chiếu ở gian triển lãm không sợ mất mạng. Tin thật thì thử ở /app.

import { useRef, useState } from "react";
import { fx } from "./fx";
import { gsap, prefersReducedMotion, ScrollTrigger, shake, useGSAP } from "./gsap";
import { EASE, inkColors, Snap, stamp } from "./kit";

// ——— Cảnh 5 ———
// Học Distill (thanh quét, motionsites) và MindMarket (nét chú thích vẽ tay, Awwwards SOTD 12/2025).

type Part = string | { bait: string; note: string };
const SAMPLES: { key: string; label: string; from: string; parts: Part[] }[] = [
  {
    key: "police",
    label: "“Công an” nhắn",
    from: "BCA-TB",
    parts: [
      "Tài khoản của ông/bà liên quan đường dây rửa tiền. Chuyển toàn bộ số dư sang ",
      { bait: "tài khoản an toàn", note: "công an không giữ tiền hộ ai" },
      " ",
      { bait: "trong 30 phút", note: "hối là để bạn khỏi kịp hỏi" },
      " và ",
      { bait: "giữ bí mật", note: "cấm kể với ai = bẫy" },
      ".",
    ],
  },
  {
    key: "job",
    label: "Việc nhẹ lương cao",
    from: "Tuyển CTV",
    parts: [
      "Chỉ cần like video, ",
      { bait: "500k/ngày", note: "lương quá dễ" },
      ". Để nhận việc, bạn ",
      { bait: "nộp phí kích hoạt 300k", note: "đòi tiền trước khi làm" },
      " qua link ",
      { bait: "nhan-viec-online.top", note: "tên miền lạ" },
      ".",
    ],
  },
  {
    key: "parcel",
    label: "Bưu phẩm bị giữ",
    from: "Giao hàng",
    parts: [
      "Đơn hàng của bạn ",
      { bait: "bị giữ tại kho", note: "bạn có đặt gì đâu?" },
      ". Bấm ",
      { bait: "giaohang-vn.click", note: "không phải trang thật" },
      " và ",
      { bait: "nhập mã OTP", note: "OTP không đưa ai cả" },
      " để nhận lại.",
    ],
  },
];

export function Check() {
  const root = useRef<HTMLElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const [cur, setCur] = useState(0);
  const playRef = useRef<() => void>(() => {});

  useGSAP(
    (_ctx, contextSafe) => {
      const el = root.current;
      if (!el || !contextSafe) return;
      // Chạy lại mỗi khi đổi tin mẫu: quét → tô dạ quang từng cụm → chú thích viết tay → dấu đỏ đập xuống.
      const play = contextSafe(() => {
        const el = paper.current;
        if (!el) return;
        const marks = el.querySelectorAll<HTMLElement>(".sp-msg mark");
        const notes = el.querySelectorAll<HTMLElement>(".sp-note");
        const verdict = el.querySelector(".sp-verdict");
        if (prefersReducedMotion()) {
          marks.forEach((m) => m.classList.add("on"));
          gsap.set([...notes, verdict], { autoAlpha: 1 });
          return;
        }
        marks.forEach((m) => m.classList.remove("on"));
        gsap.set([...notes, verdict], { autoAlpha: 0 });
        const tl = gsap.timeline();
        tl.fromTo(el.querySelector(".sp-scan"), { y: 0, autoAlpha: 1 }, { y: el.offsetHeight - 28, duration: 0.55, ease: "power1.inOut" });
        tl.set(el.querySelector(".sp-scan"), { autoAlpha: 0 });
        marks.forEach((m, i) => {
          tl.add(() => {
            m.classList.add("on");
            const r = m.getBoundingClientRect();
            fx.burst(r.left + r.width / 2, r.top + r.height / 2, { count: 18, speed: 5, size: 4, up: 3, colors: inkColors() });
          }, 0.15 + i * 0.13);
          tl.fromTo(
            notes[i],
            { autoAlpha: 0, x: -14, rotation: -6 },
            { autoAlpha: 1, x: 0, rotation: Number(notes[i]?.dataset.rot ?? 0), duration: 0.45, ease: "back.out(2)" },
            0.22 + i * 0.13,
          );
        });
        tl.add(stamp(verdict, { rot: -6, dust: false }), "+=0.02");
        tl.add(() => shake(el, 6, 0.3), "<0.3");
      });
      playRef.current = play;

      if (!prefersReducedMotion()) {
        gsap.from(el.querySelectorAll(".sp-check .sp-h2, .sp-check .sp-lead, .sp-check .sp-chips"), {
          y: 30,
          autoAlpha: 0,
          stagger: 0.05,
          duration: 0.6,
          ease: EASE,
          scrollTrigger: { trigger: el, start: "top 88%", once: true },
        });
      }
      if (prefersReducedMotion()) {
        el.querySelectorAll(".sp-msg mark").forEach((m) => m.classList.add("on"));
        gsap.set(el.querySelectorAll(".sp-verdict, .sp-note"), { autoAlpha: 1 });
        return;
      }
      ScrollTrigger.create({ trigger: paper.current, start: "top 88%", once: true, onEnter: () => play() });
    },
    { scope: root },
  );

  const pick = (i: number) => {
    setCur(i);
    // Đợi React vẽ tin mới rồi mới chạy lại.
    requestAnimationFrame(() => requestAnimationFrame(() => playRef.current()));
  };

  const s = SAMPLES[cur];
  const baits = s.parts.filter((p): p is { bait: string; note: string } => typeof p !== "string");
  return (
    <section ref={root} className="sp-sec sp-check" aria-labelledby="sp-check-t">
      <div className="sp-wrap sp-split">
        <div className="sp-copy">
          <h2 id="sp-check-t" className="sp-h2">
            Dán tin vào. <em>Thấy ngay chỗ nào là bẫy.</em>
          </h2>
          <p className="sp-lead">SafePause chỉ ra từng câu đáng ngờ và nói vì sao. Với tin lạ, nó không bao giờ nói “an toàn”.</p>
          <div className="sp-chips" role="group" aria-label="Chọn tin mẫu">
            {SAMPLES.map((x, i) => (
              <button key={x.key} type="button" className="sp-chip" aria-pressed={i === cur} onClick={() => pick(i)}>
                {x.label}
              </button>
            ))}
          </div>
          <a className="sp-btn" href="/app">
            Thử với tin của bạn
          </a>
        </div>

        <div ref={paper} className="sp-paper">
          <span className="hl-tape" aria-hidden="true" />
          <p className="sp-msg-head">
            <b>{s.from}</b> <span>Tin nhắn · 09:20</span>
          </p>
          <p className="sp-msg">
            {s.parts.map((p, i) => (typeof p === "string" ? <span key={i}>{p}</span> : <mark key={i}>{p.bait}</mark>))}
          </p>
          <span className="sp-scan" aria-hidden="true" />
          <ul className="sp-notes" aria-label="Vì sao đáng ngờ">
            {baits.map((b, i) => (
              <li key={b.note} className="sp-note" data-rot={[-1.5, 1, -1][i]}>
                ← {b.note}
              </li>
            ))}
          </ul>
          <p className="sp-verdict" role="status">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M12 3 2 21h20L12 3Zm0 6v6m0 3v.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Rất giống lừa đảo
          </p>
        </div>
      </div>
    </section>
  );
}

// ——— Cảnh 6 ———
// Bản đồ cắt dán: nhà ở quê, văn phòng, trường học. Phong bì bay theo đường cong (MotionPath) từ nhà sang văn phòng.
// Học Messenger (abeto, SOTD), IKEA 25 Juntos (SOTD) trên Awwwards và Main Character (motionsites).

export function Family() {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      const st = stage.current;
      if (!el || !st) return;
      const route = st.querySelector<SVGPathElement>(".sp-route");
      const route2 = st.querySelector<SVGPathElement>(".sp-route--2");
      const env = st.querySelector<HTMLElement>(".sp-env");
      const env2 = st.querySelector<HTMLElement>(".sp-env--2");
      const reply = st.querySelector<HTMLElement>(".sp-reply");
      const btns = st.querySelectorAll<HTMLElement>(".sp-reply-btns span");
      const ring = st.querySelector<HTMLElement>(".sp-ring");
      const home = st.querySelector<HTMLElement>(".sp-place--home");
      const work = st.querySelector<HTMLElement>(".sp-place--work");
      const school = st.querySelector<HTMLElement>(".sp-place--school");

      // Vẽ đường bay nối tâm ảnh, tính lại khi đổi cỡ màn.
      const draw = () => {
        const box = st.getBoundingClientRect();
        const c = (n: HTMLElement | null) => {
          const r = n?.getBoundingClientRect();
          return r ? { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2 } : { x: 0, y: 0 };
        };
        const a = c(home);
        const b = c(work);
        const d = c(school);
        const lift = Math.min(box.height * 0.12, 70);
        route?.setAttribute("d", `M${a.x} ${a.y} Q${(a.x + b.x) / 2} ${Math.max(Math.min(a.y, b.y) - lift, 24)} ${b.x} ${b.y}`);
        route2?.setAttribute("d", `M${a.x} ${a.y} Q${(a.x + d.x) / 2 + 40} ${Math.max(a.y, d.y) + lift * 0.5} ${d.x} ${d.y}`);
      };
      draw();
      ScrollTrigger.addEventListener("refreshInit", draw);

      if (!prefersReducedMotion()) {
        gsap.from(el.querySelectorAll(".sp-family .sp-h2, .sp-family .sp-lead"), {
          y: 30,
          autoAlpha: 0,
          stagger: 0.05,
          duration: 0.6,
          ease: EASE,
          scrollTrigger: { trigger: el, start: "top 88%", once: true },
        });
      }

      if (prefersReducedMotion()) {
        gsap.set([reply, ...btns], { autoAlpha: 1 });
        gsap.set([env, env2], { autoAlpha: 0 });
        return () => ScrollTrigger.removeEventListener("refreshInit", draw);
      }

      gsap.set([reply, ...btns, env, env2], { autoAlpha: 0 });
      gsap.set(st.querySelectorAll(".sp-route"), { strokeDashoffset: 1, strokeDasharray: "1 1" });
      // Gắn vào thanh cuộn: phong bì bay theo đúng nhịp tay lướt, cuộn ngược thì bay ngược.
      const ringPulse = () =>
        gsap.fromTo(ring, { autoAlpha: 1, scale: 1 }, { autoAlpha: 0, scale: 1.16, duration: 0.8, ease: "power2.out", repeat: 1 });
      const tl = gsap.timeline();
      tl.from(st.querySelectorAll(".sp-place"), { y: -120, rotation: (i) => [-18, 14, -10][i], autoAlpha: 0, stagger: 0.1, duration: 0.5, ease: "back.out(1.5)" })
        .to(st.querySelectorAll(".sp-route"), { strokeDashoffset: 0, duration: 0.5, ease: "power2.inOut", stagger: 0.08 }, "-=0.15")
        .set([env, env2], { autoAlpha: 1 })
        .to(env, { duration: 1, ease: "power1.inOut", motionPath: { path: route ?? undefined, align: route ?? undefined, alignOrigin: [0.5, 0.5], autoRotate: true } })
        .to(env2, { duration: 1, ease: "power1.inOut", motionPath: { path: route2 ?? undefined, align: route2 ?? undefined, alignOrigin: [0.5, 0.5], autoRotate: true } }, "<0.05")
        .add(() => {
          const r = work?.getBoundingClientRect();
          if (r) fx.burst(r.left + r.width / 2, r.top + r.height / 2, { count: 50, speed: 9, size: 5, colors: inkColors() });
          ringPulse();
        })
        .to([env, env2], { scale: 0, autoAlpha: 0, duration: 0.2, ease: "power2.in" }, "<")
        .to(work, { scale: 1.06, duration: 0.1, yoyo: true, repeat: 1, ease: "power2.out" }, "<")
        .fromTo(reply, { autoAlpha: 0, scale: 0.6, y: 20 }, { autoAlpha: 1, scale: 1, y: 0, duration: 0.35, ease: "back.out(2)" })
        .fromTo(btns, { autoAlpha: 0, y: 14, scale: 0.7 }, { autoAlpha: 1, y: 0, scale: 1, stagger: 0.06, duration: 0.3, ease: "back.out(2.6)" });
      const trig = ScrollTrigger.create({ trigger: st, start: "top 85%", end: "center 45%", scrub: 0.35, animation: tl });
      return () => {
        trig.kill();
        ScrollTrigger.removeEventListener("refreshInit", draw);
      };
    },
    { scope: root },
  );

  return (
    <section ref={root} id="gia-dinh" className="sp-sec sp-band sp-family" aria-labelledby="sp-family-t">
      <div className="sp-wrap">
        <div className="sp-copy sp-copy--center">
          <h2 id="sp-family-t" className="sp-h2">
            Không chắc? <em>Một chạm là cả nhà biết.</em>
          </h2>
          <p className="sp-lead">Bác bấm “Hỏi con”. Người nhà nhận tin, trả lời bằng một nút, hoặc gọi lại ngay.</p>
        </div>

        <div ref={stage} className="sp-map">
          <svg className="sp-routes" aria-hidden="true">
            <path className="sp-route" pathLength={1} />
            <path className="sp-route sp-route--2" pathLength={1} />
          </svg>
          <div className="sp-place sp-place--home">
            <Snap src="/landing/gia-dinh-bua-com-ba-the-he.jpg" alt="Bữa cơm tối của một gia đình nhiều thế hệ ở hiên nhà" caption="Nhà ở quê" tape="hi" />
            <span className="sp-pin" aria-hidden="true" />
          </div>
          <div className="sp-place sp-place--work">
            <Snap src="/landing/van-phong-nhan-vien-tre-xem-dien-thoai.jpg" alt="Một người trẻ ở văn phòng xem điện thoại" caption="Con · văn phòng" tape="pri" />
            <span className="sp-ring" aria-hidden="true" />
          </div>
          <div className="sp-place sp-place--school">
            <Snap src="/landing/sinh-vien-khuon-vien-truong-hoa-bang-lang.jpg" alt="Sân trường mùa hoa bằng lăng" caption="Cháu · trường" tape="coral" h={579} />
          </div>
          <span className="sp-env" aria-hidden="true">
            <EnvelopeIcon />
          </span>
          <span className="sp-env sp-env--2" aria-hidden="true">
            <EnvelopeIcon />
          </span>

          <div className="sp-reply">
            <p className="sp-reply-head">Trợ lý AI SafePause</p>
            <p className="sp-reply-body">Mẹ vừa hỏi: một số lạ xưng công an, bảo chuyển tiền. Con xem giúp mẹ nhé.</p>
            <p className="sp-reply-btns">
              <span>Gọi mẹ ngay</span>
              <span>Lừa đảo, đừng chuyển</span>
              <span>Con biết việc này</span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function EnvelopeIcon() {
  return (
    <svg viewBox="0 0 40 28" width="56" height="40">
      <rect x="1" y="1" width="38" height="26" rx="4" fill="#fff8ec" stroke="#1d1622" strokeWidth="2" />
      <path d="m2 3 18 13L38 3" fill="none" stroke="#1d1622" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="20" cy="17" r="4.5" fill="var(--coral)" />
    </svg>
  );
}
