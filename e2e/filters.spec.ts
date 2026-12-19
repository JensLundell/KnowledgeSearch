/* Exercises filter combinations, date boundaries, collapse, reset and article sorting. */

import { expect, test, type Locator, type Page } from "@playwright/test";
import { KnowledgeSearchPage } from "./pages/knowledgeSearchPage";

test("collapsing options hides reset and preserves the selected category", async ({ page }: { page: Page }): Promise<void> => {
  const search: KnowledgeSearchPage = await KnowledgeSearchPage.open(page);
  const toggle: Locator = page.getByRole("button", { name: "Search options" });
  await search.category.selectOption("Returns");
  await expect(search.titles).toHaveCount(6);
  await expect(search.reset).toBeEnabled();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(search.reset).toBeHidden();
  await expect(search.category).toBeHidden();
  await expect(search.titles).toHaveCount(6);
  await toggle.press("Enter");
  await expect(search.category).toHaveValue("Returns");
  await search.reset.click();
  await expect(search.category).toHaveValue("");
  await expect(search.titles).toHaveCount(KnowledgeSearchPage.librarySize);
});

test("requires every selected tag and applies the category too", async ({ page }: { page: Page }): Promise<void> => {
  const search: KnowledgeSearchPage = await KnowledgeSearchPage.open(page);
  await search.tags.fill("Refu");
  await page.getByRole("option", { name: "Refunds", exact: true }).click();
  await expect(search.titles).toHaveCount(4);
  await search.category.selectOption("Returns");
  await expect(search.titles).toHaveCount(3);
  await search.tags.fill("returns");
  await search.tags.press("Enter");
  await expect(search.titles).toHaveText(["Return policy"]);
  await search.reset.click();
  await expect(search.titles).toHaveCount(KnowledgeSearchPage.librarySize);
});

test("includes both endpoints of a reverse-selected date range", async ({ page }: { page: Page }): Promise<void> => {
  await page.clock.setFixedTime(new Date("2026-11-15T12:00:00Z"));
  const search: KnowledgeSearchPage = await KnowledgeSearchPage.open(page);
  await page.getByLabel("Last updated", { exact: true }).click();
  await page.getByLabel("21 November 2026", { exact: true }).click();
  await page.getByLabel("18 November 2026", { exact: true }).click();
  await expect(search.titles).toHaveText([
    "The clinic network overview",
    "Add or edit payment methods",
    "Discounted prices",
    "Manage a Pet Coverage plan",
    "Notification preferences",
    "Start a return",
    "Transition your dog to Fresh Meals",
  ]);
  await page.getByRole("button", { name: "Clear date range" }).click();
  await expect(search.titles).toHaveCount(KnowledgeSearchPage.librarySize);
});

test("sorts the same category by popularity, date and relevance", async ({ page }: { page: Page }): Promise<void> => {
  const search: KnowledgeSearchPage = await KnowledgeSearchPage.open(page);
  const sort: Locator = page.getByLabel("Sort by");
  await search.category.selectOption("Returns");
  await expect(search.titles).toHaveCount(6);
  await sort.selectOption({ label: "Most viewed" });
  await expect(search.titles.first()).toHaveText("Start a return");
  await sort.selectOption({ label: "Newest first" });
  await expect(search.titles.first()).toHaveText("Return policy");
  await sort.selectOption({ label: "Relevance" });
  await expect(search.titles.first()).toHaveText("Get help with a late delivery");
});
