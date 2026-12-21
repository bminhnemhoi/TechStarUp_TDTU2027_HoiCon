/* Web demo dự thi — JS thuần, không phụ thuộc, chạy được khi mở file trực tiếp.
   Tham số URL: ?scenario=a|b|c|d  &autoplay=1  &clean=1  &speed=1.5  &step=3|end */
(() => {
  'use strict';
  const B = window.BRAND;
  const $ = (s, r = document) => r.querySelector(s);
  const qs = new URLSearchParams(location.search);
  const SPEED = Math.max(0.25, parseFloat(qs.get('speed')) || 1);
  const AI = `Đây là trợ lý AI ${B.name}.`; // dấu cách không ngắt: tên không rơi một mình xuống dòng

  document.querySelectorAll('[data-brand]').forEach((el) => { el.textContent = B[el.dataset.brand]; });
  document.querySelectorAll('[data-brand-alt]').forEach((el) => { el.alt = B.name; }); // logo là file lockup (chữ đã vẽ sẵn), tên chỉ nằm trong alt
  $('h1').textContent = B.message.replace('khoảnh khắc', 'khoảnh khắc'); // không ngắt dòng giữa từ ghép
  document.title = `${B.name} — ${B.descriptor}`;
  $('#members').textContent = B.members.map((m) => m.name).join(' · ');

  /* ───────── Mảnh giao diện dùng chung ───────── */
  const ic = (n) => `<svg class="ic" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`;
  const MARK = '<img class="mark" src="assets/logos/brand-mark.svg" alt="">';
  const LV = {
    none: ['circle', 'Chưa thấy dấu hiệu rõ'],
    medium: ['info', 'Cần để ý'],
    high: ['triangle', 'Nguy cơ cao'],
    critical: ['octagon', 'Rất nguy hiểm'],
  };
  const chip = (lv) => `<span class="chip lv-${lv}">${ic(LV[lv][0])}${LV[lv][1]}</span>`;
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const lc = (s) => s[0].toLowerCase() + s.slice(1); // chỉ hạ chữ đầu, giữ tên riêng
  const note = (t) => `<span class="res">${ic('check')}${t}</span>`;
  const sbar = (t) => `<div class="sbar" aria-hidden="true"><span>${t}</span>${ic('battery')}</div>`;
  const view = (key, cls, body, clock) => ({ key, html: `${sbar(clock)}<div class="view ${cls}">${body}</div>` });
  const bub = (html) => `<div class="bub">${html}</div>`;
  const sys = (t) => `<p class="sys">${t}</p>`;
  const picked = (t) => `<p class="picked">${ic('check')}${t}</p>`;
  const acts = (row, list) => `<div class="acts">${list.map((a, k) =>
    `<button type="button" class="act${k === 0 ? ' primary' : ''}" data-act="pick" data-row="${row}" data-id="${a.id}">${a.label}</button>`).join('')}</div>`;
  const chat = (msgs, empty, clock) => ({
    key: 'chat',
    html: `${sbar(clock)}<div class="view"><div class="app-bar"><img class="appicon" src="assets/logos/brand-appicon.svg" alt=""><div><b>${B.name} · Trợ lý AI</b><small>Zalo (mô phỏng)</small></div></div>
      <div class="thread" tabindex="0" role="group" aria-label="Tin nhắn">${msgs.length ? msgs.join('') : `<p class="thread-empty">${empty}</p>`}</div>
      <div class="composer" aria-hidden="true"><span>Nhắn tin…</span>${ic('send')}</div></div>`,
  });
  const WHERE = {
    dev: ['device', 'Luật trên máy · không cần mạng'],
    srv: ['server', 'AI trên máy chủ'],
    hum: ['user', 'Con người quyết định'],
  };

  /* ───────── Tình huống A: Lính gác + khoảng dừng an toàn ───────── */
  const E = {
    home: () => view('home', 'elder', `
      <div class="e-app">${MARK}${B.name}</div>
      <p class="e-state">${ic('shield-check')}Đang bảo vệ bác</p>
      <p>Lính gác đang canh chừng các cuộc gọi lạ.</p>
      <div class="e-card">Người bác tin cậy<b>Nam (con trai)</b></div>
      <p class="e-foot">Hôm nay chưa có gì cần bác làm.</p>`, '14:01'),
    call: () => view('call', 'call', `
      <span class="avatar">${ic('user')}</span>
      <b class="call-num">Số lạ •••482</b>
      <span class="call-state">Đang nghe · 04:12</span>
      <figure class="heard"><figcaption>Người gọi nói</figcaption>
        <blockquote>“Tôi là cán bộ điều tra. Bác phải chuyển tiền vào tài khoản an toàn ngay. Không được nói với ai.”</blockquote></figure>
      <div class="call-keys" aria-hidden="true"><i>${ic('mic')}</i><i>${ic('grid')}</i><i>${ic('volume')}</i><i>${ic('phone')}</i></div>`, '14:06'),
    bank: (onCall, msg, clock = '14:06') => view(msg ? 'bank-note' : 'bank', 'bank', `
      ${onCall ? `<div class="callchip">${ic('phone')}Đang nghe · Số lạ •••482</div>` : ''}
      <div class="bank-bar">Ngân hàng (mô phỏng)</div>
      <div class="bank-body"><h3>Chuyển tiền</h3><dl>
        <div><dt>Tới tài khoản</dt><dd>•••• •••• 317</dd></div>
        <div><dt>Số tiền</dt><dd>200.000.000 đ</dd></div>
        <div><dt>Nội dung</dt><dd>Chuyển vào tài khoản an toàn</dd></div></dl></div>
      <span class="bank-btn" aria-hidden="true">Tiếp tục</span>
      ${msg ? `<p class="bank-note">${msg}</p>` : ''}`, clock),
    pause: () => view('pause', 'elder pause', `
      <p class="p-tag">${ic('pause-circle')}Khoảng dừng an toàn</p>
      <p class="p-ai">${AI}</p>
      <h3>Bác ơi, khoan đã.</h3>
      <p>Công an không yêu cầu chuyển tiền qua điện thoại. Bác hãy hỏi con trước nhé.</p>
      <p class="p-voice">${ic('volume')}Đang đọc to cho bác</p>
      <div class="e-actions">
        <button type="button" class="e-btn" data-act="pick" data-row="6" data-id="call" data-by="elder">${ic('phone')}Gọi cho con</button>
        <button type="button" class="e-btn2" data-hold aria-describedby="holdHelp">Giữ 3 giây để tiếp tục</button>
        <span class="sr-only" id="holdHelp">Nhấn và giữ đủ 3 giây. Thả tay sớm thì không có gì xảy ra.</span>
      </div>`, '14:06'),
    son: () => view('son', 'call', `
      <span class="avatar">N</span>
      <b class="call-num">Nam (con trai)</b>
      <span class="call-state">Đang nói chuyện · 00:18</span>
      <figure class="heard"><figcaption>Anh Nam nói</figcaption>
        <blockquote>“Mẹ ơi, công an không làm việc qua điện thoại đâu. Mẹ cúp máy số kia đi, tối con qua.”</blockquote></figure>
      <div class="call-keys" aria-hidden="true"><i>${ic('mic')}</i><i>${ic('grid')}</i><i>${ic('volume')}</i><i>${ic('phone')}</i></div>`, '14:07'),
    confirmed: () => view('confirmed', 'elder result', `
      <div class="e-app">${MARK}${B.name}</div>
      <span class="big-ic warn">${ic('octagon')}</span>
      <h3>Đây là lừa đảo, bác ạ.</h3>
      <p>Con trai bác vừa xem và xác nhận. Bác cúp máy với số lạ nhé, không cần làm gì thêm.</p>`, '14:07'),
    allowed: () => view('allowed', 'elder result', `
      <div class="e-app">${MARK}${B.name}</div>
      <span class="big-ic plain">${ic('check')}</span>
      <h3>Con trai bác đã đồng ý.</h3>
      <p>Anh Nam biết khoản chuyển này. Bác tiếp tục được rồi.</p>`, '14:07'),
    safe: () => view('safe', 'elder result', `
      <div class="e-app">${MARK}${B.name}</div>
      <span class="big-ic">${ic('shield-check')}</span>
      <h3>Bác đã dừng kịp.</h3>
      <p>Cuộc gọi lạ đã kết thúc. Bác chưa chuyển khoản tiền nào.</p>
      <p>Con trai bác đã biết chuyện và sẽ gọi lại cho bác.</p>`, '14:08'),
  };
  const A_CHOICES = [
    { id: 'call', label: 'Gọi lại cho mẹ' },
    { id: 'scam', label: 'Đây là lừa đảo' },
    { id: 'allow', label: 'Cho phép tiếp tục' },
  ];
  const allow = (S) => S.pick[6] === 'allow';

  const scenarioA = {
    who: 'Bà Lan, 68 tuổi', what: 'Cuộc gọi giả danh công an', layer: 'Lính gác',
    capL: () => 'Bà Lan, 68 tuổi', capR: () => 'Anh Nam, con trai',
    status: '<b>Trạng thái thật:</b> Lính gác và khoảng dừng an toàn đã chạy trên máy ảo Android (API 34 và 36). Năm tác tử phía máy chủ đã có; tin Zalo đang chạy bản giả lập, chưa có bot thật.',
    dur: [0, 3400, 2600, 3800, 2600, 3000, 2400, 3400, 3200],
    rows: [
      { a: 'Lính gác', w: 'dev', t: 'Nhận biết cuộc gọi từ số lạ', time: '14:02:10',
        d: 'Số •••482 không có trong danh bạ tin cậy. Lính gác chỉ biết <em>đang có cuộc gọi</em>: không ghi âm, không nghe nội dung.' },
      { a: 'Lính gác', w: 'dev', t: 'Thấy app ngân hàng mở khi đang nghe máy', time: '14:06:31',
        d: 'Khớp luật tất định: đang nghe số lạ và vừa mở một trong 49 ứng dụng tài chính trong danh mục.' },
      { a: 'Lính gác', w: 'dev', t: 'Bật khoảng dừng an toàn', time: '14:06:33',
        r: (S) => (S.held ? note('Bà Lan giữ 3 giây để đi tiếp, đã ghi lại') : ''),
        d: 'Màn hình dừng và giọng đọc tiếng Việt hiện ngay trên máy, kể cả khi mất mạng. <em>Không khóa máy</em>: muốn đi tiếp, giữ nút 3 giây.' },
      { a: 'Chấm rủi ro', w: 'srv', t: 'Chấm mức rủi ro', time: '14:06:34', r: () => chip('high'),
        d: 'Chỉ nhận tín hiệu đã che danh tính: số điện thoại được băm ngay trên máy. AI chỉ được <em>nâng</em> mức, không bao giờ hạ dưới mức của luật trên máy.' },
      { a: 'Can thiệp', w: 'srv', t: 'Báo cho Vòng tin cậy', time: '14:06:36',
        d: 'Soạn tin ngắn gửi anh Nam qua Zalo, mở đầu bằng “Đây là trợ lý AI”. Trong tin chỉ có 3 số cuối của số gọi đến.' },
      { a: 'Vòng tin cậy', w: 'hum', t: 'Chờ anh Nam quyết định', time: '14:07:00', wait: { auto: 'call' },
        r: (S) => note({ call: S.byElder ? 'Bà Lan bấm “Gọi cho con”' : 'Anh Nam chọn: gọi lại cho mẹ', scam: 'Anh Nam xác nhận: đây là lừa đảo', allow: 'Anh Nam cho phép tiếp tục' }[S.pick[6]]),
        d: 'Các tác tử dừng ở đây. Gọi lại, xác nhận lừa đảo hay cho phép đi tiếp là quyền của người thân, không phải của AI.' },
      { a: 'Xác minh', w: 'srv', t: 'Tra số gọi đến trong danh sách cảnh báo', time: '14:07:02',
        r: (S) => (allow(S) ? note('Chưa có báo cáo') : chip('critical')),
        d: (S) => (allow(S)
          ? 'Số •••482 chưa có báo cáo nào (dữ liệu mô phỏng). Mức rủi ro giữ nguyên; quyết định của anh Nam được tôn trọng.'
          : 'Số •••482 đã có báo cáo giả danh cơ quan chức năng (dữ liệu mô phỏng). AI nâng mức lên Rất nguy hiểm.') },
      { a: 'Hồ sơ vụ việc', w: 'srv', t: 'Lập dòng thời gian sự cố', time: '14:08:20',
        d: (S) => (allow(S)
          ? 'Khép sự cố với ghi chú “người thân xác nhận an toàn”: ai quyết định, lúc nào. Chỉ lưu 3 số cuối.'
          : 'Ghi lại từng mốc, chỉ lưu 3 số cuối. Kịch bản gọi ngân hàng phong tỏa đã soạn sẵn; lần này không phải dùng tới.') },
      { a: 'Huấn luyện', w: 'srv', t: 'Đề xuất bài diễn tập', time: '14:08:21',
        r: (S) => (allow(S) ? note('Không cần') : S.flags.drill ? note('Anh Nam đã duyệt') : '<span class="res">Chờ anh Nam duyệt</span>'),
        d: (S) => (allow(S)
          ? 'Không đề xuất diễn tập. Sự cố khép lại theo quyết định của người thân.'
          : 'Bài diễn tập 5 phút “giả danh công an” cho bà Lan. Chỉ gửi sau khi anh Nam duyệt, và luôn mang nhãn diễn tập.') },
    ],
    story: [
      'Một buổi chiều, bà Lan ở nhà một mình. Lính gác chạy nền trên điện thoại của bà.',
      'Một số lạ gọi tới, tự xưng công an, yêu cầu bà chuyển tiền và không được nói với ai.',
      'Vẫn đang nghe máy, bà Lan mở app ngân hàng.',
      'Khoảng dừng an toàn hiện lên và đọc to. Không cần mạng, không cần AI.',
      'Trên máy chủ, tác tử Chấm rủi ro nhận tín hiệu đã che danh tính.',
      'Tác tử Can thiệp nhắn cho anh Nam, con trai bà.',
      'Các tác tử dừng lại. Quyết định thuộc về anh Nam.',
      (S) => ({ call: 'Anh Nam gọi lại cho mẹ. Cùng lúc, tác tử Xác minh tra số gọi đến.', scam: 'Anh Nam xác nhận đây là lừa đảo. Cùng lúc, tác tử Xác minh tra số gọi đến.', allow: 'Anh Nam biết khoản chuyển này và cho phép mẹ đi tiếp.' }[S.pick[6]]),
      (S) => (allow(S) ? 'Bà Lan tiếp tục giao dịch. Sự cố khép lại, có ghi rõ ai đã quyết định.' : 'Bà Lan cúp máy với số lạ. Không có khoản tiền nào bị chuyển đi.'),
      (S) => (allow(S) ? 'Không ai bị khóa máy, không ai bị quyết định thay.' : 'Cuối tuần, bà Lan sẽ được diễn tập lại đúng thủ đoạn này, nếu anh Nam đồng ý.'),
    ],
    left(S) {
      const i = S.i, p = S.pick[6];
      if (i === 0) return E.home();
      if (i === 1) return E.call();
      if (i === 2) return E.bank(true);
      if (i <= 6) return S.held ? E.bank(true, 'Bác đã chọn đi tiếp. Con trai bác vẫn được báo.') : E.pause();
      if (i === 7) return p === 'call' ? E.son() : p === 'scam' ? E.confirmed() : E.allowed();
      return p === 'allow' ? E.bank(false, 'Con trai bác đã đồng ý. Bác tiếp tục được.', '14:08') : E.safe();
    },
    right(S) {
      const i = S.i, p = S.pick[6], m = [];
      if (i >= 5) {
        m.push(bub(`<span class="ai">${AI}</span>Mẹ Lan đang nghe một số lạ (•••482) hơn 4 phút và vừa mở app ngân hàng. Khoảng dừng an toàn đã bật trên máy của mẹ.<br>${chip('high')}${
          p ? picked(S.byElder ? 'Mẹ đã bấm “Gọi cho con”' : `Bạn đã chọn: ${A_CHOICES.find((c) => c.id === p).label}`) : acts(6, A_CHOICES)}`));
      }
      if (i >= 7) m.push(sys({ call: S.byElder ? 'Mẹ đang gọi cho bạn · 14:07' : 'Bạn đang gọi cho mẹ · 14:07', scam: 'Đã báo cho mẹ: đây là lừa đảo · 14:07', allow: 'Đã báo cho mẹ: con đồng ý · 14:07' }[p]));
      if (i >= 8) {
        m.push(bub(p === 'allow'
          ? `<span class="ai">${AI}</span>Đã ghi nhận: bạn xác nhận khoản chuyển này an toàn. Sự cố được khép lại, có ghi người quyết định và thời điểm.`
          : `<span class="ai">${AI}</span>Mẹ đã cúp máy với số lạ và thoát app ngân hàng. Chưa có khoản tiền nào được chuyển.<br>${chip('critical')}<br>Số •••482 đã có báo cáo giả danh cơ quan chức năng.`));
      }
      if (i >= 9 && p !== 'allow') {
        m.push(bub(`<span class="ai">${AI}</span>Gợi ý: một bài diễn tập 5 phút “giả danh công an” cho mẹ vào cuối tuần.${
          S.flags.drill ? picked('Đã duyệt bài diễn tập') : '<div class="acts"><button type="button" class="act" data-act="flag" data-id="drill">Duyệt bài diễn tập</button></div>'}`));
      }
      return chat(m, 'Chưa có tin nhắn mới. Anh Nam đang ở chỗ làm.', i < 7 ? '14:06' : i === 7 ? '14:07' : '14:08');
    },
  };

  /* ───────── Tình huống B–D: Hỏi nhanh + Vòng tin cậy ───────── */
  const askScenario = (o) => ({
    who: o.who, what: o.what, layer: 'Hỏi nhanh', status: o.status, story: o.story,
    capL: () => o.who,
    capR: (S) => (o.share.find((x) => x.id === S.pick[5]) || o.share[0]).cap,
    dur: [0, 3200, 2400, 2200, 2200, 3600, 2400, 3200],
    rows: [
      { a: 'Hỏi nhanh', w: 'dev', wl: 'Trên máy · che dữ liệu trước khi gửi', t: `Nhận nội dung ${o.sub} dán vào`, time: o.times[0],
        d: `${o.Sub} chủ động hỏi; ${B.name} không tự đọc tin nhắn. Số điện thoại và số tài khoản trong nội dung được che ngay trên máy, chỉ giữ 3 số cuối.` },
      { a: 'Xác minh', w: 'srv', t: o.verifyT, time: o.times[1], r: () => note(o.verifyR), d: o.verifyD },
      { a: 'Chấm rủi ro', w: 'srv', t: 'Chấm mức rủi ro', time: o.times[2], r: () => chip(o.level),
        d: 'Mức rủi ro luôn đi kèm lý do đọc được, không chỉ là một con số.' },
      { a: 'Can thiệp', w: 'srv', t: 'Trả lời bằng lời dễ hiểu', time: o.times[3],
        d: `Ba dấu hiệu, ba việc nên làm, mở đầu bằng “Đây là trợ lý AI”. Kèm một gợi ý: báo thêm cho người ${o.sub} tin.` },
      { a: 'Người dùng', w: 'hum', t: `Chờ ${o.sub} chọn có báo cho ai không`, time: o.times[4], wait: { auto: o.share[0].id },
        r: (S) => note(`${o.Sub} chọn: ${lc(o.share.find((x) => x.id === S.pick[5]).label)}`),
        d: `AI không tự ý nhắn cho ai. ${o.Sub} là người chọn có gửi hay không, và gửi cho ai.` },
      { a: 'Vòng tin cậy', w: 'hum', t: 'Chờ người nhận trả lời', time: o.times[5], wait: { auto: o.reply[0].id },
        r: (S) => note(`${cap(o.share.find((x) => x.id === S.pick[5]).who)}: ${lc(o.reply.find((x) => x.id === S.pick[6]).label)}`),
        d: 'Người nhận thấy một tóm tắt ngắn kèm mức rủi ro và trả lời bằng một lần chạm.' },
      { a: o.lastA, w: 'srv', t: o.lastT, time: o.times[6], d: o.lastD },
    ],
    left(S) {
      const i = S.i;
      if (i === 0) return o.source();
      const share = o.share.find((x) => x.id === S.pick[5]), reply = o.reply.find((x) => x.id === S.pick[6]);
      const ok = (t) => `<li>${ic('check')}<span>${t}</span></li>`, run = (t) => `<li class="run"><i class="spin"></i><span>${t}</span></li>`;
      let body = share ? '' : `<div class="q-quote${i < 4 ? ' full' : ''}"><small>Nội dung ${o.sub} dán vào</small><p>${o.pasted}</p></div>`;
      if (i < 4) {
        body += `<ul class="q-prog">${ok('Đã che số điện thoại, số tài khoản')}${
          i === 1 ? run('Đang gửi nội dung đã che cho tác tử Xác minh…') : ok(`Xác minh: ${lc(o.verifyR)}`)}${
          i === 2 ? run('Đang chấm mức rủi ro…') : ''}${
          i === 3 ? `<li>${ic('check')}<span>Mức rủi ro: ${chip(o.level)}</span></li>${run('Đang soạn câu trả lời…')}` : ''}</ul>`;
      } else {
        body += `<div class="q-ans"><p class="ai">${AI}</p><p>${chip(o.level)}</p>
          <h4>Ba dấu hiệu</h4><ol>${o.signs.map((s) => `<li><span>${s}</span></li>`).join('')}</ol>
          <h4>Nên làm</h4><ul>${o.todo.map((s) => `<li><span>${s}</span></li>`).join('')}</ul></div>
          <div class="q-foot${share ? ' done' : ''}">${!share ? acts(5, o.share)
            : `<p class="q-sent">${ic('check')}Đã gửi cho ${share.who}</p>${reply
              ? `<div class="q-reply"><small>${cap(share.who)} trả lời</small>${reply.back}</div>`
              : `<p class="fine">Đang chờ ${share.who} trả lời…</p>`}`}</div>`;
      }
      return view(i < 4 ? 'ask' : 'ans', '', `<div class="app-bar">${MARK}<div><b>Hỏi nhanh</b><small>${B.name} · Trợ lý AI</small></div></div><div class="qa" tabindex="0" role="group" aria-label="Hỏi nhanh">${body}</div>`, o.clock);
    },
    right(S) {
      const share = o.share.find((x) => x.id === S.pick[5]), reply = o.reply.find((x) => x.id === S.pick[6]), m = [];
      if (S.i >= 6 && share) m.push(bub(`<span class="ai">${AI}</span>${o.msg}<br>${chip(o.level)}<br>${o.msg2}${reply ? picked(`Bạn đã trả lời: ${reply.label}`) : acts(6, o.reply)}`));
      if (S.i >= 7 && reply) m.push(bub(`<span class="ai">${AI}</span>${o.thanks}`));
      return chat(m, 'Chưa có tin nhắn mới.', o.clock);
    },
  });

  const srcView = (title, sub, thread, hint, clock) => view('src', '', `
    <div class="app-bar">${ic('chevron-left')}<div><b>${title}</b><small>${sub}</small></div></div>
    <div class="thread">${thread}</div><p class="hint">${hint}</p>`, clock);

  const B_TEXT = 'Tuyển cộng tác viên chốt đơn tại nhà, 300k/ngày, không cần kinh nghiệm. Đặt cọc 500k giữ chỗ, hoàn lại sau 3 ngày làm. Chỉ còn 5 suất, nhắn ngay!';
  const C_TEXT = '[Thông báo] Tài khoản định danh của bạn sẽ bị khóa sau 24 giờ. Cập nhật VNeID mức 2 tại vneid-capnhat.example/muc2 và nhập mã OTP để xác nhận.';
  const D_TEXT = 'Em chuyển khoản rồi nha chị, em gửi ảnh chụp màn hình rồi đó. Shipper tới rồi, chị giao hàng liền giúp em!';

  const SC = {
    a: scenarioA,
    b: askScenario({
      who: 'Thảo, 20 tuổi, sinh viên', what: 'Tin tuyển việc nhẹ lương cao', sub: 'Thảo', Sub: 'Thảo', clock: '20:14', level: 'high',
      status: '<b>Trạng thái thật:</b> tác tử Xác minh phía máy chủ đã tra cứu được số điện thoại, đường link và số tài khoản. Giao diện Hỏi nhanh ở đây là bản minh họa; chế độ dành cho sinh viên là <b>lộ trình</b>.',
      times: ['20:14:05', '20:14:06', '20:14:07', '20:14:09', '20:14:26', '20:15:02', '20:15:03'],
      source: () => srcView('Việc làm thêm sinh viên', 'Nhóm chat (mô phỏng)', `<div class="bub"><span class="from">Tuyển dụng •••905</span>${B_TEXT}</div>`, `Thảo chép tin này rồi dán vào Hỏi nhanh của ${B.name}.`, '20:13'),
      pasted: B_TEXT,
      verifyT: 'Đối chiếu với các thủ đoạn đã biết', verifyR: 'Khớp mẫu “việc nhẹ lương cao”',
      verifyD: 'Tin nhắn có đủ ba nét của mẫu này: thu nhập cao bất thường, đòi đặt cọc trước, hối thúc giữ chỗ.',
      signs: ['Đòi đặt cọc 500k trước khi nhận việc. Nơi tuyển thật không thu tiền người xin việc.', 'Thu nhập 300k/ngày cho việc không cần kinh nghiệm là cao bất thường.', 'Hối thúc: “chỉ còn 5 suất, nhắn ngay”.'],
      todo: ['Chưa chuyển khoản, chưa gửi ảnh căn cước.', 'Hỏi tên công ty và hợp đồng rồi tự tra cứu.', 'Hỏi thêm một người bạn tin.'],
      share: [{ id: 'roommate', label: 'Gửi cho bạn cùng phòng', who: 'Vy', cap: 'Vy, bạn cùng phòng' }, { id: 'parents', label: 'Gửi cho ba mẹ', who: 'mẹ', cap: 'Mẹ của Thảo' }],
      msg: 'Thảo muốn hỏi thêm ý kiến về một tin tuyển cộng tác viên: lương 300k/ngày, phải đặt cọc 500k trước.',
      msg2: 'Ba dấu hiệu: đòi cọc trước, thu nhập cao bất thường, hối thúc giữ chỗ.',
      reply: [{ id: 'scam', label: 'Đây là lừa đảo', back: 'Đây là lừa đảo. Đừng đặt cọc nha.' }, { id: 'call', label: 'Gọi cho Thảo', back: 'Đang gọi cho Thảo để nói chuyện trực tiếp.' }],
      thanks: 'Cảm ơn bạn. Thảo đã nhận được ý kiến và chưa chuyển khoản nào.',
      lastA: 'Huấn luyện', lastT: 'Gợi ý bài diễn tập', lastD: 'Bài diễn tập 3 phút “việc nhẹ lương cao” dành cho sinh viên. Làm lúc nào là do Thảo chọn.',
      story: [
        'Thảo, sinh viên năm hai, thấy một tin tuyển cộng tác viên trong nhóm việc làm thêm.',
        'Thảo dán tin vào Hỏi nhanh. Dữ liệu định danh được che trước khi rời máy.',
        'Tác tử Xác minh đối chiếu tin nhắn với các thủ đoạn đã biết.',
        'Tác tử Chấm rủi ro đưa ra mức rủi ro kèm lý do.',
        'Vài giây sau, Thảo nhận câu trả lời: ba dấu hiệu, ba việc nên làm.',
        'AI dừng ở đây. Có hỏi thêm ai hay không là do Thảo chọn.',
        'Người Thảo tin nhận một tóm tắt ngắn và được mời cho ý kiến.',
        'Thảo không đặt cọc. Một ý kiến từ AI, một ý kiến từ người mình tin.',
      ],
    }),
    c: askScenario({
      who: 'Anh Huy, 35 tuổi, văn phòng', what: 'Link giả “cập nhật VNeID mức 2”', sub: 'anh Huy', Sub: 'Anh Huy', clock: '08:42', level: 'critical',
      status: '<b>Trạng thái thật:</b> tra cứu đường link phía máy chủ đã có. Tuổi tên miền trong mô phỏng là dữ liệu giả định. Lá chắn web tự chặn tên miền giả và cảnh báo cài app ngoài cửa hàng là <b>lộ trình</b>.',
      times: ['08:42:11', '08:42:12', '08:42:14', '08:42:15', '08:42:40', '08:44:03', '08:44:04'],
      source: () => srcView('Số lạ •••731', 'Tin nhắn (mô phỏng)', `<div class="bub">${C_TEXT}</div>`, `Anh Huy chưa bấm link. Anh chép tin nhắn rồi dán vào Hỏi nhanh của ${B.name}.`, '08:41'),
      pasted: C_TEXT,
      verifyT: 'Soi tên miền trong đường link', verifyR: 'Tên miền giả, mới đăng ký',
      verifyD: 'vneid-capnhat.example mới đăng ký 2 ngày, nhái tên dịch vụ định danh, trang đích có ô nhập OTP và nút tải file cài đặt (dữ liệu mô phỏng).',
      signs: ['Tên miền mới đăng ký 2 ngày, không thuộc .gov.vn của cơ quan nhà nước.', 'Nhái tên dịch vụ định danh để tạo lòng tin.', 'Đòi nhập mã OTP và tải ứng dụng từ đường link.'],
      todo: ['Không bấm link, không nhập OTP.', 'Chỉ cài ứng dụng từ CH Play hoặc App Store.', 'Cần cập nhật thật: tự mở ứng dụng chính thức.'],
      share: [{ id: 'wife', label: 'Báo cho vợ', who: 'chị Ngân', cap: 'Chị Ngân, vợ anh Huy' }, { id: 'parents', label: 'Báo cho ba mẹ', who: 'ba', cap: 'Ba của anh Huy' }],
      msg: 'Anh Huy vừa kiểm tra một tin nhắn giả “cập nhật VNeID mức 2”, dẫn tới trang vneid-capnhat.example.',
      msg2: 'Nếu nhận tin tương tự: đừng bấm link, đừng nhập OTP, đừng cài app theo hướng dẫn.',
      reply: [{ id: 'same', label: 'Tôi cũng nhận được tin này', back: 'Tôi cũng nhận được tin này, chưa bấm vào. Cảm ơn anh.' }, { id: 'ok', label: 'Đã biết, cảm ơn', back: 'Đã biết, cảm ơn anh.' }],
      thanks: 'Cảm ơn bạn. Nếu lỡ bấm link hoặc đã nhập OTP, hãy báo ngay để được hướng dẫn từng bước.',
      lastA: 'Hồ sơ vụ việc', lastT: 'Lưu dấu vết đã che', lastD: 'Lưu tên miền giả và 3 số cuối của số gửi vào hồ sơ vụ việc để lần sau cả nhà nhận ra ngay. Chưa mất gì nên chưa cần đơn trình báo.',
      story: [
        'Sáng thứ Hai, anh Huy nhận tin nhắn báo tài khoản định danh sắp bị khóa.',
        'Anh chưa bấm link. Anh dán tin nhắn vào Hỏi nhanh.',
        'Tác tử Xác minh soi tên miền trong đường link.',
        'Tác tử Chấm rủi ro xếp mức cao nhất.',
        'Anh Huy nhận câu trả lời, kèm lời khuyên không cài app ngoài cửa hàng.',
        'AI dừng ở đây. Có báo cho người nhà hay không là do anh Huy chọn.',
        'Người nhà anh Huy nhận cảnh báo trước khi kịp bấm vào tin tương tự.',
        'Một tin nhắn giả, hai người kịp dừng. Dấu vết được lưu lại để nhận ra lần sau.',
      ],
    }),
    d: askScenario({
      who: 'Chị Mai, 41 tuổi, bán hàng online', what: 'Ảnh chuyển khoản giả, giục giao hàng', sub: 'chị Mai', Sub: 'Chị Mai', clock: '10:44', level: 'high',
      status: '<b>Trạng thái thật:</b> tình huống này minh họa <b>lộ trình</b>: chế độ dành cho người bán hàng (ảnh chuyển khoản, mã QR giả) chưa được xây. Phần đã có là tác tử Xác minh và Vòng tin cậy phía máy chủ.',
      times: ['10:44:02', '10:44:03', '10:44:05', '10:44:06', '10:44:20', '10:44:51', '10:44:52'],
      source: () => srcView('Khách Hoàng •••260', 'Tin nhắn bán hàng (mô phỏng)', `
        <figure class="bill"><div class="bill-ok">${ic('check')}Chuyển khoản thành công</div><b>1.250.000 đ</b>
          <dl><div><dt>Tới</dt><dd>MAI •••884</dd></div><div><dt>Lúc</dt><dd>10:42 hôm nay</dd></div></dl>
          <figcaption>Ảnh khách gửi</figcaption></figure>
        <div class="bub">${D_TEXT}</div>`, `Chị Mai chưa thấy tin báo từ ngân hàng. Chị dán lời nhắn vào Hỏi nhanh của ${B.name}.`, '10:43'),
      pasted: `Khách gửi ảnh “chuyển khoản thành công 1.250.000 đ” và nhắn: ${D_TEXT}`,
      verifyT: 'Đối chiếu với các thủ đoạn đã biết', verifyR: 'Khớp mẫu “ảnh chuyển khoản giả”',
      verifyD: 'Bằng chứng duy nhất là ảnh do khách gửi, kèm lời giục giao ngay. Đây là mẫu quen thuộc với người bán hàng online.',
      signs: ['Bằng chứng chỉ là một tấm ảnh. Ảnh “chuyển khoản thành công” rất dễ làm giả.', 'Khách giục giao ngay, viện cớ shipper đang chờ.', 'Chị chưa nhận được tin báo biến động số dư từ ngân hàng.'],
      todo: ['Mở app ngân hàng xem biến động số dư.', 'Chưa thấy tiền về thì chưa giao hàng.', 'Nhắn người đang đóng hàng giữ đơn lại.'],
      share: [{ id: 'bro', label: 'Nhắn em Tú giữ đơn', who: 'Tú', cap: 'Tú, em trai phụ đóng hàng' }],
      msg: 'Chị Mai nhờ giữ lại đơn 1.250.000 đ của khách Hoàng: ảnh chuyển khoản có dấu hiệu giả, tiền chưa về tài khoản.',
      msg2: 'Chưa giao cho shipper cho tới khi chị Mai báo lại.',
      reply: [{ id: 'held', label: 'Đã giữ đơn', back: 'Em giữ đơn lại rồi. Chị xem số dư xong báo em nha.' }, { id: 'call', label: 'Gọi cho chị Mai', back: 'Đang gọi cho chị Mai để hỏi lại.' }],
      thanks: 'Cảm ơn bạn. Chị Mai sẽ báo lại ngay khi kiểm tra xong số dư.',
      lastA: 'Huấn luyện', lastT: 'Gợi ý bài diễn tập', lastD: 'Bài diễn tập 3 phút “ảnh chuyển khoản giả” cho chị Mai và Tú, làm khi nào tiện.',
      story: [
        'Giữa buổi sáng, một khách gửi chị Mai ảnh “đã chuyển khoản” và giục giao hàng.',
        'Chưa thấy tiền về, chị Mai dán lời nhắn vào Hỏi nhanh.',
        'Tác tử Xác minh đối chiếu với các thủ đoạn đã biết.',
        'Tác tử Chấm rủi ro đưa ra mức rủi ro kèm lý do.',
        'Chị Mai được nhắc: xem biến động số dư trong app ngân hàng trước khi giao.',
        'AI dừng ở đây. Có nhắn người đóng hàng hay không là do chị Mai chọn.',
        'Tú, em trai chị, nhận lời nhắn giữ đơn lại.',
        'Đơn hàng được giữ lại cho tới khi tiền thật sự về tài khoản.',
      ],
    }),
  };

  /* ───────── Máy trạng thái của mô phỏng ───────── */
  const S = { id: 'a', i: 0, pick: {}, flags: {}, held: false, byElder: false, playing: false };
  let timer = 0, holdT = 0, painted = { L: '', R: '', keyL: '', keyR: '', bubbles: 0, row: -1 };
  const cur = () => SC[S.id];
  const val = (v) => (typeof v === 'function' ? v(S) : v) || '';
  const stage = $('#stage');
  const pending = (idx) => { const r = cur().rows[idx - 1]; return !!(r && r.wait && !(idx in S.pick)); };

  function paint(side, v) {
    const el = $(side === 'L' ? '#scrL' : '#scrR');
    if (painted[side] === v.html) return;
    const hadFocus = el.contains(document.activeElement);
    el.innerHTML = v.html;
    if (painted['key' + side] && painted['key' + side] !== v.key) $('.view', el).classList.add('enter');
    const thread = $('.thread', el);
    if (thread && v.key === 'chat') {
      [...thread.children].forEach((c, k) => { if (k >= painted.bubbles && !c.classList.contains('thread-empty')) c.classList.add('enter'); });
      painted.bubbles = thread.querySelectorAll('.bub, .sys').length;
      thread.scrollTop = thread.scrollHeight;
    }
    painted[side] = v.html; painted['key' + side] = v.key;
    if (hadFocus) ($('button', el) || el).focus({ preventScroll: true });
  }

  function renderRows() {
    const sc = cur();
    $('#tl').innerHTML = sc.rows.map((r, k) => {
      const idx = k + 1, done = idx <= S.i, open = idx === S.i, waiting = open && pending(idx);
      const isCur = open && (waiting || idx < sc.rows.length); // bước cuối: coi như đã xong, vẫn mở chi tiết
      const [wi, wl] = WHERE[r.w];
      const head = `<span class="node">${done && !isCur ? ic('check') : ''}</span>
        <span class="row-top"><span class="row-who"><b>${r.a}</b><span class="where w-${r.w}">${ic(wi)}${r.wl || wl}</span></span><time>${!done ? '' : waiting ? 'đang chờ' : r.time}</time></span>
        <span class="row-title">${r.t}${done && !waiting ? val(r.r) : ''}</span>`;
      const cls = `row${r.w === 'hum' ? ' w-hum-row' : ''}${done ? ' is-done' : ' is-todo'}${open ? ' is-open' : ''}${isCur ? ' is-cur' : ''}${waiting ? ' is-wait' : ''}${open && painted.row !== idx ? ' enter' : ''}`;
      return done
        ? `<li class="${cls}"><details${open ? ' open' : ''}><summary class="row-h">${head}</summary><p class="row-d">${val(r.d)}</p></details></li>`
        : `<li class="${cls}"><div class="row-h">${head}</div></li>`;
    }).join('');
    painted.row = S.i;
  }

  function render() {
    const sc = cur(), n = sc.rows.length, row = sc.rows[S.i - 1];
    document.querySelectorAll('.tab').forEach((t) => {
      const on = t.dataset.id === S.id;
      t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
    });
    $('#capL').textContent = sc.capL(S); $('#capR').textContent = sc.capR(S);
    $('#simNote').innerHTML = sc.status;
    renderRows();
    paint('L', sc.left(S)); paint('R', sc.right(S));
    const story = val(sc.story[S.i]);
    $('#story').textContent = story;
    $('#live').textContent = (row ? `Bước ${S.i} trên ${n}. ${row.a}: ${row.t}. ` : '') + story;
    $('#progText').textContent = `Bước ${S.i}/${n}`;
    $('#progBar').innerHTML = sc.rows.map((_, k) => `<i${k < S.i ? ' class="on"' : ''}></i>`).join('');
    $('#btnPlay').innerHTML = S.playing ? `${ic('pause')}Tạm dừng` : `${ic('play')}Chạy`;
    $('#btnNext').disabled = S.i >= n;
    schedule();
  }

  function schedule() {
    clearTimeout(timer);
    if (!S.playing) return;
    const sc = cur();
    if (S.i >= sc.rows.length) { S.playing = false; $('#btnPlay').innerHTML = `${ic('play')}Chạy`; return; }
    const wait = (sc.dur[S.i] || 2600) / SPEED;
    if (pending(S.i)) {
      const row = S.i, id = sc.rows[row - 1].wait.auto;
      timer = setTimeout(() => { // tự bấm thay người xem khi tự chạy: nháy nút rồi mới chọn
        const b = stage.querySelector(`.act[data-row="${row}"][data-id="${id}"]`);
        if (b) b.classList.add('is-pressed');
        timer = setTimeout(() => choose(row, id), 380 / SPEED);
      }, wait);
    } else timer = setTimeout(step, wait);
  }

  function step() {
    if (S.i >= cur().rows.length) return;
    if (pending(S.i)) return choose(S.i, cur().rows[S.i - 1].wait.auto);
    S.i += 1; render();
  }
  function choose(row, id) { S.pick[row] = id; S.i = row + 1; render(); }
  function reset(id) {
    clearTimeout(timer); clearTimeout(holdT); holdT = 0;
    Object.assign(S, { id: id || S.id, i: 0, pick: {}, flags: {}, held: false, byElder: false, playing: false });
    painted = { L: '', R: '', keyL: '', keyR: '', bubbles: 0, row: -1 };
  }

  /* Điều khiển */
  $('#tabs').innerHTML = Object.entries(SC).map(([id, sc]) =>
    `<button type="button" class="tab" role="tab" id="tab-${id}" data-id="${id}" aria-controls="stage"><span class="k" aria-hidden="true">${id.toUpperCase()}</span><span class="layer">${sc.layer}</span><span class="who">${sc.who}</span><span class="what">${sc.what}</span></button>`).join('');
  $('#tabs').addEventListener('click', (e) => { const t = e.target.closest('.tab'); if (t) { reset(t.dataset.id); render(); } });
  $('#tabs').addEventListener('keydown', (e) => {
    const ids = Object.keys(SC), k = ids.indexOf(S.id);
    const to = { ArrowRight: k + 1, ArrowLeft: k - 1, Home: 0, End: ids.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault(); reset(ids[(to + ids.length) % ids.length]); render(); $(`#tab-${S.id}`).focus();
  });
  $('#btnPlay').addEventListener('click', () => {
    if (S.playing) { S.playing = false; return render(); }
    if (S.i >= cur().rows.length) reset();
    S.playing = true;
    if (S.i === 0) step(); else render();
  });
  $('#btnNext').addEventListener('click', () => { S.playing = false; step(); });
  $('#btnReset').addEventListener('click', () => { reset(); S.playing = true; step(); });

  /* Nút trong hai điện thoại */
  stage.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'flag') { S.flags[b.dataset.id] = true; return render(); }
    if (b.dataset.by) S.byElder = true;
    choose(+b.dataset.row, b.dataset.id);
  });

  /* "Giữ 3 giây để tiếp tục": phải giữ thật đủ 3 giây (chuột, chạm hoặc phím Cách/Enter) */
  const holdStart = (b) => {
    if (holdT) return;
    S.playing = false; clearTimeout(timer); $('#btnPlay').innerHTML = `${ic('play')}Chạy`;
    b.classList.add('is-holding');
    holdT = setTimeout(() => { holdT = 0; S.held = true; render(); }, 3000);
  };
  const holdEnd = (e) => {
    const b = e.target.closest && e.target.closest('[data-hold]');
    if (!b || !holdT) return;
    clearTimeout(holdT); holdT = 0; b.classList.remove('is-holding');
  };
  stage.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-hold]'); if (b) holdStart(b); });
  ['pointerup', 'pointerout', 'pointercancel', 'keyup', 'focusout'].forEach((ev) => stage.addEventListener(ev, holdEnd));
  stage.addEventListener('keydown', (e) => {
    const b = e.target.closest('[data-hold]');
    if (b && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (!e.repeat) holdStart(b); }
  });
  stage.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-hold]')) e.preventDefault(); });

  const { analyze } = window.SafeRules; // rules.js: bộ luật mẫu, dùng chung với app.html

  const EXAMPLES = [
    ['Tin tuyển cộng tác viên, đòi đặt cọc', B_TEXT],
    ['Tin nhắn “cập nhật VNeID mức 2” kèm link', C_TEXT],
    ['Cuộc gọi xưng công an, dặn giữ bí mật', 'Tôi là cán bộ công an. Tài khoản của chị liên quan đến một vụ án rửa tiền. Chị chuyển ngay toàn bộ tiền vào tài khoản an toàn để phục vụ điều tra, không được nói với ai.'],
    ['Khách báo “đã chuyển khoản”, giục giao hàng', D_TEXT],
  ];
  const askIn = $('#askIn'), askOut = $('#askOut'), askErr = $('#askErr');
  const emptyOut = () => { askOut.innerHTML = '<div class="out-empty"><b>Kết quả sẽ hiện ở đây.</b>Luật mẫu tìm các dấu hiệu quen thuộc: hối thúc, dặn giữ bí mật, đòi chuyển tiền hay đặt cọc, hỏi OTP, mượn danh cơ quan chức năng, tên miền nhái, đuôi tên miền lạ, link rút gọn.</div>'; };
  function runAsk() {
    const raw = askIn.value.trim();
    if (!raw) { askErr.textContent = 'Bạn dán một đoạn tin nhắn hoặc đường link vào ô trên trước nhé.'; askIn.focus(); return emptyOut(); }
    askErr.textContent = '';
    const r = analyze(raw);
    // Chỉ chèn chuỗi do luật sinh ra; tên miền lấy từ HOST_RE nên chỉ gồm [a-z0-9.-], không chèn nguyên văn người dùng nhập.
    askOut.innerHTML = `<div class="out enter">
      <p class="out-src">Kết quả từ luật mẫu trên trình duyệt, không phải câu trả lời của AI.</p>
      <p class="out-level lv-${r.level}">${ic(LV[r.level][0])}${LV[r.level][1]}</p>
      <h3>${r.signs.length ? `Dấu hiệu tìm thấy (${r.signs.length})` : 'Dấu hiệu tìm thấy'}</h3>
      <ol class="out-signs">${r.signs.length ? r.signs.map((s) => `<li><span>${s}</span></li>`).join('')
        : '<li class="plain"><span>Luật mẫu chưa thấy dấu hiệu nào. Điều đó chưa có nghĩa là an toàn.</span></li>'}${
        r.official ? `<li class="plain"><span><code>${r.official}</code> có trong danh sách địa chỉ chính thức mẫu.</span></li>` : ''}</ol>
      <h3>Việc nên làm</h3>
      <ul class="out-todo">${r.todo.map((s) => `<li><span>${s}</span></li>`).join('')}</ul>
      ${r.masked ? `<p class="fine">Trong nội dung có ${r.masked} dãy số giống số điện thoại. Ở bản thật, dãy số này được che ngay trên máy (chỉ giữ 3 số cuối) trước khi gửi cho AI.</p>` : ''}</div>`;
  }
  $('#exList').innerHTML = EXAMPLES.map((e, k) => `<li><button type="button" data-ex="${k}">${e[0]}</button></li>`).join('');
  $('#exList').addEventListener('click', (e) => { const b = e.target.closest('[data-ex]'); if (b) { askIn.value = EXAMPLES[b.dataset.ex][1]; runAsk(); } });
  $('#askForm').addEventListener('submit', (e) => { e.preventDefault(); runAsk(); });
  $('#askClear').addEventListener('click', () => { askIn.value = ''; askErr.textContent = ''; emptyOut(); askIn.focus(); });
  askIn.value = EXAMPLES[1][1]; runAsk();

  /* ───────── Khởi động + tham số URL ───────── */
  if (document.documentElement.classList.contains('clean')) { // phóng 3 cột cho vừa khung quay
    const fit = () => { stage.style.zoom = Math.min(innerWidth / 1440, innerHeight / 800); };
    fit(); addEventListener('resize', fit);
    addEventListener('keydown', (e) => { // thanh điều khiển bị ẩn nên người quay dùng phím: Cách = chạy/dừng, → = bước tiếp, R = chạy lại
      if (e.target.closest('button, summary, [data-hold]')) return;
      const b = { ' ': '#btnPlay', ArrowRight: '#btnNext', r: '#btnReset', R: '#btnReset' }[e.key];
      if (b) { e.preventDefault(); $(b).click(); }
    });
  }
  reset(SC[qs.get('scenario')] ? qs.get('scenario') : 'a');
  const to = qs.get('step') === 'end' ? cur().rows.length : Math.min(parseInt(qs.get('step'), 10) || 0, cur().rows.length);
  while (S.i < to) { if (pending(S.i)) S.pick[S.i] = cur().rows[S.i - 1].wait.auto; S.i += 1; }
  render();
  if (qs.get('autoplay') === '1') setTimeout(() => { S.playing = true; if (S.i === 0) step(); else render(); }, 900 / SPEED);

  window.SimDemo = { analyze, state: S }; // cho verify.py tự kiểm
})();
