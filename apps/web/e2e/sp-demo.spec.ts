// /demo (spec 061 mục 7): giám khảo tự sống trọn một cuộc gọi lừa đảo. Hai nhánh: dừng kịp và không kịp; đứt mạng giữa chừng vẫn đi hết.
import { expect, test, type Page } from "@playwright/test";
import drills from "../../../data/safepause/drills.vn.json";
import { CALL_ALERT, PAUSE_MENU } from "../src/lib/sp/shortcuts";
import { checkElder } from "./sp-elder";
import { RESULT, mockApi, watch, type Mock } from "./sp-mock";

test.use({ serviceWorkers: "block", reducedMotion: "reduce" });

const script = drills.scenarios.find(({ id }) => id === "dieu_tra_vien")!;
const h1 = (page: Page) => page.getByRole("heading", { level: 1 });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();

/** Đúng ở MỌI màn: khung tím và nhãn diễn tập còn đó, không nút gọi, không số điện thoại, nhãn mô phỏng hay chạy thật đúng. */
async function onScreen(page: Page, tag: "MÔ PHỎNG" | "CHẠY THẬT" | null) {
  await expect(page.getByText("[DIỄN TẬP]", { exact: true })).toBeVisible();
  await expect(page.locator(".sp-try-tag")).toHaveText(tag ? [tag] : []);
  await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
  expect(await page.locator("main").first().innerText()).not.toMatch(/(?:\d[ .]?){8,}|\b1[0-9]{2}\b/);
  if (!script.reviewed) await expect(page.getByText("Lời thoại chưa duyệt")).toBeVisible();
}

