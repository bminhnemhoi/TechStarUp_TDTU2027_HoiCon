"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { canSpeak, speak } from "@/lib/sp/device/speech";
import { Icon } from "../icons";

const never = () => () => {};

/** Đọc to khi được bấm, không bao giờ tự đọc. Đừng đặt ở màn đang nghe máy: loa ngoài thì đầu dây bên kia nghe thấy. */
export function ReadAloud({ text }: { text: string }) {
  const can = useSyncExternalStore(never, canSpeak, () => false);
  const [reading, setReading] = useState(false);
  useEffect(() => (reading ? speak(text, () => setReading(false)) : undefined), [reading, text]);
  if (!can) return null;
  return (
    <button type="button" aria-pressed={reading} onClick={() => setReading(!reading)} className="flex min-h-16 w-fit items-center gap-2 rounded-sp pr-3 font-semibold">
      <Icon name={reading ? "pause" : "message"} size={26} />
      <span className="underline underline-offset-4">{reading ? "Thôi đọc" : "Đọc to"}</span>
    </button>
  );
}
