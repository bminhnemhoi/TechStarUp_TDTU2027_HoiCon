// Chạy trên bản `next build` (xem sp-build.ts). PWA: chỉ mới ghé web bằng trình duyệt (chưa cài) là /dung đã mở được khi mất mạng; manifest đủ điều kiện cài.
import { expect, test, type Page } from "@playwright/test";
import { hasBuild, serveBuild } from "./sp-build";
import { shot } from "./sp-mock";

let build: Awaited<ReturnType<typeof serveBuild>>;
test.beforeAll(async () => {
  test.skip(!hasBuild, "Chưa có bản build: chạy pnpm --dir apps/web build");
  build = await serveBuild();
});
test.beforeEach(() => {
  build?.broken.clear();
  build?.held.clear();
});
test.afterAll(() => build?.server.close());

const stored = (page: Page, path: string) => page.evaluate(async (key) => (await (await caches.open("sp-shell-1")).match(key)) !== undefined, path);

/** Service worker đã chạy: các trang khẩn cấp chắc chắn nằm trong kho. */
async function activated(page: Page) {
  await page.evaluate(async () => {
    const ready = await navigator.serviceWorker.ready;
    if (ready.active?.state !== "activated") await new Promise<void>((done) => ready.active!.addEventListener("statechange", () => done(), { once: true }));
  });
}

/** Mọi trang đã nằm trong kho: trang thủ tục cuối cùng được lưu sau chót. */
async function settle(page: Page) {
  await activated(page);
  await expect.poll(() => stored(page, "/app/thu-tuc/buu_chinh"), { timeout: 30_000 }).toBe(true);
}

