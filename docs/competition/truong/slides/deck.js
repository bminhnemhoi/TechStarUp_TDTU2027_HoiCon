// Dựng khung chung, điền tên từ brand.js, vẽ biểu đồ từ data.js, chuyển slide bằng phím.
// Mọi chuỗi chèn vào trang đều đến từ brand.js và data.js của chính bộ slide (không có dữ liệu người dùng).
(() => {
  const B = window.BRAND, D = window.DATA;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = "http://www.w3.org/2000/svg";
  const S = (tag, a = {}, txt) => {
    const e = document.createElementNS(NS, tag);
    for (const k in a) e.setAttribute(k, a[k]);
    if (txt != null) e.textContent = txt;
    return e;
  };
  const svg = (id, w, h) => {
    const s = S("svg", { viewBox: `0 0 ${w} ${h}`, width: w, height: h, role: "img" });
    $(id).appendChild(s);
    return s;
  };
  const vi = (n, d = 0) => n.toLocaleString("vi-VN", { minimumFractionDigits: d, maximumFractionDigits: d });
  const C = { ink: "#14273F", navy: "#1F3A5F", n2: "#6F84A0", n3: "#A9B5C5", n4: "#D5DBE3", accent: "#C4561D", paper: "#FBF8F3" };
  const LOGOS = "../assets/logos/";

  // ---------- Tên dự án và khung chung ----------
  document.title = `${B.name} · Slide thuyết trình`;
  $$("[data-brand]").forEach((e) => (e.textContent = B[e.dataset.brand]));
  $("#cover-members").textContent = B.members.map((m) => m.name).join(", ");
  const slides = $$(".slide");
  const compVi = B.competition_vi.replace(/\s+năm học.*$/, "");
  const main = slides.filter((s) => !s.classList.contains("apx")).length; // phụ lục đánh số riêng A1…
  slides.forEach((s, i) => {
    const dark = s.classList.contains("dark");
    s.insertAdjacentHTML(
      "beforeend",
      `<header class="hd"><img src="${LOGOS}${dark ? "tdtu-seal-534.png" : "tdtu-logo-600.png"}" alt="${B.school}">
       <div class="hd-comp"><div>${compVi}</div><div>${B.competition_en}</div></div></header>
       <footer class="ft"><div class="ft-l"><img src="${LOGOS}${dark ? "brand-lockup-on-dark.svg" : "brand-lockup.svg"}" alt="${B.name}">
       <span>Đội ${B.team} · ${B.faculty}</span></div><div class="ft-r">${i < main ? `${i + 1} / ${main}` : `Phụ lục A${i - main + 1}`}</div></footer>`
    );
  });

  $("#refs-photos").textContent = `Ảnh kho theo Unsplash License và Pexels License: ${(window.CREDITS || []).join("; ")}.`;

  // ---------- Trang báo thật: slide 2 (ba trang có ảnh), slide 4 (mỗi nhóm một bài), phụ lục (danh sách đủ) ----------
  {
    const N = Object.fromEntries((window.NEWS || []).map((a) => [a.n, a]));
    const paper = (a) => a.bao.replace(/\s*\(.*\)$/, ""); // "Người Lao Động (trên nền tảng …)" → "Người Lao Động"
    const shot = (a, key, sep) => {
      const f = document.createElement("figure"), fr = document.createElement("div"), img = new Image(), c = document.createElement("figcaption");
      fr.className = "frame";
      img.src = `../assets/news/${a[key]}`;
      img.alt = `${paper(a)}, ${a.ngay_dang}: ${a.tieu_de}`;
      c.textContent = `${paper(a)}${sep}${a.ngay_dang}`;
      fr.append(img);
      f.append(fr, c);
      return f;
    };
    const used = {};
    D.news.wall.forEach(([n, x, y, rot, h]) => {
      const f = shot(N[n], "file_page", " · ");
      f.style.cssText = `left:${x}px;top:${y}px;transform:rotate(${rot}deg)`;
      f.firstChild.style.maxHeight = `${h}px`;
      $("#news-wall").append(f);
      used[n] = 2;
    });
    $$(".np[data-news]").forEach((el) => {
      const a = N[+el.dataset.news];
      el.append(shot(a, "file", ", "));
      used[a.n] = 4;
    });
    (window.NEWS || []).forEach((a) => {
      const li = document.createElement("li"), note = D.news.notes[a.n];
      li.textContent = `${a.bao}, ${a.ngay_dang}. ${a.tieu_de}${note ? ` (${note})` : ""}${used[a.n] ? ` (dùng ở slide ${used[a.n]})` : ""}`;
      $("#news-list").append(li);
    });
  }

  // ---------- Slide 3: hai nhóm tuổi, hai câu hỏi ----------
  {
    const a = D.age, fmt = { lossPct: (v) => `${v}%`, medianUsd: (v) => vi(v) };
    $$("#ch-age .hb").forEach((el) => {
      const vals = a[el.dataset.k], v = vals[+el.dataset.i], max = Math.max(...vals);
      el.classList.toggle("hot", v === max);
      el.innerHTML = `<i style="width:${Math.round((v / max) * 320)}px"></i><b>${fmt[el.dataset.k](v)}</b>`;
    });
    $("#src-age").textContent = a.source;
  }

  // ---------- Slide 14: ba vòng tròn lồng nhau, diện tích đúng tỷ lệ số hộ ----------
  {
    const m = D.market, R = 226, cx = 236, H = 470, base = 10 + 2 * R; // các vòng chạm nhau ở đáy
    const r = m.tiers.map((t) => R * Math.sqrt(t.hh / m.tiers[0].hh));
    const s = svg("#ch-market", 998, H);
    const fills = [C.n4, C.navy, C.accent], labelY = [112, 286, 420];
    m.tiers.forEach((t, i) => {
      const rr = Math.max(r[i], 5), cy = base - rr - (i === 2 ? r[1] - 5 : 0); // chấm cam nằm giữa vòng TP.HCM
      s.append(S("circle", { cx, cy, r: rr, fill: fills[i] }));
      // đầu đường dẫn: mép vòng lớn ở ngang nhãn; góc trên phải của vòng TP.HCM; tâm chấm cam
      const [ex, ey] = [[cx + Math.sqrt(R * R - (labelY[0] - (base - R)) ** 2) + 6, labelY[0]], [cx + rr * 0.72 + 4, cy - rr * 0.72 - 4], [cx + 9, cy + 2]][i];
      s.append(
        S("path", { d: `M${ex} ${ey}L${540} ${labelY[i]}`, stroke: i === 2 ? C.accent : C.ink, "stroke-width": i === 2 ? 2.5 : 1.5, fill: "none" }),
        S("text", { x: 556, y: labelY[i] - 2, class: "ts", "font-size": 40 }, t.big),
        S("text", { x: 556, y: labelY[i] + 32, class: "t22 tm" }, t.small)
      );
    });
    $("#src-market").textContent = m.source;
  }

  // ---------- Slide 19: doanh thu ba năm, chồng theo nguồn ----------
  {
    const f = D.finance, W = 852, H = 430, y0 = 372, px = 33; // px: điểm ảnh cho mỗi tỷ đồng
    const s = svg("#ch-fin", W, H);
    const fills = [C.navy, C.n2, C.n3];
    f.years.forEach((yr, i) => {
      const cx = 130 + i * 230, bw = 130;
      let acc = 0;
      f.series.forEach((se, k) => {
        const v = se.values[i] / 1000, h = Math.max(1.5, v * px - 2);
        s.append(S("rect", { x: cx - bw / 2, y: y0 - (acc + v) * px, width: bw, height: h, rx: k === 2 ? 3 : 0, fill: fills[k] }));
        if (i === 2) s.append(S("text", { x: cx + bw / 2 + 18, y: y0 - (acc + v / 2) * px + 7, class: "t20" }, se.key));
        acc += v;
      });
      s.append(
        S("text", { x: cx, y: y0 - acc * px - 14, class: "ts", "font-size": 44, "text-anchor": "middle" }, vi(f.total[i] / 1000, 2)),
        S("text", { x: cx, y: H - 14, class: "t22 tb", "text-anchor": "middle" }, yr)
      );
    });
    s.append(S("line", { x1: 30, y1: y0, x2: 700, y2: y0, stroke: C.ink, "stroke-width": 1.5 }));
    $("#src-fin").textContent = f.source;
  }

  // ---------- Slide 21: đội ----------
  $$(".member").forEach((el) => {
    const m = B.members[+el.dataset.i], p = $(".portrait", el);
    $("h3", el).textContent = m.name;
    $(".role", el).textContent = m.role;
    p.textContent = m.initials;
    const img = new Image(); // có ảnh chân dung thì phủ lên chữ cái đầu; không có thì giữ chữ
    img.alt = m.name;
    img.onload = () => p.appendChild(img);
    img.src = el.dataset.photo;
  });

  // ---------- Chuyển slide, co theo cửa sổ, chế độ in ----------
  if (new URLSearchParams(location.search).has("print")) {
    document.documentElement.classList.add("print");
    return;
  }
  let cur = Math.min(slides.length, Math.max(1, +location.hash.slice(1) || 1)) - 1;
  const show = (i) => {
    cur = Math.min(slides.length - 1, Math.max(0, i));
    slides.forEach((s, k) => s.classList.toggle("on", k === cur));
    history.replaceState(null, "", "#" + (cur + 1));
  };
  const fit = () => document.documentElement.style.setProperty("--s", Math.min(innerWidth / 1920, innerHeight / 1080));
  addEventListener("resize", fit);
  addEventListener("keydown", (e) => {
    if (["ArrowRight", "PageDown", " "].includes(e.key)) show(cur + 1);
    else if (["ArrowLeft", "PageUp"].includes(e.key)) show(cur - 1);
    else if (e.key === "Home") show(0);
    else if (e.key === "End") show(slides.length - 1);
  });
  fit();
  show(cur);
})();
