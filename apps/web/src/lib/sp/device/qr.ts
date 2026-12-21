// Đọc mã QR trên máy (ảnh hoặc camera) và giải mã VietQR/EMVCo để người dùng thấy tiền sẽ đi đâu TRƯỚC khi quét bằng
// app ngân hàng. iOS Safari không có BarcodeDetector nên dùng jsQR (thư viện nhỏ, chỉ nạp khi cần).

export type VietQr = {
  bankBin: string;
  bankName: string | null;
  /** Số tài khoản thô: chỉ ở trong máy để băm và hiện 3 số cuối, không gửi đi. */
  account: string;
  amount: number | null;
  memo: string | null;
  /** Mã kiểm CRC đúng. Sai ⇒ mã hỏng hoặc bị sửa. */
  valid: boolean;
};

// Mã BIN NAPAS của các ngân hàng hay gặp (https://api.vietqr.io/v2/banks). Không có trong bảng ⇒ hiện mã BIN.
const BANKS: Record<string, string> = {
  "970436": "Vietcombank", "970415": "VietinBank", "970418": "BIDV", "970405": "Agribank", "970407": "Techcombank",
  "970422": "MB Bank", "970416": "ACB", "970432": "VPBank", "970423": "TPBank", "970403": "Sacombank", "970437": "HDBank",
  "970441": "VIB", "970443": "SHB", "970440": "SeABank", "970426": "MSB", "970448": "OCB", "970431": "Eximbank",
  "970449": "LPBank", "970429": "SCB", "970428": "Nam A Bank", "970409": "Bac A Bank", "970412": "PVcomBank",
  "970454": "BVBank", "970425": "ABBANK", "970427": "VietABank", "970419": "NCB", "970438": "BaoViet Bank",
  "970400": "Saigonbank", "970433": "VietBank", "970430": "PGBank", "970452": "KienlongBank", "970424": "Shinhan Bank",
  "970458": "UOB", "970457": "Woori Bank", "546034": "CAKE", "546035": "Ubank", "963388": "Timo", "971005": "Viettel Money",
  "971011": "VNPT Money", "970406": "DongA Bank (nay là Vikki Bank)", "970414": "MBV (trước là OceanBank)",
  "971025": "MoMo", "971101": "ZaloPay", "970446": "Co-opBank", "970408": "GPBank", "970434": "Indovina Bank",
  "970444": "CBBank", "970439": "Public Bank", "970442": "Hong Leong Bank", "970410": "Standard Chartered", "458761": "HSBC",
  "422589": "CIMB",
};

function parseTlv(data: string): Map<string, string> | null {
  const out = new Map<string, string>();
  for (let i = 0; i < data.length; ) {
    const header = /^(\d{2})(\d{2})$/.exec(data.slice(i, i + 4));
    if (!header) return null;
    const end = i + 4 + Number(header[2]);
    if (end > data.length) return null;
    out.set(header[1], data.slice(i + 4, end));
    i = end;
  }
  return out;
}

/** CRC-16/CCITT-FALSE theo EMVCo. */
export function crc16(text: string): string {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(text)) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function parseVietQr(raw: string): VietQr | null {
  const data = raw.trim();
  const root = data.startsWith("000201") ? parseTlv(data) : null;
  const merchant = root?.get("38") ? parseTlv(root.get("38")!) : null;
  if (!root || merchant?.get("00") !== "A000000727") return null;
  const beneficiary = parseTlv(merchant.get("01") ?? "");
  const bankBin = beneficiary?.get("00");
  const account = beneficiary?.get("01");
  if (!bankBin || !account) return null;
  const amount = Number(root.get("54"));
  return {
    bankBin,
    bankName: BANKS[bankBin] ?? null,
    account,
    amount: Number.isFinite(amount) && amount > 0 ? amount : null,
    memo: parseTlv(root.get("62") ?? "")?.get("08") ?? null,
    valid: root.get("63")?.toUpperCase() === crc16(data.slice(0, -4)),
  };
}

type Detector = { detect(source: CanvasImageSource): Promise<{ rawValue: string }[]> };
let detector: Detector | null | undefined;

async function nativeDetector(): Promise<Detector | null> {
  if (detector === undefined) {
    const Api = (globalThis as { BarcodeDetector?: { new (o: { formats: string[] }): Detector; getSupportedFormats(): Promise<string[]> } }).BarcodeDetector;
    const supported: string[] = (await Api?.getSupportedFormats().catch(() => [])) ?? [];
    detector = Api && supported.includes("qr_code") ? new Api({ formats: ["qr_code"] }) : null;
  }
  return detector;
}

/** Nội dung mã QR trong khung hình, hoặc null khi không thấy mã nào. */
export async function readQr(source: HTMLVideoElement | HTMLImageElement, maxSide = 1000): Promise<string | null> {
  const [w, h] = source instanceof HTMLVideoElement ? [source.videoWidth, source.videoHeight] : [source.naturalWidth, source.naturalHeight];
  if (!w || !h) return null;
  const native = await (await nativeDetector())?.detect(source).catch(() => []);
  if (native?.[0]?.rawValue) return native[0].rawValue;
  const { default: jsQR } = await import("jsqr");
  const scale = Math.min(1, maxSide / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const found = jsQR(data, canvas.width, canvas.height)?.data || null;
  canvas.width = canvas.height = 0;
  return found;
}

export async function readQrFromImage(file: Blob): Promise<string | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return (await readQr(img)) ?? (await readQr(img, 2000)); // mã nhỏ trong ảnh chụp màn hình lớn: thử lại ở cỡ to hơn
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}
