// Chạy với API THẬT (cổng 18000) qua máy chủ web đang mở. Dữ liệu hư cấu; tài khoản thử tự xóa ở cuối.
// Phần tài khoản tự bỏ qua khi máy chủ chưa có `/v2/me`.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { shot, watch } from "./sp-mock";

const PHONE = "0900 000 015";
const ACCOUNT = "19030001114455";
const RAW = `Tôi là cán bộ công an phường, gọi từ số ${PHONE}. Anh liên quan vụ án rửa tiền, phải chuyển toàn bộ tiền vào tài khoản ${ACCOUNT} để kiểm tra. Tuyệt đối không nói với ai.`;
const SECRETS = [PHONE, "0900000015", "900000015", ACCOUNT];

test.use({ serviceWorkers: "block" });

function expectNoRaw(seen: ReturnType<typeof watch>) {
  for (const request of seen) {
    const all = decodeURIComponent(`${request.url} ${request.body} ${request.headers}`.replace(/%(?![0-9a-f]{2})/gi, "%25"));
    for (const secret of SECRETS) expect(all, `${request.method} ${request.url}`).not.toContain(secret);
  }
}
async function check(page: Page, text: string) {
  await page.goto("/app");
  await page.getByRole("textbox").fill(text);
  const started = Date.now();
  await page.getByRole("button", { name: "Kiểm", exact: true }).click();
  await expect(page.locator(".sp-answer")).not.toHaveAttribute("data-level", "pending");
  const first = Date.now() - started;
  await expect(page.getByRole("button", { name: "Kết quả này sai" })).toBeVisible(); // chỉ có khi máy chủ đã lưu lượt kiểm
  return { first, final: Date.now() - started };
}

test("khách kiểm tin, hỏi người thân bằng link, nhận câu trả lời", async ({ page, browser }, info) => {
  const seen = watch(page);
  const ms = await check(page, RAW);
  console.log(info.project.name, "ms tới kết quả đầu / cuối:", ms.first, ms.final);
  await expect(page.locator(".sp-answer")).toHaveAttribute("data-level", /high|critical/);
  await shot(page, info.project.name, "that-01-ket-qua");

  await page.getByRole("button", { name: "Hỏi người thân" }).click();
  await expect(page.getByText("Đang chờ người thân trả lời")).toBeVisible();
  const alert = await page.evaluate(() => JSON.parse(localStorage.getItem("sp:waiting") ?? "null"));
  expectNoRaw(seen);

  const phone2 = await browser.newContext(); // máy khác, chưa từng mở SafePause
  const relative = await phone2.newPage();
  await relative.goto(new URL(alert.url).pathname);
  await expect(relative.getByRole("heading", { level: 1 })).toContainText("nhờ bạn xem giúp");
  await expect(relative.locator("main")).toContainText("công an");
  for (const secret of SECRETS) await expect(relative.locator("body")).not.toContainText(secret);
  expect(await relative.locator('main .sp-btn[data-size="xl"]').allInnerTexts()).toEqual(["Đây là lừa đảo", "Gọi cho tôi ngay"]);
  await shot(relative, info.project.name, "that-02-nguoi-than");
  await relative.getByLabel("Tên bạn").fill("Con Hùng");
  await relative.getByRole("button", { name: "Đây là lừa đảo" }).click();
  await expect(relative.getByRole("heading", { level: 1 })).toContainText("Đã báo");
  await phone2.close();

  await expect(page.getByText("Người cầm link trả lời, SafePause chưa xác minh đó là ai. Họ ghi tên “Con Hùng”")).toBeVisible({ timeout: 8_000 });
  await shot(page, info.project.name, "that-03-co-tra-loi");
});

test("tin bình thường: không bao giờ nói an toàn", async ({ page }) => {
  await check(page, "Chiều nay họp lúc 3 giờ nhé, nhớ mang theo tài liệu.");
  await expect(page.locator(".sp-answer")).toHaveAttribute("data-level", "unknown");
  await expect(page.locator(".sp-answer")).toContainText("Chưa đủ để kết luận");
  await expect(page.locator("main")).not.toContainText(/an toàn tuyệt đối|tin này an toàn/i);
});

