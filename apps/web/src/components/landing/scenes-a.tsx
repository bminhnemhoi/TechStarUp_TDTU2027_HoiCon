"use client";

// Cảnh 2 Ai cũng có thể nghe máy · 3 Bạn vội và một mình · 4 Năm bước (đoạn ghim cuộn duy nhất của trang).
// Ảnh người thật chỉ dùng ảnh không lộ mặt hoặc nhóm người chung chung, nhãn là nhóm người, không gắn tên hay câu chuyện
// (theo PHOTO-CREDITS: không đặt người nhận diện được vào vai nạn nhân).

import { useRef } from "react";
import { fx } from "./fx";
import { Draggable, gsap, prefersReducedMotion, ScrollTrigger, SplitText, useGSAP } from "./gsap";
import { EASE, inkColors, Shield, Snap, stamp } from "./kit";

// ——— Cảnh 2 ———
// Học Kolibrie (ảnh và sticker xếp chồng), Print Ring (ảnh kéo được) trên motionsites, Aardvark Book Club (Awwwards).

const PEOPLE = [
  { src: "/landing/hero-ban-tay-cu-cam-dien-thoai.jpg", alt: "Đôi bàn tay người lớn tuổi cầm điện thoại", cap: "Ông bà", rot: -6, depth: 0.6 },
  { src: "/landing/sinh-vien-khuon-vien-truong-hoa-bang-lang.jpg", alt: "Hai sinh viên trong sân trường mùa hoa bằng lăng", cap: "Sinh viên", rot: 4, depth: 1.1, h: 579 },
  { src: "/landing/nguoi-tre-ca-phe-ben-cua-so-960.jpg", alt: "Một bạn trẻ nhắn tin bên cửa sổ quán cà phê", cap: "Người trẻ", rot: -3, depth: 0.8 },
  { src: "/landing/tieu-thuong-ban-vai-nghe-dien-thoai.jpg", alt: "Người bán vải thiều nghe điện thoại trên xe máy", cap: "Người bán hàng", rot: 5, depth: 1.3 },
  { src: "/landing/di-lam-quan-ca-phe-sai-gon-960.jpg", alt: "Quán cà phê tường vàng ở Sài Gòn, người ngồi làm việc", cap: "Người đi làm", rot: -4, depth: 0.9 },
];

const BAITS = [
  { t: "“Tôi là công an phường.”", tone: "pri", rot: -5 },
  { t: "“Việc nhẹ, 500k/ngày.”", tone: "coral", rot: 4 },
  { t: "“Đơn hàng của bạn bị giữ.”", tone: "hi", rot: -3 },
  { t: "“Con đang cấp cứu, mẹ ơi.”", tone: "paper", rot: 6 },
  { t: "“Cập nhật VNeID giúp bác.”", tone: "hi", rot: -6 },
  { t: "“Bạn trúng thưởng!”", tone: "coral", rot: 3 },
];

