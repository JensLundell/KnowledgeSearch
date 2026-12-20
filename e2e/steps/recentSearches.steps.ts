/* Drives recent search scenarios through the shared page object and verifies the visible history and results. */

import { expect, type Locator } from "@playwright/test";
import type { DataTable } from "playwright-bdd";
import { Given, Then, When, type SearchFixtures } from "../fixtures";
import type { KnowledgeSearchPage } from "../pages/knowledgeSearchPage";

async function expectLatestSearch(search: KnowledgeSearchPage, query: string): Promise<void> {
  await expect(search.savedSearches.first()).toHaveText(query);
}

Given("I have no recent searches", async ({ search }: SearchFixtures): Promise<void> => {
  await expect(search.history.getByText("No recent searches")).toBeVisible();
});

Then("I should have {int} recent searches", async ({ search }: SearchFixtures, count: number): Promise<void> => {
  await expect(search.savedSearches).toHaveCount(count);
});

Then("the recent search for {string} in {string} should show the tag {string} and sort order {string}", async (
  { search }: SearchFixtures, query: string, category: string, tag: string, sort: string,
): Promise<void> => {
  const entry: Locator = search.savedSearch(query, category);
  await expect(entry).toContainText(`Tags: ${tag}`);
  await expect(entry).toContainText(sort);
});

When("I repeat the recent search for {string} in {string}", async (
  { search }: SearchFixtures, query: string, category: string,
): Promise<void> => {
  await search.savedSearch(query, category).click();
});

When("I repeat the unfiltered search for {string}", async ({ search }: SearchFixtures, query: string): Promise<void> => {
  await search.savedSearch(query).click();
});

Then("the most recent search should be {string} without filters", async (
  { search }: SearchFixtures, query: string,
): Promise<void> => {
  await expectLatestSearch(search, query);
});

When("I submit these searches in order", async ({ search }: SearchFixtures, queries: DataTable): Promise<void> => {
  for (const query of queries.raw().flat()) {
    await search.search(query);
    await expectLatestSearch(search, query);
  }
});

Then("my recent searches should be listed newest first", async (
  { search }: SearchFixtures, queries: DataTable,
): Promise<void> => {
  await expect(search.savedSearches).toHaveText(queries.raw().flat());
});
