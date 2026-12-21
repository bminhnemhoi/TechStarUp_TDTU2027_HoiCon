import type { Level } from "@/lib/sp/api";
import type { IconName } from "../icons";

/** Hình đi kèm mức rủi ro. `unknown` là dấu hỏi, không phải khiên hay dấu tích: chưa rõ không có nghĩa là an toàn. */
export const LEVEL_ICON: Record<Level, IconName> = { critical: "stop", high: "alert", medium: "alert", low: "shield", unknown: "help" };
