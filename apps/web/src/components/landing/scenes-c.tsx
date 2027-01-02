"use client";

// Cảnh 7 Năm món (bento) · 8 Không theo dõi + 38/40 (dải tối duy nhất, mòng két sẫm) · 9 Mật khẩu gia đình + chân trang.

import { useEffect, useId, useRef, useState } from "react";
import { Mark } from "./brand";
import { fx } from "./fx";
import { Draggable, gsap, prefersReducedMotion, ScrollTrigger, useGSAP } from "./gsap";
import { EASE, inkColors, stamp } from "./kit";

// ——— Cảnh 7 ———
// Học Poke Builder (bento có sticker, motionsites), Howdy (ô màu đậm, Awwwards SOTD), Pixel Grid Hover.

const TOOLS = [
  { key: "check", name: "Kiểm tin", text: "Dán tin, link hay ảnh chụp. Biết mức nguy hiểm và vì sao.", tone: "paper", span: "wide" },
  { key: "pause", name: "Khoảng dừng 3 giây", text: "Đang nghe số lạ mà mở app ngân hàng, máy hỏi bạn một câu. Android.", tone: "pri", span: "tall" },
  { key: "ask", name: "Hỏi người thân", text: "Một chạm gửi người nhà. Họ trả lời bằng một nút.", tone: "hi", span: "" },
  { key: "gov", name: "Đi cùng VNeID", text: "Làm thủ tục công từng bước, chỉ rõ bước nào kẻ gian hay chen vào.", tone: "lilac", span: "wide", soon: true },
  { key: "drill", name: "Diễn tập", text: "Một cuộc gọi lừa giả, có nhãn diễn tập, để cả nhà quen tay.", tone: "coral", span: "" },
];

function ToolArt({ k }: { k: string }) {
  switch (k) {
    case "check":
      return (
        <svg viewBox="0 0 120 80" className="sp-art sp-art--check" aria-hidden="true">
          <rect x="4" y="8" width="90" height="62" rx="10" className="f-paper" />
          <rect x="16" y="22" width="52" height="8" rx="4" className="f-mark" />
          <rect x="16" y="38" width="66" height="6" rx="3" className="f-ink" />
          <rect x="16" y="50" width="40" height="6" rx="3" className="f-ink" />
          <g className="lens">
            <circle cx="88" cy="46" r="16" className="s-ink" />
            <path d="m100 58 14 14" className="s-ink" />
          </g>
        </svg>
      );
    case "pause":
      return (
        <svg viewBox="0 0 120 120" className="sp-art sp-art--pause" aria-hidden="true">
          <circle cx="60" cy="60" r="46" className="track" />
          <circle cx="60" cy="60" r="46" className="ring" pathLength={1} />
          <rect x="44" y="40" width="10" height="40" rx="4" className="f-hi" />
          <rect x="66" y="40" width="10" height="40" rx="4" className="f-hi" />
        </svg>
      );
    case "ask":
      return (
        <svg viewBox="0 0 120 80" className="sp-art sp-art--ask" aria-hidden="true">
          <circle cx="34" cy="40" r="20" className="f-pri" />
          <circle cx="86" cy="40" r="20" className="f-coral" />
          <path d="M54 40h12" className="s-ink dash" />
          <path d="m62 34 6 6-6 6" className="s-ink" />
        </svg>
      );
    case "drill":
      return (
        <svg viewBox="0 0 120 80" className="sp-art sp-art--drill" aria-hidden="true">
          <circle cx="60" cy="40" r="28" className="f-paper" />
          <circle cx="60" cy="40" r="17" className="f-coral-deep" />
          <circle cx="60" cy="40" r="7" className="f-paper" />
          <path d="M60 40 96 12" className="s-ink dart" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 120 80" className="sp-art sp-art--gov" aria-hidden="true">
          <g className="steps">
            <rect x="8" y="14" width="30" height="52" rx="8" className="f-paper" />
            <rect x="45" y="14" width="30" height="52" rx="8" className="f-paper" />
            <rect x="82" y="14" width="30" height="52" rx="8" className="f-coral" />
          </g>
          <text x="23" y="48" className="t">1</text>
          <text x="60" y="48" className="t">2</text>
          <text x="97" y="48" className="t t--w">!</text>
        </svg>
      );
  }
}

