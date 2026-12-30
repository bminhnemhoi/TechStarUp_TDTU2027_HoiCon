"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";

type InstallEvent = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

let installEvent: InstallEvent | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((notify) => notify());

/** Đăng ký service worker ở MỌI trang SafePause: chỉ cần ghé web một lần là `/dung` mở được khi mất mạng (spec 060). */
export function PwaRegister() {
  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault(); // giữ lại để mở từ nút "Cài SafePause", không bật ngang khi đang đọc
      installEvent = event as InstallEvent;
      changed();
    };
    const onInstalled = () => {
      installEvent = null;
      changed();
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then(async (registration) => {
          // Trang vừa mở, chưa ai làm dở việc gì: lúc này đổi sang bản mới là an toàn. Bản mới tự tải đủ trang khi được đổi.
          if (registration.waiting) return registration.waiting.postMessage("activate");
          if (sessionStorage.getItem("sp-shell")) return;
          // Lần đầu ghé: chờ các trang khẩn cấp cài xong rồi mới tải nốt các trang còn lại.
          const { active } = await navigator.serviceWorker.ready;
          active?.postMessage("refresh");
          sessionStorage.setItem("sp-shell", "1");
        })
        .catch(() => {}); // không có service worker thì web vẫn chạy, chỉ mất phần ngoại tuyến
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  return null;
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => void listeners.delete(notify);
};

export type Platform = "ios" | "android" | "desktop";
export const platformOf = (): Platform => {
  const ua = navigator.userAgent;
  // iPad đời mới tự xưng là Mac; phân biệt bằng màn cảm ứng.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  return /Android/.test(ua) ? "android" : "desktop";
};
const isInstalled = () => matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const never = () => () => {};

/** Trạng thái cài đặt. `install()` chỉ chạy khi `canPrompt` (Chrome, Edge); iPhone phải làm tay theo hướng dẫn ở /cai-dat. */
export function useInstall() {
  const canPrompt = useSyncExternalStore(subscribe, () => installEvent !== null, () => false);
  const installed = useSyncExternalStore(never, isInstalled, () => false);
  const platform = useSyncExternalStore<Platform | null>(never, platformOf, () => null);
  const install = useCallback(async () => {
    const event = installEvent;
    if (!event) return false;
    installEvent = null; // mỗi sự kiện chỉ dùng được một lần
    changed();
    await event.prompt();
    return (await event.userChoice).outcome === "accepted";
  }, []);
  return { canPrompt, installed, platform, install };
}
