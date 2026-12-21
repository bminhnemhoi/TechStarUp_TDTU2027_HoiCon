"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Logo } from "../brand";
import { Icon, type IconName } from "../icons";
import { SpRoot } from "../root";
import { SessionProvider, useSession } from "./session";

const TABS: { href: string; label: string; icon: IconName; wideOnly?: boolean }[] = [
  { href: "/app", label: "Hỏi nhanh", icon: "message" },
  { href: "/app/vong-tin-cay", label: "Người thân", icon: "users" },
  { href: "/app/gio-vang", label: "Giờ vàng", icon: "clock" },
  { href: "/app/lich-su", label: "Lịch sử", icon: "history" },
  { href: "/app/dien-tap", label: "Diễn tập", icon: "flag", wideOnly: true }, // điện thoại: mở từ Cài đặt, thanh dưới giữ 5 mục
  { href: "/app/cai-dat", label: "Cài đặt", icon: "settings" },
];

function Frame({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { me, status, largeText } = useSession();
  return (
    <SpRoot large={largeText}>
      <a href="#noi-dung" className="sp-skip">
        Tới nội dung chính
      </a>
      <div className="sp-app">
        <nav aria-label="Ứng dụng" className="sp-app-nav">
          <Link href="/" className="sp-app-brand" aria-label="SafePause, về trang chủ">
            <Logo height={30} />
          </Link>
          <ul>
            {TABS.map((tab) => {
              const badge = tab.href === "/app/vong-tin-cay" ? (me?.unread_alerts ?? 0) : 0;
              return (
                <li key={tab.href} data-wide-only={tab.wideOnly}>
                  <Link href={tab.href} aria-current={path === tab.href ? "page" : undefined}>
                    <span className="relative">
                      <Icon name={tab.icon} size={25} />
                      {badge > 0 && <span className="sp-app-badge sp-num">{badge > 9 ? "9+" : badge}</span>}
                    </span>
                    <span>{tab.label}</span>
                    {badge > 0 && <span className="sr-only">, {badge} lời nhờ chưa trả lời</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
          <a href="/dung" className="sp-app-stop">
            <Icon name="pause" size={24} />
            Khoảng dừng
          </a>
        </nav>
        <div className="min-w-0">
          <header className="sp-app-top">
            <Link href="/" aria-label="SafePause, về trang chủ" className="-m-2 rounded-sp p-2">
              <Logo height={27} />
            </Link>
            {/* Thẻ <a> thường: trang dừng phải mở được từ bản lưu của service worker khi mất mạng */}
            <a href="/dung" className="sp-btn" data-variant="line" data-size="sm">
              <Icon name="pause" size={20} />
              Khoảng dừng
            </a>
          </header>
          {status === "offline" && (
            <p role="status" className="sp-app-offline">
              <Icon name="wifi-off" size={20} />
              Đang mất mạng. Vẫn kiểm được tin bằng luật trên máy.
            </p>
          )}
          <main id="noi-dung" className="sp-app-main">
            {children}
          </main>
        </div>
      </div>
    </SpRoot>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <Frame>{children}</Frame>
    </SessionProvider>
  );
}
