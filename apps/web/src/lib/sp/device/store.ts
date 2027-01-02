// Những thứ CHỈ ở trên máy: người thân để gọi gấp, cỡ chữ, lựa chọn không dùng AI… Không có gì ở đây được gửi đi.
export type Stored = {
  "signed-in": boolean;
  /** Bản sao mức can thiệp của tài khoản (0–2), để /dung và /goi biết có tự báo người thân không mà không cần mạng. */
  "alert-level": 0 | 1 | 2;
  "large-text": boolean;
  /** Kiểm bằng luật và dữ liệu, không hỏi trợ lý AI. */
  "no-ai": boolean;
  /** Người sẽ gọi ở /dung. */
  family: { name: string; phone: string };
  /** Câu hỏi và câu trả lời gia đình tự đặt, để thử người tự xưng là người nhà. */
  password: { question: string; answer: string };
  /** Giờ vàng: ngân hàng đã chọn và việc đã làm. */
  golden: { bank: string; done: string[] };
  /** Lần nhờ người thân gần nhất, để còn thấy câu trả lời khi trình duyệt đóng trang giữa chừng. */
  waiting: { id: string; url: string; at: number };
  /** Mã tài khoản đã bấm Bật thông báo ở máy này: người khác đăng nhập vào thì máy không tự kêu theo họ. */
  "push-user": string;
};

export function readStore<K extends keyof Stored>(key: K): Stored[K] | null {
  try {
    const raw = localStorage.getItem(`sp:${key}`);
    return raw === null ? null : (JSON.parse(raw) as Stored[K]);
  } catch {
    return null; // chế độ riêng tư hoặc dữ liệu hỏng
  }
}

/** Trả false khi máy không cho lưu, để nơi gọi nói thật với người dùng. */
export function writeStore<K extends keyof Stored>(key: K, value: Stored[K] | null): boolean {
  try {
    if (value === null) localStorage.removeItem(`sp:${key}`);
    else localStorage.setItem(`sp:${key}`, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function clearStore() {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith("sp:")) localStorage.removeItem(key);
  } catch {
    // không có gì để xóa
  }
}
