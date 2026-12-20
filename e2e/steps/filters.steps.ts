/* Changes search options and verifies the active filters, sort order and reset controls. */

import { expect, type Locator } from "@playwright/test";
import { Given, Then, When, type Browser, type SearchFixtures } from "../fixtures";

Given("today is {string}", async ({ page }: Browser, date: string): Promise<void> => {
  await page.clock.setFixedTime(new Date(`${date}T12:00:00Z`));
});

When("I choose the {string} category", async ({ search }: SearchFixtures, category: string): Promise<void> => {
  await search.category.selectOption(category);
});

Then("the selected category should be {string}", async ({ search }: SearchFixtures, category: string): Promise<void> => {
  await expect(search.category).toHaveValue(category);
});

Then("no category should be selected", async ({ search }: SearchFixtures): Promise<void> => {
  await expect(search.category).toHaveValue("");
});

Then("I should be able to reset the options", async ({ search }: SearchFixtures): Promise<void> => {
  await expect(search.reset).toBeEnabled();
});

When("I collapse the search options", async ({ search }: SearchFixtures): Promise<void> => {
  await search.optionsToggle.click();
});

Then("the category and reset controls should be hidden", async ({ search }: SearchFixtures): Promise<void> => {
  await expect(search.optionsToggle).toHaveAttribute("aria-expanded", "false");
  await expect(search.reset).toBeHidden();
  await expect(search.category).toBeHidden();
});

When("I reopen the search options with the keyboard", async ({ search }: SearchFixtures): Promise<void> => {
  await search.optionsToggle.press("Enter");
});

When("I reset the search options", async ({ search }: SearchFixtures): Promise<void> => {
  await search.reset.click();
});

Then("the search options should be back to their defaults", async ({ search }: SearchFixtures): Promise<void> => {
  await expect(search.reset).toBeDisabled();
});

When("I select the suggested tag {string} after typing {string}", async (
  { search, page }: SearchFixtures & Browser, tag: string, prefix: string,
): Promise<void> => {
  await search.tags.fill(prefix);
  await page.getByRole("option", { name: tag, exact: true }).click();
});

When("I add the tag {string}", async ({ search }: SearchFixtures, tag: string): Promise<void> => {
  await search.tags.fill(tag);
  await search.tags.press("Enter");
});

Then("the selected tag should be {string}", async ({ page }: Browser, tag: string): Promise<void> => {
  const filters: Locator = page.getByRole("region", { name: "Search options" });
  await expect(filters.getByText(tag, { exact: true }).filter({ visible: true })).toBeVisible();
});

When("I select {string} then {string} as the update dates", async (
  { search, page }: SearchFixtures & Browser, start: string, end: string,
): Promise<void> => {
  await search.dateRange.click();
  await page.getByLabel(start, { exact: true }).click();
  await page.getByLabel(end, { exact: true }).click();
});

Then("the date range should be {string} to {string}", async (
  { search }: SearchFixtures, start: string, end: string,
): Promise<void> => {
  await expect(search.dateRange).toHaveText(`${start} – ${end}`);
});

When("I clear the date range", async ({ page }: Browser): Promise<void> => {
  await page.getByRole("button", { name: "Clear date range" }).click();
});

When("I sort by {string}", async ({ search }: SearchFixtures, label: string): Promise<void> => {
  await search.sort.selectOption({ label });
});

Then("the sort order should be {string}", async ({ search }: SearchFixtures, label: string): Promise<void> => {
  await expect(search.sort.locator("option:checked")).toHaveText(label);
});
