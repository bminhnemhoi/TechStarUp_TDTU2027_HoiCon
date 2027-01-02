"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "./brand";
import { Icon } from "./icons";
import { Sheet } from "./overlay";
import { ButtonLink } from "./ui";

const NAV = [
  { href: "/cai-dat", label: "Cài lên điện thoại" },
  { href: "/gia", label: "Giá" },
  { href: "/to-chuc", label: "Trường học, doanh nghiệp" },
];

export function SiteHeader() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <header className="sp-wrap flex h-18 items-center justify-between gap-4">
      <Link href="/" aria-label="SafePause, về trang chủ" className="-mx-2 rounded-sp px-2 py-2">
        <Logo height={30} />
      </Link>
      <nav aria-label="Chính" className="hidden items-center gap-1 lg:flex">
        {NAV.map((item) => (
          <Link key={item.href} href={item.href} aria-current={path === item.href ? "page" : undefined} className="rounded-sp px-3.5 py-2.5 font-medium decoration-sp-stop decoration-2 underline-offset-8 hover:underline aria-[current=page]:underline">
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="flex items-center gap-2">
        <Link href="/dang-nhap" className="hidden rounded-sp px-3.5 py-2.5 font-medium underline-offset-8 hover:underline sm:block">
          Đăng nhập
        </Link>
        <ButtonLink href="/app" size="sm">
          Mở ứng dụng
        </ButtonLink>
        <button type="button" aria-label="Mở danh mục" aria-haspopup="dialog" onClick={() => setOpen(true)} className="-mr-2 grid size-12 place-items-center rounded-sp hover:bg-sp-sand lg:hidden">
          <Icon name="menu" size={26} />
        </button>
      </div>
      <Sheet open={open} onClose={close} title="SafePause">
        <nav aria-label="Danh mục" className="-mx-2 grid">
          {[{ href: "/app", label: "Kiểm một tin nhắn" }, ...NAV, { href: "/quyen-rieng-tu", label: "Quyền riêng tư" }, { href: "/dang-nhap", label: "Đăng nhập" }].map((item) => (
            <Link key={item.href} href={item.href} onClick={close} className="flex min-h-14 items-center justify-between rounded-sp px-2 text-sp-lead font-medium hover:bg-sp-sand">
              {item.label}
              <Icon name="chevron-right" className="text-sp-mute" />
            </Link>
          ))}
        </nav>
      </Sheet>
    </header>
  );
}
