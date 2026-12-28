"use client";

import { useSyncExternalStore } from "react";
import { QrCode } from "../qr-code";

const WIDE = "(min-width: 62rem)";
const watch = (notify: () => void) => {
  const query = matchMedia(WIDE);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};

/** Mã QR mở trang cài đặt trên điện thoại; chỉ hiện (và chỉ tải bộ vẽ) trên màn rộng. */
export function OpenOnPhone({ path = "/cai-dat" }: { path?: string }) {
  const wide = useSyncExternalStore(watch, () => matchMedia(WIDE).matches, () => false);
  return (
    <figure className="hidden w-60 gap-3 text-center lg:grid">
      {wide ? <QrCode path={path} label="Mã QR mở trang cài đặt SafePause" /> : <div className="aspect-square" />}
      <figcaption className="text-sp-sm text-sp-mute">Chĩa camera điện thoại vào đây để mở trang cài đặt</figcaption>
    </figure>
  );
}
