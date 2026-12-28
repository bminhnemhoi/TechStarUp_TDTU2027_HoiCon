import { PAUSE_MENU } from "@/lib/sp/shortcuts";

// Hai hộp của app Phím tắt, vẽ lại để mô phỏng. Chữ lấy đúng từ lib/sp/shortcuts.ts, cùng nguồn với phím tắt thật.

/** Tác vụ "Chọn từ menu" của phím tắt Khoảng dừng. */
export function ShortcutMenu({ onNo, onYes }: { onNo: () => void; onYes: () => void }) {
  return (
    <div className="sp-phone-menu" role="group" aria-label="Câu hỏi của phím tắt">
      <p>{PAUSE_MENU.prompt}</p>
      <button type="button" onClick={onNo}>
        {PAUSE_MENU.no}
      </button>
      <button type="button" onClick={onYes}>
        {PAUSE_MENU.yes}
      </button>
    </div>
  );
}

/** Tác vụ "Hiển thị cảnh báo". */
export function ShortcutAlert({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <div className="sp-phone-menu" role="group" aria-label="Cảnh báo của phím tắt">
      <p>{text}</p>
      <button type="button" onClick={onClose}>
        OK
      </button>
    </div>
  );
}
