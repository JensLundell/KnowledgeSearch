/* Exposes the search controls and common user actions for the browser tests. */

import type { Locator, Page } from "@playwright/test";

export class KnowledgeSearchPage {
  static readonly librarySize: number = 102;

  readonly query: Locator;
  readonly results: Locator;
  readonly titles: Locator;
  readonly category: Locator;
  readonly tags: Locator;
  readonly optionsToggle: Locator;
  readonly dateRange: Locator;
  readonly sort: Locator;
  readonly error: Locator;
  readonly savedSearches: Locator;
  readonly reset: Locator;
  readonly article: Locator;
  widthBeforeResize: number = 0;
  readonly divider: Locator;
  readonly history: Locator;

  constructor(private readonly page: Page) {
    this.query = page.getByRole("combobox", { name: "Search articles", exact: true });
    this.results = page.getByRole("region", { name: "Search results" });
    this.titles = this.results.getByRole("listitem").getByRole("button");
    this.category = page.getByLabel("Category", { exact: true });
    this.tags = page.getByRole("combobox", { name: "Tags", exact: true });
    this.optionsToggle = page.getByRole("button", { name: "Search options" });
    this.dateRange = page.getByLabel("Last updated", { exact: true });
    this.sort = page.getByLabel("Sort by");
    this.error = this.results.getByRole("alert");
    this.reset = page.getByRole("button", { name: "Reset options" });
    this.article = page.getByRole("article");
    this.divider = page.getByLabel("Resize results and article panes");
    this.history = page.getByRole("complementary", { name: "Recent searches" });
    this.savedSearches = this.history.getByRole("button");
  }

  async open(path: string = "/"): Promise<void> {
    await this.page.goto(path);
  }

  async search(query: string): Promise<void> {
    await this.query.fill(query);
    await this.page.getByRole("search").getByRole("button", { name: "Search", exact: true }).click();
  }

  savedSearch(query: string, category?: string): Locator {
    return category
      ? this.savedSearches.filter({ hasText: query }).filter({ hasText: `Category: ${category}` })
      : this.history.getByRole("button", { name: query, exact: true });
  }

  result(title: string): Locator {
    return this.results.getByRole("button", { name: title, exact: true });
  }

  articleWidth(): Promise<number> {
    return this.article.evaluate((element: HTMLElement): number => element.clientWidth);
  }

  async closeArticle(): Promise<void> {
    await this.article.getByRole("button", { name: "Close article" }).click();
  }
}
