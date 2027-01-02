"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { check, errorText, type CheckChannel, type CheckKind, type CheckResult } from "@/lib/sp/api";
import { prepare, type Prepared } from "@/lib/sp/device/mask";
import { localResult } from "@/lib/sp/device/local-result";

export type AskState =
  | { phase: "idle" }
  /** `result` = kết luận tạm từ luật trên máy hoặc luật + dữ liệu; null khi chưa có gì chắc để nói. */
  | { phase: "running"; prepared: Prepared; result: CheckResult | null }
  /** `localReason`: vì sao chỉ có kết quả trên máy; null = đã đối chiếu đủ với máy chủ. */
  | { phase: "done"; prepared: Prepared; result: CheckResult; localReason: string | null };

export type AskOptions = { kind?: CheckKind; channel?: CheckChannel; ai?: boolean };

/**
 * Một lượt hỏi ở `/app`: che số trên máy → luật trên máy (tức thì) → luật + dữ liệu của máy chủ → AI.
 * Không bao giờ kết thúc bằng lỗi trống: mất mạng hay máy chủ hỏng thì vẫn còn kết quả trên máy.
 */
export function useAsk() {
  const [state, setState] = useState<AskState>({ phase: "idle" });
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  const ask = useCallback(async (raw: string, { kind = "text", channel = "web", ai = true }: AskOptions = {}) => {
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    const prepared = await prepare(raw); // chữ thô dừng ở đây
    if (controller.signal.aborted) return;
    const local = localResult(prepared);

    // Chưa thấy gì thì chưa nói gì: "chưa đủ để kết luận" chỉ được hiện khi máy chủ cũng đã tra xong.
    setState({ phase: "running", prepared, result: local.level === "unknown" ? null : local });
    try {
      const body = { kind, channel, ai, text: prepared.text, links: prepared.links, phones: prepared.phones, accounts: prepared.accounts };
      const result = await check(body, (rules) => !controller.signal.aborted && setState({ phase: "running", prepared, result: rules }), controller.signal);
      if (!controller.signal.aborted) setState({ phase: "done", prepared, result, localReason: null });
    } catch (error) {
      if (!controller.signal.aborted) setState({ phase: "done", prepared, result: localResult(prepared, true), localReason: `${errorText(error)} Đây là kết quả kiểm bằng luật trên máy bạn.` });
    }
  }, []);

  const reset = useCallback(() => {
    abort.current?.abort();
    setState({ phase: "idle" });
  }, []);

  return { state, ask, reset };
}
