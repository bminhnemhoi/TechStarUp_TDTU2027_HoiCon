// SafePause ad — every frame is a pure function of time t (seconds). GSAP's paused timeline drives render(t).
(function () {
  const ML = "M9 14A6 6 0 0 1 15 8H24.5A3.5 3.5 0 0 1 28 11.5V54.5A3 3 0 0 1 23.6 57.1C15 52.6 9 43.2 9 31Z";
  const MR = "M55 14A6 6 0 0 0 49 8H39.5A3.5 3.5 0 0 0 36 11.5V54.5A3 3 0 0 0 40.4 57.1C49 52.6 55 43.2 55 31Z";
  const ICP = "M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // ---------- easing / interpolation ----------
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const P = (t, a, b) => cl((t - a) / (b - a));
  const L = (a, b, p) => a + (b - a) * p;
  const E = {
    lin: (x) => x,
    i2: (x) => x * x, o2: (x) => 1 - (1 - x) * (1 - x), io2: (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2),
    i3: (x) => x * x * x, o3: (x) => 1 - Math.pow(1 - x, 3), io3: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
    i4: (x) => x * x * x * x, o4: (x) => 1 - Math.pow(1 - x, 4),
    ox: (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)),
    back: (s = 1.6) => (x) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2),
  };
  const BK = E.back(1.6), BK2 = E.back(2.2);
  // keys: [[time, value, easeIntoThisKey], ...]
  function K(t, keys) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const [t1, v1, e] = keys[i], [t0, v0] = keys[i - 1];
      if (t <= t1) return v0 + (v1 - v0) * (e || E.io2)((t - t0) / (t1 - t0 || 1));
    }
    return keys[keys.length - 1][1];
  }
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, p) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(L(v, B[i], p))).join(",")})`; };
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const pend = (t, t0, A, f = 0.8, k = 1.0) => (t < t0 ? 0 : A * Math.exp(-k * (t - t0)) * Math.cos(2 * Math.PI * f * (t - t0)));
  const bump = (t, t0, d = 0.22) => { const p = P(t, t0, t0 + d); return p <= 0 || p >= 1 ? 0 : Math.sin(Math.PI * p); };

  // ---------- style helpers ----------
  const tr = (el, x = 0, y = 0, s = 1, r = 0, sy) => { el.style.transform = `translate(${x}px,${y}px) rotate(${r}deg) scale(${s}${sy !== undefined ? "," + sy : ""})`; };
  const op = (el, o) => { el.style.opacity = cl(o); };
  const bl = (el, b) => { el.style.filter = b > 0.05 ? `blur(${b.toFixed(2)}px)` : "none"; };
  // words: blur in, hold, blur out
  function words(el, t, tin, tout = 1e9, st = 0.067, d = 0.16, dy = 0) {
    const ws = el._w; const n = ws.length;
    ws.forEach((w, i) => {
      const pi = E.o3(P(t, tin + i * st, tin + i * st + d));
      const po = E.i2(P(t, tout + i * 0.025, tout + i * 0.025 + 0.2));
      const o = Math.min(pi, 1 - po);
      w.style.opacity = o;
      const b = (1 - pi) * 7 + po * 9;
      w.style.filter = b > 0.05 ? `blur(${b.toFixed(2)}px)` : "none";
      w.style.transform = dy || po ? `translate(${-po * 40}px,${(1 - pi) * dy}px)` : "";
    });
    return n;
  }
  function splitWords(el) {
    const txt = el.textContent; el.textContent = "";
    el._w = txt.split(/(\s+)/).filter((s) => s.length).reduce((a, s) => {
      if (/^\s+$/.test(s) && a.length) { a[a.length - 1].textContent += s; return a; }
      const sp = document.createElement("span"); sp.className = "w"; sp.textContent = s; el.appendChild(sp); a.push(sp); return a;
    }, []);
  }
  function mkBurst(cont, n, seed, colors) {
    const r = rng(seed), arr = [];
    for (let i = 0; i < n; i++) {
      const d = document.createElement("i"); d.className = "pt"; d.style.background = colors[i % colors.length]; d.style.opacity = 0; cont.appendChild(d);
      arr.push({ d, a: r() * Math.PI * 2, v: 160 + r() * 380, rot: r() * 720 - 360, sz: 0.6 + r() * 0.9 });
    }
    return arr;
  }
  function burst(arr, t, t0, x, y, dur = 0.75) {
    const p = P(t, t0, t0 + dur);
    arr.forEach((q) => {
      if (p <= 0 || p >= 1) { q.d.style.opacity = 0; return; }
      const e = E.o3(p);
      q.d.style.opacity = 1 - E.i2(p);
      q.d.style.transform = `translate(${x + Math.cos(q.a) * q.v * e - 6}px,${y + Math.sin(q.a) * q.v * e + 240 * p * p - 6}px) rotate(${q.rot * e}deg) scale(${q.sz})`;
    });
  }

  // ---------- phone math ----------
  const PW = 380, PH = 790;
  function placePhone(el, st) { el.style.transform = `translate(${st.x - PW / 2}px,${st.y - PH / 2}px) rotate(${st.r || 0}deg) scale(${st.s})`; }
  function scr(st, l) { const a = ((st.r || 0) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return [st.x + st.s * (l[0] * c - l[1] * s), st.y + st.s * (l[0] * s + l[1] * c)]; }
  function localOf(el) {
    let x = 0, y = 0, n = el; const w = el.offsetWidth, h = el.offsetHeight;
    while (n && !n.classList.contains("ph-scr")) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return [x + w / 2 + 10 - PW / 2, y + h / 2 + 10 - PH / 2];
  }

  // ---------- timing ----------
  const T = {
    PEEL: 2.3, RING_IN: 2.45, RING_OUT: 4.15, ST: [4.3, 4.5, 4.7], S2T: 2.95, ME2: 3.0,
    SNAP: 4.95, TAP1: 5.42, BANK: 5.5, CAM1: [5.5, 6.25], TAP2: 6.48, TF: 6.6, TYPE: [7.3, 8.3], PAN2: [8.5, 9.4], PRESS: 9.58,
    TEAR: 10.15, REASM: [10.6, 11.2], KIP: 11.4, S4T: 11.45, TAP3: 12.45, EXIT: [12.5, 13.05],
    S5IN: [12.55, 13.2], S5T: 12.9, STREAK: [13.55, 15.15], HIT: 15.15, GROW: [15.5, 16.2],
    S6IN: [16.2, 16.85], S6T: 16.35, CARD: 16.9, PUSH: [17.5, 18.2], PAN: [18.45, 19.0], SH6: [18.5, 19.22], TAP4: 19.28, FILL: [19.38, 19.95],
    S7IN: [19.95, 20.55], SH7: [20.55, 20.98], TAP5: 21.0, IRIS: [21.45, 22.05], S7T: 22.05, S7OUT: 23.7, DOT: [23.9, 24.35],
    BURST: [24.4, 24.95], CONV: [24.95, 25.55], CARD8: [25.45, 25.75], S8T: 25.6, HL: [25.95, 26.3, 26.65, 27.0], STAMP: 27.35, CARRY: [28.4, 29.15],
    TILES: [28.55, 29.35], TRACK: [31.95, 32.4], ZOOM: [32.4, 32.95],
    HERO2: 33.0, OUT10: 34.9, LOCKM: [34.95, 35.65], WM: [35.55, 35.95], SW: [35.95, 36.35, 36.75], UL: [36.95, 37.35], TAG: 36.85, CRED: 37.1,
  };

  let G = {}; // measured geometry and element refs

  function build() {
    $$("path.mkL").forEach((p) => p.setAttribute("d", ML));
    $$("path.mkR").forEach((p) => p.setAttribute("d", MR));
    $$("path.icp").forEach((p) => p.setAttribute("d", ICP));
    const tpl = $("#hero-tpl").content;
    [$("#s1-hero"), $("#s10-hero")].forEach((w) => { w.appendChild(tpl.cloneNode(true)); });
    $$("path.mkL").forEach((p) => p.setAttribute("d", ML));
    $$("path.mkR").forEach((p) => p.setAttribute("d", MR));
    // the S10 hero phone shows the Khoan da screen
    $("#s10-hero .h-phone .ph-scr").appendChild($("#pm-khoan").cloneNode(true));
    $("#s10-hero .h-phone .ph-scr #pm-khoan").removeAttribute("id");
    // marquee
    const items = ["Việc nhẹ lương cao", "Link nhận bưu phẩm", "Người thân cấp cứu", "Cập nhật VNeID giúp", "Hoàn tiền đơn hàng", "Giả công an"];
    $$(".h-marq .mi").forEach((mi) => { mi.innerHTML = [...items, ...items, ...items].map((s) => `<span>${s}</span><em>✦</em>`).join(""); });
    $$(".wb").forEach(splitWords);
    // ring: characters in two layers (behind / in front of the phone)
    const RT = "TÔI LÀ CÔNG AN ✦ CHUYỂN NGAY ✦ ĐỪNG NÓI AI ✦ CON ĐANG CẤP CỨU ✦ ";
    const chars = [...RT]; G.ringN = chars.length;
    ["#ringBack", "#ringFront"].forEach((sel, li) => {
      const rg = document.createElement("div"); rg.className = "abs"; rg.style.transformStyle = "preserve-3d"; $(sel).appendChild(rg);
      const arr = chars.map((ch, i) => {
        const s = document.createElement("span");
        s.textContent = ch; s.className = "abs";
        Object.assign(s.style, { width: "64px", height: "90px", marginLeft: "-32px", marginTop: "-45px", textAlign: "center", font: "900 70px/90px 'Mona Sans'", color: li ? "#fff8ec" : "#ffd2c2", backfaceVisibility: "visible" });
        rg.appendChild(s); return s;
      });
      G[li ? "ringF" : "ringB"] = { rg, arr };
    });
    // shards
    const r = rng(7); G.shards = [];
    for (let rI = 0; rI < 14; rI++) for (let cI = 0; cI < 8; cI++) {
      const d = document.createElement("div"); d.className = "abs";
      const lx = (cI + 0.5) * 45 - 180, ly = (rI + 0.5) * 55 - 385;
      const base = rI >= 12 ? "#a8285f" : rI >= 5 && rI <= 6 ? "#ffffff" : r() < 0.25 ? "#ffffff" : "#f1ecef";
      Object.assign(d.style, { width: "45px", height: "55px", marginLeft: "-22.5px", marginTop: "-27.5px", background: base, borderRadius: "3px" });
      $("#shards").appendChild(d);
      G.shards.push({ d, lx, ly, base, a: r() * 720 - 360, v: 260 + r() * 520, jx: r() * 200 - 100, jy: r() * 200 - 100, del: r() * 0.12 });
    }
    // S8 particles
    const r2 = rng(11); G.parts = [];
    const pc = ["#ffe15a", "#fff8ec", "#2fa392", "#ffe15a", "#ff6e4f"];
    for (let i = 0; i < 150; i++) {
      const d = document.createElement("i"); d.className = "pt"; d.style.background = pc[i % pc.length]; $("#parts").appendChild(d);
      G.parts.push({ d, a: r2() * Math.PI * 2, rr: 160 + r2() * 360, tx: r2(), ty: r2(), rot: r2() * 360, del: r2() * 0.15 });
    }
    // QR grid
    const r3 = rng(21), g = $("#qrg");
    for (let y = 0; y < 17; y++) for (let x = 0; x < 17; x++) {
      const i = document.createElement("i");
      const finder = (x < 5 && y < 5) || (x > 11 && y < 5) || (x < 5 && y > 11);
      let on = r3() < 0.48;
      if (finder) { const fx = x > 11 ? x - 12 : x, fy = y > 11 ? y - 12 : y; on = fx === 0 || fx === 4 || fy === 0 || fy === 4 || (fx >= 2 && fx <= 2 && fy >= 2 && fy <= 2); }
      i.style.background = on ? "#1d1622" : "transparent"; g.appendChild(i);
    }
    // locks
    $("#locks").innerHTML = ["Không nghe.", "Không đọc.", "Không lưu số."].map((s) => `<div><svg viewBox="0 0 48 48"><path class="shk" d="M15 22v-6a9 9 0 0 1 18 0v6" fill="none" stroke="#ffe15a" stroke-width="5" stroke-linecap="round"/><rect x="9" y="21" width="30" height="22" rx="6" fill="#ffe15a"/></svg>${s}</div>`).join("");
    // card clone into tile 6
    const cc = $("#card8").cloneNode(true); cc.removeAttribute("id"); cc.id = "card6"; $("#t6").appendChild(cc);
    $$("#card6 .hlw i").forEach((i) => (i.style.transform = "scaleX(1)"));
    // stamp lives inside the card so it travels with it
    const stp = $("#stamp8"); $("#card8").appendChild(stp); Object.assign(stp.style, { left: "auto", right: "-34px", top: "-40px" });
    const stp2 = stp.cloneNode(true); stp2.id = ""; $("#card6").appendChild(stp2); stp2.style.transform = "rotate(-8deg)";
    // bursts
    const bc = ["#ffe15a", "#ff6e4f", "#2fa392", "#fff8ec"];
    const bk = document.createElement("div"); bk.className = "full"; $("#s4").appendChild(bk);
    G.bKip = mkBurst(bk, 22, 3, bc);
    G.bHit = mkBurst($("#burstA"), 26, 5, bc);
    G.bEnd = mkBurst($("#burstB"), 30, 9, ["#ffe15a", "#ff6e4f", "#0f6e62", "#2fa392"]);
    G.bTick = mkBurst($("#burstB"), 16, 13, ["#2fb36a", "#ffe15a", "#1d1622"]);
  }

  function measure() {
    G.yes = localOf($("#pm-call .cb .yes"));
    G.tile = localOf($$("#pm-bank .bk-t")[0]);
    const amt = $("#pm-tf .tf-amt"); const a = localOf(amt); G.amtR = [a[0] + amt.offsetWidth / 2 - 30, a[1] + 46];
    G.amtC = a;
    G.conf = localOf($("#pm-tf .tf-btn"));
    G.ask = localOf($("#pm-khoan .kh-b1"));
    G.zcard = localOf($("#za-card"));
    G.zcall = localOf($("#za-call"));
    G.zcallW = $("#za-call").offsetWidth; G.zcallH = $("#za-call").offsetHeight;
    G.yes2 = localOf($("#pm2-in .cb .yes"));
    G.av2 = localOf($("#pm2-in .av"));
    // S5 string geometry
    G.me = [470, 560]; G.tu = [1450, 540]; G.bin = [960, 850];
    const q = (a, c, b) => `M${a[0]} ${a[1]} Q ${c[0]} ${c[1]} ${b[0]} ${b[1]}`;
    G.cA = [960, 880];
    $("#str-a").setAttribute("d", q(G.me, G.cA, G.tu));
    $("#str-glow").setAttribute("d", q(G.me, G.cA, G.tu));
    $("#str-b").setAttribute("d", q(G.me, [700, 930], G.bin));
    $("#str-c").setAttribute("d", q(G.tu, [1220, 930], G.bin));
    G.glowLen = $("#str-glow").getTotalLength();
    $("#str-glow").style.strokeDasharray = G.glowLen;
    // card8 size
    G.c8w = $("#card8").offsetWidth; G.c8h = $("#card8").offsetHeight;
    // tile 6 card placement
    G.t6sc = (392 - 44) / G.c8w;
    G.t6card = [974 + 196, 554 + 28 + (G.c8h * G.t6sc) / 2 + 6];
    const c6 = $("#card6"); c6.style.transformOrigin = "0 0";
    c6.style.transform = `translate(${196 - (G.c8w * G.t6sc) / 2}px,${28 + 6}px) scale(${G.t6sc})`;
    // lockup
    const sw = $$("#swap span"); G.swapW = Math.max(...sw.map((s) => s.offsetWidth));
    $("#swap").style.width = G.swapW + 10 + "px";
    G.lockW = $("#lock").offsetWidth; G.lockH = $("#lock").offsetHeight;
    G.lockX = (1920 - G.lockW) / 2; G.lockY = 470 - G.lockH / 2;
    G.markC = [G.lockX + 91, 470];
    G.swapX = G.lockX + $("#swap").offsetLeft;
    G.ulLen = $("#ulp").getTotalLength(); $("#ulp").style.strokeDasharray = G.ulLen;
    // tiles
    G.tiles = $$("#bw .tile"); G.tpos = [];
    G.tiles.forEach((el, i) => { const x = 134 + (i % 4) * 420, y = 126 + Math.floor(i / 4) * 428; G.tpos.push([x, y]); });
  }

  // ---------- state functions ----------
  function vib(t) { // ringing phone: bursts of buzz
    if (t > T.SNAP + 0.4) return 0;
    const ph = (t % 0.9) / 0.9; const env = ph < 0.45 ? Math.sin((Math.PI * ph) / 0.45) : 0;
    return 0.55 * Math.sin(2 * Math.PI * 15 * t) * env;
  }
  function pmState(t) {
    if (t < T.TEAR) {
      let x = K(t, [[0, 1330], [T.PEEL, 1330], [T.PEEL + 0.6, 1250, E.io3], [T.CAM1[0], 1250], [T.CAM1[1], 960, E.io3]]);
      let s = K(t, [[0, 0.92], [T.PEEL, 0.92], [T.PEEL + 0.6, 1.0, E.io3], [T.CAM1[0], 1.0], [T.CAM1[1], 1.55, E.io3], [T.PAN2[0], 1.55], [T.PAN2[1], 1.8, E.io2]]);
      const yBank = 540 - 1.55 * (G.tile[1] + 40), yAmt = 540 - 1.55 * G.amtC[1], yBtn = 540 - 1.8 * G.conf[1];
      let y = K(t, [[0, 548], [T.PEEL, 548], [T.PEEL + 0.6, 560, E.io3], [T.CAM1[0], 560], [T.CAM1[1], yBank, E.io3], [6.9, yBank], [7.3, yAmt, E.io2], [T.PAN2[0], yAmt], [T.PAN2[1], yBtn, E.io2]]);
      let r = K(t, [[0, -3], [T.PEEL, -3], [T.PEEL + 0.6, 0, E.io3]]) + vib(t);
      // press: tiny push down on the button
      s *= 1 - 0.015 * bump(t, T.PRESS, 0.3);
      return { x, y, s, r };
    }
    const x = K(t, [[T.TEAR, 1300], [T.EXIT[0], 1300], [T.EXIT[1], -420, E.i3]]);
    return { x, y: 545, s: 1, r: 0 };
  }
  function ptState(t) { // Tuan's phone (S6)
    const cy = 540 - 1.6 * G.zcard[1], by = 540 - 1.6 * (G.zcall[1] - 40);
    return {
      x: K(t, [[T.PUSH[0], 1240], [T.PUSH[1], 960, E.io3]]),
      y: K(t, [[T.PUSH[0], 540], [T.PUSH[1], cy, E.io3], [T.PAN[0], cy], [T.PAN[1], by, E.io2]]),
      s: K(t, [[T.S6IN[0], 0.86], [T.S6IN[1], 1.0, E.o4], [T.PUSH[0], 1.0], [T.PUSH[1], 1.6, E.io3]]) * (1 - 0.012 * bump(t, T.TAP4, 0.25)),
      r: 0,
    };
  }
  function pm2State(t) {
    return { x: 960, y: 545, s: K(t, [[T.S7IN[0], 0.86], [T.S7IN[1], 1.0, E.o4], [T.IRIS[0], 1.0], [T.IRIS[1], 1.3, E.i2]]), r: 0 };
  }

  function shieldState(t) {
    // returns {x,y,s,r,o, str:{px,py,len,ang,o}, orb}
    const H = { px: 750, py: 96, L: 150 };
    const out = { s: 1, r: 0, o: 1, orb: 0, sx: 1, ang: 0, str: null };
    if (t < T.SNAP) {
      const k = P(t, T.PEEL, T.PEEL + 0.6), ke = E.io3(k);
      const px = L(750, 1060, ke), py = L(96, -40, ke), Ln = L(150, 300, ke);
      const th = (pend(t, 0, 24, 0.8, 0.8) + pend(t, T.PEEL, 16, 0.7, 1.1) + pend(t, T.RING_OUT, 7, 0.9, 1.4)) * (Math.PI / 180);
      out.x = px + Ln * Math.sin(th); out.y = py + Ln * Math.cos(th); out.r = (-th * 180) / Math.PI * 0.4;
      out.str = { px, py, len: Ln - 46, ang: (-th * 180) / Math.PI, o: 1 };
      return out;
    }
    if (t < T.TAP1 + 0.05) {
      const th0 = (pend(T.SNAP, 0, 24, 0.8, 0.8) + pend(T.SNAP, T.PEEL, 16, 0.7, 1.1) + pend(T.SNAP, T.RING_OUT, 7, 0.9, 1.4)) * (Math.PI / 180);
      const x0 = 1060 + 300 * Math.sin(th0), y0 = -40 + 300 * Math.cos(th0);
      const tg = scr(pmState(T.TAP1), G.yes);
      const p = P(t, T.SNAP, T.TAP1);
      out.x = L(x0, tg[0], E.o2(p)); out.y = L(y0, tg[1], E.i2(p)) - 70 * Math.sin(Math.PI * p) * (1 - p);
      out.s = L(1, 0.62, E.io2(p)) * (1 - 0.18 * bump(t, T.TAP1, 0.16)); out.r = -25 * E.o2(p);
      out.str = { px: 1060, py: -40, len: (300 - 46) * (1 - E.o3(P(t, T.SNAP, T.SNAP + 0.18))), ang: (-th0 * 180) / Math.PI, o: 1 - P(t, T.SNAP, T.SNAP + 0.18) };
      return out;
    }
    if (t < T.TEAR) {
      // finger rides the phone in local coordinates
      const st = pmState(t);
      let lx = K(t, [[T.TAP1, G.yes[0]], [5.75, G.yes[0]], [6.38, G.tile[0], E.io3], [6.62, G.tile[0]], [7.05, G.amtR[0], E.io3], [T.PAN2[0], G.amtR[0]], [T.PAN2[1] + 0.05, G.conf[0], E.io2]]);
      let ly = K(t, [[T.TAP1, G.yes[1]], [5.75, G.yes[1]], [6.38, G.tile[1], E.io3], [6.62, G.tile[1]], [7.05, G.amtR[1], E.io3], [T.PAN2[0], G.amtR[1]], [T.PAN2[1] + 0.05, G.conf[1], E.io2]]);
      // little hops while the amount types
      let hop = 0; for (let k = 0; k < 8; k++) hop += bump(t, T.TYPE[0] + k * 0.13, 0.11);
      const p = scr(st, [lx, ly - hop * 8]);
      out.x = p[0]; out.y = p[1];
      const press = t >= T.PRESS ? 0.8 + 0.2 * (1 - E.o3(P(t, T.PRESS, T.PRESS + 0.08))) : 1;
      out.s = 0.62 * st.s * (1 - 0.18 * bump(t, T.TAP2, 0.16)) * (t >= T.PRESS ? 0.82 : 1) / (t >= T.PRESS ? 1 : 1);
      out.s *= press === 1 ? 1 : 1;
      out.r = -25;
      return out;
    }
    if (t < T.TAP3 + 0.05) {
      const st0 = pmState(T.TEAR - 0.001); const p0 = scr(st0, G.conf);
      const tg = scr(pmState(T.TAP3), G.ask);
      const a = P(t, T.TEAR, T.TEAR + 0.42), b = P(t, 10.6, 11.35), c = P(t, 11.85, T.TAP3);
      const A = [760, 300], Bp = [1050, 190];
      let x = L(p0[0], A[0], E.o3(a)), y = L(p0[1], A[1], E.o3(a));
      x = L(x, Bp[0], E.io2(b)); y = L(y, Bp[1], E.io2(b)) - 40 * Math.sin(Math.PI * b);
      x = L(x, tg[0], E.io3(c)); y = L(y, tg[1], E.io3(c));
      out.x = x; out.y = y;
      out.s = L(0.62 * 1.8 * 0.82, 0.9, E.o3(a)) * L(1, 0.72, E.io3(c)) * (1 - 0.18 * bump(t, T.TAP3, 0.16));
      out.r = -25 + 385 * E.o3(a) - 360 * E.io2(b) * 0 ;
      return out;
    }
    if (t < T.HIT + 0.2) {
      const p0 = scr(pmState(T.TAP3), G.ask);
      const off = K(t, [[T.S5IN[0], 620], [T.S5IN[1], 0, E.o4]]);
      out.orb = E.o2(P(t, T.TAP3 + 0.05, T.TAP3 + 0.3));
      let x, y, vx = 0, vy = 0;
      if (t < T.STREAK[0]) {
        const p = E.io2(P(t, T.TAP3 + 0.05, T.STREAK[0]));
        x = L(p0[0], G.me[0] + off, p); y = L(p0[1], G.me[1], p) - 120 * Math.sin(Math.PI * p);
      } else {
        const u = E.io2(P(t, T.STREAK[0], T.STREAK[1])); const A = G.me, C = G.cA, B = G.tu;
        x = (1 - u) * (1 - u) * A[0] + 2 * (1 - u) * u * C[0] + u * u * B[0];
        y = (1 - u) * (1 - u) * A[1] + 2 * (1 - u) * u * C[1] + u * u * B[1];
        vx = 2 * (1 - u) * (C[0] - A[0]) + 2 * u * (B[0] - C[0]); vy = 2 * (1 - u) * (C[1] - A[1]) + 2 * u * (B[1] - C[1]);
        const pr = P(t, T.STREAK[0], T.STREAK[1]); const sp = Math.sin(Math.PI * pr);
        out.ang = (Math.atan2(vy, vx) * 180) / Math.PI; out.sx = 1 + 1.4 * sp;
      }
      out.x = x; out.y = y;
      out.s = L(0.65, 0.5, E.io2(P(t, T.TAP3, T.STREAK[0]))) * (1 - E.i3(P(t, T.HIT, T.HIT + 0.18)));
      out.o = 1 - P(t, T.HIT + 0.1, T.HIT + 0.18);
      return out;
    }
    if (t < T.SH6[0]) { out.o = 0; return out; }
    if (t < T.FILL[1]) {
      const st = ptState(t); const tg = scr(st, G.zcall);
      const p = E.o3(P(t, T.SH6[0], T.SH6[1]));
      out.x = L(1560, tg[0], p); out.y = L(1260, tg[1], p);
      const g = P(t, T.FILL[0], T.FILL[0] + 0.3);
      out.s = 0.62 * st.s * (1 - 0.2 * bump(t, T.TAP4, 0.16)) * (1 + 2 * E.i2(g)); out.r = -25;
      out.o = 1 - g;
      return out;
    }
    if (t < T.S7IN[1]) { out.o = 0; return out; }
    if (t < T.TAP5 + 0.6) {
      const st = pm2State(t); const tg = scr(st, G.yes2);
      const p = P(t, T.SH7[0], T.SH7[1]);
      out.x = L(tg[0] - 80, tg[0], E.o2(p)); out.y = L(-80, tg[1], E.i2(p));
      out.s = 0.62 * (1 - 0.2 * bump(t, T.TAP5, 0.16)) * (1 - E.i3(P(t, T.TAP5 + 0.2, T.TAP5 + 0.5)));
      out.r = -25 * p; out.o = p > 0 ? 1 : 0;
      return out;
    }
    if (t < T.HERO2 + 0.15) { out.o = 0; return out; }
    // S10: hang again, then become the logo mark
    const dl = E.o4(P(t, T.HERO2 + 0.15, T.HERO2 + 0.75));
    const th = pend(t, T.HERO2 + 0.15, 30, 0.75, 0.9) * (Math.PI / 180);
    const Ln = 150 * (0.15 + 0.85 * dl);
    const hx = H.px + Ln * Math.sin(th), hy = H.py - 60 * (1 - dl) + Ln * Math.cos(th);
    const m = E.io3(P(t, T.LOCKM[0], T.LOCKM[1]));
    out.x = L(hx, G.markC[0], m); out.y = L(hy, G.markC[1], m);
    out.s = L(1, 182 / 96, m) * (1 + 0.06 * bump(t, T.LOCKM[1], 0.3));
    out.r = L((-th * 180) / Math.PI * 0.4, 0, m);
    out.o = P(t, T.HERO2 + 0.15, T.HERO2 + 0.3);
    out.str = { px: H.px, py: H.py - 60 * (1 - dl), len: Math.max(0, Ln - 46), ang: (-th * 180) / Math.PI, o: 1 - P(t, T.LOCKM[0], T.LOCKM[0] + 0.25) };
    return out;
  }

  // ---------- hero (S1 / S10) ----------
  function hero(root, t, mode) {
    // mode 1: intro + peel; mode 2: reassemble + fade out
    const q = (s) => root.querySelector(s);
    const tin = mode === 1 ? 0.12 : T.HERO2;
    const peel = mode === 1 ? E.i3(P(t, T.PEEL, T.PEEL + 0.5)) : 0;
    const fade = mode === 2 ? E.i2(P(t, T.OUT10, T.OUT10 + 0.4)) : 0;
    const arr = mode === 2 ? E.o4(P(t, T.HERO2, T.HERO2 + 0.7)) : 1;
    const blurOut = fade * 10;
    // nav
    const nav = q(".h-nav"); op(nav, (mode === 1 ? E.o2(P(t, 0, 0.3)) : arr) * (1 - peel) * (1 - fade)); tr(nav, 0, -120 * peel); bl(nav, blurOut);
    // stage: rect -> full bleed, teal -> coral
    const st = q(".h-stage");
    if (mode === 1) {
      const g = E.io3(P(t, T.PEEL, T.PEEL + 0.6));
      const ins = [L(150, 0, g), L(160, 0, g), L(140, 0, g), L(900, 0, g)];
      st.style.clipPath = `inset(${ins[0]}px ${ins[1]}px ${ins[2]}px ${ins[3]}px round ${L(56, 0, g)}px)`;
      st.style.backgroundColor = mix("#0f6e62", "#ff6e4f", E.io2(P(t, T.PEEL + 0.1, T.PEEL + 0.6)));
    } else {
      const s = L(0.9, 1, arr);
      st.style.clipPath = `inset(${150 - (1 - s) * 400}px ${160 - (1 - s) * 400}px ${140 - (1 - s) * 400}px ${900 - (1 - s) * 400}px round 56px)`;
      op(st, arr * (1 - fade));
    }
    // headline + copy
    const lines = [q(".hl1"), q(".hl2"), ...root.querySelectorAll(".hl3 .wb")];
    let k = 0;
    lines.forEach((el) => { el._w.forEach((w, i) => {
      const t0 = tin + 0.07 * k++;
      const pi = E.o3(P(t, t0, t0 + 0.18));
      const pe = mode === 1 ? E.i3(P(t, T.PEEL + 0.02 * k, T.PEEL + 0.02 * k + 0.42)) : 0;
      w.style.opacity = Math.min(pi, 1 - fade) * (1 - pe * 0.6);
      w.style.transform = `translate(${-900 * pe}px,0)`;
      const b = (1 - pi) * 7 + pe * 14 + blurOut; w.style.filter = b > 0.05 ? `blur(${b}px)` : "none";
    }); });
    const hlb = q(".h-title .hl"); hlb.style.transform = `scaleX(${E.o3(P(t, tin + 0.55, tin + 0.85))})`;
    const sub = q(".h-sub"); words(sub, t, tin + 0.45, mode === 1 ? T.PEEL : T.OUT10 - 0.35, 0.03, 0.16);
    sub.style.transform = `translate(${-900 * peel}px,0)`;
    const bt = q(".h-btns"); const pb = E.o3(P(t, tin + 0.7, tin + 1.0));
    op(bt, pb * (1 - peel) * (1 - fade)); tr(bt, -900 * peel, 20 * (1 - pb)); bl(bt, blurOut + peel * 10);
    // polaroids + note
    const drop = (el, t0, x, y, r, fx, fy, fr) => {
      const p = mode === 1 ? E.o4(P(t, t0, t0 + 0.6)) : arr;
      const pr = mode === 1 ? 0 : E.o3(P(t, t0 - T.HERO2 + T.HERO2, t0 + 0.5));
      const pp = mode === 1 ? p : pr;
      const e = peel;
      tr(el, x + fx * e, y - 90 * (1 - pp) + fy * e, mode === 2 ? L(1.08, 1, pp) : 1, r + (1 - pp) * 8 + fr * e);
      op(el, Math.min(pp * 1.5, 1) * (1 - fade)); bl(el, blurOut + e * 6);
    };
    drop(q(".h-me"), tin + 0.2, 930, 190, -8, -1300, -500, -50);
    drop(q(".h-con"), tin + 0.35, 1560, 650, 6, 900, 700, 40);
    drop(q(".h-note"), tin + 0.5, 950, 700, -4, -600, 900, -30);
    // tags swing
    const tag = (el, px, th0, f, del) => {
      const th = pend(t, mode === 1 ? 0 : T.HERO2, th0, f, 0.9) + (mode === 1 ? pend(t, T.PEEL, 12, f, 1.2) : 0);
      const dropY = mode === 1 ? 0 : -260 * (1 - E.o4(P(t, T.HERO2 + del, T.HERO2 + del + 0.6)));
      tr(el, px, 96 - 520 * peel + dropY, 1, -th); op(el, 1 - fade); bl(el, blurOut);
    };
    tag(q(".h-t1"), 640, 20, 0.85, 0.05); tag(q(".h-t2"), 860, -18, 0.95, 0.12);
    // marquee: scrolls, then lifts and becomes the ring
    const mq = q(".h-marq"), mi = q(".h-marq .mi");
    mi.style.transform = `translate(${-((t * 110) % (mi.scrollWidth / 3))}px,0)`;
    const lift = mode === 1 ? E.i2(P(t, T.PEEL, T.PEEL + 0.4)) : 0;
    mq.style.transform = `translate(0,${-260 * lift}px) rotate(${-1.6 - 6 * lift}deg) scale(1,${1 - 0.6 * lift})`;
    op(mq, (mode === 2 ? arr : 1) * (1 - lift) * (1 - fade)); bl(mq, lift * 8 + blurOut);
    // S10 phone
    const hp = q(".h-phone");
    if (mode === 1) op(hp, 0);
    else { placePhone(hp, { x: 1330, y: 548, s: L(0.84, 0.92, arr), r: -3 }); op(hp, arr * (1 - fade)); bl(hp, blurOut); }
  }

  // ---------- render ----------
  const els = {};
  function render(t) {
    // ===== S1 hero
    hero($("#s1-hero"), t, 1);

    // ===== mom phone
    const st = pmState(t);
    const pm = els.pm; placePhone(pm, st);
    const frameO = t < T.TEAR ? 1 : t < T.REASM[0] + 0.3 ? 0 : E.o2(P(t, T.REASM[0] + 0.3, T.REASM[1]));
    op(pm, frameO);
    pm.style.background = t >= T.TEAR && t < T.REASM[1] ? "transparent" : "";
    const sc = { call: t < T.BANK, bank: t >= T.BANK && t < T.TF, tf: t >= T.TF && t < T.TEAR, kh: t >= T.REASM[1] - 0.02 };
    const bIn = E.o3(P(t, T.BANK, T.BANK + 0.35)), tIn = E.o3(P(t, T.TF, T.TF + 0.3));
    op(els.call, sc.call ? 1 : 0);
    op(els.bank, sc.bank ? 1 : 0); tr(els.bank, 0, 70 * (1 - bIn));
    op(els.tf, sc.tf ? 1 : 0); tr(els.tf, 80 * (1 - tIn), 0);
    op(els.kh, sc.kh ? 1 : 0);
    // timer pill
    const secs = 252 + Math.floor(Math.max(0, t - T.BANK));
    els.timers.forEach((e) => (e.textContent = `● 0${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`));
    // amount typing
    const steps = ["0", "5", "50", "500", "5.000", "50.000", "500.000", "5.000.000", "50.000.000"];
    els.amt.textContent = steps[Math.min(8, Math.max(0, Math.floor((t - T.TYPE[0]) / 0.125) + 1))];
    els.cur.style.opacity = t < T.PRESS ? (Math.floor(t * 2.5) % 2 ? 1 : 0.15) : 0;
    // khoan ring life
    els.khring.style.strokeDashoffset = 88 - 30 * E.io2(P(t, 11.6, 12.3));

    // ===== ring of scam words (S1 -> S2)
    const ro = E.o2(P(t, T.RING_IN, T.RING_IN + 0.45)) * (1 - E.i2(P(t, T.RING_OUT, T.RING_OUT + 0.3)));
    const R = L(560, 60, E.i3(P(t, T.RING_OUT, T.RING_OUT + 0.3))) * L(0.7, 1, E.o3(P(t, T.RING_IN, T.RING_IN + 0.6)));
    const rot = t * 38;
    [els.ringB, els.ringF].forEach((ly, li) => {
      ly.rg.style.transform = `translate(${st.x}px,${st.y}px) rotateX(-13deg) rotateZ(-8deg) rotateY(${-rot}deg)`;
      ly.arr.forEach((s, i) => {
        const a = (i / G.ringN) * 360;
        const c = Math.cos(((a - rot) * Math.PI) / 180);
        const vis = li ? (c > 0 ? 0.35 + 0.65 * c : 0) : c <= 0 ? 0.45 : 0;
        s.style.opacity = ro * vis;
        s.style.transform = `rotateY(${a}deg) translateZ(${R}px)`;
      });
    });

    // ===== S2
    const out2 = E.i3(P(t, T.CAM1[0], T.CAM1[0] + 0.55));
    const s2t = $("#s2-t"); $$(".wb", s2t).forEach((w, i) => words(w, t, T.S2T + i * 0.2, 1e9));
    tr(s2t, -1300 * out2, 0); bl(s2t, out2 * 10);
    const me2 = $("#s2-me"); const pm2p = E.o4(P(t, T.ME2, T.ME2 + 0.6));
    tr(me2, L(-420, 190, pm2p) - 1300 * out2, 720 + 20 * Math.sin(Math.PI * pm2p), 1, L(-24, -6, pm2p)); bl(me2, out2 * 10);
    [["#st1", 1470, 190, 6], ["#st2", 1490, 470, -4], ["#st3", 1460, 740, 3]].forEach(([id, x, y, r], i) => {
      const el = $(id); const p = P(t, T.ST[i], T.ST[i] + 0.22);
      const s = p <= 0 ? 0 : L(1.7, 1, E.o4(p)) * (1 + 0.05 * bump(t, T.ST[i] + 0.2, 0.18));
      tr(el, x - 1300 * E.i3(P(t, T.CAM1[0] + 0.05 * i, T.CAM1[0] + 0.05 * i + 0.55)), y, s, r + (1 - E.o4(p)) * 12);
      op(el, p > 0 ? 1 : 0); bl(el, (1 - E.o4(p)) * 6 + out2 * 10);
    });
    // phone reacts to sticker slaps
    let slap = 0; T.ST.forEach((s) => (slap += bump(t, s + 0.18, 0.2)));
    if (slap) { st.r += slap * 2.2 * Math.sin(t * 90); placePhone(pm, st); }
    $("#s2-gr").style.backgroundColor = mix("#ff6e4f", "#e5513a", E.io2(P(t, 6.2, 9.4)));
    // the hero stage itself grows into the coral world; S2's own ground only takes over once that morph has landed
    op($("#s2-gr"), t >= T.PEEL + 0.6 ? 1 : 0);
    $$("#s2 > .grain").forEach((g) => op(g, t >= T.PEEL + 0.6 ? 0.1 : 0));

    // ===== S4 tear + khoan
    const g4 = $("#s4-gr"); const ir = E.o3(P(t, T.TEAR, T.TEAR + 0.35)) * 1400;
    g4.style.clipPath = `circle(${ir}px at 960px 540px)`;
    const stA = pmState(T.TEAR - 0.001), stB = pmState(T.REASM[1]);
    G.shards.forEach((q) => {
      if (t < T.TEAR || t >= T.REASM[1] + 0.03) { q.d.style.opacity = 0; return; }
      const a0 = scr(stA, [q.lx, q.ly]), b0 = scr(stB, [q.lx, q.ly]);
      const dx = a0[0] - 960, dy = a0[1] - 540, dn = Math.hypot(dx, dy) || 1;
      const p1 = E.o3(P(t, T.TEAR + q.del * 0.3, T.REASM[0]));
      const p2 = E.io3(P(t, T.REASM[0] + q.del, T.REASM[1]));
      const fx = a0[0] + (dx / dn) * q.v * p1 + q.jx * p1, fy = a0[1] + (dy / dn) * q.v * p1 + q.jy * p1 + 120 * p1 * p1;
      const x = L(fx, b0[0], p2), y = L(fy, b0[1], p2);
      const s = L(L(stA.s, 1.25, p1), 1, p2);
      tr(q.d, x, y, s, q.a * p1 * (1 - p2));
      q.d.style.opacity = 1;
      q.d.style.background = mix(q.base.length === 7 ? q.base : "#f1ecef", "#ffe15a", E.io2(P(t, 10.35, 10.75)));
    });
    const s4t = $("#s4-t"); const out4 = E.i3(P(t, T.EXIT[0], T.EXIT[0] + 0.5));
    $$(".wb", s4t).forEach((w, i) => words(w, t, T.S4T + i * 0.22, 1e9));
    tr(s4t, -1400 * out4, 0); bl(s4t, out4 * 10);
    const kip = $("#kip"); const kp = P(t, T.KIP, T.KIP + 0.2);
    tr(kip, 1395 - 1400 * out4, 96, kp <= 0 ? 0 : L(1.9, 1, E.o4(kp)), -10 + (1 - E.o4(kp)) * 14); op(kip, kp > 0 ? 1 : 0);
    burst(G.bKip, t, T.KIP + 0.15, 1510, 130);
    if (t >= T.KIP + 0.15 && t < T.KIP + 0.4) { const sh = bump(t, T.KIP + 0.15, 0.25); st.x += sh * 7 * Math.sin(t * 120); placePhone(pm, st); }

    // ===== S5
    const iris5 = E.o3(P(t, T.TAP3 + 0.03, T.TAP3 + 0.5)) * 2300;
    const ask = scr(pmState(T.TAP3), G.ask);
    $("#s5-gr").style.clipPath = `circle(${iris5}px at ${ask[0]}px ${ask[1]}px)`;
    const off5 = K(t, [[T.S5IN[0], 620], [T.S5IN[1], 0, E.o4]]);
    const gr = E.i2(P(t, T.GROW[0], T.GROW[1]));
    const fadeOthers = E.o2(P(t, T.GROW[0], T.GROW[0] + 0.3));
    const w5 = $("#s5-w"); tr(w5, off5, 0);
    $$("svg path", w5).forEach((p) => { p.style.opacity = 1 - fadeOthers; });
    const glowP = E.io2(P(t, T.STREAK[0], T.STREAK[1]));
    $("#str-glow").style.strokeDashoffset = G.glowLen * (1 - glowP);
    const pola = (el, c, w, h, r, del, extra = 0) => {
      const p = E.o4(P(t, T.S5IN[0] + del, T.S5IN[1] + del));
      tr(el, c[0] - w / 2 + 300 * (1 - p), c[1] - h / 2, 1 + extra, r + 10 * (1 - p)); op(el, p);
    };
    const hit = bump(t, T.HIT, 0.3);
    pola($("#p-me"), G.me, 300, 360, -5, 0); bl($("#p-me"), fadeOthers * 10); op($("#p-me"), 1 - fadeOthers);
    pola($("#p-bin"), G.bin, 250, 290, -2, 0.08); bl($("#p-bin"), fadeOthers * 10); op($("#p-bin"), Math.min(E.o4(P(t, T.S5IN[0] + 0.08, T.S5IN[1] + 0.08)), 1 - fadeOthers));
    // Tuan grows into the next world
    const tu = $("#p-tuan"); const pt0 = E.o4(P(t, T.S5IN[0] + 0.04, T.S5IN[1] + 0.04));
    const cx = L(G.tu[0], 960 - off5, gr), cy = L(G.tu[1], 540, gr);
    tr(tu, cx - 150 + 300 * (1 - pt0), cy - 180, (1 + 0.07 * hit) * L(1, 7.5, gr), L(4 + 10 * (1 - pt0), 0, gr)); op(tu, pt0);
    const s5t = $("#s5-t"); $$(".wb", s5t).forEach((w, i) => words(w, t, T.S5T + i * 0.35, T.GROW[0]));
    op($("#s5-av"), E.o3(P(t, T.S5T + 0.25, T.S5T + 0.5)) * (1 - fadeOthers)); bl($("#s5-av"), (1 - E.o3(P(t, T.S5T + 0.25, T.S5T + 0.5))) * 6 + fadeOthers * 9);
    burst(G.bHit, t, T.HIT, G.tu[0], G.tu[1]);

    // ===== S6
    const pts = ptState(t); placePhone(els.pt, pts);
    // Tuan's photo fills the frame; the Zalo world opens out of its centre
    const ir6 = E.o3(P(t, 16.2, 16.75));
    $("#s6").style.clipPath = ir6 >= 1 ? "none" : `circle(${ir6 * 1150}px at 960px 540px)`;
    bl(els.pt, (1 - E.o3(P(t, T.S6IN[0], T.S6IN[0] + 0.3))) * 8);
    const s6t = $("#s6-t"); $$(".wb", s6t).forEach((w, i) => words(w, t, T.S6T + i * 0.2, T.PUSH[0]));
    const card = $("#za-card"); const cp = P(t, T.CARD, T.CARD + 0.4);
    tr(card, 0, 40 * (1 - E.o4(cp)), cp <= 0 ? 0.9 : L(0.9, 1, BK(cp))); op(card, E.o2(cp));
    card.style.transformOrigin = "0 100%";
    // the call button grows into the next world
    const fl = E.i2(P(t, T.FILL[0], T.FILL[1]));
    if (t >= T.FILL[0]) {
      const c = scr(ptState(T.FILL[0]), G.zcall); const hw = (G.zcallW * 1.6) / 2, hh = (G.zcallH * 1.6) / 2;
      const ins = [L(c[1] - hh, 0, fl), L(1920 - c[0] - hw, 0, fl), L(1080 - c[1] - hh, 0, fl), L(c[0] - hw, 0, fl)];
      $("#s6-fill").style.clipPath = `inset(${ins[0]}px ${ins[1]}px ${ins[2]}px ${ins[3]}px round ${L(19, 0, fl)}px)`; op($("#s6-fill"), 1);
    } else op($("#s6-fill"), 0);
    $("#za-call").style.transform = `scale(${1 - 0.05 * bump(t, T.TAP4, 0.2)})`;

    // ===== S7
    const p2 = pm2State(t); placePhone(els.pm2, p2); bl(els.pm2, (1 - E.o3(P(t, T.S7IN[0], T.S7IN[0] + 0.3))) * 8);
    const conn = t >= T.TAP5 + 0.06;
    $("#pm2-sub").textContent = conn ? `Đang nói chuyện · 00:0${Math.min(9, Math.floor(t - T.TAP5) + 1)}` : "Con trai · đang gọi…";
    op($("#pm2-cbs"), 1 - E.o2(P(t, T.TAP5 + 0.06, T.TAP5 + 0.25)));
    const okp = P(t, T.TAP5 + 0.12, T.TAP5 + 0.4); op($("#pm2-ok"), okp > 0 ? 1 : 0); tr($("#pm2-ok"), 0, 0, okp <= 0 ? 0 : BK2(okp));
    const ph = $("#s7-photo"); const ipr = E.io3(P(t, T.IRIS[0], T.IRIS[1]));
    const avc = scr(pm2State(T.IRIS[0]), G.av2);
    const dotp = E.i3(P(t, T.DOT[0], T.DOT[1]));
    const rad = t < T.DOT[0] ? ipr * 1350 : L(1350, 20, dotp);
    const ccx = t < T.DOT[0] ? avc[0] : L(960, 960, dotp), ccy = t < T.DOT[0] ? avc[1] : L(540, 540, dotp);
    ph.style.clipPath = `circle(${rad}px at ${t < T.DOT[0] ? avc[0] : 960}px ${t < T.DOT[0] ? avc[1] : 540}px)`;
    op(ph, ipr > 0 ? 1 : 0);
    $("#s7-kb").style.transform = `translate(${-50 * P(t, T.IRIS[0], T.DOT[0])}px,0) scale(${L(1.06, 1, E.o3(ipr))})`;
    op($("#s7-dot"), E.i2(P(t, T.DOT[0] + 0.15, T.DOT[1])));
    $("#s7 > .full").style.backgroundColor = t > T.S7OUT ? "#0e3a30" : "#ffd6c2";
    const s7t = $("#s7-t"); $$(".wb", s7t).forEach((w, i) => words(w, t, T.S7T + i * 0.3, T.S7OUT));

    // ===== S8
    const d8 = $("#dot8"); tr(d8, 960, 540, 1 - E.i2(P(t, T.BURST[0], T.BURST[0] + 0.12))); op(d8, t < T.BURST[0] + 0.12 ? 1 : 0);
    const c8x = 1255, c8y = 560;
    G.parts.forEach((q) => {
      const pa = E.o3(P(t, T.BURST[0] + q.del * 0.4, T.BURST[1]));
      const pb = E.io3(P(t, T.CONV[0] + q.del, T.CONV[1] + q.del * 0.5));
      const fx = 960 + Math.cos(q.a) * q.rr * pa, fy = 540 + Math.sin(q.a) * q.rr * pa;
      const txp = c8x - G.c8w / 2 + 20 + q.tx * (G.c8w - 40), typ = c8y - G.c8h / 2 + 20 + q.ty * (G.c8h - 40);
      tr(q.d, L(fx, txp, pb) - 6, L(fy, typ, pb) - 6, L(1, 0.7, pb), q.rot * pa * (1 - pb));
      q.d.style.opacity = t < T.BURST[0] ? 0 : 1 - E.o2(P(t, T.CARD8[0], T.CARD8[1]));
    });
    const c8 = $("#card8"); const ci = E.o3(P(t, T.CARD8[0], T.CARD8[1]));
    const carry = E.io3(P(t, T.CARRY[0], T.CARRY[1]));
    let shake = 0; if (t > T.STAMP + 0.12) shake = bump(t, T.STAMP + 0.12, 0.3) * Math.sin(t * 110) * 8;
    const cs = L(L(0.96, 1, ci), G.t6sc, carry);
    const ccx8 = L(c8x, G.t6card[0], carry), ccy8 = L(c8y, G.t6card[1], carry);
    c8.style.transformOrigin = "50% 50%";
    tr(c8, ccx8 - G.c8w / 2 + shake, ccy8 - G.c8h / 2, cs); op(c8, ci);
    $$("#card8 .hlw i").forEach((i, k) => (i.style.transform = `scaleX(${E.io2(P(t, T.HL[k], T.HL[k] + 0.32))})`));
    const notes = $("#notes8"); tr(notes, 895, c8y + G.c8h / 2 + 34);
    $$("#notes8 div").forEach((d, k) => { const p = E.o3(P(t, T.HL[k + 1] + 0.1, T.HL[k + 1] + 0.35)); d.style.opacity = p * (1 - E.o2(P(t, T.CARRY[0] - 0.1, T.CARRY[0] + 0.15))); d.style.transform = `translate(${-20 * (1 - p)}px,0)`; });
    const stp = $("#stamp8"); const sp = P(t, T.STAMP, T.STAMP + 0.2);
    stp.style.transform = `rotate(${-8 + (1 - E.o4(sp)) * -10}deg) scale(${sp <= 0 ? 0 : L(2.2, 1, E.o4(sp))})`; op(stp, sp > 0 ? 1 : 0);
    const s8t = $("#s8-t"); $$(".wb", s8t).forEach((w, i) => words(w, t, T.S8T + i * 0.25, T.CARRY[0] - 0.05));
    op($("#s8-gr"), t < T.CARRY[0] ? 1 : 0);

    // ===== S9 bento
    const shr = E.io3(P(t, T.CARRY[0], T.CARRY[1]));
    const t6 = G.tpos[6];
    $("#s8-shrink").style.clipPath = `inset(${L(0, t6[1], shr)}px ${L(0, 1920 - t6[0] - 392, shr)}px ${L(0, 1080 - t6[1] - 400, shr)}px ${L(0, t6[0], shr)}px round ${L(0, 28, shr)}px)`;
    op($("#s8-shrink"), t < T.CARRY[1] ? 1 : 0);
    op($("#card6"), t >= T.CARRY[1] ? 1 : 0);
    G.tiles.forEach((el, i) => {
      const [x, y] = G.tpos[i];
      if (i === 6) { tr(el, x, y); op(el, t >= T.CARRY[1] - 0.02 ? 1 : 0); return; }
      const d = Math.hypot(x - t6[0], y - t6[1]) / 1400;
      const p = E.o4(P(t, T.TILES[0] + d * 0.5, T.TILES[0] + d * 0.5 + 0.5));
      tr(el, x, y + 70 * (1 - p), L(0.88, 1, p)); op(el, p);
    });
    // tile life
    $("#las").style.transform = `translateY(${8 + 176 * E.io2(P(t, 29.4, 30.1))}px)`; op($("#las"), t < 30.15 ? 1 : 0);
    const pj = BK(P(t, 30.1, 30.45));
    $("#pa").style.transform = `translateX(${L(-70, -8, pj)}px)`; $("#pb").style.transform = `translateX(${L(70, 8, pj)}px)`;
    const okc = P(t, 30.45, 30.7); $("#okc").style.transform = `scale(${okc <= 0 ? 0 : BK2(okc)})`;
    const m1 = E.o4(P(t, 29.35, 29.8)); tr($("#mini1"), 0, 30 * (1 - m1)); const mc = P(t, 29.75, 30.0); $("#mini1c").style.transform = `scale(${mc <= 0 ? 0 : BK2(mc)})`;
    const bm = $("#bigmk"); const sq = bump(t, 29.8, 0.3) + bump(t, 31.0, 0.3);
    const zf = E.i2(P(t, T.ZOOM[0], T.ZOOM[0] + 0.25));
    bm.style.transform = `scale(${1 + 0.08 * sq},${1 - 0.08 * sq})`; op(bm, 1 - zf);
    $$("#t2 .lb")[0].style.opacity = 1 - zf;
    const zm = P(t, 29.9, 30.3); tr($("#zmini"), 0, 40 * (1 - E.o4(zm)), zm <= 0 ? 0.9 : L(0.9, 1, BK(zm))); op($("#zmini"), E.o2(zm));
    const r3p = E.lin(P(t, 29.6, 31.4)); $("#r3").style.strokeDashoffset = 264 * (1 - r3p); $("#r3n").textContent = String(Math.min(3, 1 + Math.floor(r3p * 3)));
    $("#r3").style.stroke = r3p >= 1 ? "#0f6e62" : "#1d1622";
    const tk = P(t, 30.6, 30.85); $("#tick5").style.transform = `scale(${tk <= 0 ? 0 : BK2(tk)})`;
    $$("#locks div").forEach((d, k) => { const p = E.o3(P(t, 30.0 + k * 0.25, 30.3 + k * 0.25)); d.style.opacity = p; d.style.transform = `translateX(${-24 * (1 - p)}px)`;
      d.querySelector(".shk").style.transform = `translateY(${-7 * (1 - E.o4(P(t, 30.25 + k * 0.25, 30.45 + k * 0.25)))}px)`; });
    // camera: track to tile 2, then zoom through it
    const F = [134 + 2 * 420 + 196, 126 + 270];
    const tk2 = E.io2(P(t, T.TRACK[0], T.TRACK[1]));
    let bs = L(1, 1.12, tk2); const pos = [L(F[0], 960, tk2), L(F[1], 540, tk2)];
    bs *= L(1, 9, E.i3(P(t, T.ZOOM[0], T.ZOOM[1])));
    $("#bw").style.transform = `translate(${pos[0] - bs * F[0]}px,${pos[1] - bs * F[1]}px) scale(${bs})`;

    // ===== S10
    hero($("#s10-hero"), t, 2);
    const lock = $("#lock"); tr(lock, G.lockX, G.lockY);
    const wm = $("#wm"); const wp = E.o3(P(t, T.WM[0], T.WM[1]));
    wm.style.clipPath = `inset(-20px ${100 - wp * 100}% -20px -20px)`; wm.style.transform = `translateX(${-24 * (1 - wp)}px)`; bl(wm, (1 - wp) * 6);
    $$("#swap span").forEach((s, k) => {
      const ti = T.SW[k], to = T.SW[k + 1];
      const pi = E.o4(P(t, ti, ti + 0.3)), po = to ? E.i2(P(t, to, to + 0.22)) : 0;
      s.style.transform = `translateY(${110 * (1 - pi) - 110 * po}px)`;
      s.style.opacity = Math.min(pi, 1 - po);
      const b = (1 - pi) * 8 + po * 8; s.style.filter = b > 0.05 ? `blur(${b}px)` : "none";
    });
    const ul = $("#ul"); tr(ul, G.swapX - 6, G.lockY + G.lockH - 18);
    $("#ulp").style.strokeDashoffset = G.ulLen * (1 - E.io2(P(t, T.UL[0], T.UL[1])));
    const tg = $("#tagl"); tg.style.top = G.lockY + G.lockH + 70 + "px"; words(tg, t, T.TAG, 1e9, 0.08, 0.2);
    op($("#credit"), E.o2(P(t, T.CRED, T.CRED + 0.4)));
    burst(G.bEnd, t, T.LOCKM[1] - 0.02, G.markC[0], G.markC[1], 0.9);

    // ===== shield carrier
    const sh = shieldState(t);
    const c = els.shc;
    c.style.transform = `translate(${sh.x}px,${sh.y}px) rotate(${sh.ang || 0}deg) scale(${sh.s * (sh.sx || 1)},${sh.s / Math.sqrt(sh.sx || 1)}) rotate(${(sh.r || 0) - (sh.ang || 0)}deg)`;
    op(c, sh.o);
    els.orb.style.opacity = sh.orb || 0; els.base.style.opacity = 1 - (sh.orb || 0) * 0.92;
    if (sh.str) { const s = els.str; s.style.height = Math.max(0, sh.str.len) + "px"; s.style.transform = `translate(${sh.str.px - 1.25}px,${sh.str.py}px) rotate(${sh.str.ang}deg)`; op(s, sh.str.o * (sh.o > 0 ? 1 : 0)); }
    else op(els.str, 0);
  }

  function init() {
    build();
    measure();
    Object.assign(els, {
      pm: $("#pm"), pt: $("#pt"), pm2: $("#pm2"), call: $("#pm-call"), bank: $("#pm-bank"), tf: $("#pm-tf"), kh: $("#pm-khoan"),
      timers: $$("#pmw .pm-timer"), amt: $("#amt"), cur: $("#pm-tf .cur"), khring: $("#pm-khoan .khring"),
      ringB: G.ringB, ringF: G.ringF, shc: $("#sh-c"), str: $("#sh-str"), orb: $("#sh-c .orb"), base: $("#sh-c .base"),
    });
    const proxy = { t: 0 };
    const tl = gsap.timeline({ paused: true });
    tl.to(proxy, { t: 38.6, duration: 38.6, ease: "none", onUpdate: () => render(proxy.t) }, 0);
    render(0);
    window.__timelines = window.__timelines || {};
    window.__timelines["main"] = tl;
  }
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(init);
})();
