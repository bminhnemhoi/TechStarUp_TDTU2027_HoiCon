import type { Viewport } from "next";
import type { ReactNode } from "react";
import { ToastProvider } from "./overlay";
import { PwaRegister } from "./pwa";

/** Đặt ở layout của mọi nhóm trang SafePause: `export const viewport = spViewport;` (tràn viền tai thỏ, màu thanh trạng thái). */
export const spViewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#FBF8F3" };

/**
 * Gốc của mọi trang SafePause: bật nền giấy, chữ mực và các lớp `sp-*`. Trang cũ không dùng nó nên giữ nguyên giao diện.
 * `large` = chế độ chữ lớn (Me.large_text), phóng mọi cỡ rem lên 125%.
 */
export function SpRoot({ large = false, children }: { large?: boolean; children: ReactNode }) {
  return (
    <div className="sp" data-large={large}>
      <PwaRegister />
      <ToastProvider>{children}</ToastProvider>
    </div>
  );
}
