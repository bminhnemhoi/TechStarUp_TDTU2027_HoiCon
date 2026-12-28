/* Trang giới thiệu — JS thuần, chạy được khi mở file trực tiếp.
   Dữ liệu: brand.js (tên gọi, đội) và photos.js (ảnh + ghi công, sinh từ assets/photos/photos.json bằng gen-photos.py). */
(() => {
  'use strict';
  const B = window.BRAND, PHOTOS = window.PHOTOS || {}, TEAM = window.TEAM_PHOTOS || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* Tên gọi: một nguồn duy nhất */
  $$('[data-brand]').forEach((el) => { el.textContent = B[el.dataset.brand]; });
  $$('[data-brand-alt]').forEach((el) => { el.alt = B.name; }); // logo là file lockup, chữ đã vẽ sẵn
  $('h1').textContent = B.message.replace('khoảnh khắc', 'khoảnh khắc'); // không ngắt dòng giữa từ ghép
  document.title = `${B.name} — ${B.descriptor}`;

  /* Ảnh thật cho từng ô. Chọn theo nội dung ảnh (đã mở xem), không theo tên file.
     Mỗi mục: id ảnh trong photos.js, tùy chọn pos (object-position) để giữ chủ thể khi cắt. */
  const WIDE = '(min-width: 800px) 58vw, 100vw', HALF = '(min-width: 800px) 47vw, 100vw', CARD = '(min-width: 1100px) 24vw, (min-width: 800px) 40vw, 100vw';
  const SLOTS = { // where: nhãn trong mục ghi công; pos / posM: object-position cho màn rộng / màn hẹp (mặc định lấy điểm lấy nét của ảnh)
    hero: { id: 'hero-chu-xem-dien-thoai-pho-dem', where: 'Đầu trang', pos: '20% 30%', posM: '62% 20%' },
    problem: { id: 'thanh-pho-ha-noi-dem-dong-xe', where: 'Vấn đề' },
    layer1: { id: 'hero-ban-tay-cu-cam-dien-thoai', where: 'Lính gác', sizes: WIDE },
    layer2: { id: 'nguoi-tre-ca-phe-ben-cua-so', where: 'Hỏi nhanh', sizes: WIDE },
    layer3: { id: 'gia-dinh-hien-nha-buoi-toi', where: 'Vòng tin cậy', sizes: WIDE },
    layer4: { id: 'atm-nguoi-rut-tien-trong-dem', where: 'Giờ vàng', sizes: HALF },
    layer5: { id: 'gia-dinh-bua-com-ba-the-he', where: 'Diễn tập', sizes: HALF },
    who1: { id: 'hero-bac-xich-lo-xem-dien-thoai', where: 'Người cao tuổi', sizes: CARD },
    who2: { id: 'sinh-vien-khuon-vien-truong-hoa-bang-lang', where: 'Sinh viên', sizes: CARD },
    who3: { id: 'di-lam-quan-ca-phe-sai-gon', where: 'Người đi làm', sizes: CARD },
    who4: { id: 'tieu-thuong-ban-vai-nghe-dien-thoai', where: 'Người bán hàng', sizes: CARD },
    who5: { id: 'bia-toan-canh-tphcm-gio-xanh', where: 'Tổ chức', sizes: CARD },
    principles: { id: 'thanh-pho-sai-gon-chang-vang', where: 'Nguyên tắc' },
  };
  const used = [];
  $$('[data-slot]').forEach((el) => {
    const pick = SLOTS[el.dataset.slot], p = pick && PHOTOS[pick.id];
    if (!p) return; // chưa có ảnh: giữ mảng tối trung tính
    const eager = el.hasAttribute('data-eager');
    const img = new Image();
    img.className = 'ph';
    img.alt = p.alt;
    img.decoding = 'async';
    img.loading = eager ? 'eager' : 'lazy';
    if (eager) img.fetchPriority = 'high';
    img.sizes = pick.sizes || '100vw';
    img.srcset = `${p.src960} 960w, ${p.src1920} 1920w`;
    img.src = p.src1920;
    img.style.setProperty('--pos', pick.pos || p.pos);
    if (pick.posM) img.style.setProperty('--pos-m', pick.posM);
    el.prepend(img);
    used.push(pick);
  });
  if (used.length) { // ghi công: đúng những ảnh thật sự dùng trên trang, đọc từ photos.js
    $('#creditList').innerHTML = used.map((pick) => {
      const p = PHOTOS[pick.id];
      return `<li><b>${esc(pick.where)}</b> · <a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.author)}</a> · ${esc(p.source)}</li>`;
    }).join('');
    $('#credits').hidden = false;
  }

  /* Đội: ảnh chân dung nếu có trong assets/team, không thì chữ cái đầu */
  const key = (name) => name.trim().split(/\s+/).pop().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
  $('#team').innerHTML = B.members.map((m) => {
    const src = TEAM[key(m.name)];
    return `<li class="rv"><span class="face"${src ? '' : ' aria-hidden="true"'}>${src ? `<img src="${esc(src)}" alt="Chân dung ${esc(m.name)}" loading="lazy" width="640" height="800">` : esc(m.initials)}</span>
      <div><b>${esc(m.name)}</b><span>${esc(m.role)}</span></div></li>`;
  }).join('');

  /* Báo chí ghi nhận: ảnh chụp bài báo thật (giữ nguyên ảnh, không sửa chữ), mỗi thẻ mở bài gốc ở thẻ mới.
     Dữ liệu từ ../assets/news/news.json qua photos.js; chưa có thì giữ bốn tiêu đề dạng chữ trong HTML. */
  const NEWS = window.NEWS || { strip: [], who: {} };
  const out = '<svg class="ic" aria-hidden="true"><use href="#i-arrow-out"/></svg>';
  if (NEWS.strip.length) {
    const ol = $('.clips');
    $('#van-de').classList.add('has-news');
    ol.classList.add('is-news');
    ol.setAttribute('aria-label', 'Bài báo thật, bấm để mở bài gốc');
    ol.innerHTML = NEWS.strip.map((a) => `<li class="rv${a.col ? ' col-start' : ''}${a.page ? ' is-page' : ''}"><a class="clip" href="${esc(a.url)}" target="_blank" rel="noopener"><figure>
      <img src="${esc(a.img)}" width="${a.w}" height="${a.h}" loading="lazy" alt="Ảnh chụp bài báo trên ${esc(a.paper)}">
      <figcaption><q>${esc(a.title)}</q><b>${esc(a.paper)}</b><span>${esc(a.date)}${a.note ? ` · ${esc(a.note)}` : ''}</span><i>Mở bài gốc${out}</i></figcaption></figure></a></li>`).join('');
  }
  Object.entries(NEWS.who).forEach(([slot, a]) => { // mỗi nhóm ở "Dành cho ai": một bài báo liên quan, dạng dòng trích nhỏ
    const host = $(`[data-slot="${slot}"]`)?.closest('.who')?.querySelector('.who-name');
    if (host) host.insertAdjacentHTML('beforeend', `<p class="who-news"><span>Báo chí ghi nhận</span><a href="${esc(a.url)}" target="_blank" rel="noopener">“${esc(a.title)}”</a><cite>${esc(a.paper)}, ${esc(a.date)}</cite></p>`);
  });

  /* Thanh điều hướng: trong suốt trên hero, nền giấy khi đã qua hero */
  const nav = $('#nav'), hero = $('.hero');
  const solid = () => nav.classList.toggle('is-solid', scrollY > 24); // chữ cuộn bên dưới không được đè lên thanh trong suốt
  addEventListener('scroll', solid, { passive: true }); solid();

  /* Xuất hiện khi cuộn: một lần */
  const seen = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
  }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  $$('.rv').forEach((el) => seen.observe(el));
  $$('.clips .rv, .nt-list .rv, .team .rv').forEach((el) => { el.style.setProperty('--d', `${[...el.parentNode.children].indexOf(el) * 70}ms`); });

  /* Parallax rất nhẹ cho ảnh hero (tắt khi người dùng chọn giảm chuyển động) */
  if (!reduce) {
    const media = $('.hero-media');
    let ticking = false;
    addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        if (scrollY < hero.offsetHeight) media.style.transform = `translate3d(0, ${(scrollY * 0.12).toFixed(1)}px, 0)`;
        ticking = false;
      });
    }, { passive: true });
  }

  /* Mô phỏng nhúng: chỉ điều khiển qua URL của demo.html (không sửa gì trong trang mô phỏng) */
  const frame = $('#simFrame'), tabs = $$('#simTabs button'), open = $('#simOpen');
  let sc = 'a';
  const load = (auto) => {
    frame.src = `demo.html?clean=1&scenario=${sc}${auto ? '&autoplay=1&speed=0.5' : ''}`; // nửa tốc độ: đủ thời gian đọc cả ba cột, một tình huống ≈ 1 phút
    frame.title = `Mô phỏng tương tác: ${$('b', tabs.find((t) => t.dataset.sc === sc)).textContent}`;
    open.href = `demo.html?scenario=${sc}#mo-phong`;
  };
  tabs.forEach((b) => b.addEventListener('click', () => {
    sc = b.dataset.sc;
    tabs.forEach((t) => t.setAttribute('aria-pressed', String(t === b)));
    load(!reduce);
  }));
  $('#simReplay').addEventListener('click', () => load(true));
  new IntersectionObserver(([e], io) => { // lần đầu thấy quá nửa khung thì tự chạy; khung ẩn (màn hẹp) thì không bao giờ tải
    if (!e.isIntersecting) return;
    load(!reduce); io.disconnect();
  }, { threshold: 0.5 }).observe(frame);
})();
