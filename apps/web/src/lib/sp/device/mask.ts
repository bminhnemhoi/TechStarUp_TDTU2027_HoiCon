// Che dữ liệu cá nhân NGAY TRÊN MÁY trước khi bất cứ thứ gì rời điện thoại (spec 060 §4, §6).
// `maskText` phải cho cùng kết quả với `mask_text` của backend (backend/src/hoicon/domain/pii.py); bộ so khớp ở
// e2e/sp-device.spec.ts dùng đầu ra thật của Python. Không dùng lookbehind: Safari < 16.4 báo lỗi cú pháp cả gói mã.

export type HashedNumber = { h1: string; last3: string; bank?: string };
export type Prepared = {
  /** Chữ đã che, đúng thứ sẽ gửi đi. */
  text: string;
  /** Liên kết: giao thức + tên miền + đường dẫn, đã bỏ phần sau dấu `?` và `#`. */
  links: string[];
  phones: HashedNumber[];
  accounts: HashedNumber[];
  /** Số chỗ đã che, để nói cho người dùng biết. */
  maskedCount: number;
};

const D = "\\p{Nd}";
const W = "\\p{L}\\p{N}_";
const S = "\\s\\x1c-\\x1f\\x85";

const EMAIL = new RegExp(`[${W}.+\\-]+@[${W}\\-]+(?:\\.[${W}\\-]+)+`, "gu");
const DIGITS = new RegExp(
  `(?:\\+[${S}]*)?${D}(?:(?:,(?=${D}{3}(?!${D}))|[${S}.\\-_/()]*)${D}){3,}(?!${D})`,
  "gu",
);
const MONEY_UNIT = new RegExp(
  `^[^\\S\\n]*(?:đ|₫|đồng|dong|vnd|vnđ|k|nghìn|nghin|ngàn|ngan|triệu|trieu|tr|tỷ|tỉ|ty)(?![${W}])`,
  "iu",
);
const VN_MOBILE = /^(?:0|84)[35789]\d{8}$/;
const ANY_DIGIT = new RegExp(D, "u");
const CODE = `(?:^|[^${W}])(?:otp|pin|cvv|cvc|code|passcode|password|mật[${S}]+khẩu|mat[${S}]+khau|mã|ma)(?![${W}])`;
const CODE_WORD = new RegExp(CODE, "iu");
const CODE_FOLLOWS = new RegExp(`^[^${W}]*(?:là|la|is)(?:[${S}]+(?:your|the))?${CODE}`, "iu");
const ACCOUNT_LEADS = new RegExp(
  `(?:^|[^${W}])(?:s?tk|ctk|tài[${S}]*khoản|tai[${S}]*khoan|account|acc)` +
    `(?:[^${W}]+(?:số|so|là|la|này|nay|sau|nh|ngân[${S}]+hàng|ngan[${S}]+hang|[${W}]*bank|vcb|tcb|acb|mb|bidv|vib|shb|msb|ctg))*[^${W}]*$`,
  "iu",
);
const CONTEXT = 40; // ký tự cùng câu đứng trước/sau dãy số, đúng như _CONTEXT ở pii.py

const onlyDigits = (raw: string) => raw.replace(/\P{Nd}/gu, "");

function isPlausibleMoney(raw: string, digits: string): boolean {
  if (/^[0+]/.test(raw.trimStart())) return false;
  const count = digits.length;
  if (count > 12) return false;
  if (count >= 10 || (count === 9 && "35789".includes(digits[0]))) return digits.endsWith("000000");
  return true;
}

/** Dãy này (hoặc nhóm cuối của nó) có thể là OTP/mã ⇒ không được để lại 3 số cuối. */
function mayBeCode(raw: string, digits: string, before: string, after: string): boolean {
  const named = CODE_WORD.test(before) || CODE_FOLLOWS.test(after);
  if (digits.length <= 8) return named || digits.length < 6 || !ACCOUNT_LEADS.test(before);
  // Dãy dài viết liền một mã 6–8 số ở cuối ("<số điện thoại> 123456"): 3 số cuối sẽ là của mã.
  const last = raw.split(/\P{Nd}/u).at(-1)!.length;
  return last >= 6 && last <= 8 && (named || digits.length - last >= 8);
}

function label(digits: string, code: boolean): string {
  if (VN_MOBILE.test(digits)) return `[SĐT ***${digits.slice(-3)}]`;
  return code ? "[MÃ]" : `[SỐ ***${digits.slice(-3)}]`;
}

