/* Opens and resizes articles and checks focus restoration and phone layout. */

import { expect, type Locator } from "@playwright/test";
import { Given, Then, When, type Browser, type SearchFixtures } from "../fixtures";

Given("I am using a phone with a {int} by {int} pixel screen", async (
  { page }: Browser, width: number, height: number,
): Promise<void> => {
  await page.setViewportSize({ width, height });
});

Then("the previews should include {string} but omit {string}", async (
  { search }: SearchFixtures, preview: string, instructions: string,
): Promise<void> => {
  await expect(search.results).toContainText(preview);
  await expect(search.results).not.toContainText(instructions);
});

When("I open the article {string}", async ({ search }: SearchFixtures, title: string): Promise<void> => {
  await search.result(title).click();
});

Then("the article heading {string} should have focus", async ({ search }: SearchFixtures, title: string): Promise<void> => {
  await expect(search.article.getByRole("heading", { name: title })).toBeFocused();
});

Then("the article should include {string}", async ({ search }: SearchFixtures, text: string): Promise<void> => {
  await expect(search.article).toContainText(text);
});

When("I move the divider left with the keyboard", async ({ search }: SearchFixtures): Promise<void> => {
  search.widthBeforeResize = await search.articleWidth();
  await search.divider.press("ArrowLeft");
});

Then("the article pane should be wider", async ({ search }: SearchFixtures): Promise<void> => {
  await expect.poll((): Promise<number> => search.articleWidth()).toBeGreaterThan(search.widthBeforeResize);
});

Then("{string} should be the current result", async ({ search }: SearchFixtures, title: string): Promise<void> => {
  await expect(search.result(title)).toHaveAttribute("aria-current", "true");
});

When("I close the article", async ({ search }: SearchFixtures): Promise<void> => {
  await search.closeArticle();
});

Then("the article pane should be hidden", async ({ search }: SearchFixtures): Promise<void> => {
  await expect(search.article).toBeHidden();
});

Then("the result {string} should have focus", async ({ search }: SearchFixtures, title: string): Promise<void> => {
  await expect(search.result(title)).toBeFocused();
});

Then("the article should be visible", async ({ search }: SearchFixtures): Promise<void> => {
  await expect(search.article).toBeVisible();
});

Then("the search results heading should have focus", async ({ search }: SearchFixtures): Promise<void> => {
  await expect(search.results.getByRole("heading", { name: "Search results" })).toBeFocused();
});

Then("the article should be in view below the results", async ({ search }: SearchFixtures): Promise<void> => {
  await expect(search.article).toBeInViewport();
  const resultsBottom: number = await search.results.evaluate((el: HTMLElement): number => el.getBoundingClientRect().bottom);
  const articleTop: number = await search.article.evaluate((el: HTMLElement): number => el.getBoundingClientRect().top);
  expect(articleTop).toBeGreaterThanOrEqual(resultsBottom);
});

Then("the divider should be hidden", async ({ search }: SearchFixtures): Promise<void> => {
  await expect(search.divider).toBeHidden();
});

Then("the page should fit without horizontal scrolling", async ({ page }: Browser): Promise<void> => {
  const fits: boolean = await page.evaluate((): boolean => document.documentElement.scrollWidth <= window.innerWidth);
  expect(fits).toBe(true);
});

Then("{string} should be marked as a full article match", async ({ search }: SearchFixtures, title: string): Promise<void> => {
  const row: Locator = search.results.getByRole("listitem").filter({ hasText: title });
  await expect(row).toContainText("Matched in full article");
});

Then("the article should have no external links", async ({ search }: SearchFixtures): Promise<void> => {
  await expect(search.article.getByRole("heading")).toBeVisible();
  await expect(search.article.getByRole("link")).toHaveCount(0);
});
