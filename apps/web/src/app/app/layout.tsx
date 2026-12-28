import type { Metadata } from "next";
import { AppShell } from "@/components/sp/app/shell";
import { spViewport } from "@/components/sp/root";
import "../sp-app.css";

export const viewport = spViewport;
export const metadata: Metadata = { title: "Hỏi nhanh", robots: { index: false } };

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return <AppShell>{children}</AppShell>;
}