/**
 * Thay mọi dãy ≥ 4 chữ số không phải số tiền bằng nhãn. `onNumber` được báo từng dãy đã thay; `code` đúng khi dãy có thể là
 * mã (OTP, PIN…), kể cả số dạng điện thoại đứng trước "là mã…": những dãy này không được băm gửi đi dưới dạng nào.
 */
function replaceNumbers(text: string, onNumber?: (digits: string, start: number, end: number, code: boolean) => void): string {
  return text.replace(DIGITS, (match: string, offset: number) => {
    // Python có (?<!\d) ở đầu: dấu "+" đứng ngay sau một chữ số không thuộc về dãy số.
    const lead = match.startsWith("+") && offset > 0 && ANY_DIGIT.test(text[offset - 1]) ? match.length - match.slice(1).trimStart().length : 0;
    const raw = match.slice(lead);
    const digits = onlyDigits(raw);
    const start = offset + lead;
    const end = offset + match.length;
    const before = text.slice(Math.max(0, start - CONTEXT), start).split(/[.!?]/).at(-1)!;
    // "OTP 123456 k đưa ai nha": "k" là "không", không phải đơn vị tiền ⇒ sau chữ "mã" thì tiền phải có dấu nhóm.
    const grouped = /[.,]/.test(raw) || !CODE_WORD.test(before);
    if (grouped && MONEY_UNIT.test(text.slice(end, end + 24)) && isPlausibleMoney(raw, digits)) return match;
    const after = text.slice(end, end + CONTEXT);
    const code = mayBeCode(raw, digits, before, after);
    onNumber?.(digits, start, end, code || CODE_FOLLOWS.test(after));
    return match.slice(0, lead) + label(digits, code);
  });
}

export function maskText(input: string): string {
  return replaceNumbers(input.replace(EMAIL, "[EMAIL]"));
}

/** Cùng luật với PhoneHasher.kt; vector chung ở docs/schemas/fixtures/h1_vectors.json. */
export function toE164(raw: string): string | null {
  const s = raw.trim().replace(/[\p{Z}\p{Cf}\s.\-()/]/gu, "");
  const international = s.startsWith("+") || s.startsWith("00");
  const digits = s.startsWith("+") ? s.slice(1) : s.startsWith("00") ? s.slice(2) : s;
  if (!/^\d+$/.test(digits)) return null;
  let national: string;
  if (international && digits.startsWith("84")) national = digits.slice(2).replace(/^0/, "");
  else if (international) return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
  else if (digits.startsWith("0")) national = digits.slice(1);
  else if (digits.startsWith("84") && (digits.length === 11 || digits.length === 12)) national = digits.slice(2);
  else return null;
  return /^[1-9]\d{8,9}$/.test(national) ? `+84${national}` : null;
}

async function sha256(value: string): Promise<string | null> {
  if (!globalThis.crypto?.subtle) return null; // trang không có HTTPS: không băm được thì không gửi gì
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function hashPhone(raw: string): Promise<HashedNumber | null> {
  const e164 = toE164(raw);
  const h1 = e164 && (await sha256(`hoicon:v1:${e164}`));
  return e164 && h1 ? { h1, last3: e164.slice(-3) } : null;
}

export async function hashAccount(raw: string, bank?: string): Promise<HashedNumber | null> {
  const digits = onlyDigits(raw);
  if (digits.length < 6 || digits.length > 19) return null;
  const h1 = await sha256(`hoicon:acct:v1:${digits}`);
  return h1 ? { h1, last3: digits.slice(-3), ...(bank ? { bank } : {}) } : null;
}

// --- Liên kết -------------------------------------------------------------------------------------------------------

const URL_LIKE = /(?:https?:\/\/|www\.)[^\s<>"'“”‘’]+|(?:[\p{L}\d](?:[\p{L}\d-]{0,61}[\p{L}\d])?\.)+[a-z]{2,24}(?:\/[^\s<>"'“”‘’]*)?/giu;
// Tên miền trần chỉ nhận khi đuôi là tên miền hay gặp; tránh nhầm "xong.mai" (thiếu dấu cách sau dấu chấm) là liên kết.
const BARE_TLD =
  /\.(?:com|net|org|info|biz|vn|top|xyz|club|site|online|shop|store|live|vip|icu|cc|me|co|io|app|link|click|work|life|world|today|asia|pro|fun|space|tech|website|cfd|sbs|bond|lol|buzz|cyou|monster|quest|rest|bar|ink|one|win|bet|loan|finance|bank|gov|edu|us|uk|ru|cn|tk|ml|ga|cf|gq|ly|gl|gd|ee|eu|in|to|tv|ws|page|dev|ai|apk)$/i;

export function extractLinks(text: string): string[] {
  const found = new Set<string>();
  for (const match of text.replace(EMAIL, " ").matchAll(URL_LIKE)) {
    const raw = match[0].replace(/[.,;:!?)\]}]+$/, "");
    const explicit = /^https?:\/\//i.test(raw);
    if (!explicit && !/^www\./i.test(raw) && !BARE_TLD.test(raw.split("/")[0])) continue;
    try {
      const url = new URL(explicit ? raw : `https://${raw}`);
      if (!url.hostname.includes(".")) continue;
      // Phần sau "?" và "#" hay chứa số điện thoại, mã định danh: không cần để kiểm nên bỏ.
      let path = url.pathname;
      try {
        path = decodeURI(path);
      } catch {
        // giữ nguyên dạng mã hóa
      }
      found.add(url.origin + (path !== "/" && maskText(path) === path ? url.pathname : ""));
    } catch {
      // không phải liên kết hợp lệ
    }
    if (found.size >= 10) break;
  }
  return [...found];
}

