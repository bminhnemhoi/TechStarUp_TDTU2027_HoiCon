import type { Metadata } from "next";
import { OrdersScreen } from "@/components/sp/admin/orders";

export const metadata: Metadata = { title: "Giữ chỗ" };

export default function Page() {
  return <OrdersScreen />;
}
