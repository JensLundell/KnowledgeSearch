/* Shares search submission, autocomplete and result assertions across features. */

import { expect } from "@playwright/test";
import type { DataTable } from "playwright-bdd";
import { Then, When, type Browser, type SearchFixtures } from "../fixtures";

When("I search for {string}", async ({ search }: SearchFixtures, query: string): Promise<void> => {
  await search.search(query);
});

Then("the search text should be {string}", async ({ search }: SearchFixtures, query: string): Promise<void> => {
  await expect(search.query).toHaveValue(query);
});

Then("the matching articles should be", async ({ search }: SearchFixtures, titles: DataTable): Promise<void> => {
  await expect(search.titles).toHaveText(titles.raw().flat());
});

Then("the five refund articles should be listed in relevance order", async ({ search }: SearchFixtures): Promise<void> => {
  await expect(search.titles).toHaveText([
    "Donate or discard refunded items", "Return policy", "Return status", "Lost package", "Donate an eGift card",
  ]);
});

Then("the result count should read {string}", async ({ search }: SearchFixtures, text: string): Promise<void> => {
  await expect(search.results.getByRole("status")).toHaveText(text);
});

Then("I should see the search prompt without results", async ({ search, page }: SearchFixtures & Browser): Promise<void> => {
  await expect(page.getByRole("status").filter({ hasText: "to find articles." })).toBeVisible();
  await expect(search.results).toHaveCount(0);
  await expect(search.article).toHaveCount(0);
});

Then("I should see {int} matching articles", async ({ search }: SearchFixtures, count: number): Promise<void> => {
  await expect(search.titles).toHaveCount(count);
});

Then("the first article should be {string}", async ({ search }: SearchFixtures, title: string): Promise<void> => {
  await expect(search.titles.first()).toHaveText(title);
});

When("I type {string} in the search bar", async ({ search }: SearchFixtures, value: string): Promise<void> => {
  await search.query.fill(value);
});

Then("I should see the suggestion {string}", async ({ page }: Browser, title: string): Promise<void> => {
  await expect(page.getByRole("option", { name: title })).toBeVisible();
});

When("I select the first suggestion with the keyboard", async ({ search }: SearchFixtures): Promise<void> => {
  await search.query.press("ArrowDown");
  await search.query.press("Enter");
});

Then("I should see the message {string}", async ({ search }: SearchFixtures, message: string): Promise<void> => {
  await expect(search.results.getByRole("heading", { name: message })).toBeVisible();
});

When("I clear the search bar", async ({ page }: Browser): Promise<void> => {
  await page.getByLabel("Clear search text").click();
});

Then("the search bar should be empty", async ({ search }: SearchFixtures): Promise<void> => {
  await expect(search.query).toHaveValue("");
});

When("I press Enter in the search bar", async ({ search }: SearchFixtures): Promise<void> => {
  await search.query.press("Enter");
});
