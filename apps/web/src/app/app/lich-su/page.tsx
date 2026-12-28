import type { Metadata } from "next";
import { HistoryScreen } from "@/components/sp/app/history-screen";

export const metadata: Metadata = { title: "Lịch sử" };

export default function Page() {
  return <HistoryScreen />;
}
