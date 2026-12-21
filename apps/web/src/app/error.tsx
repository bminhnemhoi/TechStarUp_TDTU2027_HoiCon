"use client";

import { SpRoot } from "@/components/sp/root";
import { Button, ButtonLink } from "@/components/sp/ui";

export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <SpRoot>
      <main className="sp-wrap grid min-h-dvh content-center justify-items-start gap-5 py-12">
        <h1 className="max-w-2xl font-serif text-sp-h1">Trang này bị lỗi</h1>
        <p className="max-w-xl text-sp-lead text-sp-mute">Lỗi ở phía chúng tôi, không phải do bạn. Đang bị giục chuyển tiền thì cứ dừng lại đã, rồi gọi người nhà.</p>
        <div className="flex flex-wrap gap-3">
          <Button size="lg" onClick={retry}>
            Thử lại
          </Button>
          <ButtonLink href="/dung" size="lg" variant="line">
            Mở khoảng dừng
          </ButtonLink>
        </div>
      </main>
    </SpRoot>
  );
}
