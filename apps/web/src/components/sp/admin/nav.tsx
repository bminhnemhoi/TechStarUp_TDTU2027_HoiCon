"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { errorText, sp } from "@/lib/sp/api";
import { dropPush } from "@/lib/sp/device/push";
import { Logo } from "../brand";
import { useToast } from "../overlay";
import { Button } from "../ui";

const ITEMS = [
  { href: "/admin", label: "Tổng quan" },
  { href: "/admin/bao-cao", label: "Chờ duyệt" },
  { href: "/admin/giu-cho", label: "Giữ chỗ" },
  { href: "/admin/to-chuc", label: "Tổ chức" },
  { href: "/admin/nguoi-dung", label: "Người dùng" },
  { href: "/admin/du-lieu", label: "Nguồn dữ liệu" },
  { href: "/admin/nhat-ky", label: "Nhật ký" },
];

export function AdminNav({ name }: { name: string }) {
  const path = usePathname();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLElement>(null);

  // Điện thoại: dải mục cuộn ngang, kéo mục đang mở vào tầm mắt.
  useEffect(() => {
    const strip = list.current;
    const current = strip?.querySelector<HTMLElement>("[aria-current]");
    if (strip && current) strip.scrollLeft = current.offsetLeft - strip.clientWidth / 3;
  }, [path]);

  async function signOut() {
    setBusy(true);
    try {
      await dropPush().catch(() => {}); // máy dùng chung: thoát rồi thì không kêu thay người cũ nữa
      await sp.post("/auth/logout");
      router.push("/");
    } catch (error) {
      setBusy(false);
      toast(errorText(error), "alert");
    }
  }

  return (
    <div className="sp-admin-rail sp-on-ink">
      <div className="flex items-center justify-between gap-3 px-4 lg:block lg:px-3">
        <Link href="/" aria-label="SafePause, về trang chủ" className="inline-block rounded-sp py-2">
          <Logo onInk height={28} />
        </Link>
        <p className="mt-4 text-sp-sm text-sp-on-ink-mute max-lg:hidden">Quản trị: {name}</p>
        <Button variant="quiet" size="sm" icon="logout" busy={busy} onClick={signOut} className="!text-sp-on-ink lg:hidden">
          Đăng xuất
        </Button>
      </div>
      <nav ref={list} aria-label="Quản trị" className="sp-admin-nav">
        {ITEMS.map((item) => (
          <Link key={item.href} href={item.href} aria-current={path === item.href ? "page" : undefined}>
            {item.label}
          </Link>
        ))}
      </nav>
      <Button variant="line" size="sm" icon="logout" busy={busy} busyText="Đang thoát" onClick={signOut} className="mx-3 mt-auto w-fit max-lg:hidden">
        Đăng xuất
      </Button>
    </div>
  );
}