export function Anyone() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const snaps = gsap.utils.toArray<HTMLElement>(".sp-wall .sp-snap", el);
      const baits = gsap.utils.toArray<HTMLElement>(".sp-bait", el);
      const items = gsap.utils.toArray<HTMLElement>(".sp-wall-item", el);
      if (prefersReducedMotion()) return;

      gsap.set(snaps, { autoAlpha: 0 });
      gsap.set(baits, { autoAlpha: 0 });
      const tl = gsap.timeline({ paused: true });
      snaps.forEach((s, i) => {
        tl.fromTo(
          s,
          { autoAlpha: 0, y: -220, rotation: PEOPLE[i].rot + (i % 2 ? 22 : -22) },
          { autoAlpha: 1, y: 0, rotation: PEOPLE[i].rot, duration: 0.6, ease: "back.out(1.5)" },
          i * 0.06,
        );
      });
      baits.forEach((b, i) => tl.add(stamp(b, { rot: BAITS[i].rot }), 0.35 + i * 0.07));
      gsap.from(el.querySelectorAll(".sp-anyone .sp-h2, .sp-anyone .sp-lead, .sp-anyone .sp-hand"), {
        y: 30,
        autoAlpha: 0,
        stagger: 0.05,
        duration: 0.6,
        ease: EASE,
        scrollTrigger: { trigger: el, start: "top 88%", once: true },
      });
      ScrollTrigger.create({ trigger: el.querySelector(".sp-wall"), start: "top 90%", once: true, onEnter: () => tl.play() });

      // Lớp ngoài trôi theo cuộn (thị sai), lớp trong để rơi và kéo thả, nên hai chuyển động không giành nhau.
      items.forEach((it) => {
        const d = Number(it.dataset.depth ?? 1);
        gsap.fromTo(it, { y: 50 * d }, { y: -50 * d, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } });
      });

      // Kéo thả chỉ khi có chuột (trên cảm ứng, kéo là để cuộn trang).
      if (!window.matchMedia("(pointer: fine)").matches) return;
      const drags = [...snaps, ...baits].map((target) => {
        const base = () => Number(gsap.getProperty(target, "rotation"));
        let rot0 = 0;
        return Draggable.create(target, {
          type: "x,y",
          zIndexBoost: true,
          onPress() {
            rot0 = base();
            gsap.to(target, { scale: 1.06, duration: 0.2, ease: "power2.out" });
          },
          onDrag() {
            gsap.to(target, { rotation: rot0 + gsap.utils.clamp(-14, 14, this.deltaX * 1.4), duration: 0.25, ease: "power2.out" });
          },
          onRelease() {
            gsap.to(target, { x: 0, y: 0, scale: 1, rotation: rot0, duration: 1.1, ease: "elastic.out(1, 0.45)" });
          },
        })[0];
      });
      return () => drags.forEach((d) => d.kill());
    },
    { scope: root },
  );

  return (
    <section ref={root} className="sp-sec sp-anyone" aria-labelledby="sp-anyone-t">
      <div className="sp-wrap sp-anyone-grid">
        <div className="sp-copy">
          <h2 id="sp-anyone-t" className="sp-h2">
            Ai cũng có thể là <em>người nghe máy.</em>
          </h2>
          <p className="sp-lead">
            Kẻ gian đổi chiêu theo từng người: việc nhẹ cho sinh viên, đơn hàng cho người bán, “công an” cho ông bà.
          </p>
          <p className="sp-hand sp-only-fine">kéo thử mấy tấm ảnh xem ↘</p>
        </div>
        <div className="sp-wall">
          {PEOPLE.map((p, i) => (
            <div key={p.cap} className={`sp-wall-item sp-wall-item--${i}`} data-depth={p.depth}>
              <Snap src={p.src} alt={p.alt} caption={p.cap} h={p.h} tape={(["hi", "pri", "coral", "hi", "pri"] as const)[i]} />
            </div>
          ))}
          {BAITS.map((b, i) => (
            <p key={b.t} className={`sp-bait sp-bait--${b.tone} sp-bait--${i}`}>
              {b.t}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}

// ——— Cảnh 3 ———
// Học Seasoned, Two26 (chữ khổng lồ tô màu theo cuộn) trên Awwwards và Velia (bong bóng chat dồn lên) trên motionsites.

const PUSH = [
  "Đừng cúp máy.",
  "Không được nói với ai trong nhà.",
  "Chuyển ngay trong 30 phút.",
  "Đọc giúp tôi mã OTP.",
  "Đây là tài khoản an toàn.",
  "Không làm là chiều nay có lệnh bắt.",
];

export function Alone() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const bubbles = gsap.utils.toArray<HTMLElement>(".sp-push", el);
      const note = el.querySelector(".sp-alone-note");
      const timer = el.querySelector<HTMLElement>(".sp-timer b");
      const photo = el.querySelector(".sp-alone-photo");
      if (prefersReducedMotion()) {
        gsap.set(note, { autoAlpha: 1 });
        return;
      }

      // Chữ khổng lồ: từng từ sáng lên theo cuộn.
      const split = SplitText.create(el.querySelectorAll(".sp-giant .w"), { type: "words" });
      gsap.fromTo(
        split.words,
        { opacity: 0.16 },
        { opacity: 1, stagger: 0.1, ease: "none", scrollTrigger: { trigger: el.querySelector(".sp-giant"), start: "top 80%", end: "bottom 45%", scrub: true } },
      );

      gsap.set(bubbles, { autoAlpha: 0 });
      gsap.set(note, { autoAlpha: 0 });
      const left = { v: 30 * 60 };
      // Gắn vào thanh cuộn: lướt tới đâu tin dồn tới đó, không bắt người xem chờ.
      const tl = gsap.timeline();
      tl.to(left, {
        v: 30 * 60 - 41,
        duration: 2.2,
        ease: "none",
        onUpdate() {
          if (!timer) return;
          const s = Math.round(left.v);
          timer.textContent = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
        },
      });
      bubbles.forEach((b, i) => {
        tl.fromTo(
          b,
          { autoAlpha: 0, scale: 0.4, y: 30, rotation: 0 },
          { autoAlpha: 1, scale: 1, y: 0, rotation: Number(b.dataset.rot), duration: 0.45, ease: "back.out(2.2)" },
          0.1 + i * 0.3,
        );
        tl.to(photo, { x: i % 2 ? 5 : -5, duration: 0.06, yoyo: true, repeat: 1, ease: "none" }, 0.1 + i * 0.3);
      });
      tl.add(stamp(note, { rot: -4, dust: false }), "+=0.1");
      tl.add(() => {
        const r = note?.getBoundingClientRect();
        if (r) fx.burst(r.left + r.width / 2, r.top + r.height / 2, { count: 90, speed: 13, size: 7, colors: inkColors() });
      }, "<0.18");
      tl.to(
        bubbles,
        {
          x: (i) => (i % 2 ? 1 : -1) * gsap.utils.random(160, 320),
          y: () => gsap.utils.random(-140, 140),
          rotation: () => gsap.utils.random(-50, 50),
          autoAlpha: 0,
          duration: 0.7,
          ease: "power3.out",
          stagger: 0.03,
        },
        "<",
      );
      tl.to(".sp-timer", { autoAlpha: 0.35, duration: 0.3 }, "<");
      tl.fromTo(".sp-alone-after", { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.7, ease: EASE }, "<0.3");
      ScrollTrigger.create({
        trigger: el.querySelector(".sp-alone-stage"),
        start: "top 88%",
        end: "center 42%",
        scrub: 0.35,
        animation: tl,
      });
      return () => split.revert();
    },
    { scope: root },
  );

  return (
    <section ref={root} className="sp-sec sp-band sp-alone" aria-labelledby="sp-alone-t">
      <div className="sp-wrap">
        <p className="sp-kicker">Kẻ gian chỉ cần hai thứ.</p>
        <h2 id="sp-alone-t" className="sp-giant">
          <span className="w">Bạn vội.</span>
          <span className="w">
            Và bạn <em>một mình.</em>
          </span>
        </h2>

        <div className="sp-alone-stage">
          <p className="sr-only">
            Kẻ gian nói liên tục: {PUSH.join(" ")} SafePause chen vào bằng một lời nhắc: khoan, hỏi con đã.
          </p>
          <figure className="sp-alone-photo" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/landing/nen-ban-tay-dien-thoai-trong-toi-960.jpg" alt="" width={960} height={640} loading="lazy" />
            <p className="sp-timer">
              <span>Hạn chót</span> <b>30:00</b>
            </p>
          </figure>
          {PUSH.map((t, i) => (
            <p key={t} className={`sp-push sp-push--${i}`} data-rot={[-3, 4, -2, 3, -4, 2][i]} aria-hidden="true">
              <span className="dot" />
              {t}
            </p>
          ))}
          <p className="sp-alone-note" aria-hidden="true">
            <span className="hl-tape" />
            Khoan. <em>Hỏi con đã.</em>
          </p>
        </div>
        <p className="sp-alone-after">SafePause chen vào đúng lúc đó: một khoảng dừng, và một người nhà cùng nghe.</p>
      </div>
    </section>
  );
}

