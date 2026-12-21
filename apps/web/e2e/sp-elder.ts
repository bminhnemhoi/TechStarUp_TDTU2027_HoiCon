// Chuẩn người lớn tuổi (CLAUDE.md luật 15) cho một màn đang mở: axe sạch kể cả tương phản ≥ 7:1, nút chính ≥ 64 px và chữ ≥ 24 px,
// chữ 200% không làm trang tràn ngang. Chụp ảnh ở 320, 414 và chữ 200%.
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { shot } from "./sp-mock";

const overflow = (page: Page) =>
  page.evaluate(() => {
    const limit = document.documentElement.clientWidth;
    return document.documentElement.scrollWidth <= limit
      ? []
      : [...document.querySelectorAll("body *")].filter((el) => el.getBoundingClientRect().right > limit + 1 && !el.closest(".sr-only")).slice(0, 6).map((el) => `${el.tagName}.${el.className} ${el.textContent?.slice(0, 40)}`);
  });

export async function checkElder(page: Page, project: string, name: string) {
  const { violations } = await new AxeBuilder({ page }).exclude("nextjs-portal").options({ rules: { "color-contrast-enhanced": { enabled: true } } }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(" ")} ${n.any[0]?.message ?? ""}`).join(" | ")}`), name).toEqual([]);
  for (const button of await page.locator('.sp-btn[data-size="xl"]:visible').all()) {
    expect((await button.boundingBox())!.height, `${name}: nút thấp hơn 64 px`).toBeGreaterThanOrEqual(64);
    expect(await button.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(24);
  }
  expect(await page.locator("body").innerText(), `${name}: không được kết luận "an toàn"`).not.toMatch(/(?<!tài khoản )an toàn/i);

  const size = page.viewportSize()!;
  await shot(page, project, `${name}-414`, false);
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await overflow(page), `${name}: tràn ngang ở 320 px`).toEqual([]);
  await shot(page, project, `${name}-320`);
  await page.setViewportSize(size);
  const big = await page.addStyleTag({ content: "html{font-size:200%!important}" });
  expect(await overflow(page), `${name}: tràn ngang ở chữ 200%`).toEqual([]);
  await shot(page, project, `${name}-200`);
  await big.evaluate((el) => (el as unknown as Element).remove());
}
