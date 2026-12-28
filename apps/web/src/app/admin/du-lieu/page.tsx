import type { Metadata } from "next";
import { DataSourcesScreen } from "@/components/sp/admin/data-sources";

export const metadata: Metadata = { title: "Nguồn dữ liệu" };

export default function Page() {
  return <DataSourcesScreen />;
}
