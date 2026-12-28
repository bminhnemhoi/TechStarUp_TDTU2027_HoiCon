import type { Metadata } from "next";
import { ReportsScreen } from "@/components/sp/admin/reports";

export const metadata: Metadata = { title: "Chờ duyệt" };

export default function Page() {
  return <ReportsScreen />;
}
