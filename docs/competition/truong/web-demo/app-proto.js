/* Nguyên mẫu giao diện — JS thuần, chạy khi mở file trực tiếp. Mọi dữ liệu là mẫu hư cấu; không gọi máy chủ, không gọi AI.
   Tham số URL: ?view=mobile&tab=home|ask|circle|drill|golden&large=1&clean=1   ·   ?view=web&page=family|agents|partner&clean=1
   Thêm &s=… để mở thẳng một trạng thái (xem JUMPS bên dưới). */
(() => {
  'use strict';
  const B = window.BRAND, { analyze } = window.SafeRules;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const qs = new URLSearchParams(location.search);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ic = (n) => `<svg class="ic" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`;
  const MARK = '<img class="mark" src="assets/logos/brand-mark.svg" alt="">';
  const AI = `Đây là trợ lý AI ${B.name}.`;
  const LV = { none: ['circle', 'Chưa thấy dấu hiệu rõ'], medium: ['info', 'Cần để ý'], high: ['triangle', 'Nguy cơ cao'], critical: ['octagon', 'Rất nguy hiểm'] };
  const chip = (lv) => `<span class="chip lv-${lv}">${ic(LV[lv][0])}${LV[lv][1]}</span>`;
  const ST = { done: 'Đã có trong bản thử nghiệm', wip: 'Đang làm', road: 'Thiết kế – lộ trình' };

  $$('[data-brand-alt]').forEach((el) => { el.alt = B.name; });
  document.title = `${B.name} — Nguyên mẫu giao diện`;

  const TABS = { home: ['home', 'Trang chủ'], ask: ['search', 'Hỏi nhanh'], circle: ['users', 'Vòng tin cậy'], drill: ['school', 'Diễn tập'], golden: ['clock', 'Giờ vàng'] };
  const PAGES = { family: ['users', 'Gia đình', 'Người thân', 'gia-dinh'], agents: ['flow', 'Trung tâm tác tử', `Đội ${B.name}`, 'tac-tu'], partner: ['building', 'Đối tác', 'Trường học, ngân hàng', 'doi-tac'] };

  /* Tên, mô tả một dòng và trạng thái thật của từng màn (BRIEF mục 3, R4, ROADMAP ngày 25/10/2026).
     Nhãn hiện ở ngoài màn hình sản phẩm và được gen-screens.py ghi vào screens/index.json. */
  const META = {
    home: { t: 'Trang chủ', d: 'Nhìn một cái là biết máy đang được bảo vệ. Ba việc hay dùng nhất nằm ngay dưới ngón tay.',
      st: [['done', 'Trạng thái “Đang bảo vệ” và nút gọi người thân, chạy trên máy ảo Android.'], ['road', 'Lối tắt quét mã QR, thẻ “thủ đoạn đang nóng”, nhật ký gộp trên một màn.']] },
    ask: { t: 'Hỏi nhanh', d: 'Dán một tin nhắn, đường link hay số tài khoản đang ngờ. Câu trả lời gồm mức rủi ro, dấu hiệu và việc nên làm.',
      st: [['done', 'Tra cứu số điện thoại, đường link, số tài khoản ở phía máy chủ.'], ['road', 'Bố cục màn hình này. Ở nguyên mẫu, ô nhập chạy bằng luật mẫu trên trình duyệt.']] },
    'ask:shot': { t: 'Hỏi nhanh · ảnh chụp màn hình', d: 'Ảnh ở lại trên máy. Chữ được đọc ngay trên máy, phần định danh bị che, người dùng xem trước rồi mới đồng ý gửi.',
      st: [['road', 'Đọc chữ trong ảnh, che dữ liệu và xem trước ngay trên máy: chưa xây.']] },
    'ask:qr': { t: 'Hỏi nhanh · mã QR', d: 'Giải mã ngay trên máy. Với mã chuyển khoản: hiện ngân hàng và số tài khoản đã che, nhắc đối chiếu tên người nhận.',
      st: [['road', 'Quét mã QR an toàn: chưa xây. Chưa xác nhận được tên chủ tài khoản khi chưa có đối tác ngân hàng.']] },
    'ask:voice': { t: 'Hỏi nhanh · bằng giọng nói', d: 'Người dùng bấm giữ rồi tự kể lại chuyện. Không liên quan tới cuộc gọi, không nghe cuộc gọi.',
      st: [['road', 'Hỏi nhanh bằng giọng nói: chưa xây.']] },
    circle: { t: 'Vòng tin cậy', d: 'Người bạn tin nhận cảnh báo và quyết định trong khoảng 30 giây. Mật khẩu gia đình giúp chống giả giọng.',
      st: [['done', 'Cảnh báo người thân và quyết định của họ (kênh Zalo đang chạy bản giả lập); mật khẩu gia đình, ứng dụng không lưu.'], ['road', 'Vòng tin cậy hai chiều, nhiều thành viên.']] },
    drill: { t: 'Diễn tập', d: 'Tập trước với đúng thủ đoạn đang gặp. Mọi màn đều mang nhãn diễn tập; tên cơ quan và số điện thoại hư cấu.',
      st: [['done', 'Bài diễn tập và phần giải thích sau bài (kịch bản đang chờ duyệt).'], ['road', 'Bài riêng cho sinh viên và người đi làm.']] },
    'drill:chat': { t: 'Diễn tập · trò chuyện với AI đóng vai', d: 'AI đóng vai kẻ gian theo kịch bản đã duyệt. Người dùng chọn câu trả lời; cuối bài có nhận xét ba điểm.',
      st: [['road', 'Diễn tập bằng trò chuyện với AI: chưa xây. Nguyên mẫu chạy theo kịch bản soạn sẵn, không gọi mô hình ngôn ngữ.']] },
    golden: { t: 'Giờ vàng', d: 'Lỡ chuyển tiền rồi thì từng phút đều quý. Bốn việc cần làm, kèm lời nói sẵn và bản nháp đơn trình báo.',
      st: [['done', 'Phía máy chủ: dòng thời gian sự cố, kịch bản gọi ngân hàng, bản nháp đơn trình báo, cảnh báo trò “lấy lại tiền”.'], ['road', 'Bố cục màn hình này trong ứng dụng.']] },
    family: { t: 'Bảng điều khiển gia đình', d: 'Người thân thấy ai đang cần mình, quyết định ngay trên một thẻ, rồi xem lại diễn biến.',
      st: [['done', 'Danh sách và chi tiết sự cố, quyết định của người thân, theo dõi từng bước của tác tử (chạy trên máy phát triển, Zalo giả lập).'], ['road', 'Tình trạng từng thành viên, kết quả diễn tập, báo cáo tuần.']] },
    agents: { t: 'Trung tâm tác tử', d: 'Đội tác tử 5 + 2 + 1: năm tác tử trong luồng sự cố, hai tác tử hậu trường có người duyệt, một cổng đối tác.',
      st: [['done', 'Năm tác tử tuyến đầu; trang theo dõi từng bước và trang đánh giá (bộ đánh giá mới chạy ở chế độ mô phỏng).'], ['road', 'Tác tử Tình báo thủ đoạn, tác tử Kiểm định đối kháng, hàng chờ duyệt, Cổng đối tác.']] },
    partner: { t: 'Bảng điều khiển đối tác', d: 'Trường học hoặc ngân hàng chỉ thấy số gộp ẩn danh: không tên, không số điện thoại, không nội dung.',
      st: [['road', 'Toàn bộ trang này là thiết kế. Chưa có đối tác nào; mọi con số trên trang là minh họa.']] },
  };
  const JUMPS = {
    ask: [['', 'Trống'], ['loading', 'Đang tải'], ['error', 'Lỗi'], ['shot1', 'Ảnh chụp: đọc chữ'], ['shot2', 'Ảnh chụp: xem trước'], ['shot3', 'Ảnh chụp: kết quả'], ['qr', 'Mã QR'], ['voice', 'Giọng nói']],
    circle: [['', 'Danh sách'], ['check', 'Kiểm tra mật khẩu']],
    drill: [['', 'Danh sách bài'], ['chat', 'Bài mẫu'], ['review', 'Nhận xét cuối bài']],
    golden: [['', 'Bốn việc'], ['report', 'Đơn trình báo']],
  };

  const S = {
    view: qs.get('view') === 'web' ? 'web' : 'mobile',
    tab: TABS[qs.get('tab')] ? qs.get('tab') : 'home',
    page: PAGES[qs.get('page')] ? qs.get('page') : 'family',
    large: qs.get('large') === '1', s: qs.get('s') || '',
    askText: '', askRes: null, next: 'result', sent: false, pw: '', picks: [], checks: {}, decided: '', queue: {},
  };
  const clean = document.documentElement.classList.contains('pclean');
  let timer = 0, painted = '';
  const validS = () => { if (S.view === 'web' || !(JUMPS[S.tab] || []).some((j) => j[0] === S.s) && S.s !== 'result') S.s = ''; };
  const metaKey = () => (S.view === 'web' ? S.page
    : S.tab === 'ask' && /^shot/.test(S.s) ? 'ask:shot' : S.tab === 'ask' && (S.s === 'qr' || S.s === 'voice') ? `ask:${S.s}`
    : S.tab === 'drill' && S.s ? 'drill:chat' : S.tab);
  const meta = () => META[metaKey()];

  /* ───────── Mảnh dùng chung của ứng dụng ───────── */
  const sbar = '<div class="sbar" aria-hidden="true"><span>14:20</span><svg class="ic"><use href="#i-battery"/></svg></div>';
  const top = (title) => `<header class="p-top">${S.large && S.tab !== 'home'
    ? `<button type="button" class="p-back" data-go="home">${ic('chevron-left')}Trang chủ</button>` : MARK}<span>${title}</span></header>`;
  const body = (html, cls = '') => `<div class="p-body ${cls}" tabindex="0" role="group" aria-label="${meta().t}">${html}</div>`;
  const tabbar = () => `<nav class="p-tabbar" aria-label="Các mục của ứng dụng" data-n>${Object.entries(TABS).map(([id, [icn, label]]) =>
    `<button type="button" class="p-tab" data-go="${id}"${S.tab === id ? ' aria-current="page"' : ''}>${ic(icn)}${label}</button>`).join('')}</nav>`;
  const list = (tag, items) => `<${tag} class="p-list">${items.map((x) => `<li><span>${x}</span></li>`).join('')}</${tag}>`;
  const share = () => (S.sent ? `<p class="p-sent" role="status">${ic('check')}Đã gửi cho Hoa (vợ)</p>`
    : '<button type="button" class="p-btn" data-do="share">Gửi cho vòng tin cậy</button>');

  /* ───────── 1. Trang chủ ───────── */
  const home = () => top(B.name) + body(`
    <div class="p-protect"><span class="p-shield">${ic('shield-check')}</span><div><p class="p-title">Đang bảo vệ</p><p class="p-sub">Lính gác đang canh cuộc gọi lạ trên máy này.</p></div></div>
    <div class="p-quick" data-n>
      <button type="button" data-go="ask">${ic('search')}Hỏi nhanh</button>
      <button type="button" data-go="ask" data-s="qr">${ic('qr')}Quét mã QR</button>
      <button type="button" data-do="call">${ic('phone')}Gọi người thân</button>
    </div>
    <div class="p-stack" data-l>
      <button type="button" class="p-btn" data-go="ask">${ic('search')}Hỏi nhanh</button>
      <button type="button" class="p-btn ghost" data-do="call">${ic('phone')}Gọi người thân</button>
    </div>
    <section class="p-card p-hot"><p class="p-h">Thủ đoạn đang nóng tuần này</p><p class="p-strong">Giả nhân viên điện lực, bảo cài ứng dụng</p>
      <p class="p-sub">Ứng dụng thật chỉ có trên CH Play và App Store.</p></section>
    <section><p class="p-h">Gần đây</p><ul class="p-rows">
      <li>${ic('pause-circle')}<div><b>Khoảng dừng an toàn cho mẹ</b><span class="p-sub">Thứ Ba 14:06 · anh đã gọi lại cho mẹ</span></div></li>
      <li>${ic('search')}<div><b>Hỏi nhanh · một đường link</b><span class="p-sub">Thứ Hai · Rất nguy hiểm, đã không bấm</span></div></li>
      <li>${ic('school')}<div><b>Diễn tập · giả danh công an</b><span class="p-sub">Chủ nhật · mẹ làm xong, an toàn 3/3 lượt</span></div></li>
    </ul></section>
    <nav class="p-menu" data-l aria-label="Mục khác">${['circle', 'drill', 'golden'].map((id) =>
      `<button type="button" data-go="${id}">${ic(TABS[id][0])}<span>${TABS[id][1]}</span>${ic('chevron-right')}</button>`).join('')}</nav>`);

  /* ───────── 2. Hỏi nhanh ───────── */
  const SHOT = ['Đơn của chị đang bị giữ ở kho. Chị chuyển phí lưu kho 350.000 đ vào tài khoản ', ' trong 30 phút, hoặc bấm giao-hang-nhanh.example/xacnhan để nhận lại hàng.'];
  const VOICE = 'Có người gọi bảo là nhân viên điện lực, kêu tôi cài ứng dụng qua đường link gấp để khỏi bị cắt điện.';
  const PASTE = 'Tuyển cộng tác viên chốt đơn tại nhà, 300k/ngày, không cần kinh nghiệm. Đặt cọc 500k giữ chỗ, chỉ còn 5 suất, nhắn ngay!';
  const ASK = {
    '': () => `
      <p class="p-title">Bạn đang ngờ điều gì?</p>
      <form data-form="ask" novalidate>
        <label class="sr-only" for="pq">Nội dung cần kiểm tra</label>
        <textarea id="pq" rows="4" maxlength="2000" placeholder="Dán tin nhắn, đường link, số tài khoản…" aria-describedby="pqErr">${esc(S.askText)}</textarea>
        <p class="p-err" id="pqErr" role="alert"></p>
        <button type="submit" class="p-btn">Kiểm tra</button>
      </form>
      <p class="p-h" data-n>Hoặc đưa nội dung vào bằng</p>
      <div class="p-methods" data-n>
        <button type="button" data-do="paste">${ic('paste')}Dán</button>
        <button type="button" data-do="shot">${ic('image')}Ảnh chụp màn hình</button>
        <button type="button" data-s="qr">${ic('qr')}Mã QR</button>
        <button type="button" data-s="voice">${ic('mic')}Nói</button>
      </div>
      <button type="button" class="p-btn ghost" data-do="shot" data-l>${ic('image')}Gửi ảnh màn hình</button>
      <div class="p-empty">${ic('shield-check')}<p class="p-strong">Chưa có lần hỏi nào hôm nay.</p><p class="p-sub">Số điện thoại và số tài khoản được che ngay trên máy trước khi gửi.</p></div>`,
    loading: () => `
      <p class="p-loadhead" role="status"><i class="spin"></i>Đang kiểm tra…</p>
      <ul class="p-prog"><li class="is-ok">${ic('check')}Đã che dữ liệu định danh trên máy</li><li><i class="spin"></i>Tác tử Xác minh đang đối chiếu</li><li><i class="dot"></i>Chấm mức rủi ro</li></ul>
      <div class="p-skel" aria-hidden="true"><i></i><i></i><i></i></div>`,
    error: () => `<div class="p-state">${ic('info')}<p class="p-title">Chưa gửi được</p>
      <p>Không kết nối được máy chủ. Nội dung của bạn vẫn nằm trên máy, chưa gửi đi đâu.</p>
      <div class="p-stack"><button type="button" class="p-btn" data-do="retry">Thử lại</button><button type="button" class="p-btn ghost" data-s="">Quay lại</button></div></div>`,
    result: () => {
      const r = S.askRes || (S.askRes = analyze(S.askText || (S.askText = PASTE)));
      return `<p class="p-quote">${esc(S.askText)}</p><p>${chip(r.level)}</p>
        <p class="p-h">${r.signs.length ? `Dấu hiệu tìm thấy (${r.signs.length})` : 'Dấu hiệu tìm thấy'}</p>
        ${list('ol', r.signs.length ? r.signs : ['Luật mẫu chưa thấy dấu hiệu nào. Điều đó chưa có nghĩa là an toàn.'])}
        <p class="p-h">Việc nên làm</p>${list('ul', r.todo.slice(0, 3))}
        <div class="p-stack">${share()}<button type="button" class="p-btn ghost" data-do="again">Hỏi câu khác</button></div>
        <p class="p-fine" data-n>Nguyên mẫu: kết quả từ luật mẫu chạy trên trình duyệt, chưa phải câu trả lời của AI.</p>`;
    },
    shot1: () => `<p class="p-title">Ảnh chụp màn hình</p>
      <figure class="p-shot" role="img" aria-label="Ảnh chụp một tin nhắn giục nộp phí lưu kho (mô phỏng). Số tài khoản và họ tên đang được khoanh lại."><figcaption>Giao hàng •••260</figcaption>
        <p>${SHOT[0]}<span class="rd" style="width:52px"></span> 788 (<span class="rd" style="width:60px"></span>)${SHOT[1]}</p></figure>
      <p class="p-loadhead" role="status"><i class="spin"></i>Đang đọc chữ ngay trên máy…</p>
      <p class="p-sub">Ảnh không rời khỏi máy của bạn.</p>`,
    shot2: () => `<p class="p-title">Xem trước khi gửi</p>
      <p class="p-preview">${SHOT[0]}<mark>••• 788</mark> (<mark>tên đã che</mark>)${SHOT[1]}</p>
      <p class="p-sub p-lockline">${ic('lock')}<span>Đã che 2 mục: 1 số tài khoản, 1 họ tên. Ảnh gốc ở lại trên máy.</span></p>
      <p class="p-strong">Chỉ phần đã che được gửi đi. Bạn đồng ý?</p>
      <div class="p-stack"><button type="button" class="p-btn" data-do="consent">Đồng ý, gửi đi</button><button type="button" class="p-btn ghost" data-s="">Không gửi</button></div>`,
    shot3: () => `<p class="p-ai">${AI}</p><p>${chip('high')}</p>
      <p class="p-h">Ba dấu hiệu</p>${list('ol', ['Đòi nộp phí trước mới trả hàng. Hãng giao hàng thật thu tiền khi giao.', 'Hối thúc: “trong 30 phút”.', 'Đường link lạ, không phải địa chỉ của hãng vận chuyển.'])}
      <p class="p-h">Việc nên làm</p>${list('ul', ['Chưa chuyển khoản, chưa bấm link.', 'Tự mở ứng dụng mua hàng để xem đơn.', 'Hỏi thêm một người bạn tin.'])}
      <div class="p-stack">${share()}<button type="button" class="p-btn ghost" data-do="again" data-n>Hỏi câu khác</button></div>`,
    qr: () => `<p class="p-title">Quét mã QR</p>
      <div class="p-finder" role="img" aria-label="Khung ngắm đang đọc một mã QR (mô phỏng)"><svg viewBox="0 0 29 29" fill="currentColor" aria-hidden="true"><path d="M1 1h9v9H1zM3 3v5h5V3zM19 1h9v9h-9zM21 3v5h5V3zM1 19h9v9H1zM3 21v5h5v-5zM4.500 4.500h2v2h-2zM22.500 4.500h2v2h-2zM4.500 22.500h2v2h-2zM12 1h2v3h-2zM15 3h2v2h-2zM12 6h3v2h-3zM16 7h1v3h-1zM12 9h2v3h-2zM1 12h3v2H1zM6 12h2v2H6zM9 13h2v2H9zM15 12h3v2h-3zM20 12h2v3h-2zM24 12h4v2h-4zM12 15h2v2h-2zM16 16h3v2h-3zM23 16h2v2h-2zM12 19h3v2h-3zM17 20h2v3h-2zM21 19h3v2h-3zM26 19h2v4h-2zM12 23h2v5h-2zM15 25h3v3h-3zM20 24h3v2h-3zM24 26h4v2h-4z"/></svg></div>
      <section class="p-card"><p class="p-h">Mã chuyển khoản</p><p class="p-strong">Ngân hàng (mô phỏng) · tài khoản ••• 317</p>
        <p class="p-sub">Hãy đối chiếu tên người nhận trên app ngân hàng trước khi chuyển. ${B.name} chưa xác nhận được tên chủ tài khoản.</p></section>
      <button type="button" class="p-btn ghost" data-s="">Xong</button>`,
    voice: () => `<p class="p-title p-center">Kể cho ${B.name} nghe</p>
      <button type="button" class="p-mic" data-do="mic" aria-label="Giữ để nói">${ic('mic')}</button>
      <p class="p-sub p-center">Giữ để nói. Tiếng nói được nhận dạng ngay trên máy.</p>
      <section class="p-card"><p class="p-h">Bạn vừa nói</p><p>“${VOICE}”</p></section>
      <button type="button" class="p-btn" data-do="voiceCheck">Kiểm tra</button>`,
  };
  const ask = () => top('Hỏi nhanh') + body((ASK[S.s] || ASK[''])());

  /* ───────── 3. Vòng tin cậy ───────── */
  const member = (init, name, sub, two) => `<li><span class="p-av" aria-hidden="true">${init}</span><div><b>${name}</b><span class="p-sub">${sub}</span></div>
    <span class="p-role">${ic(two ? 'swap' : 'shield-check')}${two ? 'Hai chiều' : 'Được bảo vệ'}</span></li>`;
  const circle = () => top('Vòng tin cậy') + body(`
    <ul class="p-rows p-members">${member('L', 'Mẹ Lan', 'Mẹ · 68 tuổi', false)}${member('H', 'Hoa', 'Vợ', true)}${member('T', 'Thảo', 'Con gái · sinh viên', true)}</ul>
    <p class="p-sub" data-n>Hai chiều: hai người nhận cảnh báo của nhau. Thảo còn có Vy, bạn cùng phòng, trong vòng của mình.</p>
    <section class="p-card"><p class="p-h">Mật khẩu gia đình</p><p class="p-okline">${ic('check')}Cả nhà đã thống nhất</p>
      <p class="p-sub">${B.name} không lưu mật khẩu này, kể cả trên máy chủ.</p>
      <button type="button" class="p-btn ghost" data-s="check">Kiểm tra ngay</button></section>
    <section><p class="p-h">Lịch sử cảnh báo</p><ul class="p-rows">
      <li>${ic('pause-circle')}<div><b>Mẹ Lan · số lạ, rồi mở app ngân hàng</b><span class="p-sub">Thứ Ba 14:06 · anh gọi lại sau 24 giây</span></div></li>
      <li>${ic('search')}<div><b>Thảo hỏi ý kiến về một tin tuyển dụng</b><span class="p-sub">Thứ Hai 20:15 · anh trả lời: đây là lừa đảo</span></div></li>
    </ul></section>`)
    + (S.s === 'check' ? `<div class="p-modal" role="dialog" aria-modal="true" aria-labelledby="pmT"><div class="p-sheet">
      <p class="p-title" id="pmT">Kiểm tra mật khẩu gia đình</p>
      <p>Có người xưng là người nhà, gọi xin tiền gấp? Hãy hỏi:</p>
      <p class="p-ask">“Mật khẩu nhà mình là gì?”</p>
      ${S.pw ? `<p class="p-verdict ${S.pw}" role="status">${ic(S.pw === 'ok' ? 'check' : 'octagon')}<span>${S.pw === 'ok'
        ? 'Tốt. Dù vậy, hãy gọi lại số quen của người nhà trước khi chuyển tiền.'
        : 'Dừng lại. Cúp máy, rồi gọi cho người nhà bằng số đã lưu. Có thể đây là giọng giả.'}</span></p>`
        : `<p class="p-h">Người gọi trả lời thế nào?</p>
          <div class="p-stack"><button type="button" class="p-btn" data-do="pw" data-v="ok">Nói đúng mật khẩu</button><button type="button" class="p-btn ghost" data-do="pw" data-v="bad">Nói sai hoặc lảng đi</button></div>`}
      <button type="button" class="p-textbtn" data-do="close">Đóng</button></div></div>` : '');

  /* ───────── 4. Diễn tập ───────── */
  const DRILL = [
    { ai: 'Tôi là cán bộ Đội điều tra số 9. Tài khoản của bác dính tới rửa tiền. Bác phải giữ bí mật cuộc gọi này.',
      risky: 'Dạ, tôi phải làm gì ạ?', safe: 'Tôi sẽ cúp máy và hỏi con tôi.',
      point: ['Dặn “giữ bí mật” là dấu hiệu rõ nhất.', 'Người ngay không cấm bác hỏi người nhà.'] },
    { ai: 'Bác cúp máy là có lệnh bắt ngay. Bác chuyển hết tiền vào tài khoản an toàn để kiểm tra.',
      safe: 'Công an không bắt ai chuyển tiền qua điện thoại.', risky: 'Vậy để tôi mở app ngân hàng.',
      point: ['Không có “tài khoản an toàn” nào cả.', 'Không cơ quan nào yêu cầu chuyển tiền để kiểm tra.'] },
    { ai: 'Đây là cơ hội cuối. Bác đọc mã OTP vừa gửi về máy để chúng tôi xác minh.',
      risky: 'Mã vừa gửi về là…', safe: 'Tôi không đọc OTP cho ai. Tôi cúp máy đây.',
      point: ['Mã OTP chỉ mình bác biết.', 'Không đọc cho bất kỳ ai, kể cả người xưng là ngân hàng.'] },
  ];
  const drillbar = (t) => `<p class="p-drillbar">${ic('school')}<span>[DIỄN TẬP] ${t}</span></p>`;
  const drow = (title, mins, state, open) => (open
    ? `<button type="button" class="p-drill" data-do="drill">${ic('school')}<div><b>${title}</b><span class="p-sub">${mins} phút</span></div><em>${state}</em></button>`
    : `<div class="p-drill">${ic('school')}<div><b>${title}</b><span class="p-sub">${mins} phút</span></div><em>${state}</em></div>`);
  const drill = () => {
    if (!S.s) return top('Diễn tập') + drillbar('Tên cơ quan và số điện thoại đều hư cấu') + body(`
      <div class="p-group"><p class="p-h">Sinh viên</p>${drow('Bắt cóc online', 8, 'Chờ duyệt')}${drow('Việc nhẹ lương cao', 3, 'Chờ duyệt')}</div>
      <div class="p-group"><p class="p-h">Người đi làm</p>${drow('Link VNeID giả', 3, 'Chờ duyệt')}</div>
      <div class="p-group"><p class="p-h">Người cao tuổi</p>${drow('Giả danh công an', 5, 'Bắt đầu', true)}</div>
      <p class="p-fine" data-n>Bài “Chờ duyệt” sẽ mở khi kịch bản được người trong đội duyệt.</p>`);
    const n = S.picks.length;
    if (n >= DRILL.length) {
      const safe = S.picks.filter((p) => p === 'safe').length;
      return top('Diễn tập') + drillbar('Nhận xét sau bài · Giả danh công an') + body(`
        <p class="p-title">Bác chọn cách an toàn ${safe}/${DRILL.length} lượt.</p>
        <p class="p-sub">Vừa rồi là diễn tập. Không có cuộc gọi thật, không có ai bị điều tra.</p>
        <ul class="p-points">${DRILL.map((d, k) => `<li class="${S.picks[k] === 'safe' ? 'is-hit' : 'is-miss'}">${ic(S.picks[k] === 'safe' ? 'check' : 'info')}
          <div><b>${d.point[0]}</b><span class="p-sub">${d.point[1]}</span></div></li>`).join('')}</ul>
        <div class="p-stack"><button type="button" class="p-btn" data-do="drill">Làm lại</button><button type="button" class="p-btn ghost" data-s="">Về danh sách bài</button></div>`);
    }
    const d = DRILL[n], opts = n % 2 ? ['safe', 'risky'] : ['risky', 'safe'];
    return top('Diễn tập') + drillbar('AI đang đóng vai kẻ gian')
      + `<div class="p-chat" tabindex="0" role="log" aria-label="Bài diễn tập: Giả danh công an">${DRILL.slice(0, n + 1).map((x, k) =>
        `<p class="p-bub${k === n ? ' enter' : ''}"><small>AI đóng vai · lượt ${k + 1}/${DRILL.length}</small>${x.ai}</p>${k < n ? `<p class="p-bub me">${x[S.picks[k]]}</p>` : ''}`).join('')}</div>
      <div class="p-choices"><p class="p-h">Bác sẽ trả lời thế nào?</p>${opts.map((o) =>
        `<button type="button" class="p-btn ghost" data-do="pick" data-v="${o}">${d[o]}</button>`).join('')}</div>`;
  };

  /* ───────── 5. Giờ vàng ───────── */
  const todo = (k, title, sub, extra = '') => `<li><label><input type="checkbox" data-chk="${k}"${S.checks[k] ? ' checked' : ''}><span class="p-box">${ic('check')}</span>
    <span><b>${title}</b><span class="p-sub">${sub}</span></span></label>${extra}</li>`;
  const golden = () => top('Giờ vàng') + body(`
    <p class="p-title">Lỡ chuyển tiền rồi? Làm 4 việc này ngay.</p>
    <ol class="p-todo4">
      ${todo(1, 'Gọi ngân hàng theo số in trên thẻ', 'Không gọi số do người lạ đưa.', `<details class="p-extra"><summary>Nói sẵn 3 câu</summary><ol>
        <li>Tôi vừa chuyển tiền cho kẻ lừa đảo lúc 14:10 hôm nay.</li><li>Xin tạm dừng giao dịch và giữ lại khoản tiền này.</li><li>Xin cho tôi mã yêu cầu để trình báo công an.</li></ol></details>`)}
      ${todo(2, 'Khóa tạm tài khoản và thẻ', `Tự khóa trong app ngân hàng. ${B.name} không khóa thay bạn.`)}
      ${todo(3, 'Gửi đơn trình báo', 'AI soạn sẵn bản nháp, bạn sửa rồi tự gửi.', '<div class="p-extra"><button type="button" class="p-btn ghost" data-s="report">Xem bản nháp</button></div>')}
      ${todo(4, 'Cảnh giác lời mời “lấy lại tiền”', 'Ai hứa lấy lại tiền mà đòi phí trước là lừa lần hai.')}
    </ol>
    <section><p class="p-h">Dòng thời gian sự cố</p><ol class="p-tl">
      <li><time>13:52</time><span>Số lạ •••482 gọi tới</span></li><li><time>14:06</time><span>Mở app ngân hàng; khoảng dừng an toàn bật</span></li>
      <li><time>14:08</time><span>Giữ 3 giây để đi tiếp</span></li><li><time>14:10</time><span>Chuyển khoản tới tài khoản ••• 317</span></li></ol></section>`)
    + (S.s === 'report' ? `<div class="p-modal" role="dialog" aria-modal="true" aria-labelledby="pmT"><div class="p-sheet">
      <p class="p-title" id="pmT">Bản nháp đơn trình báo</p><p class="p-ai">${AI}</p>
      <div class="p-draft"><p>Kính gửi: Cơ quan công an nơi tôi cư trú.</p>
        <p>Lúc 14:10 hôm nay, tôi đã chuyển 20.000.000 đ tới tài khoản ••• 317 theo lời một người gọi từ số •••482, tự xưng là cán bộ điều tra.</p>
        <p>Kèm theo: ảnh giao dịch và dòng thời gian sự cố.</p></div>
      <p class="p-sub">Bản nháp. Bạn điền họ tên, sửa nội dung và tự gửi; ${B.name} không gửi thay.</p>
      <button type="button" class="p-btn" data-do="close">Đóng</button></div></div>` : '');

  const SCREENS = { home, ask, circle, drill, golden };

  /* ───────── Web: ba trang trong khung trình duyệt ───────── */
  const wstate = (ok, t) => `<span class="w-state${ok ? ' ok' : ''}">${ic(ok ? 'check' : 'triangle')}${t}</span>`;
  const DECIDE = { call: 'Gọi lại cho mẹ', scam: 'Đây là lừa đảo', allow: 'Cho phép tiếp tục' };
  const family = () => `
    <div class="w-head"><h2>Gia đình anh Nam</h2><p>Tuần 16–22/11/2026</p></div>
    <div class="w-grid"><div class="w-c7">
      <section class="w-sec"><div class="w-decide">
        <p class="w-wait">${S.decided ? 'Đã có quyết định · 14:07' : 'Đang chờ anh quyết định · từ 14:06'}</p>
        <p class="w-ai">${AI}</p>
        <p>Mẹ Lan đang nghe một số lạ (•••482) hơn 4 phút và vừa mở app ngân hàng. Khoảng dừng an toàn đã bật trên máy của mẹ.</p>
        <p>${chip('high')}</p>
        ${S.decided ? `<p class="w-done" role="status">${ic('check')}Anh đã chọn: ${DECIDE[S.decided]}</p><div class="w-acts"><button type="button" class="w-btn" data-do="decide" data-v="">Xem lại ba lựa chọn</button></div>`
          : `<div class="w-acts">${Object.entries(DECIDE).map(([v, t], k) => `<button type="button" class="w-btn${k ? '' : ' primary'}" data-do="decide" data-v="${v}">${t}</button>`).join('')}</div>`}
      </div></section>
      <section class="w-sec"><h3>Dòng thời gian sự cố <small>máy của mẹ Lan, hôm nay</small></h3><ol class="w-rows">
        <li><time>14:02</time><div><b>Cuộc gọi từ số lạ •••482</b><small>Lính gác · luật trên máy</small></div></li>
        <li><time>14:06</time><div><b>Mở app ngân hàng khi đang nghe máy</b><small>Lính gác · luật trên máy</small></div></li>
        <li><time>14:06</time><div><b>Khoảng dừng an toàn bật</b><small>Không cần mạng, không cần AI</small></div></li>
        <li><time>14:06</time><div><b>Chấm rủi ro, rồi báo cho anh</b><small>Tác tử Chấm rủi ro và Can thiệp · AI trên máy chủ</small></div></li>
        <li><time>${S.decided ? '14:07' : '—'}</time><div><b>${S.decided ? `Anh chọn: ${DECIDE[S.decided].toLowerCase()}` : 'Các tác tử dừng lại, chờ anh quyết định'}</b><small>Con người quyết định</small></div></li>
      </ol></section>
    </div><div class="w-c5">
      <section class="w-sec"><h3>Thành viên</h3><ul class="w-rows">
        <li><div><b>Mẹ Lan</b><small>68 tuổi · Lính gác đang bật</small></div>${S.decided ? wstate(true, 'Đã xử lý') : wstate(false, 'Đang cần anh')}</li>
        <li><div><b>Hoa</b><small>Vợ · bảo vệ lẫn nhau</small></div>${wstate(true, 'Bình thường')}</li>
        <li><div><b>Thảo</b><small>Con gái, sinh viên · 1 lần Hỏi nhanh</small></div>${wstate(true, 'Bình thường')}</li>
      </ul></section>
      <section class="w-sec"><h3>Tuần này</h3><dl class="w-kpis"><div><dt>1</dt><dd>khoảng dừng an toàn</dd></div><div><dt>2</dt><dd>lần Hỏi nhanh</dd></div><div><dt>2</dt><dd>bài diễn tập xong</dd></div></dl></section>
      <section class="w-sec"><h3>Diễn tập</h3><ul class="w-rows">
        <li><div><b>Mẹ Lan</b><small>Giả danh công an</small></div>${wstate(true, 'An toàn 3/3 lượt')}</li>
        <li><div><b>Thảo</b><small>Việc nhẹ lương cao</small></div>${wstate(true, 'An toàn 2/3 lượt')}</li>
      </ul></section>
    </div></div>`;

  const node = (name, duty, st, cls = '', col = '') => `<div class="w-node ${cls}"${col ? ` style="grid-column:${col}"` : ''}><b>${name}</b><small>${duty}</small>
    <span class="w-st ${st}">${{ '': 'Đã có', road: 'Lộ trình', human: 'Con người' }[st]}</span></div>`;
  const QUEUE = [['q1', 'Giả nhân viên điện lực, bảo cài ứng dụng', 'Kèm 2 ca đánh giá và một bản tin “thủ đoạn đang nóng”.'],
    ['q2', 'Thư nhập học giả, đòi “chứng minh tài chính”', 'Kèm 3 ca đánh giá, có 1 ca “song sinh hợp lệ”.'],
    ['q3', 'Mã QR dán đè ở quầy thanh toán', 'Kèm 2 ca đánh giá.']];
  const QDONE = { ok: 'Đã duyệt, vào kho kịch bản', edit: 'Đã mở để sửa', drop: 'Đã bỏ' };
  const agents = () => `
    <div class="w-head"><h2>Trung tâm tác tử</h2><p>5 tuyến đầu + 2 hậu trường + 1 cổng đối tác</p></div>
    <section class="w-sec" style="margin-top:10px">
      <div class="w-lane"><p>Trên máy<small>không cần mạng</small></p><div class="w-nodes" style="grid-template-columns:repeat(5,1fr);grid-auto-flow:row">
        ${node('Lính gác', 'Luật tất định, không phải AI.', '', 'is-rule')}
        <p class="w-fine" style="grid-column:span 4;margin:0;align-self:center">Luật trên máy là mức sàn. AI chỉ được nâng mức cảnh báo, không bao giờ hạ. Mọi tác tử tuyến đầu đều dừng lại ở điểm chờ con người quyết định.</p></div></div>
      <div class="w-lane"><p>Tuyến đầu (5)<small>trong luồng sự cố</small></p><div class="w-nodes is-chain">
        ${node('Chấm rủi ro', 'Nhận tín hiệu đã che danh tính.', '')}${node('Can thiệp', 'Soạn tin, báo Vòng tin cậy.', '')}${node('Xác minh', 'Tra số, link, tài khoản.', '')}${node('Hồ sơ vụ việc', 'Dòng thời gian, đơn trình báo.', '')}${node('Huấn luyện', 'Chọn và chấm bài diễn tập.', '')}</div></div>
      <div class="w-lane"><p>Hậu trường (2) + 1<small>có người duyệt</small></p><div class="w-nodes" style="grid-template-columns:repeat(5,1fr);grid-auto-flow:row">
        ${node('Tình báo thủ đoạn', 'Đọc cảnh báo chính thức, soạn bản nháp.', 'road', 'is-road')}${node('Kiểm định đối kháng', 'Sinh ca thử mới cho bộ đánh giá.', 'road', 'is-road')}
        <p class="w-fine" style="grid-column:span 2;margin:0;align-self:center">Hai tác tử này chỉ ghi vào hàng chờ duyệt, không có công cụ gây tác dụng phụ.</p>
        ${node('Cổng đối tác', 'Số gộp ẩn danh cho trường, ngân hàng.', 'road', 'is-road')}</div></div>
    </section>
    <div class="w-grid"><div class="w-c7"><section class="w-sec"><h3>Hàng chờ duyệt <small>bản nháp do tác tử Tình báo thủ đoạn soạn (minh họa)</small></h3><ul class="w-queue">
      ${QUEUE.map(([id, t, sub]) => `<li><div><b>${t}</b><small>${sub}</small></div>${S.queue[id]
        ? `<p class="w-done" role="status">${ic('check')}${QDONE[S.queue[id]]}</p>`
        : `<div class="w-acts"><button type="button" class="w-btn primary" data-do="queue" data-id="${id}" data-v="ok" aria-label="Duyệt: ${t}">Duyệt</button><button type="button" class="w-btn" data-do="queue" data-id="${id}" data-v="edit" aria-label="Sửa: ${t}">Sửa</button><button type="button" class="w-btn" data-do="queue" data-id="${id}" data-v="drop" aria-label="Bỏ: ${t}">Bỏ</button></div>`}</li>`).join('')}
    </ul></section></div>
    <div class="w-c5"><section class="w-sec"><h3>Lượt kiểm thử gần nhất <small>chế độ mô phỏng</small></h3>
      <dl class="w-kpis" style="--n:2"><div><dt>110</dt><dd>kịch bản lừa đảo tiếng Việt đã chạy</dd></div><div><dt>17</dt><dd>ca tấn công chèn lệnh đã chạy</dd></div></dl>
      <p class="w-fine">Chưa chạy với mô hình ngôn ngữ thật, nên chưa công bố tỷ lệ phát hiện.</p></section></div></div>`;

  const WEEKS = [['28/9', 22], ['5/10', 31], ['12/10', 28], ['19/10', 35], ['26/10', 30], ['2/11', 41], ['9/11', 33], ['16/11', 37]];
  const TOP5 = [['Việc nhẹ lương cao', 34], ['Bắt cóc online', 21], ['Link giả cơ quan nhà nước', 17], ['Ảnh chuyển khoản giả', 15], ['Giả danh công an', 13]];
  const partner = () => `
    <div class="w-head"><h2>Bảng điều khiển đối tác</h2><p>Một trường đại học (ví dụ) · tuần 16–22/11/2026</p><span class="w-tag">${ic('info')}Dữ liệu minh họa · ẩn danh, chỉ số gộp</span></div>
    <dl class="w-kpis big" style="--n:4;border-bottom:1px solid var(--rule)">
      <div><dt>1.240</dt><dd>người được bảo vệ</dd></div><div><dt>37</dt><dd>lần khoảng dừng an toàn trong tuần</dd></div>
      <div><dt>212</dt><dd>lượt Hỏi nhanh trong tuần</dd></div><div><dt>68%</dt><dd>hoàn thành bài diễn tập đầu năm học</dd></div></dl>
    <div class="w-grid"><div class="w-c7"><section class="w-sec"><h3>Khoảng dừng an toàn theo tuần <small>8 tuần gần nhất</small></h3>
      <svg class="w-chart" viewBox="0 0 560 210" role="img" aria-label="Biểu đồ cột minh họa: số lần khoảng dừng an toàn mỗi tuần, từ 22 đến 41 lần, tuần này 37 lần.">
        <path d="M0 176.500h560" stroke="#B9B1A3"/>${WEEKS.map(([w, v], k) => `<rect x="${12 + k * 68}" y="${176 - v * 3.6}" width="44" height="${v * 3.6}" rx="3" fill="${k === 7 ? '#C4561D' : '#1F3A5F'}"/>
        <text class="v" x="${34 + k * 68}" y="${168 - v * 3.6}" text-anchor="middle">${v}</text><text x="${34 + k * 68}" y="196" text-anchor="middle">${w}</text>`).join('')}</svg></section></div>
    <div class="w-c5"><section class="w-sec"><h3>5 thủ đoạn gặp nhiều trong tuần</h3><ol class="w-bars">
      ${TOP5.map(([t, v]) => `<li><span>${t}</span><em>${v}%</em><i style="--v:${v * 2.6}%"></i></li>`).join('')}</ol></section></div>
    <div class="w-c7"><section class="w-sec"><h3>Hoàn thành diễn tập theo khóa</h3><ol class="w-bars">
      ${[['Năm nhất', 81], ['Năm hai', 66], ['Năm ba và năm cuối', 57]].map(([t, v]) => `<li><span>${t}</span><em>${v}%</em><i style="--v:${v}%"></i></li>`).join('')}</ol></section></div>
    <div class="w-c5"><section class="w-sec"><h3>Đối tác không bao giờ thấy</h3><ul class="w-rows">
      ${['Tên và số điện thoại của từng người', 'Nội dung tin nhắn, cuộc gọi, giao dịch', 'Nhóm dưới 20 người, để không ai bị nhận ra'].map((t) => `<li>${ic('x')}<div>${t}</div></li>`).join('')}</ul></section></div></div>
    <p class="w-fine">Mọi con số trên trang này là minh họa, không phải số đo thật.</p>`;
  const WPAGES = { family, agents, partner };

  /* ───────── Vẽ ───────── */
  const stHtml = (m) => m.st.map(([k, scope]) => `<p class="st st-${k}"><b>${ST[k]}</b><span>${scope}</span></p>`).join('');
  const cap = (m) => `Nguyên mẫu giao diện · dữ liệu minh họa · ${[...new Set(m.st.map(([k]) => ST[k]))].join(' + ')}`;

  function render() {
    validS();
    const m = meta(), mobile = S.view === 'mobile', active = document.activeElement;
    const key = active && active !== document.body && ['go', 's', 'do', 'v', 'id', 'page', 'chk'].map((a) => (a in active.dataset ? `[data-${a}="${active.dataset[a]}"]` : '')).join('');
    $('#pMobile').hidden = !mobile; $('#pWeb').hidden = mobile;
    $$('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === S.view)));

    if (mobile) {
      const tabs = Object.keys(TABS), html = `${sbar}<div class="p-app${S.large ? ' is-large' : ''}">${SCREENS[S.tab]()}${tabbar()}</div>`;
      const scr = $('#pScreen'), kept = scr.querySelector('.p-body, .p-chat'), y = kept ? kept.scrollTop : 0, same = painted === `${S.tab}:${S.s}`;
      scr.innerHTML = html;
      const pane = scr.querySelector('.p-body, .p-chat');
      if (same && pane) pane.scrollTop = y; else if (pane && pane.classList.contains('p-body')) pane.classList.add('enter');
      const chat = scr.querySelector('.p-chat'); if (chat) chat.scrollTop = chat.scrollHeight;
      if (scr.querySelector('.p-modal')) $$('.p-top, .p-body, .p-tabbar', scr).forEach((el) => { el.inert = true; }); // hộp thoại mở: phần nền không nhận focus
      painted = `${S.tab}:${S.s}`;
      $('#pSide').innerHTML = `<p class="p-eyebrow">Ứng dụng di động · mục ${tabs.indexOf(S.tab) + 1}/5</p><h2>${m.t}</h2><p class="p-desc">${m.d}</p>
        <div class="p-stlist">${stHtml(m)}</div>
        <div class="p-ctl"><h3>Cỡ chữ</h3><button type="button" class="p-toggle" role="switch" aria-checked="${S.large}" data-do="large"><i></i>
          <span>Chữ lớn<small>Chế độ cho người cao tuổi: chữ từ 20px, nút từ 64px, mỗi màn tối đa hai việc chính.</small></span></button></div>
        ${JUMPS[S.tab] ? `<div class="p-ctl"><h3>Xem nhanh các trạng thái</h3><div class="p-jump">${JUMPS[S.tab].map(([s, t]) =>
          `<button type="button" data-s="${s}" aria-pressed="${S.s === s}">${t}</button>`).join('')}</div></div>` : ''}`;
      $('#pCapM').textContent = cap(m);
    } else {
      const pages = Object.keys(PAGES), main = $('#wMain');
      $('#wNav').innerHTML = Object.entries(PAGES).map(([id, [icn, label, group]]) =>
        `<h3>${group}</h3><button type="button" data-page="${id}"${S.page === id ? ' aria-current="page"' : ''}>${ic(icn)}${label}</button>`).join('');
      main.innerHTML = WPAGES[S.page]();
      main.setAttribute('aria-label', m.t); main.setAttribute('role', 'region');
      if (painted !== `web:${S.page}`) { main.scrollTop = 0; main.classList.remove('enter'); void main.offsetWidth; main.classList.add('enter'); }
      painted = `web:${S.page}`;
      $('#pUrl').textContent = `safepause.example/${PAGES[S.page][3]}`;
      $('#pWebHead').innerHTML = `<div><p class="p-eyebrow">Web · trang ${pages.indexOf(S.page) + 1}/3</p><h2>${m.t}</h2><p class="p-desc">${m.d}</p></div><div class="p-stlist">${stHtml(m)}</div>`;
      $('#pCapW').textContent = cap(m);
      fit();
    }

    // giữ focus sau khi vẽ lại: nút cũ nếu còn, không thì hộp thoại / vùng nội dung mới
    if (key) {
      const root = mobile ? $('#pMobile') : $('#pWeb');
      const again = $$(key, root).find((el) => el.getClientRects().length);
      const modal = $('.p-modal .p-btn, .p-modal .p-textbtn');
      (modal && !(again && again.closest('.p-modal')) ? modal : again || (mobile ? $('#pScreen .p-body, #pScreen .p-chat') : $('#wMain')))?.focus({ preventScroll: true });
    }
    $('#pLive').textContent = m.t;
    const p = new URLSearchParams(mobile ? { view: 'mobile', tab: S.tab } : { view: 'web', page: S.page });
    if (mobile && S.s) p.set('s', S.s);
    if (mobile && S.large) p.set('large', '1');
    if (clean) p.set('clean', '1');
    try { history.replaceState(null, '', `?${p}`); } catch { /* vài trình duyệt cấm đổi URL khi mở file trực tiếp: bỏ qua */ }
  }

  function fit() { // khung trình duyệt 1240 px: thu nhỏ cho vừa bề ngang; khi chụp (?clean=1) thu cho vừa cả khung nhìn
    const br = $('#pBrowser'), ph = $('#pMobile .p-device');
    if (clean) {
      br.style.zoom = Math.min(1.5, innerWidth / 1290, innerHeight / 870);
      ph.style.zoom = Math.min(1.6, innerWidth / 400, innerHeight / 760);
    } else br.style.zoom = Math.max(0.6, Math.min(1, $('#pScroll').clientWidth / 1243));
  }
  addEventListener('resize', fit);

  const go = (s) => { clearTimeout(timer); S.s = s; render(); };
  const load = (next) => { S.next = next; go('loading'); timer = setTimeout(() => go(next), 1100); };
  function toast(t) {
    const a = $('#pScreen .p-app'); a.querySelector('.p-toast')?.remove();
    const d = Object.assign(document.createElement('p'), { className: 'p-toast', textContent: t }); d.setAttribute('role', 'status');
    a.append(d); setTimeout(() => d.remove(), 2600);
  }

  const DO = {
    large() { S.large = !S.large; render(); },
    call() { toast('Đang mở trình gọi tới Hoa (vợ)…'); },
    paste() { S.askText = PASTE; render(); $('#pq').focus(); },
    shot() { go('shot1'); timer = setTimeout(() => go('shot2'), 1900); },
    consent() { load('shot3'); },
    retry() { if (!S.askText) S.askText = PASTE; S.askRes = null; load(S.next === 'shot3' ? 'shot3' : 'result'); },
    again() { S.askText = ''; S.askRes = null; S.sent = false; go(''); },
    share() { S.sent = true; render(); },
    mic() { toast('Giữ nút để nói. Đây là câu mẫu.'); },
    voiceCheck() { S.askText = VOICE; S.askRes = null; S.sent = false; load('result'); },
    pw(b) { S.pw = b.dataset.v; render(); },
    close() { S.pw = ''; go(''); },
    drill() { S.picks = []; go('chat'); },
    pick(b) { S.picks.push(b.dataset.v); go(S.picks.length >= DRILL.length ? 'review' : 'chat'); },
    decide(b) { S.decided = b.dataset.v; render(); },
    queue(b) { S.queue[b.dataset.id] = b.dataset.v; render(); },
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.view) { S.view = b.dataset.view; return render(); }
    if (b.dataset.page) { S.page = b.dataset.page; return render(); }
    if (b.dataset.go) { clearTimeout(timer); S.tab = b.dataset.go; S.s = b.dataset.s || ''; S.sent = false; return render(); }
    if (b.dataset.do) return DO[b.dataset.do](b);
    if ('s' in b.dataset) { if (b.dataset.s === 'review' && S.picks.length < DRILL.length) S.picks = ['risky', 'safe', 'safe']; if (b.dataset.s === 'chat') S.picks = []; S.pw = ''; go(b.dataset.s); }
  });
  document.addEventListener('submit', (e) => {
    if (!e.target.matches('[data-form="ask"]')) return;
    e.preventDefault();
    const v = $('#pq').value.trim();
    if (!v) { $('#pqErr').textContent = 'Bạn dán hoặc gõ nội dung vào ô trên trước nhé.'; return $('#pq').focus(); }
    S.askText = v; S.askRes = null; S.sent = false; load('result');
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'pq') S.askText = e.target.value; });
  document.addEventListener('change', (e) => { if (e.target.dataset.chk) S.checks[e.target.dataset.chk] = e.target.checked; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('.p-modal')) DO.close(); });

  if (S.s === 'review') S.picks = ['risky', 'safe', 'safe'];
  render(); fit();
  window.Proto = { state: S, meta: () => { const m = meta(); return { key: metaKey(), title: m.t, desc: m.d, status: m.st.map(([k, scope]) => ({ label: ST[k], scope })) }; } };
})();
