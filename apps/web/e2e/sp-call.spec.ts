// /goi, dùng khi đang nghe máy (spec 061 mục 5): đi hết các nhánh, và không một request /v1, /v2 nào trước bước 3 (SC-3).
import { expect, test, type Page } from "@playwright/test";
import { checkElder } from "./sp-elder";
import { RESULT, mockApi, shot, watch, type Mock } from "./sp-mock";

test.use({ serviceWorkers: "block", reducedMotion: "reduce" });

const SAY = "Nói: “Tôi đang bận. Tôi cúp máy, lát tôi tự gọi lại.”";
const FOOT = "Ai dặn bác trả lời màn này thế nào, người đó đang lừa bác.";
const h1 = (page: Page) => page.getByRole("heading", { level: 1 });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();

async function open(page: Page, query = "", mock: Partial<Mock> = {}) {
  await mockApi(page, { result: RESULT, replies: [], ...mock });
  const seen = watch(page);
  await page.addInitScript(() => {
    // WebKit của Playwright trên Windows không có giọng đọc: thay bằng sổ ghi những gì trang định đọc.
    const spoken: string[] = [];
    const speechSynthesis = { speak: ({ text }: { text: string }) => spoken.push(text), cancel: () => {}, getVoices: () => [] };
    class SpeechSynthesisUtterance {
      constructor(public text: string) {}
    }
    for (const [key, value] of Object.entries({ spoken, speechSynthesis, SpeechSynthesisUtterance })) Object.defineProperty(window, key, { value, configurable: true });
  });
  await page.goto(`/goi${query}`);
  await page.addStyleTag({ content: "nextjs-portal{display:none}" }); // nút công cụ của bản dev đè lên góc dưới trái
  return { api: () => seen.filter(({ url }) => /\/v[12]\//.test(url)) };
}

test("có dấu hiệu: hỏi, cúp máy, gọi người nhà; chỉ chạm mạng ở bước cuối", async ({ page }, info) => {
  const { api } = await open(page);
  await expect(page.getByText("Trợ lý AI SafePause. Tôi không nghe cuộc gọi của bác.")).toBeVisible();
  await expect(h1(page)).toHaveText("Họ có nhắc tới tiền, mã số, cài ứng dụng, hay dặn giữ kín không?");
  await checkElder(page, info.project.name, "goi-1-hoi");
  await press(page, "Có, hoặc không chắc");

  await expect(h1(page)).toHaveText("Cúp máy trước đã");
  await expect(h1(page)).toBeFocused();
  await expect(page.getByText(SAY)).toBeVisible();
  await expect(page.getByText(FOOT)).toBeInViewport();
  await expect(page.getByText(info.project.name === "iphone" ? "Chạm chỗ màu xanh ở mép trên, rồi bấm nút đỏ." : "Kéo mép trên xuống, chạm Kết thúc.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Đọc to" })).toHaveCount(0);
  await checkElder(page, info.project.name, "goi-2-cup-may");
  expect(api(), "bước 1 và 2 không được gọi máy chủ").toEqual([]);

  await press(page, "Tôi đã cúp máy");
  await expect(h1(page)).toHaveText("Xong việc khó nhất rồi. Giờ gọi người nhà.");
  await expect(page.getByText("Họ gọi lại thì đừng nghe.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Gọi người thân" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Nhờ người thân gọi lại" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Lỡ chuyển rồi? Mở Giờ vàng" })).toHaveAttribute("href", "/app/gio-vang");
  await checkElder(page, info.project.name, "goi-3-sau");
  expect(await page.evaluate(() => (window as unknown as { spoken: string[] }).spoken), "không tự đọc to").toEqual([]);
  expect(api().filter(({ url }) => url.includes("/pause/events")), "chưa đăng nhập thì không ghi gì").toEqual([]);
});

test("trả lời Không: không kết luận gì, vẫn còn lối quay lại", async ({ page }, info) => {
  const { api } = await open(page);
  await press(page, "Không");
  await expect(h1(page)).toHaveText("Chưa thấy dấu hiệu rõ. Nếu còn phân vân, cứ cúp máy rồi tự gọi lại bằng số mình có sẵn.");
  await expect(page.getByText("Họ bảo lưu số của họ vào danh bạ? Đó cũng là dấu hiệu.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Đóng" })).toHaveAttribute("href", "/app");
  await checkElder(page, info.project.name, "goi-1b-chua-ro");
  await press(page, "Họ vừa nhắc tới tiền");
  await expect(page.getByText(SAY)).toBeVisible();
  expect(api()).toEqual([]);
});

test("họ không cho cúp: trấn an, rồi vẫn tới bước gọi người nhà", async ({ page }, info) => {
  await open(page, "?tu=nut-noi");
  await press(page, "Họ không cho cúp");
  await expect(h1(page)).toHaveText("Cứ bấm nút đỏ. Cúp máy là việc bình thường. Không ai trách mình vì muốn hỏi lại cho chắc.");
  await expect(page.getByText("Không bấm được thì đưa máy cho người ngồi gần.")).toBeVisible();
  await expect(page.getByText(FOOT)).toBeVisible();
  await checkElder(page, info.project.name, "goi-2b-khong-cho-cup");
  await press(page, "Tôi đã cúp máy");
  await expect(h1(page)).toHaveText("Xong việc khó nhất rồi. Giờ gọi người nhà.");
});

