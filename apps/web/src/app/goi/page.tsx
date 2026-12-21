import type { Metadata, Viewport } from "next";
import { CallScreen } from "@/components/sp/app/call-screen";
import { SpRoot, spViewport } from "@/components/sp/root";
import { BANK_PHONES, CALLERS } from "@/lib/sp/call-playbook";
import "../sp-app.css";

// Trang tĩnh: service worker lưu sẵn để mở được khi mất mạng. Đừng thêm gì phải chờ máy chủ.
export const dynamic = "force-static";
export const viewport: Viewport = { ...spViewport, themeColor: "#14273f" };
export const metadata: Metadata = { title: "Đang nghe máy lạ", description: "Một câu hỏi và một câu để nói rồi cúp máy. Mở được cả khi mất mạng. SafePause không nghe cuộc gọi." };

export default function Page() {
  return (
    <SpRoot>
      <CallScreen callers={CALLERS} banks={BANK_PHONES} />
    </SpRoot>
  );
}
