// Lớp che trang quản trị: hỏi quyền từ trình duyệt, vì ở máy chủ thật container web không có đường tới backend (P2-27).
import { expect, test } from "@playwright/test";
import { RESULT, mockApi } from "./sp-mock";

test.use({ serviceWorkers: "block" });

const ME = { id: "u1", email: "a@example.com", display_name: "Người Quản Trị", role: "admin", plan: "free", large_text: false, save_history: true, consents: {}, unread_alerts: 0, circle: null };

test("quản trị: khách nhận 404, người thường không thấy gì, máy chủ bận thì thử lại được, quản trị vào được", async ({ page, baseURL }) => {
  expect((await page.goto("/admin"))!.status()).toBe(404);

  await page.context().addCookies([{ name: "sp_session", value: "gia", url: baseURL! }]);
  const mock = { result: RESULT, replies: [], me: { ...ME, role: "user" } as unknown, down: false };
  await mockApi(page, mock);
  await page.goto("/admin");
  await expect(page.getByRole("navigation", { name: "Quản trị" })).toHaveCount(0);
  await expect(page.getByText("Người Quản Trị")).toHaveCount(0);

  mock.me = ME;
  mock.down = true;
  await page.goto("/admin");
  await expect(page.getByText("Chưa tải được")).toBeVisible();
  mock.down = false;
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(page.getByRole("navigation", { name: "Quản trị" })).toBeVisible();
});
