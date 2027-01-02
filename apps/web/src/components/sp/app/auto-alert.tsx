"use client";

import { useCallback, useRef, useState } from "react";
import { autoAlert, type AutoBody, type AutoResult } from "@/lib/sp/alerts";
import { Icon } from "../icons";

/** Tự báo người thân đúng một lần cho mỗi lượt dừng, và nói thật điều đã xảy ra. Màn dừng không bao giờ chờ hàm này. */
export function useAutoAlert() {
  const last = useRef<Promise<AutoResult>>(Promise.resolve(null));
  const [result, setResult] = useState<AutoResult>(null);

  // Nối đuôi lượt trước: mở màn rồi trả lời liền tay vẫn chỉ gửi một lần. Lượt trước chắc chắn chưa tới nơi thì gửi lại.
  const send = useCallback((trigger: "risk" | "open", body: AutoBody) => {
    last.current = last.current.then(async (before) => {
      if (before && before !== "not-sent") return before;
      const now = (await autoAlert(trigger, body)) ?? before;
      setResult(now);
      return now;
    });
  }, []);

  const sent = typeof result === "object" ? result : null;
  const text = sent
    ? sent.pushed > 0
      ? "SafePause đã báo cho người thân của bác."
      : "Đã lưu lời nhắn, nhưng chưa máy nào của người thân kêu. Bác tự gọi cho họ nhé."
    : `${result === "unsure" ? "Chưa chắc đã báo được" : "Chưa báo được"} cho người thân. Bác tự gọi cho họ nhé.`;
  const note = result && (
    <p role="status" className="flex items-start gap-2 font-semibold">
      <Icon name={sent?.pushed ? "bell" : "alert"} className="mt-1 flex-none" /> {text}
    </p>
  );
  return { send, sent, note };
}
