import type { Metadata } from "next";
import { LeadsScreen } from "@/components/sp/admin/leads";

export const metadata: Metadata = { title: "Tổ chức" };

export default function Page() {
  return <LeadsScreen />;
}
