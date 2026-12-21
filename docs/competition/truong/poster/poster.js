// Vẽ các phần có số liệu của poster. Số theo ../FACTS.md; mọi chuỗi ở đây là nội dung cố định của poster.
const $ = (s) => document.querySelector(s);
const NS = "http://www.w3.org/2000/svg";
const C = { ink: "#14273F", navy: "#1F3A5F", accent: "#C4561D", accentInk: "#843410", tint: "#F8E9DD", n2: "#6F84A0", n3: "#A9B5C5", n4: "#D5DBE3", paper: "#FBF8F3", muted: "#5B6676" };
const S = (tag, attrs, text) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text !== undefined) e.textContent = text;
  return e;
};
const svg = (sel, w, h) => {
  const s = $(sel);
  s.setAttribute("viewBox", `0 0 ${w} ${h}`);
  s.setAttribute("width", w);
  s.setAttribute("height", h);
  return s;
};
const html = (parent, h) => parent.insertAdjacentHTML("beforeend", h);

// ---------- Vấn đề: ba trang báo thật (bản -page đã duyệt an toàn, như slide 2) ----------
// [file, báo, ngày, trái, trên, góc xoay, chiều cao khung]
[
  ["11-cafef-bam-cho-phep-tai-khoan-co-the-bi-rut-sach-page.jpg", "CafeF", "19/10/2026", 0, 40, -1, 372],
  ["36-vietnamnet-chi-32-12-nan-nhan-co-bao-co-quan-chuc-nang-page.jpg", "VietNamNet", "07/01/2026", 372, 30, 0.8, 386],
  ["07-tienphong-lua-dao-qua-mang-hang-nghin-ty-dong-page.jpg", "Tiền Phong", "13/11/2026", 745, 38, -0.6, 376],
].forEach(([f, bao, ngay, x, y, rot, h]) =>
  html($("#news"), `<figure style="left:${x}px;top:${y}px;transform:rotate(${rot}deg)"><figcaption>${bao} · ${ngay}</figcaption><div class="frame" style="height:${h}px"><img src="../assets/news/${f}" alt="Trang báo ${bao}"></div></figure>`)
);

// ---------- Khoảng trống: bốn bước của một vụ lừa, công cụ hiện có ở hai đầu ----------
{
  const W = 2077, H = 186, ly = 58, xs = [250, 770, 1310, 1830];
  const s = document.createElementNS(NS, "svg");
  s.setAttribute("viewBox", `0 0 ${W} ${H}`);
  s.setAttribute("width", W);
  s.setAttribute("height", H);
  s.append(
    S("rect", { x: 520, y: 0, width: 1040, height: H, fill: C.tint, rx: 10 }),
    S("line", { x1: 0, y1: ly, x2: W - 6, y2: ly, stroke: C.ink, "stroke-width": 3 }),
    S("path", { d: `M${W - 20} ${ly - 12}L${W - 4} ${ly}L${W - 20} ${ly + 12}`, fill: "none", stroke: C.ink, "stroke-width": 3 })
  );
  xs.forEach((x, i) => s.append(S("circle", { cx: x, cy: ly, r: i % 3 ? 14 : 11, fill: i % 3 ? C.accent : C.paper, stroke: i % 3 ? C.accent : C.ink, "stroke-width": 3 })));
  const tl = $("#tl");
  tl.append(s);
  ["Cuộc gọi lạ", "Giữ bí mật", "Hối thúc", "Chuyển tiền"].forEach((t, i) => html(tl, `<div class="a stage" style="left:${xs[i]}px;top:8px">${t}</div>`));
  html(tl, `<div class="a tool" style="left:0;top:84px;width:480px"><b>Ứng dụng tra số</b><p>Chỉ giúp khi người dùng tự nhớ đi tra.</p></div>`);
  html(tl, `<div class="a tool" style="left:1600px;top:84px;width:477px"><b>Ngân hàng, ví</b><p>Cảnh báo ở bước cuối, khi tài khoản nhận đã bị gắn cờ.</p></div>`);
  html(tl, `<div class="a" style="left:520px;top:88px;width:1040px"><div class="layers"><span class="layer">Diễn tập</span><span class="layer">Hỏi nhanh</span><span class="layer hot">Lính gác</span><span class="layer hot">Vòng tin cậy</span><span class="layer">Giờ vàng</span></div><p class="cap">Năm lớp, <em class="tag ok">Đã có trong bản thử nghiệm</em>. Hai lớp cam chặn đúng lúc bị thao túng.</p></div>`);
}