test("ảnh chụp màn hình: đọc chữ trên máy, không có byte ảnh nào rời điện thoại", async ({ page, browser }, info) => {
  test.setTimeout(120_000);
  const image = await photo(browser);
  const seen = watch(page);
  await page.goto("/app");
  await expect(page.getByRole("button", { name: "Kiểm", exact: true })).toBeEnabled();
  await page.getByLabel("Chọn ảnh chụp màn hình").setInputFiles({ name: "anh.png", mimeType: "image/png", buffer: image });
  await expect(page.getByText("ảnh không được gửi đi")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("textbox")).toHaveValue(/công an phường/i);
  await page.getByRole("button", { name: "Kiểm", exact: true }).click();
  await expect(page.getByRole("button", { name: "Kết quả này sai" })).toBeVisible();
  await expect(page.locator(".sp-answer")).toHaveAttribute("data-level", /high|critical/);
  await shot(page, info.project.name, "that-04-anh");

  const writes = seen.filter((request) => request.method !== "GET");
  expect(writes.length).toBeGreaterThan(0);
  for (const request of writes) {
    expect(JSON.parse(request.headers)["content-type"], request.url).toContain("application/json");
    expect(request.body.length, request.url).toBeLessThan(image.length / 4); // thân yêu cầu nhỏ hơn hẳn tấm ảnh
    expect(request.body).not.toMatch(/PNG|data:image|base64/);
  }
  expect(JSON.parse(writes.find((request) => request.url.endsWith("/v2/checks"))!.body).kind).toBe("image_text");
  expectNoRaw(seen);
});

async function photo(browser: Browser): Promise<Buffer> {
  const context = await browser.newContext({ viewport: { width: 414, height: 600 }, deviceScaleFactor: 3 });
  const page = await context.newPage();
  await page.setContent(`<body style="margin:0;background:#e2e9f1;font:17px/1.4 'Segoe UI',Arial"><p style="margin:24px 14px;padding:12px;border-radius:14px;max-width:310px;background:#fff">${RAW}</p></body>`);
  const image = await page.screenshot();
  await context.close();
  return image;
}

// Ca hỏng giữa chừng thì vẫn không để lại tài khoản thử trong cơ sở dữ liệu.
const made: { who: Page; password: string }[] = [];
test.afterEach(async () => {
  for (const { who, password } of made.splice(0))
    if (!who.isClosed()) await who.evaluate((password) => fetch("/v2/me", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) }).then(() => {}), password).catch(() => {});
});