// ——— Cảnh 4 ———
// Đoạn ghim cuộn duy nhất: chồng 5 thẻ, cuộn tới đâu thẻ trên cùng bay đi tới đó.
// Học Card Stack và Protein Bars (motionsites), MoMoney (Awwwards).

const STEPS = [
  { n: "01", name: "Tạo tin", scam: "“Bà có tên trong đường dây rửa tiền.”", sp: "Vừa có số lạ gọi tới, SafePause hiện dòng nhắc trên màn hình." },
  { n: "02", name: "Dọa giục", scam: "“Chiều nay có lệnh bắt.”", sp: "Thấy nghi, chạm biểu tượng SafePause để được hỏi một câu." },
  { n: "03", name: "Cô lập", scam: "“Không được nói với ai. Đừng cúp máy.”", sp: "Trợ lý đưa sẵn câu để nói: “Tôi đang bận, lát tôi tự gọi lại.”" },
  { n: "04", name: "Đòi tiền", scam: "“Chuyển vào tài khoản an toàn.”", sp: "Đang nghe số lạ mà mở app ngân hàng, khoảng dừng tự bật (Android)." },
  { n: "05", name: "Lừa tiếp", scam: "“Đóng phí là lấy lại được tiền.”", sp: "Giờ vàng nhắc: đòi phí để lấy lại tiền là lừa lần hai." },
];

