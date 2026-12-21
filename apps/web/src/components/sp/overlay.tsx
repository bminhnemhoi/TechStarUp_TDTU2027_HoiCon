"use client";

import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Icon, type IconName } from "./icons";

/**
 * <dialog> gốc: trượt từ dưới lên trên điện thoại, giữa màn trên máy tính. Trình duyệt lo bẫy tiêu điểm, phím Esc và trả tiêu điểm.
 * Chỉ dùng khi thật sự cần ngắt việc đang làm (xác nhận xóa, chọn người để hỏi).
 */
export function Sheet({ open, onClose, title, wide = false, children }: { open: boolean; onClose: () => void; title: string; wide?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="sp-sheet"
      data-wide={wide}
      aria-labelledby={id}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose(); // bấm ra nền
      }}
    >
      {open && (
        <div className="grid gap-4">
          <div className="flex items-start justify-between gap-4">
            <h2 id={id} className="font-serif text-sp-h3">
              {title}
            </h2>
            <button type="button" onClick={onClose} aria-label="Đóng" className="-mr-2 -mt-1 grid size-12 flex-none place-items-center rounded-sp hover:bg-sp-sand">
              <Icon name="x" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

type ToastItem = { id: number; text: string; icon: IconName };
const ToastContext = createContext<(text: string, icon?: IconName) => void>(() => {});

/** `const toast = useToast(); toast("Đã chép")`. Chỉ để xác nhận việc đã xong; lỗi cần làm lại thì hiện tại chỗ bằng ErrorState. */
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const next = useRef(0);
  const push = useCallback((text: string, icon: IconName = "check") => {
    const id = next.current++;
    setItems((list) => [...list.slice(-1), { id, text, icon }]);
    setTimeout(() => setItems((list) => list.filter((item) => item.id !== id)), Math.max(4000, text.length * 90));
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="sp-toasts" role="status">
        {useMemo(
          () =>
            items.map((item) => (
              <p key={item.id} className="sp-toast">
                <Icon name={item.icon} />
                {item.text}
              </p>
            )),
          [items],
        )}
      </div>
    </ToastContext.Provider>
  );
}
