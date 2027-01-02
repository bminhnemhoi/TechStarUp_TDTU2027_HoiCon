"use client";

import { useEffect, useRef, useState } from "react";
import { readQr } from "@/lib/sp/device/qr";
import { Icon } from "../icons";
import { Button } from "../ui";

/** Camera quét mã ngay trong trang. Khung hình chỉ được đọc trong bộ nhớ máy, không lưu, không gửi. */
export function QrScanner({ onFound, onClose }: { onFound: (raw: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("", "NotFoundError");
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      const el = video.current;
      if (stopped || !el) return stream.getTracks().forEach((track) => track.stop());
      el.srcObject = stream;
      await el.play();
      setReady(true);
      const look = async () => {
        const raw = await readQr(el, 720).catch(() => null);
        if (stopped) return;
        if (raw) return onFound(raw);
        timer = setTimeout(look, 200);
      };
      void look();
    }
    start().catch((error: unknown) => {
      if (stopped) return;
      const name = error instanceof DOMException ? error.name : "";
      setProblem(
        name === "NotAllowedError"
          ? "Bạn chưa cho phép dùng camera. Bật trong cài đặt trình duyệt, hoặc chụp màn hình mã rồi bấm Ảnh."
          : "Không mở được camera. Bạn chụp màn hình mã rồi bấm Ảnh.",
      );
    });
    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [onFound]);

  return (
    <section aria-label="Quét mã QR" className="grid gap-3">
      {problem ? (
        <p role="alert" className="flex gap-2 rounded-sp bg-sp-sand px-4 py-3 font-medium">
          <Icon name="info" className="mt-0.5 flex-none" />
          {problem}
        </p>
      ) : (
        <div className="relative aspect-square overflow-hidden rounded-sp-lg bg-sp-deep">
          <video ref={video} muted playsInline className="size-full object-cover" aria-label="Hình từ camera" />
          <p role="status" className="absolute inset-x-0 bottom-0 bg-sp-deep/85 px-4 py-3 text-center font-medium text-sp-on-ink">
            {ready ? "Đưa mã QR vào giữa khung" : "Đang mở camera"}
          </p>
        </div>
      )}
      <Button variant="line" onClick={onClose}>
        Đóng camera
      </Button>
    </section>
  );
}