// ---------- Thị trường: ba vòng lồng nhau, diện tích đúng tỷ lệ số hộ (ước tính của nhóm) ----------
{
  const R = 140, cx = 150, cy = 150, s = svg("#market", 560, 360);
  const r2 = R * Math.sqrt(2.2e6 / 27.3e6), cy2 = cy + R - r2, lx = 340;
  s.append(
    S("circle", { cx, cy, r: R, fill: C.n4 }),
    S("circle", { cx, cy: cy2, r: r2, fill: C.navy }),
    S("circle", { cx, cy: cy2, r: 8, fill: C.accent, stroke: C.paper, "stroke-width": 2 })
  );
  // [đầu đường dẫn, y nhãn, số, dòng phụ, màu]
  [
    [[cx + Math.sqrt(R * R - (cy - 56) ** 2), 56], 56, "27 triệu hộ", "có Internet, cả nước", C.ink],
    [[cx + r2 * 0.7, cy2 - r2 * 0.7], 184, "2,2 triệu hộ", "Android, TP.HCM", C.ink],
    [[cx + 9, cy2], 296, "7.500 hộ", "trả phí, năm 2029", C.accentInk],
  ].forEach(([[ex, ey], y, big, small, col], i) =>
    s.append(
      S("path", { d: `M${ex} ${ey}L${lx - 16} ${y}H${lx - 6}`, stroke: i === 2 ? C.accent : C.ink, "stroke-width": i === 2 ? 2.5 : 1.5, fill: "none" }),
      S("text", { x: lx, y: y + 6, "font-size": 34, "font-weight": 600, "font-family": "Source Serif 4", fill: col }, big),
      S("text", { x: lx, y: y + 36, "font-size": 21, fill: C.muted }, small)
    )
  );
  s.append(S("text", { x: 0, y: 354, "font-size": 21, fill: C.muted }, "Ước tính của nhóm"));
}

// ---------- Đối thủ: giai đoạn của vụ lừa (ngang) × mức đồng hành (dọc). Đánh giá định tính của nhóm ----------
{
  const W = 830, H = 360, x0 = 150, cw = 170, yb = 254, m = $("#map");
  const s = document.createElementNS(NS, "svg");
  s.setAttribute("viewBox", `0 0 ${W} ${H}`);
  s.setAttribute("width", W);
  s.setAttribute("height", H);
  s.append(S("rect", { x: x0 + cw, y: 0, width: cw, height: yb, fill: C.tint }));
  for (let i = 1; i < 4; i++) s.append(S("line", { x1: x0 + i * cw, y1: 0, x2: x0 + i * cw, y2: yb, stroke: "rgba(20,39,63,.15)", "stroke-width": 1.5 }));
  s.append(S("path", { d: `M${x0} ${yb}H${W}M${W - 12} ${yb - 9}l12 9-12 9M${x0} ${yb}V4M${x0 - 9} 16l9-12 9 12`, stroke: C.ink, "stroke-width": 2, fill: "none" }));
  m.append(s);
  const dot = (x, y, vn) => S("circle", { cx: x, cy: y, r: 10, fill: vn ? C.navy : C.paper, stroke: vn ? C.navy : C.n2, "stroke-width": 2.5, "stroke-dasharray": vn ? "" : "5 3" });
  // [x tâm chấm, y, tên, sản phẩm Việt Nam?, nhãn bên trái chấm]
  [
    [235, 87, "Truecaller, Trend Micro", false],
    [235, 184, "Chống Lừa Đảo", true],
    [235, 226, "nTrust", true],
    [405, 143, "OnGuardAI, Savi", false],
    [405, 220, "Google", false],
    [575, 182, "Ngân hàng, MoMo", true],
    [745, 103, "Aura", false, true],
    [745, 226, "Bảo hiểm", true, true],
  ].forEach(([x, y, name, vn, left]) => {
    s.append(dot(x, y, vn));
    html(m, `<div class="a" style="${left ? `right:${W - x + 18}px` : `left:${x + 18}px`};top:${y - 13}px">${name}</div>`);
  });
  html(m, `<div class="a us" style="left:384px;top:12px"><img src="../assets/logos/brand-lockup.svg" alt="SafePause"></div>`);
  html(m, `<div class="a ax" style="left:0;top:0;width:130px">Có người thân đồng hành</div>`);
  html(m, `<div class="a ax" style="left:0;top:${yb - 28}px;width:130px">Tự xoay xở</div>`);
  ["Trước<br>khi bị gọi", "Đang bị<br>thao túng", "Lúc<br>chuyển tiền", "Sau khi<br>mất tiền"].forEach((t, i) =>
    html(m, `<div class="a col" style="left:${x0 + i * cw}px;top:${yb + 8}px;width:${cw}px">${t}</div>`)
  );
  html(m, `<div class="a key" style="left:${x0}px;top:${H - 26}px"><span><i style="background:${C.navy}"></i>Việt Nam</span><span><i style="border:2.5px dashed ${C.n2}"></i>Nước ngoài, ra mắt 2026</span></div>`);
}

