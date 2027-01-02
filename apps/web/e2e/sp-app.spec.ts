// Giao diện `/app`, `/x`, `/dung` với `/v2` giả theo hợp đồng: chữ thô không rời máy, hai nút, câu chữ, đủ trạng thái.
import { expect, test } from "@playwright/test";
import { RESULT, UNKNOWN, mockApi, shot, watch, type Mock } from "./sp-mock";

test.use({ serviceWorkers: "block" }); // chặn được mọi request; phần service worker thử ở sp-pwa.spec.ts

// Trang không được ném lỗi ở console (trừ các mã HTTP mà test cố ý trả về).
test.beforeEach(({ page }) => {
  page.on("console", (message) => {
    if (message.type() === "error" && !/Failed to load resource|due to access control/.test(message.text())) console.log("CONSOLE:", message.text().slice(0, 700));
  });
  page.on("pageerror", (error) => console.log("PAGEERROR:", error.message));
});

const PHONE = "0900 000 015";
const ACCOUNT = "19030001114455";
const RAW = `Công an TP gọi từ số ${PHONE}. Anh phải chuyển tiền vào STK ${ACCOUNT} ngay hôm nay. Mã OTP 482913`;
const digits = (value: string) => value.replace(/\D/g, "");

function expectNoRaw(seen: ReturnType<typeof watch>) {
  for (const request of seen) {
    const all = decodeURIComponent(`${request.url} ${request.body} ${request.headers}`.replace(/%(?![0-9a-f]{2})/gi, "%25"));
    for (const secret of [PHONE, digits(PHONE), ACCOUNT, "482913", "900000015"]) expect(all, `${request.method} ${request.url}`).not.toContain(secret);
  }
}

test("khách dán tin, thấy kết luận, chữ thô không rời máy", async ({ page }, info) => {
  const seen = watch(page);
  await mockApi(page, { result: RESULT, replies: [] });
  await page.goto("/app");
  await shot(page, info.project.name, "app-01-trong");
  await page.getByRole("textbox").fill(RAW);
  await page.getByText("Xem chữ sẽ gửi đi").click();
  await shot(page, info.project.name, "app-02-da-dan");
  await page.getByRole("button", { name: "Kiểm", exact: true }).click();
  await expect(page.getByText("Rất giống lừa đảo")).toBeVisible();
  await expect(page.getByText("Trợ lý AI SafePause đã đối chiếu xong.")).toBeVisible();
  await shot(page, info.project.name, "app-03-ket-qua");
  const sent = seen.find((request) => request.method === "POST" && request.url.endsWith("/v2/checks"))!;
  expect(JSON.parse(sent.body)).toMatchObject({ kind: "text", channel: "web", ai: true });
  expect(JSON.parse(sent.body).phones).toHaveLength(1);
  expect(JSON.parse(sent.body).accounts).toHaveLength(1);
  expectNoRaw(seen);
});

test("phím tắt: /app#t=… tự kiểm, xóa khỏi thanh địa chỉ, không lọt vào request", async ({ page }, info) => {
  const seen = watch(page);
  await mockApi(page, { result: RESULT, replies: [] });
  await page.goto(`/app#t=${encodeURIComponent(RAW)}&c=shortcut`);
  await expect(page.getByText("Rất giống lừa đảo")).toBeVisible();
  expect(new URL(page.url()).hash).toBe("");
  expect(JSON.parse(seen.find((request) => request.url.endsWith("/v2/checks"))!.body).channel).toBe("shortcut");
  expectNoRaw(seen);
  // Mở phím tắt lần nữa khi trang đang mở: chỉ đổi phần sau dấu #.
  await page.evaluate((text) => (location.hash = `t=${encodeURIComponent(text)}&c=shortcut`), `Tin thứ hai ${PHONE}`);
  await expect.poll(() => seen.filter((request) => request.url.endsWith("/v2/checks")).length).toBe(2);
  await expect(page.getByText("Tin thứ hai")).toBeVisible();
  expect(new URL(page.url()).hash).toBe("");
  await page.reload();
  await expect(page.getByRole("textbox")).toHaveValue("");
  expectNoRaw(seen);
  void info;
});

test("chưa đủ để kết luận: không xanh, không dấu tích, tối đa hai nút lớn", async ({ page }, info) => {
  await mockApi(page, { result: UNKNOWN, replies: [] });
  await page.goto("/app");
  await page.getByRole("textbox").fill("Chào bạn, mai mình gặp nhau nhé");
  await page.getByRole("button", { name: "Kiểm", exact: true }).click();
  const panel = page.locator(".sp-answer");
  await expect(panel).toContainText("Chưa đủ để kết luận");
  await expect(panel).toContainText("Khoan chuyển tiền. Gọi lại số chính thức để hỏi.");
  const [r, g, b] = (await panel.evaluate((el) => getComputedStyle(el).backgroundColor)).match(/\d+/g)!.map(Number);
  expect(g > r + 8 && g > b + 8, "nền không được ngả xanh lá").toBe(false);
  expect(await page.locator('main .sp-btn[data-size="xl"]').count()).toBeLessThanOrEqual(2);
  await shot(page, info.project.name, "app-04-chua-ro");
});