test("nút nổi mở thẳng bước cúp máy; tham số lạ bị bỏ qua", async ({ page }) => {
  await open(page, "?tu=nut-noi");
  await expect(h1(page)).toHaveText("Cúp máy trước đã");
  await page.goto("/goi?tu=%3Cscript%3E&cho=ai-do&buoc=3");
  await expect(h1(page)).toHaveText("Họ có nhắc tới tiền, mã số, cài ứng dụng, hay dặn giữ kín không?");
});

test("đã đăng nhập: bước 3 ghi đúng một lần dừng, không kèm chữ hay số nào", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("sp:signed-in", "true"));
  const { api } = await open(page, "", { extra: { "POST /pause/events": { id: "e1" }, "PATCH /pause/events/e1": { ok: true } } });
  await press(page, "Có, hoặc không chắc");
  await press(page, "Họ không cho cúp");
  expect(api()).toEqual([]);
  await press(page, "Tôi đã cúp máy");
  await expect.poll(() => api().filter(({ url }) => url.includes("/pause/events")).map(({ method, body }) => `${method} ${body}`)).toEqual([
    'POST {"source":"manual"}',
    'PATCH {"outcome":"stopped","answered":{"goi":true,"khong_cho_cup":true,"co_dau_hieu":true}}',
  ]);
});

test("họ xưng là ai: chín ô, việc cần làm, số của ngân hàng; đọc to khi được bấm", async ({ page }, info) => {
  await open(page, "?tu=nut-noi");
  await press(page, "Tôi đã cúp máy");
  const list = page.getByRole("region", { name: "Họ xưng là ai?" });
  await expect(list.locator("details")).toHaveCount(9);
  await list.getByText("Xưng công an, viện kiểm sát, tòa án").click();
  await expect(list.getByText("Gọi một người nhà, kể lại cuộc gọi vừa rồi.")).toBeVisible();
  await expect(list.getByRole("link", { name: "Công an (số khẩn cấp)" })).toHaveAttribute("href", "tel:113");
  await list.getByText("Người thân gọi video hỏi tiền").click();
  await expect(list.getByRole("link", { name: "Cách xác minh người gọi video" })).toHaveAttribute("href", "/goi-video");
  await list.getByText("Xưng ngân hàng: nâng cấp, cập nhật khuôn mặt").click();
  await expect(list.getByRole("link", { name: "Làm thủ tục đúng kênh" })).toHaveAttribute("href", "/app/thu-tuc/ngan_hang");
  await expect(list.locator("details[open]")).toHaveCount(1);
  await list.getByLabel("Ngân hàng của bác").first().selectOption({ label: "Vietcombank" });
  await expect(list.getByRole("link", { name: /^Gọi 1900/ })).toHaveAttribute("href", /^tel:\d+$/);
  await checkElder(page, info.project.name, "goi-3-ho-xung-la-ai");
  await press(page, "Đọc to");
  expect(await page.evaluate(() => (window as unknown as { spoken: string[] }).spoken)).toEqual(["Xong việc khó nhất rồi. Giờ gọi người nhà. Họ gọi lại thì đừng nghe."]);
});

test("tấm biển cho người đứng cạnh: chữ chiếm gần cả màn", async ({ page }, info) => {
  const { api } = await open(page, "?cho=nguoi-nha");
  for (const [name, text] of [["Mẹ", "MẸ CÚP MÁY ĐÃ. CON Ở ĐÂY."], ["Ông", "ÔNG CÚP MÁY ĐÃ. CON Ở ĐÂY."]]) {
    await press(page, name);
    await expect(h1(page)).toHaveText(text);
    await expect(page.getByText("Đưa trước mặt. Đừng giật máy, đừng mắng.")).toBeInViewport();
    expect(await h1(page).evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / innerWidth), "cỡ chữ theo bề ngang màn").toBeGreaterThan(0.18);
    await shot(page, info.project.name, `goi-tam-bien-${name === "Mẹ" ? "me" : "ong"}`, false);
    await press(page, "Chọn lại");
  }
  // Máy nhỏ có thanh Safari, và xoay ngang: chữ vẫn vừa một màn, dòng chú thích nằm trọn trong màn.
  const size = page.viewportSize()!;
  await press(page, "Mẹ");
  for (const [name, view] of [["nho", { width: 375, height: 548 }], ["ngang", { width: size.height, height: size.width }]] as const) {
    await page.setViewportSize(view);
    await expect(page.getByText("Đưa trước mặt. Đừng giật máy, đừng mắng.")).toBeInViewport({ ratio: 1 });
    await shot(page, info.project.name, `goi-tam-bien-${name}`, false);
  }
  await page.setViewportSize(size);
  await press(page, "Chọn lại");
  await checkElder(page, info.project.name, "goi-tam-bien-chon");
  expect(api()).toEqual([]);
});
