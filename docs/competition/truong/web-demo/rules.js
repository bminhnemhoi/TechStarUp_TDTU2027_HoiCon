/* Bộ luật mẫu của Hỏi nhanh — dùng chung cho demo.html (ô thử tự do) và app.html (nguyên mẫu giao diện).
   Sinh ra bằng cách tách nguyên khối từ app.js; sửa luật thì sửa ở đây. */
(() => {
  'use strict';
  /* ───────── Hỏi nhanh: luật mẫu chạy trên trình duyệt ─────────
     ponytail: luật từ khóa ngây thơ, có thể báo nhầm hoặc bỏ sót; bản thật dùng tác tử Xác minh phía máy chủ. */
  const strip = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
  const TLD = 'com|vn|net|org|info|top|vip|xyz|click|icu|online|site|cc|shop|live|club|buzz|work|example|test|me|ly|gl|co|io|app|link|gd|id|at';
  const HOST_RE = new RegExp(`(?:https?:\\/\\/|www\\.)?((?:[a-z0-9-]+\\.)+(?:${TLD}))\\b(\\/[^\\s]*)?`, 'g');
  const ODD_TLD = /\.(top|vip|xyz|click|icu|online|site|cc|shop|live|club|buzz|work|example|test)$/;
  const SHORT = ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'cutt.ly', 'rebrand.ly', 'is.gd', 's.id', 'shorturl.at', 'tiny.cc'];
  const OFFICIAL = ['gov.vn', 'vietcombank.com.vn', 'bidv.com.vn', 'agribank.com.vn', 'techcombank.com', 'mbbank.com.vn', 'vpbank.com.vn', 'momo.vn', 'zalopay.vn', 'shopee.vn', 'lazada.vn', 'tiki.vn'];
  const BRANDS = ['vneid', 'dichvucong', 'baohiemxahoi', 'congan', 'vietcombank', 'vcb', 'techcombank', 'bidv', 'agribank', 'mbbank', 'vpbank', 'tpbank', 'sacombank', 'vietinbank', 'momo', 'zalopay', 'shopee', 'lazada', 'tiki', 'nganhang', 'bank'];
  const PHONE_RE = /(?:\+?84|\b0)(?:[\s.-]?\d){8,10}\b/g;
  const TODO = {
    pay: 'Chưa chuyển khoản, chưa đặt cọc, chưa nộp bất kỳ khoản phí nào.',
    otp: 'Không đọc mã OTP hay mật khẩu cho bất kỳ ai, kể cả người xưng là ngân hàng.',
    link: 'Không bấm đường link. Cần thì tự mở ứng dụng chính thức hoặc gõ địa chỉ quen.',
    app: 'Chỉ cài ứng dụng từ CH Play hoặc App Store, không cài từ đường link.',
    auth: 'Cúp máy, rồi tự gọi lại số công khai của cơ quan đó để hỏi.',
    bill: 'Mở app ngân hàng của bạn xem biến động số dư. Chưa thấy tiền về thì chưa giao hàng.',
  };

  function analyze(raw) {
    const t = raw.toLowerCase(), u = strip(t), signs = [], todo = new Set();
    let score = 0;
    const hit = (w, label, advice) => { score += w; signs.push(label); if (advice) todo.add(TODO[advice]); };
    const has = (re) => re.test(u);

    if (has(/khong (duoc )?(noi|ke|bao) (voi|cho) (ai|nguoi nha|gia dinh|con)|giu bi mat|tuyet mat|dung noi voi ai/)) hit(2, 'Yêu cầu giữ bí mật, không cho hỏi người thân.');
    if (/gấp|khẩn/.test(t) || has(/ngay lap tuc|(nhan|lam|chuyen|nop) ngay|giao (hang )?(ngay|lien|gap)|chi con \d+|han chot|trong (vong )?\d+ ?(phut|gio|h)\b|sau \d+ ?(phut|gio|h)\b|(se|sap) bi khoa/)) hit(1, 'Hối thúc làm ngay, không cho thời gian suy nghĩ.');
    const safeAcc = has(/tai khoan (an toan|tam giu|trung gian)|phuc vu dieu tra/);
    if (safeAcc) hit(3, 'Bảo chuyển tiền vào “tài khoản an toàn”. Không cơ quan nào làm vậy.', 'pay');
    const bill = has(/(da|vua) (chuyen khoan|ck)\b|chuyen khoan (thanh cong|roi)|\bck roi|\bbill\b|bien lai|anh chup (man hinh|chuyen khoan)/);
    if (bill) hit(2, 'Bằng chứng chỉ là ảnh hoặc lời báo “đã chuyển khoản”, thứ rất dễ làm giả.', 'bill');
    const pay = !bill && has(/chuyen (tien|khoan)|nap tien|(dong|nop) phi|phi (xac minh|ho so|bao lanh|giai ngan)/);
    if (pay) hit(1, 'Đề nghị chuyển tiền hoặc nộp phí trước.', 'pay');
    const deposit = has(/dat coc|tien coc|\bcoc \d|coc truoc|phi giu cho|ung truoc/);
    if (deposit) hit(2, 'Đòi đặt cọc trước khi nhận việc hoặc nhận hàng.', 'pay');
    const otp = has(/\botp\b|ma xac (thuc|nhan|minh)|mat khau|ma pin|\bcvv\b|so the/);
    if (otp) hit(2, 'Hỏi mã OTP, mật khẩu hoặc số thẻ.', 'otp');
    if (has(/viec nhe|luong cao|cong tac vien|\bctv\b|chot don|lam nhiem vu|hoa hong|\d+ ?k ?\/ ?ngay|khong can kinh nghiem/)) hit(deposit ? 2 : 1, 'Lời mời việc nhẹ, thu nhập cao bất thường.');
    if (has(/cam ket (loi nhuan|lai)|(lai suat?|loi nhuan) \d+ ?%|nhan doi|bao loi|bao von|san (giao dich|tien ao|forex)/)) hit(2, 'Hứa lợi nhuận chắc chắn. Đầu tư thật không ai cam kết lãi.', 'pay');
    if (has(/trung thuong|qua tang|nhan thuong|hoan tien|tri an/)) hit(1, 'Báo trúng thưởng hoặc hoàn tiền bất ngờ.');
    if (has(/teamviewer|anydesk|ultraview|dieu khien tu xa|chia se man hinh/)) hit(3, 'Bảo cài phần mềm điều khiển từ xa hoặc chia sẻ màn hình.', 'app');
    if (has(/\.apk\b|cai (dat )?(app|ung dung) (qua|tu|theo) (link|duong dan)|tai (app|ung dung) (tai|qua|tu) (link|day)/)) hit(3, 'Bảo cài ứng dụng từ đường link, ngoài cửa hàng chính thức.', 'app');

    let badLink = false, official = '';
    const seen = new Set();
    for (const m of u.matchAll(HOST_RE)) {
      const host = m[1].replace(/^www\./, ''), path = m[2] || '';
      if (seen.has(host)) continue;
      seen.add(host);
      const code = `<code>${host}</code>`;
      if (OFFICIAL.some((o) => host === o || host.endsWith(`.${o}`))) { official = host; continue; }
      const flat = host.replace(/[^a-z0-9]/g, ''), brand = BRANDS.find((b) => flat.includes(b));
      if (SHORT.includes(host)) { hit(2, `Link rút gọn ${code} che mất địa chỉ thật.`, 'link'); badLink = true; continue; }
      if (brand) { hit(3, `Tên miền ${code} nhái một tên quen thuộc (“${brand}”) nhưng không phải địa chỉ chính thức.`, 'link'); badLink = true; }
      if (ODD_TLD.test(host)) { hit(1, `Đuôi tên miền lạ, hay gặp ở trang dựng vội: ${code}`, 'link'); badLink = true; }
      if (/xac-?minh|cap-?nhat|dinh-?danh|khoa-?tai-?khoan|nhan-?qua|hoan-?tien|trung-?thuong|login|dang-?nhap|verify|secure|otp/.test(host + path)) { hit(1, 'Địa chỉ chứa chữ dụ hoặc dọa như “cập nhật”, “xác minh”.', 'link'); badLink = true; }
    }
    if (has(/cong an|vien kiem sat|toa an|co quan dieu tra|can bo|co quan thue|chi cuc thue|dien luc|bao hiem xa hoi|vneid|dinh danh|ngan hang nha nuoc/)) {
      const combo = badLink || otp || pay || safeAcc;
      hit(combo ? 3 : 1, combo
        ? 'Mượn danh cơ quan chức năng để đòi tiền, OTP hoặc bấm link. Cơ quan nhà nước không làm việc theo cách này.'
        : 'Nhắc tới cơ quan chức năng. Hãy tự kiểm tra qua kênh chính thức.', 'auth');
    }

    const level = score >= 6 ? 'critical' : score >= 3 ? 'high' : score >= 1 ? 'medium' : 'none';
    if (level !== 'none') todo.add('Hỏi một người bạn tin trước khi làm theo.');
    else todo.add('Nếu có ai hối thúc chuyển tiền hoặc dặn giữ bí mật, hãy dừng lại và hỏi người thân.');
    return { level, score, signs, todo: [...todo].slice(0, 4), official, masked: (raw.match(PHONE_RE) || []).length };
  }

  window.SafeRules = { analyze };
})();
