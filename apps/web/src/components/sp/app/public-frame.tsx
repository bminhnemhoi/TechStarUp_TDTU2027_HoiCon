import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "../brand";
import { SpRoot } from "../root";

/** Khung trang một việc cho người nhận link: chỉ có logo, không thanh điều hướng. */
export function PublicFrame({ children }: { children: ReactNode }) {
  return (
    <SpRoot>
      <header className="sp-app-top w-full">
        <Link href="/" aria-label="SafePause, về trang chủ" className="-m-2 rounded-sp p-2">
          <Logo height={27} />
        </Link>
      </header>
      <main className="sp-app-main text-sp-lead">{children}</main>
    </SpRoot>
  );
}
