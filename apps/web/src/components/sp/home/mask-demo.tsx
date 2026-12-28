"use client";

import { useId, useState } from "react";
import { maskText } from "@/lib/sp/device/mask";

// Số và email hư cấu.
const EXAMPLE = "Tài khoản 1903 0000 0000 317 của chị bị khóa. Chị gọi 0900 000 001 hoặc viết về hotro@nganhang.example trong hôm nay để mở lại. Phí 50.000đ.";

/** Cùng hàm `maskText` mà ô hỏi nhanh dùng trước khi gửi, không phải hình minh họa. */
export function MaskDemo() {
  const id = useId();
  const [text, setText] = useState(EXAMPLE);
  const parts = maskText(text).split(/(\[(?:SĐT|SỐ|EMAIL|MÃ)[^\]]*\])/g);
  return (
    <div className="sp-slabs">
      <div className="sp-slab sp-mask bg-sp-sand">
        <label htmlFor={id} className="text-sp-h4">
          Trên máy bạn
        </label>
        <textarea id={id} value={text} maxLength={600} onChange={(event) => setText(event.target.value)} spellCheck={false} rows={5} className="sp-mask-text resize-none" />
      </div>
      <div className="sp-slab sp-mask sp-on-ink bg-sp-ink text-sp-on-ink">
        <p className="text-sp-h4">Những gì được gửi đi</p>
        <output htmlFor={id} className="sp-mask-text block whitespace-pre-wrap">
          {parts.map((part, i) =>
            i % 2 ? (
              <mark key={i} className="rounded bg-sp-stop-fill px-1.5 font-semibold whitespace-nowrap text-white">
                {part.slice(1, -1)}
              </mark>
            ) : (
              part
            ),
          )}
        </output>
      </div>
    </div>
  );
}