// --- Gộp --------------------------------------------------------------------------------------------------------------

const ACCOUNT_HINT = /(?:stk|số\s*tk|so\s*tk|tài\s*khoản|tai\s*khoan|account|chủ\s*tk|ctk)/iu;
const ID_HINT = /(?:cccd|cmnd|căn\s*cước|can\s*cuoc|chứng\s*minh|otp|mã\s*xác|ma\s*xac|mật\s*khẩu)/iu;
const BANK_NAMES =
  /\b(vietcombank|vcb|techcombank|tcb|vietinbank|ctg|bidv|agribank|mbbank|mb\s?bank|mb|vpbank|tpbank|acb|sacombank|stb|hdbank|vib|shb|seabank|msb|ocb|eximbank|lpbank|scb|namabank|bacabank|pvcombank|momo|zalopay|viettelmoney)\b/iu;

/** Chuẩn bị nội dung gửi đi. Số điện thoại và số tài khoản chỉ còn mã băm + 3 số cuối; OTP, CCCD không gửi dạng nào. */
export async function prepare(input: string): Promise<Prepared> {
  // Chữ chép từ iPhone/macOS có thể ở dạng tách dấu (NFD): gộp lại để đơn vị tiền và từ khóa khớp được.
  const source = input.normalize("NFC").slice(0, 4000);
  const phones = new Map<string, HashedNumber>();
  const accounts = new Map<string, HashedNumber>();
  const pending: Promise<void>[] = [];
  let maskedCount = 0;
  let previousEnd = 0;

  const withoutEmail = source.replace(EMAIL, () => {
    maskedCount += 1;
    return "[EMAIL]";
  });
  const text = replaceNumbers(withoutEmail, (digits, start, end, code) => {
    maskedCount += 1;
    // Từ khóa chỉ tính cho con số đứng ngay sau nó: "STK 1903… Techcombank rồi gọi 09…" thì số sau là điện thoại.
    const before = withoutEmail.slice(Math.max(previousEnd, start - 40), start);
    previousEnd = end;
    const around = before + " " + withoutEmail.slice(end, end + 30);
    const raw = withoutEmail.slice(start, end);
    // "TPBank: 482913 là mã OTP…": tên ngân hàng đứng gần không biến mã thành số tài khoản.
    if (!code && !ID_HINT.test(before)) {
      pending.push(
        hashPhone(raw).then((phone) => {
          if (phone) phones.set(phone.h1, phone);
        }),
      );
      const bank = BANK_NAMES.exec(around)?.[1];
      if (digits.length >= 6 && (ACCOUNT_HINT.test(before) || (bank && !VN_MOBILE.test(digits)))) {
        pending.push(
          hashAccount(digits, bank?.toUpperCase()).then((account) => {
            if (account) accounts.set(account.h1, account);
          }),
        );
      }
    }
  });
  await Promise.all(pending);
  return {
    text,
    links: extractLinks(source),
    phones: [...phones.values()].slice(0, 10),
    accounts: [...accounts.values()].slice(0, 10),
    maskedCount,
  };
}
