// Hai màn hướng dẫn tĩnh: /goi-video (R16 mục 5.1) và /app/thu-tuc (R18 mục 8). Đi hết các nhánh, soi câu cấm và request.
import { expect, test, type Page } from "@playwright/test";
import { checkElder } from "./sp-elder";
import { RESULT, mockApi, watch } from "./sp-mock";

test.use({ serviceWorkers: "block", reducedMotion: "reduce" });

const h1 = (page: Page) => page.getByRole("heading", { level: 1 });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const EYE = "Họ bảo bác quay mặt, ngước lên? Đừng làm theo. Họ có thể quay lại mặt bác để mở tài khoản.";

/** Không câu nào được hứa đây là người thật; checkElder đã cấm "an toàn". */
async function noPromise(page: Page) {
  expect(await page.locator("body").innerText()).not.toMatch(/người thật|đúng là|xác thực thành công|\d\s*%|phần trăm/i);
  await expect(page.getByText(EYE)).toBeVisible();
  await expect(page.getByRole("button", { name: "Đọc to" }), "đang gọi thì không đọc to").toHaveCount(0);
  expect(await page.locator('main .sp-btn[data-size="xl"]').count()).toBeLessThanOrEqual(2);
}

test("/goi-video: ba bước, thử thách, hai kết quả đều dẫn tới gọi lại; không chạm máy chủ", async ({ page }, info) => {
  await mockApi(page, { result: RESULT, replies: [] });
  await page.addInitScript(() => Object.defineProperty(navigator, "share", { value: async (data: ShareData) => void (document.title = data.text!), configurable: true }));
  const seen = watch(page);
  await page.goto("/goi-video");
  const check = async (name: string) => {
    await noPromise(page);
    await checkElder(page, info.project.name, name);
  };

  await expect(h1(page)).toHaveText("Người thân gọi video hỏi tiền?");
  await expect(page.getByText("Mặt và giọng bây giờ làm giả được.")).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(3);
  await expect(page.getByRole("link", { name: "Mở điện thoại gọi lại" })).toHaveAttribute("href", "tel:");
  await check("goi-video-1");

  await press(page, "Bảo họ làm thử một động tác");
  await expect(h1(page)).toBeFocused();
  const say = page.locator(".sp-call-say");
  const first = await say.innerText();
  await press(page, "Đổi động tác");
  await expect(say).not.toHaveText(first);
  await check("goi-video-2-thu-thach");
  await press(page, "Méo, nhòe, hoặc không chịu làm");
  await expect(h1(page)).toHaveText("Đáng ngờ. Cúp máy.");
  await expect(page.getByRole("link", { name: "Mở điện thoại gọi lại" })).toBeVisible();
  await check("goi-video-3-meo");

  await page.reload();
  await press(page, "Bảo họ làm thử một động tác");
  await press(page, "Vẫn bình thường");
  await expect(h1(page)).toHaveText("Vẫn có thể là giả. Cúp máy, gọi lại số đã lưu.");
  await expect(page.getByRole("link", { name: "Mở điện thoại gọi lại" })).toBeVisible();
  const [r, g, b] = (await page.locator(".sp-answer").evaluate((el) => getComputedStyle(el).backgroundColor)).match(/\d+/g)!.map(Number);
  expect(g > r + 8 && g > b + 8, "nền không được ngả xanh lá").toBe(false);
  await check("goi-video-3-binh-thuong");

  await press(page, "Nhờ người nhà gọi lại");
  await expect(page.getByText("Đừng gửi cho người đang gọi.")).toBeVisible();
  await check("goi-video-4-nho-nguoi-nha");
  await page.getByRole("link", { name: "Gửi lời này" }).click();
  await expect(page).toHaveTitle("Có người gọi video xưng là người nhà, hỏi tiền mình. Gọi lại cho mình ngay nhé.");
  expect(seen.filter(({ url }) => /\/v[12]\//.test(url))).toEqual([]);
});

test("/app/thu-tuc: từ Hỏi nhanh tới một mục, gọi tổng đài, mở kho, hỏi người thân", async ({ page }, info) => {
  await mockApi(page, { result: RESULT, replies: [] });
  const seen = watch(page);
  await page.goto("/app");
  await page.getByRole("link", { name: "Làm thủ tục đúng kênh" }).click();
  await expect(page.locator('main a[href^="/app/thu-tuc/"]')).toHaveCount(7);
  await expect(page.getByText(/^Bản thử, đội đang duyệt nội dung\.\s*Ngày kiểm: \d{2}\/\d{2}\/\d{4}$/)).toBeVisible();
  await checkElder(page, info.project.name, "thu-tuc-0-chon");

  await page.getByRole("link", { name: "VNeID, căn cước" }).click();
  await expect(h1(page)).toHaveText("VNeID, định danh điện tử, căn cước");
  await expect(page.getByText(/^Bản thử, đội đang duyệt nội dung\.\s*Ngày kiểm: \d{2}\/\d{2}\/\d{4}$/)).toBeVisible();
  expect(await page.locator('main .sp-btn[data-size="xl"]').allInnerTexts()).toEqual(["Hỏi người thân", "Gọi 1900 0368"]);
  await expect(page.locator('main .sp-btn[href^="tel:"]')).toHaveAttribute("href", "tel:19000368");
  await expect(page.getByRole("heading", { name: "Lời dặn của công an" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Nguồn: Bộ Công an, 7/2025" }).first()).toHaveAttribute("href", /^https:\/\/bocongan\.gov\.vn\//);
  await expect(page.getByRole("link", { name: /^Mở trên/ })).toHaveText([info.project.name === "iphone" ? "Mở trên App Store" : "Mở trên Google Play"]);
  await expect(page.getByRole("link", { name: "vneid.gov.vn" }), "tên miền chỉ in ra, không tự mở").toHaveCount(0);
  await expect(page.getByText("gọi video Zalo hướng dẫn cài VNeID giả", { exact: false })).toBeHidden();
  await checkElder(page, info.project.name, "thu-tuc-1-vneid");
  await page.getByText("Kẻ gian hay nói").click();
  await expect(page.getByText("gọi video Zalo hướng dẫn cài VNeID giả", { exact: false })).toBeVisible();
  expect(seen.filter(({ url, method }) => /\/v[12]\//.test(url) && method !== "GET"), "chưa bấm thì không gửi gì").toEqual([]);
  await press(page, "Hỏi người thân");
  await expect(page.getByText("Đang chờ người thân trả lời")).toBeVisible();
});

test("/app/thu-tuc: ngân hàng cho chọn ngân hàng của mình; thuế nói rõ chưa có tổng đài; mục lạ là 404", async ({ page }, info) => {
  await mockApi(page, { result: RESULT, replies: [] });
  await page.goto("/app/thu-tuc/ngan_hang");
  await page.getByLabel("Gọi tổng đài ngân hàng của bác").selectOption({ label: "Vietcombank" });
  await expect(page.getByRole("link", { name: /^Gọi 1900/ })).toHaveAttribute("href", /^tel:\d+$/);
  await expect(page.getByText("banks:*")).toHaveCount(0);
  await checkElder(page, info.project.name, "thu-tuc-2-ngan-hang");
  await page.goto("/app/thu-tuc/thue");
  await expect(page.getByText("Đội chưa kiểm được tổng đài nào còn dùng, nên không ghi số ở đây.")).toBeVisible();
  await expect(page.locator('main a[href^="tel:"]')).toHaveCount(0);
  expect((await page.goto("/app/thu-tuc/khong-co"))!.status()).toBe(404);
});
