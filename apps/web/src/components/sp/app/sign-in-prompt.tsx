"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ButtonLink, EmptyState } from "../ui";

/** Màn cần tài khoản: nói được gì khi chưa có, rồi mới mời đăng nhập. `tiep` đưa người dùng quay lại đúng chỗ. */
export function SignInPrompt({ title, children }: { title: string; children: ReactNode }) {
  const back = `?tiep=${encodeURIComponent(usePathname())}`;
  return (
    <EmptyState
      title={title}
      action={
        <div className="flex flex-wrap gap-3">
          <ButtonLink href={`/dang-ky${back}`}>Tạo tài khoản</ButtonLink>
          <ButtonLink href={`/dang-nhap${back}`} variant="line">
            Đăng nhập
          </ButtonLink>
        </div>
      }
    >
      {children}
    </EmptyState>
  );
}
