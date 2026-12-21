import type { Metadata } from "next";
import { Landing } from "@/components/landing/landing";

// Landing mới (đang duyệt). Chưa thay trang chủ "/" của Minh và chưa cho máy tìm kiếm lập chỉ mục.
export const metadata: Metadata = {
  title: "SafePause: khoảng dừng trước khi chuyển tiền",
  description:
    "Đang nghe số lạ mà mở app ngân hàng, SafePause hiện một khoảng dừng để bạn hỏi người nhà. Kiểm tin nhắn, hỏi người thân một chạm, không nghe lén.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/landing" },
};

export default function LandingPage() {
  return <Landing />;
}