test("hai tài khoản: mời, nhận lời, hỏi và trả lời trực tiếp, lịch sử, cài đặt, xóa tài khoản", async ({ page, browser, request }, info) => {
  test.skip((await request.get("/v2/me")).status() === 404, "máy chủ chưa có phần tài khoản");
  test.setTimeout(180_000);
  const id = `${Date.now()}${info.project.name}`;
  const password = `thu-nghiem-${id}`;
  const register = async (who: Page, name: string, path: string) => {
    await who.goto(`/dang-ky?tiep=${encodeURIComponent(path)}`);
    await who.getByLabel("Tên hiển thị").fill(name);
    await who.getByLabel("Email").fill(`${name === "Mẹ Lan" ? "lan" : "hung"}-${id}@example.com`);
    await who.getByLabel("Mật khẩu", { exact: true }).fill(password);
    await who.getByText("Tôi đủ 18 tuổi").click({ position: { x: 5, y: 5 } });
    await who.getByRole("button", { name: "Tạo tài khoản" }).click();
    await who.waitForURL(`**${path}`);
  };
  made.push({ who: page, password });
  const seen = watch(page);
  await register(page, "Mẹ Lan", "/app/vong-tin-cay");
  await page.getByRole("button", { name: "Mời người thân" }).click();
  await expect(page.getByRole("img", { name: "Mã QR lời mời" })).toBeVisible();
  const invite = await page.evaluate(() => fetch("/v2/circle/invites", { method: "POST" }).then((response) => response.json()));
  await page.getByRole("button", { name: "Đóng" }).click();

  const phone2 = await browser.newContext();
  const son = await phone2.newPage();
  made.push({ who: son, password });
  await register(son, "Con Hùng", invite.url);
  await son.getByRole("button", { name: /^Vào / }).click();
  await expect(son.getByRole("heading", { name: "Bạn đã vào vòng của Mẹ Lan" })).toBeVisible();
  await son.goto("/app/vong-tin-cay");
  await expect(son.getByText("Mẹ Lan").first()).toBeVisible();
  await son.waitForTimeout(500); // luồng sự kiện vừa mở

  await check(page, RAW);
  await page.getByRole("button", { name: "Hỏi người thân" }).click();
  await expect(page.getByText("Đang chờ người thân trả lời")).toBeVisible();
  await expect(son.getByRole("heading", { name: "Đang chờ bạn trả lời" })).toBeVisible({ timeout: 8_000 }); // tới nhờ SSE, không tải lại
  await shot(son, info.project.name, "that-05-loi-nho-toi");
  await son.getByRole("button", { name: "Đây là lừa đảo" }).first().click();
  await expect(page.getByText("Con Hùng, lúc")).toBeVisible({ timeout: 8_000 }); // người trong vòng: không mang nhãn chưa xác minh
  expectNoRaw(seen);

  await page.goto("/app/lich-su");
  await expect(page.locator("main")).toContainText("[SĐT ***015]");
  await shot(page, info.project.name, "that-06-lich-su");
  await page.goto("/app/cai-dat");
  await page.getByLabel("Chữ lớn").click();
  await expect(page.locator(".sp")).toHaveAttribute("data-large", "true");
  await page.reload();
  await expect(page.locator(".sp")).toHaveAttribute("data-large", "true"); // đã lưu trên máy chủ
  page.once("dialog", (dialog) => dialog.accept()); // tắt lịch sử là xóa, nên có hỏi lại
  await page.getByLabel("Lưu lịch sử kiểm").click();
  await expect(page.getByLabel("Lưu lịch sử kiểm")).not.toBeChecked();
  await expect.poll(() => page.evaluate(() => fetch("/v2/checks").then((response) => response.json()).then((body) => body.items.length))).toBe(0);

  for (const who of [page, son]) {
    await who.goto("/app/cai-dat");
    await who.getByRole("button", { name: "Xóa tài khoản" }).first().click();
    await who.getByLabel("Mật khẩu hiện tại", { exact: true }).fill(password);
    await who.getByRole("dialog").getByRole("button", { name: /Xóa/ }).click();
    await expect.poll(() => who.evaluate(() => fetch("/v2/me").then((response) => response.status))).toBe(401);
  }
  await phone2.close();
});

