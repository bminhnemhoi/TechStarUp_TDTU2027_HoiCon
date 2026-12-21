import type { Metadata } from "next";
import { PublicFrame } from "@/components/sp/app/public-frame";
import { spViewport } from "@/components/sp/root";
import "../sp-app.css";

export const viewport = spViewport;
// Link có mã riêng: không lập chỉ mục, không để lộ đường dẫn qua Referer.
export const metadata: Metadata = {
  title: "Người thân nhờ bạn xem giúp",
  description: "Mở để trả lời. Không cần tài khoản.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function SharedLayout({ children }: LayoutProps<"/x">) {
  return <PublicFrame>{children}</PublicFrame>;
}
