// Link iCloud của ba phím tắt, tạo trên iPhone: giữ vào phím tắt → Chia sẻ → Sao chép liên kết iCloud.
// Để null khi chưa có: /cai-dat ẩn nút tải và chỉ hiện cách tự tạo. Chỉ điền link đã thử trên máy thật.
export const ICLOUD_LINKS: { ask: string | null; pause: string | null; call: string | null } = { ask: null, pause: null, call: null };

/** Câu để đọc lên rồi cúp máy. Dùng ở /goi, /dung, phím tắt "Đang nghe máy". */
export const HANG_UP_LINE = "Tôi đang bận. Tôi cúp máy, lát tôi tự gọi lại.";

/** Kẻ gian hay "dắt" bác trả lời từng câu hỏi. Dùng ở /goi (bước cúp máy) và /dung (lúc đang hỏi). */
export const COACHED_LINE = "Ai dặn bác trả lời màn này thế nào, người đó đang lừa bác.";

/** Chữ trong phím tắt "Khoảng dừng" (spec 061, T1). Trang chủ, /cai-dat, /demo và phím tắt thật phải dùng cùng câu. */
export const PAUSE_MENU = {
  prompt: "Trợ lý AI SafePause: có ai đang giục bác chuyển tiền không?",
  no: "Không",
  yes: "Có hoặc không chắc",
  alert: "Khoan chuyển tiền. Cúp máy, rồi tự gọi lại số chính thức.",
  path: "/dung?tu=phim-tat",
} as const;

/** Chữ trong phím tắt "Đang nghe máy", gán vào nút nổi AssistiveTouch (spec 061, T2). */
export const CALL_ALERT = {
  text: `Trợ lý AI SafePause. Họ nhắc tới tiền, mã số, hay dặn giữ kín? Nói: “${HANG_UP_LINE}” Rồi bấm nút đỏ.`,
  path: "/goi?tu=nut-noi",
} as const;