test("hết lượt AI: vẫn có kết quả, chỉ thêm một dòng giải thích", async ({ page }, info) => {
  await mockApi(page, { result: { ...RESULT, ai: { used: false, reason: "quota" } }, replies: [] });
  await page.goto("/app");
  await page.getByRole("textbox").fill(RAW);
  await page.getByRole("button", { name: "Kiểm", exact: true }).click();
  await expect(page.getByText("Trợ lý AI SafePause đã hết lượt trong giờ này.")).toBeVisible();
  await expect(page.locator(".sp-answer")).toContainText("Rất giống lừa đảo");
  await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
  void info;
});

test("không dùng trợ lý AI: gửi ai=false", async ({ page }) => {
  const seen = watch(page);
  await mockApi(page, { result: { ...RESULT, ai: { used: false, reason: "rules_only" } }, replies: [] });
  await page.goto("/app");
  await page.getByRole("textbox").fill(RAW);
  await page.getByText("Không dùng trợ lý AI").click();
  await page.getByRole("button", { name: "Kiểm", exact: true }).click();
  await expect(page.getByText("Bạn chọn không dùng Trợ lý AI SafePause.")).toBeVisible();
  expect(JSON.parse(seen.find((request) => request.url.endsWith("/v2/checks"))!.body).ai).toBe(false);
});

test("máy chủ hỏng: vẫn có kết quả từ luật trên máy", async ({ page }, info) => {
  await mockApi(page, { result: RESULT, replies: [], down: true });
  await page.goto("/app");
  await page.getByRole("textbox").fill("Công an thông báo: anh liên quan đường dây rửa tiền, phải chuyển tiền vào tài khoản an toàn, tuyệt đối giữ bí mật.");
  await page.getByRole("button", { name: "Kiểm", exact: true }).click();
  await expect(page.getByText("Đây là kết quả kiểm bằng luật trên máy bạn.")).toBeVisible();
  await expect(page.locator(".sp-answer")).toHaveAttribute("data-level", /critical|high/);
  await shot(page, info.project.name, "app-05-mat-mang");
});

test("hỏi người thân: khách tạo link, người thân trả lời, câu trả lời hiện tại chỗ", async ({ page, context }, info) => {
  const mock: Mock = { result: RESULT, replies: [] };
  await mockApi(page, mock);
  await page.goto("/app");
  await page.getByRole("textbox").fill(RAW);
  await page.getByRole("button", { name: "Kiểm", exact: true }).click();
  await expect(page.getByText("Trợ lý AI SafePause đã đối chiếu xong.")).toBeVisible();
  await page.getByRole("button", { name: "Hỏi người thân" }).click();
  await expect(page.getByText("Đang chờ người thân trả lời")).toBeVisible();
  await shot(page, info.project.name, "app-06-cho-nguoi-than");

  const other = await context.newPage();
  await other.goto("/x/ma-thu-nghiem");
  await expect(other.getByRole("heading", { level: 1 })).toContainText("Mẹ Lan nhờ bạn xem giúp");
  expect(await other.locator('main .sp-btn[data-size="xl"]').allInnerTexts()).toEqual(["Đây là lừa đảo", "Gọi cho tôi ngay"]);
  await shot(other, info.project.name, "x-01-mo-link");
  await other.getByLabel("Tên bạn").fill("Con Hùng");
  await other.getByText("Nhắn thêm một câu").click();
  await other.getByLabel("Lời nhắn").fill("Cứ chuyển đi, không sao đâu");
  await other.getByRole("button", { name: "Gọi cho tôi ngay" }).click();
  await expect(other.getByRole("heading", { name: "Đã báo cho Mẹ Lan" })).toBeVisible();
  await shot(other, info.project.name, "x-02-da-tra-loi");
  await other.close();

  await page.bringToFront();
  await expect(page.getByText("Người cầm link trả lời, SafePause chưa xác minh đó là ai. Họ ghi tên “Con Hùng”")).toBeVisible({ timeout: 8_000 });
  await expect(page.getByText("Gọi cho người thân trước khi làm bất cứ việc gì.")).toBeVisible();
  // Ai cầm link cũng viết được vào đây: lời nhắn chỉ hiện sau một lần chạm.
  await expect(page.getByText("Cứ chuyển đi, không sao đâu")).toBeHidden();
  // Người cầm link chưa xác minh (có thể là kẻ gian) trả lời trước: vẫn phải gửi được link cho người nhà thật.
  await expect(page.getByRole("button", { name: "Chép link để gửi" })).toBeVisible();
  await shot(page, info.project.name, "app-07-co-tra-loi");
  await page.getByText("Xem lời nhắn của họ").click();
  await expect(page.getByText("Cứ chuyển đi, không sao đâu")).toBeVisible();
  // Trình duyệt đóng trang giữa chừng: mở lại vẫn thấy.
  await page.goto("/app");
  await expect(page.getByText("Họ ghi tên “Con Hùng”")).toBeVisible();
});

