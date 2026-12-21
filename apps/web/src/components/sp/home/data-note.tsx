"use client";

import { useEffect, useState } from "react";
import { sp } from "@/lib/sp/api";

type Stats = { threat_domains: number; data_updated_at: string | null };

/** Độ phủ dữ liệu, lấy từ máy chủ. API lỗi hoặc trả 0 thì cả câu về kho dữ liệu biến mất. */
export function DataNote() {
  const [stats, setStats] = useState<Stats | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    sp.get<Stats>("/stats/public", abort.signal)
      .then((data) => data.threat_domains > 0 && setStats(data))
      .catch(() => {});
    return () => abort.abort();
  }, []);
  return (
    <p className="sp-wrap pt-6 text-sp-mute lg:pt-10">
      <span className="block max-w-3xl">
        {stats ? (
          <>
            Đường link được tra trong kho <strong className="sp-num font-semibold text-sp-ink">{stats.threat_domains.toLocaleString("vi-VN")}</strong> tên miền lừa đảo đã bị báo cáo
            {stats.data_updated_at && <>, cập nhật {new Date(stats.data_updated_at).toLocaleDateString("vi-VN")}</>}. Không kho nào đủ hết chiêu lừa, nên SafePause
            còn đọc cách nói chuyện của tin: xưng là ai, đòi gì, có ép gấp hay bắt giấu người nhà không.
          </>
        ) : (
          "SafePause đọc cách nói chuyện của tin: xưng là ai, đòi gì, có ép gấp hay bắt giấu người nhà không."
        )}
      </span>
    </p>
  );
}
