import { SpRoot, spViewport } from "@/components/sp/root";
import { SiteFooter } from "@/components/sp/site-footer";
import { SiteHeader } from "@/components/sp/site-header";
import "./site.css";

export const viewport = spViewport;

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <SpRoot>
      <a href="#noi-dung" className="sp-skip">
        Tới nội dung chính
      </a>
      <SiteHeader />
      <main id="noi-dung">{children}</main>
      <SiteFooter />
    </SpRoot>
  );
}