export function Toolbox() {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const tiles = gsap.utils.toArray<HTMLElement>(".sp-tile", el);
      if (prefersReducedMotion()) return;
      gsap.from(el.querySelectorAll(".sp-tools .sp-h2"), { y: 30, autoAlpha: 0, duration: 0.6, ease: EASE, scrollTrigger: { trigger: el, start: "top 88%", once: true } });
      gsap.set(tiles, { autoAlpha: 0 });
      ScrollTrigger.create({
        trigger: el.querySelector(".sp-bento"),
        start: "top 90%",
        once: true,
        onEnter: () => tiles.forEach((t, i) => stamp(t, { rot: [-1.5, 1, -1, -0.8, 1.5][i], delay: i * 0.06 })),
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} className="sp-sec sp-tools" aria-labelledby="sp-tools-t">
      <div className="sp-wrap">
        <h2 id="sp-tools-t" className="sp-h2 sp-h2--center">
          Năm món, <em>đủ dùng.</em>
        </h2>
        <ul className="sp-bento">
          {TOOLS.map((t) => (
            <li key={t.key} className={`sp-tile sp-tile--${t.tone} ${t.span ? `sp-tile--${t.span}` : ""}`}>
              {t.soon ? <span className="sp-soon">Sắp có</span> : null}
              <ToolArt k={t.key} />
              <h3>{t.name}</h3>
              <p>{t.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ——— Cảnh 8 ———
// Dải tối duy nhất của trang, dùng mòng két sẫm của bộ màu thay vì đen. Học MoMoney (số nhảy), Orvante (đếm),
// Shed (chữ lớn trên nền tối). Ba biểu tượng bị dán băng keo rồi biến hình thành ổ khóa (MorphSVG).

const LOCK = "M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5V11ZM12 15v2";
const PRIVACY = [
  { from: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11a7 7 0 0 0 14 0M12 18v3", word: "Không ghi âm.", line: "Chỉ nghe khi bạn bật, ngay trên máy." },
  { from: "M4 5h16v11H9l-5 4V5ZM8 9h8M8 12h5", word: "Không đọc.", line: "Chỉ xem tin bạn tự dán vào." },
  { from: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0", word: "Không lưu số.", line: "Số điện thoại được che trước khi rời máy." },
];
const FACTS = [
  { n: "8.000+ tỷ", t: "đồng người Việt mất vì lừa đảo trực tuyến năm 2025.", src: "Bộ Công an, qua VOV 24/04/2026" },
  { n: "50%", t: "vụ có nạn nhân cao tuổi bắt đầu từ nỗi sợ liên lụy con cháu.", src: "Công an TP.HCM, qua VietnamPlus 27/03/2026" },
  { n: "32%", t: "nạn nhân đi trình báo. Thiệt hại thật còn lớn hơn số chính thức.", src: "Hiệp hội An ninh mạng quốc gia, 2025" },
];
const CAUGHT = 38;
const TOTAL = 40;
// Hai ô bỏ sót đặt rải rác cho thật, không dồn cuối.
const MISSED = new Set([13, 31]);

export function Dark() {
  const root = useRef<HTMLElement>(null);
  const num = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const icons = gsap.utils.toArray<HTMLElement>(".sp-priv-ico", el);
      const cells = gsap.utils.toArray<HTMLElement>(".sp-grid40 i", el);
      if (prefersReducedMotion()) {
        el.querySelectorAll<SVGPathElement>(".sp-priv-ico path").forEach((p) => p.setAttribute("d", LOCK));
        el.querySelectorAll(".sp-priv-ico").forEach((n) => n.classList.add("locked"));
        if (num.current) num.current.textContent = String(CAUGHT);
        return;
      }
      gsap.from(el.querySelectorAll(".sp-dark .sp-h2, .sp-priv li"), {
        y: 30,
        autoAlpha: 0,
        stagger: 0.05,
        duration: 0.6,
        ease: EASE,
        scrollTrigger: { trigger: el, start: "top 88%", once: true },
      });
      ScrollTrigger.create({
        trigger: el.querySelector(".sp-priv"),
        start: "top 88%",
        once: true,
        onEnter: () =>
          icons.forEach((ico, i) => {
            const path = ico.querySelector("path");
            const tape = ico.querySelector(".x-tape");
            gsap
              .timeline({ delay: 0.05 + i * 0.12 })
              .fromTo(tape, { scaleX: 0 }, { scaleX: 1, duration: 0.18, ease: "power3.out" })
              .to(ico, { scale: 0.82, duration: 0.1, ease: "power2.in" }, "+=0.08")
              .to(tape, { autoAlpha: 0, duration: 0.15 }, "<")
              .to(path, { morphSVG: LOCK, duration: 0.35, ease: "back.out(1.6)" })
              .add(() => ico.classList.add("locked"), "<")
              .to(ico, { scale: 1, duration: 0.6, ease: "elastic.out(1.2, 0.4)" }, "<")
              .add(() => {
                const r = ico.getBoundingClientRect();
                fx.burst(r.left + r.width / 2, r.top + r.height / 2, { count: 34, speed: 7, size: 4, colors: inkColors() });
              }, "<0.15");
          }),
      });

      gsap.set(cells, { scale: 0, autoAlpha: 0 });
      if (num.current) num.current.textContent = "0";
      ScrollTrigger.create({
        trigger: el.querySelector(".sp-grid40"),
        start: "top 90%",
        once: true,
        onEnter: () => {
          const c = { v: 0 };
          gsap
            .timeline()
            .to(cells, { scale: 1, autoAlpha: 1, duration: 0.35, ease: "back.out(3)", stagger: { each: 0.01, from: "start" } })
            .to(c, {
              v: CAUGHT,
              duration: 0.7,
              ease: "power2.out",
              onUpdate() {
                if (num.current) num.current.textContent = String(Math.round(c.v));
              },
            }, 0.2)
            .add(() => {
              const r = num.current?.getBoundingClientRect();
              if (r) fx.burst(r.left + r.width / 2, r.top + r.height / 2, { count: 60, speed: 10, size: 6, colors: inkColors() });
            });
        },
      });
      gsap.from(el.querySelectorAll(".sp-fact"), {
        y: 40,
        autoAlpha: 0,
        stagger: 0.06,
        duration: 0.6,
        ease: EASE,
        scrollTrigger: { trigger: el.querySelector(".sp-facts"), start: "top 92%", once: true },
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="rieng-tu" className="sp-sec sp-band sp-dark" aria-labelledby="sp-dark-t">
      <div className="sp-wrap">
        <h2 id="sp-dark-t" className="sp-h2 sp-h2--center">
          Bảo vệ <em>không có nghĩa là theo dõi.</em>
        </h2>
        <ul className="sp-priv">
          {PRIVACY.map((p) => (
            <li key={p.word}>
              <span className="sp-priv-ico">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={p.from} />
                </svg>
                <span className="x-tape" aria-hidden="true" />
              </span>
              <b>{p.word}</b>
              <span>{p.line}</span>
            </li>
          ))}
        </ul>
        <a className="sp-link" href="/quyen-rieng-tu">
          Đọc chính sách quyền riêng tư
        </a>

        <div className="sp-proof">
          <div className="sp-proof-num">
            <p className="sp-big">
              <span ref={num}>{CAUGHT}</span>
              <small>/{TOTAL}</small>
            </p>
            <p>
              tin lừa đảo thật được nhận ra trong bộ thử nội bộ.
              <span className="sp-src">Luật cùng AI, 87 tin thật, đo ngày 21/12/2026. Báo nhầm 6/47 tin thường. Đang thử nghiệm.</span>
            </p>
          </div>
          <div className="sp-grid40" role="img" aria-label={`${CAUGHT} trên ${TOTAL} ô sáng: số tin lừa được nhận ra`}>
            {Array.from({ length: TOTAL }, (_, i) => (
              <i key={i} className={MISSED.has(i) ? "" : "hit"} />
            ))}
          </div>
        </div>

        <ul className="sp-facts">
          {FACTS.map((f) => (
            <li key={f.n} className="sp-fact">
              <b>{f.n}</b>
              <span>{f.t}</span>
              <small>{f.src}</small>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ——— Cảnh 9 ———
// Mật khẩu gia đình: mỗi chữ rơi xuống như mảnh giấy, tạo thẻ là pháo giấy. Chữ chỉ nằm trong trình duyệt.
// Học Paper Cupboard, Storybook (motionsites).

const MAX_LEN = 32;

export function Passphrase() {
  const card = useRef<HTMLDivElement>(null);
  const tiles = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [made, setMade] = useState(false);
  const [error, setError] = useState("");
  const prevLen = useRef(0);
  const inputId = useId();
  const errId = useId();

  useEffect(() => {
    const box = tiles.current;
    if (!box) return;
    const all = box.querySelectorAll<HTMLElement>(".sp-key");
    if (text.length > prevLen.current && !prefersReducedMotion()) {
      const k = all[all.length - 1];
      if (k) {
        gsap.fromTo(
          k,
          { y: -120, rotation: gsap.utils.random(-40, 40), autoAlpha: 0 },
          {
            y: 0,
            rotation: gsap.utils.random(-6, 6),
            autoAlpha: 1,
            duration: 0.55,
            ease: "bounce.out",
            onComplete() {
              const r = k.getBoundingClientRect();
              fx.dust(r.left + r.width / 2, r.bottom, r.width, "rgba(29,22,34,0.3)");
            },
          },
        );
      }
    }
    prevLen.current = text.length;
  }, [text]);

  const make = () => {
    if (!text.trim()) {
      setError("Gõ một câu trước đã, ví dụ tên con vật nuôi hồi nhỏ.");
      return;
    }
    setError("");
    setMade(true);
    if (prefersReducedMotion()) return;
    gsap.fromTo(card.current, { rotationY: 0 }, { rotationY: 180, duration: 0.9, ease: "back.out(1.4)" });
    window.setTimeout(() => {
      const r = card.current?.getBoundingClientRect();
      if (r) fx.burst(r.left + r.width / 2, r.top + r.height / 2, { count: 220, speed: 16, size: 9, colors: inkColors() });
    }, 380);
  };
  const again = () => {
    setMade(false);
    if (!prefersReducedMotion()) gsap.to(card.current, { rotationY: 0, duration: 0.6, ease: "power3.out" });
  };
  const download = () => {
    const W = 1080;
    const H = 640;
    const cv = document.createElement("canvas");
    cv.width = W;
    cv.height = H;
    const c = cv.getContext("2d");
    if (!c) return;
    c.fillStyle = "#fff8ec";
    c.fillRect(0, 0, W, H);
    c.fillStyle = "#0f6e62";
    c.fillRect(0, 0, W, 22);
    c.fillStyle = "#0f6e62";
    c.font = '800 36px "Nunito", sans-serif';
    c.fillText("Mật khẩu nhà mình", 72, 120);
    c.fillStyle = "#1d1622";
    c.font = '900 80px "Nunito", sans-serif';
    c.fillText(text.trim(), 72, 260, W - 144);
    c.fillStyle = "#3b3540";
    c.font = `400 30px ${getComputedStyle(document.body).fontFamily}`;
    c.fillText("Ai gọi xưng là người nhà mà không nói được câu này:", 72, 390);
    c.fillText("cúp máy, gọi lại số quen.", 72, 434);
    c.fillStyle = "#0f6e62";
    c.font = '900 30px "Nunito", sans-serif';
    c.fillText("SafePause", 72, H - 72);
    cv.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "mat-khau-gia-dinh.png";
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }, "image/png");
  };

  return (
    <section className="sp-sec sp-band sp-pass" aria-labelledby="sp-pass-t">
      <div className="sp-wrap sp-split">
        <div className="sp-copy">
          <h2 id="sp-pass-t" className="sp-h2">
            Nhà mình cần <em>một mật khẩu.</em>
          </h2>
          <p className="sp-lead">Một câu chỉ người nhà biết. Ai gọi xưng là con cháu mà không nói được, cúp máy và gọi lại số quen.</p>
          <div className="sp-field">
            <label htmlFor={inputId}>Mật khẩu của nhà bạn</label>
            <input
              id={inputId}
              type="text"
              value={text}
              maxLength={MAX_LEN}
              autoComplete="off"
              spellCheck={false}
              placeholder="Ví dụ: con mèo tên Mướp"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errId : undefined}
              disabled={made}
              onChange={(e) => {
                setText(e.target.value);
                if (error) setError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") make();
              }}
            />
            {error ? (
              <p id={errId} className="sp-field-err">
                {error}
              </p>
            ) : (
              <p className="sp-field-hint">Chữ chỉ nằm trên máy bạn, không gửi đi đâu.</p>
            )}
          </div>
          <div className="sp-row">
            {made ? (
              <>
                <button type="button" className="sp-btn" onClick={download}>
                  Tải ảnh thẻ
                </button>
                <button type="button" className="sp-btn sp-btn--ghost" onClick={again}>
                  Đổi câu khác
                </button>
              </>
            ) : (
              <button type="button" className="sp-btn" onClick={make}>
                Tạo thẻ
              </button>
            )}
          </div>
        </div>
        <div className="sp-pass-stage">
          <div ref={card} className={`sp-pcard ${made ? "is-made" : ""}`}>
            <div className="sp-pcard-face sp-pcard-front">
              <span className="hl-tape" aria-hidden="true" />
              <span className="sp-pcard-label">Mật khẩu nhà mình</span>
              <div ref={tiles} className="sp-keys">
                {text.length === 0 ? (
                  <span className="sp-keys-empty">Gõ vào ô bên cạnh</span>
                ) : (
                  text.split("").map((ch, i) => (
                    <span key={i} className={ch === " " ? "sp-key is-space" : "sp-key"} aria-hidden="true">
                      {ch}
                    </span>
                  ))
                )}
              </div>
            </div>
            <div className="sp-pcard-face sp-pcard-back" aria-hidden={!made}>
              <span className="sp-pcard-label">Mật khẩu nhà mình</span>
              <p className="sp-pcard-phrase">{text.trim()}</p>
              <p className="sp-pcard-rule">Ai gọi xưng là người nhà mà không nói được câu này: cúp máy, gọi lại số quen.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// Chân trang: chữ SAFEPAUSE khổng lồ, mỗi chữ cái kéo được, thả ra thì bật về như móc khóa ở hero.
const WORD = "SAFEPAUSE".split("");

export function Footer() {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const letters = gsap.utils.toArray<HTMLElement>(".sp-giantword span", el);
      if (prefersReducedMotion()) return;
      gsap.from(letters, {
        yPercent: 120,
        rotation: (i) => (i % 2 ? 14 : -14),
        stagger: 0.03,
        duration: 0.6,
        ease: "back.out(1.6)",
        scrollTrigger: { trigger: el.querySelector(".sp-giantword"), start: "top 92%", once: true },
      });
      if (!window.matchMedia("(pointer: fine)").matches) return;
      const drags = letters.map(
        (l) =>
          Draggable.create(l, {
            type: "x,y",
            zIndexBoost: true,
            onDrag() {
              gsap.to(l, { rotation: gsap.utils.clamp(-30, 30, this.deltaX * 2), duration: 0.2 });
            },
            onRelease() {
              gsap.to(l, { x: 0, y: 0, rotation: 0, duration: 1.2, ease: "elastic.out(1, 0.35)" });
            },
          })[0],
      );
      return () => drags.forEach((d) => d.kill());
    },
    { scope: root },
  );

  return (
    <footer ref={root} className="sp-foot">
      <div className="sp-wrap sp-foot-top">
        <div>
          <p className="sp-foot-cta">
            Cài lúc này, <em>để lúc cần khỏi phải tìm.</em>
          </p>
          <a className="sp-btn sp-btn--hi" href="/cai-dat">
            Tải bản Android
          </a>
        </div>
        <nav aria-label="Liên kết chân trang" className="sp-foot-links">
          <a href="/app">Kiểm tin trên web</a>
          <a href="/tim-hieu">Tìm hiểu thêm</a>
          <a href="/gia">Cho gia đình</a>
          <a href="/to-chuc">Cho tổ chức</a>
          <a href="/quyen-rieng-tu">Quyền riêng tư</a>
        </nav>
      </div>
      <p className="sp-giantword" aria-label="SafePause">
        {WORD.map((c, i) => (
          <span key={i} aria-hidden="true">
            {c}
          </span>
        ))}
      </p>
      <div className="sp-wrap sp-foot-bottom">
        <p>
          <Mark size={18} /> SafePause · Dự án sinh viên Khoa CNTT, TDTU. Ảnh: Unsplash và Pexels.
        </p>
        <p className="sp-only-fine">Kéo thử mấy chữ ở trên ↑</p>
      </div>
    </footer>
  );
}
