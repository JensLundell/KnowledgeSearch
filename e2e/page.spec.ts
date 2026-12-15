/* Verifies page configuration and recovery from a failed search in the browser. */

import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { KnowledgeSearchPage } from "./pages/knowledgeSearchPage";

test("renders only the configured sections and filters", async ({ page }: { page: Page }): Promise<void> => {
  await page.route("**/api/pages/knowledge-search.json", async (route: Route): Promise<void> => {
    await route.fulfill({
      json: {
        id: "knowledge-search",
        title: "Support Library",
        description: "",
        sections: ["heading", "searchOptions"],
        filters: ["category"],
      },
    });
  });
  const search: KnowledgeSearchPage = await KnowledgeSearchPage.open(page);
  await expect(page.getByRole("heading", { name: "Support Library" })).toBeVisible();
  await expect(search.category).toBeVisible();
  await expect(search.titles).toHaveCount(KnowledgeSearchPage.librarySize);
  await expect(page.getByRole("banner")).toHaveCount(0);
  await expect(search.query).toHaveCount(0);
  await expect(search.history).toHaveCount(0);
  await expect(search.tags).toHaveCount(0);
  await expect(page.getByLabel("Last updated")).toHaveCount(0);
  await expect(page.getByLabel("Sort by")).toHaveCount(0);
});

test("recovers from the first search failure without reloading", async ({ page }: { page: Page }): Promise<void> => {
  const search: KnowledgeSearchPage = await KnowledgeSearchPage.open(page, "/?mockError=1");
  const error: Locator = search.results.getByRole("alert");
  await expect(error).toContainText("Search unavailable");
  await error.getByRole("button", { name: "Try again" }).click();
  await expect(search.titles).toHaveCount(KnowledgeSearchPage.librarySize);
  await expect(error).toBeHidden();
});