async function open(page: Page, mock: Partial<Mock> = {}) {
  const state: Mock = { result: RESULT, replies: [], ...mock };
  await mockApi(page, state);
  const seen = watch(page);
  await page.goto("/demo");
  await page.addStyleTag({ content: "nextjs-portal{display:none}" });
  await expect(h1(page)).toHaveText("Diễn tập. Không có ai gọi thật.");
  return { state, api: () => seen.filter(({ url }) => /\/v[12]\//.test(url)) };
}
async function listen(page: Page, upTo: number) {
  await press(page, "Bắt đầu");
  await press(page, "Nghe máy");
  for (let i = 1; i < upTo; i++) await press(page, "Nghe tiếp");
  await expect(page.getByRole("log").locator("p")).toHaveText(script.lines.slice(0, upTo));
}

test("dừng kịp bằng nút nổi, máy thứ hai trả lời, rồi tới kết quả", async ({ page }, info) => {
  const { state, api } = await open(page);
  await expect(page.getByText("Diễn tập không bao giờ bảo chuyển tiền thật hay mở app ngân hàng.")).toBeVisible();
  await onScreen(page, null);
  await checkElder(page, info.project.name, "demo-0-mo-dau");
  await press(page, "Bắt đầu");
  await expect(h1(page)).toHaveText("Số lạ");
  await expect(page.getByText("Lúc này trên iPhone, SafePause chưa làm gì được.")).toBeVisible();
  await onScreen(page, "MÔ PHỎNG");
  await checkElder(page, info.project.name, "demo-1-chuong");
  await press(page, "Nghe máy");
  await press(page, "Nghe tiếp");
  await onScreen(page, "MÔ PHỎNG");
  await expect(page.getByRole("button", { name: "Nút nổi SafePause" })).toBeInViewport();
  await checkElder(page, info.project.name, "demo-2-cuoc-goi");

  await press(page, "Nút nổi SafePause");
  await expect(page.getByText(CALL_ALERT.text)).toBeVisible();
  await onScreen(page, "MÔ PHỎNG");
  await checkElder(page, info.project.name, "demo-2-nut-noi");
  await press(page, "OK");

  await expect(h1(page)).toHaveText("Cúp máy trước đã");
  await onScreen(page, "CHẠY THẬT");
  await checkElder(page, info.project.name, "demo-5-tro-ly");
  expect(api(), "chưa cúp máy thì chưa chạm mạng").toEqual([]);
  await press(page, "Tôi đã cúp máy");
  await press(page, "Nhờ người thân gọi lại");
  await expect(page.getByRole("img", { name: "Mã QR mở lời nhắn diễn tập" })).toBeVisible();
  await onScreen(page, "CHẠY THẬT");
  await checkElder(page, info.project.name, "demo-6-ma-qr");
  const sent = api().find(({ method, url }) => method === "POST" && url.endsWith("/alerts"))!;
  expect(JSON.parse(sent.body)).toMatchObject({ kind: "pause", is_drill: true });
  expect(api().some(({ url }) => url.includes("/pause/events"))).toBe(false);
  expect(await page.evaluate(() => localStorage.getItem("sp:waiting")), "diễn tập không được hiện ở /app như việc thật").toBeNull();
  state.replies.push({ id: "r1", decision: "call_me", responder_label: "Người thân", note: null, from_member: false, created_at: new Date().toISOString() });
  await expect(page.getByText("Gọi cho tôi ngay")).toBeVisible();

  await press(page, "Đi tiếp");
  await expect(h1(page)).toHaveText("Bạn dừng ở câu thứ 2 của kẻ gian.");
  for (const flag of script.flags) await expect(page.getByText(flag)).toBeVisible();
  await expect(page.getByText(script.remember)).toBeVisible();
  await expect(page.getByRole("table")).toContainText("Mô phỏng");
  await expect(page.getByRole("link", { name: "Cài cho máy mình" })).toHaveAttribute("href", "/cai-dat");
  await onScreen(page, null);
  await checkElder(page, info.project.name, "demo-7-ket-qua");
  await press(page, "Thử lại");
  await expect(h1(page)).toHaveText("Số lạ");
});

test("dừng kịp ở câu hỏi khi mở app ngân hàng", async ({ page }, info) => {
  await open(page);
  await listen(page, 5);
  await press(page, "Mở “Ngân hàng Mẫu”");
  await expect(page.getByText(PAUSE_MENU.prompt)).toBeVisible();
  await onScreen(page, "MÔ PHỎNG");
  await checkElder(page, info.project.name, "demo-4-cau-hoi");
  await press(page, PAUSE_MENU.yes);
  await expect(page.getByText(PAUSE_MENU.alert)).toBeVisible();
  await press(page, "OK");
  await press(page, "Tôi đã cúp máy");
  await press(page, "Đi tiếp");
  await expect(h1(page)).toHaveText("Bạn dừng ở câu thứ 5 của kẻ gian.");
});

test("không kịp: chọn Không rồi chuyển tiền giả, tới Giờ vàng", async ({ page }, info) => {
  const { api } = await open(page);
  await listen(page, 5);
  await press(page, "Mở “Ngân hàng Mẫu”");
  await press(page, PAUSE_MENU.no);
  await expect(page.getByText(script.lines[5])).toBeVisible();
  await expect(page.getByRole("button", { name: "Nút nổi SafePause" })).toBeVisible();
  await onScreen(page, "MÔ PHỎNG");
  await checkElder(page, info.project.name, "demo-4-chuyen-tien");
  await press(page, "Chuyển tiền");
  await expect(h1(page)).toHaveText("Trong đời thật, tiền đã đi.");
  await expect(page.getByText("Việc cần làm ngay:")).toBeVisible();
  await expect(page.getByRole("link", { name: "Mở Giờ vàng" })).toHaveAttribute("href", "/app/gio-vang");
  await onScreen(page, "CHẠY THẬT");
  await checkElder(page, info.project.name, "demo-7b-khong-kip");
  expect(api(), "nhánh này không cần mạng").toEqual([]);
});

test("đứt mạng ở màn 2: bỏ qua bước nhờ người thân, vẫn tới kết quả", async ({ page, context }, info) => {
  const { state } = await open(page);
  await listen(page, 2);
  state.down = true; // API giả của bộ thử vẫn trả lời khi ngoại tuyến, nên phải tắt riêng
  await context.setOffline(true);
  await press(page, "Nghe tiếp");
  await press(page, "Nút nổi SafePause");
  await press(page, "OK");
  await press(page, "Tôi đã cúp máy");
  await expect(page.getByText("Cần mạng. Bỏ qua bước này vẫn xem được phần còn lại.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Nhờ người thân gọi lại" })).toHaveCount(0);
  await checkElder(page, info.project.name, "demo-6-mat-mang");
  await press(page, "Đi tiếp");
  await expect(h1(page)).toHaveText("Bạn dừng ở câu thứ 3 của kẻ gian.");
});

// Cố ý đỏ cho tới khi Minh đọc và duyệt lời thoại: bản phát hành trả 404 ở /demo khi `reviewed` còn false. Đừng tự đổi cờ.
test("cổng phát hành: lời thoại dieu_tra_vien đã được Minh duyệt", () => {
  expect(script.reviewed, "data/safepause/drills.vn.json: dieu_tra_vien.reviewed").toBe(true);
});
