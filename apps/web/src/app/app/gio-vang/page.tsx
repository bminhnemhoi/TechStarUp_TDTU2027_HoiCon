import type { Metadata } from "next";
import { GoldenScreen } from "@/components/sp/app/golden-screen";

export const metadata: Metadata = { title: "Giờ vàng" };

export default function Page() {
  return <GoldenScreen />;
}
