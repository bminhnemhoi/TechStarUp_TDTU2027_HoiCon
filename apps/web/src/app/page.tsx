import type { Metadata } from "next";
import { Landing } from "@/components/landing/landing";
import { PwaRegister } from "@/components/sp/pwa";

export const metadata: Metadata = {
  title: { absolute: "SafePause: khoảng dừng trước khi chuyển tiền" },
  description:
    "Đang nghe số lạ mà mở app ngân hàng, SafePause hiện một khoảng dừng để bạn hỏi người nhà. Kiểm tin nhắn, hỏi người thân một chạm, không nghe lén.",
  alternates: { canonical: "/" },
};

// Trang mở đầu. PwaRegister cất sẵn /dung, /goi cho lúc mất mạng ngay từ lần ghé đầu.
export default function Page() {
  return (
    <>
      <PwaRegister />
      <Landing />
    </>
  );
}
