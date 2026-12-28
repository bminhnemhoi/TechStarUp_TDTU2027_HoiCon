"use client";

import type { ComponentProps } from "react";
import "@/app/sp-app.css";
import { Answer } from "../app/answer";
import { SessionProvider } from "../app/session";

/** Cùng màn kết quả với `/app`. Chỉ tải khi có người hỏi, nên trang chủ không gọi `/v2/me` và không gánh phần mã này. */
export default function AskAnswer(props: ComponentProps<typeof Answer>) {
  return (
    <SessionProvider>
      <Answer {...props} />
    </SessionProvider>
  );
}
