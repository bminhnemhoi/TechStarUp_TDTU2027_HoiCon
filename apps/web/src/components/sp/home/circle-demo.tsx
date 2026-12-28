"use client";

import { useState } from "react";
import { Icon } from "../icons";
import { Button, VerdictBadge } from "../ui";

/** Hai đầu của một lần hỏi: thẻ người thân nhận được, và dòng người hỏi thấy sau khi họ bấm. */
export function CircleDemo() {
  const [reply, setReply] = useState<"scam" | "call_me" | null>(null);
  return (
    <div className="rounded-sp-lg bg-sp-sheet p-5 shadow-sp-sheet sm:p-7" role="group" aria-label="Mô phỏng: người thân nhận được link">
      <p className="text-sp-sm text-sp-mute">Con gái mở link, thấy thế này:</p>
      <p className="mt-3 text-sp-lead font-semibold">Ba nhờ bạn xem giúp một tin nhắn</p>
      <p className="mt-2 text-sp-mute">
        <q>Trước 11 giờ anh chuyển tiền vào tài khoản tạm giữ [SỐ ***317] để xác minh.</q>
      </p>
      <p className="mt-4">
        <VerdictBadge level="critical" />
      </p>
      {reply ? (
        <div className="mt-5 grid gap-3 border-t border-sp-line pt-5" role="status">
          <p className="text-sp-sm text-sp-mute">Ba thấy ngay trên màn hình của mình:</p>
          <p className="flex items-start gap-2.5 text-sp-lead font-semibold">
            <Icon name={reply === "scam" ? "stop" : "phone"} className={`mt-1 flex-none ${reply === "scam" ? "text-sp-danger-text" : "text-sp-stop"}`} />
            {reply === "scam" ? "Con gái trả lời: “Lừa đảo đấy, đừng chuyển.”" : "Con gái trả lời: “Gọi cho con ngay.”"}
          </p>
          <Button variant="quiet" size="sm" onClick={() => setReply(null)} className="-ml-3 w-fit">
            Thử câu khác
          </Button>
        </div>
      ) : (
        <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
          <Button variant="danger" onClick={() => setReply("scam")}>
            Lừa đảo, đừng chuyển
          </Button>
          <Button variant="line" onClick={() => setReply("call_me")}>
            Gọi cho con ngay
          </Button>
        </div>
      )}
    </div>
  );
}
