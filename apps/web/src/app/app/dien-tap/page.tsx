import type { Metadata } from "next";
import { DrillScreen } from "@/components/sp/app/drill-screen";

export const metadata: Metadata = { title: "Diễn tập" };

export default function Page() {
  return <DrillScreen />;
}