export function Steps() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const cards = gsap.utils.toArray<HTMLElement>(".sp-card", el);
      const ticks = gsap.utils.toArray<HTMLElement>(".sp-steps-nav li", el);
      const stickers = gsap.utils.toArray<HTMLElement>(".sp-card .sp-answer", el);
      const setActive = (k: number) => ticks.forEach((t, i) => t.classList.toggle("on", i === k));
      setActive(0);
      if (prefersReducedMotion()) return;

      const mm = gsap.matchMedia();
      mm.add("(min-width: 961px)", () => {
        // Xếp chồng: thẻ sau thấp hơn, nhỏ hơn một chút, nghiêng xen kẽ.
        const slot = (i: number) => ({ y: i * 18, scale: 1 - i * 0.045, rotation: i === 0 ? 0 : i % 2 ? 2.5 : -2.5 });
        cards.forEach((c, i) => gsap.set(c, { ...slot(i), zIndex: cards.length - i }));
        gsap.set(stickers.slice(1), { autoAlpha: 0 });

        const tl = gsap.timeline({ defaults: { ease: "power2.inOut" } });
        for (let k = 0; k < cards.length - 1; k++) {
          tl.to(cards[k], { xPercent: 115, yPercent: -55, rotation: 24, autoAlpha: 0, duration: 1, ease: "power2.in" }, k);
          for (let j = k + 1; j < cards.length; j++) tl.to(cards[j], { ...slot(j - k - 1), duration: 1 }, k);
          tl.fromTo(
            stickers[k + 1],
            { autoAlpha: 0, scale: 1.6, rotation: -16 },
            { autoAlpha: 1, scale: 1, rotation: -3, duration: 0.3, ease: "back.out(2.6)" },
            k + 0.55,
          );
        }
        ScrollTrigger.create({
          trigger: el,
          start: "top top",
          end: () => `+=${window.innerHeight * 0.75 * (cards.length - 1)}`,
          pin: true,
          scrub: 0.6,
          animation: tl,
          snap: { snapTo: 1 / (cards.length - 1), duration: { min: 0.2, max: 0.5 }, ease: "power1.inOut" },
          onUpdate: (self) => setActive(Math.round(self.progress * (cards.length - 1))),
        });
      });
      mm.add("(max-width: 960px)", () => {
        cards.forEach((c, i) =>
          gsap.from(c, {
            y: 60,
            rotation: i % 2 ? 4 : -4,
            autoAlpha: 0,
            duration: 0.5,
            ease: "back.out(1.4)",
            scrollTrigger: { trigger: c, start: "top 95%", once: true },
          }),
        );
        stickers.forEach((s) =>
          ScrollTrigger.create({ trigger: s, start: "top 92%", once: true, onEnter: () => stamp(s, { rot: -3 }) }),
        );
        gsap.set(stickers, { autoAlpha: 0 });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section ref={root} id="cach-hoat-dong" className="sp-sec sp-band sp-steps" aria-labelledby="sp-steps-t">
      <div className="sp-wrap sp-steps-grid">
        <div className="sp-copy">
          <h2 id="sp-steps-t" className="sp-h2">
            Kẻ gian đi 5 bước. <em>SafePause đỡ cả 5.</em>
          </h2>
          <ol className="sp-steps-nav">
            {STEPS.map((s) => (
              <li key={s.n}>
                <span>{s.n}</span> {s.name}
              </li>
            ))}
          </ol>
          <p className="sp-hand sp-only-wide">cuộn để lật thẻ ↓</p>
        </div>
        <ol className="sp-stack">
          {STEPS.map((s, i) => (
            <li key={s.n} className={`sp-card sp-card--${i}`}>
              <span className="sp-card-n" aria-hidden="true">
                {s.n}
              </span>
              <h3>{s.name}</h3>
              <p className="sp-card-scam">
                <span className="sr-only">Kẻ gian nói: </span>
                {s.scam}
              </p>
              <p className="sp-answer">
                <Shield className="sp-answer-ico" />
                <span>
                  <b>SafePause</b> {s.sp}
                </span>
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
