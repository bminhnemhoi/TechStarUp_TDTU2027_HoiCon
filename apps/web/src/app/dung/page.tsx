import type { Metadata, Viewport } from "next";
import { PauseScreen } from "@/components/sp/app/pause-screen";
import { SpRoot, spViewport } from "@/components/sp/root";
import "../sp-app.css";

// Trang tĩnh: service worker lưu sẵn để mở được khi mất mạng. Đừng thêm gì phải chờ máy chủ.
export const dynamic = "force-static";
export const viewport: Viewport = { ...spViewport, themeColor: "#14273f" };
export const metadata: Metadata = { title: "Khoan chuyển tiền đã", description: "Ba câu hỏi ngắn trước khi chuyển tiền. Mở được cả khi mất mạng." };

export default function Page() {
  return (
    <SpRoot>
      <PauseScreen />
    </SpRoot>
  );
}
