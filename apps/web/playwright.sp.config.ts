import { defineConfig, devices } from "@playwright/test";

// E2E của SafePause (spec 060): Safari iPhone 11 Pro Max + Chrome Android, chạy trên máy chủ web ĐANG MỞ (cổng 3100) và
// API thật (cổng 18000). Không tự mở máy chủ: `pnpm --dir apps/web exec playwright test -c playwright.sp.config.ts`.
export default defineConfig({
  testDir: "./e2e",
  testMatch: /sp-.*\.spec\.ts/,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 1, // máy dev ít RAM; các ca cũng dùng chung một cơ sở dữ liệu
  reporter: [["list"]],
  use: {
    baseURL: process.env.SP_BASE_URL ?? "http://localhost:3100",
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "node", testMatch: /sp-device\.spec\.ts/ },
    { name: "iphone", testIgnore: /sp-device\.spec\.ts/, use: { ...devices["iPhone 11 Pro Max"] } },
    { name: "android", testIgnore: /sp-device\.spec\.ts/, use: { ...devices["Pixel 7"] } },
  ],
});