test("mất mạng: /dung vẫn mở và bấm được dù chưa cài app", async ({ page, context }, info) => {
  await page.goto(build.origin + "/");
  await settle(page);
  await context.setOffline(true);
  const started = Date.now();
  await page.goto(build.origin + "/dung", { waitUntil: "commit" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Có ai đang giục bác chuyển tiền không?");
  expect(Date.now() - started, "phải hiện trong 3 giây").toBeLessThan(3000);
  await page.getByRole("button", { name: "Có", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Họ có dặn bác giữ kín, hoặc bảo đừng tắt máy không?");
  await shot(page, info.project.name, "pwa-01-dung-mat-mang", false);
});

test("mất mạng: /app vẫn kiểm được bằng luật trên máy", async ({ page, context }, info) => {
  await page.goto(build.origin + "/");
  await settle(page);
  await context.setOffline(true);
  await page.goto(build.origin + "/app", { waitUntil: "commit" });
  await page.getByRole("textbox").fill("Công an thông báo: anh liên quan đường dây rửa tiền, phải chuyển tiền vào tài khoản an toàn, tuyệt đối giữ bí mật.");
  await page.getByRole("button", { name: "Kiểm", exact: true }).click();
  await expect(page.locator(".sp-answer")).toHaveAttribute("data-level", /critical|high/);
  await shot(page, info.project.name, "pwa-02-app-mat-mang");
});

test("mất mạng: /goi và Giờ vàng vẫn mở; /dung từ phím tắt vào thẳng màn dừng", async ({ page, context }, info) => {
  await page.goto(build.origin + "/");
  await settle(page);
  await context.setOffline(true);
  const started = Date.now();
  await page.goto(build.origin + "/goi?tu=nut-noi", { waitUntil: "commit" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cúp máy trước đã");
  expect(Date.now() - started, "SC-3: trong 2 giây").toBeLessThan(2000);
  await shot(page, info.project.name, "pwa-03-goi-mat-mang", false);
  await page.goto(build.origin + "/dung?tu=phim-tat", { waitUntil: "commit" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dừng lại, đừng chuyển");
  await page.goto(build.origin + "/app/gio-vang", { waitUntil: "commit" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByLabel("Bạn chuyển từ ngân hàng hoặc ví nào?")).toBeVisible();
});

test("mất mạng: xác minh cuộc gọi video và bảy mục thủ tục vẫn mở, bấm được", async ({ page, context }) => {
  await page.goto(build.origin + "/");
  await settle(page);
  await context.setOffline(true);
  await page.goto(build.origin + "/goi-video", { waitUntil: "commit" });
  await page.getByRole("button", { name: "Bảo họ làm thử một động tác" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bảo người gọi làm thử");
  await page.goto(build.origin + "/app/thu-tuc", { waitUntil: "commit" });
  const topics = await page.locator('main a[href^="/app/thu-tuc/"]').evaluateAll((links) => links.map((link) => link.getAttribute("href")!));
  expect(topics).toHaveLength(7);
  for (const href of topics) {
    await page.goto(build.origin + href, { waitUntil: "commit" });
    await expect(page.getByRole("heading", { name: "3 việc làm ngay" })).toBeVisible();
  }
});

test("mạng yếu, các trang sau còn đang tải: ba trang khẩn cấp đã mở được khi mất mạng", async ({ page, context }) => {
  build.held.add("/app");
  await page.goto(build.origin + "/");
  await activated(page);
  expect(await stored(page, "/app/gio-vang"), "không được chờ các trang sau").toBe(false);
  await context.setOffline(true);
  await page.goto(build.origin + "/dung", { waitUntil: "commit" });
  await page.getByRole("button", { name: "Có", exact: true }).click();
  await expect(page.getByText("Câu 2 trong 3")).toBeVisible();
  await page.goto(build.origin + "/goi", { waitUntil: "commit" });
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Họ có nhắc tới tiền");
  await page.goto(build.origin + "/goi-video", { waitUntil: "commit" });
  await expect(page.getByRole("button", { name: "Bảo họ làm thử một động tác" })).toBeVisible();
});

test("một trang trả 500 lúc cài lần đầu: /dung và /goi vẫn mở khi mất mạng", async ({ page, context }) => {
  for (const path of ["/app", "/app/gio-vang", "/demo"]) build.broken.add(path);
  await page.goto(build.origin + "/");
  await settle(page);
  await context.setOffline(true);
  await page.goto(build.origin + "/dung", { waitUntil: "commit" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Có ai đang giục bác chuyển tiền không?");
  await page.getByRole("button", { name: "Có", exact: true }).click(); // mã chạy được chứ không chỉ có chữ
  await expect(page.getByText("Câu 2 trong 3")).toBeVisible();
  await page.goto(build.origin + "/goi", { waitUntil: "commit" });
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Họ có nhắc tới tiền");
});

test("một trang trả 500 lúc làm mới: trang đó giữ bản cũ cùng tài nguyên, trang khác không đổi", async ({ page, context }) => {
  await page.goto(build.origin + "/dung");
  await settle(page);
  const kept = () => page.evaluate(async () => (await (await caches.open("sp-shell-1")).keys()).map((request) => new URL(request.url).pathname).sort());
  const before = await kept();
  for (const path of ["/app", "/goi"]) build.broken.add(path);
  // Cài một tệp thừa: lượt làm mới dọn nó đi ở bước cuối cùng, nên mất tệp này là đã làm mới xong.
  await page.evaluate(async () => {
    await (await caches.open("sp-shell-1")).put("/_next/static/thua.js", new Response(""));
    (await navigator.serviceWorker.ready).active!.postMessage("refresh");
  });
  await expect.poll(kept, { timeout: 30_000 }).toEqual(before);
  await context.setOffline(true);
  await page.goto(build.origin + "/dung", { waitUntil: "commit" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Có ai đang giục bác chuyển tiền không?");
  await page.goto(build.origin + "/goi", { waitUntil: "commit" });
  await page.getByRole("button", { name: "Có, hoặc không chắc" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cúp máy trước đã");
  await page.goto(build.origin + "/app", { waitUntil: "commit" });
  await expect(page.getByRole("button", { name: "Kiểm", exact: true })).toBeEnabled();
});

test("service worker không giữ phản hồi /v2", async ({ page }) => {
  await page.goto(build.origin + "/app");
  await settle(page);
  const kept = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys()) for (const request of await (await caches.open(name)).keys()) urls.push(new URL(request.url).pathname);
    return urls;
  });
  expect(kept.filter((path) => /^\/(v1|v2|admin|x|moi)\b/.test(path))).toEqual([]);
});

test("manifest hợp lệ, đủ biểu tượng và lối tắt", async ({ page, request }) => {
  await page.goto(build.origin + "/");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = await (await request.get(new URL(href!, build.origin).href)).json();
  expect(manifest).toMatchObject({ start_url: "/app", display: "standalone", lang: "vi" });
  for (const icon of manifest.icons as { src: string; sizes: string }[]) {
    const body = await (await request.get(new URL(icon.src, build.origin).href)).body();
    expect(`${body.readUInt32BE(16)}x${body.readUInt32BE(20)}`, icon.src).toBe(icon.sizes);
  }
  expect((manifest.shortcuts as { url: string }[]).map(({ url }) => url)).toEqual(["/dung", "/goi", "/app?mo=anh", "/app/gio-vang"]);
  for (const shortcut of manifest.shortcuts as { url: string }[]) expect((await request.get(new URL(shortcut.url, build.origin).href)).ok(), shortcut.url).toBe(true);
  expect(await page.locator('link[rel="apple-touch-icon"]').count()).toBeGreaterThan(0);
});

test("chia sẻ từ app khác (Android): chữ nằm lại trong máy, không tới máy chủ", async ({ page }, info) => {
  test.skip(info.project.name !== "android", "iOS không có Share Target");
  await page.goto(build.origin + "/app");
  await settle(page);
  build.seen.length = 0;
  await page.evaluate(() => {
    const form = Object.assign(document.createElement("form"), { method: "post", action: "/app/nhan", enctype: "multipart/form-data" });
    const field = Object.assign(document.createElement("input"), { name: "text", value: "Tin chia se tu Zalo, goi 0900 000 015" });
    form.append(field);
    document.body.append(form);
    form.submit();
  });
  await expect(page.getByText("Tin chia se tu Zalo")).toBeVisible();
  expect(build.seen.filter((line) => line.includes("/app/nhan"))).toEqual([]); // service worker giữ lại, máy chủ không hề thấy
});
