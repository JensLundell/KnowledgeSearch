/* Sets up navigation and page configuration and checks search failure recovery. */

import { expect, type Route } from "@playwright/test";
import { Given, Then, When, type Browser, type SearchFixtures } from "../fixtures";

Given("I open Knowledge Search", async ({ search }: SearchFixtures): Promise<void> => {
  await search.open();
});

When("I reload the page", async ({ page }: Browser): Promise<void> => {
  await page.reload();
});

Given("the page is configured with the heading {string} and only a category filter", async (
  { page }: Browser, title: string,
): Promise<void> => {
  await page.route("**/api/pages/knowledge-search.json", async (route: Route): Promise<void> => {
    await route.fulfill({
      json: {
        id: "knowledge-search",
        title,
        description: "",
        sections: ["heading", "searchOptions"],
        filters: ["category"],
      },
    });
  });
});

Then("the page heading should be {string}", async ({ page }: Browser, title: string): Promise<void> => {
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
});

Then("the category filter should be visible", async ({ search }: SearchFixtures): Promise<void> => {
  await expect(search.category).toBeVisible();
});

Then("the header, search bar and recent searches should be absent", async (
  { search, page }: SearchFixtures & Browser,
): Promise<void> => {
  await expect(page.getByRole("banner")).toHaveCount(0);
  await expect(search.query).toHaveCount(0);
  await expect(search.history).toHaveCount(0);
});

Then("the tags, date and sort controls should be absent", async (
  { search }: SearchFixtures,
): Promise<void> => {
  await expect(search.tags).toHaveCount(0);
  await expect(search.dateRange).toHaveCount(0);
  await expect(search.sort).toHaveCount(0);
});

Given("Knowledge Search is set to fail on the first request", async ({ search }: SearchFixtures): Promise<void> => {
  await search.open("/?mockError=1");
});

Then("I should see the error {string}", async ({ search }: SearchFixtures, message: string): Promise<void> => {
  await expect(search.error).toContainText(message);
});

When("I retry the search", async ({ search }: SearchFixtures): Promise<void> => {
  await search.error.getByRole("button", { name: "Try again" }).click();
});

Then("the search error should disappear", async ({ search }: SearchFixtures): Promise<void> => {
  await expect(search.error).toBeHidden();
});