test("/x diễn tập: khung tím, nhãn luôn hiện, không bảo gọi thật", async ({ page }, info) => {
  await mockApi(page, { result: UNKNOWN, replies: [], drill: true });
  await page.goto("/x/ma-thu-nghiem");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Đây là bài diễn tập");
  await expect(page.locator(".sp-drill > header")).toContainText("[DIỄN TẬP]");
  await shot(page, info.project.name, "x-04-dien-tap");
  await page.getByRole("button", { name: "Gọi cho tôi ngay" }).scrollIntoViewIfNeeded();
  await expect(page.locator(".sp-drill > header")).toBeInViewport();
  await page.getByRole("button", { name: "Gọi cho tôi ngay" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Đã báo cho Mẹ Lan");
  await expect(page.locator(".sp-drill > header")).toContainText("[DIỄN TẬP]");
  await expect(page.getByRole("link", { name: "Mở Giờ vàng" })).toHaveCount(0);
  await shot(page, info.project.name, "x-05-dien-tap-da-tra-loi");
});

test("/x lời nhờ gọi lại (từ /goi): không nhãn mức xám, nói rõ đang bị giục", async ({ page }, info) => {
  const now = Date.now();
  const shared = {
    from_name: "Mẹ Lan", kind: "pause", summary: "Có người đang giục mình chuyển tiền. Gọi lại cho mình ngay nhé.", level: "unknown", label: "Chưa đủ để kết luận", category: null,
    status: "open", created_at: new Date(now).toISOString(), expires_at: new Date(now + 864e5).toISOString(), replies: [], disclaimer: RESULT.disclaimer, is_drill: false,
  };
  await mockApi(page, { result: UNKNOWN, replies: [], extra: { "GET /shared/ma-thu-nghiem": shared, "POST /shared/ma-thu-nghiem/reply": { ok: true } } });
  await page.goto("/x/ma-thu-nghiem");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mẹ Lan đang bị giục chuyển tiền và nhờ bạn gọi lại ngay");
  await expect(page.getByText("Chưa đủ để kết luận")).toHaveCount(0);
  await shot(page, info.project.name, "x-06-nho-goi-lai");
  const big = await page.addStyleTag({ content: "html{font-size:200%!important}" });
  await shot(page, info.project.name, "x-06-nho-goi-lai-200");
  await big.evaluate((el) => (el as unknown as Element).remove());
  await page.getByRole("button", { name: "Gọi cho tôi ngay" }).click();
  await expect(page.getByText("Họ đang bị giục chuyển tiền: bạn gọi cho họ ngay bây giờ, đừng chờ.", { exact: false })).toBeVisible();
  await shot(page, info.project.name, "x-07-nho-goi-lai-da-tra-loi");
});

test("/x: link hết hạn và link sai", async ({ page }, info) => {
  await mockApi(page, { result: RESULT, replies: [], alertStatus: "expired" });
  await page.goto("/x/ma-thu-nghiem");
  await expect(page.getByRole("heading", { name: "Link đã hết hạn" })).toBeVisible();
  await page.goto("/x/khong-co");
  await expect(page.getByRole("heading", { name: "Link này không còn dùng được" })).toBeVisible();
  await shot(page, info.project.name, "x-03-het-han");
});

test("/dung: ba câu hỏi, gọi người thân, giữ 3 giây để tiếp tục", async ({ page }, info) => {
  await mockApi(page, { result: RESULT, replies: [] });
  await page.goto("/dung");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Có ai đang giục bác chuyển tiền không?");
  await expect(page.getByText("Ai dặn bác trả lời màn này thế nào, người đó đang lừa bác.")).toBeVisible();
  await shot(page, info.project.name, "dung-01-cau-hoi", false);
  await page.getByRole("button", { name: "Có", exact: true }).click();
  await page.getByRole("button", { name: "Không", exact: true }).click();
  await page.getByRole("button", { name: "Chưa gọi" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dừng lại, đừng chuyển");
  await expect(page.getByText("“Tôi đang bận. Tôi cúp máy, lát tôi tự gọi lại.”")).toBeVisible();
  await shot(page, info.project.name, "dung-02-dung-lai", false);
  await page.getByRole("button", { name: "Gọi người thân" }).click();
  await shot(page, info.project.name, "dung-03-luu-so", false);

  const hold = page.getByRole("button", { name: "Giữ 3 giây" });
  await hold.scrollIntoViewIfNeeded();
  const box = (await hold.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(page.getByRole("button", { name: "Thả tay để dừng lại" })).toBeVisible();
  await page.waitForTimeout(1200);
  await page.mouse.up();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dừng lại, đừng chuyển"); // thả sớm: chưa đi tiếp
  await page.mouse.down();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Trước khi bấm chuyển", { timeout: 5_000 });
  await page.mouse.up();
  await shot(page, info.project.name, "dung-04-tiep-tuc", false);
});

test("/dung: chạm hai lần không trả lời luôn câu kế; hai ngón không lách được luật giữ 3 giây", async ({ page }) => {
  await mockApi(page, { result: RESULT, replies: [] });
  await page.goto("/dung");
  const h1 = page.getByRole("heading", { level: 1 });
  await page.getByRole("button", { name: "Có", exact: true }).dblclick();
  await expect(page.getByText("Câu 2 trong 3")).toBeVisible();
  await expect(h1).toHaveText("Họ có dặn bác giữ kín, hoặc bảo đừng tắt máy không?");
  await page.getByRole("button", { name: "Không", exact: true }).click();
  await page.getByRole("button", { name: "Chưa gọi" }).click();
  await expect(h1).toHaveText("Dừng lại, đừng chuyển");

  const hold = page.locator(".sp-hold");
  const touch = (type: "pointerdown" | "pointerup", pointerId: number) => hold.dispatchEvent(type, { pointerId, pointerType: "touch", isPrimary: pointerId === 1, button: 0 });
  // Chạm hai ngón rồi thả ngay: không được còn đồng hồ nào chạy một mình.
  await touch("pointerdown", 1);
  await touch("pointerdown", 2);
  await touch("pointerup", 2);
  await touch("pointerup", 1);
  // Một ngón vẫn đặt trên nút, ngón kia thả ra: cũng là dừng giữ.
  await touch("pointerdown", 1);
  await touch("pointerdown", 2);
  await touch("pointerup", 2);
  await page.waitForTimeout(3600);
  await expect(h1).toHaveText("Dừng lại, đừng chuyển");
});

test("/dung từ phím tắt: mở thẳng màn dừng, có câu để nói, ẩn đáp án mật khẩu gia đình, không đọc to", async ({ page }, info) => {
  await mockApi(page, { result: RESULT, replies: [] });
  await page.addInitScript(() => {
    localStorage.setItem("sp:password", JSON.stringify({ question: "Con mèo nhà mình tên gì?", answer: "Mướp" }));
    // Máy nào cũng như có giọng đọc, để thấy nút "Đọc to" bị giấu vì đang nghe máy chứ không phải vì máy không đọc được.
    Object.defineProperty(window, "speechSynthesis", { value: { speak: () => {}, cancel: () => {}, getVoices: () => [] }, configurable: true });
  });
  await page.goto("/dung");
  await expect(page.getByRole("button", { name: "Đọc to" })).toBeVisible();
  await page.goto("/dung?tu=phim-tat");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dừng lại, đừng chuyển");
  await expect(page.getByRole("button", { name: "Đọc to" })).toHaveCount(0);
  await expect(page.getByText("“Tôi đang bận. Tôi cúp máy, lát tôi tự gọi lại.”")).toBeInViewport();
  await expect(page.getByRole("button", { name: "Gọi người thân" })).toBeVisible();
  expect(await page.locator('main .sp-btn[data-size="xl"]').count()).toBeLessThanOrEqual(2);
  await shot(page, info.project.name, "dung-05-tu-phim-tat", false);
  await page.getByText("Người đó tự xưng là người nhà?").click();
  await expect(page.getByText("Con mèo nhà mình tên gì?")).toBeVisible();
  await expect(page.getByRole("button", { name: "Xem đáp án" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Đổi câu hỏi" })).toHaveCount(0);
  expect(await page.content()).not.toContain("Mướp");
});

test("/app: lối vào khi đang nghe máy lạ", async ({ page }) => {
  await mockApi(page, { result: RESULT, replies: [] });
  await page.goto("/app");
  await expect(page.getByRole("link", { name: "Đang nghe máy lạ" })).toHaveAttribute("href", "/goi");
  await expect(page.getByRole("link", { name: "Đang nghe máy lạ" })).toBeInViewport();
});
