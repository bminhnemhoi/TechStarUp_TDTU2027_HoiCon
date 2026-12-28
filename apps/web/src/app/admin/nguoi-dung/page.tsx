import type { Metadata } from "next";
import { UsersScreen } from "@/components/sp/admin/users";

export const metadata: Metadata = { title: "Người dùng" };

export default function Page() {
  return <UsersScreen />;
}