// ---------- Doanh thu 2027–2029, chồng theo nguồn (tỷ đồng, kịch bản cơ sở của nhóm) ----------
{
  const series = [
    ["Đối tác", [0.175, 1.95, 6.15], C.navy],
    ["Gói gia đình", [0.162, 0.972, 2.835], C.n2],
    ["Tài trợ", [0.12, 0.32, 0.6], C.n3],
  ];
  const total = ["0,46", "3,24", "9,59"];
  const W = $("#rev").parentNode.clientWidth, y0 = 132, px = 9, bw = 110, s = svg("#rev", W, 192);
  s.append(S("text", { x: 0, y: 18, "font-size": 21, "font-weight": 600, fill: C.muted }, "Doanh thu dự kiến, tỷ đồng"));
  [2027, 2028, 2029].forEach((yr, i) => {
    const cx = W - 70 - (2 - i) * 160;
    let acc = 0;
    series.forEach(([, v, fill]) => {
      s.append(S("rect", { x: cx - bw / 2, y: y0 - (acc + v[i]) * px, width: bw, height: Math.max(2, v[i] * px - 1.5), fill }));
      acc += v[i];
    });
    s.append(
      S("text", { x: cx, y: y0 - acc * px - 10, "text-anchor": "middle", "font-size": 34, "font-weight": 600, "font-family": "Source Serif 4" }, total[i]),
      S("text", { x: cx, y: y0 + 28, "text-anchor": "middle", "font-size": 22, "font-weight": 600 }, yr)
    );
  });
  s.append(S("line", { x1: 0, y1: y0, x2: W, y2: y0, stroke: C.ink, "stroke-width": 2 }));
  let lx = 0;
  series.forEach(([name, , fill]) => {
    s.append(S("rect", { x: lx, y: 170, width: 20, height: 20, fill }), S("text", { x: lx + 28, y: 188, "font-size": 21 }, name));
    lx += name.length * 11 + 72;
  });
}

// ---------- Đội: ba ảnh cùng khung 4:5, tên và vai trò căn giữa ----------
[
  ["minh", "Ngô Bình Minh", "Trưởng nhóm · Sản phẩm, chiến lược"],
  ["tien", "Ngô Lâm Tiến", "Kỹ sư AI và hệ thống"],
  ["khanh", "Lê Xuân Khánh", "Kỹ sư Android"],
].forEach(([f, name, role]) =>
  html($("#team"), `<figure><img src="../slides/team/${f}.jpg" alt="${name}"><figcaption><b>${name}</b><span>${role}</span></figcaption></figure>`)
);
