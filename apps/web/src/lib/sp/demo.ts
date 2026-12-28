// Bài diễn tập của /demo, đọc lúc build. CHỈ import từ server component.
import drills from "../../../../../data/safepause/drills.vn.json";

const scenario = drills.scenarios.find(({ id }) => id === "dieu_tra_vien")!;
export type DemoScript = { title: string; lines: string[]; flags: string[]; remember: string; reviewed: boolean };
export const DEMO: DemoScript = { title: scenario.title, lines: scenario.lines, flags: scenario.flags, remember: scenario.remember, reviewed: scenario.reviewed };

/** Bản phát hành chỉ mở khi Minh đã duyệt lời thoại (`reviewed: true`). Bản dev cho xem trước, kèm dải chữ báo chưa duyệt. */
export const DEMO_OPEN = DEMO.reviewed || process.env.NODE_ENV === "development";
