/* Checks default ranking, search submission, keyboard suggestions and saved queries. */

import { expect, test, type Locator, type Page } from "@playwright/test";
import { KnowledgeSearchPage } from "./pages/knowledgeSearchPage";

const refundTitles: string[] = [
  "Donate or discard refunded items", "Return policy", "Return status", "Lost package", "Donate an eGift card",
];

test("shows the complete local library in default order", async ({ page }: { page: Page }): Promise<void> => {
  const search: KnowledgeSearchPage = await KnowledgeSearchPage.open(page);
  await expect(page.getByRole("heading", { name: "Knowledge Article Search" })).toBeVisible();
  await expect(search.results.getByRole("status")).toHaveText(`${KnowledgeSearchPage.librarySize} articles`);
  await expect(search.titles).toHaveCount(KnowledgeSearchPage.librarySize);
  await expect(search.titles.last()).toHaveText("Senior and military discounts");
});

test("ranks matches and narrows results using all search terms", async ({ page }: { page: Page }): Promise<void> => {
  const search: KnowledgeSearchPage = await KnowledgeSearchPage.open(page);
  await search.search("  ReFuNd  ");
  await expect(search.titles).toHaveText(refundTitles);
  await search.search("refund paypal");
  await expect(search.titles).toHaveText(["Return status"]);
});

test("selects an autocomplete suggestion with the keyboard", async ({ page }: { page: Page }): Promise<void> => {
  const search: KnowledgeSearchPage = await KnowledgeSearchPage.open(page);
  const title: string = "Find product details and support";
  await search.query.fill("warranty");
  await expect(page.getByRole("option", { name: title })).toBeVisible();
  await search.query.press("ArrowDown");
  await search.query.press("Enter");
  await expect(search.query).toHaveValue(title);
  await expect(search.titles).toHaveText([title]);
});

test("recovers from an empty result by clearing the query", async ({ page }: { page: Page }): Promise<void> => {
  const search: KnowledgeSearchPage = await KnowledgeSearchPage.open(page);
  await search.search("unmatched-keyword");
  await expect(search.results.getByRole("heading", { name: "No articles found" })).toBeVisible();
  await expect(search.titles).toHaveCount(0);
  await page.getByLabel("Clear search text").click();
  await expect(search.query).toHaveValue("");
  await search.query.press("Enter");
  await expect(search.titles).toHaveCount(KnowledgeSearchPage.librarySize);
});

test("restores the same query with and without saved options after reload", async ({ page }: { page: Page }): Promise<void> => {
  await page.clock.setFixedTime(new Date("2026-11-15T12:00:00Z"));
  const search: KnowledgeSearchPage = await KnowledgeSearchPage.open(page);
  const sort: Locator = page.getByLabel("Sort by");
  const dates: Locator = page.getByLabel("Last updated", { exact: true });
  const saved: Locator = search.history.getByRole("button");
  await search.search("return");
  await search.category.selectOption("Returns");
  await search.tags.fill("Shipping");
  await search.tags.press("Enter");
  await dates.click();
  await page.getByLabel("18 November 2026", { exact: true }).click();
  await page.getByLabel("21 November 2026", { exact: true }).click();
  await sort.selectOption({ label: "Most viewed" });
  const range: string = await dates.innerText();
  await search.search("return");
  await expect(saved).toHaveCount(2);
  await page.reload();

  const filtered: Locator = saved.filter({ hasText: "Category: Returns" });
  await expect(filtered).toContainText("Tags: Shipping");
  await expect(filtered).toContainText("Most viewed");
  await filtered.click();
  await expect(search.query).toHaveValue("return");
  await expect(search.category).toHaveValue("Returns");
  const filters: Locator = page.getByRole("region", { name: "Search options" });
  await expect(filters.getByText("Shipping", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(dates).toHaveText(range);
  await expect(sort).toHaveValue("popularity");
  await expect(search.titles).toHaveText(["Start a return"]);

  await search.history.getByRole("button", { name: "return", exact: true }).click();
  await expect(search.reset).toBeDisabled();
  await expect(saved).toHaveCount(2);
  await expect(saved.first()).toHaveText("return");
});

test("keeps five distinct queries across reloads and reruns a saved search", async ({ page }: { page: Page }): Promise<void> => {
  const search: KnowledgeSearchPage = await KnowledgeSearchPage.open(page);
  const saved: Locator = search.history.getByRole("button");
  for (const query of ["shipping", "billing", "refund", "tax", "alerts", "delivery", "Billing"]) {
    await search.search(query);
    await expect(saved.first()).toHaveText(query);
  }
  await page.reload();
  await expect(saved).toHaveText(["Billing", "delivery", "alerts", "tax", "refund"]);
  await search.history.getByRole("button", { name: "refund" }).click();
  await expect(search.titles).toHaveText(refundTitles);
  await expect(saved.first()).toHaveText("refund");
});
