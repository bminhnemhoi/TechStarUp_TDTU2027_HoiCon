"use client";

import { notFound } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { isUnauthorized, sp, type Me } from "@/lib/sp/api";
import { ErrorState, Skeleton } from "../ui";
import { AdminNav } from "./nav";

/**
 * Lớp che của trang quản trị: người ngoài thấy trang 404. Hỏi quyền từ trình duyệt vì ở máy chủ thật, container web cố ý
 * không có đường tới backend (infra/compose.prod.yml). Dữ liệu do `/v2/admin` tự kiểm quyền ở mỗi lời gọi.
 */
export function AdminGate({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [hidden, setHidden] = useState(false);
  const [problem, setProblem] = useState<unknown>(null);

  const load = useCallback(() => {
    sp.get<Me>("/me").then(
      (found) => (found.role === "admin" ? setMe(found) : setHidden(true)),
      (error) => (isUnauthorized(error) ? setHidden(true) : setProblem(error)),
    );
  }, []);
  useEffect(load, [load]);

  if (hidden) notFound();
  if (!me)
    return (
      <main id="noi-dung" className="mx-auto max-w-xl p-6">
        {problem ? (
          <ErrorState
            error={problem}
            onRetry={() => {
              setProblem(null);
              load();
            }}
          />
        ) : (
          <Skeleton lines={5} />
        )}
      </main>
    );
  return (
    <div className="sp-admin">
      <AdminNav name={me.display_name} />
      <main id="noi-dung">{children}</main>
    </div>
  );
}
