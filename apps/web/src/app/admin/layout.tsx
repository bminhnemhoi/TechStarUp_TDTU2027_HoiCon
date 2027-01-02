import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { AdminGate } from "@/components/sp/admin/gate";
import { SpRoot, spViewport } from "@/components/sp/root";
import "./admin.css";

export const viewport = spViewport;
export const metadata: Metadata = { title: { default: "Quản trị", template: "%s · Quản trị SafePause" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  // Khách chưa đăng nhập nhận đúng mã 404 như một trang không tồn tại; quyền quản trị do AdminGate và `/v2/admin` kiểm.
  if (!(await cookies()).has("sp_session")) notFound();
  return (
    <SpRoot>
      <a href="#noi-dung" className="sp-skip">
        Tới nội dung chính
      </a>
      <AdminGate>{children}</AdminGate>
    </SpRoot>
  );
}
