import type { Metadata } from "next";
import { InviteScreen } from "@/components/sp/app/invite-screen";
import { PublicFrame } from "@/components/sp/app/public-frame";
import { SessionProvider } from "@/components/sp/app/session";
import { spViewport } from "@/components/sp/root";
import "../../sp-app.css";

export const viewport = spViewport;
export const metadata: Metadata = { title: "Lời mời vào vòng tin cậy", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function Page({ params }: PageProps<"/moi/[code]">) {
  return (
    <PublicFrame>
      <SessionProvider>
        <InviteScreen code={(await params).code} />
      </SessionProvider>
    </PublicFrame>
  );
}
