/* Checks article navigation, pane resizing, keyboard focus and narrow-screen layout. */

import { expect, test, type Locator, type Page } from "@playwright/test";
import { KnowledgeSearchPage } from "./pages/knowledgeSearchPage";

const refundTitle: string = "Return status";
const returnTitle: string = "Return policy";

test("resizes the article pane, switches articles and restores focus on close", async ({ page }: { page: Page }): Promise<void> => {
  const search: KnowledgeSearchPage = await KnowledgeSearchPage.open(page);
  await search.search("refund");
  const instructions: string = "Select View return details";
  await expect(search.titles).toHaveCount(5);
  await expect(search.results).toContainText("Monitor return progress");
  await expect(search.results).not.toContainText(instructions);
  await search.result(refundTitle).click();
  await expect(search.article.getByRole("heading", { name: refundTitle })).toBeFocused();
  await expect(search.article).toContainText(instructions);

  const width: () => Promise<number> = (): Promise<number> =>
    search.article.evaluate((element: HTMLElement): number => element.clientWidth);
  const before: number = await width();
  await search.divider.press("ArrowLeft");
  await expect.poll(width).toBeGreaterThan(before);

  const next: Locator = search.result(returnTitle);
  await next.click();
  await expect(search.article.getByRole("heading", { name: returnTitle })).toBeFocused();
  await expect(next).toHaveAttribute("aria-current", "true");
  await search.closeArticle();
  await expect(search.article).toBeHidden();
  await expect(next).toBeFocused();
});

test("returns focus to the results heading when the selected article disappears", async ({ page }: { page: Page }): Promise<void> => {
  const search: KnowledgeSearchPage = await KnowledgeSearchPage.open(page);
  await search.result(refundTitle).click();
  await expect(search.article).toBeVisible();
  await search.search("warranty");
  await expect(search.titles).toHaveText(["Find product details and support"]);
  await search.closeArticle();
  await expect(search.results.getByRole("heading", { name: "Search results" })).toBeFocused();
});

test("stacks the article below the results on a phone without horizontal scrolling", async ({ page }: { page: Page }): Promise<void> => {
  const phone: { width: number; height: number } = { width: 390, height: 844 };
  await page.setViewportSize(phone);
  const search: KnowledgeSearchPage = await KnowledgeSearchPage.open(page);
  await search.search("warranty");
  await expect(search.titles).toHaveText(["Find product details and support"]);
  await search.titles.first().click();
  await expect(search.article).toBeInViewport();
  await expect(search.divider).toBeHidden();
  const resultsBottom: number = await search.results.evaluate((el: HTMLElement): number => el.getBoundingClientRect().bottom);
  const articleTop: number = await search.article.evaluate((el: HTMLElement): number => el.getBoundingClientRect().top);
  expect(articleTop).toBeGreaterThanOrEqual(resultsBottom);
  expect(await page.evaluate((): number => document.documentElement.scrollWidth)).toBeLessThanOrEqual(phone.width);
});
