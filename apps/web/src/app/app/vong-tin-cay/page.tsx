import type { Metadata } from "next";
import { CircleScreen } from "@/components/sp/app/circle-screen";

export const metadata: Metadata = { title: "Người thân" };

export default function Page() {
  return <CircleScreen />;
}
