"use client";

// Hero của landing SafePause. Nền đào, sân khấu mòng két (học finiam, Two26, Charmling trên Awwwards):
// mảng lớn sáng, màu đậm dồn vào một "sân khấu" bo tròn. Điện thoại là motion graphic dựng bằng DOM:
// số lạ gọi → mở app ngân hàng → màn hình vỡ thành ô pixel → lắp lại thành khoảng dừng → tin báo bay sang người con.
// Mọi tên, số ở đây đều hư cấu; số điện thoại chỉ hiện ba số cuối.

import { useEffect, useRef } from "react";
import { Mark } from "./brand";
import { Charms } from "./charms";
import { fx } from "./fx";
import { gsap, prefersReducedMotion, ScrollTrigger, shake, useGSAP } from "./gsap";
import "./hero.css";

const EASE = "cubic-bezier(0.2, 0.7, 0.2, 1)";
const COLS = 12;
const ROWS = 26;
const TAP: [number, number] = [12, 2]; // hàng, cột của nút "Chuyển tiền"
// Màu ô pha từ màu nhấn (gần ngón tay) sang màu sân khấu (xa), nên đổi bộ màu là ô đổi theo.
const PIXELS = Array.from({ length: COLS * ROWS }, (_, i) => {
  const d = Math.hypot(Math.floor(i / COLS) - TAP[0], (i % COLS) - TAP[1]) / 24;
  return `color-mix(in oklab, var(--pri) ${Math.round(Math.min(1, d) * 100)}%, var(--hi))`;
});
/** Màu hạt đọc từ biến CSS lúc bung, để khớp bộ màu đang chọn. */
function burstColors(): string[] {
  const el = document.querySelector(".hl");
  if (!el) return ["#ffffff"];
  const cs = getComputedStyle(el);
  return ["--hi", "--pri", "--coral"].map((v) => cs.getPropertyValue(v).trim()).concat("#ffffff");
}
const SCAM_LINES = [
  "“Tôi là công an phường.”",
  "“Bà liên quan một vụ án.”",
  "“Chuyển ngay để xác minh.”",
];

export function FxLayer() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    fx.attach(ref.current);
    return () => fx.detach();
  }, []);
  return <canvas ref={ref} className="hl-fx" aria-hidden="true" />;
}

function Nav({ navRef }: { navRef: React.RefObject<HTMLElement | null> }) {
  return (
    <header ref={navRef} className="hl-nav">
      <a href="#top" className="hl-logo">
        <Mark size={26} />
        <span>SafePause</span>
      </a>
      <nav aria-label="Mục chính">
        <a href="#cach-hoat-dong">Cách hoạt động</a>
        <a href="#gia-dinh">Gia đình</a>
        <a href="#rieng-tu">Quyền riêng tư</a>
      </nav>
      <a href="/cai-dat" className="hl-nav-cta">
        Tải bản Android
      </a>
    </header>
  );
}

/** Nút khối 3D: bấm là lún xuống, bung vài hạt. */
function ChunkyButton({
  children,
  href,
}: {
  children: React.ReactNode;
  href: string;
}) {
  return (
    <a
      href={href}
      className="hl-btn"
      onPointerDown={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        fx.burst(r.left + r.width / 2, r.bottom - 4, {
          count: 16,
          colors: burstColors(),
          speed: 5,
          size: 4,
          spread: Math.PI,
          angle: -Math.PI / 2,
        });
      }}
    >
      {children}
    </a>
  );
}

/** Thanh trạng thái như máy thật: giờ, tai thỏ, sóng, wifi, pin. Khi đang nghe máy, giờ nằm trong chip xanh. */
function StatusBar({ onCall = false }: { onCall?: boolean }) {
  return (
    <div className="sb">
      <span className={onCall ? "sb-time sb-time--call" : "sb-time"}>
        {onCall ? "● 04:12" : "09:14"}
      </span>
      <span className="sb-island" />
      <span className="sb-icons" aria-hidden="true">
        <svg viewBox="0 0 18 12">
          <rect x="0" y="8" width="3" height="4" rx="1" />
          <rect x="5" y="5" width="3" height="7" rx="1" />
          <rect x="10" y="2.5" width="3" height="9.5" rx="1" />
          <rect x="15" y="0" width="3" height="12" rx="1" />
        </svg>
        <svg viewBox="0 0 24 12">
          <rect x="0.5" y="0.5" width="20" height="11" rx="3.5" fill="none" stroke="currentColor" />
          <rect x="2.5" y="2.5" width="13" height="7" rx="2" />
          <rect x="21.5" y="4" width="2" height="4" rx="1" />
        </svg>
      </span>
    </div>
  );
}

