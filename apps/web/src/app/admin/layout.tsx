import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { AdminNav } from "@/components/sp/admin/nav";
import { SpRoot, spViewport } from "@/components/sp/root";
import type { Me } from "@/lib/sp/api";
import "./admin.css";

export const viewport = spViewport;
export const metadata: Metadata = { title: { default: "Quản trị", template: "%s · Quản trị SafePause" }, robots: { index: false, follow: false } };

const API = process.env.HOICON_API_URL ?? "http://127.0.0.1:18000"; // giống next.config.ts

/** Người ngoài nhận đúng 404 như một trang không tồn tại. Đây là lớp che; dữ liệu do `/v2/admin` tự kiểm quyền ở mỗi lời gọi. */
async function requireAdmin(): Promise<Me> {
  const jar = await cookies();
  if (!jar.has("sp_session")) notFound();
  const res = await fetch(`${API}/v2/me`, { headers: { cookie: jar.toString() }, cache: "no-store" });
  if (res.status === 401) notFound();
  if (!res.ok) throw new Error(`GET /v2/me: ${res.status}`);
  const me = (await res.json()) as Me;
  if (me.role !== "admin") notFound();
  return me;
}

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const me = await requireAdmin();
  return (
    <SpRoot>
      <a href="#noi-dung" className="sp-skip">
        Tới nội dung chính
      </a>
      <div className="sp-admin">
        <AdminNav name={me.display_name} />
        <main id="noi-dung">{children}</main>
      </div>
    </SpRoot>
  );
}
