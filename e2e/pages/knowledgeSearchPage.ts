/* Exposes the search controls and common user actions for the browser tests. */

import type { Locator, Page } from "@playwright/test";

export class KnowledgeSearchPage {
  static readonly librarySize: number = 102;

  readonly query: Locator;
  readonly results: Locator;
  readonly titles: Locator;
  readonly category: Locator;
  readonly tags: Locator;
  readonly reset: Locator;
  readonly article: Locator;
  readonly divider: Locator;
  readonly history: Locator;

  private constructor(private readonly page: Page) {
    this.query = page.getByRole("combobox", { name: "Search articles", exact: true });
    this.results = page.getByRole("region", { name: "Search results" });
    this.titles = this.results.getByRole("listitem").getByRole("button");
    this.category = page.getByLabel("Category", { exact: true });
    this.tags = page.getByRole("combobox", { name: "Tags", exact: true });
    this.reset = page.getByRole("button", { name: "Reset options" });
    this.article = page.getByRole("article");
    this.divider = page.getByLabel("Resize results and article panes");
    this.history = page.getByRole("complementary", { name: "Recent searches" });
  }

  static async open(page: Page, path: string = "/"): Promise<KnowledgeSearchPage> {
    await page.goto(path);
    return new KnowledgeSearchPage(page);
  }

  async search(query: string): Promise<void> {
    await this.query.fill(query);
    await this.page.getByRole("search").getByRole("button", { name: "Search", exact: true }).click();
  }

  result(title: string): Locator {
    return this.results.getByRole("button", { name: title, exact: true });
  }

  async closeArticle(): Promise<void> {
    await this.article.getByRole("button", { name: "Close article" }).click();
  }
}
