import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { DemoScreen } from "@/components/sp/demo-screen";
import { SpRoot, spViewport } from "@/components/sp/root";
import { BANK_PHONES, CALLERS } from "@/lib/sp/call-playbook";
import { DEMO, DEMO_OPEN } from "@/lib/sp/demo";
import "../sp-app.css";
import "../(site)/site.css";

export const dynamic = "force-static";
export const viewport: Viewport = { ...spViewport, themeColor: "#4c2a85" };
export const metadata: Metadata = {
  title: "Thử một cuộc gọi lừa đảo",
  description: "Bài diễn tập ba phút: nghe một cuộc gọi giả công an từ đầu tới cuối và thử dừng lại. Không có ai gọi thật.",
  alternates: { canonical: "/demo" },
};

export default function Page() {
  if (!DEMO_OPEN) notFound();
  return (
    <SpRoot>
      <DemoScreen script={DEMO} callers={CALLERS} banks={BANK_PHONES} />
    </SpRoot>
  );
}
