import type { Metadata, Viewport } from "next";
import { VideoCallScreen } from "@/components/sp/app/video-call-screen";
import { SpRoot, spViewport } from "@/components/sp/root";
import "../sp-app.css";

// Trang tĩnh: service worker lưu sẵn để mở được khi mất mạng. Đừng thêm gì phải chờ máy chủ.
export const dynamic = "force-static";
export const viewport: Viewport = { ...spViewport, themeColor: "#14273f" };
export const metadata: Metadata = { title: "Người thân gọi video hỏi tiền", description: "Ba việc cần làm trước khi chuyển tiền. Mở được cả khi mất mạng. SafePause không xem, không nghe cuộc gọi." };

export default function Page() {
  return (
    <SpRoot>
      <VideoCallScreen />
    </SpRoot>
  );
}
