/* Tests term matching, ranking, combined filters, sort order, and suggestion limits. */

import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { defaultOptions, SortOrder, type Article, type SearchOptions } from "../interfaces/articleService";
import { createArticleService } from "./articleService";

const base: Article = {
  id: "title",
  title: "Refund guide",
  category: "Orders",
  tags: ["Payments", "Returns"],
  content: "Check the order.",
  createdDate: "2026-01-01",
  lastUpdated: "2026-02-01",
  relevanceScore: 80,
  viewCount: 10,
};

const articles: Article[] = [
  { ...base, id: "body", title: "Order guide", content: "Request a refund.", tags: ["Returns"], viewCount: 90 },
  { ...base, id: "tag", title: "Card guide", tags: [...base.tags, "Refund"], lastUpdated: "2026-03-01" },
  base,
];

beforeEach((): void => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", vi.fn(async (): Promise<Response> => Response.json(articles)));
});

afterEach((): void => { vi.useRealTimers(); });

function search(query: string, options: Partial<SearchOptions> = {}): Promise<Article[]> {
  const results: Promise<Article[]> = createArticleService().searchArticles(
    query, { ...defaultOptions, ...options }, new AbortController().signal,
  );
  vi.runAllTimers();
  return results;
}

it("requires every term and ranks title matches above tags and body text", async (): Promise<void> => {
  const results: Article[] = await search("  ReFuNd  ");
  expect(results.map(({ id, relevanceScore }: Article): [string, number] => [id, relevanceScore]))
    .toEqual([["title", 95], ["tag", 70], ["body", 45]]);
  expect(await search("refund card")).toMatchObject([{ id: "tag" }]);
  expect(await search("refund missing")).toEqual([]);
});

it("combines category, every selected tag and both inclusive date boundaries", async (): Promise<void> => {
  const filters: Partial<SearchOptions> = {
    category: "Orders", tags: ["returns", " PAYMENTS "], from: "2026-02-01", to: "2026-03-01",
  };
  expect(await search("", filters)).toMatchObject([{ id: "tag" }, { id: "title" }]);
  expect(await search("", { ...filters, category: "Other" })).toEqual([]);
  expect(await search("", { ...filters, from: "2026-02-02" })).toMatchObject([{ id: "tag" }]);
  expect(await search("", { ...filters, to: "2026-02-28" })).toMatchObject([{ id: "title" }]);
});

it("orders matches by newest update or most views regardless of relevance", async (): Promise<void> => {
  expect((await search("refund", { sort: SortOrder.Date }))[0].id).toBe("tag");
  expect((await search("refund", { sort: SortOrder.Popularity }))[0].id).toBe("body");
});

it("limits suggestions to the five highest-ranked matching titles", async (): Promise<void> => {
  const guides: Article[] = [10, 20, 30, 40, 50, 60].map((score: number): Article => ({
    ...base, id: String(score), title: `Guide ${score}`, relevanceScore: score,
  }));
  vi.mocked(fetch).mockResolvedValueOnce(Response.json([...guides, { ...base, title: "Unrelated" }]));
  const suggestions: Promise<string[]> = createArticleService().suggestArticles("guide", new AbortController().signal);
  vi.runAllTimers();
  expect(await suggestions).toEqual(["Guide 60", "Guide 50", "Guide 40", "Guide 30", "Guide 20"]);
});
