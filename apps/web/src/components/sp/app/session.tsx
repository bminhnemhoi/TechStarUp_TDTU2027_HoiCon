"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { SpApiError, isUnauthorized, sp, type Me } from "@/lib/sp/api";
import { levelOf } from "@/lib/sp/alerts";
import { syncPush } from "@/lib/sp/device/push";
import { readStore, writeStore } from "@/lib/sp/device/store";

type Session = {
  status: "loading" | "guest" | "user" | "offline";
  me: Me | null;
  largeText: boolean;
  refresh: () => Promise<void>;
  setMe: (me: Me | null) => void;
  setLargeText: (large: boolean) => void;
};

const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession phải nằm trong SessionProvider");
  return session;
}

/** Sự kiện trực tiếp (`alert`, `reply`) phát lại trên window để màn nào cần thì nghe: `sp:alert`, `sp:reply`. */
export function useLiveEvent(name: "alert" | "reply", handler: () => void) {
  useEffect(() => {
    window.addEventListener(`sp:${name}`, handler);
    return () => window.removeEventListener(`sp:${name}`, handler);
  }, [name, handler]);
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Session["status"]>("loading");
  const [me, setMeState] = useState<Me | null>(null);
  const [localLarge, setLocalLarge] = useState(false);

  const setMe = useCallback((next: Me | null) => {
    setMeState(next);
    setStatus(next ? "user" : "guest");
    writeStore("signed-in", next ? true : null); // để /dung biết có nên ghi thống kê hay không mà không phải gọi mạng
    writeStore("alert-level", next ? levelOf(next.consents) : null);
  }, []);

  const refresh = useCallback(async () => {
    try {
      setMe(await sp.get<Me>("/me"));
    } catch (error) {
      if (isUnauthorized(error)) setMe(null);
      else setStatus(error instanceof SpApiError && error.status === 0 ? "offline" : "guest");
    }
  }, [setMe]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- đọc lựa chọn lưu trên máy, chỉ có ở trình duyệt
    setLocalLarge(readStore("large-text") ?? false);
    void refresh();
    const onOnline = () => void refresh();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [refresh]);

  // Đăng nhập lại, hoặc bật lại "Gửi thông báo": máy chủ đã gỡ đăng ký cũ, không khai lại thì bật mà không kêu.
  const pushFor = me?.consents.push ? me.id : null;
  useEffect(() => {
    if (pushFor) void syncPush(pushFor).catch(() => {});
  }, [pushFor]);

  const signedIn = status === "user";
  useEffect(() => {
    if (!signedIn) return;
    const source = new EventSource("/v2/events");
    const forward = (event: Event) => {
      window.dispatchEvent(new Event(`sp:${event.type}`));
      if (event.type === "alert") void refresh(); // cập nhật số chưa đọc
    };
    source.addEventListener("alert", forward);
    source.addEventListener("reply", forward);
    return () => source.close();
  }, [signedIn, refresh]);

  const setLargeText = useCallback((large: boolean) => {
    writeStore("large-text", large);
    setLocalLarge(large);
  }, []);

  const value = useMemo(
    () => ({ status, me, largeText: me?.large_text ?? localLarge, refresh, setMe, setLargeText }),
    [status, me, localLarge, refresh, setMe, setLargeText],
  );
  return <SessionContext value={value}>{children}</SessionContext>;
}
