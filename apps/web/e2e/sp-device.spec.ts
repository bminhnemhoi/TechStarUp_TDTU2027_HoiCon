// Lõi trên máy của SafePause: che số, băm, rút liên kết. Chạy thẳng trong Node, không cần trình duyệt hay máy chủ.
// Số trong tệp này là số hư cấu.
import { readFileSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import { extractLinks, hashPhone, maskText, prepare, toE164 } from "../src/lib/sp/device/mask";
import { crc16, parseVietQr } from "../src/lib/sp/device/qr";
import { localResult } from "../src/lib/sp/device/local-result";
import { scan } from "../src/lib/sp/device/rules";
import { PROCEDURES } from "../src/lib/sp/procedures";

const fixture = (name: string) =>
  JSON.parse(readFileSync(path.join(__dirname, "../../../docs/schemas/fixtures", name), "utf8"));
const sha = (value: string) => createHash("sha256").update(value).digest("hex");

test("che số giống hệt mask_text của máy chủ", () => {
  for (const { input, masked } of fixture("mask_vectors.json").vectors) expect(maskText(input), JSON.stringify(input)).toBe(masked);
});

test("chuẩn hóa và băm số điện thoại theo vector chung", async () => {
  for (const v of fixture("h1_vectors.json").vectors) {
    expect(toE164(v.input), v.note).toBe(v.e164);
    expect((await hashPhone(v.input))?.h1 ?? null, v.note).toBe(v.h1);
  }
});

test("tin lừa đảo: chữ gửi đi không còn số thô, số tài khoản đã băm", async () => {
  const p = await prepare(
    "Chị cọc 500.000đ vào STK 1903567890123 Techcombank rồi gọi 0900000001. Mã OTP 482913. Vào https://viec-lam.example/nhan?sdt=0900000001#x",
  );
  expect(p.text).toContain("500.000đ");
  expect(p.text.replace("500.000đ", "").replace(/\*{3}\d{3}/g, "")).not.toMatch(/\d{4}/);
  expect(p.links).toEqual(["https://viec-lam.example/nhan"]);
  expect(p.phones).toEqual([{ h1: sha("hoicon:v1:+84900000001"), last3: "001" }]);
  expect(p.accounts).toEqual([{ h1: sha("hoicon:acct:v1:1903567890123"), last3: "123", bank: "TECHCOMBANK" }]);
});

test("OTP và CCCD không được gửi đi dưới bất kỳ dạng nào, kể cả băm", async () => {
  for (const text of [
    "CCCD 001190012345, mã OTP là 0900000001",
    // Chữ "là mã…" đứng SAU dãy số, tên ngân hàng/ví đứng gần: vẫn là mã, không phải số tài khoản.
    "TPBank: 482913 la ma OTP giao dich cua Quy khach",
    "TPBank: 482913 là mã OTP giao dịch của Quý khách",
    "123456 la ma xac thuc MoMo cua ban",
    "123456 là mã xác thực MoMo của bạn",
    "Vietcombank: 0900000001 là mã xác thực, không chia sẻ",
  ]) {
    const p = await prepare(text);
    expect(p.phones, text).toEqual([]);
    expect(p.accounts, text).toEqual([]);
    expect(p.text, text).not.toMatch(/482913|123456|0900000001/);
  }
});

test("rút liên kết trần, bỏ câu thiếu dấu cách", () => {
  expect(extractLinks("vào vietcombank-xacthuc.top/dangnhap nhé, xong.mai gặp. www.vi-du.vn!")).toEqual([
    "https://vietcombank-xacthuc.top/dangnhap",
    "https://www.vi-du.vn",
  ]);
});

// Ca chung với máy chủ (hoicon.safepause.engine.signals.scan): hai bản lệch nhau một ca là đỏ.
test("luật trên máy cho cùng kết quả với máy chủ", () => {
  const rows = JSON.parse(readFileSync(path.join(__dirname, "../../../data/safepause/rules.vectors.json"), "utf8"));
  for (const row of rows) {
    const r = scan(row.text, row.trusted);
    const mine = { level: r.level, category: r.category, score: r.score, codes: [...r.codes].sort(), signals: r.signals.map((s) => [s.code, s.quote]) };
    expect(mine, JSON.stringify(row.text)).toEqual({ level: row.level, category: row.category, score: row.score, codes: row.codes, signals: row.signals });
  }
  console.log(rows.length, "ca khớp");
});

// Chờ máy chủ thì chưa kết tội link; mất mạng thì không còn ai tra hộ nên link ngoài sổ chính thức phải bị tính.
test("mất mạng: link lạ bị tính, trang chính thức và .gov.vn thì không", async () => {
  const text = (link: string) => `Vietcombank: Tài khoản của bạn vừa đăng nhập ở thiết bị lạ. Nếu không phải bạn, vào ${link} để hủy`;
  const levels = async (link: string) => {
    const p = await prepare(text(link));
    return [localResult(p).level, localResult(p, true).level];
  };
  const [waiting, offline] = await levels("http://vietcombank-huy.top");
  expect(waiting).toBe("unknown");
  expect(["high", "critical"]).toContain(offline);
  expect((await levels("https://vietcombank.com.vn@vietcombank-huy.top/a"))[1]).toBe(offline);
  for (const good of ["https://portal.vietcombank.com.vn/a", "https://dichvucong.gov.vn"]) expect((await levels(good))[1], good).toBe("unknown");
});

test("làm thủ tục đúng kênh: đủ nguồn có ngày, số gọi được, không nói an toàn, có trong danh sách mở khi mất mạng", () => {
  const worker = readFileSync(path.join(__dirname, "../public/sw.js"), "utf8");
  for (const topic of PROCEDURES) {
    expect(topic.steps, topic.id).toHaveLength(3);
    for (const { source } of [...topic.never, ...topic.scams]) expect(source, topic.id).toMatch(/, \d{1,2}\/20\d{2}$/);
    for (const { kind, value } of topic.official) if (kind === "hotline" && value !== "banks:*") expect(value.replace(/\s/g, ""), topic.id).toMatch(/^\d{4,10}$/);
    expect(JSON.stringify(topic), topic.id).not.toMatch(/an toàn/i);
    expect(worker, "public/sw.js thiếu mục này trong TOPICS").toContain(`"${topic.id}"`);
  }
});

test("giải mã VietQR: ngân hàng, số tài khoản, số tiền, nội dung, mã kiểm", () => {
  const tlv = (id: string, value: string) => id + String(value.length).padStart(2, "0") + value;
  const merchant = tlv("00", "A000000727") + tlv("01", tlv("00", "970436") + tlv("01", "1903567890")) + tlv("02", "QRIBFTTA");
  const body = tlv("00", "01") + tlv("01", "12") + tlv("38", merchant) + tlv("53", "704") + tlv("54", "500000") + tlv("58", "VN") + tlv("62", tlv("08", "dat coc")) + "6304";
  const qr = parseVietQr(body + crc16(body));
  expect(qr).toEqual({ bankBin: "970436", bankName: "Vietcombank", account: "1903567890", amount: 500000, memo: "dat coc", valid: true });
  expect(parseVietQr(body + "0000")?.valid).toBe(false);
  expect(crc16("123456789")).toBe("29B1"); // giá trị kiểm chuẩn của CRC-16/CCITT-FALSE
  for (const bad of ["", "https://vi-du.vn", "000201", "00020138", body.slice(0, 30)]) expect(parseVietQr(bad)).toBeNull();
});