const ICON_PHONE =
  "M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z";

function Icon({ d, className }: { d: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** Nút tròn của màn cuộc gọi, có nhãn ở dưới. */
function CallButton({ tone, label, data }: { tone: "no" | "yes"; label: string; data?: boolean }) {
  return (
    <span className="cbtn">
      <span className={`cbtn-dot cbtn-dot--${tone}`} {...(data ? { "data-accept": "" } : {})}>
        <Icon d={ICON_PHONE} />
      </span>
      {label}
    </span>
  );
}

function PhoneShow() {
  return (
    <div className="hl-phone-pos">
      <div className="hl-phone" data-phone>
        <div className="hl-screen">
          {/* 1. Số lạ gọi tới */}
          <div className="scr scr-call" data-scr="call">
            <StatusBar />
            <div className="scr-body">
              <p className="scr-kicker">Cuộc gọi đến</p>
              <div className="avatar-wrap">
                <span className="ring" />
                <span className="ring" />
                <span className="avatar avatar--unknown">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="8.5" r="4.2" />
                    <path d="M3.5 21c.8-4.4 4.2-7 8.5-7s7.7 2.6 8.5 7z" />
                  </svg>
                </span>
              </div>
              <p className="scr-name">Số lạ</p>
              <p className="scr-meta">••• ••• 317 · Di động</p>
              <p className="scr-chip scr-chip--warn">Chưa có trong danh bạ</p>
            </div>
            <div className="scr-foot scr-foot--call">
              <CallButton tone="no" label="Từ chối" />
              <CallButton tone="yes" label="Nghe" data />
            </div>
          </div>

          {/* 2. Đang nghe máy thì mở app ngân hàng */}
          <div className="scr scr-bank" data-scr="bank">
            <StatusBar onCall />
            <div className="scr-body scr-body--start">
              <div className="bank-head">
                <span className="bank-me">L</span>
                <span>
                  <small>Chào bác</small>
                  Lan
                </span>
              </div>
              <div className="bank-card">
                <small>Tài khoản thanh toán</small>
                <b>12.450.000 đ</b>
                <span>Ví Sen</span>
              </div>
              <div className="bank-acts">
                <span className="bank-act" data-transfer>
                  <i className="ba-1" />
                  Chuyển tiền
                </span>
                <span className="bank-act">
                  <i className="ba-2" />
                  Nạp tiền
                </span>
                <span className="bank-act">
                  <i className="ba-3" />
                  Quét mã
                </span>
              </div>
              <ul className="bank-list">
                <li>
                  <span>Tiền điện tháng 11</span>
                  <b>−412.000</b>
                </li>
                <li>
                  <span>Con chuyển</span>
                  <b className="plus">+2.000.000</b>
                </li>
                <li>
                  <span>Tiền chợ</span>
                  <b>−185.000</b>
                </li>
              </ul>
            </div>
            <div className="bank-tabs" aria-hidden="true">
              {["Trang chủ", "Lịch sử", "Thẻ", "Tôi"].map((t, i) => (
                <span key={t} className={i === 0 ? "on" : undefined}>
                  <i />
                  {t}
                </span>
              ))}
            </div>
          </div>

          {/* 3. Khoảng dừng */}
          <div className="scr scr-pause" data-scr="pause">
            <StatusBar onCall />
            <div className="scr-body">
              <svg className="pause-shield" viewBox="0 0 48 56" aria-hidden="true">
                <path d="M24 2 44 9v17c0 13-8.6 22.8-20 28C12.6 48.8 4 39 4 26V9z" />
                <path className="tick" d="M15 28l7 7 12-14" />
              </svg>
              <p className="pause-ai">Đây là trợ lý AI SafePause</p>
              <p className="pause-title">Khoan đã.</p>
              <p className="pause-body">
                Công an không yêu cầu chuyển tiền qua điện thoại. Bác hỏi con trước nhé.
              </p>
            </div>
            <div className="scr-foot">
              <span className="pause-call">
                <Icon d={ICON_PHONE} />
                Gọi cho con
              </span>
              <span className="pause-hold">
                <svg viewBox="0 0 36 36" aria-hidden="true">
                  <circle cx="18" cy="18" r="15" className="track" />
                  <circle cx="18" cy="18" r="15" className="fill" data-hold />
                </svg>
                Giữ 3 giây để tiếp tục
              </span>
            </div>
          </div>

          {/* 4. Con gọi lại */}
          <div className="scr scr-son" data-scr="son">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="son-bg" src="/landing/van-phong-nhan-vien-tre-xem-dien-thoai.jpg" alt="" />
            <StatusBar />
            <div className="scr-body">
              <p className="scr-kicker">Cuộc gọi đến</p>
              <span className="avatar avatar--son son-avatar">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/landing/van-phong-nhan-vien-tre-xem-dien-thoai.jpg" alt="" />
              </span>
              <p className="scr-name">Con trai</p>
              <p className="scr-meta">đang gọi cho bác</p>
            </div>
            <div className="scr-foot scr-foot--call">
              <CallButton tone="no" label="Để sau" />
              <CallButton tone="yes" label="Nghe" />
            </div>
          </div>

          {/* Lưới ô cho cú "tan ra rồi lắp lại", màu pha từ màu nhấn (gần ngón tay) sang màu sân khấu (xa) */}
          <div className="hl-pixels" aria-hidden="true">
            {PIXELS.map((c, i) => (
              <i key={i} style={{ background: c }} />
            ))}
          </div>
          <span className="hl-tap" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

/** Huy hiệu chữ chạy vòng tròn (học SUPERGLOW, Two26): lời hứa riêng tư quay chậm quanh logo. */
function Badge() {
  return (
    <div className="hl-badge" aria-hidden="true">
      <svg viewBox="0 0 120 120" className="hl-badge-ring">
        <defs>
          <path id="hl-badge-path" d="M60 60 m-46 0 a46 46 0 1 1 92 0 a46 46 0 1 1 -92 0" />
        </defs>
        <text>
          <textPath href="#hl-badge-path" textLength="286">
            KHÔNG NGHE LÉN • KHÔNG ĐỌC TIN • CHỈ HỎI CON •
          </textPath>
        </text>
      </svg>
      <span className="hl-badge-core">
        <Mark size={30} />
      </span>
    </div>
  );
}

/** Giấy ghi chú viết tay dán băng keo (học Pixel Bakery, mas Moments): lời nhắn ấm của người con. */
function StickyNote() {
  return (
    <p className="hl-note">
      <span className="hl-tape" aria-hidden="true" />
      Mẹ ơi, ai gọi bắt chuyển tiền thì mẹ bấm gọi con nha!
      <span className="hl-note-sign">con trai ♥</span>
    </p>
  );
}

function Sparkle({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12 7-1 11-5 12-12z" />
    </svg>
  );
}

const TICKER = [
  "Giả công an",
  "Việc nhẹ lương cao",
  "Link nhận bưu phẩm",
  "Người thân cấp cứu",
  "Cập nhật VNeID giúp",
  "Hoàn tiền đơn hàng",
];

/** Dải giấy xé chạy chữ dưới hero (học Two26 + giấy cắt dán của Pixel Bakery): các chiêu hay gặp. */
function Ticker() {
  const row = TICKER.map((t) => (
    <span key={t}>
      {t}
      <Sparkle className="hl-ticker-star" />
    </span>
  ));
  return (
    <div className="hl-ticker-wrap">
      <div className="hl-ticker">
        <p className="sr-only">Các chiêu lừa hay gặp: {TICKER.join(", ")}.</p>
        <div className="hl-ticker-track" aria-hidden="true">
          <div>{row}</div>
          <div>{row}</div>
        </div>
      </div>
    </div>
  );
}

/** Hero: thanh menu có móc khóa treo, tiêu đề, và sân khấu điện thoại tự chạy (khoảng 11 giây một vòng). */
export function Hero() {
  const root = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const q = <T extends Element = HTMLElement>(s: string) =>
        el.querySelector<T>(s);
      const qa = (s: string) => el.querySelectorAll<HTMLElement>(s);
      const show = (name: string) =>
        gsap.set(qa("[data-scr]"), {
          autoAlpha: (_, t: HTMLElement) => (t.dataset.scr === name ? 1 : 0),
        });

      if (prefersReducedMotion()) {
        show("pause");
        gsap.set(qa("[data-notif], .hl-stamp"), { autoAlpha: 1 });
        return;
      }

      // Vào trang: chữ trồi lên, sân khấu nở ra, ảnh thật rơi xuống và nảy.
      gsap
        .timeline({ defaults: { ease: EASE, duration: 0.9 } })
        .from(qa(".hl-title .ln > span"), { yPercent: 110, stagger: 0.09 })
        .from(
          qa(".hl-sub, .hl-ctas, .hl-trust"),
          { y: 24, autoAlpha: 0, stagger: 0.08 },
          "-=0.6",
        )
        .from(
          q(".hl-stage"),
          { scale: 0.9, autoAlpha: 0, borderRadius: 120, duration: 1 },
          0.1,
        )
        .from(
          q("[data-phone]"),
          { y: 140, rotation: 6, duration: 1.1, ease: "back.out(1.3)" },
          0.3,
        )
        .from(
          qa(".hl-photo"),
          {
            y: -260,
            rotation: (i) => (i ? 24 : -24),
            autoAlpha: 0,
            stagger: 0.15,
            duration: 0.9,
            ease: "back.out(1.5)",
          },
          0.55,
        )
        .from(
          qa(".hl-orb, .hl-badge, .hl-spark"),
          { scale: 0, rotation: -40, stagger: 0.07, duration: 0.7, ease: "back.out(2.5)" },
          0.7,
        )
        .from(
          q(".hl-note"),
          { y: 60, rotation: 8, autoAlpha: 0, duration: 0.8, ease: "back.out(1.8)" },
          1,
        )
        .from(
          q(".hl-ticker"),
          { yPercent: 120, rotation: 3, duration: 0.9, ease: "back.out(1.4)" },
          0.9,
        );

      // Vật trang trí trôi nhẹ.
      qa(".hl-orb, .hl-photo, .hl-spark").forEach((o, i) => {
        gsap.to(o, {
          y: i % 2 ? 10 : -10,
          rotation: i % 2 ? "+=2" : "-=2",
          duration: 2.6 + i * 0.3,
          ease: "sine.inOut",
          yoyo: true,
          repeat: -1,
          delay: 1.5,
        });
      });

      const phone = q("[data-phone]");
      const pixels = qa(".hl-pixels i");
      const tap = q(".hl-tap");
      const bubbles = qa("[data-bubble]");
      const notif = q("[data-notif]");
      const stamp = q(".hl-stamp");
      const son = q(".hl-photo--son");
      const hold = q<SVGCircleElement>("[data-hold]");

      const tapAt = (target: string) => {
        const t = q(target);
        const s = q(".hl-screen");
        if (!t || !s || !tap) return;
        const a = t.getBoundingClientRect();
        const b = s.getBoundingClientRect();
        gsap.set(tap, {
          x: a.left - b.left + a.width / 2,
          y: a.top - b.top + a.height / 2,
        });
        gsap.fromTo(
          tap,
          { scale: 0.2, autoAlpha: 0.9 },
          { scale: 2.6, autoAlpha: 0, duration: 0.55, ease: "power2.out" },
        );
      };

      const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.6, delay: 1.6 });
      tl.call(() => show("call"))
        .set(pixels, { scale: 0 })
        .set([notif, stamp], { autoAlpha: 0 })
        .set(hold, { strokeDashoffset: 94.2 })
        // Chuông reo: máy rung từng nhịp.
        .to(phone, {
          rotation: 2.5,
          duration: 0.06,
          repeat: 9,
          yoyo: true,
          ease: "none",
        })
        .to(phone, { rotation: 0, duration: 0.1 })
        .call(() => tapAt("[data-accept]"), undefined, "+=0.2");
      // Câu của kẻ gian bật ra từng câu.
      bubbles.forEach((b, i) => {
        tl.fromTo(
          b,
          { autoAlpha: 0, scale: 0.5, x: 30, rotation: 12 },
          {
            autoAlpha: 1,
            scale: 1,
            x: 0,
            rotation: Number(b.dataset.rot ?? 0),
            duration: 0.5,
            ease: "back.out(2.4)",
          },
          i === 0 ? "+=0.35" : "+=0.5",
        );
        if (phone) tl.call(() => shake(phone, 3, 0.22), undefined, "<");
      });
      // Mở app ngân hàng, bấm "Chuyển tiền".
      tl.call(() => show("bank"), undefined, "+=0.5")
        .fromTo(
          q("[data-scr=bank]"),
          { yPercent: 12 },
          { yPercent: 0, duration: 0.45, ease: EASE },
          "<",
        )
        .call(() => tapAt("[data-transfer]"), undefined, "+=0.7")
        // Máy nén nhẹ rồi bật lại; màn hình tan thành ô tỏa ra từ chỗ ngón tay chạm.
        .to(phone, { scale: 0.97, duration: 0.14, ease: "power2.out" }, "+=0.12")
        .to(phone, { scale: 1, duration: 0.6, ease: "back.out(3)" })
        .to(
          pixels,
          {
            scale: 1,
            duration: 0.34,
            ease: "back.out(2.2)",
            stagger: { grid: [ROWS, COLS], from: TAP[0] * COLS + TAP[1], amount: 0.5 },
          },
          "<",
        )
        .call(() => {
          show("pause");
          const r = phone?.getBoundingClientRect();
          if (r)
            fx.burst(r.left + r.width / 2, r.top + r.height * 0.45, {
              count: 60,
              colors: burstColors(),
              speed: 12,
              size: 6,
            });
        })
        .to(
          bubbles,
          {
            autoAlpha: 0,
            scale: 0.6,
            x: -40,
            duration: 0.3,
            stagger: 0.04,
            ease: "power2.in",
          },
          "<",
        )
        .to(
          pixels,
          {
            scale: 0,
            duration: 0.3,
            ease: "power2.in",
            stagger: { grid: [ROWS, COLS], from: "center", amount: 0.4 },
          },
          "+=0.05",
        )
        .fromTo(
          q(".pause-shield"),
          { scale: 0.3, rotation: -20 },
          { scale: 1, rotation: 0, duration: 0.6, ease: "back.out(2.6)" },
          "-=0.35",
        )
        .fromTo(
          stamp,
          { autoAlpha: 0, scale: 1.8, rotation: -14 },
          {
            autoAlpha: 1,
            scale: 1,
            rotation: -6,
            duration: 0.42,
            ease: "back.out(2.2)",
          },
          "-=0.2",
        )
        .to(
          hold,
          { strokeDashoffset: 40, duration: 1.2, ease: "none" },
          "-=0.1",
        )
        // Tin báo bay từ máy mẹ sang ảnh người con.
        .call(
          () => {
            if (!notif || !phone || !son) return;
            const p = phone.getBoundingClientRect();
            // Trên mobile ảnh người con bị ẩn: bung hạt ở chính tấm tin báo.
            const s = son.offsetParent ? son.getBoundingClientRect() : notif.getBoundingClientRect();
            const n = notif.getBoundingClientRect();
            const dx = p.left + p.width / 2 - (n.left + n.width / 2);
            const dy = p.top + p.height * 0.3 - (n.top + n.height / 2);
            gsap.set(notif, { x: dx, y: dy, scale: 0.3, autoAlpha: 0 });
            gsap.to(notif, { autoAlpha: 1, scale: 1, duration: 0.25 });
            gsap.to(notif, { x: 0, duration: 0.85, ease: "power1.inOut" });
            gsap.to(notif, {
              y: 0,
              duration: 0.85,
              ease: "back.out(1.6)",
              onComplete: () => {
                fx.burst(s.left + s.width / 2, s.top + 10, {
                  count: 40,
                  colors: burstColors(),
                  speed: 8,
                  size: 5,
                });
                gsap.fromTo(
                  son,
                  { scale: 1.08 },
                  { scale: 1, duration: 0.5, ease: "back.out(3)" },
                );
              },
            });
          },
          undefined,
          "+=0.2",
        )
        // Con gọi lại.
        .call(() => show("son"), undefined, "+=2.1")
        .fromTo(
          q(".son-avatar"),
          { scale: 0.6 },
          { scale: 1, duration: 0.5, ease: "back.out(2.5)" },
          "<",
        )
        .to(
          phone,
          { rotation: 2, duration: 0.07, repeat: 7, yoyo: true, ease: "none" },
          "+=0.2",
        )
        .to(phone, { rotation: 0, duration: 0.1 })
        .to(
          [notif, stamp],
          { autoAlpha: 0, y: "-=12", duration: 0.35, ease: "power2.in" },
          "+=1.3",
        )
        .set(notif, { y: 0 });

      // Cuộn khỏi hero thì dừng vòng lặp, quay lại thì chạy tiếp (đỡ tốn máy khi xem các cảnh dưới).
      ScrollTrigger.create({
        trigger: el,
        start: "top top",
        end: "bottom top",
        onToggle: (self) => (self.isActive ? tl.play() : tl.pause()),
      });
    },
    { scope: root },
  );

  return (
      <section ref={root} className="hl-hero" aria-labelledby="hl-title">
        <Nav navRef={navRef} />
        <Charms anchorEl={navRef} />
        <div className="hl-grid">
          <div className="hl-copy">
            <h1 id="hl-title" className="hl-title">
              <span className="ln">
                <span data-charm-gap>Khoan</span>
              </span>
              <span className="ln">
                <span>chuyển tiền.</span>
              </span>
              <span className="ln">
                <span>
                  <em>Hỏi con</em> đã.
                </span>
              </span>
            </h1>
            <p className="hl-sub">
              Đang nghe số lạ mà mở app ngân hàng, SafePause chen vào một khoảng
              dừng và báo người nhà ngay.
            </p>
            <div className="hl-ctas">
              <ChunkyButton href="/cai-dat">Tải bản Android</ChunkyButton>
              <a href="#cach-hoat-dong" className="hl-link">
                Xem cách hoạt động
              </a>
            </div>
            <ul className="hl-trust">
              <li>Không ghi âm cuộc gọi</li>
              <li>Không đọc tin nhắn</li>
              <li>Dừng được cả khi mất mạng</li>
            </ul>
          </div>

          <div className="hl-stage">
            <span className="hl-halftone" aria-hidden="true" />
            <span className="hl-orb hl-orb--2" aria-hidden="true" />
            <span className="hl-orb hl-orb--3" aria-hidden="true" />
            <StickyNote />
            <Badge />
            <Sparkle className="hl-spark hl-spark--1" />
            <Sparkle className="hl-spark hl-spark--2" />
            <Sparkle className="hl-spark hl-spark--3" />
            <figure className="hl-photo hl-photo--mom">
              <span className="hl-tape" aria-hidden="true" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/landing/cao-tuoi-co-xem-dien-thoai-ben-mam-com.jpg"
                alt="Một bác lớn tuổi đang xem điện thoại bên mâm cơm"
              />
              <figcaption>Mẹ · 09:14</figcaption>
            </figure>
            <figure className="hl-photo hl-photo--son">
              <span className="hl-tape hl-tape--teal" aria-hidden="true" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/landing/van-phong-nhan-vien-tre-xem-dien-thoai.jpg"
                alt="Người con đang làm việc ở văn phòng"
              />
              <figcaption>Con · đang họp</figcaption>
            </figure>
            {SCAM_LINES.map((t, i) => (
              <p
                key={t}
                className={`hl-bubble hl-bubble--${i}`}
                data-bubble
                data-rot={[-4, 3, -3][i]}
              >
                <span className="hl-bubble-dot" aria-hidden="true" />
                {t}
              </p>
            ))}
            <PhoneShow />
            <p className="hl-stamp">Kịp lúc!</p>
            <div className="hl-notif" data-notif>
              <p className="n-head">
                <Mark size={16} /> SafePause · vừa xong
              </p>
              <p className="n-body">
                Trợ lý AI SafePause: Mẹ đang nghe một số lạ và vừa mở app ngân
                hàng.
              </p>
              <div className="n-btns">
                <span>Gọi mẹ ngay</span>
                <span>Báo lừa đảo</span>
              </div>
            </div>
          </div>
        </div>
        <Ticker />
      </section>
  );
}
