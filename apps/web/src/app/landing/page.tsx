import type { Metadata } from "next";
import { Landing } from "@/components/landing/landing";

// Địa chỉ cũ của landing, nay cũng là trang chủ "/". Giữ lại cho link đã gửi, không cho máy tìm kiếm lập chỉ mục.
export const metadata: Metadata = {
  title: "SafePause: khoảng dừng trước khi chuyển tiền",
  description:
    "Đang nghe số lạ mà mở app ngân hàng, SafePause hiện một khoảng dừng để bạn hỏi người nhà. Kiểm tin nhắn, hỏi người thân một chạm, không nghe lén.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/" },
};

export default function LandingPage() {
  return <Landing />;
}
