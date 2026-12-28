import type { Metadata } from "next";
import { AuditScreen } from "@/components/sp/admin/audit";

export const metadata: Metadata = { title: "Nhật ký" };

export default function Page() {
  return <AuditScreen />;
}
