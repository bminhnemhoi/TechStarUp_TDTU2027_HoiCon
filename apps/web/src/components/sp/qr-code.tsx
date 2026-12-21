"use client";

import { useEffect, useState } from "react";

/** Mã QR vẽ ngay trên máy, không gọi dịch vụ nào. `path` là đường dẫn trong web hoặc URL đầy đủ. Dùng ở /cai-dat, trang chủ, /demo. */
export function QrCode({ path, label }: { path: string; label: string }) {
  const [qr, setQr] = useState<{ d: string; size: number } | null>(null);
  useEffect(() => {
    let alive = true;
    void import("qrcode-generator").then(
      ({ default: qrcode }) => {
        const code = qrcode(0, "M");
        code.addData(new URL(path, location.origin).href);
        code.make();
        const size = code.getModuleCount();
        let d = "";
        for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) if (code.isDark(row, col)) d += `M${col} ${row}h1v1h-1z`;
        if (alive) setQr({ d, size });
      },
      () => {}, // mất mạng trước khi tải được bộ vẽ: ô trống, đường link bên cạnh vẫn dùng được
    );
    return () => {
      alive = false;
    };
  }, [path]);
  return (
    <div className="aspect-square rounded-sp-lg border border-sp-line bg-white p-5">
      {qr && (
        <svg viewBox={`0 0 ${qr.size} ${qr.size}`} shapeRendering="crispEdges" role="img" aria-label={label}>
          <path d={qr.d} fill="#14273F" />
        </svg>
      )}
    </div>
  );
}
