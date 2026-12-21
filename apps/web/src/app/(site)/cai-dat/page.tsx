import type { Metadata } from "next";
import { AndroidApp } from "@/components/sp/android-app";
import { InstallGuide } from "@/components/sp/install-guide";

export const metadata: Metadata = {
  title: "Cài lên điện thoại",
  description: "Tải app SafePause cho Android: nghe cùng khi số lạ gọi, cảnh báo ngay trên máy. Cài trên iPhone và Android: gõ lưng máy khi đang xem tin, câu hỏi mỗi lần mở app ngân hàng, nút nổi khi đang nghe máy. Không cần tài khoản.",
  alternates: { canonical: "/cai-dat" },
};

export default function InstallPage() {
  return (
    <>
      <div className="sp-wrap pt-8 pb-7 lg:pt-14">
        <h1 className="max-w-4xl font-serif text-sp-h1">Cài một lần, dùng lúc đang rối</h1>
        <p className="mt-4 max-w-2xl text-sp-lead text-sp-mute">Không cần tài khoản. Cài cho mình xong, cầm máy bố mẹ làm luôn.</p>
      </div>
      <AndroidApp />
      <InstallGuide />
    </>
  );
}
