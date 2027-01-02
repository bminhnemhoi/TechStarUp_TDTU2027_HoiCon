// Chuẩn người lớn tuổi (CLAUDE.md luật 15) trên các màn của ứng dụng: axe không còn lỗi nặng, chữ to 200% không tràn ngang,
// nút chính cao ≥ 64 px. Màn kết quả, /dung, /x: tương phản ≥ 7:1.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { RESULT, UNKNOWN, mockApi } from "./sp-mock";

test.use({ serviceWorkers: "block", reducedMotion: "reduce" });

const ask = async (page: Page) => {
  await page.goto("/app");
  await page.getByRole("textbox").fill("Công an gọi, bảo chuyển tiền ngay");
  await page.getByRole("button", { name: "Kiểm", exact: true }).click();
  await expect(page.getByText("Trợ lý AI SafePause đã đối chiếu xong.")).toBeVisible();
};
const answer = async (page: Page) => {
  await page.goto("/dung");
  for (const name of ["Có", "Có", "Chưa gọi"]) await page.getByRole("button", { name, exact: true }).click();
};
const go = (path: string) => (page: Page) => page.goto(path).then(() => {});

const SCREENS: { name: string; open: (page: Page) => Promise<void>; elder?: boolean; unknown?: boolean; drill?: boolean }[] = [
  { name: "/app", open: go("/app") },
  { name: "kết quả: rất giống lừa đảo", open: ask, elder: true },
  { name: "kết quả: chưa đủ để kết luận", open: ask, elder: true, unknown: true },
  { name: "/dung: câu hỏi", open: go("/dung"), elder: true },
  { name: "/dung: dừng lại", open: answer, elder: true },
  { name: "/dung: từ phím tắt", open: go("/dung?tu=phim-tat"), elder: true },
  { name: "/x", open: go("/x/ma-thu-nghiem"), elder: true },
  { name: "/x: diễn tập", open: go("/x/ma-thu-nghiem"), elder: true, drill: true },
  { name: "/app/vong-tin-cay", open: go("/app/vong-tin-cay") },
  { name: "/app/gio-vang", open: go("/app/gio-vang") },
  { name: "/app/cai-dat", open: go("/app/cai-dat") },
  { name: "/app/thu-tuc", open: go("/app/thu-tuc"), elder: true },
];

for (const screen of SCREENS)
  test(`tiếp cận: ${screen.name}`, async ({ page }) => {
    await mockApi(page, { result: screen.unknown ? UNKNOWN : RESULT, replies: [], drill: screen.drill });
    await screen.open(page);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    const axe = new AxeBuilder({ page }).exclude("nextjs-portal");
    if (screen.elder) axe.options({ rules: { "color-contrast-enhanced": { enabled: true } } });
    const { violations } = await axe.analyze();
    const heavy = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(heavy.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(" ")} ${n.any[0]?.message ?? ""}`).join(" | ")}`)).toEqual([]);

    if (screen.elder)
      for (const button of await page.locator('.sp-btn[data-size="xl"]:visible').all()) {
        expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(64);
        expect(await button.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(24);
      }

    await page.addStyleTag({ content: "html{font-size:200%!important}" });
    const wide = await page.evaluate(() => {
      const limit = document.documentElement.clientWidth;
      return document.documentElement.scrollWidth <= limit
        ? []
        : [...document.querySelectorAll("body *")].filter((el) => el.getBoundingClientRect().right > limit + 1 && !el.closest(".sr-only")).slice(0, 6).map((el) => `${el.tagName}.${el.className} ${el.textContent?.slice(0, 40)}`);
    });
    expect(wide, "cỡ chữ 200% làm trang tràn ngang").toEqual([]);
  });