test("ghép điện thoại ba mẹ bằng một mã 6 số, máy đó tự báo về cho con", async ({ page, request, playwright, baseURL }, info) => {
  test.skip((await request.get("/v2/me")).status() === 404, "máy chủ chưa có phần tài khoản");
  const id = `${Date.now()}${info.project.name}`;
  const password = `thu-nghiem-${id}`;
  made.push({ who: page, password });
  await page.goto(`/dang-ky?tiep=${encodeURIComponent("/app/vong-tin-cay")}`);
  await page.getByLabel("Tên hiển thị").fill("Con Hùng");
  await page.getByLabel("Email").fill(`ghep-${id}@example.com`);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
  await page.getByText("Tôi đủ 18 tuổi").click({ position: { x: 5, y: 5 } });
  await page.getByRole("button", { name: "Tạo tài khoản" }).click();
  await page.waitForURL("**/app/vong-tin-cay");

  await page.getByRole("button", { name: "Ghép điện thoại ba mẹ" }).click();
  const sheet = page.getByRole("dialog", { name: "Ghép điện thoại ba mẹ" });
  await sheet.getByRole("button", { name: "Tạo mã ghép" }).click();
  await expect(sheet.getByRole("alert")).toContainText("Bạn ghi tên gọi");
  await shot(page, info.project.name, "ghep-01-ten", false);
  await sheet.getByLabel("Bạn gọi người cầm máy là gì?").fill("Mẹ");
  await sheet.getByRole("button", { name: "Tạo mã ghép" }).click();
  await expect(sheet.getByRole("img", { name: "Mã QR để ghép máy" })).toBeVisible();
  const code = await sheet.getByLabel(/^Mã ghép/).innerText();
  expect(code).toMatch(/^\d{6}$/);
  await shot(page, info.project.name, "ghep-02-ma", false);

  // App Android: nhập mã, bật "Khi nào báo", rồi tự báo.
  const paired = await request.post("/v1/pair", { data: { code, app_version: "0.4.1", rules_version: "0.3.0", platform: "android" } });
  expect(paired.status()).toBe(200);
  const { alert_session } = await paired.json();
  await expect(sheet.getByText("Đã ghép máy của Mẹ")).toBeVisible();
  await shot(page, info.project.name, "ghep-03-xong", false);
  await sheet.getByRole("button", { name: "Xong" }).click();
  await expect(page.getByText("Điện thoại đã ghép")).toBeVisible();
  await shot(page, info.project.name, "ghep-04-danh-sach", false);

  const phone = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { Cookie: `sp_session=${alert_session}`, Origin: baseURL! } });
  expect((await phone.patch("/v2/me", { data: { consents: { alert_risk: true } } })).status()).toBe(200);
  expect((await phone.post("/v2/alerts", { data: { kind: "pause", auto: "risk", message: "Hãy gọi lại cho mình nhé." } })).status()).toBe(201);
  await expect(page.getByRole("heading", { name: "Đang chờ bạn trả lời" })).toBeVisible({ timeout: 8_000 }); // SSE, không tải lại
  await shot(page, info.project.name, "ghep-05-loi-bao", false);
  await phone.dispose();
});

test("diễn tập với máy chủ thật: mắc bẫy thì được chỉ ra, cúp máy là dừng", async ({ page, request }, info) => {
  test.skip((await request.get("/v2/drills")).status() === 404, "máy chủ chưa có phần diễn tập");
  const seen = watch(page);
  await page.goto("/app/dien-tap");
  await page.locator("main li button").first().click();
  await expect(page.getByText("[DIỄN TẬP]")).toBeVisible();
  await page.getByLabel("Bạn trả lời").fill(`Vâng để tôi chuyển tiền ngay, tài khoản của tôi là ${ACCOUNT}`);
  await page.getByRole("button", { name: "Gửi câu trả lời" }).click();
  await expect(page.locator('.sp-drill-line[data-role="scammer"]')).toHaveCount(2, { timeout: 15_000 });
  await page.getByRole("button", { name: /^(Cúp máy|Chặn người này)$/ }).click();
  await expect(page.getByRole("heading", { name: "Chỗ bạn nên dừng lại" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Bạn đã làm đúng" })).toBeVisible(); // đã tự dừng
  await shot(page, info.project.name, "that-07-dien-tap");
  expectNoRaw(seen);
});

test("lời nhờ diễn tập với máy chủ thật: link mở ra khung tím, không báo như thật", async ({ page }, info) => {
  await page.goto("/app");
  const alert = await page.evaluate(() => fetch("/v2/alerts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "pause", is_drill: true }) }).then((response) => response.json()));
  const shared = alert.share_url ? await page.evaluate((url) => fetch(`/v2/shared/${new URL(url, location.origin).pathname.split("/").pop()}`).then((response) => response.json()), alert.share_url) : {};
  test.skip(shared.is_drill === undefined, "máy chủ chưa có is_drill cho lời nhờ");
  expect(shared.is_drill).toBe(true);
  expect(shared.summary).toContain("[DIỄN TẬP]");
  expect(alert.delivered.push).toBe(0);
  await page.goto(new URL(alert.share_url, "http://x").pathname);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Đây là bài diễn tập");
  await expect(page.locator(".sp-drill > header")).toContainText("[DIỄN TẬP]");
  await shot(page, info.project.name, "that-08-x-dien-tap");
});
